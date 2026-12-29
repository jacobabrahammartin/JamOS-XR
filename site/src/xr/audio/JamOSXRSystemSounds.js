import { sharedJamOSXRSemanticSoundEvents, } from './JamOSXRSemanticSoundEvents.js';
const NOOP = () => undefined;
const NOOP_REACTION = (_event) => undefined;
const systemSoundUrl = (filename) => new URL(`../../../system_sounds/${filename}`, import.meta.url).href;
const XR_SOUND_ASSET_URLS = new Map([
    ['click', systemSoundUrl('click.mp3')],
    ['swipe-left', systemSoundUrl('swipe_left.mp3')],
    ['swipe-right', systemSoundUrl('swipe_right.mp3')],
    ['section-selected', systemSoundUrl('section_selected.mp3')],
    ['folder-open', systemSoundUrl('DigitaldropEchoe.mp3')],
    ['folder-close', systemSoundUrl('firstdrop.mp3')],
    ['card-maximize', systemSoundUrl('card_maximize.mp3')],
    ['card-minimize', systemSoundUrl('card_minimize.mp3')],
    ['window-open', systemSoundUrl('window_open.mp3')],
    ['window-close', systemSoundUrl('window_close.mp3')],
    ['immersion-vr', systemSoundUrl('vr immersion initiated.mp3')],
    ['immersion-ar', systemSoundUrl('ar immersion initiated.mp3')],
]);
const XR_SOUND_CUE_GAINS = new Map([
    ['click', 0.18],
    ['swipe-left', 0.24],
    ['swipe-right', 0.24],
    ['section-selected', 0.28],
    ['folder-open', 0.32],
    ['folder-close', 0.32],
    ['card-maximize', 0.34],
    ['card-minimize', 0.34],
    ['window-open', 0.36],
    ['window-close', 0.36],
    ['immersion-vr', 0.4],
    ['immersion-ar', 0.4],
]);
const XR_REACTION_TO_CUE = new Map([
    ['control-committed', 'click'],
    ['dock-icon-focus-committed', 'click'],
    ['project-video-play-committed', 'click'],
    ['project-video-pause-committed', 'click'],
    ['playlist-track-selected-committed', 'click'],
    ['mp3-control-committed', 'click'],
    ['rail-step-left-committed', 'swipe-left'],
    ['rail-step-right-committed', 'swipe-right'],
    ['grid-step-committed', 'section-selected'],
    ['row-step-committed', 'section-selected'],
    ['folder-open-committed', 'folder-open'],
    ['folder-close-committed', 'folder-close'],
    ['dock-elevated-committed', 'folder-close'],
    ['dock-retracted-committed', 'folder-close'],
    ['card-maximized-committed', 'card-maximize'],
    ['card-minimized-committed', 'card-minimize'],
    ['panel-opened-committed', 'window-open'],
    ['panel-closed-committed', 'window-close'],
]);
/**
 * XR-native semantic audio reactor.
 *
 * This runtime owns only its private Web Audio graph, decoded XR cue buffers,
 * one-shot sources, and XR semantic subscriptions. It has no DOM audio,
 * raycasting, render-loop, JAM OS Web sound, MP3 transport, video transport,
 * panel loading, or XR session-entry authority.
 */
