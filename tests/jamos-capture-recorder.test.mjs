import assert from "node:assert/strict";
import test from "node:test";
import {
    JamOSPerimeterGestureRecognizer,
    resolveCaptureDimensions,
    createPerimeterRect,
} from "../site/src/JamOSCaptureRecorder.js";

function pointer(clientX, clientY, pointerId = 1, timeStamp = 0) {
    return {
        clientX,
        clientY,
        pointerId,
        pointerType: "mouse",
        button: 0,
        isPrimary: true,
        timeStamp,
        target: { closest: () => null },
    };
}

function trace(recognizer, points, startTime = 0) {
    recognizer.handlePointerDown(pointer(points[0][0], points[0][1], 1, startTime));
    points.slice(1, -1).forEach(([x, y], index) => {
        recognizer.handlePointerMove(pointer(x, y, 1, startTime + (index + 1) * 20));
    });
    const last = points.at(-1);
    recognizer.handlePointerUp(pointer(last[0], last[1], 1, startTime + points.length * 20));
}

test("capture dimensions preserve the active aspect ratio", () => {
    assert.deepEqual(resolveCaptureDimensions(1920, 1080, "1080p"), {
        width: 1920,
        height: 1080,
        aspectRatio: 16 / 9,
        preset: "1080p",
        label: "1080p",
        frameRate: 60,
        videoBitsPerSecond: 18_000_000,
    });

    const portrait = resolveCaptureDimensions(1080, 1920, "4k");
    assert.equal(portrait.width, 2160);
    assert.equal(portrait.height, 3840);
    assert.equal(portrait.aspectRatio, 9 / 16);
});

test("perimeter recognition is centered on the physical viewport edges", () => {
    const rect = createPerimeterRect(1000, 600);
    assert.equal(rect.left, 0);
    assert.equal(rect.top, 0);
    assert.equal(rect.right, 999);
    assert.equal(rect.bottom, 599);
    assert.equal(rect.band, 24);
});

test("tracing tolerance accepts travel inside the thicker tactile guide band", () => {
    const completed = [];
    const recognizer = new JamOSPerimeterGestureRecognizer({
        viewportProvider: () => ({ width: 1000, height: 600 }),
        onComplete: (gesture) => completed.push(gesture),
    });
    const rect = createPerimeterRect(1000, 600);
    const inset = rect.traceBand - 2;

    trace(recognizer, [
        [(rect.left + rect.right) / 2, rect.band - 1],
        [rect.right - inset, rect.band - 1],
        [rect.right - inset, (rect.top + rect.bottom) / 2],
        [rect.right - inset, rect.bottom - inset],
        [(rect.left + rect.right) / 2, rect.bottom - inset],
        [inset, rect.bottom - inset],
        [inset, (rect.top + rect.bottom) / 2],
        [inset, rect.band - 1],
        [(rect.left + rect.right) / 2, rect.band - 1],
    ]);

    assert.equal(completed.length, 1);
    assert.equal(completed[0].direction, "clockwise");
}); 

test("clockwise recognition accepts a complete loop from any side", () => {
    const rect = createPerimeterRect(1000, 600);
    const loop = [
        [(rect.left + rect.right) / 2, rect.top],
        [rect.right, rect.top],
        [rect.right, (rect.top + rect.bottom) / 2],
        [rect.right, rect.bottom],
        [(rect.left + rect.right) / 2, rect.bottom],
        [rect.left, rect.bottom],
        [rect.left, (rect.top + rect.bottom) / 2],
        [rect.left, rect.top],
    ];

    [0, 2, 4, 6].forEach((startIndex) => {
        const completed = [];
        const recognizer = new JamOSPerimeterGestureRecognizer({
            viewportProvider: () => ({ width: 1000, height: 600 }),
            onComplete: (gesture) => completed.push(gesture),
        });
        const rotated = loop.slice(startIndex).concat(loop.slice(0, startIndex));
        trace(recognizer, [...rotated, rotated[0]]);
        assert.equal(completed.length, 1);
        assert.equal(completed[0].direction, "clockwise");
    });
});

test("clockwise perimeter traces produce a start direction", () => {
    const completed = [];
    const recognizer = new JamOSPerimeterGestureRecognizer({
        viewportProvider: () => ({ width: 1000, height: 600 }),
        onComplete: (gesture) => completed.push(gesture),
    });
    const rect = createPerimeterRect(1000, 600);

    trace(recognizer, [
        [rect.left, rect.top],
        [(rect.left + rect.right) / 2, rect.top],
        [rect.right, rect.top],
        [rect.right, (rect.top + rect.bottom) / 2],
        [rect.right, rect.bottom],
        [(rect.left + rect.right) / 2, rect.bottom],
        [rect.left, rect.bottom],
        [rect.left, (rect.top + rect.bottom) / 2],
        [rect.left, rect.top],
    ]);

    assert.equal(completed.length, 1);
    assert.equal(completed[0].direction, "clockwise");
    assert.equal(recognizer.state, "dormant");
});

test("counterclockwise perimeter traces produce a stop direction", () => {
    const completed = [];
    const recognizer = new JamOSPerimeterGestureRecognizer({
        viewportProvider: () => ({ width: 1000, height: 600 }),
        onComplete: (gesture) => completed.push(gesture),
    });
    const rect = createPerimeterRect(1000, 600);

    trace(recognizer, [
        [rect.left, rect.top],
        [rect.left, (rect.top + rect.bottom) / 2],
        [rect.left, rect.bottom],
        [(rect.left + rect.right) / 2, rect.bottom],
        [rect.right, rect.bottom],
        [rect.right, (rect.top + rect.bottom) / 2],
        [rect.right, rect.top],
        [(rect.left + rect.right) / 2, rect.top],
        [rect.left, rect.top],
    ]);

    assert.equal(completed.length, 1);
    assert.equal(completed[0].direction, "counterclockwise");
});

test("incomplete traces are ignored without completing the gesture", () => {
    const completed = [];
    const recognizer = new JamOSPerimeterGestureRecognizer({
        viewportProvider: () => ({ width: 1000, height: 600 }),
        onComplete: (gesture) => completed.push(gesture),
    });
    const rect = createPerimeterRect(1000, 600);

    trace(recognizer, [
        [rect.left, rect.top],
        [rect.right, rect.top],
        [rect.right, rect.bottom],
    ]);

    assert.equal(completed.length, 0);
    assert.equal(recognizer.state, "dormant");
});

test("implicit touch capture is tolerated but competing capture aborts", () => {
    const recognizer = new JamOSPerimeterGestureRecognizer({
        viewportProvider: () => ({ width: 1000, height: 600 }),
    });
    const rect = createPerimeterRect(1000, 600);
    const pointerTarget = { closest: () => null };
    const down = pointer(rect.left, rect.top);
    down.pointerType = "touch";
    down.target = pointerTarget;

    recognizer.handlePointerDown(down);
    recognizer.handlePointerCapture({
        pointerId: 1,
        target: pointerTarget,
    });
    assert.equal(recognizer.state, "tracing");

    recognizer.handlePointerCapture({
        pointerId: 1,
        target: { closest: () => null },
    });
    assert.equal(recognizer.state, "dormant");
});
