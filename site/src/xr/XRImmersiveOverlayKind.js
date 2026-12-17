export function isXRStoredPanelOverlayKind(kind) {
    return kind === 'none'
        || kind === 'operating-instructions'
        || kind === 'agent-tts-deactivate';
}
