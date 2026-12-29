// PASS69.5 — pure XR voice intent resolution.
// This module owns no microphone, TTS, DOM, Three.js, route mutation, or session
// lifecycle. It converts finalized XR speech into deterministic semantic intents.

export const XR_VOICE_COMMAND = Object.freeze({
    UNRECOGNIZED: 'unrecognized',
    TUTORIAL_START: 'tutorial-start',
    TUTORIAL_NEXT: 'tutorial-next',
    TUTORIAL_SKIP: 'tutorial-skip',
    TUTORIAL_REPEAT: 'tutorial-repeat',
    TUTORIAL_STOP: 'tutorial-stop',
    AGENT_START: 'agent-start',
    AGENT_NEXT: 'agent-next',
    AGENT_REPEAT: 'agent-repeat',
    AGENT_STOP: 'agent-stop',
    ACCESSIBILITY_READ: 'accessibility-read',
    ACCESSIBILITY_REPEAT: 'accessibility-repeat',
    ACCESSIBILITY_NEXT: 'accessibility-next',
    ACCESSIBILITY_PREVIOUS: 'accessibility-previous',
    ACCESSIBILITY_STOP: 'accessibility-stop',
    ACCESSIBILITY_ON: 'accessibility-on',
    ACCESSIBILITY_OFF: 'accessibility-off',
    ACCESSIBILITY_VOICE_ON: 'accessibility-voice-on',
    ACCESSIBILITY_VOICE_OFF: 'accessibility-voice-off',
});

const ENVIRONMENT_MODE = Object.freeze({
    TUTORIAL: 'tutorial',
    AUTONOMOUS: 'automated',
    OFF: 'off',
});

