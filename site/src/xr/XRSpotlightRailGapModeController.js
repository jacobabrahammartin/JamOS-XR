const SCALE_EVENT_BY_MODE = Object.freeze({
    default: 'spotlight-scale-default',
    maximized: 'spotlight-scale-maximized',
});
const PROFILE_EVENT_TYPES = Object.freeze([
    'rail-profile-reaffirmed',
    'rail-profile-committed',
]);
const TRANSITIONS = Object.freeze({
    'default-gap': Object.freeze({
        'spotlight-scale-default': Object.freeze({ nextMode: 'default-gap', command: 'retain-default-profile-gap' }),
        'spotlight-scale-maximized': Object.freeze({ nextMode: 'maximum-gap', command: 'apply-maximum-gap' }),
        'rail-profile-committed': Object.freeze({ nextMode: 'default-gap', command: 'apply-default-profile-gap' }),
        'rail-profile-reaffirmed': Object.freeze({ nextMode: 'default-gap', command: 'retain-default-profile-gap' }),
    }),
    'maximum-gap': Object.freeze({
        'spotlight-scale-default': Object.freeze({ nextMode: 'default-gap', command: 'apply-default-profile-gap' }),
        'spotlight-scale-maximized': Object.freeze({ nextMode: 'maximum-gap', command: 'retain-maximum-gap' }),
        'rail-profile-committed': Object.freeze({ nextMode: 'maximum-gap', command: 'store-default-profile-gap' }),
        'rail-profile-reaffirmed': Object.freeze({ nextMode: 'maximum-gap', command: 'retain-maximum-gap' }),
    }),
});
const PROFILE_REDUCERS = Object.freeze({
    'spotlight-scale-default': (profileGap) => profileGap,
    'spotlight-scale-maximized': (profileGap) => profileGap,
    'rail-profile-committed': (_profileGap, event) => event.value,
    'rail-profile-reaffirmed': (_profileGap, event) => event.value,
});
const EFFECTIVE_GAP_RESOLVERS = Object.freeze({
    'apply-default-profile-gap': ({ profileGap }) => profileGap,
    'apply-maximum-gap': ({ maximumGap }) => maximumGap,
    'retain-default-profile-gap': ({ profileGap }) => profileGap,
    'retain-maximum-gap': ({ maximumGap }) => maximumGap,
    'store-default-profile-gap': ({ maximumGap }) => maximumGap,
});
const clampGap = (value, minimumGap, maximumGap) => Math.min(maximumGap, Math.max(minimumGap, value));
export class XRSpotlightRailGapModeController {
    mode = 'default-gap';
    profileGap;
    effectiveGap;
    minimumGap;
    maximumGap;
    command = 'retain-default-profile-gap';
    eventType = 'rail-profile-reaffirmed';
    sourceRevision = 0;
    revision = 0;
    reason = 'constructed';
    constructor(options) {
        this.minimumGap = Math.min(options.minimumGap, options.maximumGap);
        this.maximumGap = Math.max(options.minimumGap, options.maximumGap);
        this.profileGap = clampGap(options.defaultGap, this.minimumGap, this.maximumGap);
        this.effectiveGap = this.profileGap;
    }
    acceptScaleSnapshot(snapshot) {
        return this.dispatch({
            type: SCALE_EVENT_BY_MODE[snapshot.mode],
            sourceRevision: snapshot.revision,
            reason: `spotlight-scale:${snapshot.reason}`,
        });
    }
    commitProfileGap(value, sourceRevision, reason = 'rail-profile-committed') {
        const normalized = clampGap(value, this.minimumGap, this.maximumGap);
        const eventType = PROFILE_EVENT_TYPES[Math.min(1, Math.ceil(Math.abs(normalized - this.profileGap)))];
        return this.dispatch({
            type: eventType,
            value: normalized,
            sourceRevision,
            reason,
        });
    }
    dispatch(event) {
        const transition = TRANSITIONS[this.mode][event.type];
        const profileGap = clampGap(PROFILE_REDUCERS[event.type](this.profileGap, event), this.minimumGap, this.maximumGap);
        const effectiveGap = EFFECTIVE_GAP_RESOLVERS[transition.command]({
            profileGap,
            effectiveGap: this.effectiveGap,
            maximumGap: this.maximumGap,
        });
        this.mode = transition.nextMode;
        this.profileGap = profileGap;
        this.effectiveGap = effectiveGap;
        this.command = transition.command;
        this.eventType = event.type;
        this.sourceRevision = event.sourceRevision;
        this.reason = event.reason;
        this.revision += 1;
        return this.getSnapshot();
    }
    getMode() {
        return this.mode;
    }
    getProfileGap() {
        return this.profileGap;
    }
    getEffectiveGap() {
        return this.effectiveGap;
    }
    getSnapshot() {
        return Object.freeze({
            mode: this.mode,
            profileGap: this.profileGap,
            effectiveGap: this.effectiveGap,
            maximumGap: this.maximumGap,
            minimumGap: this.minimumGap,
            command: this.command,
            eventType: this.eventType,
            sourceRevision: this.sourceRevision,
            revision: this.revision,
            reason: this.reason,
        });
    }
}