export class JamOSXRSystemSounds {
    context = null;
    masterGain = null;
    cueGains = new Map();
    cuePlayers = new Map();
    activeSources = new Set();
    loadedCues = new Set();
    loadErrors = new Map();
    receiveReaction = NOOP_REACTION;
    prepareOnce;
    resumeContext = NOOP;
    phaseActions;
    unsubscribeSemanticChannel = NOOP;
    initializationError = 'none';
    constructor() {
        XR_SOUND_ASSET_URLS.forEach((_url, cue) => this.cuePlayers.set(cue, NOOP));
        this.phaseActions = new Map([
            ['immersed', () => { this.receiveReaction = this.routeReaction; }],
            ['entry', this.disableReactions],
            ['exit', this.disableReactions],
            ['unknown', this.disableReactions],
        ]);
        this.prepareOnce = () => {
            this.prepareOnce = NOOP;
            this.initializeAudioGraph();
        };
    }
    install() {
        this.unsubscribeSemanticChannel = sharedJamOSXRSemanticSoundEvents.subscribe(this.handleSemanticReaction);
        window.addEventListener('jamos:boot-sequence-complete', this.handleBootComplete);
        window.addEventListener('jamos:xr-session-phase-change', this.handleSessionPhase);
        window.addEventListener('jamos:xr-vr-session-started', this.handleVRSessionStarted);
        window.addEventListener('jamos:xr-ar-session-started', this.handleARSessionStarted);
        window.addEventListener('pointerdown', this.armContext);
        window.addEventListener('keydown', this.armContext);
        window.addEventListener('touchstart', this.armContext);
    }
    dispose() {
        this.unsubscribeSemanticChannel();
        this.unsubscribeSemanticChannel = NOOP;
        window.removeEventListener('jamos:boot-sequence-complete', this.handleBootComplete);
        window.removeEventListener('jamos:xr-session-phase-change', this.handleSessionPhase);
        window.removeEventListener('jamos:xr-vr-session-started', this.handleVRSessionStarted);
        window.removeEventListener('jamos:xr-ar-session-started', this.handleARSessionStarted);
        this.removeArmingListeners();
        this.disableReactions();
        this.cuePlayers.clear();
        this.cueGains.forEach((gain) => gain.disconnect());
        this.cueGains.clear();
        this.masterGain?.disconnect();
        this.masterGain = null;
        void this.context?.close().catch(NOOP);
        this.context = null;
    }
    getReport() {
        return {
            authority: 'JamOSXRSystemSounds',
            scope: 'immersive-xr-only',
            playback: 'AudioContext-AudioBuffer-one-shot',
            eventSource: 'JamOSXRSemanticSoundEventChannel + passive XR session-start announcements',
            contextState: this.context?.state ?? 'unavailable',
            initializationError: this.initializationError,
            loadedCueCount: this.loadedCues.size,
            failedCueCount: this.loadErrors.size,
            failedCues: Object.fromEntries(this.loadErrors.entries()),
            activeVoiceCount: this.activeSources.size,
            renderLoopWork: 'none',
            xrEntryAwaited: 'never',
            htmlAudioElementUsage: 'none',
            webSoundRuntimeDependency: 'none',
            mediaTransportMutation: 'none',
            staleCueQueue: 'none',
            sessionInitiationEvents: ['jamos:xr-vr-session-started', 'jamos:xr-ar-session-started'],
        };
    }
    handleBootComplete = () => {
        this.prepareOnce();
    };
    handleSessionPhase = (event) => {
        const phase = String(event.detail?.phase ?? 'unknown');
        (this.phaseActions.get(phase) ?? this.disableReactions)();
    };
    handleSemanticReaction = (event) => {
        this.receiveReaction(event);
    };
    handleVRSessionStarted = () => {
        this.cuePlayers.get('immersion-vr')?.();
    };
    handleARSessionStarted = () => {
        this.cuePlayers.get('immersion-ar')?.();
    };
    routeReaction = (event) => {
        const cue = XR_REACTION_TO_CUE.get(event.type);
        this.cuePlayers.get(cue)?.();
    };
    disableReactions = () => {
        this.receiveReaction = NOOP_REACTION;
        Array.from(this.activeSources).forEach(this.stopSource);
        this.activeSources.clear();
    };
    armContext = () => {
        this.resumeContext();
    };
    removeArmingListeners = () => {
        window.removeEventListener('pointerdown', this.armContext);
        window.removeEventListener('keydown', this.armContext);
        window.removeEventListener('touchstart', this.armContext);
    };
    initializeAudioGraph() {
        try {
            const ContextConstructor = (window.AudioContext
                ?? window.webkitAudioContext);
            const context = new ContextConstructor();
            const masterGain = context.createGain();
            masterGain.gain.value = 1;
            masterGain.connect(context.destination);
            this.context = context;
            this.masterGain = masterGain;
            this.initializationError = 'none';
            XR_SOUND_ASSET_URLS.forEach((_url, cue) => {
                const gain = context.createGain();
                gain.gain.value = XR_SOUND_CUE_GAINS.get(cue) ?? 0.25;
                gain.connect(masterGain);
                this.cueGains.set(cue, gain);
            });
            this.resumeContext = () => {
                this.resumeContext = NOOP;
                this.removeArmingListeners();
                void context.resume().catch(NOOP);
            };
            void Promise.all(Array.from(XR_SOUND_ASSET_URLS.entries()).map(([cue, url]) => this.loadCue(context, cue, url)));
        }
        catch (error) {
            this.initializationError = String(error);
        }
    }
    loadCue(context, cue, url) {
        return fetch(url)
            .then((response) => response.arrayBuffer())
            .then((bytes) => context.decodeAudioData(bytes))
            .then((buffer) => {
            this.loadErrors.delete(cue);
            this.loadedCues.add(cue);
            const gain = this.cueGains.get(cue);
            this.cuePlayers.set(cue, () => this.playBuffer(context, gain, buffer));
        })
            .catch((error) => {
            this.loadedCues.delete(cue);
            this.loadErrors.set(cue, String(error));
            this.cuePlayers.set(cue, NOOP);
        });
    }
    playBuffer(context, gain, buffer) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(gain);
        source.addEventListener('ended', () => {
            this.activeSources.delete(source);
            try {
                source.disconnect();
            }
            catch { }
        });
        this.activeSources.add(source);
        source.start();
    }
    stopSource = (source) => {
        try {
            source.stop();
        }
        catch { }
        try {
            source.disconnect();
        }
        catch { }
    };
}
