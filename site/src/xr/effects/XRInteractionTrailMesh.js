import * as THREE from 'three';
// PASS69.262: the prior shader colored THREE.LineSegments. WebGL/XR runtimes
// commonly clamp line primitives to a one-pixel width, which made the trail
// mathematically alive but effectively invisible in-headset. This shader keeps
// the existing semantic trail authority and preallocated buffers, but expands
// each segment into a camera-facing ribbon in view space. No new loop, sample
// source, raycast, per-hover asset, or interaction-time geometry is introduced.
const TRAIL_VERTEX_SHADER = `
attribute vec3 aEnd;
attribute float aSide;
attribute float aAlong;
attribute float aAlpha;
attribute float aStrength;
attribute float aOpacity;
attribute float aAccent;
uniform float uHalfWidth;
varying float vAlpha;
varying float vStrength;
varying float vOpacity;
varying float vAccent;
varying float vSide;
varying float vAlong;

void main() {
  vec4 startView = modelViewMatrix * vec4(position, 1.0);
  vec4 endView = modelViewMatrix * vec4(aEnd, 1.0);
  vec4 viewPosition = mix(startView, endView, aAlong);

  vec3 tangent = endView.xyz - startView.xyz;
  float tangentLength = length(tangent);
  vec3 tangentDirection = tangentLength > 0.000001
    ? tangent / tangentLength
    : vec3(1.0, 0.0, 0.0);
  vec3 toCamera = normalize(-viewPosition.xyz);
  vec3 ribbonSide = cross(tangentDirection, toCamera);
  float sideLength = length(ribbonSide);
  ribbonSide = sideLength > 0.000001
    ? ribbonSide / sideLength
    : vec3(1.0, 0.0, 0.0);

  viewPosition.xyz += ribbonSide * aSide * uHalfWidth;
  vAlpha = aAlpha;
  vStrength = aStrength;
  vOpacity = aOpacity;
  vAccent = aAccent;
  vSide = aSide;
  vAlong = aAlong;
  gl_Position = projectionMatrix * viewPosition;
}
`;
const TRAIL_FRAGMENT_SHADER = `
precision highp float;

uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform vec3 uAccentColor;
uniform float uOpacity;
uniform float uBodyRatio;
uniform float uCoreRatio;
varying float vAlpha;
varying float vStrength;
varying float vOpacity;
varying float vAccent;
varying float vSide;
varying float vAlong;

void main() {
  float side = abs(vSide);
  float halo = 1.0 - smoothstep(0.28, 1.0, side);
  float body = 1.0 - smoothstep(max(0.02, uBodyRatio * 0.72), uBodyRatio, side);
  float core = 1.0 - smoothstep(max(0.01, uCoreRatio * 0.58), uCoreRatio, side);
  float longitudinal = mix(0.78, 1.12, smoothstep(0.0, 1.0, vAlong));
  float strength = clamp(vStrength, 0.0, 1.35);

  float haloEnergy = halo * (0.22 + strength * 0.24);
  float bodyEnergy = body * (0.38 + strength * 0.52);
  float coreEnergy = core * (0.48 + strength * 0.68);
  float alpha = clamp(vAlpha * vOpacity * uOpacity * longitudinal
    * (haloEnergy + bodyEnergy + coreEnergy), 0.0, 1.0);
  if (alpha <= 0.001) discard;

  vec3 bodyColor = mix(uPrimaryColor, uSecondaryColor, clamp(core * (0.52 + strength * 0.28), 0.0, 1.0));
  float accentMask = clamp(vAccent, 0.0, 1.0) * smoothstep(0.42, 1.0, vAlong) * body;
  vec3 color = mix(bodyColor, uAccentColor, accentMask);
  color *= 1.0 + core * (0.28 + strength * 0.34) + halo * 0.08;
  gl_FragColor = vec4(color, alpha);
}
`;
const SEGMENT_VERTEX_PATTERN = Object.freeze([
    Object.freeze({ along: 0, side: -1 }),
    Object.freeze({ along: 0, side: 1 }),
    Object.freeze({ along: 1, side: -1 }),
    Object.freeze({ along: 1, side: -1 }),
    Object.freeze({ along: 0, side: 1 }),
    Object.freeze({ along: 1, side: 1 }),
]);
function getXRInteractionTrailVisualProfile(semantic) {
    switch (semantic) {
        case 'hover': return { opacity: 0.72, accent: 0.12 };
        case 'press': return { opacity: 0.92, accent: 0.03 };
        case 'grab': return { opacity: 1.0, accent: 0.02 };
        case 'release': return { opacity: 0.84, accent: 0.08 };
        case 'pinch': return { opacity: 0.9, accent: 0.04 };
        case 'idle': return { opacity: 0.46, accent: 0.0 };
        case 'drag': return { opacity: 0.52, accent: 0.0 };
        default: return { opacity: 0.62, accent: 0.0 };
    }
}
export class XRInteractionTrailMesh {
    group = new THREE.Group();
    maxPoints;
    connectDistance;
    moveThreshold;
    defaultPointLifeSeconds;
    starts;
    ends;
    sides;
    alongs;
    alphas;
    strengths;
    opacities;
    accents;
    bodyWidthMeters;
    haloWidthMeters;
    lastSemantic = 'idle';
    lastStrength = 0;
    lastOpacity = 0;
    geometry;
    material;
    points = [];
    lastBySource = new Map();
    installed = false;
    disposed = false;
    geometryDirty = false;
    constructor(options = {}) {
        this.maxPoints = Math.max(2, Math.floor(options.maxPoints ?? 56));
        this.connectDistance = Math.max(0.001, options.connectDistance ?? 0.42);
        this.moveThreshold = Math.max(0.0001, options.moveThreshold ?? 0.006);
        this.defaultPointLifeSeconds = Math.max(0.05, options.pointLifeSeconds ?? 0.78);
        const maxSegments = Math.max(1, this.maxPoints - 1);
        const maxVertices = maxSegments * SEGMENT_VERTEX_PATTERN.length;
        this.starts = new Float32Array(maxVertices * 3);
        this.ends = new Float32Array(maxVertices * 3);
        this.sides = new Float32Array(maxVertices);
        this.alongs = new Float32Array(maxVertices);
        this.alphas = new Float32Array(maxVertices);
        this.strengths = new Float32Array(maxVertices);
        this.opacities = new Float32Array(maxVertices);
        this.accents = new Float32Array(maxVertices);
        this.geometry = new THREE.BufferGeometry();
        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.starts, 3));
        this.geometry.setAttribute('aEnd', new THREE.BufferAttribute(this.ends, 3));
        this.geometry.setAttribute('aSide', new THREE.BufferAttribute(this.sides, 1));
        this.geometry.setAttribute('aAlong', new THREE.BufferAttribute(this.alongs, 1));
        this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
        this.geometry.setAttribute('aStrength', new THREE.BufferAttribute(this.strengths, 1));
        this.geometry.setAttribute('aOpacity', new THREE.BufferAttribute(this.opacities, 1));
        this.geometry.setAttribute('aAccent', new THREE.BufferAttribute(this.accents, 1));
        this.geometry.setDrawRange(0, 0);
        const lineWidthMeters = Math.max(0.0015, Number(options.lineWidth ?? 0.014));
        const haloWidthMeters = Math.max(lineWidthMeters, Number(options.haloWidth ?? 0.034));
        this.bodyWidthMeters = lineWidthMeters;
        this.haloWidthMeters = haloWidthMeters;
        this.material = new THREE.ShaderMaterial({
            uniforms: {
                uPrimaryColor: { value: new THREE.Color(options.primaryColor ?? 0x00f0ff) },
                uSecondaryColor: { value: new THREE.Color(options.secondaryColor ?? 0xbff8ff) },
                uAccentColor: { value: new THREE.Color(options.accentColor ?? 0xff9f2f) },
                uOpacity: { value: 1.0 },
                uHalfWidth: { value: haloWidthMeters * 0.5 },
                uBodyRatio: { value: lineWidthMeters / haloWidthMeters },
                uCoreRatio: { value: Math.min(0.34, (lineWidthMeters * 0.28) / haloWidthMeters) },
            },
            vertexShader: TRAIL_VERTEX_SHADER,
            fragmentShader: TRAIL_FRAGMENT_SHADER,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false,
        });
        this.material.name = 'XRInteractionTrailMaterial';
        this.material.userData = {
            ...(this.material.userData ?? {}),
            jamosXRSpatialAtmosphereExempt: true,
            jamosXRInputPresentation: true,
        };
        const ribbon = new THREE.Mesh(this.geometry, this.material);
        ribbon.name = 'XRInteractionTrailCameraFacingRibbon';
        ribbon.userData.jamosXRSpatialAtmosphereExempt = true;
        ribbon.userData.jamosXRInputPresentation = true;
        ribbon.frustumCulled = false;
        ribbon.renderOrder = 10020;
        ribbon.userData.ignoreXRRaycast = true;
        ribbon.userData.jamosXRInputActive = false;
        ribbon.raycast = () => undefined;
        this.group.name = 'XRInteractionTrailMesh';
        this.group.visible = options.visible ?? true;
        this.group.userData.ignoreXRRaycast = true;
        this.group.userData.jamosXRSpatialAtmosphereExempt = true;
        this.group.userData.jamosXRInputPresentation = true;
        this.group.userData.jamosXRInputActive = false;
        this.group.add(ribbon);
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
        this.geometry.dispose();
        this.material.dispose();
        this.disposed = true;
    }
    setVisible(visible) {
        this.group.visible = visible;
    }
    setEnergyPalette(primaryColor, secondaryColor, accentColor) {
        this.material.uniforms.uPrimaryColor.value.set(primaryColor);
        this.material.uniforms.uSecondaryColor.value.set(secondaryColor);
        if (accentColor !== undefined) {
            this.material.uniforms.uAccentColor.value.set(accentColor);
        }
    }
    pushSemanticSample(sample) {
        this.pushPoint(sample);
    }
    pushPoint(sample) {
        if (this.disposed || !Number.isFinite(sample.position.x) || !Number.isFinite(sample.position.y) || !Number.isFinite(sample.position.z)) {
            return;
        }
        const sourceId = sample.sourceId ?? 'default';
        const semantic = sample.semantic ?? 'drag';
        const profile = getXRInteractionTrailVisualProfile(semantic);
        const requestedStrength = THREE.MathUtils.clamp(Number(sample.strength ?? 0.38), 0.05, 1.35);
        const previous = this.lastBySource.get(sourceId) ?? null;
        if (previous && previous.distanceTo(sample.position) < this.moveThreshold) {
            if (sample.force === true)
                this.refreshLatestPointForSource(sourceId, sample, requestedStrength, profile);
            return;
        }
        const point = {
            position: sample.position.clone(),
            previousPosition: previous ? previous.clone() : null,
            age: 0,
            life: this.defaultPointLifeSeconds,
            strength: requestedStrength,
            opacity: profile.opacity,
            accent: profile.accent,
            semantic,
            domain: sample.domain ?? 'cursor-wake',
            sourceId,
            sourceKind: sample.sourceKind ?? 'unknown',
            handedness: sample.handedness ?? 'none',
        };
        this.lastSemantic = semantic;
        this.lastStrength = requestedStrength;
        this.lastOpacity = profile.opacity;
        this.points.push(point);
        this.lastBySource.set(sourceId, sample.position.clone());
        while (this.points.length > this.maxPoints) {
            this.points.shift();
        }
        this.geometryDirty = true;
    }
    hasActivePoints() {
        return this.points.length > 0;
    }
    getDiagnostics() {
        return {
            installed: this.installed,
            visible: this.group.visible,
            activePoints: this.points.length,
            drawVertices: this.geometry.drawRange.count,
            sourceCount: this.lastBySource.size,
            bodyWidthMeters: this.bodyWidthMeters,
            haloWidthMeters: this.haloWidthMeters,
            lastSemantic: this.lastSemantic,
            lastStrength: this.lastStrength,
            lastOpacity: this.lastOpacity,
            additiveBlending: this.material.blending === THREE.AdditiveBlending,
            depthTest: this.material.depthTest,
            depthWrite: this.material.depthWrite,
            disposed: this.disposed,
        };
    }
    update(deltaSeconds) {
        if (this.disposed)
            return;
        if (this.points.length === 0 && !this.geometryDirty)
            return;
        const delta = Math.max(0, deltaSeconds);
        for (let i = this.points.length - 1; i >= 0; i--) {
            const point = this.points[i];
            point.age += delta;
            if (point.age >= point.life) {
                this.points.splice(i, 1);
                this.geometryDirty = true;
            }
        }
        this.rebuildGeometry();
        this.geometryDirty = this.points.length > 0;
    }
    clear() {
        this.points.length = 0;
        this.lastBySource.clear();
        this.geometry.setDrawRange(0, 0);
        this.markAttributesDirty();
        this.geometryDirty = false;
    }
    refreshLatestPointForSource(sourceId, sample, requestedStrength, profile) {
        for (let index = this.points.length - 1; index >= 0; index--) {
            const point = this.points[index];
            if (point.sourceId !== sourceId)
                continue;
            point.age = 0;
            point.life = this.defaultPointLifeSeconds;
            point.strength = requestedStrength;
            point.opacity = profile.opacity;
            point.accent = profile.accent;
            point.semantic = sample.semantic ?? 'drag';
            point.domain = sample.domain ?? 'cursor-wake';
            point.sourceKind = sample.sourceKind ?? point.sourceKind;
            point.handedness = sample.handedness ?? point.handedness;
            this.lastSemantic = point.semantic;
            this.lastStrength = point.strength;
            this.lastOpacity = point.opacity;
            this.geometryDirty = true;
            return;
        }
    }
    rebuildGeometry() {
        let vertex = 0;
        const maxVertices = this.starts.length / 3;
        for (const point of this.points) {
            if (!point.previousPosition)
                continue;
            if (point.previousPosition.distanceTo(point.position) > this.connectDistance)
                continue;
            if (vertex + SEGMENT_VERTEX_PATTERN.length > maxVertices)
                break;
            const alpha = Math.pow(1 - THREE.MathUtils.clamp(point.age / point.life, 0, 1), 1.35);
            const accent = point.domain === 'magnifier-rim' ? Math.max(0.22, point.accent) : point.accent;
            const previousAlpha = alpha * 0.66;
            const previousStrength = point.strength * 0.78;
            const previousOpacity = point.opacity * 0.84;
            for (const pattern of SEGMENT_VERTEX_PATTERN) {
                const vertexAlpha = THREE.MathUtils.lerp(previousAlpha, alpha, pattern.along);
                const vertexStrength = THREE.MathUtils.lerp(previousStrength, point.strength, pattern.along);
                const vertexOpacity = THREE.MathUtils.lerp(previousOpacity, point.opacity, pattern.along);
                this.writeRibbonVertex(vertex++, point.previousPosition, point.position, pattern.side, pattern.along, vertexAlpha, vertexStrength, vertexOpacity, accent);
            }
        }
        this.geometry.setDrawRange(0, vertex);
        this.markAttributesDirty();
    }
    writeRibbonVertex(index, start, end, side, along, alpha, strength, opacity, accent) {
        const offset = index * 3;
        this.starts[offset] = start.x;
        this.starts[offset + 1] = start.y;
        this.starts[offset + 2] = start.z;
        this.ends[offset] = end.x;
        this.ends[offset + 1] = end.y;
        this.ends[offset + 2] = end.z;
        this.sides[index] = side;
        this.alongs[index] = along;
        this.alphas[index] = THREE.MathUtils.clamp(alpha, 0, 1);
        this.strengths[index] = THREE.MathUtils.clamp(strength, 0, 1.35);
        this.opacities[index] = THREE.MathUtils.clamp(opacity, 0, 1);
        this.accents[index] = THREE.MathUtils.clamp(accent, 0, 1);
    }
    markAttributesDirty() {
        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.aEnd.needsUpdate = true;
        this.geometry.attributes.aSide.needsUpdate = true;
        this.geometry.attributes.aAlong.needsUpdate = true;
        this.geometry.attributes.aAlpha.needsUpdate = true;
        this.geometry.attributes.aStrength.needsUpdate = true;
        this.geometry.attributes.aOpacity.needsUpdate = true;
        this.geometry.attributes.aAccent.needsUpdate = true;
    }
}
