import * as THREE from "three";
import { createFile } from "mp4box";
function inspectMp4AudioTrack(arrayBuffer) {
    return new Promise((resolve, reject) => {
        const file = createFile();
        let settled = false;
        const complete = (value) => {
            if (settled)
                return;
            settled = true;
            resolve(value);
        };
        const fail = (message) => {
            if (settled)
                return;
            settled = true;
            reject(new Error(message));
        };
        file.onError = (module, message) => fail(`MP4 audio inspection error (${module}): ${message}`);
        file.onReady = (info) => {
            const audioTracks = Array.isArray(info.audioTracks)
                ? info.audioTracks ?? []
                : [];
            complete(audioTracks.length > 0);
        };
        try {
            const mp4Buffer = arrayBuffer;
            mp4Buffer.fileStart = 0;
            file.appendBuffer(mp4Buffer, true);
            file.flush();
        }
        catch (error) {
            fail(errorMessage(error));
        }
    });
}
const MAX_DECODE_QUEUE_SIZE = 6;
const MAX_DECODED_FRAME_QUEUE = 12;
const FRAME_DUE_TOLERANCE_US = 20_000;
const PROGRESS_PUBLISH_EPSILON = 0.0025;
function clamp01(value) {
    return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}
function finite(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
}
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function errorMessage(error) {
    if (error instanceof Error)
        return `${error.name}: ${error.message}`;
    return String(error ?? "Unknown XR video playback error");
}
function appendUint16(bytes, value) {
    bytes.push((value >>> 8) & 0xff, value & 0xff);
}
function serializeAvcDecoderConfigurationRecord(record) {
    if (!record)
        return undefined;
    const sps = Array.isArray(record.SPS) ? record.SPS.map((entry) => entry?.data).filter((data) => data instanceof Uint8Array) : [];
    const pps = Array.isArray(record.PPS) ? record.PPS.map((entry) => entry?.data).filter((data) => data instanceof Uint8Array) : [];
    if (!sps.length || !pps.length)
        return undefined;
    const bytes = [
        finite(record.configurationVersion, 1) & 0xff,
        finite(record.AVCProfileIndication, 0) & 0xff,
        finite(record.profile_compatibility, 0) & 0xff,
        finite(record.AVCLevelIndication, 0) & 0xff,
        0xfc | (finite(record.lengthSizeMinusOne, 3) & 0x03),
        0xe0 | (sps.length & 0x1f),
    ];
    for (const parameterSet of sps) {
        appendUint16(bytes, parameterSet.byteLength);
        bytes.push(...parameterSet);
    }
    bytes.push(pps.length & 0xff);
    for (const parameterSet of pps) {
        appendUint16(bytes, parameterSet.byteLength);
        bytes.push(...parameterSet);
    }
    if (record.ext instanceof Uint8Array)
        bytes.push(...record.ext);
    return new Uint8Array(bytes);
}
function buildDecoderConfig(track, firstSample) {
    const description = firstSample.description;
    const avcDescription = serializeAvcDecoderConfigurationRecord(description?.avcC);
    return {
        codec: track.codec,
        codedWidth: Math.max(1, Math.round(track.video?.width ?? track.track_width ?? 1)),
        codedHeight: Math.max(1, Math.round(track.video?.height ?? track.track_height ?? 1)),
        description: avcDescription,
        hardwareAcceleration: "prefer-hardware",
        optimizeForLatency: true,
    };
}
function demuxMp4(arrayBuffer) {
    return new Promise((resolve, reject) => {
        const file = createFile();
        let selectedTrack = null;
        let hasAudioTrack = false;
        let settled = false;
        const fail = (message) => {
            if (settled)
                return;
            settled = true;
            reject(new Error(message));
        };
        file.onError = (module, message) => fail(`MP4 demux error (${module}): ${message}`);
        file.onReady = (info) => {
            if (settled)
                return;
            const track = info.videoTracks[0] ?? null;
            if (!track) {
                fail("MP4 contains no video track.");
                return;
            }
            selectedTrack = track;
            const audioTracks = Array.isArray(info.audioTracks)
                ? info.audioTracks ?? []
                : [];
            hasAudioTrack = audioTracks.length > 0;
            file.setExtractionOptions(track.id, undefined, { nbSamples: Math.max(1, track.nb_samples) });
            file.start();
        };
        file.onSamples = (_trackId, _user, samples) => {
            if (settled || !selectedTrack || !samples.length)
                return;
            const firstSample = samples[0];
            if (!(firstSample.data instanceof Uint8Array)) {
                fail("MP4 video samples contain no encoded payload.");
                return;
            }
            const config = buildDecoderConfig(selectedTrack, firstSample);
            settled = true;
            resolve({
                track: selectedTrack,
                samples: samples.slice(),
                config,
                durationSeconds: Math.max(0, selectedTrack.duration / Math.max(1, selectedTrack.timescale)),
                hasAudioTrack,
            });
        };
        try {
            const mp4Buffer = arrayBuffer;
            mp4Buffer.fileStart = 0;
            file.appendBuffer(mp4Buffer, true);
            file.flush();
        }
        catch (error) {
            fail(errorMessage(error));
        }
    });
}
class XRVideoFrameTexture extends THREE.Texture {
    isVideoTexture = true;
    currentFrame = null;
    constructor() {
        super();
        this.name = "XRProjectVideoFrameTexture_PASS69_154";
        this.colorSpace = THREE.SRGBColorSpace;
        this.minFilter = THREE.LinearFilter;
        this.magFilter = THREE.LinearFilter;
        this.generateMipmaps = false;
        this.flipY = true;
        this.userData.jamosXRVideoFrameTextureAuthority = "PASS69.154-WebCodecs-VideoFrame-direct-WebGL-upload";
    }
    update() {
        // Three.js calls update() once per render frame for video textures. Frame
        // readiness is event-driven by VideoDecoder output, so no polling is needed.
    }
    setFrame(frame) {
        const previous = this.currentFrame;
        this.currentFrame = frame;
        this.image = frame;
        this.needsUpdate = true;
        try {
            previous?.close();
        }
        catch { }
    }
    clearFrame() {
        try {
            this.currentFrame?.close();
        }
        catch { }
        this.currentFrame = null;
        this.image = null;
    }
    dispose() {
        this.clearFrame();
        super.dispose();
    }
}
export class XRProjectVideoPlaybackAuthority {
    options;
    texture = new XRVideoFrameTexture();
    audioTransport;
    binding = null;
    state = "unbound";
    generation = 0;
    sourceAttempt = 0;
    activeSourceMode = null;
    activeVideoUrl = null;
    playbackBackend = null;
    fallbackUsed = false;
    fallbackAttempted = false;
    fallbackReason = null;
    sourceHasPresentedFrame = false;
    abortController = null;
    demuxed = null;
    decoder = null;
    decodedFrameQueue = [];
    sampleCursor = 0;
    decodeDropBeforeUs = 0;
    clockSeconds = 0;
    firstFramePresented = false;
    liveTextureCommitted = false;
    playRequested = false;
    flushStarted = false;
    flushComplete = false;
    decodedFrames = 0;
    presentedFrames = 0;
    droppedFrames = 0;
    lastError = null;
    sourceHasAudioTrack = false;
    audioState = "idle";
    audioError = null;
    audioPlayRevision = 0;
    audioPlayPending = false;
    audioPrimeRevision = 0;
    audioPrimePending = false;
    audioGesturePrimed = false;
    pendingAudioSeekSeconds = 0;
    musicSuspendedByVideo = false;
    nativeVideo = null;
    nativeVideoTexture = null;
    nativeVideoRevision = 0;
    nativeVideoTextureCommitted = false;
    nativeAudioProbeRevision = 0;
    nativeAudioProbePending = false;
    lastSnapshotState = null;
    lastSnapshotProgress = -1;
    disposed = false;
    constructor(options) {
        this.options = options;
        this.audioTransport = this.createAudioTransport();
    }
    dispatch(command) {
        if (this.disposed && command.type !== "dispose") {
            return { accepted: false, state: this.state, reason: "Playback authority is disposed." };
        }
        switch (command.type) {
            case "bind": return this.bind(command);
            case "play":
                this.publishPlaybackEvent("play-selected", "explicit-play");
                return this.play("explicit-play");
            case "pause":
                this.publishPlaybackEvent("pause-selected", "explicit-pause");
                return this.pause("explicit-pause");
            case "toggle-play-pause": {
                const phase = this.state === "playing" || this.playRequested ? "pause-selected" : "play-selected";
                this.publishPlaybackEvent(phase, phase === "pause-selected" ? "toggle-pause" : "toggle-play");
                return phase === "pause-selected" ? this.pause("toggle-pause") : this.play("toggle-play");
            }
            case "restart": {
                const seek = this.seekTo(0, "explicit-restart", true);
                if (!seek.accepted)
                    return seek;
                return this.play("explicit-restart-play");
            }
            case "seek-relative": return this.seekTo(this.clockSeconds + finite(command.seconds), "seek-relative", this.playRequested || this.state === "playing");
            case "seek-normalized": return this.seekTo(this.getDuration() * clamp01(command.progress), "seek-normalized", this.playRequested || this.state === "playing");
            case "unbind": return this.unbind(command.reason);
            case "dispose": return this.disposeAuthority();
        }
    }
    update(deltaSeconds) {
        if (this.playbackBackend === "html-video")
            return false;
        if (this.disposed || !this.binding || !this.demuxed || !this.decoder)
            return false;
        const safeDelta = Math.max(0, Math.min(0.1, finite(deltaSeconds)));
        this.pumpDecoder();
        if (!this.firstFramePresented && this.decodedFrameQueue.length > 0) {
            const frame = this.decodedFrameQueue.shift() ?? null;
            if (frame) {
                this.clockSeconds = Math.max(this.clockSeconds, frame.timestamp / 1_000_000);
                this.presentFrame(frame, "first-decoded-frame");
                this.firstFramePresented = true;
                this.setState(this.playRequested ? "playing" : "paused", "first-frame-presented");
            }
        }
        else if (this.state === "seeking" && this.decodedFrameQueue.length > 0) {
            const frame = this.decodedFrameQueue.shift() ?? null;
            if (frame) {
                this.clockSeconds = Math.max(0, frame.timestamp / 1_000_000);
                this.presentFrame(frame, "seek-frame-presented");
                this.setState(this.playRequested ? "playing" : "paused", "seek-complete");
            }
        }
        else if (this.state === "playing") {
            this.clockSeconds = Math.min(this.getDuration(), this.clockSeconds + safeDelta);
            let due = null;
            const dueThreshold = this.clockSeconds * 1_000_000 + FRAME_DUE_TOLERANCE_US;
            while (this.decodedFrameQueue.length > 0 && this.decodedFrameQueue[0].timestamp <= dueThreshold) {
                const next = this.decodedFrameQueue.shift() ?? null;
                if (!next)
                    break;
                if (due) {
                    try {
                        due.close();
                    }
                    catch { }
                    this.droppedFrames += 1;
                }
                due = next;
            }
            if (due)
                this.presentFrame(due, "playback-frame");
            if (this.reachedEnd()) {
                if (this.binding.asset.loop) {
                    this.seekTo(0, "loop-restart", true);
                }
                else {
                    this.playRequested = false;
                    this.setState("ended", "end-of-stream");
                    this.publishPlaybackEvent("ended", "end-of-stream");
                }
            }
        }
        this.publishSnapshot("update");
        return this.hasActiveFrameWork();
    }
    hasActiveFrameWork() {
        if (this.playbackBackend === "html-video")
            return false;
        if (this.disposed || !this.binding || !this.demuxed || !this.decoder)
            return false;
        if (this.state === "playing" && this.firstFramePresented)
            return true;
        if (!this.firstFramePresented && this.decodedFrameQueue.length > 0)
            return true;
        if (this.state === "seeking" && this.decodedFrameQueue.length > 0)
            return true;
        if ((this.state === "loading" || this.state === "ready" || this.state === "seeking")
            && this.sampleCursor < this.demuxed.samples.length
            && this.decoder.decodeQueueSize < MAX_DECODE_QUEUE_SIZE
            && this.decodedFrameQueue.length < MAX_DECODED_FRAME_QUEUE)
            return true;
        return false;
    }
    getSnapshot() {
        const duration = this.getDuration();
        const asset = this.binding?.asset ?? null;
        const sourceMode = asset?.sourceMode === "unavailable"
            ? "unavailable"
            : this.activeSourceMode ?? (asset?.authoredVideoUrl ? "authored" : null);
        return {
            authority: "PASS69.154-XRProjectVideoPlaybackAuthority",
            audioAuthority: "PASS69.170-event-driven-XR-project-video-audio",
            state: this.state,
            cardIndex: this.binding?.cardIndex ?? null,
            projectId: this.binding?.projectId ?? null,
            projectLabel: this.binding?.projectLabel ?? null,
            sourceMode,
            playbackBackend: this.playbackBackend,
            videoUrl: this.activeVideoUrl ?? asset?.authoredVideoUrl ?? null,
            authoredVideoUrl: asset?.authoredVideoUrl ?? null,
            fallbackVideoUrl: asset?.fallbackVideoUrl ?? null,
            fallbackUsed: this.fallbackUsed,
            fallbackReason: this.fallbackReason,
            sourceAttempt: this.sourceAttempt,
            duration,
            currentTime: Math.max(0, Math.min(duration || Number.MAX_SAFE_INTEGER, this.clockSeconds)),
            progress: duration > 0 ? clamp01(this.clockSeconds / duration) : 0,
            decodedFrames: this.decodedFrames,
            presentedFrames: this.presentedFrames,
            droppedFrames: this.droppedFrames,
            queuedFrames: this.decodedFrameQueue.length,
            encodedSampleCursor: this.sampleCursor,
            encodedSampleCount: this.demuxed?.samples.length ?? 0,
            decoderQueueSize: this.decoder?.decodeQueueSize ?? 0,
            firstFramePresented: this.firstFramePresented,
            hasAudio: this.sourceHasAudioTrack,
            audioState: this.audioState,
            audioSourceUrl: this.activeVideoUrl,
            audioError: this.audioError,
            musicSuspendedByVideo: this.musicSuspendedByVideo,
            error: this.lastError,
            generation: this.generation,
            idleFrameWork: !this.hasActiveFrameWork(),
        };
    }
    bind(command) {
        const sameBinding = this.binding?.cardIndex === command.cardIndex
            && this.binding.projectId === command.projectId
            && this.binding.asset.authoredVideoUrl === command.asset.authoredVideoUrl
            && this.binding.asset.fallbackVideoUrl === command.asset.fallbackVideoUrl;
        if (sameBinding && this.binding) {
            const existing = this.binding;
            this.binding = {
                cardIndex: existing.cardIndex,
                projectId: existing.projectId,
                projectLabel: command.projectLabel,
                asset: command.asset,
                posterTexture: command.posterTexture,
            };
            this.publishSnapshot("bind-reaffirmed", true);
            return { accepted: true, state: this.state, reason: "Existing XR video binding reaffirmed." };
        }
        this.releaseRuntime("rebind", true);
        this.binding = {
            cardIndex: Math.max(0, Math.round(command.cardIndex)),
            projectId: command.projectId,
            projectLabel: command.projectLabel,
            asset: command.asset,
            posterTexture: command.posterTexture,
        };
        this.generation += 1;
        this.decodedFrames = 0;
        this.presentedFrames = 0;
        this.droppedFrames = 0;
        this.clockSeconds = 0;
        this.lastError = null;
        this.audioError = null;
        this.sourceHasAudioTrack = false;
        this.audioState = this.audioTransport ? "idle" : "unavailable";
        this.playRequested = false;
        this.activeSourceMode = command.asset.sourceMode === "unavailable" ? "unavailable" : "authored";
        this.activeVideoUrl = command.asset.authoredVideoUrl;
        this.fallbackUsed = false;
        this.fallbackAttempted = false;
        this.fallbackReason = null;
        this.sourceHasPresentedFrame = false;
        this.setState("poster", "bind-poster-only");
        this.options.onPosterRestore(this.binding.cardIndex, this.binding.posterTexture, "bind-poster-only");
        this.publishSnapshot("bind", true);
        return { accepted: true, state: this.state, reason: command.asset.reason };
    }
    play(reason) {
        const binding = this.binding;
        if (!binding)
            return { accepted: false, state: this.state, reason: "No spotlit Projects video is bound." };
        const authoredCandidate = this.getAuthoredCandidate();
        if (!authoredCandidate || binding.asset.sourceMode === "unavailable") {
            this.fail(new Error(binding.asset.reason), `${reason}:asset-unavailable`);
            return { accepted: false, state: this.state, reason: binding.asset.reason };
        }
        if (this.playbackBackend === "html-video" && this.nativeVideo) {
            this.playRequested = true;
            return this.playNativeVideo(reason);
        }
        // PASS69.227: the controller gesture is the strongest and most portable
        // media-unlock boundary in Quest-class browsers. Use the browser's native
        // video decoder/VideoTexture path first so a visible control press starts
        // playback immediately. WebCodecs remains available below as a non-DOM
        // fallback for runtimes where an HTML video element cannot be created.
        if (typeof document !== "undefined") {
            this.playRequested = true;
            return this.startNativeVideoCandidate(authoredCandidate, `${reason}:native-video-primary`);
        }
        if (typeof VideoDecoder === "undefined" || typeof EncodedVideoChunk === "undefined") {
            this.playRequested = true;
            return this.startNativeVideoCandidate(authoredCandidate, `${reason}:webcodecs-unavailable-native-fallback`);
        }
        this.playRequested = true;
        this.playbackBackend = "webcodecs";
        if (this.state === "ended")
            this.clockSeconds = 0;
        if (!this.demuxed) {
            if (this.abortController && this.state === "loading" && this.activeVideoUrl) {
                // Keep the audible play() unlock inside the current controller gesture.
                // A prior implementation primed audio before startLoadCandidate(), but
                // startLoadCandidate() immediately called stopAudioTransport(), which
                // invalidated the prime and left the later asynchronous play() subject
                // to browser autoplay rejection while WebCodecs video kept rendering.
                this.primeAudioTransportFromExplicitPlay(this.activeVideoUrl, binding.asset.loop, `${reason}:user-command-audio-prime-existing-source`);
                this.publishSnapshot(`${reason}:existing-source-attempt-retained`, true);
                return { accepted: true, state: this.state, reason: "Existing XR-native source attempt retained." };
            }
            this.setState("loading", `${reason}:authored-fetch-demux`);
            this.startLoadCandidate(authoredCandidate, reason);
        }
        else if (!this.decoder) {
            void this.configureDecoder(this.clockSeconds, `${reason}:configure-decoder`, this.sourceAttempt);
        }
        else {
            this.setState(this.firstFramePresented ? "playing" : "loading", reason);
            this.options.requestFiniteFrameWork(`xr-project-video:${reason}`);
        }
        // Prime only after source setup. startLoadCandidate() resets audio transport
        // state synchronously, so doing this afterward preserves the play() promise
        // created by the explicit XR trigger/click gesture.
        this.primeAudioTransportFromExplicitPlay(this.activeVideoUrl ?? authoredCandidate.url, binding.asset.loop, `${reason}:user-command-audio-prime`);
        this.publishSnapshot(reason, true);
        return { accepted: true, state: this.state, reason: "XR-native authored-first playback transaction accepted." };
    }
    pause(reason) {
        if (!this.binding)
            return { accepted: false, state: this.state, reason: "No spotlit Projects video is bound." };
        this.playRequested = false;
        if (this.playbackBackend === "html-video" && this.nativeVideo) {
            try {
                this.nativeVideo.pause();
            }
            catch { }
            this.clockSeconds = Math.max(0, finite(this.nativeVideo.currentTime));
            if (this.state !== "error")
                this.setState(this.nativeVideoTextureCommitted ? "paused" : "poster", reason);
            this.publishSnapshot(reason, true);
            return { accepted: true, state: this.state, reason: "Native XR video playback paused." };
        }
        if (this.firstFramePresented)
            this.setState("paused", reason);
        else if (this.state !== "error")
            this.setState("poster", `${reason}:no-live-frame`);
        this.publishSnapshot(reason, true);
        return { accepted: true, state: this.state, reason: "XR-native playback paused without restoring the poster." };
    }
    seekTo(requestedSeconds, reason, resumeAfterSeek) {
        if (!this.binding)
            return { accepted: false, state: this.state, reason: "No spotlit Projects video is bound." };
        const duration = this.getDuration();
        const target = Math.max(0, Math.min(duration > 0 ? duration : Number.MAX_SAFE_INTEGER, finite(requestedSeconds)));
        this.clockSeconds = target;
        this.playRequested = resumeAfterSeek;
        if (this.playbackBackend === "html-video" && this.nativeVideo) {
            try {
                this.nativeVideo.currentTime = target;
            }
            catch { }
            if (resumeAfterSeek)
                return this.playNativeVideo(`${reason}:native-resume`);
            try {
                this.nativeVideo.pause();
            }
            catch { }
            this.setState(this.nativeVideoTextureCommitted ? "paused" : "poster", `${reason}:native-paused-seek`);
            this.publishSnapshot(reason, true);
            return { accepted: true, state: this.state, reason: `Native XR video seek accepted at ${target.toFixed(3)} seconds.` };
        }
        if (resumeAfterSeek && this.state === "playing") {
            this.holdAudioTransportForSeek(`${reason}:hold-audio-through-seek`);
        }
        this.setAudioTransportTime(target, `${reason}:explicit-audio-seek`);
        if (!this.demuxed) {
            const playOutcome = this.play(`${reason}:load-before-seek`);
            if (!playOutcome.accepted)
                return playOutcome;
            this.clockSeconds = target;
            return { accepted: true, state: this.state, reason: "Seek queued until MP4 demux completes." };
        }
        this.setState("seeking", reason);
        void this.configureDecoder(target, reason);
        this.publishSnapshot(reason, true);
        return { accepted: true, state: this.state, reason: `Seek accepted at ${target.toFixed(3)} seconds.` };
    }
    unbind(reason) {
        const previous = this.binding;
        this.releaseRuntime(reason, true);
        if (previous) {
            this.options.onPosterRestore(previous.cardIndex, previous.posterTexture, `${reason}:restore-poster`);
            this.options.onPlaybackClosed(previous.cardIndex, reason);
        }
        this.binding = null;
        this.generation += 1;
        this.setState("unbound", reason);
        this.publishSnapshot(reason, true);
        return { accepted: true, state: this.state, reason: `XR video unbound: ${reason}` };
    }
    disposeAuthority() {
        if (this.disposed)
            return { accepted: true, state: this.state, reason: "Already disposed." };
        const previous = this.binding;
        this.releaseRuntime("dispose", true);
        if (previous) {
            this.options.onPosterRestore(previous.cardIndex, previous.posterTexture, "dispose:restore-poster");
            this.options.onPlaybackClosed(previous.cardIndex, "dispose");
        }
        this.binding = null;
        this.disposed = true;
        this.state = "disposed";
        this.texture.dispose();
        this.publishSnapshot("dispose", true);
        return { accepted: true, state: this.state, reason: "XR video playback authority disposed." };
    }
    getAuthoredCandidate() {
        const url = this.binding?.asset.authoredVideoUrl ?? null;
        return url ? { mode: "authored", url } : null;
    }
    getFallbackCandidate() {
        const url = this.binding?.asset.fallbackVideoUrl ?? null;
        if (!url || url === this.binding?.asset.authoredVideoUrl)
            return null;
        return { mode: "fallback", url };
    }
    startNativeVideoCandidate(candidate, reason) {
        const binding = this.binding;
        if (!binding || this.disposed) {
            return { accepted: false, state: this.state, reason: "No active XR Projects video binding." };
        }
        if (candidate.mode === "authored") {
            this.fallbackUsed = false;
            this.fallbackAttempted = false;
            this.fallbackReason = null;
        }
        else {
            this.fallbackUsed = true;
            this.fallbackAttempted = true;
        }
        this.abortController?.abort();
        this.abortController = null;
        this.closeDecoderAndFrames();
        this.demuxed = null;
        this.sampleCursor = 0;
        this.decodeDropBeforeUs = 0;
        this.firstFramePresented = false;
        this.liveTextureCommitted = false;
        this.sourceHasPresentedFrame = false;
        this.flushStarted = false;
        this.flushComplete = false;
        this.texture.clearFrame();
        this.stopAudioTransport(`${reason}:native-video-backend`, true);
        this.releaseNativeVideoRuntime(`${reason}:replace-native-source`);
        this.playbackBackend = "html-video";
        this.activeSourceMode = candidate.mode;
        this.activeVideoUrl = candidate.url;
        this.sourceHasAudioTrack = false;
        this.audioError = null;
        this.audioState = "loading";
        this.nativeVideoTextureCommitted = false;
        this.lastError = null;
        this.sourceAttempt += 1;
        const revision = ++this.nativeVideoRevision;
        if (typeof document === "undefined") {
            this.fail(new Error("HTML video playback is unavailable in this runtime."), `${reason}:native-video-document-unavailable`);
            return { accepted: false, state: this.state, reason: this.lastError ?? "HTML video unavailable." };
        }
        const video = document.createElement("video");
        video.preload = "auto";
        video.crossOrigin = "anonymous";
        video.playsInline = true;
        video.loop = !!binding.asset.loop;
        // Native video owns pixels only. The existing authority audio transport owns
        // sound so Quest/browser texture playback cannot silently lose its audio track.
        video.muted = true;
        video.volume = 0;
        video.src = candidate.url;
        video.dataset.jamosXRProjectVideoPlaybackAuthority = "PASS69.227-native-html-video-fallback";
        video.dataset.jamosXRProjectVideoPlaybackReason = reason;
        this.nativeVideo = video;
        const texture = new THREE.VideoTexture(video);
        texture.name = "XRProjectNativeVideoTexture_PASS69_227";
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.flipY = true;
        texture.userData.jamosXRProjectVideoPlaybackAuthority = "PASS69.227-native-html-video-fallback";
        this.nativeVideoTexture = texture;
        const isCurrent = () => this.isCurrentNativeVideo(revision, video);
        const commitTexture = (eventReason) => {
            if (!isCurrent() || this.nativeVideoTextureCommitted || !this.binding || !this.nativeVideoTexture)
                return;
            this.nativeVideoTextureCommitted = true;
            this.sourceHasPresentedFrame = true;
            this.firstFramePresented = true;
            this.liveTextureCommitted = true;
            this.options.onTextureCommit(this.binding.cardIndex, this.nativeVideoTexture, eventReason);
            this.options.onPlaybackOpen(this.binding.cardIndex, eventReason);
        };
        video.addEventListener("loadedmetadata", () => {
            if (!isCurrent())
                return;
            this.clockSeconds = Math.max(0, finite(video.currentTime));
            this.detectNativeElementAudio(video, `${reason}:loadedmetadata`);
            this.publishSnapshot(`${reason}:native-loadedmetadata`, true);
        });
        video.addEventListener("loadeddata", () => {
            if (!isCurrent())
                return;
            commitTexture(`${reason}:native-first-frame-ready`);
            this.setState(this.playRequested && !video.paused ? "playing" : "paused", `${reason}:native-loadeddata`);
        });
        video.addEventListener("playing", () => {
            if (!isCurrent())
                return;
            commitTexture(`${reason}:native-playing-first-frame`);
            this.clockSeconds = Math.max(0, finite(video.currentTime));
            this.setState("playing", `${reason}:native-playing`);
            this.publishSnapshot(`${reason}:native-playing`, true);
        });
        video.addEventListener("timeupdate", () => {
            if (!isCurrent())
                return;
            this.clockSeconds = Math.max(0, finite(video.currentTime));
            this.detectNativeElementAudio(video, `${reason}:timeupdate`);
            this.publishSnapshot(`${reason}:native-timeupdate`);
        });
        video.addEventListener("pause", () => {
            if (!isCurrent() || video.ended || this.state === "error" || this.state === "unbound" || this.state === "disposed")
                return;
            this.clockSeconds = Math.max(0, finite(video.currentTime));
            if (!this.playRequested)
                this.setState(this.nativeVideoTextureCommitted ? "paused" : "poster", `${reason}:native-pause`);
            this.pauseAudioTransport(`${reason}:native-pause`);
            this.publishSnapshot(`${reason}:native-pause`, true);
        });
        video.addEventListener("ended", () => {
            if (!isCurrent())
                return;
            this.playRequested = false;
            this.clockSeconds = Math.max(0, finite(video.duration));
            this.setState("ended", `${reason}:native-ended`);
            this.publishPlaybackEvent("ended", `${reason}:native-ended`);
            this.publishSnapshot(`${reason}:native-ended`, true);
        });
        video.addEventListener("error", () => {
            if (!isCurrent())
                return;
            const mediaError = video.error;
            const message = mediaError
                ? `Native video MediaError ${mediaError.code}: ${mediaError.message || candidate.url}`
                : `Native video playback failed: ${candidate.url}`;
            this.handleNativeSourceFailure(new Error(message), `${reason}:native-error`, candidate, revision);
        });
        this.setState("loading", `${reason}:native-source-load`);
        this.startNativeAudioProbe(candidate.url, revision, `${reason}:native-audio-probe`);
        try {
            video.load();
        }
        catch { }
        if (this.playRequested)
            return this.playNativeVideo(`${reason}:native-explicit-play`);
        this.publishSnapshot(`${reason}:native-ready-paused`, true);
        return { accepted: true, state: this.state, reason: "Native XR video fallback is ready." };
    }
    playNativeVideo(reason) {
        const video = this.nativeVideo;
        if (!this.binding || !video || this.playbackBackend !== "html-video") {
            return { accepted: false, state: this.state, reason: "Native XR video is not bound." };
        }
        this.playRequested = true;
        this.setState("loading", `${reason}:native-play-requested`);
        if (this.activeVideoUrl) {
            this.prepareAudioTransportSource(this.activeVideoUrl, this.binding.asset.loop, `${reason}:native-audio-source`);
            this.setAudioTransportTime(Math.max(0, finite(video.currentTime)), `${reason}:native-audio-align`);
            this.primeAudioTransportFromExplicitPlay(this.activeVideoUrl, this.binding.asset.loop, `${reason}:native-audio-gesture-prime`);
        }
        let promise;
        try {
            promise = video.play();
        }
        catch (error) {
            this.lastError = errorMessage(error);
            this.playRequested = false;
            this.setState(this.nativeVideoTextureCommitted ? "paused" : "poster", `${reason}:native-play-threw`);
            this.publishSnapshot(`${reason}:native-play-threw`, true);
            return { accepted: false, state: this.state, reason: this.lastError };
        }
        if (promise && typeof promise.catch === "function") {
            const revision = this.nativeVideoRevision;
            void promise.catch((error) => {
                if (!this.isCurrentNativeVideo(revision, video))
                    return;
                this.lastError = errorMessage(error);
                this.playRequested = false;
                this.releaseMusicSuspension(`${reason}:native-play-rejected`);
                this.setState(this.nativeVideoTextureCommitted ? "paused" : "poster", `${reason}:native-play-rejected`);
                this.publishSnapshot(`${reason}:native-play-rejected`, true);
            });
        }
        this.publishSnapshot(`${reason}:native-play-accepted`, true);
        return { accepted: true, state: this.state, reason: "Native XR video play command accepted from the controller gesture." };
    }
    handleNativeSourceFailure(error, reason, candidate, revision) {
        if (!this.isCurrentNativeVideo(revision, this.nativeVideo))
            return;
        const fallback = this.getFallbackCandidate();
        if (candidate.mode === "authored" && !this.fallbackAttempted && fallback && this.playRequested) {
            this.fallbackReason = errorMessage(error);
            this.startNativeVideoCandidate(fallback, `${reason}:single-native-fallback`);
            return;
        }
        this.fail(error, reason);
    }
    isCurrentNativeVideo(revision, video) {
        return !this.disposed
            && this.playbackBackend === "html-video"
            && revision === this.nativeVideoRevision
            && !!video
            && video === this.nativeVideo;
    }
    startNativeAudioProbe(url, nativeRevision, reason) {
        const probeRevision = ++this.nativeAudioProbeRevision;
        this.nativeAudioProbePending = true;
        void fetch(url, { cache: "force-cache" })
            .then((response) => {
            if (!response.ok)
                throw new Error(`Audio-track probe failed with HTTP ${response.status} for ${url}`);
            return response.arrayBuffer();
        })
            .then((buffer) => inspectMp4AudioTrack(buffer))
            .then((hasAudio) => {
            if (probeRevision !== this.nativeAudioProbeRevision || nativeRevision !== this.nativeVideoRevision || this.playbackBackend !== "html-video")
                return;
            this.nativeAudioProbePending = false;
            const resolvedHasAudio = hasAudio
                || this.sourceHasAudioTrack
                || this.nativeElementReportsAudio(this.nativeVideo);
            this.sourceHasAudioTrack = resolvedHasAudio;
            this.audioError = resolvedHasAudio ? null : `MP4 source contains no audio track: ${url}`;
            this.audioState = resolvedHasAudio ? (this.state === "playing" ? "playing" : "ready") : "unavailable";
            this.reconcileNativeAudioOwnership(`${reason}:complete`);
            this.publishSnapshot(`${reason}:complete`, true);
        })
            .catch((error) => {
            if (probeRevision !== this.nativeAudioProbeRevision || nativeRevision !== this.nativeVideoRevision || this.playbackBackend !== "html-video")
                return;
            this.nativeAudioProbePending = false;
            this.audioError = errorMessage(error);
            this.detectNativeElementAudio(this.nativeVideo, `${reason}:fallback-element-detection`);
            this.reconcileNativeAudioOwnership(`${reason}:probe-failed`);
            this.publishSnapshot(`${reason}:probe-failed`, true);
        });
    }
    nativeElementReportsAudio(video) {
        if (!video)
            return false;
        const extended = video;
        return extended.mozHasAudio === true
            || finite(extended.webkitAudioDecodedByteCount) > 0
            || finite(extended.audioTracks?.length) > 0;
    }
    detectNativeElementAudio(video, reason) {
        if (this.sourceHasAudioTrack || !this.nativeElementReportsAudio(video))
            return;
        this.sourceHasAudioTrack = true;
        this.audioError = null;
        this.audioState = this.state === "playing" ? "playing" : "ready";
        this.reconcileNativeAudioOwnership(reason);
    }
    startNativeAudioTransportFromGesture(reason) {
        const audio = this.audioTransport;
        if (!audio || !this.activeVideoUrl || !this.binding || !this.sourceHasAudioTrack)
            return;
        this.prepareAudioTransportSource(this.activeVideoUrl, this.binding.asset.loop, `${reason}:prepare`);
        this.setAudioTransportTime(Math.max(0, finite(this.nativeVideo?.currentTime)), `${reason}:align`);
        audio.volume = 1;
        if (this.audioPrimePending || this.audioPlayPending) {
            this.audioState = "starting";
            return;
        }
        if (!audio.paused) {
            this.audioState = "playing";
            this.audioError = null;
            return;
        }
        const revision = ++this.audioPlayRevision;
        this.audioPlayPending = true;
        this.audioState = "starting";
        let promise;
        try {
            promise = audio.play();
        }
        catch (error) {
            this.audioPlayPending = false;
            this.handleAudioTransportFailure(error, `${reason}:threw`);
            return;
        }
        if (!promise || typeof promise.then !== "function") {
            this.audioPlayPending = false;
            this.audioState = "playing";
            this.audioError = null;
            return;
        }
        void promise.then(() => {
            if (revision !== this.audioPlayRevision)
                return;
            this.audioPlayPending = false;
            if (!this.playRequested || this.disposed || !this.sourceHasAudioTrack)
                return;
            this.audioState = "playing";
            this.audioError = null;
            this.publishSnapshot(`${reason}:playing`, true);
        }).catch((error) => {
            if (revision !== this.audioPlayRevision)
                return;
            this.audioPlayPending = false;
            this.handleAudioTransportFailure(error, `${reason}:rejected`);
        });
    }
    reconcileNativeAudioOwnership(reason) {
        if (this.playbackBackend !== "html-video")
            return;
        if (this.state === "playing" && this.sourceHasAudioTrack) {
            this.startNativeAudioTransportFromGesture(`${reason}:audible-video-playing`);
            this.acquireMusicSuspension(`${reason}:audible-video-playing`);
            return;
        }
        if (!this.sourceHasAudioTrack && !this.nativeAudioProbePending) {
            this.audioPlayRevision += 1;
            this.audioPlayPending = false;
            this.audioPrimeRevision += 1;
            this.audioPrimePending = false;
            try {
                this.audioTransport?.pause();
            }
            catch { }
            try {
                if (this.audioTransport)
                    this.audioTransport.volume = 1;
            }
            catch { }
            this.audioState = "unavailable";
        }
        else if (this.nativeAudioProbePending) {
            this.audioState = "loading";
        }
        this.releaseMusicSuspension(`${reason}:no-audible-video`);
    }
    releaseNativeVideoRuntime(reason) {
        this.nativeVideoRevision += 1;
        this.nativeAudioProbeRevision += 1;
        this.nativeAudioProbePending = false;
        const video = this.nativeVideo;
        this.nativeVideo = null;
        if (video) {
            try {
                video.pause();
            }
            catch { }
            try {
                video.removeAttribute("src");
            }
            catch { }
            try {
                video.load();
            }
            catch { }
            try {
                video.dataset.jamosXRProjectVideoReleaseReason = reason;
            }
            catch { }
        }
        try {
            this.nativeVideoTexture?.dispose();
        }
        catch { }
        this.nativeVideoTexture = null;
        this.nativeVideoTextureCommitted = false;
    }
    startLoadCandidate(candidate, reason) {
        const binding = this.binding;
        if (!binding || this.disposed)
            return;
        this.releaseNativeVideoRuntime(`${reason}:webcodecs-source-start`);
        this.playbackBackend = "webcodecs";
        if (candidate.mode === "authored") {
            this.fallbackUsed = false;
            this.fallbackAttempted = false;
            this.fallbackReason = null;
        }
        else {
            this.fallbackUsed = true;
            this.fallbackAttempted = true;
        }
        this.abortController?.abort();
        this.abortController = null;
        this.closeDecoderAndFrames();
        this.demuxed = null;
        this.sampleCursor = 0;
        this.decodeDropBeforeUs = 0;
        this.firstFramePresented = false;
        this.liveTextureCommitted = false;
        this.sourceHasPresentedFrame = false;
        this.flushStarted = false;
        this.flushComplete = false;
        this.lastError = null;
        this.texture.clearFrame();
        this.stopAudioTransport(`${reason}:source-change`, true);
        this.sourceHasAudioTrack = false;
        this.audioError = null;
        this.audioState = this.audioTransport ? "loading" : "unavailable";
        this.activeSourceMode = candidate.mode;
        this.activeVideoUrl = candidate.url;
        this.prepareAudioTransportSource(candidate.url, binding.asset.loop, `${reason}:${candidate.mode}-audio-source`);
        this.sourceAttempt += 1;
        const generation = this.generation;
        const sourceAttempt = this.sourceAttempt;
        const controller = new AbortController();
        this.abortController = controller;
        this.setState("loading", `${reason}:${candidate.mode}-fetch-demux`);
        this.publishSnapshot(`${reason}:${candidate.mode}-attempt-start`, true);
        void fetch(candidate.url, { signal: controller.signal, cache: "force-cache" })
            .then((response) => {
            if (!response.ok)
                throw new Error(`Video fetch failed with HTTP ${response.status} for ${candidate.url}`);
            return response.arrayBuffer();
        })
            .then((buffer) => demuxMp4(buffer))
            .then(async (demuxed) => {
            if (!this.isCurrentSourceAttempt(generation, sourceAttempt) || controller.signal.aborted)
                return;
            const support = await VideoDecoder.isConfigSupported(demuxed.config);
            if (!this.isCurrentSourceAttempt(generation, sourceAttempt) || controller.signal.aborted)
                return;
            if (!support.supported)
                throw new Error(`Unsupported XR video codec configuration: ${demuxed.config.codec}`);
            this.demuxed = { ...demuxed, config: support.config ?? demuxed.config };
            this.sourceHasAudioTrack = demuxed.hasAudioTrack;
            this.audioState = demuxed.hasAudioTrack
                ? (this.audioTransport ? "ready" : "unavailable")
                : "unavailable";
            if (!demuxed.hasAudioTrack) {
                this.audioError = `MP4 source contains no audio track: ${candidate.url}`;
                this.releaseMusicSuspension(`${reason}:${candidate.mode}-no-audio-track`);
            }
            this.clockSeconds = Math.max(0, Math.min(this.clockSeconds, demuxed.durationSeconds));
            this.setState("ready", `${reason}:${candidate.mode}-demux-ready`);
            await this.configureDecoder(this.clockSeconds, `${reason}:${candidate.mode}-decoder-ready`, sourceAttempt);
        })
            .catch((error) => {
            if (!this.isCurrentSourceAttempt(generation, sourceAttempt) || controller.signal.aborted)
                return;
            this.handleSourceFailure(error, `${reason}:${candidate.mode}-load-failed`, generation, sourceAttempt);
        });
    }
    async configureDecoder(startSeconds, reason, sourceAttempt = this.sourceAttempt) {
        const demuxed = this.demuxed;
        if (!demuxed || !this.binding || this.disposed)
            return;
        const generation = this.generation;
        if (!this.isCurrentSourceAttempt(generation, sourceAttempt))
            return;
        this.closeDecoderAndFrames();
        this.flushStarted = false;
        this.flushComplete = false;
        this.firstFramePresented = false;
        this.liveTextureCommitted = false;
        this.decodeDropBeforeUs = Math.max(0, Math.round(startSeconds * 1_000_000));
        this.sampleCursor = this.findDecodeStartSample(startSeconds);
        try {
            const decoder = new VideoDecoder({
                output: (frame) => this.handleDecodedFrame(frame, generation, sourceAttempt),
                error: (error) => {
                    if (!this.isCurrentSourceAttempt(generation, sourceAttempt))
                        return;
                    this.handleSourceFailure(error, `${reason}:decoder-error`, generation, sourceAttempt);
                },
            });
            decoder.configure(demuxed.config);
            if (!this.isCurrentSourceAttempt(generation, sourceAttempt)) {
                try {
                    decoder.close();
                }
                catch { }
                return;
            }
            this.decoder = decoder;
            this.setState(startSeconds > 0 ? "seeking" : "loading", reason);
            this.options.requestFiniteFrameWork(`xr-project-video:${reason}`);
            this.publishSnapshot(reason, true);
        }
        catch (error) {
            this.handleSourceFailure(error, `${reason}:configure-failed`, generation, sourceAttempt);
        }
    }
    findDecodeStartSample(startSeconds) {
        const samples = this.demuxed?.samples ?? [];
        if (!samples.length || startSeconds <= 0)
            return 0;
        const targetUs = startSeconds * 1_000_000;
        let selected = 0;
        for (let index = 0; index < samples.length; index += 1) {
            const sample = samples[index];
            const timestampUs = (sample.cts / Math.max(1, sample.timescale)) * 1_000_000;
            if (timestampUs > targetUs)
                break;
            if (sample.is_sync)
                selected = index;
        }
        return selected;
    }
    pumpDecoder() {
        const decoder = this.decoder;
        const samples = this.demuxed?.samples ?? [];
        if (!decoder || decoder.state !== "configured")
            return;
        const generation = this.generation;
        const sourceAttempt = this.sourceAttempt;
        while (this.sampleCursor < samples.length
            && decoder.decodeQueueSize < MAX_DECODE_QUEUE_SIZE
            && this.decodedFrameQueue.length < MAX_DECODED_FRAME_QUEUE) {
            const sample = samples[this.sampleCursor];
            this.sampleCursor += 1;
            if (!(sample.data instanceof Uint8Array))
                continue;
            const timestamp = Math.max(0, Math.round((sample.cts / Math.max(1, sample.timescale)) * 1_000_000));
            const duration = Math.max(1, Math.round((sample.duration / Math.max(1, sample.timescale)) * 1_000_000));
            try {
                decoder.decode(new EncodedVideoChunk({
                    type: sample.is_sync ? "key" : "delta",
                    timestamp,
                    duration,
                    data: sample.data,
                }));
            }
            catch (error) {
                this.handleSourceFailure(error, "decode-submit-failed", generation, sourceAttempt);
                return;
            }
        }
        if (this.sampleCursor >= samples.length && !this.flushStarted) {
            this.flushStarted = true;
            void decoder.flush().then(() => {
                if (decoder !== this.decoder || !this.isCurrentSourceAttempt(generation, sourceAttempt))
                    return;
                this.flushComplete = true;
                if (!this.sourceHasPresentedFrame && this.decodedFrameQueue.length === 0) {
                    this.handleSourceFailure(new Error("XR VideoDecoder completed without producing a presentable frame."), "decoder-produced-no-frame", generation, sourceAttempt);
                    return;
                }
                this.options.requestFiniteFrameWork("xr-project-video:decoder-flush-complete");
            }).catch((error) => {
                if (decoder !== this.decoder || !this.isCurrentSourceAttempt(generation, sourceAttempt))
                    return;
                this.handleSourceFailure(error, "decoder-flush-failed", generation, sourceAttempt);
            });
        }
    }
    handleDecodedFrame(frame, generation, sourceAttempt) {
        if (!this.isCurrentSourceAttempt(generation, sourceAttempt) || !this.binding) {
            try {
                frame.close();
            }
            catch { }
            return;
        }
        this.decodedFrames += 1;
        if (frame.timestamp + finite(frame.duration) < this.decodeDropBeforeUs) {
            try {
                frame.close();
            }
            catch { }
            this.droppedFrames += 1;
            this.options.requestFiniteFrameWork("xr-project-video:decoded-pre-seek-frame-dropped");
            return;
        }
        this.decodedFrameQueue.push(frame);
        this.decodedFrameQueue.sort((a, b) => a.timestamp - b.timestamp);
        while (this.decodedFrameQueue.length > MAX_DECODED_FRAME_QUEUE) {
            const dropped = this.decodedFrameQueue.shift();
            try {
                dropped?.close();
            }
            catch { }
            this.droppedFrames += 1;
        }
        this.options.requestFiniteFrameWork("xr-project-video:decoded-frame-ready");
    }
    presentFrame(frame, reason) {
        const binding = this.binding;
        if (!binding) {
            try {
                frame.close();
            }
            catch { }
            return;
        }
        this.texture.setFrame(frame);
        this.presentedFrames += 1;
        this.sourceHasPresentedFrame = true;
        if (!this.liveTextureCommitted) {
            this.liveTextureCommitted = true;
            this.options.onTextureCommit(binding.cardIndex, this.texture, reason);
            this.options.onPlaybackOpen(binding.cardIndex, reason);
        }
        this.publishSnapshot(reason, true);
    }
    reachedEnd() {
        const duration = this.getDuration();
        return duration > 0
            && this.clockSeconds >= duration - 0.015
            && this.sampleCursor >= (this.demuxed?.samples.length ?? 0)
            && this.decodedFrameQueue.length === 0
            && this.flushComplete;
    }
    getDuration() {
        if (this.playbackBackend === "html-video" && this.nativeVideo) {
            return Number.isFinite(this.nativeVideo.duration) && this.nativeVideo.duration > 0
                ? this.nativeVideo.duration
                : 0;
        }
        return Math.max(0, this.demuxed?.durationSeconds ?? 0);
    }
    handleSourceFailure(error, reason, generation, sourceAttempt) {
        if (!this.isCurrentSourceAttempt(generation, sourceAttempt))
            return;
        const currentUrl = this.activeVideoUrl;
        const currentMode = this.activeSourceMode;
        if (!this.sourceHasPresentedFrame && this.playRequested && currentUrl && (currentMode === "authored" || currentMode === "fallback")) {
            this.fallbackReason = errorMessage(error);
            this.startNativeVideoCandidate({ mode: currentMode, url: currentUrl }, `${reason}:native-decoder-fallback`);
            return;
        }
        const fallback = this.getFallbackCandidate();
        const mayFallback = this.activeSourceMode === "authored"
            && !this.sourceHasPresentedFrame
            && this.playRequested
            && !this.fallbackAttempted
            && !!fallback;
        if (mayFallback && fallback) {
            this.fallbackReason = errorMessage(error);
            const binding = this.binding;
            if (binding) {
                this.options.onPosterRestore(binding.cardIndex, binding.posterTexture, `${reason}:retain-poster-before-fallback`);
            }
            this.setState("loading", `${reason}:fallback-authorized`);
            this.startLoadCandidate(fallback, `${reason}:single-fallback`);
            return;
        }
        this.fail(error, reason);
    }
    fail(error, reason) {
        const binding = this.binding;
        this.lastError = errorMessage(error);
        this.playRequested = false;
        this.stopAudioTransport(`${reason}:video-failure`, true);
        this.abortController?.abort();
        this.abortController = null;
        this.closeDecoderAndFrames();
        this.releaseNativeVideoRuntime(`${reason}:failure`);
        this.playbackBackend = null;
        this.setState("error", reason);
        if (binding) {
            this.options.onPosterRestore(binding.cardIndex, binding.posterTexture, `${reason}:restore-poster`);
            this.options.onPlaybackClosed(binding.cardIndex, reason);
        }
        this.publishSnapshot(reason, true);
    }
    releaseRuntime(reason, clearTexture) {
        this.stopAudioTransport(`${reason}:release-runtime`, true);
        this.abortController?.abort();
        this.abortController = null;
        this.closeDecoderAndFrames();
        this.releaseNativeVideoRuntime(reason);
        this.demuxed = null;
        this.sampleCursor = 0;
        this.decodeDropBeforeUs = 0;
        this.clockSeconds = 0;
        this.firstFramePresented = false;
        this.liveTextureCommitted = false;
        this.sourceHasPresentedFrame = false;
        this.activeSourceMode = null;
        this.activeVideoUrl = null;
        this.playbackBackend = null;
        this.fallbackUsed = false;
        this.fallbackAttempted = false;
        this.fallbackReason = null;
        this.playRequested = false;
        this.flushStarted = false;
        this.flushComplete = false;
        this.lastError = null;
        this.sourceHasAudioTrack = false;
        this.audioError = null;
        this.audioState = this.audioTransport ? "idle" : "unavailable";
        if (clearTexture)
            this.texture.clearFrame();
        void reason;
    }
    closeDecoderAndFrames() {
        const decoder = this.decoder;
        this.decoder = null;
        if (decoder) {
            try {
                if (decoder.state !== "closed")
                    decoder.close();
            }
            catch { }
        }
        for (const frame of this.decodedFrameQueue) {
            try {
                frame.close();
            }
            catch { }
        }
        this.decodedFrameQueue.length = 0;
    }
    isCurrentGeneration(generation) {
        return !this.disposed && generation === this.generation;
    }
    isCurrentSourceAttempt(generation, sourceAttempt) {
        return this.isCurrentGeneration(generation) && sourceAttempt === this.sourceAttempt;
    }
    setState(state, reason) {
        if (this.state === state)
            return;
        const previous = this.state;
        this.state = state;
        this.reconcileAudioForStateTransition(previous, state, reason);
        this.publishSnapshot(reason, true);
    }
    createAudioTransport() {
        if (typeof Audio !== "function")
            return null;
        try {
            const audio = new Audio();
            audio.preload = "auto";
            audio.crossOrigin = "anonymous";
            audio.muted = false;
            audio.volume = 1;
            audio.addEventListener("loadedmetadata", () => {
                this.applyPendingAudioSeek("loadedmetadata");
            });
            audio.addEventListener("error", () => {
                const expected = this.normalizeMediaUrl(this.activeVideoUrl);
                const current = this.normalizeMediaUrl(audio.currentSrc || audio.src);
                if (!expected || (current && current !== expected))
                    return;
                const mediaError = audio.error;
                const detail = mediaError
                    ? `MediaError ${mediaError.code}: ${mediaError.message || "XR project video audio failed."}`
                    : "XR project video audio transport failed.";
                this.handleAudioTransportFailure(new Error(detail), "audio-element-error");
            });
            return audio;
        }
        catch (error) {
            this.audioError = errorMessage(error);
            this.audioState = "unavailable";
            return null;
        }
    }
    normalizeMediaUrl(url) {
        const raw = String(url ?? "").trim();
        if (!raw)
            return "";
        try {
            const base = typeof window !== "undefined" ? window.location.href : "http://localhost/";
            return new URL(raw, base).href;
        }
        catch {
            return raw;
        }
    }
    prepareAudioTransportSource(url, loop, reason) {
        const audio = this.audioTransport;
        if (!audio) {
            this.audioState = "unavailable";
            this.audioError = "HTMLAudioElement is unavailable in this XR browser.";
            return;
        }
        const normalized = this.normalizeMediaUrl(url);
        const current = this.normalizeMediaUrl(audio.currentSrc || audio.src);
        try {
            audio.loop = !!loop;
            audio.muted = false;
            if (!current || current !== normalized) {
                this.audioPrimeRevision += 1;
                this.audioPrimePending = false;
                this.audioPlayRevision += 1;
                this.audioPlayPending = false;
                this.audioGesturePrimed = false;
                try {
                    audio.pause();
                }
                catch { }
                audio.volume = 1;
                audio.src = url;
                this.pendingAudioSeekSeconds = 0;
                audio.load();
            }
            audio.dataset.jamosXRProjectVideoAudioAuthority = "PASS69.170-event-driven-existing-playback-state";
            audio.dataset.jamosXRProjectVideoAudioReason = reason;
        }
        catch (error) {
            this.handleAudioTransportFailure(error, `${reason}:prepare-source-failed`);
        }
    }
    primeAudioTransportFromExplicitPlay(url, loop, reason) {
        const audio = this.audioTransport;
        if (!audio || this.audioGesturePrimed || this.audioPrimePending)
            return;
        this.prepareAudioTransportSource(url, loop, reason);
        if (this.audioGesturePrimed || this.audioPrimePending)
            return;
        const revision = ++this.audioPrimeRevision;
        this.audioPrimePending = true;
        this.audioState = "starting";
        audio.volume = 0;
        audio.muted = false;
        try {
            audio.dataset.jamosXRProjectVideoAudioPrimeReason = reason;
        }
        catch { }
        let playPromise;
        try {
            playPromise = audio.play();
        }
        catch (error) {
            this.audioPrimePending = false;
            audio.volume = 1;
            this.handleAudioTransportFailure(error, `${reason}:audio-prime-threw`);
            return;
        }
        const settlePrime = () => {
            if (revision !== this.audioPrimeRevision || this.disposed)
                return;
            this.audioPrimePending = false;
            this.audioGesturePrimed = true;
            const nativeProbeOwnsSilentPrime = this.playbackBackend === "html-video"
                && this.playRequested
                && this.nativeAudioProbePending;
            if (this.state === "playing" && this.playRequested && this.sourceHasAudioTrack) {
                this.setAudioTransportTime(this.clockSeconds, `${reason}:promote-prime-to-playing`);
                audio.volume = 1;
                this.audioState = "playing";
                this.audioError = null;
            }
            else if (nativeProbeOwnsSilentPrime) {
                audio.volume = 0;
                this.audioState = "loading";
            }
            else {
                try {
                    audio.pause();
                }
                catch { }
                audio.volume = 1;
                this.audioState = this.sourceHasAudioTrack ? "ready" : "loading";
            }
            this.publishSnapshot(`${reason}:audio-gesture-primed`, true);
        };
        if (!playPromise || typeof playPromise.then !== "function") {
            settlePrime();
            return;
        }
        void playPromise.then(settlePrime).catch((error) => {
            if (revision !== this.audioPrimeRevision)
                return;
            this.audioPrimePending = false;
            this.audioGesturePrimed = false;
            audio.volume = 1;
            this.handleAudioTransportFailure(error, `${reason}:audio-prime-rejected`);
        });
    }
    setAudioTransportTime(seconds, reason) {
        this.pendingAudioSeekSeconds = Math.max(0, finite(seconds));
        this.applyPendingAudioSeek(reason);
    }
    applyPendingAudioSeek(reason) {
        const audio = this.audioTransport;
        if (!audio || audio.readyState === 0)
            return;
        const duration = Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : Number.MAX_SAFE_INTEGER;
        const target = Math.max(0, Math.min(duration, this.pendingAudioSeekSeconds));
        try {
            if (Math.abs(finite(audio.currentTime) - target) > 0.02)
                audio.currentTime = target;
            audio.dataset.jamosXRProjectVideoAudioSeekReason = reason;
        }
        catch { }
    }
    reconcileAudioForStateTransition(previous, next, reason) {
        if (this.playbackBackend === "html-video") {
            if (next === "playing")
                this.reconcileNativeAudioOwnership(`${reason}:native-state-playing`);
            else if (next === "paused" || next === "poster" || next === "ended" || next === "error" || next === "unbound" || next === "disposed") {
                this.releaseMusicSuspension(`${reason}:native-state-not-playing`);
                this.audioState = this.sourceHasAudioTrack
                    ? (next === "paused" ? "paused" : "idle")
                    : (this.nativeAudioProbePending ? "loading" : "unavailable");
            }
            void previous;
            return;
        }
        if (next === "playing") {
            if (this.sourceHasAudioTrack) {
                this.acquireMusicSuspension(`${reason}:audible-video-playing`);
                this.startAudioTransport(`${reason}:audible-video-playing`);
            }
            else {
                this.releaseMusicSuspension(`${reason}:silent-video-playing`);
                this.audioState = "unavailable";
            }
            return;
        }
        // Loading/ready/seeking are transient parts of an already-playing command.
        // They do not release music ownership or pause audio. Only semantic pause or
        // stop boundaries do work.
        if (next === "paused") {
            this.pauseAudioTransport(`${reason}:video-paused`);
            return;
        }
        if (next === "poster" || next === "ended" || next === "error" || next === "unbound" || next === "disposed") {
            this.stopAudioTransport(`${reason}:video-stopped`, true);
            return;
        }
        void previous;
    }
    acquireMusicSuspension(reason) {
        const binding = this.binding;
        if (!binding || this.musicSuspendedByVideo)
            return;
        this.musicSuspendedByVideo = true;
        this.options.onVideoPlaybackStarted?.(binding.cardIndex, reason);
    }
    releaseMusicSuspension(reason) {
        const binding = this.binding;
        if (!this.musicSuspendedByVideo)
            return;
        this.musicSuspendedByVideo = false;
        if (binding)
            this.options.onVideoPlaybackStopped?.(binding.cardIndex, reason);
    }
    startAudioTransport(reason) {
        const binding = this.binding;
        const audio = this.audioTransport;
        if (!binding || !this.playRequested)
            return;
        if (!this.sourceHasAudioTrack) {
            this.audioError = this.audioError ?? `MP4 source contains no audio track: ${this.activeVideoUrl ?? "unknown"}`;
            this.stopAudioTransport(`${reason}:no-audio-track`, true);
            this.audioState = "unavailable";
            return;
        }
        if (!audio || !this.activeVideoUrl) {
            this.audioState = "unavailable";
            this.audioError = "XR project video audio transport is unavailable.";
            this.releaseMusicSuspension(`${reason}:audio-transport-unavailable`);
            return;
        }
        this.prepareAudioTransportSource(this.activeVideoUrl, binding.asset.loop, reason);
        this.setAudioTransportTime(this.clockSeconds, `${reason}:align-on-play-command`);
        audio.volume = 1;
        if (this.audioPrimePending || this.audioPlayPending) {
            this.audioState = "starting";
            return;
        }
        if (!audio.paused) {
            this.audioState = "playing";
            this.audioError = null;
            return;
        }
        const revision = ++this.audioPlayRevision;
        this.audioPlayPending = true;
        this.audioState = "starting";
        let playPromise;
        try {
            playPromise = audio.play();
        }
        catch (error) {
            this.audioPlayPending = false;
            this.handleAudioTransportFailure(error, `${reason}:play-threw`);
            return;
        }
        if (!playPromise || typeof playPromise.then !== "function") {
            this.audioPlayPending = false;
            this.audioState = "playing";
            this.audioError = null;
            return;
        }
        void playPromise.then(() => {
            if (revision !== this.audioPlayRevision)
                return;
            this.audioPlayPending = false;
            if (!this.binding || !this.playRequested || this.disposed)
                return;
            this.audioState = "playing";
            this.audioError = null;
            this.publishSnapshot(`${reason}:audio-playing`, true);
        }).catch((error) => {
            if (revision !== this.audioPlayRevision)
                return;
            this.audioPlayPending = false;
            this.handleAudioTransportFailure(error, `${reason}:play-rejected`);
        });
    }
    holdAudioTransportForSeek(reason) {
        this.audioPlayRevision += 1;
        this.audioPlayPending = false;
        const audio = this.audioTransport;
        try {
            audio?.pause();
        }
        catch { }
        this.audioState = this.sourceHasAudioTrack ? "ready" : "unavailable";
        try {
            if (audio)
                audio.dataset.jamosXRProjectVideoAudioSeekHoldReason = reason;
        }
        catch { }
        // Seeking is part of the active video command. Keep immersive music
        // suspended until the seek resolves to playing, paused, ended, or error.
    }
    pauseAudioTransport(reason) {
        this.audioPlayRevision += 1;
        this.audioPlayPending = false;
        const audio = this.audioTransport;
        try {
            audio?.pause();
        }
        catch { }
        this.audioState = this.sourceHasAudioTrack ? "paused" : "unavailable";
        this.releaseMusicSuspension(reason);
    }
    stopAudioTransport(reason, reset) {
        this.audioPlayRevision += 1;
        this.audioPlayPending = false;
        this.audioPrimeRevision += 1;
        this.audioPrimePending = false;
        const audio = this.audioTransport;
        try {
            audio?.pause();
        }
        catch { }
        if (reset) {
            this.pendingAudioSeekSeconds = 0;
            try {
                if (audio && audio.readyState > 0)
                    audio.currentTime = 0;
            }
            catch { }
        }
        this.audioState = this.sourceHasAudioTrack ? "idle" : (audio ? "idle" : "unavailable");
        this.releaseMusicSuspension(reason);
    }
    handleAudioTransportFailure(error, reason) {
        this.audioPlayRevision += 1;
        this.audioPlayPending = false;
        this.audioError = errorMessage(error);
        this.audioState = "error";
        try {
            this.audioTransport?.pause();
        }
        catch { }
        this.releaseMusicSuspension(reason);
        this.publishSnapshot(reason, true);
    }
    publishPlaybackEvent(phase, reason) {
        const binding = this.binding;
        if (!binding)
            return;
        const audioDisposition = this.nativeAudioProbePending
            ? "detecting"
            : (this.sourceHasAudioTrack ? "audible" : "silent");
        this.options.onPlaybackEvent?.({
            phase,
            cardIndex: binding.cardIndex,
            projectId: binding.projectId,
            projectLabel: binding.projectLabel,
            playbackState: this.state,
            audioDisposition,
            reason,
        });
    }
    publishSnapshot(reason, force = false) {
        const snapshot = this.getSnapshot();
        if (!force
            && this.lastSnapshotState === snapshot.state
            && Math.abs(this.lastSnapshotProgress - snapshot.progress) < PROGRESS_PUBLISH_EPSILON)
            return;
        this.lastSnapshotState = snapshot.state;
        this.lastSnapshotProgress = snapshot.progress;
        this.options.onSnapshot?.(snapshot, reason);
    }
    dispose() {
        this.dispatch({ type: "dispose" });
    }
    getDiagnostics() {
        return {
            ...this.getSnapshot(),
            policy: "one-settled-project-card-native-video-primary-webcodecs-nondom-fallback-single-entry-proxy-event-driven-audio-detection",
            playbackBackend: this.playbackBackend,
            audio: {
                authority: "PASS69.170-event-driven-existing-playback-state",
                htmlAudioElementBacked: !!this.audioTransport,
                perFramePolling: false,
                explicitPlayGesturePrimed: this.audioGesturePrimed,
                gesturePrimePending: this.audioPrimePending,
                sourceHasAudioTrack: this.sourceHasAudioTrack,
                state: this.audioState,
                error: this.audioError,
                musicSuspendedByVideo: this.musicSuspendedByVideo,
            },
            texture: {
                name: this.playbackBackend === "html-video" ? this.nativeVideoTexture?.name ?? null : this.texture.name,
                videoFrameBacked: this.playbackBackend === "webcodecs",
                htmlVideoElementBacked: this.playbackBackend === "html-video",
            },
            lastPublishedAt: nowMs(),
        };
    }
}
export default XRProjectVideoPlaybackAuthority;
