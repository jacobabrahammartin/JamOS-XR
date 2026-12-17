import * as THREE from 'three';
const EPSILON = 0.000001;
const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    // Project-video maximize owns the finite theater/dimming blend by default.
    // The developer control can still explicitly disable Auto Video afterward.
    autoFollowProjectVideo: true,
    previewBlend: 0,
    minimumHexLevel: 4,
    worldDimStrength: 0.95,
    glowSuppression: 1,
});
const SPATIAL_ATMOSPHERE_FRAGMENT_FUNCTION = /* glsl */ `
vec4 jamosXRApplySpatialAtmosphere(vec4 authoredColor) {
  float jamosBlend = clamp(jamosXRSpatialAtmosphereBlend, 0.0, 1.0);
  float jamosObjectMask = clamp(jamosXRSpatialAtmosphereObjectMask, 0.0, 1.0);
  float jamosDimBlend = clamp(
    jamosBlend * jamosXRSpatialAtmosphereDimStrength * jamosObjectMask,
    0.0,
    1.0
  );
  vec3 jamosOriginal = max(authoredColor.rgb, vec3(0.0));
  float jamosMaximum = max(jamosOriginal.r, max(jamosOriginal.g, jamosOriginal.b));
  float jamosFloor = clamp(jamosXRSpatialAtmosphereMinimumHex / 255.0, 0.0, 1.0);
  float jamosTargetMaximum = min(jamosMaximum, jamosFloor);
  vec3 jamosDarkest = jamosMaximum > 0.000001
    ? jamosOriginal * (jamosTargetMaximum / jamosMaximum)
    : vec3(0.0);
  authoredColor.rgb = mix(jamosOriginal, jamosDarkest, jamosDimBlend);
  float jamosGlowFade = clamp(
    jamosBlend
      * jamosXRSpatialAtmosphereGlowSuppression
      * jamosXRSpatialAtmosphereGlowMask
      * jamosObjectMask,
    0.0,
    1.0
  );
  authoredColor.rgb *= (1.0 - jamosGlowFade);
  authoredColor.a *= (1.0 - jamosGlowFade);
  return authoredColor;
}
`;
function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}
function clampHexLevel(value) {
    return THREE.MathUtils.clamp(Math.round(Number(value) || 0), 0, 255);
}
export function normalizeXRSpatialAtmosphereSettings(value, fallback = DEFAULT_SETTINGS) {
    return {
        enabled: value?.enabled ?? fallback.enabled,
        autoFollowProjectVideo: value?.autoFollowProjectVideo ?? fallback.autoFollowProjectVideo,
        previewBlend: clamp01(value?.previewBlend ?? fallback.previewBlend),
        minimumHexLevel: clampHexLevel(value?.minimumHexLevel ?? fallback.minimumHexLevel),
        worldDimStrength: clamp01(value?.worldDimStrength ?? fallback.worldDimStrength),
        glowSuppression: clamp01(value?.glowSuppression ?? fallback.glowSuppression),
    };
}
function isMaterialOwner(object) {
    return 'material' in object && !!object.material;
}
function locateMainClosingBrace(fragmentShader) {
    const mainMatch = /void\s+main\s*\([^)]*\)\s*\{/.exec(fragmentShader);
    if (!mainMatch)
        return -1;
    const openIndex = fragmentShader.indexOf('{', mainMatch.index);
    if (openIndex < 0)
        return -1;
    let depth = 0;
    let lineComment = false;
    let blockComment = false;
    let quoted = null;
    for (let index = openIndex; index < fragmentShader.length; index += 1) {
        const char = fragmentShader[index];
        const next = fragmentShader[index + 1] ?? '';
        if (lineComment) {
            if (char === '\n')
                lineComment = false;
            continue;
        }
        if (blockComment) {
            if (char === '*' && next === '/') {
                blockComment = false;
                index += 1;
            }
            continue;
        }
        if (quoted) {
            if (char === '\\') {
                index += 1;
                continue;
            }
            if (char === quoted)
                quoted = null;
            continue;
        }
        if (char === '/' && next === '/') {
            lineComment = true;
            index += 1;
            continue;
        }
        if (char === '/' && next === '*') {
            blockComment = true;
            index += 1;
            continue;
        }
        if (char === '"' || char === "'") {
            quoted = char;
            continue;
        }
        if (char === '{')
            depth += 1;
        else if (char === '}') {
            depth -= 1;
            if (depth === 0)
                return index;
        }
    }
    return -1;
}
function insertShaderDeclarations(fragmentShader, declarations) {
    // Preserve #version as the first directive and keep authored precision
    // declarations before helper functions that use float/vec types.
    const lines = fragmentShader.split('\n');
    let insertAfter = 0;
    while (insertAfter < lines.length) {
        const line = lines[insertAfter].trim();
        if (line === ''
            || line.startsWith('#version')
            || line.startsWith('#extension')
            || line.startsWith('precision ')) {
            insertAfter += 1;
            continue;
        }
        break;
    }
    lines.splice(insertAfter, 0, declarations);
    return lines.join('\n');
}
export class XRSpatialAtmosphereAuthority {
    scene;
    blendUniform = { value: 0 };
    minimumHexUniform = { value: DEFAULT_SETTINGS.minimumHexLevel };
    dimStrengthUniform = { value: DEFAULT_SETTINGS.worldDimStrength };
    glowSuppressionUniform = { value: DEFAULT_SETTINGS.glowSuppression };
    patches = new WeakMap();
    skippedCustomMaterials = new WeakSet();
    knownObjects = new WeakSet();
    knownMaterials = new WeakSet();
    knownExemptRoots = new WeakSet();
    knownExemptMaterials = new WeakSet();
    knownGlowMaterials = new WeakSet();
    knownEmissiveMaterials = new WeakSet();
    objectClassifications = new WeakMap();
    wrappedRenderObjects = new WeakSet();
    onSettingsChanged;
    settings;
    projectBlend = 0;
    projectTargetBlend = 0;
    projectGeneration = 0;
    effectiveBlend = 0;
    revision = 0;
    lastReason = 'constructor';
    registeredAtLeastOnce = false;
    registration = {
        scannedObjects: 0,
        materialReferences: 0,
        uniqueMaterials: 0,
        builtInPatched: 0,
        customShaderPatched: 0,
        customShaderSkipped: 0,
        exemptRoots: 0,
        exemptMaterials: 0,
        glowMaterials: 0,
        emissiveMaterials: 0,
        skippedMaterialNames: [],
        registrationRevision: 0,
        lastRegistrationReason: 'not-yet-registered',
    };
    constructor(scene, options = {}) {
        this.scene = scene;
        this.onSettingsChanged = options.onSettingsChanged ?? (() => undefined);
        this.settings = normalizeXRSpatialAtmosphereSettings(options.initialSettings);
        this.syncUniformSettings();
        this.recomputeEffectiveBlend('constructor');
    }
    presentProjectVideoBlend(blend, targetBlend, generation, reason = 'project-video-blend') {
        const nextGeneration = Math.max(0, Math.round(Number(generation) || 0));
        const generationChanged = nextGeneration !== this.projectGeneration;
        this.projectBlend = clamp01(blend);
        this.projectTargetBlend = clamp01(targetBlend);
        this.projectGeneration = nextGeneration;
        if (generationChanged && this.settings.autoFollowProjectVideo) {
            this.refreshRegistration(`${reason}:generation-${nextGeneration}`);
        }
        this.recomputeEffectiveBlend(reason);
    }
    applySettings(value, reason = 'apply-settings', notify = false) {
        this.settings = normalizeXRSpatialAtmosphereSettings(value, this.settings);
        this.syncUniformSettings();
        this.revision += 1;
        this.recomputeEffectiveBlend(reason);
        if (notify)
            this.publishSettings(reason);
    }
    setEnabled(enabled, reason = 'set-enabled') {
        this.settings.enabled = !!enabled;
        this.commitSettings(reason);
    }
    toggleEnabled(reason = 'toggle-enabled') {
        this.setEnabled(!this.settings.enabled, reason);
    }
    setAutoFollowProjectVideo(enabled, reason = 'set-auto-follow') {
        this.settings.autoFollowProjectVideo = !!enabled;
        if (enabled)
            this.refreshRegistration(`${reason}:register`);
        this.commitSettings(reason);
    }
    toggleAutoFollowProjectVideo(reason = 'toggle-auto-follow') {
        this.setAutoFollowProjectVideo(!this.settings.autoFollowProjectVideo, reason);
    }
    setPreviewBlend(value, reason = 'set-preview-blend') {
        this.settings.previewBlend = clamp01(value);
        this.settings.autoFollowProjectVideo = false;
        if (this.settings.previewBlend > EPSILON)
            this.refreshRegistration(`${reason}:register`);
        this.commitSettings(reason);
    }
    adjustPreviewBlend(direction, reason = 'adjust-preview-blend') {
        this.setPreviewBlend(this.settings.previewBlend + (0.1 * direction), reason);
    }
    adjustMinimumHexLevel(direction, reason = 'adjust-minimum-hex') {
        this.settings.minimumHexLevel = clampHexLevel(this.settings.minimumHexLevel + direction);
        this.commitSettings(reason);
    }
    adjustWorldDimStrength(direction, reason = 'adjust-world-dim-strength') {
        this.settings.worldDimStrength = clamp01(this.settings.worldDimStrength + (0.05 * direction));
        this.commitSettings(reason);
    }
    adjustGlowSuppression(direction, reason = 'adjust-glow-suppression') {
        this.settings.glowSuppression = clamp01(this.settings.glowSuppression + (0.1 * direction));
        this.commitSettings(reason);
    }
    resetDeveloperSettings(reason = 'reset-developer-settings') {
        this.settings = { ...DEFAULT_SETTINGS };
        this.syncUniformSettings();
        this.revision += 1;
        this.recomputeEffectiveBlend(reason);
        this.publishSettings(reason);
    }
    /** Full scene registration for startup, video-generation boundaries, and the developer Rescan command. */
    refreshRegistration(reason = 'manual-refresh') {
        return this.registerRoot(this.scene, reason);
    }
    /**
     * Event-driven registration for content created after the initial scene scan,
     * including cloned hover materials and additive glow shells.
     */
    registerObject(root, reason = 'object-registration') {
        return this.registerRoot(root, reason);
    }
    getSettings() {
        return { ...this.settings };
    }
    getSnapshot() {
        return {
            authority: 'XRSpatialAtmosphereAuthority',
            ...this.settings,
            projectBlend: Number(this.projectBlend.toFixed(4)),
            projectTargetBlend: Number(this.projectTargetBlend.toFixed(4)),
            effectiveBlend: Number(this.effectiveBlend.toFixed(4)),
            projectGeneration: this.projectGeneration,
            revision: this.revision,
            lastReason: this.lastReason,
            registration: this.getRegistrationReport(),
            permanentFrameLoop: false,
            sceneTraversalDuringTransition: false,
        };
    }
    getRegistrationReport() {
        return {
            ...this.registration,
            skippedMaterialNames: [...this.registration.skippedMaterialNames],
        };
    }
    registerRoot(root, reason) {
        const accumulator = {
            materialReferences: 0,
            skippedMaterialNames: [],
        };
        const visit = (object, inheritedExempt, inheritedGlow) => {
            if (!this.knownObjects.has(object)) {
                this.knownObjects.add(object);
                this.registration.scannedObjects += 1;
            }
            const explicitExempt = this.isObjectExplicitlyExempt(object);
            const explicitGlow = this.isObjectGlow(object);
            const objectExempt = inheritedExempt || explicitExempt;
            const objectGlow = inheritedGlow || explicitGlow;
            if (explicitExempt && !this.knownExemptRoots.has(object)) {
                this.knownExemptRoots.add(object);
                this.registration.exemptRoots += 1;
            }
            this.objectClassifications.set(object, { exempt: objectExempt, glow: objectGlow });
            if (isMaterialOwner(object)) {
                this.wrapObjectRenderState(object);
                const materials = Array.isArray(object.material) ? object.material : [object.material];
                for (const material of materials) {
                    if (!material)
                        continue;
                    accumulator.materialReferences += 1;
                    if (!this.knownMaterials.has(material)) {
                        this.knownMaterials.add(material);
                        this.registration.uniqueMaterials += 1;
                    }
                    const materialExempt = this.isMaterialExempt(material);
                    if (objectExempt || materialExempt) {
                        if (!this.knownExemptMaterials.has(material)) {
                            this.knownExemptMaterials.add(material);
                            this.registration.exemptMaterials += 1;
                        }
                        // If the same material is also used by normal world content, that
                        // draw patches it later; the per-object render mask still exempts
                        // this object without requiring material clones.
                        continue;
                    }
                    const glow = objectGlow || this.isMaterialGlow(material);
                    if (glow && !this.knownGlowMaterials.has(material)) {
                        this.knownGlowMaterials.add(material);
                        this.registration.glowMaterials += 1;
                    }
                    if (this.isBuiltInEmissiveMaterial(material) && !this.knownEmissiveMaterials.has(material)) {
                        this.knownEmissiveMaterials.add(material);
                        this.registration.emissiveMaterials += 1;
                    }
                    const existing = this.patches.get(material);
                    if (existing) {
                        existing.glowMask.value = glow ? 1 : 0;
                        continue;
                    }
                    const status = this.patchMaterial(material, glow);
                    if (status === 'built-in')
                        this.registration.builtInPatched += 1;
                    else if (status === 'custom-shader')
                        this.registration.customShaderPatched += 1;
                    else if (!this.skippedCustomMaterials.has(material)) {
                        this.skippedCustomMaterials.add(material);
                        this.registration.customShaderSkipped += 1;
                        const skippedName = String(material.name || material.type || 'unnamed-material');
                        accumulator.skippedMaterialNames.push(skippedName);
                    }
                }
            }
            for (const child of object.children)
                visit(child, objectExempt, objectGlow);
        };
        visit(root, this.hasExemptAncestor(root.parent), this.hasGlowAncestor(root.parent));
        this.registration.materialReferences += accumulator.materialReferences;
        for (const name of accumulator.skippedMaterialNames) {
            if (!this.registration.skippedMaterialNames.includes(name))
                this.registration.skippedMaterialNames.push(name);
        }
        this.registration.registrationRevision += 1;
        this.registration.lastRegistrationReason = reason;
        this.registeredAtLeastOnce = true;
        this.lastReason = reason;
        this.revision += 1;
        return this.getRegistrationReport();
    }
    commitSettings(reason) {
        this.syncUniformSettings();
        this.revision += 1;
        this.recomputeEffectiveBlend(reason);
        this.publishSettings(reason);
    }
    publishSettings(reason) {
        try {
            this.onSettingsChanged(this.getSettings(), reason);
        }
        catch { }
    }
    syncUniformSettings() {
        this.minimumHexUniform.value = this.settings.minimumHexLevel;
        this.dimStrengthUniform.value = this.settings.worldDimStrength;
        this.glowSuppressionUniform.value = this.settings.glowSuppression;
    }
    recomputeEffectiveBlend(reason) {
        const selectedBlend = this.settings.autoFollowProjectVideo
            ? this.projectBlend
            : this.settings.previewBlend;
        this.effectiveBlend = this.settings.enabled ? clamp01(selectedBlend) : 0;
        this.blendUniform.value = this.effectiveBlend;
        this.lastReason = reason;
        this.revision += 1;
        if (this.effectiveBlend > EPSILON && !this.registeredAtLeastOnce) {
            this.refreshRegistration(`${reason}:first-visible-blend`);
        }
    }
    patchMaterial(material, glow) {
        const objectMask = { value: 1 };
        const glowMask = { value: glow ? 1 : 0 };
        if (material instanceof THREE.ShaderMaterial || material instanceof THREE.RawShaderMaterial) {
            if (!this.patchCustomShaderMaterial(material, objectMask, glowMask))
                return 'skipped';
            this.patches.set(material, { kind: 'custom-shader', objectMask, glowMask });
            return 'custom-shader';
        }
        this.patchBuiltInMaterial(material, objectMask, glowMask);
        this.patches.set(material, { kind: 'built-in', objectMask, glowMask });
        return 'built-in';
    }
    patchBuiltInMaterial(material, objectMask, glowMask) {
        const authoredOnBeforeCompile = material.onBeforeCompile;
        const authoredProgramCacheKey = material.customProgramCacheKey?.bind(material);
        material.onBeforeCompile = (shader, renderer) => {
            authoredOnBeforeCompile.call(material, shader, renderer);
            shader.uniforms.jamosXRSpatialAtmosphereBlend = this.blendUniform;
            shader.uniforms.jamosXRSpatialAtmosphereMinimumHex = this.minimumHexUniform;
            shader.uniforms.jamosXRSpatialAtmosphereDimStrength = this.dimStrengthUniform;
            shader.uniforms.jamosXRSpatialAtmosphereGlowSuppression = this.glowSuppressionUniform;
            shader.uniforms.jamosXRSpatialAtmosphereObjectMask = objectMask;
            shader.uniforms.jamosXRSpatialAtmosphereGlowMask = glowMask;
            const declarations = /* glsl */ `
uniform highp float jamosXRSpatialAtmosphereBlend;
uniform highp float jamosXRSpatialAtmosphereMinimumHex;
uniform highp float jamosXRSpatialAtmosphereDimStrength;
uniform highp float jamosXRSpatialAtmosphereGlowSuppression;
uniform highp float jamosXRSpatialAtmosphereObjectMask;
uniform highp float jamosXRSpatialAtmosphereGlowMask;
${SPATIAL_ATMOSPHERE_FRAGMENT_FUNCTION}
`;
            shader.fragmentShader = insertShaderDeclarations(shader.fragmentShader, declarations);
            const emissiveToken = '#include <emissivemap_fragment>';
            if (shader.fragmentShader.includes(emissiveToken)) {
                shader.fragmentShader = shader.fragmentShader.replace(emissiveToken, `${emissiveToken}\n`
                    + `totalEmissiveRadiance *= (1.0 - clamp(`
                    + `jamosXRSpatialAtmosphereBlend * `
                    + `jamosXRSpatialAtmosphereGlowSuppression * `
                    + `jamosXRSpatialAtmosphereObjectMask, 0.0, 1.0));`);
            }
            const outputToken = '#include <colorspace_fragment>';
            if (shader.fragmentShader.includes(outputToken)) {
                shader.fragmentShader = shader.fragmentShader.replace(outputToken, `${outputToken}\ngl_FragColor = jamosXRApplySpatialAtmosphere(gl_FragColor);`);
            }
        };
        material.customProgramCacheKey = () => `${authoredProgramCacheKey?.() ?? material.type}:jamos-xr-spatial-atmosphere-v2`;
        material.userData.jamosXRSpatialAtmospherePatched = true;
        material.userData.jamosXRSpatialAtmospherePatchKind = 'built-in-final-output';
        material.needsUpdate = true;
    }
    patchCustomShaderMaterial(material, objectMask, glowMask) {
        const fragmentShader = String(material.fragmentShader ?? '');
        if (!fragmentShader.includes('gl_FragColor') || fragmentShader.includes('jamosXRApplySpatialAtmosphere')) {
            return fragmentShader.includes('jamosXRApplySpatialAtmosphere');
        }
        const closingBrace = locateMainClosingBrace(fragmentShader);
        if (closingBrace < 0)
            return false;
        const mainMatch = /void\s+main\s*\([^)]*\)\s*\{/.exec(fragmentShader);
        if (!mainMatch)
            return false;
        const openingBrace = fragmentShader.indexOf('{', mainMatch.index);
        if (openingBrace < 0 || openingBrace >= closingBrace)
            return false;
        material.uniforms.jamosXRSpatialAtmosphereBlend = this.blendUniform;
        material.uniforms.jamosXRSpatialAtmosphereMinimumHex = this.minimumHexUniform;
        material.uniforms.jamosXRSpatialAtmosphereDimStrength = this.dimStrengthUniform;
        material.uniforms.jamosXRSpatialAtmosphereGlowSuppression = this.glowSuppressionUniform;
        material.uniforms.jamosXRSpatialAtmosphereObjectMask = objectMask;
        material.uniforms.jamosXRSpatialAtmosphereGlowMask = glowMask;
        const declarations = /* glsl */ `
uniform highp float jamosXRSpatialAtmosphereBlend;
uniform highp float jamosXRSpatialAtmosphereMinimumHex;
uniform highp float jamosXRSpatialAtmosphereDimStrength;
uniform highp float jamosXRSpatialAtmosphereGlowSuppression;
uniform highp float jamosXRSpatialAtmosphereObjectMask;
uniform highp float jamosXRSpatialAtmosphereGlowMask;
${SPATIAL_ATMOSPHERE_FRAGMENT_FUNCTION}
`;
        const applyStatement = 'gl_FragColor = jamosXRApplySpatialAtmosphere(gl_FragColor);';
        const authoredMainBody = fragmentShader.slice(openingBrace + 1, closingBrace);
        // Some JamOS atmosphere shaders intentionally return early after writing
        // gl_FragColor. Apply the transform before each early exit as well as the
        // normal end of main so no custom path can bypass the theater result.
        const guardedMainBody = authoredMainBody.replace(/\breturn\s*;/g, `${applyStatement} return;`);
        const patchedMain = `${fragmentShader.slice(0, openingBrace + 1)}${guardedMainBody}\n  ${applyStatement}\n${fragmentShader.slice(closingBrace)}`;
        material.fragmentShader = insertShaderDeclarations(patchedMain, declarations);
        material.userData.jamosXRSpatialAtmospherePatched = true;
        material.userData.jamosXRSpatialAtmospherePatchKind = 'custom-shader-final-output';
        material.needsUpdate = true;
        return true;
    }
    wrapObjectRenderState(object) {
        if (this.wrappedRenderObjects.has(object))
            return;
        const authoredOnBeforeRender = object.onBeforeRender;
        object.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
            authoredOnBeforeRender.call(object, renderer, scene, camera, geometry, material, group);
            const patch = this.patches.get(material);
            if (!patch)
                return;
            const classification = this.objectClassifications.get(object);
            const exempt = classification?.exempt === true || this.isMaterialExempt(material);
            patch.objectMask.value = exempt ? 0 : 1;
            patch.glowMask.value = !exempt && (classification?.glow === true || this.isMaterialGlow(material)) ? 1 : 0;
        };
        this.wrappedRenderObjects.add(object);
    }
    hasExemptAncestor(object) {
        let cursor = object;
        while (cursor) {
            if (this.isObjectExplicitlyExempt(cursor))
                return true;
            cursor = cursor.parent;
        }
        return false;
    }
    hasGlowAncestor(object) {
        let cursor = object;
        while (cursor) {
            if (this.isObjectGlow(cursor))
                return true;
            cursor = cursor.parent;
        }
        return false;
    }
    isObjectExplicitlyExempt(object) {
        const data = object.userData ?? {};
        if (data.jamosXRSpatialAtmosphereExempt === true
            || data.jamosXRTheaterExempt === true
            || data.jamosXRInputPresentation === true)
            return true;
        if (data.jamosXRHitProxy === true
            || data.jamosXRPrimitiveProxy === true
            || data.jamosXRInputOnlyHitTarget === true
            || data.jamosXRNoRenderedPixels === true
            || data.jamosXRInvisibleTrigger === true
            || data.jamosXRSectionGeneratedHitPlane === true)
            return true;
        const name = String(object.name ?? '');
        return name === 'XRProjectsSpotlightPosterVideoSurface'
            || name === 'JamOSXRDeveloperMenu'
            || name === 'JamOSXRErrorConsole'
            || name === 'XRProjectVideoScaleControlSlot'
            || name === 'XRNativeCursorSystem'
            || name === 'XRInteractionTrailMesh'
            || name.startsWith('XRPointerController_')
            || name.startsWith('XRControllerGrip_')
            || name.startsWith('XRControllerModel_')
            || name.startsWith('XRPanelAnchorPyramid_')
            || name.startsWith('XRPanelAnchorPyramidEdges_');
    }
    isMaterialExempt(material) {
        return material.userData?.jamosXRSpatialAtmosphereExempt === true
            || material.userData?.jamosXRTheaterExempt === true
            || material.colorWrite === false;
    }
    isObjectGlow(object) {
        const data = object.userData ?? {};
        return data.jamosXRSpatialAtmosphereGlow === true
            || data.jamosXRHoverGlowTarget === true
            || data.jamosXRHoverGlowShell === true
            || data.jamosXRHoverGlowRole != null;
    }
    isBuiltInEmissiveMaterial(material) {
        if (material instanceof THREE.ShaderMaterial || material instanceof THREE.RawShaderMaterial)
            return false;
        const candidate = material;
        return candidate.emissive instanceof THREE.Color
            || candidate.emissiveMap != null
            || typeof candidate.emissiveIntensity === 'number';
    }
    isMaterialGlow(material) {
        const data = material.userData ?? {};
        return material.blending === THREE.AdditiveBlending
            || data.jamosXRSpatialAtmosphereGlow === true
            || data.jamosXRHoverGlowTarget === true
            || data.jamosXRHoverGlowRole != null;
    }
}
export function getXRSpatialAtmosphereDefaultSettings() {
    return DEFAULT_SETTINGS;
}
export default XRSpatialAtmosphereAuthority;
