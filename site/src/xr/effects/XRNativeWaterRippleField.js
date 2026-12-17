import * as THREE from 'three';
import { createXRWaterRippleMaterial, createXRWorldRippleMaterial, getXRWaterRippleSemanticProfile, pushXRWaterRipple, resetXRWaterRipples, setXRWaterRippleLensExclusion, setXRWaterRipplePalette, setXRWaterRippleTime, } from './shaders/XRWaterRippleShader.js';
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const TMP_QUAT = new THREE.Quaternion();
const TMP_WORLD_NORMAL = new THREE.Vector3();
const ignoreXRNativeRippleRaycast = () => { };
function writeSafeNormal(out, normal) {
    if (!normal || normal.lengthSq() <= 0.000001) {
        return out.set(0, 0, 1);
    }
    return out.copy(normal).normalize();
}
function alignObjectToNormal(object, normal) {
    TMP_QUAT.setFromUnitVectors(Z_AXIS, normal);
    object.quaternion.copy(TMP_QUAT);
}
function surfaceKindFromSemantic(semantic) {
    return semantic === 'drag' || semantic === 'hover' || semantic === 'idle' ? 'drag' : 'click';
}
function shapeToUniform(shape) {
    return shape === 'rounded-rect' ? 1 : 0;
}
export class XRNativeWaterRippleField {
    group = new THREE.Group();
    maxWorldRipples;
    maxSurfaceMaterials;
    primaryColor;
    secondaryColor;
    accentColor;
    opacity;
    normalOffsetMeters;
    cursorWakeMinIntervalSeconds;
    cursorWakeMinDistanceMeters;
    radiusScale;
    emptySpaceBurstEcho;
    worldSlots = [];
    worldRippleGeometry = null;
    registeredSurfaceMaterials = new Set();
    lastWakeBySource = new Map();
    nextWorldSlot = 0;
    elapsedSeconds = 0;
    installed = false;
    disposed = false;
    emittedRippleCount = 0;
    emittedWorldRippleCount = 0;
    emittedCursorWakeCount = 0;
    rejectedCursorWakeCount = 0;
    lastSemantic = 'idle';
    lastRadiusMeters = 0;
    emptySpaceBurstCount = 0;
    emptySpaceEchoCount = 0;
    semanticPressCount = 0;
    semanticReleaseCount = 0;
    constructor(options = {}) {
        this.maxWorldRipples = Math.max(1, Math.floor(options.maxWorldRipples ?? 96));
        this.maxSurfaceMaterials = Math.max(1, Math.floor(options.maxSurfaceMaterials ?? 48));
        this.primaryColor = options.primaryColor ?? 0x00f0ff;
        this.secondaryColor = options.secondaryColor ?? 0xbff8ff;
        this.accentColor = options.accentColor ?? 0xff9f2f;
        this.opacity = THREE.MathUtils.clamp(options.opacity ?? 0.78, 0, 1);
        this.normalOffsetMeters = Math.max(0, options.normalOffsetMeters ?? 0.006);
        this.cursorWakeMinIntervalSeconds = Math.max(0.005, options.cursorWakeMinIntervalSeconds ?? 0.045);
        this.cursorWakeMinDistanceMeters = Math.max(0.0001, options.cursorWakeMinDistanceMeters ?? 0.012);
        this.radiusScale = Math.max(0.25, Number(options.radiusScale ?? 1.7));
        this.emptySpaceBurstEcho = options.emptySpaceBurstEcho !== false;
        this.group.name = 'XRNativeWaterRippleField';
        this.group.visible = options.visible ?? true;
        this.group.userData.ignoreXRRaycast = true;
        this.group.userData.jamosXRInputActive = false;
        this.group.userData.jamosXRNativeCursorEffect = 'ripple-field';
        this.createWorldPool();
        if (options.root) {
            this.install(options.root);
        }
    }
    install(root) {
        if (this.disposed)
            return;
        if (this.installed && this.group.parent === root)
            return;
        this.group.removeFromParent();
        root.add(this.group);
        this.installed = true;
    }
    uninstall() {
        this.group.removeFromParent();
        this.installed = false;
        this.clear();
    }
    dispose() {
        if (this.disposed)
            return;
        this.uninstall();
        for (const slot of this.worldSlots) {
            slot.mesh.material.dispose();
        }
        this.worldRippleGeometry?.dispose();
        this.worldRippleGeometry = null;
        this.registeredSurfaceMaterials.clear();
        this.lastWakeBySource.clear();
        this.disposed = true;
    }
    setVisible(visible) {
        this.group.visible = visible;
    }
    setSurfaceLensExclusion(material, active, centerUv, radiusUv) {
        setXRWaterRippleLensExclusion(material, { active, centerUv, radiusUv });
    }
    createSurfaceMaterial(options = {}) {
        const material = createXRWaterRippleMaterial({
            opacity: options.opacity ?? this.opacity,
            primaryColor: options.primaryColor ?? this.primaryColor,
            secondaryColor: options.secondaryColor ?? this.secondaryColor,
            ...options,
        });
        this.registerSurfaceMaterial(material);
        return material;
    }
    registerSurfaceMaterial(material) {
        if (this.registeredSurfaceMaterials.size < this.maxSurfaceMaterials) {
            this.registeredSurfaceMaterials.add(material);
            setXRWaterRipplePalette(material, this.primaryColor, this.secondaryColor);
        }
        return { material };
    }
    unregisterSurfaceMaterial(material) {
        this.registeredSurfaceMaterials.delete(material);
    }
    emitRipple(event) {
        if (this.disposed)
            return;
        this.emittedRippleCount += 1;
        this.lastSemantic = event.semantic;
        if (event.domain === 'surface' && event.surface && event.uv) {
            this.emitSurfaceRipple({
                surface: event.surface,
                uv: event.uv,
                semantic: event.semantic,
                strength: event.strength,
                includeWorldEcho: event.includeWorldEcho,
                center: event.center,
                normal: event.normal,
                target: event.target,
            });
            return;
        }
        if (event.domain === 'cursor-wake') {
            this.emitCursorWake({
                center: event.center ?? new THREE.Vector3(),
                normal: event.normal,
                semantic: event.semantic,
                sourceId: event.sourceId,
                strength: event.strength,
                radius: event.radius,
            });
            return;
        }
        if (!event.center)
            return;
        const resolvedDomain = event.domain === 'surface' ? 'world' : event.domain;
        if (event.semantic === 'press')
            this.semanticPressCount += 1;
        if (event.semantic === 'release')
            this.semanticReleaseCount += 1;
        if (resolvedDomain === 'empty-space'
            && (event.semantic === 'press' || event.semantic === 'release' || event.semantic === 'grab')) {
            this.emptySpaceBurstCount += 1;
        }
        this.emitWorldRipple({
            center: event.center,
            normal: event.normal,
            semantic: event.semantic,
            radius: event.radius,
            strength: event.strength,
            color: event.color,
            shape: event.shape,
            aspect: event.aspect ?? this.aspectFromEvent(event),
            domain: resolvedDomain,
            sourceId: event.sourceId,
        });
        if (this.emptySpaceBurstEcho
            && resolvedDomain === 'empty-space'
            && (event.semantic === 'press' || event.semantic === 'release' || event.semantic === 'grab')) {
            const profile = getXRWaterRippleSemanticProfile(event.semantic, event.strength ?? 1);
            const baseRadius = Math.max(0.001, event.radius ?? profile.radiusMeters);
            this.emitWorldRipple({
                center: event.center,
                normal: event.normal,
                semantic: event.semantic,
                radius: baseRadius * 0.58,
                strength: (event.strength ?? 1) * 0.58,
                color: event.color,
                shape: event.shape,
                aspect: event.aspect ?? this.aspectFromEvent(event),
                domain: 'empty-space',
                sourceId: event.sourceId,
            });
            this.emptySpaceEchoCount += 1;
        }
    }
    emitWorldRipple(event) {
        if (this.disposed)
            return;
        this.emittedWorldRippleCount += 1;
        const profile = getXRWaterRippleSemanticProfile(event.semantic ?? 'press', event.strength ?? 1);
        const slot = this.worldSlots[this.nextWorldSlot];
        this.nextWorldSlot = (this.nextWorldSlot + 1) % this.worldSlots.length;
        const normal = writeSafeNormal(TMP_WORLD_NORMAL, event.normal);
        const shape = event.shape ?? 'circle';
        const radius = Math.max(0.001, event.radius ?? profile.radiusMeters) * this.radiusScale;
        this.lastSemantic = profile.semantic;
        this.lastRadiusMeters = radius;
        const aspect = Math.max(0.05, event.aspect ?? 1);
        if (!slot.active)
            this.activeSlotCount++;
        slot.active = true;
        slot.age = 0;
        slot.life = profile.lifeSeconds;
        slot.radius = radius;
        slot.aspect = aspect;
        slot.semantic = profile.semantic;
        slot.domain = event.domain ?? 'world';
        const material = slot.mesh.material;
        material.uniforms.uAge.value = 0;
        material.uniforms.uLife.value = profile.lifeSeconds;
        material.uniforms.uStrength.value = profile.strength;
        material.uniforms.uGlobalOpacity.value = profile.opacity * this.opacity;
        material.uniforms.uRippleScale.value = profile.rippleScale;
        material.uniforms.uIdleStrength.value = profile.idleStrength;
        material.uniforms.uShape.value = shapeToUniform(shape);
        material.uniforms.uAspect.value = aspect;
        material.uniforms.uRimSoftness.value = shape === 'rounded-rect' ? 0.026 : 0.034;
        material.uniforms.uPrimaryColor.value.set(event.color ?? this.colorForDomain(event.domain ?? 'world'));
        material.uniforms.uSecondaryColor.value.set(this.secondaryColor);
        slot.mesh.visible = true;
        slot.mesh.position.copy(event.center).addScaledVector(normal, this.normalOffsetMeters);
        slot.mesh.scale.set(radius * aspect, radius, 1);
        alignObjectToNormal(slot.mesh, normal);
    }
    emitSurfaceRipple(event) {
        if (this.disposed)
            return;
        const material = this.resolveSurfaceMaterial(event.surface);
        if (!material)
            return;
        const semantic = event.semantic ?? 'press';
        const profile = getXRWaterRippleSemanticProfile(semantic, event.strength ?? 1);
        pushXRWaterRipple(material, {
            kind: surfaceKindFromSemantic(semantic),
            uv: event.uv,
            strength: profile.strength,
            timeSeconds: this.elapsedSeconds,
        });
        if (event.includeWorldEcho && event.center) {
            this.emitWorldRipple({
                center: event.center,
                normal: event.normal,
                semantic,
                strength: (event.strength ?? 1) * 0.55,
                radius: profile.radiusMeters * 0.8,
                domain: 'world',
            });
        }
    }
    emitEmptySpaceRipple(event) {
        this.emitWorldRipple({ ...event, domain: 'empty-space', semantic: event.semantic ?? 'hover' });
    }
    emitAmbientRipple(event) {
        this.emitWorldRipple({ ...event, domain: 'ambient', semantic: event.semantic ?? 'idle' });
    }
    emitGrabShockwave(event) {
        this.emitWorldRipple({ ...event, domain: 'world', semantic: event.semantic ?? 'grab' });
    }
    emitCursorWake(event) {
        if (this.disposed)
            return;
        const sourceId = event.sourceId ?? 'default';
        const nowSeconds = typeof performance !== 'undefined' && typeof performance.now === 'function'
            ? performance.now() / 1000
            : this.elapsedSeconds;
        const previous = this.lastWakeBySource.get(sourceId);
        if (previous) {
            const age = nowSeconds - previous.time;
            const distance = previous.position.distanceTo(event.center);
            if (age < this.cursorWakeMinIntervalSeconds || distance < this.cursorWakeMinDistanceMeters) {
                this.rejectedCursorWakeCount += 1;
                return;
            }
            previous.time = nowSeconds;
            previous.position.copy(event.center);
        }
        else {
            this.lastWakeBySource.set(sourceId, {
                time: nowSeconds,
                position: new THREE.Vector3().copy(event.center),
            });
        }
        this.emittedCursorWakeCount += 1;
        this.emitWorldRipple({
            center: event.center,
            normal: event.normal,
            semantic: event.semantic ?? 'drag',
            strength: event.strength ?? 0.35,
            radius: event.radius ?? 0.07,
            domain: 'cursor-wake',
        });
    }
    emitMagnifierRimRipple(event) {
        const radius = Math.max(0.001, event.radius ?? Math.max(event.width ?? 0.14, event.height ?? 0.14) * 0.5);
        const aspect = event.shape === 'rounded-rect' && event.width && event.height ? event.width / Math.max(0.001, event.height) : 1;
        this.emitWorldRipple({
            center: event.center,
            normal: event.normal,
            semantic: event.semantic ?? 'press',
            strength: event.strength ?? 1,
            radius,
            shape: event.shape ?? 'circle',
            aspect,
            domain: 'magnifier-rim',
            sourceId: event.sourceId,
        });
    }
    // PASS69.125 — typed activity state: the field is active work only while it
    // animates live ripple slots or drives registered surface-material time.
    activeSlotCount = 0;
    hasActiveWork() {
        return this.activeSlotCount > 0 || this.registeredSurfaceMaterials.size > 0;
    }
    getDiagnostics() {
        return {
            installed: this.installed,
            visible: this.group.visible,
            activeWorldRipples: this.activeSlotCount,
            registeredSurfaceMaterials: this.registeredSurfaceMaterials.size,
            wakeSources: this.lastWakeBySource.size,
            radiusScale: this.radiusScale,
            emptySpaceBurstEcho: this.emptySpaceBurstEcho,
            emittedRippleCount: this.emittedRippleCount,
            emittedWorldRippleCount: this.emittedWorldRippleCount,
            emittedCursorWakeCount: this.emittedCursorWakeCount,
            rejectedCursorWakeCount: this.rejectedCursorWakeCount,
            emptySpaceBurstCount: this.emptySpaceBurstCount,
            emptySpaceEchoCount: this.emptySpaceEchoCount,
            semanticPressCount: this.semanticPressCount,
            semanticReleaseCount: this.semanticReleaseCount,
            lastSemantic: this.lastSemantic,
            lastRadiusMeters: this.lastRadiusMeters,
            additiveBlending: this.worldSlots[0]?.mesh.material.blending === THREE.AdditiveBlending,
            depthTest: this.worldSlots[0]?.mesh.material.depthTest ?? false,
            depthWrite: this.worldSlots[0]?.mesh.material.depthWrite ?? false,
            renderOrder: this.worldSlots[0]?.mesh.renderOrder ?? null,
            immutablePoolGeometry: {
                policy: 'PASS69.509-one-shared-plane-private-slot-materials',
                shared: !!this.worldRippleGeometry,
                slotCount: this.worldSlots.length,
                geometryCount: this.worldRippleGeometry ? 1 : 0,
            },
            disposed: this.disposed,
        };
    }
    update(deltaSeconds, elapsedSeconds) {
        if (this.disposed)
            return;
        if (this.activeSlotCount === 0 && this.registeredSurfaceMaterials.size === 0)
            return;
        const delta = Math.max(0, deltaSeconds);
        this.elapsedSeconds = elapsedSeconds ?? this.elapsedSeconds + delta;
        for (const material of this.registeredSurfaceMaterials) {
            setXRWaterRippleTime(material, this.elapsedSeconds);
        }
        for (const slot of this.worldSlots) {
            if (!slot.active)
                continue;
            slot.age += delta;
            if (slot.age >= slot.life) {
                slot.active = false;
                slot.mesh.visible = false;
                this.activeSlotCount = Math.max(0, this.activeSlotCount - 1);
                continue;
            }
            slot.mesh.material.uniforms.uAge.value = slot.age;
        }
    }
    clear() {
        this.activeSlotCount = 0;
        for (const slot of this.worldSlots) {
            slot.active = false;
            slot.age = 0;
            slot.mesh.visible = false;
            slot.mesh.material.uniforms.uAge.value = 9999;
        }
        for (const material of this.registeredSurfaceMaterials) {
            resetXRWaterRipples(material);
        }
        this.lastWakeBySource.clear();
    }
    createWorldPool() {
        const geometry = new THREE.PlaneGeometry(2, 2, 1, 1);
        this.worldRippleGeometry = geometry;
        geometry.userData = {
            ...(geometry.userData ?? {}),
            jamosXRImmutablePoolResource: true,
            jamosXRImmutablePoolResourceAuthority: 'PASS69.509-native-ripple-shared-plane-geometry',
        };
        for (let i = 0; i < this.maxWorldRipples; i++) {
            const material = createXRWorldRippleMaterial({
                opacity: this.opacity,
                primaryColor: this.primaryColor,
                secondaryColor: this.secondaryColor,
                depthTest: false,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            });
            material.toneMapped = false;
            // PASS69.509 immutable pool resource: every ripple slot uses the
            // same undeformed plane geometry. Per-slot variation lives only in
            // Object3D transforms and private shader uniforms/material state.
            const mesh = new THREE.Mesh(geometry, material);
            mesh.name = `XRUnifiedWorldRipple_${i}`;
            mesh.visible = false;
            mesh.frustumCulled = false;
            mesh.renderOrder = 10010;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            mesh.layers.set(0);
            mesh.userData.ignoreXRRaycast = true;
            mesh.userData.jamosXRInputActive = false;
            mesh.userData.jamosXRNativeCursorEffect = 'ripple';
            mesh.raycast = ignoreXRNativeRippleRaycast;
            this.group.add(mesh);
            this.worldSlots.push({
                mesh,
                active: false,
                age: 0,
                life: 1,
                radius: 0.1,
                aspect: 1,
                semantic: 'idle',
                domain: 'world',
            });
        }
    }
    resolveSurfaceMaterial(surface) {
        const material = 'material' in surface ? surface.material : surface;
        return material ?? null;
    }
    colorForDomain(domain) {
        if (domain === 'magnifier-rim')
            return this.accentColor;
        return this.primaryColor;
    }
    aspectFromEvent(event) {
        if (event.aspect)
            return event.aspect;
        if (event.width && event.height)
            return event.width / Math.max(0.001, event.height);
        return 1;
    }
}
