export class XRModalityClassifier {
    classify(source) {
        if (!source)
            return "unknown";
        if (source.hand)
            return "hand";
        // Pass 69.17: Jam OS XR does not use headset gaze as a UI modality.
        if (source.targetRayMode === "gaze")
            return "unknown";
        if (source.targetRayMode === "screen")
            return "screen";
        if (source.gamepad || source.targetRayMode === "tracked-pointer")
            return "controller";
        return "unknown";
    }
    normalizeHandedness(value) {
        return value === "left" || value === "right" ? value : "none";
    }
}
