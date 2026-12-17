import * as THREE from 'three';
export const XR_CONTROLLER_WIRE_PROFILES = Object.freeze({
    hidden: Object.freeze({ reveal: 0, intensity: 0, opacity: 0 }),
    dimmed: Object.freeze({ reveal: 1, intensity: 0.52, opacity: 0.42 }),
    idle: Object.freeze({ reveal: 1, intensity: 1.15, opacity: 0.72 }),
    focused: Object.freeze({ reveal: 1, intensity: 1.8, opacity: 0.9 }),
    active: Object.freeze({ reveal: 1, intensity: 2.65, opacity: 1 }),
    charged: Object.freeze({ reveal: 1, intensity: 3.65, opacity: 1 }),
});

export const XR_CONTROLLER_LOCATOR_VISUAL_STATE = Object.freeze({
    OFF: 'off',
    SEARCH_PULSE: 'search-pulse',
    PROXIMITY_PULSE: 'proximity-pulse',
    FOUND_GLOW: 'found-glow',
});

const LOCATOR_PULSE_PROFILE = Object.freeze({
    [XR_CONTROLLER_LOCATOR_VISUAL_STATE.SEARCH_PULSE]: Object.freeze({
        periodMs: 1450,
        minIntensity: 0.62,
        maxIntensity: 1.72,
        minOpacity: 0.46,
        maxOpacity: 0.90,
    }),
    [XR_CONTROLLER_LOCATOR_VISUAL_STATE.PROXIMITY_PULSE]: Object.freeze({
        periodMs: 1750,
        minIntensity: 0.48,
        maxIntensity: 1.10,
        minOpacity: 0.34,
        maxOpacity: 0.66,
    }),
});

