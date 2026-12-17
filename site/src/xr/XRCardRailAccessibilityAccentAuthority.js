import * as THREE from 'three';
import { sharedXRAccessibilitySessionAuthority } from './XRAccessibilitySessionAuthority.js';

export const XR_ACCESSIBILITY_ACCENT_ORANGE = 0xff8a00;

const IMMERSIVE_OUTER_STROKE_CANONICAL = 'window_border_rounded_ROOT__OuterStroke';
const IMMERSIVE_OUTER_STROKE_CANONICAL_LOWER = IMMERSIVE_OUTER_STROKE_CANONICAL.toLowerCase();

function matchesCanonicalOuterStroke(name) {
    const value = String(name ?? '');
    if (!value)
        return false;
    const lower = value.toLowerCase();
    if (lower === IMMERSIVE_OUTER_STROKE_CANONICAL_LOWER)
        return true;
    if (!lower.startsWith(IMMERSIVE_OUTER_STROKE_CANONICAL_LOWER))
        return false;
    const suffix = value.slice(IMMERSIVE_OUTER_STROKE_CANONICAL.length);
    return suffix.length > 0 && /^[\s_-]/.test(suffix);
}

function isImmersiveOuterStroke(object) {
    if (!object?.isMesh)
        return false;
    return matchesCanonicalOuterStroke(object?.userData?.name)
        || matchesCanonicalOuterStroke(object?.name);
}

function materialList(material) {
    return Array.isArray(material) ? material.filter(Boolean) : material ? [material] : [];
}

export class XRCardRailAccessibilityAccentAuthority {
    scope = 'unknown';
    active = false;
    disposed = false;
    records = new Map();
    registrations = 0;
    unsubscribeAccessibility = null;

    constructor(options = {}) {
        this.scope = String(options.scope ?? 'unknown');
        this.unsubscribeAccessibility = sharedXRAccessibilitySessionAuthority.subscribe((state) => {
            this.setActive(state?.kind === 'active', `accessibility:${String(state?.kind ?? 'outside-session')}`);
        });
    }

    registerMaterial(material, metadata = {}) {
        if (this.disposed)
            return false;
        let added = false;
        for (const candidate of materialList(material)) {
            if (!candidate?.color?.isColor)
                continue;
            const key = candidate.uuid;
            if (this.records.has(key))
                continue;
            this.records.set(key, {
                material: candidate,
                originalColor: candidate.color.clone(),
                metadata: { ...metadata },
            });
            this.registrations += 1;
            this.applyRecord(this.records.get(key));
            added = true;
        }
        return added;
    }

    registerImmersiveCardRoot(root, metadata = {}) {
        if (!root?.traverse)
            return 0;
        let count = 0;
        root.traverse((object) => {
            if (!isImmersiveOuterStroke(object))
                return;
            if (this.registerMaterial(object.material, {
                ...metadata,
                role: 'immersive-authored-outer-stroke',
                objectName: String(object?.name ?? ''),
                authoredName: String(object?.userData?.name ?? ''),
            })) {
                count += 1;
            }
        });
        return count;
    }

    registerSpatialShell(shell, metadata = {}) {
        let count = 0;
        if (this.registerMaterial(shell?.outerRing?.material, {
            ...metadata,
            role: 'spatial-outer-ring',
        })) count += 1;
        if (this.registerMaterial(shell?.outerGlow?.material, {
            ...metadata,
            role: 'spatial-outer-glow',
        })) count += 1;
        return count;
    }

    setActive(enabled, reason = 'unspecified') {
        if (this.disposed)
            return false;
        const next = enabled === true;
        if (this.active === next)
            return false;
        this.active = next;
        for (const record of this.records.values())
            this.applyRecord(record);
        this.lastReason = String(reason);
        return true;
    }

    applyRecord(record) {
        const material = record?.material;
        if (!material?.color?.isColor)
            return;
        if (this.active)
            material.color.setHex(XR_ACCESSIBILITY_ACCENT_ORANGE);
        else
            material.color.copy(record.originalColor);
        material.needsUpdate = true;
    }

    getDiagnostics() {
        return Object.freeze({
            contract: 'pass69.459-xr-accessibility-orange-outer-accent-only-white-inner-stroke-untouched-event-driven',
            scope: this.scope,
            active: this.active,
            targetMaterialCount: this.records.size,
            registrations: this.registrations,
            accentHex: '#ff8a00',
            lastReason: this.lastReason ?? null,
        });
    }

    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        try { this.unsubscribeAccessibility?.(); } catch { }
        this.unsubscribeAccessibility = null;
        // Restore authored/default colors before releasing references so a shared
        // material cannot remain orange after a rail is retired.
        for (const record of this.records.values()) {
            try {
                if (record?.material?.color?.isColor) {
                    record.material.color.copy(record.originalColor);
                    record.material.needsUpdate = true;
                }
            }
            catch { }
        }
        this.records.clear();
    }
}
