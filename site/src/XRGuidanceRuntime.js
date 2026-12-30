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
                ? 'Explore my experience along the timeline. Point at an entry to learn more, and scroll to browse the years.'
                : `Welcome to ${section}. Point at a card and select it to explore. Use the navigation controls or thumbstick to browse.`,
            section: route,
            actionLabel: 'Next',
            secondaryLabel: 'Skip',
        },
        {
            id: `${route}-focus`,
            object: target ?? new THREE.Group(),
            title: focusTitle,
            body: activeDescription || 'Select the focused card to explore it. Use Back to return, and the layout control to switch between rail and grid.',
            section: route,
            actionLabel: 'Next',
            secondaryLabel: 'Close',
        },
        {
            id: `${route}-navigation`,
            object: target ?? new THREE.Group(),
            title: 'Browse and return',
            body: route === 'about'
                ? 'Scroll through the timeline to discover more entries. Use Back to return to the previous view.'
                : 'Use the navigation controls or thumbstick to move between cards. Select the layout control to try grid or rail. Use Back to return from an opened card.',
            section: route,
            actionLabel: 'Next',
            secondaryLabel: 'Close',
        },
        {
            id: `${route}-assistance`,
            object: target ?? new THREE.Group(),
            title: 'Help when you need it',
            body: 'Open Operating Instructions for control guidance. Accessibility is available separately, with optional voice assistance to read the focused item. Use the microphone to say repeat that, next, or stop tutorial.',
            section: route,
            actionLabel: 'Done',
            secondaryLabel: 'Close',
        },
    ];
}
function buildAgentSteps(route, target, activeLabel, activeDescription, cards = []) {
    const section = routeTitle(route);
    return [
        {
            id: `${route}-agent-context`,
            title: `${section} guide`,
            body: activeLabel
                ? `Welcome to ${section}. Let me show you around, starting with ${activeLabel}.`
                : `Welcome to ${section}. Let me show you around.`,
            target,
        },
        ...((cards.length ? cards : [{ title: activeLabel || section, description: activeDescription }]).map((card, index) => ({
            id: `${route}-card-${index}`,
            title: String(card.title ?? card.label ?? card.name ?? section),
            body: String(card.description ?? card.desc ?? card.body ?? card.subtitle ?? card.sub ?? 'Select this card to explore more.'),
            target,
            cardIndex: cards.length ? index : null,
        }))),
        {
            id: `${route}-agent-help`,
            title: 'Jam OS guidance',
            body: 'That completes this section. Explore any card, or choose another section to continue the tour.',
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
    speechRevision = 0;
    agentDwell = null;
    constructor(options) {
        super();
        this.options = options;
        this.name = 'XRGuidanceRuntime';
        this.tutorialManager = new XRSectionTutorialManager({
            mode: 'tutorial',
            onComplete: () => this.options.onStopTutorial?.(),
            onDismiss: () => this.options.onStopTutorial?.(),
            onStep: (step) => this.speakGuidanceStep('tutorial', step),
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
            this.tutorialManager.finish(false);
            this.tutorialManager.visible = false;
            this.agent.stop();
            this.agent.visible = false;
            this.ttsTransport.stop();
            this.speechRevision += 1;
            this.agentDwell = null;
            this.lastSpeechKey = '';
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
        this.speechRevision += 1;
        this.agentDwell = null;
        this.lastSpeechKey = '';
        this.ttsTransport.stop('xr-guidance-route-change');
        this.lastTutorialRoute = '';
        this.lastAgentRoute = '';
    }
    setOverlayKind(kind) {
        this.overlayKind = kind ?? 'none';
    }
    setTutorialActive(active) {
        if (this.tutorialActive === !!active)
            return;
        this.tutorialActive = !!active;
        if (!this.tutorialActive) {
            this.tutorialManager.finish(false);
            this.lastTutorialRoute = '';
            this.cancelGuidanceSpeech('tutorial');
        }
        this.syncVoiceControlPresentation();
    }
    setAgentActive(active) {
        if (this.agentActive === !!active)
            return;
        this.agentActive = !!active;
        if (!this.agentActive) {
            this.agent.stop();
            this.lastAgentRoute = '';
            this.cancelGuidanceSpeech('agent');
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
            this.presentAgentStep(step);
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
        const owner = this.tutorialActive ? 'tutorial' : 'agent';
        this.speakGuidanceStep(owner, step);
        return true;
    }
    setTTSMuted(muted) {
        if (this.ttsMuted === !!muted)
            return;
        this.ttsMuted = !!muted;
        this.ttsOrb.setMuted(this.ttsMuted);
        if (this.agentDwell && this.ttsMuted) {
            this.agentDwell.ready = true;
            this.agentDwell.remaining = 4;
        }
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
        const dwell = this.agentDwell;
        const microphone = this.voiceSnapshot?.microphone?.state;
        const interrupted = this.voiceSnapshot?.visibilityState && this.voiceSnapshot.visibilityState !== 'visible';
        if (dwell?.ready && !interrupted && !['starting', 'listening', 'finalizing'].includes(microphone)) {
            dwell.remaining -= Math.max(0, dt);
            if (dwell.remaining <= 0) {
                this.agentDwell = null;
                this.advanceAgent();
            }
        }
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
        }
    }
    syncAgent(target, activeLabel, activeDescription) {
        this.agent.visible = this.agentActive;
        if (!this.agentActive)
            return;
        if (this.lastAgentRoute !== this.route) {
            this.agent.setMode('guided');
            const steps = buildAgentSteps(this.route, target, activeLabel, activeDescription, this.options.getGuidanceCards?.() ?? []);
            this.agent.setSteps(steps);
            this.agent.start();
            this.lastAgentRoute = this.route;
            this.presentAgentStep(steps[0]);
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
    cancelGuidanceSpeech(owner) {
        this.speechRevision += 1;
        this.agentDwell = null;
        this.lastSpeechKey = '';
        if (this.ttsTransport.owner === owner)
            this.ttsTransport.stop('xr-guidance-owner-ended');
    }
    presentAgentStep(step) {
        if (Number.isInteger(step.cardIndex))
            this.options.onFocusCard?.(step.cardIndex);
        this.speakGuidanceStep('agent', step);
    }
    speakGuidanceStep(owner, step) {
        const revision = ++this.speechRevision;
        const text = [step.title, step.body].filter(Boolean).join('. ');
        const snapshot = this.ttsTransport.getSnapshot();
        const silent = this.ttsMuted || !snapshot.hasSpeechSynthesis || !snapshot.hasUtteranceConstructor;
        this.agentDwell = owner === 'agent'
            ? { ready: silent, remaining: silent ? Math.min(12, Math.max(3, text.length / 16)) : 1.2 }
            : null;
        if (silent)
            return;
        void this.ttsOrb.speak(owner, text).then((completed) => {
            if (revision !== this.speechRevision || owner !== 'agent' || !this.agentActive)
                return;
            if (completed && this.agentDwell)
                this.agentDwell.ready = true;
            // Cancellation is not narration completion: no hidden tour advance.
        }).catch(() => { });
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
