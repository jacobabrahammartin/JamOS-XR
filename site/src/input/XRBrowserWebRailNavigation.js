const clampAxis = (value) => {
    const finite = Number.isFinite(value) ? value : 0;
    return Math.max(-1, Math.min(1, finite));
};
/**
 * Resolve a one-dimensional browser rail step from a Quest controller stick.
 *
 * Meta Quest's flat browser surface is not an immersive XRInputSource contract.
 * Browser/OS revisions may expose the controller's useful rail gesture on either
 * reported Gamepad axis, including transposed X/Y layouts. Rail mode is one
 * dimensional, so the strongest intentional cardinal deflection is authoritative.
 * Grid mode must not use this helper because it requires true two-dimensional
 * topology.
 */
export function resolveXRBrowserWebRailStep(axisX, axisY, options = {}) {
    const x = clampAxis(axisX);
    const y = clampAxis(axisY);
    const magnitudeX = Math.abs(x);
    const magnitudeY = Math.abs(y);
    const deadzone = Math.max(0, Math.min(0.95, Number(options.deadzone ?? 0.42)));
    const dominanceRatio = Math.max(1, Number(options.dominanceRatio ?? 1.18));
    const xActive = magnitudeX >= deadzone;
    const yActive = magnitudeY >= deadzone;
    if (!xActive && !yActive) {
        return { step: 0, sourceAxis: 'none', sourceValue: 0, magnitudeX, magnitudeY };
    }
    let sourceAxis;
    if (xActive && !yActive)
        sourceAxis = 'x';
    else if (yActive && !xActive)
        sourceAxis = 'y';
    else if (magnitudeX >= magnitudeY * dominanceRatio)
        sourceAxis = 'x';
    else if (magnitudeY >= magnitudeX * dominanceRatio)
        sourceAxis = 'y';
    else
        sourceAxis = magnitudeX >= magnitudeY ? 'x' : 'y';
    const sourceValue = sourceAxis === 'x' ? x : y;
    return {
        step: (sourceValue < 0 ? -1 : 1),
        sourceAxis,
        sourceValue,
        magnitudeX,
        magnitudeY,
    };
}
