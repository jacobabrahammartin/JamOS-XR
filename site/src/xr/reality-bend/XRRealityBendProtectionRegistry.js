const PROTECTED_MARKERS = Object.freeze([
    'jamosXRRealityBendProtected',
    'jamosXRRealityBendExempt',
    'jamosXRInteractionBlocked',
    'jamosXRNativeCursorVisual',
    'jamosXRInputPresentation',
    'jamosXRAboutArcOrbRole',
    'jamosXRKeyboardKey',
    'jamosXRSettingsControl',
    'jamosXRPanelControl',
    'jamosXRCardRailSurface',
]);

const ALLOW_MARKERS = Object.freeze([
    'jamosXRRealityBendAllow',
    'jamosXRRealityBendEnvironmentAllow',
]);

function objectHasTruthyMarker(object, markers) {
    let current = object ?? null;
    while (current) {
        const data = current.userData ?? null;
        if (data) {
            for (const marker of markers) {
                if (data[marker] === true || (marker === 'jamosXRAboutArcOrbRole' && data[marker]))
                    return true;
            }
        }
        current = current.parent ?? null;
    }
    return false;
}

function objectHasAllowMarker(object) {
    let current = object ?? null;
    while (current) {
        const data = current.userData ?? null;
        if (data) {
            for (const marker of ALLOW_MARKERS) {
                if (data[marker] === true)
                    return true;
            }
        }
        current = current.parent ?? null;
    }
    return false;
}

function firstMatchingHit(list, pointer) {
    if (!Array.isArray(list))
        return null;
    const pointerId = pointer?.id ?? pointer?.pointerId ?? '';
    for (const hit of list) {
        if (!hit)
            continue;
        if (pointerId && hit.pointerId && hit.pointerId !== pointerId)
            continue;
        if (pointer?.index != null && hit.controllerIndex != null && hit.controllerIndex !== pointer.index)
            continue;
        return hit;
    }
    return null;
}

export class XRRealityBendProtectionRegistry {
    protectedObjects = new WeakSet();
    allowedObjects = new WeakSet();
    diagnostics = {
        pass: 'PASS69.495-opt-in-responder-registry-environment-surface-reaction',
        lastReason: 'constructor',
        lastBlocked: false,
        lastPointerId: '',
        lastTargetId: '',
        protectedCountApprox: 0,
        allowedCountApprox: 0,
    };

    protect(object, reason = 'protected') {
        if (!object?.isObject3D)
            return false;
        this.protectedObjects.add(object);
        object.userData.jamosXRRealityBendProtected = true;
        this.diagnostics.protectedCountApprox += 1;
        this.diagnostics.lastReason = reason;
        return true;
    }

    allow(object, reason = 'allow') {
        if (!object?.isObject3D)
            return false;
        this.allowedObjects.add(object);
        object.userData.jamosXRRealityBendAllow = true;
        this.diagnostics.allowedCountApprox += 1;
        this.diagnostics.lastReason = reason;
        return true;
    }

    markProtected(object, reason = 'protected') {
        return this.protect(object, reason);
    }

    markAllowed(object, reason = 'allow') {
        return this.allow(object, reason);
    }

    unprotect(object) {
        if (object?.userData)
            object.userData.jamosXRRealityBendProtected = false;
        return true;
    }

    unallow(object) {
        if (object?.userData)
            object.userData.jamosXRRealityBendAllow = false;
        return true;
    }

    isAllowedObject(object) {
        return !!object && (this.allowedObjects.has(object) || objectHasAllowMarker(object));
    }

    isProtectedObject(object) {
        if (!object)
            return false;
        if (this.isAllowedObject(object))
            return false;
        return this.protectedObjects.has(object) || objectHasTruthyMarker(object, PROTECTED_MARKERS);
    }

    isResponderAllowedObject(object) {
        if (!object)
            return false;
        if (objectHasTruthyMarker(object, PROTECTED_MARKERS) && object?.userData?.jamosXRRealityBendResponderAllowProtected !== true)
            return false;
        return this.isAllowedObject(object) || objectHasTruthyMarker(object, ['jamosXRRealityBendResponder']);
    }

    findPointerHit(pointer, context = {}) {
        return firstMatchingHit(context.uiHits, pointer)
            ?? firstMatchingHit(context.arcSpineHits, pointer)
            ?? firstMatchingHit(context.semanticHits, pointer)
            ?? firstMatchingHit(context.panelHits, pointer)
            ?? null;
    }

    evaluatePointerTarget(pointer, context = {}) {
        if (!pointer || pointer.kind !== 'controller') {
            this.recordBlock(pointer, null, 'non-controller-source');
            return { protected: true, reason: 'non-controller-source', hit: null };
        }
        const mode = String(context.mode ?? '').toLowerCase();
        if (mode && mode !== 'xr-vr' && mode !== 'xr-ar') {
            this.recordBlock(pointer, null, `non-immersive-mode:${mode}`);
            return { protected: true, reason: `non-immersive-mode:${mode}`, hit: null };
        }
        const nativeCursorState = context.nativeCursorState ?? null;
        if (nativeCursorState?.hasHit === true) {
            const target = nativeCursorState.target ?? null;
            if (this.isAllowedObject(target)) {
                this.recordAllow(pointer, 'native-cursor-explicit-allow');
                return { protected: false, reason: 'native-cursor-explicit-allow', hit: null };
            }
            this.recordBlock(pointer, { object: target }, 'native-cursor-hit-target');
            return { protected: true, reason: 'native-cursor-hit-target', hit: null };
        }
        const hit = this.findPointerHit(pointer, context);
        if (hit) {
            const object = hit.object ?? hit.target?.object ?? hit.target?.root ?? null;
            if (this.isAllowedObject(object)) {
                this.recordAllow(pointer, 'explicit-allow-hit');
                return { protected: false, reason: 'explicit-allow-hit', hit };
            }
            this.recordBlock(pointer, hit, 'live-hit-target');
            return { protected: true, reason: 'live-hit-target', hit };
        }
        if (pointer.hovered === true || pointer.lastTargetId) {
            this.recordBlock(pointer, null, pointer.hovered === true ? 'pointer-hovered-target' : 'pointer-last-target-active');
            return { protected: true, reason: pointer.hovered === true ? 'pointer-hovered-target' : 'pointer-last-target-active', hit: null };
        }
        this.recordAllow(pointer, 'empty-space');
        return { protected: false, reason: 'empty-space', hit: null };
    }

    isProtectedPointerTarget(pointer, context = {}) {
        return this.evaluatePointerTarget(pointer, context).protected;
    }

    recordBlock(pointer, hit, reason) {
        this.diagnostics.lastReason = reason;
        this.diagnostics.lastBlocked = true;
        this.diagnostics.lastPointerId = String(pointer?.id ?? '');
        this.diagnostics.lastTargetId = String(hit?.target?.id ?? hit?.object?.name ?? pointer?.lastTargetId ?? '');
    }

    recordAllow(pointer, reason) {
        this.diagnostics.lastReason = reason;
        this.diagnostics.lastBlocked = false;
        this.diagnostics.lastPointerId = String(pointer?.id ?? '');
        this.diagnostics.lastTargetId = '';
    }

    getDiagnostics() {
        return { ...this.diagnostics };
    }
}
