/*──────────────────────────────────────────────────────────────────────────────
  JamOSCaptureWebCodecsWorker.js

  Browser-only WebCodecs worker for MP4 screen capture.
  The worker owns frame extraction and H.264 encoding. The page owns MP4Box
  muxing and the download surface.
──────────────────────────────────────────────────────────────────────────────*/

//#region Worker configuration

const AVC_CODEC_CANDIDATES = Object.freeze([
    "avc1.640034",
    "avc1.640028",
    "avc1.4d002a",
]);

//#endregion

//#region Worker helpers

let activeState = null;

function normalizeError(error) {
    return error instanceof Error
        ? error
        : new Error(String(error?.message ?? error ?? "WebCodecs worker failure"));
}

function postWorkerError(error) {
    const normalized = normalizeError(error);
    self.postMessage({
        type: "error",
        message: normalized.message,
        name: normalized.name,
    });
}

function cloneArrayBuffer(value) {
    if (!value)
        return null;
    if (value instanceof ArrayBuffer)
        return value.slice(0);
    if (ArrayBuffer.isView(value))
        return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
    return null;
}

async function selectVideoCodec(width, height, frameRate, bitrate) {
    if (typeof VideoEncoder !== "function")
        throw new Error("VideoEncoder is unavailable in the capture worker");

    for (const codec of AVC_CODEC_CANDIDATES) {
        try {
            const support = await VideoEncoder.isConfigSupported({
                codec,
                width,
                height,
                bitrate,
                framerate: frameRate,
                avc: { format: "avc" },
            });
            if (support?.supported)
                return codec;
        }
        catch {
            // Try the next explicit H.264 profile.
        }
    }
    throw new Error("No supported H.264 WebCodecs profile in the capture worker");
}

//#endregion

//#region Frame pipeline

async function consumeFrames(state) {
    try {
        while (!state.error) {
            const result = await state.reader.read();
            if (result.done)
                break;

            const frame = result.value;
            try {
                state.encoder.encode(frame, {
                    keyFrame: state.frameIndex === 0
                        || state.frameIndex % Math.max(1, state.frameRate * 2) === 0,
                });
                state.frameIndex += 1;
            }
            finally {
                frame.close();
            }
        }
    }
    catch (error) {
        if (!state.stopping)
            state.error = normalizeError(error);
    }
}

async function startCapture(message) {
    if (typeof MediaStreamTrackProcessor !== "function")
        throw new Error("MediaStreamTrackProcessor is unavailable in the capture worker");

    const codec = await selectVideoCodec(
        message.width,
        message.height,
        message.frameRate,
        message.bitrate,
    );
    const processor = new MediaStreamTrackProcessor({ track: message.track });
    const reader = processor.readable.getReader();
    const state = {
        track: message.track,
        reader,
        encoder: null,
        frameRate: message.frameRate,
        frameIndex: 0,
        error: null,
        stopping: false,
        readPromise: null,
    };

    const encoder = new VideoEncoder({
        output: (chunk, metadata) => {
            const buffer = new ArrayBuffer(chunk.byteLength);
            chunk.copyTo(buffer);
            const description = cloneArrayBuffer(metadata?.decoderConfig?.description);
            const payload = {
                type: "chunk",
                buffer,
                timestamp: Number.isFinite(chunk.timestamp) ? chunk.timestamp : null,
                duration: Number.isFinite(chunk.duration) ? chunk.duration : null,
                isSync: chunk.type === "key",
                description,
            };
            const transfers = [buffer];
            if (description)
                transfers.push(description);
            self.postMessage(payload, transfers);
        },
        error: (error) => {
            state.error = normalizeError(error);
        },
    });

    encoder.configure({
        codec,
        width: message.width,
        height: message.height,
        bitrate: message.bitrate,
        framerate: message.frameRate,
        hardwareAcceleration: "prefer-hardware",
        avc: { format: "avc" },
    });

    state.encoder = encoder;
    activeState = state;
    self.postMessage({ type: "ready", codec });
    state.readPromise = consumeFrames(state);
}

async function stopCapture() {
    const state = activeState;
    if (!state) {
        self.postMessage({ type: "done" });
        return;
    }

    state.stopping = true;
    try {
        await state.reader.cancel();
        await state.readPromise;
        await state.encoder.flush();
        state.encoder.close();
        if (state.error)
            throw state.error;
        self.postMessage({ type: "done", frameCount: state.frameIndex });
    }
    catch (error) {
        postWorkerError(error);
    }
    finally {
        try {
            state.track.stop();
        }
        catch { }
        activeState = null;
    }
}

//#endregion

//#region Worker message authority

self.onmessage = (event) => {
    const message = event.data ?? {};
    if (message.type === "start") {
        void startCapture(message).catch(postWorkerError);
        return;
    }
    if (message.type === "stop")
        void stopCapture();
};

//#endregion