function normalizeTranscript(value) {
    return String(value ?? '')
        .toLowerCase()
        .replace(/[.,!?;:]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function makeIntent(type, transcript, phrase) {
    return Object.freeze({
        type,
        transcript,
        phrase,
        recognized: type !== XR_VOICE_COMMAND.UNRECOGNIZED,
    });
}

function hasAny(value, phrases) {
    return phrases.some((phrase) => value === phrase || value.includes(phrase));
}

export function normalizeXRVoiceTranscript(value) {
    return normalizeTranscript(value);
}

export function resolveXRVoiceCommand(transcript, context = {}) {
    const normalized = normalizeTranscript(transcript);
    if (!normalized)
        return makeIntent(XR_VOICE_COMMAND.UNRECOGNIZED, normalized, '');

    if (hasAny(normalized, ['stop speaking', 'be quiet', 'quiet', 'cancel speech', 'mute speech']))
        return makeIntent(XR_VOICE_COMMAND.ACCESSIBILITY_STOP, normalized, 'stop speaking');

    if (hasAny(normalized, ['voice assistance on', 'enable voice assistance', 'voice guidance on', 'turn on voice assistance']))
        return makeIntent(XR_VOICE_COMMAND.ACCESSIBILITY_VOICE_ON, normalized, 'voice assistance on');

    if (hasAny(normalized, ['voice assistance off', 'disable voice assistance', 'voice guidance off', 'turn off voice assistance']))
        return makeIntent(XR_VOICE_COMMAND.ACCESSIBILITY_VOICE_OFF, normalized, 'voice assistance off');

    if (hasAny(normalized, ['turn accessibility on', 'enable accessibility', 'accessibility on', 'turn on accessibility']))
        return makeIntent(XR_VOICE_COMMAND.ACCESSIBILITY_ON, normalized, 'accessibility on');

    if (hasAny(normalized, ['turn accessibility off', 'disable accessibility', 'accessibility off', 'turn off accessibility']))
        return makeIntent(XR_VOICE_COMMAND.ACCESSIBILITY_OFF, normalized, 'accessibility off');

    if (hasAny(normalized, ['start tutorial', 'begin tutorial', 'tutorial mode']))
        return makeIntent(XR_VOICE_COMMAND.TUTORIAL_START, normalized, 'start tutorial');

    if (hasAny(normalized, ['start autonomous', 'begin autonomous', 'autonomous mode', 'start agent']))
        return makeIntent(XR_VOICE_COMMAND.AGENT_START, normalized, 'start autonomous');

    if (hasAny(normalized, ['stop tutorial', 'exit tutorial', 'close tutorial']))
        return makeIntent(XR_VOICE_COMMAND.TUTORIAL_STOP, normalized, 'stop tutorial');

    if (hasAny(normalized, ['stop autonomous', 'exit autonomous', 'stop agent', 'close autonomous']))
        return makeIntent(XR_VOICE_COMMAND.AGENT_STOP, normalized, 'stop autonomous');

    if (hasAny(normalized, ['repeat tutorial', 'repeat that', 'say that again', 'read that again']))
        return makeIntent(
            context.environmentMode === ENVIRONMENT_MODE.AUTONOMOUS
                ? XR_VOICE_COMMAND.AGENT_REPEAT
                : context.accessibilityActive && context.environmentMode === ENVIRONMENT_MODE.OFF
                    ? XR_VOICE_COMMAND.ACCESSIBILITY_REPEAT
                    : XR_VOICE_COMMAND.TUTORIAL_REPEAT,
            normalized,
            'repeat',
        );

    if (hasAny(normalized, ['skip tutorial', 'skip this step', 'skip this']))
        return makeIntent(XR_VOICE_COMMAND.TUTORIAL_SKIP, normalized, 'skip tutorial');

    if (hasAny(normalized, ['read this', 'read current card', 'read current item', 'what is this']))
        return makeIntent(XR_VOICE_COMMAND.ACCESSIBILITY_READ, normalized, 'read this');

    if (hasAny(normalized, ['previous card', 'previous item', 'go back one']))
        return makeIntent(XR_VOICE_COMMAND.ACCESSIBILITY_PREVIOUS, normalized, 'previous card');

    if (hasAny(normalized, ['next card', 'next item', 'go forward one']))
        return makeIntent(XR_VOICE_COMMAND.ACCESSIBILITY_NEXT, normalized, 'next card');

    if (hasAny(normalized, ['next', 'continue', 'go on', 'done', 'proceed'])) {
        const type = context.environmentMode === ENVIRONMENT_MODE.AUTONOMOUS
            ? XR_VOICE_COMMAND.AGENT_NEXT
            : context.accessibilityActive && context.environmentMode === ENVIRONMENT_MODE.OFF
                ? XR_VOICE_COMMAND.ACCESSIBILITY_NEXT
                : XR_VOICE_COMMAND.TUTORIAL_NEXT;
        return makeIntent(type, normalized, 'next');
    }

    if (hasAny(normalized, ['repeat', 'again']))
        return makeIntent(
            context.environmentMode === ENVIRONMENT_MODE.AUTONOMOUS
                ? XR_VOICE_COMMAND.AGENT_REPEAT
                : context.accessibilityActive
                    ? XR_VOICE_COMMAND.ACCESSIBILITY_REPEAT
                    : XR_VOICE_COMMAND.TUTORIAL_REPEAT,
            normalized,
            'repeat',
        );

    if (hasAny(normalized, ['stop', 'close', 'dismiss', 'end'])) {
        const type = context.environmentMode === ENVIRONMENT_MODE.AUTONOMOUS
            ? XR_VOICE_COMMAND.AGENT_STOP
            : context.accessibilityActive && context.environmentMode === ENVIRONMENT_MODE.OFF
                ? XR_VOICE_COMMAND.ACCESSIBILITY_STOP
                : XR_VOICE_COMMAND.TUTORIAL_STOP;
        return makeIntent(type, normalized, 'stop');
    }

    return makeIntent(XR_VOICE_COMMAND.UNRECOGNIZED, normalized, '');
}

export class XRVoiceCommandRouter {
    constructor(options = {}) {
        this.onCommand = options.onCommand ?? (() => undefined);
    }

    route(transcript, context = {}) {
        const intent = resolveXRVoiceCommand(transcript, context);
        if (intent.recognized) {
            try {
                this.onCommand(intent);
            }
            catch {
                // Command consumers are isolated from the recognition callback.
            }
        }
        return intent;
    }
}
