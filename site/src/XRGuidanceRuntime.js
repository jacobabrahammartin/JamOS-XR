// @ts-nocheck
import * as THREE from 'three';
import { XRSectionTutorialManager } from './XRSectionTutorialManager.js';
import { XRAutonomousJamOSAgent } from './XRAutonomousJamOSAgent.js';
import { XRVoiceOutputTransport } from './xr/voice/XRVoiceOutputTransport.js';
import { XRTTSOrbSpatial } from './XRTTSOrbSpatial.js';
import { applyXRReadableMaterialTuning, resolveXRDeviceComfortProfile, tupleToVector3 } from './XRDeviceComfortProfile.js';
import { attachXRInteractionTarget, detachXRInteractionTarget } from './XRInteractionTargets.js';
import { createSpatialButton } from './XRSpatialUIPrimitives.js';
const V0 = new THREE.Vector3();
const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const Q0 = new THREE.Quaternion();
function cleanRoute(route) {
    return String(route || 'home').replace(/^\/+/, '') || 'home';
}
function routeTitle(route) {
    if (route === 'home')
        return 'Home';
    if (route === 'about')
        return 'About';
    if (route === 'projects')
        return 'Projects';
    if (route === 'skills')
        return 'Skills';
    if (route === 'contact')
        return 'Contact';
    if (route === 'settings')
        return 'Settings';
    return route.charAt(0).toUpperCase() + route.slice(1);
}
function buildTutorialSteps(route, target, activeLabel, activeDescription) {
    const section = routeTitle(route);
    const focusTitle = activeLabel ? `Focus: ${activeLabel}` : `${section} focus`;
    return [
        {
            id: `${route}-orientation`,
            object: target ?? new THREE.Group(),
            title: `${section} orientation`,
            body: route === 'about'
                ? 'This immersive About view is owned by ArcSpineSpatial3D. The web Timeline3D is not driving this presentation.'
                : `This ${section} view is controlled by the immersive rail and section owner chain.`,
            section: route,
            actionLabel: 'Next',
            secondaryLabel: 'Skip',
        },
        {
            id: `${route}-focus`,
            object: target ?? new THREE.Group(),
            title: focusTitle,
            body: activeDescription || 'Controller rays, rail state, and panel guidance all reconstruct from shared semantic state without borrowing DOM presenters.',
            section: route,
            actionLabel: 'Done',
            secondaryLabel: 'Close',
        },
    ];
}
function buildAgentSteps(route, target, activeLabel, activeDescription) {
    const section = routeTitle(route);
    return [
        {
            id: `${route}-agent-context`,
            title: `${section} guide`,
            body: activeLabel
                ? `I am tracking ${activeLabel} from the immersive semantic context.`
                : `I am tracking the active ${section} immersive context.`,
            target,
        },
        {
            id: `${route}-agent-help`,
            title: 'Jam OS guidance',
            body: activeDescription || 'Guidance, tutorial, and TTS presentation are XR-native here. Web agent panels stay browser-owned only.',
            target,
        },
    ];
}
export class XRGuidanceRuntime extends THREE.Group {
    options;
    tutorialManager;
    agent;
    ttsTransport;
    ttsOrb;
    raycaster = new THREE.Raycaster();
    session = null;
    controllers = [null, null];
    selectListener = null;
    buttons = new Map();
    buttonHandles = [];
    visibleWanted = false;
    overlayKind = 'none';
    route = 'home';
    tutorialActive = false;
    agentActive = false;
    ttsMuted = false;
    voiceButton;
    voiceModeActive = false;
    accessibilityMode = false;
    voiceSnapshot = null;
    lastTutorialRoute = '';
    lastAgentRoute = '';
    lastSpeechKey = '';
    presentationMode = 'vr';
    comfortProfile = resolveXRDeviceComfortProfile('vr');
    pulseTimers = [];
    constructor(options) {
        super();
        this.options = options;
        this.name = 'XRGuidanceRuntime';
        this.tutorialManager = new XRSectionTutorialManager({
            mode: 'tutorial',
            onComplete: () => this.options.onStopTutorial?.(),
            onDismiss: () => this.options.onStopTutorial?.(),
        });
        this.agent = new XRAutonomousJamOSAgent();
        this.ttsTransport = options.ttsTransport ?? new XRVoiceOutputTransport({
            scope: typeof window !== 'undefined' ? window : globalThis,
            authorize: options.authorizeVoiceOutput,
        });
        this.ttsOrb = new XRTTSOrbSpatial(this.ttsTransport);
        this.tutorialManager.position.set(0, 0, 0);
        this.agent.position.set(0, 0, 0);
        this.ttsOrb.position.set(0.34, 1.42, -0.98);
        this.add(this.tutorialManager, this.agent, this.ttsOrb);
        this.options.scene.add(this);
        this.registerButton(this.tutorialManager.guide.primaryButton, () => this.tutorialManager.guide.activate('primary'));
        this.registerButton(this.tutorialManager.guide.secondaryButton, () => this.tutorialManager.guide.activate('secondary'));
        this.registerButton(this.tutorialManager.guide.closeButton, () => this.tutorialManager.guide.activate('close'));
        this.registerButton(this.agent.presenter.panel.primaryButton, () => this.toggleAgentFromPanel());
        this.registerButton(this.agent.presenter.panel.secondaryButton, () => this.toggleTTSMuted());
        this.voiceButton = createSpatialButton({
            width: 0.26,
            height: 0.078,
            label: 'MIC',
            plateOpacity: 0.22,
            labelScale: 0.78,
        });
        this.voiceButton.root.name = 'XRVoiceMicrophoneButton';
        this.voiceButton.root.position.set(0.34, 1.16, -0.98);
        this.add(this.voiceButton.root);
        this.registerButton(this.voiceButton, () => this.options.onVoiceToggle?.());
        this.applyComfortTuning();
        this.visible = false;
        this.tutorialManager.visible = false;
        this.agent.visible = false;
        this.ttsOrb.visible = false;
        this.voiceButton.root.visible = false;
    }
    registerButton(handle, action) {
        this.buttons.set(handle.hit, action);
        this.buttonHandles.push(handle);
        attachXRInteractionTarget(handle.hit, {
            id: "guidance-button-" + handle.hit.uuid,
            kind: "guidance-button",
            object: handle.hit,
            root: this,
            layer: "XR_PANEL_TARGETS",
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
            hoverTarget: { id: "guidance-button-" + handle.hit.uuid, type: "button" },
            activate: () => { action(); this.pulse(handle.hit); },
            onHoverChange: (hovered) => handle.setHover?.(hovered ? 1 : 0),
            onPressChange: (pressed) => handle.setPressed?.(pressed ? 1 : 0),
        });
    }
    getInteractiveRoots() {
        const active = this.visibleWanted && this.visible
            && (this.tutorialActive || this.agentActive || this.accessibilityMode || this.ttsOrb.visible || this.voiceModeActive);
        return active ? [this] : [];
    }
    attachXR(renderer) {
        this.controllers = [renderer.xr.getController(0), renderer.xr.getController(1)];
        const session = renderer.xr.getSession();
        if (session)
            this.bindSession(session);
    }
    detachXR() {
        if (this.session && this.selectListener)
            this.session.removeEventListener('select', this.selectListener);
        this.clearPulseTimers();
        this.selectListener = null;
        this.session = null;
        this.controllers = [null, null];
        this.setVisible(false);
        this.ttsTransport.stop();
    }
    acceptOwnershipForImmersive(mode, reason = 'pass65-immersive-entry') {
        const presentation = mode === 'xr-ar' || mode === 'ar' ? 'ar' : 'vr';
        this.setPresentationMode(presentation);
        this.setVisible(true);
        try {
            this.userData = { ...(this.userData ?? {}), presenterOwner: 'xr', presenterReason: reason };
        }
        catch { }
    }
    releaseOwnershipToBrowser(reason = 'pass65-immersive-exit') {
        this.setTutorialActive(false);
        this.setAgentActive(false);
        this.setVisible(false);
        try {
            this.userData = { ...(this.userData ?? {}), presenterOwner: 'browser', presenterReason: reason };
        }
        catch { }
    }
    setPresentationMode(mode) {
        if (this.presentationMode === mode)
            return;
        this.presentationMode = mode;
        this.comfortProfile = resolveXRDeviceComfortProfile(mode);
        this.applyComfortTuning();
    }
    applyComfortTuning() {
        applyXRReadableMaterialTuning(this, this.comfortProfile);
        this.ttsOrb.scale.setScalar(this.comfortProfile.guidance.ttsOrbScale);
    }
    setVisible(value) {
        this.visibleWanted = !!value;
        if (!this.visibleWanted) {
            this.overlayKind = 'none';
            this.tutorialActive = false;
            this.agentActive = false;
            this.lastTutorialRoute = '';
            this.lastAgentRoute = '';
            this.tutorialManager.finish();
            this.tutorialManager.visible = false;
            this.agent.stop();
            this.agent.visible = false;
            this.ttsTransport.stop();
            this.ttsOrb.visible = false;
            this.voiceModeActive = false;
            this.voiceButton.root.visible = false;
            this.visible = false;
            this.clearPulseTimers();
            for (const handle of this.buttonHandles) {
                handle.setHover?.(0);
                handle.setPressed?.(0);
            }
            return;
        }
        this.visible = true;
        this.syncVoiceControlPresentation();
    }
    setRoute(route) {
        const next = cleanRoute(route);
        if (next === this.route)
            return;
        this.route = next;
        this.lastTutorialRoute = '';
        this.lastAgentRoute = '';
    }
    setOverlayKind(kind) {
        this.overlayKind = kind ?? 'none';
    }
    setTutorialActive(active) {
        this.tutorialActive = !!active;
        if (!this.tutorialActive) {
            this.tutorialManager.finish();
            this.lastTutorialRoute = '';
        }
        this.syncVoiceControlPresentation();
    }
    setAgentActive(active) {
        this.agentActive = !!active;
        if (!this.agentActive) {
            this.agent.stop();
            this.lastAgentRoute = '';
        }
        this.syncVoiceControlPresentation();
    }
    setAccessibilityMode(active, reason = 'accessibility-mode-change') {
        this.accessibilityMode = !!active;
        this.userData.jamosXRAccessibilityMode = this.accessibilityMode;
        this.userData.jamosXRAccessibilityReason = String(reason);
        this.syncVoiceControlPresentation();
    }
    setVoiceSnapshot(snapshot) {
        this.voiceSnapshot = snapshot ?? null;
        this.syncVoiceControlPresentation();
    }
    advanceTutorial() {
        if (!this.tutorialActive)
            return false;
        this.tutorialManager.next();
        const step = this.tutorialManager.getCurrentStep?.();
        if (step) {
            this.lastSpeechKey = '';
            this.speakOnce('tutorial', this.route + ':tutorial:' + step.id, [step.title, step.body].filter(Boolean).join('. '));
        }
        return true;
    }
    advanceAgent() {
        if (!this.agentActive)
            return false;
        this.agent.next();
        if (!this.agent.active) {
            this.setAgentActive(false);
            this.options.onStopAgent?.();
            return true;
        }
        const step = this.agent.getCurrentStep?.();
        if (step) {
            this.lastSpeechKey = '';
            this.speakOnce('agent', this.route + ':agent:' + step.title, [step.title, step.body].filter(Boolean).join('. '));
        }
        return true;
    }
    repeatCurrentGuidance() {
        const step = this.tutorialActive
            ? this.tutorialManager.getCurrentStep?.()
            : this.agentActive
                ? this.agent.getCurrentStep?.()
                : null;
        if (!step)
            return false;
        this.lastSpeechKey = '';
        const owner = this.tutorialActive ? 'tutorial' : 'agent';
        this.speakOnce(owner, owner + ':' + this.route + ':repeat:' + (step.id ?? step.title), [step.title, step.body].filter(Boolean).join('. '));
        return true;
    }
    setTTSMuted(muted) {
        this.ttsMuted = !!muted;
        this.ttsOrb.setMuted(this.ttsMuted);
    }
    update(dt) {
        const hasActiveGuidance = this.tutorialActive
            || this.agentActive
            || this.accessibilityMode
            || this.voiceModeActive
            || this.ttsOrb.visible;
        if (!this.visibleWanted || !hasActiveGuidance) {
            this.voiceButton.root.visible = false;
            this.visible = false;
            return;
        }
        this.visible = true;
        this.syncVoiceControlPresentation();
        const target = this.getPrimaryTarget();
        const activeLabel = this.options.getActiveCardLabel?.() ?? '';
        const activeDescription = this.options.getActiveCardDescription?.() ?? '';
        this.syncTutorial(target, activeLabel, activeDescription);
        this.syncAgent(target, activeLabel, activeDescription);
        this.syncTTSOrb(target);
        this.syncHoverState();
        this.tutorialManager.update(dt, this.options.camera);
        this.agent.update(dt, this.options.camera);
        this.ttsOrb.update(dt, this.options.camera);
    }
    dispose() {
        for (const hit of this.buttons.keys())
            detachXRInteractionTarget(hit);
        this.detachXR();
        this.voiceButton?.dispose?.();
        this.options.scene.remove(this);
    }
    bindSession(session) {
        if (this.session === session)
            return;
        if (this.session && this.selectListener)
            this.session.removeEventListener('select', this.selectListener);
        this.session = session;
        this.selectListener = () => this.handleSelect();
        // Direct session.select fallback disabled; central XR input owns activation.
    }
    handleSelect() {
        if (!this.visibleWanted || !this.session)
            return;
        for (const controller of this.controllers) {
            if (!controller)
                continue;
            const hit = this.intersect(controller);
            if (!hit)
                continue;
            const action = this.buttons.get(hit);
            if (!action)
                continue;
            action();
            this.pulse(hit);
            return;
        }
    }
    intersect(controller) {
        this.setRayFromController(controller);
        const visibleHits = Array.from(this.buttons.keys()).filter((hit) => {
            let node = hit;
            while (node) {
                if (node.visible === false)
                    return false;
                node = node.parent;
            }
            return true;
        });
        const hits = this.raycaster.intersectObjects(visibleHits, false);
        return hits[0]?.object ?? null;
    }
    setRayFromController(controller) {
        const maybeFn = this.raycaster.setFromXRController;
        if (typeof maybeFn === 'function') {
            maybeFn.call(this.raycaster, controller);
            return;
        }
        controller.updateWorldMatrix(true, false);
        const origin = controller.getWorldPosition(V0);
        const direction = V1.set(0, 0, -1).applyQuaternion(controller.getWorldQuaternion(Q0)).normalize();
        this.raycaster.set(origin, direction);
    }
    pulse(hit) {
        const handle = this.buttonHandles.find((entry) => entry.hit === hit);
        if (!handle)
            return;
        handle.setPressed?.(1);
        const timer = setTimeout(() => {
            handle.setPressed?.(0);
            const index = this.pulseTimers.indexOf(timer);
            if (index >= 0)
                this.pulseTimers.splice(index, 1);
        }, 90);
        this.pulseTimers.push(timer);
    }
    syncHoverState() {
        // Pass 69.20: central XR input owns hover/select delivery. Guidance no
        // longer performs a duplicate controller raycast every frame.
        return;
    }
    syncTutorial(target, activeLabel, activeDescription) {
        this.tutorialManager.visible = this.tutorialActive;
        if (!this.tutorialActive)
            return;
        if (this.lastTutorialRoute !== this.route) {
            const steps = buildTutorialSteps(this.route, target, activeLabel, activeDescription);
            this.tutorialManager.registerSection(this.route, steps);
            this.tutorialManager.setMode('tutorial');
            this.tutorialManager.start(this.route);
            this.lastTutorialRoute = this.route;
            this.speakOnce('tutorial', `${this.route}:tutorial`, steps[0]?.body ?? 'XR tutorial active.');
        }
    }
    syncAgent(target, activeLabel, activeDescription) {
        this.agent.visible = this.agentActive;
        if (!this.agentActive)
            return;
        if (this.lastAgentRoute !== this.route) {
            this.agent.setMode('guided');
            const steps = buildAgentSteps(this.route, target, activeLabel, activeDescription);
            this.agent.setSteps(steps);
            this.agent.start();
            this.lastAgentRoute = this.route;
            this.speakOnce('agent', `${this.route}:agent`, steps[0]?.body ?? 'XR agent active.');
        }
    }
    syncVoiceControlPresentation() {
        const snapshot = this.voiceSnapshot ?? {};
        const microphone = snapshot.microphone ?? {};
        const microphoneState = String(microphone.state ?? '');
        const listening = microphone.activeSessionId != null
            || microphoneState === 'starting'
            || microphoneState === 'listening'
            || microphoneState === 'finalizing';
        const available = microphone.available === true;
        this.voiceModeActive = this.tutorialActive || this.agentActive || this.accessibilityMode;
        this.voiceButton?.setText?.(listening ? 'STOP' : available ? 'MIC' : 'MIC OFF');
        this.voiceButton?.setDisabled?.(!available && !listening);
        if (this.voiceButton?.root) {
            this.voiceButton.root.visible = !!this.visibleWanted
                && !!this.visible
                && this.voiceModeActive;
        }
    }
    syncTTSOrb(target) {
        const shouldShow = this.tutorialActive
            || this.agentActive
            || (this.accessibilityMode && this.voiceSnapshot?.output?.state === 'speaking');
        this.ttsOrb.visible = shouldShow;
        this.ttsOrb.position.copy(tupleToVector3(this.comfortProfile.guidance.ttsOrbOffset, V2));
        this.ttsOrb.scale.setScalar(this.comfortProfile.guidance.ttsOrbScale);
        this.ttsOrb.setAnchor(target ?? this.options.getRailAnchor?.() ?? null);
    }
    speakOnce(owner, key, text) {
        if (!text || this.ttsMuted || this.lastSpeechKey === key)
            return;
        this.lastSpeechKey = key;
        void this.ttsOrb.speak(owner, text).catch(() => { });
    }
    getPrimaryTarget() {
        if (this.route === 'about')
            return this.options.getAboutAnchor?.() ?? this.options.getRailAnchor?.() ?? null;
        return this.options.getRailAnchor?.() ?? null;
    }
    clearPulseTimers() {
        while (this.pulseTimers.length) {
            const timer = this.pulseTimers.pop();
            if (timer)
                clearTimeout(timer);
        }
    }
    toggleAgentFromPanel() {
        if (this.agentActive) {
            this.agentActive = false;
            this.agent.stop();
            this.options.onStopAgent?.();
            return;
        }
        this.agentActive = true;
        this.lastAgentRoute = '';
        this.options.onStartAgent?.();
    }
    toggleTTSMuted() {
        this.setTTSMuted(!this.ttsMuted);
        this.options.onTTSMutedChange?.(this.ttsMuted);
    }
}
