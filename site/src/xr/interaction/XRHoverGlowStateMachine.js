import * as THREE from 'three';
import { defaultXR3DGlowModeAuthority } from './XR3DGlowModeAuthority.js';
const PHASE_TRANSITIONS = Object.freeze({
    idle: Object.freeze({ ENTER: 'entering', DISPOSE: 'disposed' }),
    entering: Object.freeze({ LEAVE: 'exiting', SETTLED_ON: 'hovered', DISPOSE: 'disposed' }),
    hovered: Object.freeze({ LEAVE: 'exiting', DISPOSE: 'disposed' }),
    exiting: Object.freeze({ ENTER: 'entering', SETTLED_OFF: 'idle', DISPOSE: 'disposed' }),
    disposed: Object.freeze({}),
});
const PROFILE_DEFAULTS = Object.freeze({
    'selection-glb': Object.freeze({ bodyStrength: 1.15, textStrength: 0.92, rimStrength: 0.22, maxRimMeshes: 24 }),
    'selection-icon': Object.freeze({ bodyStrength: 1.35, textStrength: 1.05, rimStrength: 0.30, maxRimMeshes: 8 }),
    'selection-text': Object.freeze({ bodyStrength: 0, textStrength: 1.15, rimStrength: 0.34, maxRimMeshes: 16 }),
});
const TEXT_NAME_PATTERN = /(3d[_\s-]*text|text|title|subtitle|caption|label|glyph|header|footer|copy)/i;
const EXCLUDED_NAME_PATTERN = /(hit[_\s-]*(proxy|plane)|raycast|interaction[_\s-]*proxy|solid[_\s-]*trigger|invisible[_\s-]*plane|video|media[_\s-]*surface|poster)/i;
const CARD_PANEL_SURFACE_PATTERN = /(glass[_\s-]*backing[_\s-]*rounded|baked[_\s-]*front[_\s-]*glass[_\s-]*decal|window[_\s-]*border[_\s-]*rounded|card[_\s-]*(glass|panel)|front[_\s-]*glass)/i;
const NEUTRAL_NATIVE_GLOW = new THREE.Color(0xffffff);
const BLACK = new THREE.Color(0x000000);
const ENTER_SPEED = 18;
const EXIT_SPEED = 22;
const SETTLE_EPSILON = 0.0025;
const CONTENT_CHANGED_EVENT = 'jamos:xr-hover-glow-content-changed';
export const XR_HOVER_GLOW_MATERIALS_COMPILED_EVENT = 'jamos:xr-hover-glow-materials-compiled';
const DIRECT_HOVER_DEFAULTS = Object.freeze({ bodyBoost: 0.72, textBoost: 0.56, rimBoost: 0.20 });
// PASS69.198 — immersive rail per-layer glow contribution profile.
// These values scale both the authored material lift and the matching rounded
// contour. The remaining two authored panel roles retain PASS69.196's 0.58
// contribution until explicitly tuned.
const IMMERSIVE_RAIL_GLOW_LAYER_STRENGTH = Object.freeze({
    'glass-body': 0.22,
    'front-glass-decal': 0.35,
    'outer-stroke': 0.80,
    'inner-stroke': 0.58,
    'front-glow-decal': 0.58,
    other: 1.0,
});
function safeNow() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function clamp01(value) {
    return THREE.MathUtils.clamp(Number.isFinite(value) ? value : 0, 0, 1);
}
function isMesh(object) {
    return object.isMesh === true;
}
function hasTextMetadata(object) {
    const data = object.userData ?? {};
    return data.jamosXRHoverGlowRole === 'text'
        || data.jamosXRProjectsMeshGlyph === true
        || data.jamosXRProjectsTextPresentation != null
        || data.jamosXRProjectsTextRegion != null
        || data.jamosXRTextMaterialAuthority != null;
}
function isTextObject(object, root) {
    let cursor = object;
    while (cursor) {
        if (cursor.userData?.jamosXRHoverGlowRole === 'body')
            return false;
        if (hasTextMetadata(cursor))
            return true;
        // Do not infer that an entire authored "Black Text Box" preview is text
        // merely because its container name contains the word text. Explicitly
        // classified generated text descendants are detected before this boundary.
        if (cursor.userData?.jamosXRHoverGlowExcludeSubtreeExceptText === true)
            return false;
        if (TEXT_NAME_PATTERN.test(cursor.name))
            return true;
        if (cursor === root)
            return false;
        cursor = cursor.parent;
    }
    return false;
}
function isExcludedObject(object, root, text, descriptor) {
    let cursor = object;
    while (cursor) {
        const data = cursor.userData ?? {};
        // Some authored preview surfaces own generated 3D text as descendants.
        // Exclude the preview body subtree while allowing explicitly classified
        // text descendants to remain enrolled in the same root-owned glow actor.
        if (data.jamosXRHoverGlowExcludeSubtreeExceptText === true && !text)
            return true;
        if (data.jamosXRHoverGlowExclude === true
            || data.jamosXRProjectsMediaSurface === true
            || data.jamosXRSectionGeneratedHitPlane === true
            || data.jamosXRHitProxy === true
            || data.jamosXRPrimitiveProxy === true
            || data.jamosXRCardBodyHitPanel === true
            || data.jamosXRInvisibleTrigger === true
            || data.jamosXRInputOnlyHitTarget === true
            || data.jamosXRNoRenderedPixels === true
            || data.jamosXRHoverGlowShell === true)
            return true;
        if (descriptor.includeNameExcludedVisualMeshes !== true
            && cursor !== root
            && EXCLUDED_NAME_PATTERN.test(cursor.name))
            return true;
        if (cursor === root)
            return false;
        cursor = cursor.parent;
    }
    return false;
}
function supportsGlow(material) {
    const candidate = material;
    const explicitlyAllowed = material.userData?.jamosXRHoverGlowAllowCustomShader === true;
    const customShaderHook = Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile')
        || Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey');
    if (!explicitlyAllowed && (candidate.isShaderMaterial === true || candidate.isRawShaderMaterial === true || customShaderHook)) {
        return false;
    }
    return candidate.color instanceof THREE.Color || candidate.emissive instanceof THREE.Color;
}
function cloneMaterialForHoverGlow(material) {
    const clone = material.clone();
    if (material.userData?.jamosXRHoverGlowAllowCustomShader !== true)
        return clone;
    // Material.clone() does not reliably carry instance-level shader hooks. The
    // utility-button decal uses an existing onBeforeCompile path with shared
    // selected-state uniforms, so preserve that hook on the temporary glow clone
    // without changing glow timing, strength, shells, or ownership.
    if (Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile')) {
        clone.onBeforeCompile = material.onBeforeCompile;
    }
    if (Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey')) {
        const sourceProgramCacheKey = material.customProgramCacheKey.bind(material);
        clone.customProgramCacheKey = () => sourceProgramCacheKey();
    }
    clone.userData.jamosXRHoverGlowCustomShaderClone = true;
    clone.needsUpdate = true;
    return clone;
}
function hasUsableColor(color) {
    if (!(color instanceof THREE.Color))
        return false;
    return Math.max(color.r, color.g, color.b) > 0.0025;
}
function makeHuePreservingGlowColor(source) {
    const result = source.clone();
    const max = Math.max(result.r, result.g, result.b);
    if (max <= 0.0025)
        return NEUTRAL_NATIVE_GLOW.clone();
    // Scale all RGB channels together. This raises luminance without rotating hue,
    // which prevents blue/yellow authored materials from being forced toward green.
    result.multiplyScalar(1 / max);
    return result;
}
function resolveObjectGlowColorOverride(object, root) {
    let cursor = object;
    while (cursor) {
        const value = cursor.userData?.jamosXRHoverGlowColorOverride;
        if (value != null) {
            try {
                return new THREE.Color(value);
            }
            catch { }
        }
        if (cursor === root)
            break;
        cursor = cursor.parent;
    }
    return null;
}
function resolveNativeGlowColor(original, descriptor, object, root) {
    void descriptor;
    const objectOverride = resolveObjectGlowColorOverride(object, root);
    if (objectOverride)
        return makeHuePreservingGlowColor(objectOverride);
    if (hasUsableColor(original.color))
        return makeHuePreservingGlowColor(original.color);
    if (hasUsableColor(original.emissive))
        return makeHuePreservingGlowColor(original.emissive);
    return NEUTRAL_NATIVE_GLOW.clone();
}
function hasAuthoredSourceChroma(source) {
    return source.vertexColors === true || source.map != null || source.emissiveMap != null;
}
function resolveSourceChromaTint(source, object, root) {
    // Preserve the material tint as a multiplier over its texture/vertex colors.
    // An active semantic control may publish a temporary tint override without
    // modifying or replacing its authored material.
    const objectOverride = resolveObjectGlowColorOverride(object, root);
    if (objectOverride)
        return objectOverride;
    if (hasUsableColor(source.color))
        return source.color.clone();
    return NEUTRAL_NATIVE_GLOW.clone();
}
function copySourceChromaChannels(source, target) {
    target.map = source.map ?? source.emissiveMap ?? null;
    target.alphaMap = source.alphaMap ?? null;
    target.alphaTest = source.alphaTest;
    target.vertexColors = source.vertexColors === true;
    target.premultipliedAlpha = source.premultipliedAlpha;
    target.needsUpdate = true;
}
function containsOrEquals(ancestor, object) {
    let cursor = object;
    while (cursor) {
        if (cursor === ancestor)
            return true;
        cursor = cursor.parent;
    }
    return false;
}
function roundedRectShape(width, height, radius) {
    const w = Math.max(0.0001, width);
    const h = Math.max(0.0001, height);
    const r = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
    const x = -w * 0.5;
    const y = -h * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(x + r, y);
    shape.lineTo(x + w - r, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + r);
    shape.lineTo(x + w, y + h - r);
    shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    shape.lineTo(x + r, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    return shape;
}
function roundedRectFrameGeometry(width, height, radius, thickness) {
    const outer = roundedRectShape(width, height, radius);
    const safeThickness = Math.max(0.0005, Math.min(thickness, width * 0.25, height * 0.25));
    const innerWidth = Math.max(0.0001, width - safeThickness * 2);
    const innerHeight = Math.max(0.0001, height - safeThickness * 2);
    const innerRadius = Math.max(0, radius - safeThickness);
    outer.holes.push(roundedRectShape(innerWidth, innerHeight, innerRadius));
    return new THREE.ShapeGeometry(outer, 24);
}
function resolveImmersiveRailGlowLayerRole(object, root) {
    let cursor = object;
    while (cursor) {
        const name = String(cursor.name ?? '').toLowerCase();
        if (name.includes('glassbody'))
            return 'glass-body';
        if (name.includes('bakedfrontglassdecal'))
            return 'front-glass-decal';
        if (name.includes('outerstroke'))
            return 'outer-stroke';
        if (name.includes('innerstroke'))
            return 'inner-stroke';
        if (name.includes('bakedfrontglowdecal'))
            return 'front-glow-decal';
        if (cursor === root)
            return 'other';
        cursor = cursor.parent;
    }
    return 'other';
}
function resolveImmersiveRailGlowLayerStrength(role) {
    return IMMERSIVE_RAIL_GLOW_LAYER_STRENGTH[role];
}
function resolveImmersiveRailAuthoredMaterialStrength(role, layerStrength) {
    // Both baked front decals are oversized transparent carrier quads. Their
    // requested glow contribution is expressed entirely by exact rounded
    // contours fitted to the authored support geometry. Brightening either quad
    // can reveal a rectangular authoring footprint at grazing XR angles.
    return role === 'front-glass-decal' || role === 'front-glow-decal'
        ? 0
        : layerStrength;
}
function geometryLocalBox(mesh) {
    const geometry = mesh.geometry;
    if (!geometry?.getAttribute('position'))
        return null;
    if (!geometry.boundingBox)
        geometry.computeBoundingBox();
    return geometry.boundingBox?.clone() ?? null;
}
function boxFromObjectLocalSpace(source, target, sourceBox) {
    source.updateWorldMatrix(true, false);
    target.updateWorldMatrix(true, false);
    const targetWorldInverse = target.matrixWorld.clone().invert();
    const sourceToTarget = targetWorldInverse.multiply(source.matrixWorld);
    const result = new THREE.Box3().makeEmpty();
    for (const x of [sourceBox.min.x, sourceBox.max.x]) {
        for (const y of [sourceBox.min.y, sourceBox.max.y]) {
            for (const z of [sourceBox.min.z, sourceBox.max.z]) {
                result.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(sourceToTarget));
            }
        }
    }
    return result.isEmpty() ? null : result;
}
function resolveRoundedSurfaceSupportBox(mesh, root, role, ownBox) {
    const supportRole = role === 'front-glass-decal'
        ? 'glass-body'
        : role === 'front-glow-decal'
            ? 'outer-stroke'
            : null;
    if (!supportRole) {
        return { box: ownBox, authority: 'source-layer-local-geometry' };
    }
    const parent = mesh.parent;
    if (!parent)
        return { box: ownBox, authority: `${role}-own-geometry-no-parent` };
    const support = parent.children.find((child) => {
        const candidate = child;
        return candidate.isMesh
            && candidate !== mesh
            && resolveImmersiveRailGlowLayerRole(candidate, root) === supportRole;
    });
    if (!support)
        return { box: ownBox, authority: `${role}-own-geometry-no-${supportRole}-sibling` };
    const supportLocalBox = geometryLocalBox(support);
    if (!supportLocalBox)
        return { box: ownBox, authority: `${role}-own-geometry-invalid-${supportRole}` };
    const transformed = boxFromObjectLocalSpace(support, mesh, supportLocalBox);
    return transformed
        ? { box: transformed, authority: `${supportRole}-sibling-exact-local-width-height-center` }
        : { box: ownBox, authority: `${role}-own-geometry-transform-failed` };
}
function hasCardPanelSurfaceIdentity(object, root) {
    if (resolveImmersiveRailGlowLayerRole(object, root) !== 'other')
        return true;
    let cursor = object;
    while (cursor) {
        if (CARD_PANEL_SURFACE_PATTERN.test(cursor.name))
            return true;
        if (cursor === root)
            return false;
        cursor = cursor.parent;
    }
    return false;
}
function transition(actor, signal) {
    actor.phase = PHASE_TRANSITIONS[actor.phase][signal] ?? actor.phase;
}
function transitionDirectFocus(focus, signal) {
    focus.phase = PHASE_TRANSITIONS[focus.phase][signal] ?? focus.phase;
}
function sourceKeyFallback(sourceKey) {
    const normalized = String(sourceKey ?? '').trim();
    return normalized || 'xr-source:unknown';
}
function sourceTargetMembershipKey(sourceKey, targetId) {
    return `${sourceKeyFallback(sourceKey)}|${String(targetId ?? '').trim()}`;
}
function isProxyLikeTarget(target, root) {
    const object = target.object ?? null;
    if (object && object !== root)
        return true;
    const kind = String(target.kind ?? '');
    if (/(proxy|hit[_\s-]*plane|trigger|raycast|interaction[_\s-]*surface)/i.test(kind))
        return true;
    if (object) {
        const data = object.userData ?? {};
        if (data.jamosXRHitProxy === true
            || data.jamosXRPrimitiveProxy === true
            || data.jamosXRCardBodyHitPanel === true
            || data.jamosXRSectionGeneratedHitPlane === true
            || data.jamosXRInvisibleTrigger === true
            || data.jamosXRInputOnlyHitTarget === true
            || data.jamosXRNoRenderedPixels === true)
            return true;
        if (/(proxy|hit[_\s-]*plane|trigger|raycast|invisible)/i.test(object.name))
            return true;
    }
    return false;
}
function inferProxyProfile(target) {
    const semantic = `${String(target.kind ?? '')} ${String(target.hoverTarget?.type ?? '')}`;
    if (/(text|label|caption|title|glyph)/i.test(semantic))
        return 'selection-text';
    if (/(icon|button|control|close|toggle|slider|dock|menu|folder)/i.test(semantic))
        return 'selection-icon';
    return 'selection-glb';
}
export class XRHoverGlowStateMachine {
    actors = new Map();
    actorKeyBySourceTarget = new Map();
    // Semantic hover ownership survives mode masking. Re-enabling glow while a
    // controller ray remains stationary can therefore restore the actor without
    // requiring an artificial hover-end/hover-start cycle or frame polling.
    heldTargetsByMembership = new Map();
    requestFiniteFrameWork = () => undefined;
    contentListenerInstalled = false;
    unsubscribeGlowMode;
    contentListener = (event) => {
        const custom = event;
        const root = custom.detail?.root;
        if (!root)
            return;
        this.dispatch({ type: 'content-changed', root, reason: String(custom.detail?.reason ?? 'content-changed') });
    };
    constructor() {
        this.installContentListener();
        this.unsubscribeGlowMode = defaultXR3DGlowModeAuthority.subscribe((snapshot) => this.handleGlowModeChanged(snapshot), false);
    }
    setRequestFiniteFrameWork(callback) {
        this.requestFiniteFrameWork = callback ?? (() => undefined);
    }
    dispatch(event) {
        const handlers = {
            'hover-enter': (input) => this.reduceHoverEnter(input),
            'hover-leave': (input) => this.reduceHoverLeave(input),
            'content-changed': (input) => this.reduceContentChanged(input),
            clear: (input) => this.reduceClear(input),
        };
        handlers[event.type](event);
    }
    hasActiveFrameWork() {
        for (const actor of this.actors.values()) {
            if (actor.rebuildRequested || actor.phase === 'entering' || actor.phase === 'exiting')
                return true;
            for (const focus of actor.directFocusByKey.values()) {
                if (focus.phase === 'entering' || focus.phase === 'exiting')
                    return true;
            }
        }
        return false;
    }
    update(dt) {
        const step = THREE.MathUtils.clamp(Number(dt) || 0, 0, 0.1);
        // PASS69.217 — Map iteration remains valid when deleting the current entry,
        // so no snapshot array is required for either actors or direct focus lanes.
        for (const actor of this.actors.values()) {
            if (actor.rebuildRequested)
                this.rebuildActor(actor);
            const targetWeight = actor.phase === 'entering' || actor.phase === 'hovered' ? 1 : 0;
            const speed = targetWeight > actor.weight ? ENTER_SPEED : EXIT_SPEED;
            const alpha = 1 - Math.exp(-speed * step);
            actor.weight = THREE.MathUtils.lerp(actor.weight, targetWeight, alpha);
            for (const focus of actor.directFocusByKey.values()) {
                const focusTargetWeight = focus.phase === 'entering' || focus.phase === 'hovered' ? 1 : 0;
                const focusSpeed = focusTargetWeight > focus.weight ? ENTER_SPEED * 1.18 : EXIT_SPEED * 1.18;
                const focusAlpha = 1 - Math.exp(-focusSpeed * step);
                focus.weight = THREE.MathUtils.lerp(focus.weight, focusTargetWeight, focusAlpha);
                if (focusTargetWeight === 1 && Math.abs(1 - focus.weight) <= SETTLE_EPSILON) {
                    focus.weight = 1;
                    transitionDirectFocus(focus, 'SETTLED_ON');
                }
                if (focusTargetWeight === 0 && focus.weight <= SETTLE_EPSILON) {
                    focus.weight = 0;
                    transitionDirectFocus(focus, 'SETTLED_OFF');
                    actor.directFocusByKey.delete(focus.focusKey);
                }
            }
            this.applyActorWeight(actor, actor.weight);
            if (targetWeight === 1 && Math.abs(1 - actor.weight) <= SETTLE_EPSILON) {
                actor.weight = 1;
                this.applyActorWeight(actor, 1);
                transition(actor, 'SETTLED_ON');
            }
            if (targetWeight === 0 && actor.weight <= SETTLE_EPSILON) {
                actor.weight = 0;
                this.applyActorWeight(actor, 0);
                transition(actor, 'SETTLED_OFF');
                for (const [source, targetId] of actor.targetIdBySource) {
                    this.actorKeyBySourceTarget.delete(sourceTargetMembershipKey(source, targetId));
                }
                actor.targetIdBySource.clear();
                actor.directFocusKeyBySource.clear();
                actor.directFocusByKey.clear();
                actor.sources.clear();
                const idleRetention = actor.descriptor.retainCompiledBindingsWhenIdle === true
                    ? 'retain'
                    : 'release';
                const idleCommands = {
                    retain: () => undefined,
                    release: () => {
                        this.releaseActor(actor);
                        this.actors.delete(actor.actorKey);
                    },
                };
                idleCommands[idleRetention]();
            }
        }
    }
    clear(reason = 'clear') {
        this.dispatch({ type: 'clear', reason });
    }
    clearTargetIds(targetIds, _reason = 'targeted-clear') {
        const ids = new Set(targetIds.map((targetId) => String(targetId).trim()).filter((targetId) => targetId.length > 0));
        if (ids.size === 0)
            return;
        for (const [membershipKey, held] of Array.from(this.heldTargetsByMembership.entries())) {
            if (!ids.has(held.target.id))
                continue;
            this.heldTargetsByMembership.delete(membershipKey);
            this.actorKeyBySourceTarget.delete(membershipKey);
        }
        for (const [actorKey, actor] of Array.from(this.actors.entries())) {
            const ownedByTargetSet = Array.from(actor.targetIds).some((targetId) => ids.has(targetId));
            if (!ownedByTargetSet)
                continue;
            transition(actor, 'DISPOSE');
            this.releaseActor(actor);
            for (const [source, targetId] of actor.targetIdBySource) {
                this.actorKeyBySourceTarget.delete(sourceTargetMembershipKey(source, targetId));
            }
            actor.targetIdBySource.clear();
            actor.directFocusKeyBySource.clear();
            actor.directFocusByKey.clear();
            actor.sources.clear();
            this.actors.delete(actorKey);
        }
    }
    dispose() {
        this.clear('dispose');
        this.unsubscribeGlowMode();
        if (this.contentListenerInstalled && typeof window !== 'undefined') {
            window.removeEventListener(CONTENT_CHANGED_EVENT, this.contentListener);
            this.contentListenerInstalled = false;
        }
    }
    getReport() {
        return {
            actorCount: this.actors.size,
            heldHoverCount: this.heldTargetsByMembership.size,
            activeFrameWork: this.hasActiveFrameWork(),
            actors: Array.from(this.actors.values()).map((actor) => ({
                actorKey: actor.actorKey,
                targetId: actor.target.id,
                targetIds: Array.from(actor.targetIds),
                phase: actor.phase,
                weight: Number(actor.weight.toFixed(4)),
                sources: Array.from(actor.sources),
                directFocuses: Array.from(actor.directFocusByKey.values()).map((focus) => ({
                    focusKey: focus.focusKey,
                    root: focus.root.name,
                    phase: focus.phase,
                    weight: Number(focus.weight.toFixed(4)),
                    sources: Array.from(focus.sources),
                })),
                root: actor.root.name,
                association: actor.association,
                colorMode: actor.overrideGlowColor ? 'override' : 'native',
                bindings: actor.bindings.length,
                roundedPanel: actor.roundedPanel
                    ? {
                        width: Number(actor.roundedPanel.geometry.boundingBox?.getSize(new THREE.Vector3()).x.toFixed(4) ?? 0),
                        height: Number(actor.roundedPanel.geometry.boundingBox?.getSize(new THREE.Vector3()).y.toFixed(4) ?? 0),
                        visible: actor.roundedPanel.mesh.visible,
                        strength: actor.roundedPanel.strength,
                        layerRole: actor.roundedPanel.layerRole,
                    }
                    : null,
                surfaceRoundedPanelCount: actor.surfaceRoundedPanels.length,
                surfaceRoundedPanels: actor.surfaceRoundedPanels.map((panel) => ({
                    source: panel.mesh.userData.jamosXRHoverGlowRoundedPanelSource ?? '',
                    width: Number(panel.geometry.boundingBox?.getSize(new THREE.Vector3()).x.toFixed(4) ?? 0),
                    height: Number(panel.geometry.boundingBox?.getSize(new THREE.Vector3()).y.toFixed(4) ?? 0),
                    visible: panel.mesh.visible,
                    strength: panel.strength,
                    layerRole: panel.layerRole,
                })),
                rebuildRequested: actor.rebuildRequested,
            })),
            glowMode: defaultXR3DGlowModeAuthority.getSnapshot(),
            generatedAt: safeNow(),
            policy: 'semantic-target-event-driven-root-owned-proxy-linked-native-color-direct-subroot-boost-rounded-card-panel-per-layer-strength-all-authored-surface-contours-finite-state-material-isolation',
        };
    }
    installContentListener() {
        if (this.contentListenerInstalled || typeof window === 'undefined')
            return;
        window.addEventListener(CONTENT_CHANGED_EVENT, this.contentListener);
        this.contentListenerInstalled = true;
    }
    resolveHoverVisual(target) {
        const explicit = target.hoverVisual ?? null;
        const explicitRoot = explicit?.root ?? null;
        const targetRoot = target.root ?? null;
        const object = target.object ?? null;
        const implicitRoot = !explicitRoot
            && targetRoot
            && object
            && targetRoot !== object
            && isProxyLikeTarget(target, targetRoot)
            ? targetRoot
            : null;
        const root = explicitRoot ?? implicitRoot;
        if (!root)
            return null;
        const descriptor = explicit
            ? explicit
            : { root, profile: inferProxyProfile(target) };
        const ownershipKey = String(descriptor.ownershipKey ?? '').trim();
        return {
            descriptor,
            root,
            actorKey: ownershipKey ? `owner:${ownershipKey}` : `root:${root.uuid}`,
            association: explicitRoot ? 'explicit-hover-visual' : 'implicit-proxy-root',
        };
    }
    reduceHoverEnter(event) {
        const targetId = String(event.target.id ?? '').trim();
        if (!targetId)
            return;
        const source = sourceKeyFallback(event.sourceKey);
        const membershipKey = sourceTargetMembershipKey(source, targetId);
        this.heldTargetsByMembership.set(membershipKey, { target: event.target, sourceKey: source });
        const resolved = this.resolveHoverVisual(event.target);
        if (!resolved)
            return;
        const modeScope = resolved.descriptor.modeScope ?? 'global';
        if (!defaultXR3DGlowModeAuthority.isScopeEnabled(modeScope)) {
            this.reduceHoverLeave({ type: 'hover-leave', targetId, sourceKey: source });
            return;
        }
        const previousActorKey = this.actorKeyBySourceTarget.get(membershipKey);
        if (previousActorKey && previousActorKey !== resolved.actorKey) {
            const previousActor = this.actors.get(previousActorKey);
            if (previousActor?.targetIdBySource.get(source) === targetId) {
                previousActor.targetIdBySource.delete(source);
                this.removeDirectFocusSource(previousActor, source);
                previousActor.sources.delete(source);
                if (previousActor.sources.size === 0)
                    transition(previousActor, 'LEAVE');
            }
        }
        let actor = this.actors.get(resolved.actorKey) ?? null;
        if (!actor) {
            actor = {
                actorKey: resolved.actorKey,
                sources: new Set(),
                targetIdBySource: new Map(),
                targetIds: new Set(),
                directFocusByKey: new Map(),
                directFocusKeyBySource: new Map(),
                target: event.target,
                descriptor: resolved.descriptor,
                root: resolved.root,
                association: resolved.association,
                overrideGlowColor: resolved.descriptor.colorMode === 'override' && resolved.descriptor.color != null
                    ? new THREE.Color(resolved.descriptor.color)
                    : null,
                textShellColor: resolved.descriptor.textShellColor != null
                    ? new THREE.Color(resolved.descriptor.textShellColor)
                    : null,
                phase: 'idle',
                weight: 0,
                bindings: [],
                roundedPanel: null,
                surfaceRoundedPanels: [],
                rebuildRequested: true,
            };
            this.actors.set(resolved.actorKey, actor);
        }
        const previousTargetIdForSource = actor.targetIdBySource.get(source);
        if (previousTargetIdForSource && previousTargetIdForSource !== targetId) {
            this.actorKeyBySourceTarget.delete(sourceTargetMembershipKey(source, previousTargetIdForSource));
        }
        actor.sources.add(source);
        actor.targetIdBySource.set(source, targetId);
        actor.targetIds.add(targetId);
        actor.target = event.target;
        actor.descriptor = resolved.descriptor;
        actor.association = resolved.association;
        actor.overrideGlowColor = resolved.descriptor.colorMode === 'override' && resolved.descriptor.color != null
            ? new THREE.Color(resolved.descriptor.color)
            : null;
        actor.textShellColor = resolved.descriptor.textShellColor != null
            ? new THREE.Color(resolved.descriptor.textShellColor)
            : null;
        if (actor.root !== resolved.root) {
            this.releaseActor(actor);
            actor.directFocusByKey.clear();
            actor.directFocusKeyBySource.clear();
            actor.root = resolved.root;
            actor.rebuildRequested = true;
        }
        this.updateDirectFocusForSource(actor, source, resolved.descriptor);
        this.actorKeyBySourceTarget.set(membershipKey, actor.actorKey);
        transition(actor, 'ENTER');
        this.wake(`hover-enter:${targetId}:${resolved.association}`);
    }
    reduceHoverLeave(event) {
        const targetId = String(event.targetId ?? '').trim();
        if (!targetId)
            return;
        const source = sourceKeyFallback(event.sourceKey);
        const membershipKey = sourceTargetMembershipKey(source, targetId);
        this.heldTargetsByMembership.delete(membershipKey);
        let actorKey = this.actorKeyBySourceTarget.get(membershipKey) ?? null;
        if (!actorKey) {
            for (const candidate of this.actors.values()) {
                if (candidate.targetIdBySource.get(source) !== targetId)
                    continue;
                actorKey = candidate.actorKey;
                break;
            }
        }
        this.actorKeyBySourceTarget.delete(membershipKey);
        if (!actorKey)
            return;
        const actor = this.actors.get(actorKey);
        if (!actor || actor.targetIdBySource.get(source) !== targetId)
            return;
        actor.targetIdBySource.delete(source);
        this.removeDirectFocusSource(actor, source);
        actor.sources.delete(source);
        if (actor.sources.size > 0) {
            this.wake(`direct-hover-leave:${targetId}:base-retained`);
            return;
        }
        transition(actor, 'LEAVE');
        this.wake(`hover-leave:${targetId}:visual-root-owned`);
    }
    updateDirectFocusForSource(actor, source, descriptor) {
        const requestedRoot = descriptor.directHoverRoot ?? null;
        const directRoot = requestedRoot
            && requestedRoot !== actor.root
            && containsOrEquals(actor.root, requestedRoot)
            ? requestedRoot
            : null;
        const nextFocusKey = directRoot ? `direct:${directRoot.uuid}` : null;
        const previousFocusKey = actor.directFocusKeyBySource.get(source) ?? null;
        if (previousFocusKey && previousFocusKey !== nextFocusKey)
            this.removeDirectFocusSource(actor, source);
        if (!directRoot || !nextFocusKey)
            return;
        let focus = actor.directFocusByKey.get(nextFocusKey) ?? null;
        if (!focus) {
            focus = {
                focusKey: nextFocusKey,
                root: directRoot,
                sources: new Set(),
                phase: 'idle',
                weight: 0,
                bodyBoost: Math.max(0, descriptor.directBodyBoost ?? DIRECT_HOVER_DEFAULTS.bodyBoost),
                textBoost: Math.max(0, descriptor.directTextBoost ?? DIRECT_HOVER_DEFAULTS.textBoost),
                rimBoost: Math.max(0, descriptor.directRimBoost ?? DIRECT_HOVER_DEFAULTS.rimBoost),
                additiveShellOnly: descriptor.directAdditiveShellOnly === true,
                shellScaleBoost: Math.max(0, descriptor.directShellScaleBoost ?? 0),
            };
            actor.directFocusByKey.set(nextFocusKey, focus);
        }
        focus.bodyBoost = Math.max(0, descriptor.directBodyBoost ?? DIRECT_HOVER_DEFAULTS.bodyBoost);
        focus.textBoost = Math.max(0, descriptor.directTextBoost ?? DIRECT_HOVER_DEFAULTS.textBoost);
        focus.rimBoost = Math.max(0, descriptor.directRimBoost ?? DIRECT_HOVER_DEFAULTS.rimBoost);
        focus.additiveShellOnly = descriptor.directAdditiveShellOnly === true;
        focus.shellScaleBoost = Math.max(0, descriptor.directShellScaleBoost ?? 0);
        focus.sources.add(source);
        actor.directFocusKeyBySource.set(source, nextFocusKey);
        transitionDirectFocus(focus, 'ENTER');
    }
    removeDirectFocusSource(actor, source) {
        const focusKey = actor.directFocusKeyBySource.get(source) ?? null;
        actor.directFocusKeyBySource.delete(source);
        if (!focusKey)
            return;
        const focus = actor.directFocusByKey.get(focusKey);
        if (!focus)
            return;
        focus.sources.delete(source);
        if (focus.sources.size === 0)
            transitionDirectFocus(focus, 'LEAVE');
    }
    resolveDirectFocusForBinding(actor, binding) {
        let strongest = null;
        for (const focus of actor.directFocusByKey.values()) {
            if (focus.weight <= 0.0001 || !containsOrEquals(focus.root, binding.mesh))
                continue;
            if (!strongest || focus.weight > strongest.weight)
                strongest = focus;
        }
        return strongest;
    }
    reduceContentChanged(event) {
        let changed = false;
        for (const actor of this.actors.values()) {
            if (!containsOrEquals(actor.root, event.root) && !containsOrEquals(event.root, actor.root))
                continue;
            actor.rebuildRequested = true;
            changed = true;
        }
        if (changed)
            this.wake(`content-changed:${event.reason}`);
    }
    handleGlowModeChanged(snapshot) {
        if (!snapshot.overallEnabled) {
            this.clearActorsByScope(() => true, `overall-disabled:${snapshot.reason}`);
            return;
        }
        if (!snapshot.effectiveImmersiveCardRailEnabled) {
            this.clearActorsByScope((actor) => (actor.descriptor.modeScope ?? 'global') === 'immersive-card-rail', `immersive-card-rail-disabled:${snapshot.reason}`);
        }
        this.restoreHeldHoverActors(`mode-enabled:${snapshot.reason}`);
    }
    restoreHeldHoverActors(reason) {
        let restored = 0;
        for (const { target, sourceKey } of Array.from(this.heldTargetsByMembership.values())) {
            const resolved = this.resolveHoverVisual(target);
            if (!resolved)
                continue;
            if (!defaultXR3DGlowModeAuthority.isScopeEnabled(resolved.descriptor.modeScope ?? 'global'))
                continue;
            this.reduceHoverEnter({ type: 'hover-enter', target, sourceKey });
            restored += 1;
        }
        if (restored > 0)
            this.wake(`held-hover-restore:${restored}:${reason}`);
    }
    clearActorsByScope(predicate, reason) {
        let changed = false;
        for (const [actorKey, actor] of Array.from(this.actors.entries())) {
            if (!predicate(actor))
                continue;
            transition(actor, 'DISPOSE');
            this.releaseActor(actor);
            for (const [source, targetId] of actor.targetIdBySource) {
                this.actorKeyBySourceTarget.delete(sourceTargetMembershipKey(source, targetId));
            }
            actor.targetIdBySource.clear();
            actor.directFocusKeyBySource.clear();
            actor.directFocusByKey.clear();
            actor.sources.clear();
            this.actors.delete(actorKey);
            changed = true;
        }
        if (changed)
            this.wake(`mode-clear:${reason}`);
    }
    reduceClear(event) {
        for (const actor of this.actors.values()) {
            transition(actor, 'DISPOSE');
            this.releaseActor(actor);
        }
        this.actors.clear();
        this.actorKeyBySourceTarget.clear();
        this.heldTargetsByMembership.clear();
        this.wake(`clear:${event.reason}`);
    }
    wake(reason) {
        try {
            this.requestFiniteFrameWork(`XRHoverGlowStateMachine:${reason}`);
        }
        catch { }
    }
    rebuildActor(actor) {
        this.releaseBindings(actor.bindings);
        this.releaseRoundedPanel(actor.roundedPanel);
        this.releaseRoundedPanels(actor.surfaceRoundedPanels);
        actor.bindings = this.compileBindings(actor);
        actor.roundedPanel = this.compileRoundedPanel(actor, actor.bindings);
        actor.surfaceRoundedPanels = this.compileSurfaceRoundedPanels(actor, actor.bindings);
        actor.rebuildRequested = false;
        this.applyActorWeight(actor, actor.weight);
        if (typeof window !== 'undefined') {
            try {
                window.dispatchEvent(new CustomEvent(XR_HOVER_GLOW_MATERIALS_COMPILED_EVENT, {
                    detail: {
                        root: actor.root,
                        actorKey: actor.actorKey,
                        reason: 'hover-glow-materials-compiled',
                    },
                }));
            }
            catch { }
        }
    }
    compileBindings(actor) {
        const candidates = [];
        actor.root.traverse((object) => {
            if (!isMesh(object))
                return;
            const text = isTextObject(object, actor.root);
            if (isExcludedObject(object, actor.root, text, actor.descriptor))
                return;
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            const eligible = materials.some((material) => supportsGlow(material)
                && material.visible !== false
                && material.colorWrite !== false
                && Number(material.opacity ?? 1) > 0.001);
            if (eligible)
                candidates.push(object);
        });
        const profileName = actor.descriptor.profile ?? 'selection-glb';
        const defaults = PROFILE_DEFAULTS[profileName];
        const maxRimMeshes = Math.max(0, Math.round(actor.descriptor.maxRimMeshes ?? defaults.maxRimMeshes));
        let rimCount = 0;
        const bindings = [];
        for (const mesh of candidates) {
            const originalMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const hoverMaterials = originalMaterials.map((material) => cloneMaterialForHoverGlow(material));
            const channels = hoverMaterials.map((hover, index) => {
                const original = originalMaterials[index];
                const typedHover = hover;
                return {
                    original,
                    hover: typedHover,
                    baseColor: original.color?.clone() ?? null,
                    baseEmissive: original.emissive?.clone() ?? null,
                    baseEmissiveIntensity: Number(original.emissiveIntensity ?? 0),
                    nativeGlowColor: resolveNativeGlowColor(original, actor.descriptor, mesh, actor.root),
                    sourceChromaTint: resolveSourceChromaTint(original, mesh, actor.root),
                    preserveSourceChroma: actor.descriptor.preserveSourceChroma === true && hasAuthoredSourceChroma(original),
                };
            });
            const text = isTextObject(mesh, actor.root);
            const hoverMaterial = Array.isArray(mesh.material) ? hoverMaterials : hoverMaterials[0];
            const originalMaterial = mesh.material;
            mesh.material = hoverMaterial;
            const roundedPanelReplacesBroadSurfaceRim = actor.descriptor.roundedPanel != null
                && !text
                && hasCardPanelSurfaceIdentity(mesh, actor.root);
            const textShellMultiplier = Math.max(0, actor.descriptor.textShellMultiplier ?? 1);
            const bodyShellMultiplier = Math.max(0, actor.descriptor.bodyShellMultiplier ?? 1);
            const shellEligible = !roundedPanelReplacesBroadSurfaceRim
                // A descriptor may intentionally retain a geometry-backed halo for
                // authored 3D text while forbidding every body/helper-panel shell.
                // Do not allocate dormant body shells when their multiplier is zero.
                && !((text ? textShellMultiplier : bodyShellMultiplier) <= 0)
                && rimCount < maxRimMeshes
                && !mesh.isSkinnedMesh
                && !mesh.isInstancedMesh
                && mesh.geometry != null;
            const shellMaterials = shellEligible
                ? channels.map((channel) => this.createShellMaterial(
                    channel,
                    text,
                    actor.descriptor.bodyShellDoubleSided === true,
                    actor.descriptor.textShellSolidColor === true,
                ))
                : [];
            const shellBaseScale = text ? 1.022 : 1.012;
            const shell = shellEligible
                ? this.createShellMesh(mesh, shellMaterials, shellBaseScale)
                : null;
            if (shell)
                rimCount += 1;
            const layerRole = text ? 'other' : resolveImmersiveRailGlowLayerRole(mesh, actor.root);
            const layerStrength = resolveImmersiveRailGlowLayerStrength(layerRole);
            const materialStrength = resolveImmersiveRailAuthoredMaterialStrength(layerRole, layerStrength);
            bindings.push({
                mesh,
                originalMaterial,
                hoverMaterial,
                channels,
                text,
                shell,
                shellMaterials,
                shellBaseScale,
                layerRole,
                layerStrength,
                materialStrength,
            });
        }
        return bindings;
    }
    compileRoundedPanel(actor, bindings) {
        const spec = actor.descriptor.roundedPanel ?? null;
        if (!spec || actor.descriptor.surfaceContoursOnly === true)
            return null;
        const width = Number(spec.width);
        const height = Number(spec.height);
        const radius = Number(spec.cornerRadius);
        if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
            return null;
        const minDimension = Math.min(width, height);
        const cornerRadius = THREE.MathUtils.clamp(Number.isFinite(radius) ? radius : minDimension * 0.075, 0, minDimension * 0.5);
        const borderThickness = THREE.MathUtils.clamp(Number.isFinite(spec.borderThickness) ? Number(spec.borderThickness) : minDimension * 0.018, 0.0005, minDimension * 0.25);
        const geometry = roundedRectFrameGeometry(width, height, cornerRadius, borderThickness);
        geometry.computeBoundingBox();
        const panelSurfaceBinding = bindings.find((binding) => !binding.text && hasCardPanelSurfaceIdentity(binding.mesh, actor.root));
        const bodyBinding = bindings.find((binding) => !binding.text);
        const sourceChannel = panelSurfaceBinding?.channels[0] ?? bodyBinding?.channels[0] ?? bindings[0]?.channels[0] ?? null;
        const color = actor.overrideGlowColor ?? sourceChannel?.nativeGlowColor ?? NEUTRAL_NATIVE_GLOW;
        const material = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            // This is an inward-only perimeter frame, not a filled overlay. Disabling
            // depth testing keeps the exact rounded edge readable over transparent
            // authored glass without washing the card interior.
            depthTest: false,
            side: THREE.DoubleSide,
            toneMapped: false,
        });
        material.name = `XRHoverGlowRoundedCardPanelMaterial_${actor.root.name || actor.root.uuid}`;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = `XRHoverGlowRoundedCardPanel_${actor.root.name || actor.root.uuid}`;
        mesh.position.set(Number(spec.x) || 0, Number(spec.y) || 0, Number(spec.z) || 0);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;
        mesh.renderOrder = Number.isFinite(spec.renderOrder) ? Number(spec.renderOrder) : 2200;
        mesh.userData.jamosXRHoverGlowRoundedPanel = true;
        mesh.userData.jamosXRHoverGlowShell = true;
        mesh.userData.jamosXRHoverGlowExclude = true;
        mesh.userData.jamosXRHoverGlowRoundedPanelWidth = width;
        mesh.userData.jamosXRHoverGlowRoundedPanelHeight = height;
        mesh.userData.jamosXRHoverGlowRoundedPanelCornerRadius = cornerRadius;
        mesh.userData.jamosXRHoverGlowRoundedPanelBorderThickness = borderThickness;
        mesh.userData.ignoreXRRaycast = true;
        mesh.raycast = () => undefined;
        actor.root.add(mesh);
        return {
            mesh,
            geometry,
            material,
            strength: Math.max(0, Number.isFinite(spec.strength) ? Number(spec.strength) : 1),
            layerRole: 'card-perimeter',
        };
    }
    compileSurfaceRoundedPanels(actor, bindings) {
        // Immersive-card rail actors opt into this path by supplying the existing
        // deterministic card-wide roundedPanel descriptor. Every authored panel
        // surface then receives its own rounded contour using the surface's local
        // geometry bounds. This is one-time actor compilation, never frame work.
        if (actor.descriptor.roundedPanel == null)
            return [];
        const panels = [];
        for (const binding of bindings) {
            if (binding.text || !hasCardPanelSurfaceIdentity(binding.mesh, actor.root))
                continue;
            const ownBox = geometryLocalBox(binding.mesh);
            if (!ownBox)
                continue;
            const support = resolveRoundedSurfaceSupportBox(binding.mesh, actor.root, binding.layerRole, ownBox);
            const box = support.box;
            const size = box.getSize(new THREE.Vector3());
            const ownSize = ownBox.getSize(new THREE.Vector3());
            const width = size.x;
            const height = size.y;
            if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0.0001 || height <= 0.0001)
                continue;
            const minDimension = Math.min(width, height);
            // These rail surfaces are authored in their local XY plane. Reject
            // non-panel geometry rather than manufacturing a contour for it.
            if (ownSize.z > minDimension * 0.12)
                continue;
            const cornerRadius = minDimension * 0.075;
            const borderThickness = THREE.MathUtils.clamp(minDimension * 0.014, 0.0005, minDimension * 0.2);
            const contourGeometry = roundedRectFrameGeometry(width, height, cornerRadius, borderThickness);
            contourGeometry.computeBoundingBox();
            const sourceChannel = binding.channels[0] ?? null;
            const color = actor.overrideGlowColor ?? sourceChannel?.nativeGlowColor ?? NEUTRAL_NATIVE_GLOW;
            const material = new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                depthTest: false,
                side: THREE.DoubleSide,
                toneMapped: false,
            });
            material.name = `XRHoverGlowRoundedSurfacePanelMaterial_${binding.mesh.name || binding.mesh.uuid}`;
            const contour = new THREE.Mesh(contourGeometry, material);
            contour.name = `XRHoverGlowRoundedSurfacePanel_${binding.mesh.name || binding.mesh.uuid}`;
            contour.position.set((box.min.x + box.max.x) * 0.5, (box.min.y + box.max.y) * 0.5, ownBox.max.z + Math.max(0.00035, ownSize.z * 0.01));
            contour.castShadow = false;
            contour.receiveShadow = false;
            contour.frustumCulled = false;
            contour.renderOrder = binding.mesh.renderOrder + 105;
            contour.userData.jamosXRHoverGlowRoundedPanel = true;
            contour.userData.jamosXRHoverGlowRoundedSurfacePanel = true;
            contour.userData.jamosXRHoverGlowRoundedPanelSource = binding.mesh.name || binding.mesh.uuid;
            contour.userData.jamosXRHoverGlowRoundedPanelWidth = width;
            contour.userData.jamosXRHoverGlowRoundedPanelHeight = height;
            contour.userData.jamosXRHoverGlowRoundedPanelCornerRadius = cornerRadius;
            contour.userData.jamosXRHoverGlowRoundedPanelBorderThickness = borderThickness;
            contour.userData.jamosXRHoverGlowRoundedPanelSupportAuthority = support.authority;
            contour.userData.jamosXRHoverGlowRoundedPanelSourceOwnWidth = ownSize.x;
            contour.userData.jamosXRHoverGlowRoundedPanelSourceOwnHeight = ownSize.y;
            contour.userData.jamosXRHoverGlowExclude = true;
            contour.userData.ignoreXRRaycast = true;
            contour.raycast = () => undefined;
            binding.mesh.add(contour);
            contour.userData.jamosXRHoverGlowLayerRole = binding.layerRole;
            contour.userData.jamosXRHoverGlowLayerStrength = binding.layerStrength;
            panels.push({
                mesh: contour,
                geometry: contourGeometry,
                material,
                // Apply the same multiplier to the authored material and its contour so
                // the requested percentage describes the complete layer contribution.
                strength: binding.layerStrength,
                layerRole: binding.layerRole,
            });
        }
        return panels;
    }
    createShellMaterial(channel, text, bodyShellDoubleSided = false, textShellSolidColor = false) {
        const source = channel.original;
        const material = new THREE.MeshBasicMaterial({
            color: channel.preserveSourceChroma ? channel.sourceChromaTint : channel.nativeGlowColor,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
            side: text || bodyShellDoubleSided ? THREE.DoubleSide : THREE.BackSide,
            toneMapped: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
        });
        if (text && textShellSolidColor) {
            // Some authored 3D text uses COLOR_0=black to produce its black core.
            // A semantic colored halo must be a solid-color shell; inheriting those
            // vertex colors would multiply the halo back to black and make it invisible.
            material.vertexColors = false;
        }
        else if (text || channel.preserveSourceChroma) {
            copySourceChromaChannels(source, material);
        }
        material.name = `XRHoverGlowShellMaterial_${source.name || source.uuid}`;
        return material;
    }
    createShellMesh(mesh, materials, baseScale) {
        const shellMaterial = Array.isArray(mesh.material) ? [...materials] : materials[0];
        const shell = new THREE.Mesh(mesh.geometry, shellMaterial);
        shell.name = `XRHoverGlowShell_${mesh.name || mesh.uuid}`;
        shell.position.set(0, 0, 0);
        shell.quaternion.identity();
        shell.scale.setScalar(baseScale);
        shell.castShadow = false;
        shell.receiveShadow = false;
        shell.frustumCulled = mesh.frustumCulled;
        shell.renderOrder = mesh.renderOrder + 100;
        shell.userData.jamosXRHoverGlowShell = true;
        shell.userData.ignoreXRRaycast = true;
        shell.raycast = () => undefined;
        mesh.add(shell);
        return shell;
    }
    applyActorWeight(actor, rawWeight) {
        const weight = clamp01(rawWeight);
        const profileName = actor.descriptor.profile ?? 'selection-glb';
        const defaults = PROFILE_DEFAULTS[profileName];
        const bodyStrength = Math.max(0, actor.descriptor.bodyStrength ?? defaults.bodyStrength);
        const textStrength = Math.max(0, actor.descriptor.textStrength ?? defaults.textStrength);
        const rimStrength = Math.max(0, actor.descriptor.rimStrength ?? defaults.rimStrength);
        const textShellMultiplier = Math.max(0, actor.descriptor.textShellMultiplier ?? 1);
        const bodyEmissiveMultiplier = Math.max(0, actor.descriptor.bodyEmissiveMultiplier ?? 1);
        const bodyShellMultiplier = Math.max(0, actor.descriptor.bodyShellMultiplier ?? 1);
        for (const binding of actor.bindings) {
            const strength = (binding.text ? textStrength : bodyStrength) * binding.materialStrength;
            const directFocus = this.resolveDirectFocusForBinding(actor, binding);
            const directWeight = clamp01(directFocus?.weight ?? 0);
            const directBoost = directFocus
                ? directWeight * (binding.text ? directFocus.textBoost : directFocus.bodyBoost) * binding.materialStrength
                : 0;
            const materialDirectBoost = directFocus?.additiveShellOnly === true ? 0 : directBoost;
            for (const channel of binding.channels) {
                const materialWeight = clamp01(weight * strength);
                const nativeGlowColor = actor.overrideGlowColor ?? channel.nativeGlowColor;
                const preserveTextCore = binding.text && actor.descriptor.preserveTextCoreColor === true;
                if (channel.baseColor && channel.hover.color) {
                    if (channel.preserveSourceChroma || preserveTextCore) {
                        channel.hover.color.copy(channel.baseColor);
                    }
                    else {
                        const baseColorLift = binding.text ? materialWeight * 0.72 : materialWeight * 0.12;
                        const directColorLift = materialDirectBoost * (binding.text ? 0.22 : 0.16);
                        channel.hover.color.copy(channel.baseColor).lerp(nativeGlowColor, clamp01(baseColorLift + directColorLift));
                    }
                }
                if (channel.hover.emissive) {
                    const baseEmissive = channel.baseEmissive ?? BLACK;
                    if (channel.preserveSourceChroma || preserveTextCore) {
                        // A uniform emissive color would wash a blue/white authored surface
                        // toward white. Keep the original lighting response and express the
                        // complete glow through the source-colored additive shell instead.
                        channel.hover.emissive.copy(baseEmissive);
                        channel.hover.emissiveIntensity = channel.baseEmissiveIntensity;
                    }
                    else {
                        channel.hover.emissive.copy(baseEmissive).lerp(nativeGlowColor, clamp01(materialWeight + materialDirectBoost * 0.18));
                        const emissiveMultiplier = binding.text ? 1 : bodyEmissiveMultiplier;
                        channel.hover.emissiveIntensity = channel.baseEmissiveIntensity
                            + materialWeight * (binding.text ? 2.4 : 1.8) * emissiveMultiplier
                            + materialDirectBoost * (binding.text ? 2.15 : 2.85) * emissiveMultiplier;
                    }
                }
                channel.hover.needsUpdate = false;
            }
            const shellOpacity = (weight * rimStrength * (binding.text ? 1.25 : 1)
                + directWeight * (directFocus?.rimBoost ?? 0) * (binding.text ? 1.15 : 1)) * binding.layerStrength * (binding.text ? textShellMultiplier : bodyShellMultiplier);
            for (let materialIndex = 0; materialIndex < binding.shellMaterials.length; materialIndex += 1) {
                const material = binding.shellMaterials[materialIndex];
                const channel = binding.channels[materialIndex] ?? binding.channels[0];
                if (channel) {
                    const shellColor = binding.text && actor.textShellColor
                        ? actor.textShellColor
                        : actor.overrideGlowColor
                            ?? (channel.preserveSourceChroma ? channel.sourceChromaTint : channel.nativeGlowColor);
                    material.color.copy(shellColor);
                }
                const useFrontAdditiveShell = directFocus?.additiveShellOnly === true && directWeight > 0.001;
                const darkTextHalo = binding.text && actor.descriptor.textShellBlendMode === 'dark';
                const desiredSide = useFrontAdditiveShell || binding.text || actor.descriptor.bodyShellDoubleSided === true
                    ? THREE.DoubleSide
                    : THREE.BackSide;
                const desiredBlending = darkTextHalo ? THREE.NormalBlending : THREE.AdditiveBlending;
                if (material.side !== desiredSide || material.blending !== desiredBlending) {
                    material.side = desiredSide;
                    material.blending = desiredBlending;
                    material.needsUpdate = true;
                }
                material.opacity = darkTextHalo ? clamp01(shellOpacity) : shellOpacity;
            }
            if (binding.shell) {
                const scaleBoost = directFocus?.additiveShellOnly === true
                    ? directWeight * directFocus.shellScaleBoost
                    : 0;
                binding.shell.scale.setScalar(binding.shellBaseScale + scaleBoost);
                binding.shell.visible = shellOpacity > 0.001;
                // Some authored presenters deliberately seal their settled GLB subtree
                // out of recurring Object3D matrix traversal. Commit the shell matrix
                // only while this finite glow lane is active so a lazily-created shell
                // inherits the exact sealed mesh world transform without restoring any
                // idle per-frame matrix work.
                binding.shell.updateMatrixWorld(true);
            }
        }
        if (actor.roundedPanel) {
            const panelColorBinding = actor.bindings.find((binding) => !binding.text && hasCardPanelSurfaceIdentity(binding.mesh, actor.root))
                ?? actor.bindings.find((binding) => !binding.text)
                ?? actor.bindings[0]
                ?? null;
            const panelColor = actor.overrideGlowColor
                ?? panelColorBinding?.channels[0]?.nativeGlowColor
                ?? NEUTRAL_NATIVE_GLOW;
            actor.roundedPanel.material.color.copy(panelColor);
            actor.roundedPanel.material.opacity = weight * rimStrength * actor.roundedPanel.strength;
            actor.roundedPanel.mesh.visible = actor.roundedPanel.material.opacity > 0.001;
        }
        for (const panel of actor.surfaceRoundedPanels) {
            const panelColor = actor.overrideGlowColor
                ?? actor.bindings.find((binding) => binding.mesh === panel.mesh.parent)?.channels[0]?.nativeGlowColor
                ?? NEUTRAL_NATIVE_GLOW;
            panel.material.color.copy(panelColor);
            panel.material.opacity = weight * rimStrength * panel.strength;
            panel.mesh.visible = panel.material.opacity > 0.001;
        }
    }
    releaseActor(actor) {
        this.releaseBindings(actor.bindings);
        this.releaseRoundedPanel(actor.roundedPanel);
        this.releaseRoundedPanels(actor.surfaceRoundedPanels);
        actor.bindings = [];
        actor.roundedPanel = null;
        actor.surfaceRoundedPanels = [];
    }
    releaseRoundedPanels(bindings) {
        for (const binding of bindings)
            this.releaseRoundedPanel(binding);
    }
    releaseRoundedPanel(binding) {
        if (!binding)
            return;
        binding.mesh.parent?.remove(binding.mesh);
        binding.geometry.dispose();
        binding.material.dispose();
    }
    releaseBindings(bindings) {
        for (const binding of bindings) {
            if (binding.mesh.material === binding.hoverMaterial)
                binding.mesh.material = binding.originalMaterial;
            if (binding.shell)
                binding.shell.parent?.remove(binding.shell);
            for (const material of binding.shellMaterials)
                material.dispose();
            const hoverMaterials = Array.isArray(binding.hoverMaterial) ? binding.hoverMaterial : [binding.hoverMaterial];
            for (const material of hoverMaterials)
                material.dispose();
        }
    }
}
const GLOW_SINGLETON_KEY = '__JAMOS_XR_HOVER_GLOW_STATE_MACHINE__';
const singletonHost = globalThis;
export const defaultXRHoverGlowStateMachine = singletonHost[GLOW_SINGLETON_KEY]
    ?? (singletonHost[GLOW_SINGLETON_KEY] = new XRHoverGlowStateMachine());
export function notifyXRHoverGlowContentChanged(root, reason = 'content-changed') {
    if (typeof window === 'undefined')
        return;
    window.dispatchEvent(new CustomEvent(CONTENT_CHANGED_EVENT, { detail: { root, reason } }));
}