const SECTION_PROFILE = Object.freeze({
    home: 'idle',
    about: 'idle',
    projects: 'focused',
    skills: 'focused',
    contact: 'idle',
    settings: 'dimmed',
    'projects-subsection-unity': 'active',
    'projects-subsection-ux': 'active',
    'projects-subsection-curriculum': 'active',
    'projects-subsection-3d-modeling': 'active',
});
const INPUT_SELECT_BIT = 1;
const INPUT_SQUEEZE_BIT = 2;
const INPUT_PROFILE_BY_MASK = Object.freeze([
    null,
    'active',
    'charged',
    'charged',
]);
const CONTROLLER_WIRE_COLOR = 0x35eaff;
const CONTROLLER_WIRE_BOOT_DURATION_MS = 720;
const CONTROLLER_WIRE_ENTRY_HANDOFF_DURATION_MS = 220;
const CONTROLLER_WIRE_SECTION_DURATION_MS = 340;
const CONTROLLER_WIRE_PRESS_DURATION_MS = 110;
const CONTROLLER_WIRE_RELEASE_DURATION_MS = 260;
const CONTROLLER_WIRE_FOUND_DIM_DURATION_MS = 180;
const CONTROLLER_WIRE_FOUND_GLOW_RISE_DURATION_MS = 460;
export const XR_CONTROLLER_LOCATOR_WIREFRAME_MATERIALIZE_DURATION_MS = 620;
const CONTROLLER_WIRE_PICKUP_HANDOFF_DURATION_MS = 260;
const CONTROLLER_WIRE_FOUND_DIM_HANDOFF_PROGRESS = 0.50;
function currentTimeMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function smoothstep01(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
}
function createControllerWireMaterial() {
    const material = new THREE.ShaderMaterial({
        name: 'JamOSXRControllerWireMaterial',
        uniforms: {
            uWireColor: { value: new THREE.Color(CONTROLLER_WIRE_COLOR) },
            uReveal: { value: 0 },
            uIntensity: { value: 0 },
            uOpacity: { value: 0 },
        },
        vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
        fragmentShader: /* glsl */ `
      uniform vec3 uWireColor;
      uniform float uReveal;
      uniform float uIntensity;
      uniform float uOpacity;

      void main() {
        float reveal = smoothstep(0.0, 1.0, clamp(uReveal, 0.0, 1.0));
        float alpha = clamp(uOpacity * reveal, 0.0, 1.0);
        vec3 emission = uWireColor * max(uIntensity, 0.0);
        gl_FragColor = vec4(emission, alpha);
      }
    `,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    material.toneMapped = false;
    material.userData = {
        ...(material.userData ?? {}),
        jamosXRControllerWireMaterial: true,
        jamosXRSpatialAtmosphereExempt: true,
        jamosXRInputPresentation: true,
    };
    return material;
}
class ControllerWireChannel {
    controllerIndex;
    material = createControllerWireMaterial();
    installedMeshes = new WeakSet();
    overlays = new Set();
    ownedGeometries = new Set();
    phase = 'detached';
    ambientProfile = 'idle';
    inputMask = 0;
    transition = null;
    locatorState = XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF;
    locatorStateEnteredAtMs = 0;
    constructor(controllerIndex) {
        this.controllerIndex = controllerIndex;
    }
    installModel(modelRoot, nowMs = currentTimeMs()) {
        const meshes = [];
        modelRoot.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh || !mesh.geometry || this.installedMeshes.has(mesh))
                return;
            if (mesh.userData?.jamosXRControllerWireOverlay === true)
                return;
            if (mesh.userData?.jamosXRControllerEntryOverlay === true)
                return;
            if (mesh.isInstancedMesh === true)
                return;
            if (mesh.isSkinnedMesh === true)
                return;
            if (!mesh.geometry.getAttribute('position'))
                return;
            meshes.push(mesh);
        });
        for (const mesh of meshes) {
            const wireGeometry = new THREE.WireframeGeometry(mesh.geometry);
            const wireOverlay = new THREE.LineSegments(wireGeometry, this.material);
            wireOverlay.name = `${mesh.name || 'ControllerPart'}__JamOSWire`;
            // PASS69.500 depth truth: the controller wire may glow, but it must not
            // be forced over the holographic hand. Keep it below the hand's
            // transparent presentation order so near-side fingers naturally layer
            // over the controller while the opaque controller body still occludes
            // far-side fingers through ordinary depth testing.
            wireOverlay.renderOrder = Math.min(100, Math.max(0, Number(mesh.renderOrder) || 0) + 1);
            wireOverlay.frustumCulled = mesh.frustumCulled;
            wireOverlay.userData = {
                ...(wireOverlay.userData ?? {}),
                jamosXRControllerWireOverlay: true,
                jamosXRSpatialAtmosphereExempt: true,
                jamosXRInputPresentation: true,
                ignoreXRRaycast: true,
                sourceControllerMeshUuid: mesh.uuid,
            };
            wireOverlay.raycast = () => undefined;
            mesh.add(wireOverlay);
            this.installedMeshes.add(mesh);
            this.overlays.add(wireOverlay);
            this.ownedGeometries.add(wireGeometry);
        }
        if (meshes.length > 0 && this.phase === 'entry-awaiting-model') {
            this.snapProfile('hidden');
            this.phase = 'entry-prepared';
        }
        else if (meshes.length > 0 && this.phase === 'awaiting-model') {
            this.startBoot(nowMs);
        }
        return meshes.length;
    }
    connect(nowMs = currentTimeMs()) {
        this.inputMask = 0;
        const locatorActive = this.locatorState !== XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF;
        if (!locatorActive)
            this.snapProfile('hidden');
        const entryPrepared = this.phase === 'entry-awaiting-model' || this.phase === 'entry-prepared';
        this.phase = locatorActive
            ? 'locator-active'
            : this.overlays.size > 0
                ? (entryPrepared ? 'entry-prepared' : 'booting')
                : (entryPrepared ? 'entry-awaiting-model' : 'awaiting-model');
        if (this.phase === 'booting')
            this.startBoot(nowMs);
    }
    disconnect() {
        this.inputMask = 0;
        this.phase = this.locatorState === XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF
            ? 'detached'
            : 'locator-detached';
        if (this.locatorState === XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF)
            this.snapProfile('hidden');
    }
    prepareEntry(_nowMs = currentTimeMs()) {
        this.snapProfile('hidden');
        if (this.phase === 'disposed')
            return;
        this.phase = this.overlays.size > 0 ? 'entry-prepared' : 'entry-awaiting-model';
    }
    beginEntryHandoff(durationMs = CONTROLLER_WIRE_ENTRY_HANDOFF_DURATION_MS, nowMs = currentTimeMs()) {
        if (this.phase === 'disposed' || this.phase === 'detached')
            return false;
        if (this.overlays.size <= 0) {
            this.phase = 'awaiting-model';
            return false;
        }
        this.phase = 'booting';
        this.transitionTo(this.resolveEffectiveProfile(), durationMs, nowMs, 'ready');
        return true;
    }
    cancelEntry() {
        if (this.phase === 'disposed' || this.phase === 'detached')
            return;
        this.snapProfile('hidden');
        this.phase = 'awaiting-model';
    }
    setAmbientProfile(profileName, durationMs = CONTROLLER_WIRE_SECTION_DURATION_MS, nowMs = currentTimeMs()) {
        this.ambientProfile = profileName;
        if (this.phase === 'ready' || this.phase === 'booting') {
            this.transitionTo(this.resolveEffectiveProfile(), durationMs, nowMs, 'ready');
        }
    }
    beginSelect(nowMs = currentTimeMs()) {
        this.beginInput(INPUT_SELECT_BIT, nowMs);
    }
    endSelect(nowMs = currentTimeMs()) {
        this.endInput(INPUT_SELECT_BIT, nowMs);
    }
    beginSqueeze(nowMs = currentTimeMs()) {
        this.beginInput(INPUT_SQUEEZE_BIT, nowMs);
    }
    endSqueeze(nowMs = currentTimeMs()) {
        this.endInput(INPUT_SQUEEZE_BIT, nowMs);
    }
    setLocatorState(nextState, nowMs = currentTimeMs(), detail = null) {
        const normalized = Object.values(XR_CONTROLLER_LOCATOR_VISUAL_STATE).includes(nextState)
            ? nextState
            : XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF;
        const previousState = this.locatorState;
        const locatorPhase = String(detail?.locatorPhase ?? '');
        const previousLocatorPhase = String(detail?.previousLocatorPhase ?? '');
        const transitionEvent = String(detail?.event ?? '');
        const pickupCommit = normalized === XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF
            && transitionEvent === 'held-observed'
            && (previousLocatorPhase === 'found' || previousLocatorPhase === 'reacquiring');

        // Locator search is presentation-only. When physical pickup actually
        // commits, keep the already-materialized wireframe alive while the solid
        // authored body performs its independent alpha materialization. The body
        // presenter explicitly completes this handoff; locator search never does.
        if (pickupCommit) {
            // Physical pickup is allowed to start only after locator semantics have
            // already reached FOUND/REACQUIRING. If the visual voxel assembly was
            // still finishing, commit the wireframe to its found profile first so
            // the subsequent authored-body alpha rise never races an incomplete
            // locator wireframe.
            this.snapProfile('charged');
            this.locatorState = XR_CONTROLLER_LOCATOR_VISUAL_STATE.FOUND_GLOW;
            this.phase = 'locator-pickup-handoff';
            return true;
        }

        const phaseSensitiveOff = normalized === XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF
            && (locatorPhase === 'locatable' || locatorPhase === 'unavailable');
        if (previousState === normalized
            && this.phase !== 'locator-pickup-handoff'
            && !phaseSensitiveOff)
            return false;

        this.locatorState = normalized;
        this.locatorStateEnteredAtMs = Number(nowMs) || 0;

        if (normalized === XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF) {
            const releasedHidden = locatorPhase === 'locatable' || locatorPhase === 'unavailable';
            if (releasedHidden) {
                this.phase = this.phase === 'detached' || this.phase === 'locator-detached'
                    ? 'locator-detached'
                    : 'locator-hidden';
                this.transitionTo('hidden', CONTROLLER_WIRE_RELEASE_DURATION_MS, nowMs, this.phase);
            }
            else if (this.phase === 'detached' || this.phase === 'locator-detached') {
                this.phase = 'detached';
                this.snapProfile('hidden');
            }
            else {
                this.phase = 'ready';
                this.transitionTo(this.resolveEffectiveProfile(), CONTROLLER_WIRE_RELEASE_DURATION_MS, nowMs, 'ready');
            }
            return true;
        }

        const firstLocatorReveal = previousState === XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF
            && (locatorPhase === 'search-revealed' || locatorPhase === 'proximity-revealed');
        if (firstLocatorReveal) {
            this.snapProfile('hidden');
            this.phase = 'locator-materializing';
            this.transitionTo(
                'idle',
                XR_CONTROLLER_LOCATOR_WIREFRAME_MATERIALIZE_DURATION_MS,
                nowMs,
                'locator-materialized',
            );
            return true;
        }

        // A search wave may resolve the controller while the locator wireframe is
        // still assembling. Preserve that assembly transaction; the found blink /
        // charge confirmation begins immediately after materialization completes.
        if (normalized === XR_CONTROLLER_LOCATOR_VISUAL_STATE.FOUND_GLOW
            && this.phase === 'locator-materializing'
            && this.transition !== null) {
            return true;
        }

        this.transition = null;
        this.phase = this.phase === 'detached' || this.phase === 'locator-detached'
            ? 'locator-detached'
            : 'locator-active';
        if (normalized === XR_CONTROLLER_LOCATOR_VISUAL_STATE.FOUND_GLOW) {
            // Found confirmation deliberately uses the existing wireframe as a
            // functional locator cue: tranquil pulse begins to dim, then once
            // half of that dimming transaction is committed the same emission
            // rises smoothly toward charged. No second mesh/effect is created.
            this.transitionTo(
                'dimmed',
                CONTROLLER_WIRE_FOUND_DIM_DURATION_MS,
                nowMs,
                'locator-found-dimmed',
            );
        }
        else
            this.applyLocatorPulse(nowMs);
        return true;
    }
    completeLocatorPickupHandoff(nowMs = currentTimeMs()) {
        if (this.phase !== 'locator-pickup-handoff')
            return false;
        this.locatorState = XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF;
        this.locatorStateEnteredAtMs = Number(nowMs) || 0;
        this.phase = 'ready';
        this.transitionTo(
            this.resolveEffectiveProfile(),
            CONTROLLER_WIRE_PICKUP_HANDOFF_DURATION_MS,
            nowMs,
            'ready',
        );
        return true;
    }
    isLocatorVisible() {
        return this.locatorState !== XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF;
    }
    applyLocatorPulse(nowMs) {
        const profile = LOCATOR_PULSE_PROFILE[this.locatorState];
        if (!profile)
            return false;
        const elapsed = Math.max(0, Number(nowMs) - this.locatorStateEnteredAtMs);
        const wave = 0.5 - 0.5 * Math.cos((elapsed / profile.periodMs) * Math.PI * 2);
        const uniforms = this.material.uniforms;
        uniforms.uReveal.value = 1;
        uniforms.uIntensity.value = THREE.MathUtils.lerp(profile.minIntensity, profile.maxIntensity, wave);
        uniforms.uOpacity.value = THREE.MathUtils.lerp(profile.minOpacity, profile.maxOpacity, wave);
        return true;
    }
    update(nowMs) {
        if (this.phase === 'disposed')
            return false;
        const transition = this.transition;
        if (transition !== null) {
            const progress = THREE.MathUtils.clamp((nowMs - transition.startedAtMs) / transition.durationMs, 0, 1);
            const eased = smoothstep01(progress);
            const uniforms = this.material.uniforms;
            uniforms.uReveal.value = THREE.MathUtils.lerp(transition.fromReveal, transition.toReveal, eased);
            uniforms.uIntensity.value = THREE.MathUtils.lerp(transition.fromIntensity, transition.toIntensity, eased);
            uniforms.uOpacity.value = THREE.MathUtils.lerp(transition.fromOpacity, transition.toOpacity, eased);
            if (this.locatorState === XR_CONTROLLER_LOCATOR_VISUAL_STATE.FOUND_GLOW
                && transition.completionPhase === 'locator-found-dimmed'
                && progress >= CONTROLLER_WIRE_FOUND_DIM_HANDOFF_PROGRESS) {
                this.transitionTo(
                    'charged',
                    CONTROLLER_WIRE_FOUND_GLOW_RISE_DURATION_MS,
                    nowMs,
                    'locator-active',
                );
                return true;
            }
            if (progress >= 1) {
                this.transition = null;
                this.phase = transition.completionPhase ?? this.phase;
                if (transition.completionPhase === 'locator-materialized'
                    && this.locatorState === XR_CONTROLLER_LOCATOR_VISUAL_STATE.FOUND_GLOW) {
                    this.phase = 'locator-active';
                    this.transitionTo(
                        'dimmed',
                        CONTROLLER_WIRE_FOUND_DIM_DURATION_MS,
                        nowMs,
                        'locator-found-dimmed',
                    );
                }
            }
            return true;
        }
        return this.applyLocatorPulse(nowMs);
    }
    hasActiveFrameWork() {
        return this.transition !== null
            || this.locatorState === XR_CONTROLLER_LOCATOR_VISUAL_STATE.SEARCH_PULSE
            || this.locatorState === XR_CONTROLLER_LOCATOR_VISUAL_STATE.PROXIMITY_PULSE;
    }
    setColor(color) {
        this.material.uniforms.uWireColor.value.set(color);
    }
    getDiagnostics() {
        return Object.freeze({
            controllerIndex: this.controllerIndex,
            phase: this.phase,
            ambientProfile: this.ambientProfile,
            effectiveProfile: this.resolveEffectiveProfile(),
            locatorState: this.locatorState,
            overlayCount: this.overlays.size,
            activeTransition: this.transition !== null,
            entryPrepared: this.phase === 'entry-prepared' || this.phase === 'entry-awaiting-model',
            reveal: Number(this.material.uniforms.uReveal.value),
            intensity: Number(this.material.uniforms.uIntensity.value),
            opacity: Number(this.material.uniforms.uOpacity.value),
        });
    }
    dispose() {
        this.transition = null;
        this.locatorState = XR_CONTROLLER_LOCATOR_VISUAL_STATE.OFF;
        this.phase = 'disposed';
        for (const overlay of this.overlays)
            overlay.parent?.remove(overlay);
        for (const geometry of this.ownedGeometries)
            geometry.dispose();
        this.overlays.clear();
        this.ownedGeometries.clear();
        this.material.dispose();
    }
    startBoot(nowMs) {
        this.phase = 'booting';
        this.snapProfile('hidden');
        this.transitionTo(this.resolveEffectiveProfile(), CONTROLLER_WIRE_BOOT_DURATION_MS, nowMs, 'ready');
    }
    beginInput(inputBit, nowMs) {
        this.inputMask |= inputBit;
        if (this.phase === 'ready' || this.phase === 'booting') {
            this.transitionTo(this.resolveEffectiveProfile(), CONTROLLER_WIRE_PRESS_DURATION_MS, nowMs, 'ready');
        }
    }
    endInput(inputBit, nowMs) {
        this.inputMask &= ~inputBit;
        if (this.phase === 'ready' || this.phase === 'booting') {
            this.transitionTo(this.resolveEffectiveProfile(), CONTROLLER_WIRE_RELEASE_DURATION_MS, nowMs, 'ready');
        }
    }
    resolveEffectiveProfile() {
        return INPUT_PROFILE_BY_MASK[this.inputMask] ?? this.ambientProfile;
    }
    snapProfile(profileName) {
        const profile = XR_CONTROLLER_WIRE_PROFILES[profileName];
        const uniforms = this.material.uniforms;
        this.transition = null;
        uniforms.uReveal.value = profile.reveal;
        uniforms.uIntensity.value = profile.intensity;
        uniforms.uOpacity.value = profile.opacity;
    }
    transitionTo(profileName, durationMs, nowMs, completionPhase) {
        const profile = XR_CONTROLLER_WIRE_PROFILES[profileName];
        const uniforms = this.material.uniforms;
        this.transition = {
            startedAtMs: nowMs,
            durationMs: Math.max(1, durationMs),
            fromReveal: Number(uniforms.uReveal.value),
            fromIntensity: Number(uniforms.uIntensity.value),
            fromOpacity: Number(uniforms.uOpacity.value),
            toReveal: profile.reveal,
            toIntensity: profile.intensity,
            toOpacity: profile.opacity,
            completionPhase,
        };
    }
}
export class XRControllerWireframeVFXAuthority {
    channels = [
        new ControllerWireChannel(0),
        new ControllerWireChannel(1),
    ];
    ambientProfile = 'idle';
    eventTarget;
    onSectionLifecycle = (event) => {
        const detail = event.detail;
        if (detail?.phase !== 'active')
            return;
        this.setAmbientProfile(SECTION_PROFILE[detail.descriptor.sectionKey] ?? 'idle', CONTROLLER_WIRE_SECTION_DURATION_MS, detail.timestampMs);
    };
    constructor(eventTarget = typeof window !== 'undefined' ? window : null) {
        this.eventTarget = eventTarget;
        this.eventTarget?.addEventListener('jamos:xr-section-lifecycle', this.onSectionLifecycle);
    }
    installModel(controllerIndex, modelRoot) {
        return this.channels[controllerIndex]?.installModel(modelRoot) ?? 0;
    }
    controllerConnected(controllerIndex, nowMs = currentTimeMs()) {
        const channel = this.channels[controllerIndex];
        channel?.setAmbientProfile(this.ambientProfile, 1, nowMs);
        channel?.connect(nowMs);
    }
    controllerDisconnected(controllerIndex) {
        this.channels[controllerIndex]?.disconnect();
    }
    prepareEntry(controllerIndex, nowMs = currentTimeMs()) {
        this.channels[controllerIndex]?.prepareEntry(nowMs);
    }
    beginEntryHandoff(controllerIndex, durationMs = CONTROLLER_WIRE_ENTRY_HANDOFF_DURATION_MS, nowMs = currentTimeMs()) {
        return this.channels[controllerIndex]?.beginEntryHandoff(durationMs, nowMs) ?? false;
    }
    cancelEntry(controllerIndex) {
        this.channels[controllerIndex]?.cancelEntry();
    }
    selectStarted(controllerIndex, nowMs = currentTimeMs()) {
        this.channels[controllerIndex]?.beginSelect(nowMs);
    }
    selectEnded(controllerIndex, nowMs = currentTimeMs()) {
        this.channels[controllerIndex]?.endSelect(nowMs);
    }
    squeezeStarted(controllerIndex, nowMs = currentTimeMs()) {
        this.channels[controllerIndex]?.beginSqueeze(nowMs);
    }
    squeezeEnded(controllerIndex, nowMs = currentTimeMs()) {
        this.channels[controllerIndex]?.endSqueeze(nowMs);
    }
    setLocatorState(controllerIndex, state, nowMs = currentTimeMs(), detail = null) {
        return this.channels[controllerIndex]?.setLocatorState(state, nowMs, detail) ?? false;
    }
    completeLocatorPickupHandoff(controllerIndex, nowMs = currentTimeMs()) {
        return this.channels[controllerIndex]?.completeLocatorPickupHandoff(nowMs) ?? false;
    }
    isLocatorVisible(controllerIndex) {
        return this.channels[controllerIndex]?.isLocatorVisible() === true;
    }
    setAmbientProfile(profileName, durationMs = CONTROLLER_WIRE_SECTION_DURATION_MS, nowMs = currentTimeMs()) {
        this.ambientProfile = profileName;
        for (const channel of this.channels)
            channel.setAmbientProfile(profileName, durationMs, nowMs);
    }
    setColor(color) {
        for (const channel of this.channels)
            channel.setColor(color);
    }
    update(nowMs) {
        let changed = false;
        for (const channel of this.channels)
            changed = channel.update(nowMs) || changed;
        return changed;
    }
    hasActiveFrameWork() {
        return this.channels[0].hasActiveFrameWork() || this.channels[1].hasActiveFrameWork();
    }
    getDiagnostics() {
        return Object.freeze(this.channels.map((channel) => channel.getDiagnostics()));
    }
    dispose() {
        this.eventTarget?.removeEventListener('jamos:xr-section-lifecycle', this.onSectionLifecycle);
        for (const channel of this.channels)
            channel.dispose();
    }
}
