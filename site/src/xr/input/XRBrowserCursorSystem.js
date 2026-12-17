import * as THREE from 'three';
/**
 * XR-browser-web cursor bridge.
 *
 * This class intentionally does not render a DOM cursor, DOM magnifier, or DOM ripple.
 * It forwards XR-browser controller/raycast semantics into XRNativeCursorSystem so
 * the XR-native cursor stack remains the only visual owner.
 */
export class XRBrowserCursorSystem {
    nativeCursor;
    isSubmissionAllowed;
    enabled;
    lastSourceId = null;
    lastInputPhase = null;
    listeners = new Set();
    nativeCursorListener;
    constructor(options) {
        this.nativeCursor = options.nativeCursor;
        this.isSubmissionAllowed = options.isSubmissionAllowed ?? null;
        this.enabled = options.enabled ?? true;
        this.nativeCursorListener = (event) => this.emit(event);
        this.nativeCursor.addSemanticListener(this.nativeCursorListener);
    }
    setEnabled(enabled) {
        const next = !!enabled;
        if (this.enabled === next)
            return;
        this.enabled = next;
        if (!next)
            this.clearInteractionState();
    }
    isEnabled() {
        return this.enabled;
    }
    releaseOwnershipForImmersive(reason = 'immersive-entry') {
        void reason;
        this.setEnabled(false);
        this.detachControllerBindings();
        this.releaseArbiterClaims();
        this.clearInteractionState({
            hasHit: false,
            point: new THREE.Vector3(),
            normal: null,
            target: null,
            sourceKind: 'controller-ray',
            handedness: 'none',
        });
    }
    acceptOwnershipForBrowserXR() {
        this.setEnabled(true);
    }
    clearHover() {
        this.nativeCursor.setHoverState(false);
        this.lastInputPhase = null;
    }
    clearPressedState() {
        this.nativeCursor.setPressState(false);
        this.nativeCursor.setGrabState(false);
    }
    detachControllerBindings() {
        this.lastSourceId = null;
    }
    releaseArbiterClaims() {
        // XRBrowserCursorSystem currently does not own a direct arbiter reference.
        // This hook exists so mode-transfer code can clear bridge ownership without
        // reaching into private implementation details.
    }
    submit(input) {
        if (!this.enabled || !this.canSubmit())
            return;
        this.lastSourceId = input.sourceId ?? null;
        this.lastInputPhase = input.phase;
        if (input.phase === 'hover-end') {
            this.clearInteractionState(input.hit);
            return;
        }
        this.nativeCursor.setRaycastHit(input.hit);
        switch (input.phase) {
            case 'hover-start':
            case 'hover-move':
                this.nativeCursor.setHoverState(!!input.hit.hasHit);
                break;
            case 'press-start':
            case 'press-move':
                this.nativeCursor.setPressState(true);
                break;
            case 'press-end':
                this.nativeCursor.setPressState(false);
                break;
            case 'grab-start':
            case 'grab-move':
                this.nativeCursor.setGrabState(true);
                break;
            case 'grab-end':
                this.nativeCursor.setGrabState(false);
                break;
        }
    }
    submitRaycastHit(hit) {
        this.submit({ phase: hit.hasHit ? 'hover-move' : 'hover-end', hit });
    }
    clear() {
        this.clearInteractionState();
    }
    clearInput() {
        this.clearInteractionState();
    }
    getLastInputSnapshot() {
        return { sourceId: this.lastSourceId, phase: this.lastInputPhase };
    }
    clearInteractionState(hit) {
        const clearHit = hit ?? {
            hasHit: false,
            point: new THREE.Vector3(),
            normal: null,
            target: null,
            sourceKind: 'controller-ray',
            handedness: 'none',
        };
        this.lastSourceId = null;
        this.lastInputPhase = null;
        this.nativeCursor.setRaycastHit(clearHit);
        this.nativeCursor.setHoverState(false);
        this.nativeCursor.setPressState(false);
        this.nativeCursor.setGrabState(false);
        this.nativeCursor.clearProjectIconMagnifierTarget();
    }
    submitWorldEndpoint(point, sourceId = 'xr-browser-web') {
        this.submit({
            phase: 'hover-move',
            sourceId,
            hit: {
                hasHit: true,
                point,
                normal: null,
                target: null,
                sourceId,
                sourceKind: 'controller-ray',
                handedness: 'none',
            },
        });
    }
    addEventListener(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }
    dispose() {
        this.clearInteractionState();
        this.nativeCursor.removeSemanticListener(this.nativeCursorListener);
        this.listeners.clear();
    }
    canSubmit() {
        if (!this.isSubmissionAllowed)
            return true;
        try {
            return !!this.isSubmissionAllowed();
        }
        catch {
            return false;
        }
    }
    emit(event) {
        for (const listener of this.listeners)
            listener(event);
    }
}
