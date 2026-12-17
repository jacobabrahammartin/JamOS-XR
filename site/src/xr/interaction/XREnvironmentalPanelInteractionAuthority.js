import * as THREE from 'three';
import { attachXRInteractionTarget, batchXRInteractionTargetMutation, detachXRInteractionTarget, } from '../../XRInteractionTargets.js';
import { setXRBakedUIRootOpacity } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
const HEADER_HALO_RENDER_ORDER = 134;
const HEADER_HALO_OPACITY = 0.52;
const HEADER_HALO_EXPANSION = 0.00105;
const ROW_HIGHLIGHT_OPACITY = 0.32;
const ROW_PANEL_HALO_OPACITY = 0.34;
const ROW_AUTHORED_COLOR_HALO_OPACITY = 0.48;
const ROW_PANEL_HALO_EXPANSION = 0.0008;
const ROW_AUTHORED_COLOR_HALO_EXPANSION = 0.0006;
const ENVIRONMENT_OPTION_PANEL_HALO_COLOR = 0x00dfff;
function sourceKey(context) {
    if (!context)
        return 'unknown-source';
    return [
        String(context.sourceId ?? ''),
        String(context.sourceKind ?? ''),
        String(context.handedness ?? ''),
        String(context.controllerIndex ?? ''),
    ].join('|');
}
function isDescendantOfOrSame(node, ancestor) {
    let current = node;
    while (current) {
        if (current === ancestor)
            return true;
        current = current.parent;
    }
    return false;
}
function resolveEnvironmentalVertexColor(mesh) {
    const colorAttribute = mesh.geometry?.getAttribute?.('color');
    if (!colorAttribute || colorAttribute.itemSize < 3 || colorAttribute.count < 1)
        return null;
    const color = new THREE.Color(0, 0, 0);
    const sampleCount = Math.min(colorAttribute.count, 96);
    const stride = Math.max(1, Math.floor(colorAttribute.count / sampleCount));
    let count = 0;
    for (let index = 0; index < colorAttribute.count && count < sampleCount; index += stride, count += 1) {
        color.r += colorAttribute.getX(index);
        color.g += colorAttribute.getY(index);
        color.b += colorAttribute.getZ(index);
    }
    if (count > 0)
        color.multiplyScalar(1 / count);
    return (color.r + color.g + color.b) > 0.015 ? color : null;
}
function resolveEnvironmentalAuthoredColor(mesh) {
    const stored = String(mesh.userData?.jamosXRExperienceModeAuthoredGlowColor ?? '').trim();
    if (/^#[0-9a-f]{6}$/i.test(stored))
        return new THREE.Color(stored);
    // The authored environmental GLB encodes panel fills and borders in COLOR_0
    // while their replacement/unlit materials may remain white. Vertex color is
    // therefore the mesh's exact visual source and must win over material white.
    const vertexColor = resolveEnvironmentalVertexColor(mesh);
    if (vertexColor)
        return vertexColor;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
        const typed = material;
        if (!typed)
            continue;
        const emissiveIntensity = Math.max(0, Number(typed.emissiveIntensity ?? 1));
        if (typed.emissive?.isColor && emissiveIntensity > 0 && (typed.emissive.r + typed.emissive.g + typed.emissive.b) > 0.015) {
            return typed.emissive.clone().multiplyScalar(Math.max(0.35, emissiveIntensity));
        }
        if (typed.color?.isColor && (typed.color.r + typed.color.g + typed.color.b) > 0.015)
            return typed.color.clone();
    }
    return new THREE.Color(0xffffff);
}
function isEnvironmentalOptionPanelSurfaceMesh(mesh) {
    return /(?:Option_.+_(?:Fill|Border)|RememberChoice_Checkbox_(?:Fill|Border))$/i.test(mesh.name || '');
}
function createGeometryHaloMaterial(name, color, expansion, side) {
    const material = new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(color) },
            uOpacity: { value: 0 },
            uExpansion: { value: expansion },
        },
        vertexShader: `
      uniform float uExpansion;
      void main() {
        vec3 expanded = position + normal * uExpansion;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(expanded, 1.0);
      }
    `,
        fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(uColor, uOpacity);
      }
    `,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        side,
    });
    material.name = name;
    return material;
}
/**
 * PASS69.270 — sole environmental-panel interaction and hover-visual owner.
 *
 * The lifecycle authority decides when the panel exists and is presented.
 * The presenter owns authored geometry and placement. This authority alone owns
 * hit-target registration, semantic hover state, header halo, row highlight,
 * suspension, retirement, and hover cleanup. The generic glow state machine is
 * intentionally bypassed by registering every proxy with root === object and no
 * hoverVisual descriptor.
 */
export class XREnvironmentalPanelInteractionAuthority {
    configuration = null;
    prepared = false;
    presented = false;
    suspended = false;
    registered = false;
    disposition = 'available';
    headerHoverSources = new Set();
    rowHoverSources = new Map();
    activeRow = null;
    targetHighlightOpacity = 0;
    highlightOpacity = 0;
    headerHaloMeshes = [];
    headerHaloMaterials = [];
    rowHaloMeshes = new Map();
    rowHaloMaterials = new Map();
    lastReason = 'constructed';
    lastHoverEventAt = 0;
    counters = {
        prepareCount: 0,
        registrationCount: 0,
        detachmentCount: 0,
        headerHoverEnterCount: 0,
        headerHoverLeaveCount: 0,
        rowHoverEnterCount: 0,
        rowHoverLeaveCount: 0,
        activationCount: 0,
        suspensionCount: 0,
        staleHoverClearCount: 0,
    };
    prepare(configuration) {
        if (this.prepared)
            return true;
        this.configuration = configuration;
        if (!configuration.panelOccluder || !configuration.headerTarget || configuration.rowTargets.length < 1)
            return false;
        if (!this.buildHeaderHalo(configuration.headerTarget.source))
            return false;
        for (const target of configuration.rowTargets)
            this.buildRowHalo(target);
        this.prepared = true;
        this.counters.prepareCount += 1;
        this.setAllProxyActive(false);
        configuration.panelRoot.userData.jamosXREnvironmentalPanelInteractionAuthority = 'XREnvironmentalPanelInteractionAuthority-PASS69.278';
        configuration.panelRoot.userData.jamosXREnvironmentalPanelGenericGlowOwnership = false;
        configuration.panelRoot.userData.jamosXREnvironmentalPanelHeaderHaloMeshCount = this.headerHaloMeshes.length;
        configuration.panelRoot.userData.jamosXREnvironmentalPanelRowHaloMeshCount = Array.from(this.rowHaloMeshes.values()).reduce((sum, meshes) => sum + meshes.length, 0);
        this.lastReason = 'prepared-hidden';
        return true;
    }
    setPresented(presented, reason) {
        this.presented = !!presented;
        this.lastReason = reason;
        if (!this.presented)
            this.clearAllHover(true, `${reason}:not-presented`);
        this.syncRegistration(reason);
    }
    setSuspended(suspended, reason) {
        const next = !!suspended;
        if (next !== this.suspended)
            this.counters.suspensionCount += 1;
        this.suspended = next;
        this.lastReason = reason;
        if (next)
            this.clearAllHover(true, `${reason}:suspended`);
        this.syncRegistration(reason);
    }
    retire(reason) {
        if (this.disposition === 'retired-after-selection')
            return;
        this.disposition = 'retired-after-selection';
        this.presented = false;
        this.lastReason = reason;
        this.clearAllHover(true, `${reason}:retired`);
        this.syncRegistration(reason);
    }
    update(dt) {
        const configuration = this.configuration;
        if (!configuration?.highlight)
            return;
        if (!configuration.panelRoot.visible && this.highlightOpacity <= 0.001)
            return;
        const alpha = 1 - Math.exp(-14 * Math.max(0.0001, dt));
        this.highlightOpacity = THREE.MathUtils.lerp(this.highlightOpacity, this.targetHighlightOpacity, alpha);
        const visible = this.highlightOpacity > 0.01 && !!this.activeRow;
        configuration.highlight.visible = visible;
        setXRBakedUIRootOpacity(configuration.highlight, this.highlightOpacity);
    }
    isPrepared() {
        const configuration = this.configuration;
        return this.prepared
            && !!configuration
            && this.headerHaloMeshes.length > 0
            && configuration.rowTargets.length > 0;
    }
    isInteractionReady() {
        return this.isPrepared();
    }
    isRegistered() {
        return this.registered;
    }
    getInteractiveRoots() {
        const configuration = this.configuration;
        if (!configuration || !this.registered)
            return [];
        return [
            configuration.panelOccluder.hit,
            configuration.headerTarget.hit,
            ...configuration.rowTargets.map((target) => target.hit),
        ];
    }
    getDiagnostics() {
        return Object.freeze({
            authority: 'XREnvironmentalPanelInteractionAuthority-PASS69.278',
            soleHoverVisualOwner: true,
            genericHoverGlowDescriptorCount: 0,
            headerGlowColorPolicy: 'per-source-authored-color',
            rowGlowColorPolicy: 'cyan-border-outline-plus-exact-per-mesh-authored-vertex-or-stored-color',
            optionPanelFillColorPolicy: 'exact-COLOR_0-before-material-color',
            prepared: this.prepared,
            presented: this.presented,
            suspended: this.suspended,
            registered: this.registered,
            disposition: this.disposition,
            headerHaloMeshCount: this.headerHaloMeshes.length,
            headerHoverSourceCount: this.headerHoverSources.size,
            rowHoverSourceCount: this.rowHoverSources.size,
            rowHaloMeshCount: Array.from(this.rowHaloMeshes.values()).reduce((sum, meshes) => sum + meshes.length, 0),
            activeRow: this.activeRow,
            highlightOpacity: this.highlightOpacity,
            targetHighlightOpacity: this.targetHighlightOpacity,
            lastReason: this.lastReason,
            lastHoverEventAt: this.lastHoverEventAt,
            counters: Object.freeze({ ...this.counters }),
        });
    }
    dispose() {
        this.presented = false;
        this.suspended = true;
        this.clearAllHover(true, 'dispose');
        this.syncRegistration('dispose');
        for (const mesh of this.headerHaloMeshes) {
            try {
                mesh.parent?.remove(mesh);
            }
            catch { }
            try {
                mesh.geometry.dispose();
            }
            catch { }
        }
        for (const material of this.headerHaloMaterials) {
            try {
                material.dispose();
            }
            catch { }
        }
        this.headerHaloMeshes.length = 0;
        this.headerHaloMaterials.length = 0;
        for (const meshes of this.rowHaloMeshes.values()) {
            for (const mesh of meshes) {
                try {
                    mesh.parent?.remove(mesh);
                }
                catch { }
                try {
                    mesh.geometry.dispose();
                }
                catch { }
            }
        }
        for (const materials of this.rowHaloMaterials.values()) {
            for (const material of materials) {
                try {
                    material.dispose();
                }
                catch { }
            }
        }
        this.rowHaloMeshes.clear();
        this.rowHaloMaterials.clear();
        this.configuration = null;
        this.prepared = false;
    }
    syncRegistration(reason) {
        const configuration = this.configuration;
        if (!configuration)
            return;
        const shouldRegister = this.prepared
            && this.presented
            && !this.suspended
            && this.disposition === 'available'
            && configuration.panelRoot.visible;
        if (shouldRegister === this.registered) {
            if (!shouldRegister)
                this.setAllProxyActive(false);
            return;
        }
        this.registered = shouldRegister;
        batchXRInteractionTargetMutation(`xr-environmental-panel-interaction-authority:${shouldRegister ? 'attach' : 'detach'}:${reason}`, () => {
            this.registerPanelOccluder(configuration.panelOccluder, shouldRegister);
            this.registerHeader(configuration.headerTarget, shouldRegister);
            for (const target of configuration.rowTargets)
                this.registerRow(target, shouldRegister);
        });
        if (shouldRegister)
            this.counters.registrationCount += 1;
        else
            this.counters.detachmentCount += 1;
        configuration.panelRoot.userData.jamosXREnvironmentalPanelInteractionRegistered = shouldRegister;
        configuration.panelRoot.userData.jamosXREnvironmentalPanelInteractionReason = reason;
    }
    registerPanelOccluder(target, active) {
        this.setProxyActive(target.hit, active);
        if (!active) {
            try {
                detachXRInteractionTarget(target.hit);
            }
            catch { }
            return;
        }
        attachXRInteractionTarget(target.hit, {
            id: 'xr-experience-mode-panel-occlusion',
            kind: 'xr-panel-ray-occluder',
            object: target.hit,
            root: target.hit,
            layer: 'XR_UI_TARGETS',
            priority: 1,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover'],
            blocksRaycastBehind: true,
            hoverTarget: {
                id: 'xr-experience-mode-panel-occlusion',
                type: 'panel-surface',
                source: target.sourceName,
            },
            getRaycastObjects: () => this.isProxyAvailable(target.hit) ? [target.hit] : [],
            userData: {
                exactAuthoredSourceName: target.sourceName,
                environmentalPanelInteractionAuthority: true,
                genericHoverVisualDisabled: true,
            },
        });
    }
    registerHeader(target, active) {
        this.setProxyActive(target.hit, active);
        if (!active) {
            try {
                detachXRInteractionTarget(target.hit);
            }
            catch { }
            return;
        }
        attachXRInteractionTarget(target.hit, {
            id: 'xr-experience-mode-header',
            kind: 'xr-experience-mode-header',
            object: target.hit,
            root: target.hit,
            layer: 'XR_UI_TARGETS',
            priority: 2,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover'],
            hoverTarget: {
                id: 'xr-experience-mode-header',
                type: 'panel-title',
                source: target.sourceName,
            },
            onHoverChange: (hovered, context) => this.setHeaderHovered(hovered, context),
            getRaycastObjects: () => this.isProxyAvailable(target.hit) ? [target.hit] : [],
            userData: {
                exactAuthoredSourceName: target.sourceName,
                environmentalPanelInteractionAuthority: true,
                geometryLockedHeaderHalo: true,
                genericHoverVisualDisabled: true,
            },
        });
    }
    registerRow(target, active) {
        this.setProxyActive(target.hit, active);
        if (!active) {
            try {
                detachXRInteractionTarget(target.hit);
            }
            catch { }
            return;
        }
        attachXRInteractionTarget(target.hit, {
            id: `xr-experience-mode-${target.option}`,
            kind: 'xr-experience-mode-option',
            object: target.hit,
            root: target.hit,
            layer: 'XR_UI_TARGETS',
            priority: 2,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: target.activation === 'mode-enabled'
                ? ['ray-hover', 'trigger-press']
                : ['ray-hover'],
            hoverTarget: {
                id: `xr-experience-mode-${target.option}`,
                type: 'experience-mode-option',
                payload: target.option,
            },
            onHoverChange: (hovered, context) => this.setRowHovered(target, hovered, context),
            activate: target.activation === 'mode-enabled'
                ? () => {
                    this.counters.activationCount += 1;
                    this.configuration?.onActivateOption(target.option);
                }
                : undefined,
            getRaycastObjects: () => this.isProxyAvailable(target.hit) ? [target.hit] : [],
            userData: {
                exactAuthoredSourceName: target.sourceName,
                activationPolicy: target.activation,
                environmentalPanelInteractionAuthority: true,
                genericHoverVisualDisabled: true,
            },
        });
    }
    buildHeaderHalo(headerSource) {
        if (this.headerHaloMeshes.length > 0)
            return true;
        const sourceMeshes = [];
        headerSource.traverse((node) => {
            const mesh = node;
            if (mesh.isMesh && mesh.geometry && !mesh.userData.jamosXREnvironmentalPanelInteractionHalo)
                sourceMeshes.push(mesh);
        });
        for (const sourceMesh of sourceMeshes) {
            const geometry = sourceMesh.geometry.clone();
            if (!geometry.getAttribute('normal'))
                geometry.computeVertexNormals();
            const material = createGeometryHaloMaterial('XREnvironmentalPanelHeaderInteractionHaloMaterial', resolveEnvironmentalAuthoredColor(sourceMesh), HEADER_HALO_EXPANSION, THREE.BackSide);
            material.userData.jamosXREnvironmentalPanelHaloRole = 'authored-source-color';
            material.userData.jamosXREnvironmentalPanelHaloColor = `#${material.uniforms.uColor.value.getHexString()}`;
            const halo = new THREE.Mesh(geometry, material);
            halo.name = `${sourceMesh.name || 'HeaderText'}__EnvironmentalPanelInteractionHalo`;
            halo.position.set(0, 0, 0);
            halo.quaternion.identity();
            halo.scale.set(1, 1, 1);
            halo.visible = false;
            halo.frustumCulled = false;
            halo.renderOrder = Math.max(HEADER_HALO_RENDER_ORDER, Number(sourceMesh.renderOrder ?? 0) + 2);
            halo.userData.jamosXREnvironmentalPanelInteractionHalo = true;
            halo.userData.jamosXRExactSourceMesh = sourceMesh.name;
            sourceMesh.add(halo);
            this.headerHaloMeshes.push(halo);
            this.headerHaloMaterials.push(material);
        }
        return this.headerHaloMeshes.length > 0;
    }
    buildRowHalo(target) {
        if (this.rowHaloMeshes.has(target.option))
            return;
        const meshes = [];
        const materials = [];
        const sourceMeshes = [];
        target.visualRoot.traverse((node) => {
            const mesh = node;
            if (mesh.isMesh && mesh.geometry && !mesh.userData.jamosXREnvironmentalPanelInteractionHalo)
                sourceMeshes.push(mesh);
        });
        for (const sourceMesh of sourceMeshes) {
            const geometry = sourceMesh.geometry.clone();
            if (!geometry.getAttribute('normal'))
                geometry.computeVertexNormals();
            const panelShell = isDescendantOfOrSame(sourceMesh, target.source);
            const haloColor = panelShell
                ? new THREE.Color(ENVIRONMENT_OPTION_PANEL_HALO_COLOR)
                : resolveEnvironmentalAuthoredColor(sourceMesh);
            const material = createGeometryHaloMaterial(`XREnvironmentalPanelRowInteractionHaloMaterial_${target.option}`, haloColor, panelShell ? ROW_PANEL_HALO_EXPANSION : ROW_AUTHORED_COLOR_HALO_EXPANSION, THREE.DoubleSide);
            const authoredPanelSurface = !panelShell && isEnvironmentalOptionPanelSurfaceMesh(sourceMesh);
            material.userData.jamosXREnvironmentalPanelHaloRole = panelShell
                ? 'option-panel-cyan-outline'
                : authoredPanelSurface
                    ? 'authored-option-panel-color'
                    : 'authored-source-color';
            material.userData.jamosXREnvironmentalPanelHaloColor = `#${haloColor.getHexString()}`;
            material.userData.jamosXREnvironmentalPanelHaloSourceMesh = sourceMesh.name || target.option;
            const halo = new THREE.Mesh(geometry, material);
            halo.name = `${sourceMesh.name || target.option}__EnvironmentalPanelRowInteractionHalo`;
            halo.position.set(0, 0, 0);
            halo.quaternion.identity();
            halo.scale.set(1, 1, 1);
            halo.visible = false;
            halo.frustumCulled = false;
            halo.renderOrder = Math.max(HEADER_HALO_RENDER_ORDER - 1, Number(sourceMesh.renderOrder ?? 0) + 1);
            halo.userData.jamosXREnvironmentalPanelInteractionHalo = true;
            halo.userData.jamosXREnvironmentalPanelRowOption = target.option;
            sourceMesh.add(halo);
            meshes.push(halo);
            materials.push(material);
        }
        this.rowHaloMeshes.set(target.option, meshes);
        this.rowHaloMaterials.set(target.option, materials);
    }
    setHeaderHovered(hovered, context) {
        const key = sourceKey(context);
        if (hovered) {
            this.headerHoverSources.add(key);
            this.counters.headerHoverEnterCount += 1;
        }
        else {
            this.headerHoverSources.delete(key);
            this.counters.headerHoverLeaveCount += 1;
        }
        this.lastHoverEventAt = performance.now();
        this.applyHeaderHalo();
    }
    applyHeaderHalo() {
        const active = this.headerHoverSources.size > 0
            && this.registered
            && this.presented
            && !this.suspended
            && this.disposition === 'available';
        for (let index = 0; index < this.headerHaloMeshes.length; index += 1) {
            const mesh = this.headerHaloMeshes[index];
            const material = this.headerHaloMaterials[index];
            mesh.visible = active;
            material.uniforms.uOpacity.value = active ? HEADER_HALO_OPACITY : 0;
            material.uniforms.uExpansion.value = HEADER_HALO_EXPANSION;
        }
        if (this.configuration)
            this.configuration.panelRoot.userData.jamosXREnvironmentalPanelHeaderHoverActive = active;
    }
    setRowHovered(target, hovered, context) {
        const key = sourceKey(context);
        if (hovered) {
            this.rowHoverSources.set(key, target.option);
            this.activeRow = target.option;
            this.counters.rowHoverEnterCount += 1;
            this.positionHighlight(target);
            this.targetHighlightOpacity = ROW_HIGHLIGHT_OPACITY;
        }
        else {
            this.rowHoverSources.delete(key);
            this.counters.rowHoverLeaveCount += 1;
            const remaining = Array.from(this.rowHoverSources.values()).at(-1) ?? null;
            this.activeRow = remaining;
            if (remaining) {
                const nextTarget = this.configuration?.rowTargets.find((candidate) => candidate.option === remaining) ?? null;
                if (nextTarget)
                    this.positionHighlight(nextTarget);
            }
            else {
                this.targetHighlightOpacity = 0;
            }
        }
        this.lastHoverEventAt = performance.now();
        this.applyRowHalos();
    }
    applyRowHalos() {
        const activeOptions = new Set(this.rowHoverSources.values());
        for (const [option, meshes] of this.rowHaloMeshes.entries()) {
            const active = activeOptions.has(option)
                && this.registered
                && this.presented
                && !this.suspended
                && this.disposition === 'available';
            const materials = this.rowHaloMaterials.get(option) ?? [];
            for (let index = 0; index < meshes.length; index += 1) {
                meshes[index].visible = active;
                const material = materials[index];
                if (material) {
                    const panelShell = material.userData.jamosXREnvironmentalPanelHaloRole === 'option-panel-cyan-outline';
                    material.uniforms.uOpacity.value = active
                        ? (panelShell ? ROW_PANEL_HALO_OPACITY : ROW_AUTHORED_COLOR_HALO_OPACITY)
                        : 0;
                    material.uniforms.uExpansion.value = panelShell
                        ? ROW_PANEL_HALO_EXPANSION
                        : ROW_AUTHORED_COLOR_HALO_EXPANSION;
                }
            }
        }
    }
    positionHighlight(target) {
        const highlight = this.configuration?.highlight;
        if (!highlight)
            return;
        const sourceWorldBox = new THREE.Box3().setFromObject(target.source);
        const sourceWorldCenter = !sourceWorldBox.isEmpty()
            ? sourceWorldBox.getCenter(new THREE.Vector3())
            : target.hit.getWorldPosition(new THREE.Vector3());
        const local = highlight.parent
            ? highlight.parent.worldToLocal(sourceWorldCenter.clone())
            : target.center.clone();
        highlight.position.set(local.x, local.y, local.z + 0.012);
        highlight.visible = true;
    }
    clearAllHover(immediate, reason) {
        const hadHover = this.headerHoverSources.size > 0 || this.rowHoverSources.size > 0 || !!this.activeRow;
        this.headerHoverSources.clear();
        this.rowHoverSources.clear();
        this.activeRow = null;
        this.targetHighlightOpacity = 0;
        this.applyHeaderHalo();
        this.applyRowHalos();
        if (immediate) {
            this.highlightOpacity = 0;
            const highlight = this.configuration?.highlight;
            if (highlight) {
                highlight.visible = false;
                setXRBakedUIRootOpacity(highlight, 0);
            }
        }
        if (hadHover)
            this.counters.staleHoverClearCount += 1;
        this.lastReason = reason;
    }
    setAllProxyActive(active) {
        const configuration = this.configuration;
        if (!configuration)
            return;
        this.setProxyActive(configuration.panelOccluder.hit, active);
        this.setProxyActive(configuration.headerTarget.hit, active);
        for (const target of configuration.rowTargets)
            this.setProxyActive(target.hit, active);
    }
    setProxyActive(hit, active) {
        hit.visible = active;
        hit.userData.jamosXRInputActive = active;
        hit.userData.ignoreXRRaycast = !active;
    }
    isProxyAvailable(hit) {
        const configuration = this.configuration;
        return !!configuration
            && this.registered
            && this.disposition === 'available'
            && this.presented
            && !this.suspended
            && configuration.panelRoot.visible
            && hit.visible
            && hit.userData.jamosXRInputActive !== false
            && hit.userData.ignoreXRRaycast !== true;
    }
}
