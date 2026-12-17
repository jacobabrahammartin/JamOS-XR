/**
 * XR-only synchronous semantic event channel.
 *
 * Producers publish committed XR meaning only. This channel owns no audio,
 * DOM, raycasting, media transport, retained replay, polling, or frame work.
 */
export class JamOSXRSemanticSoundEventChannel {
    listeners = new Set();
    deliveryErrorCount = 0;
    lastDeliveryError = null;
    subscribe(listener) {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }
    emit(event) {
        for (const listener of Array.from(this.listeners)) {
            try {
                listener(event);
            }
            catch (error) {
                this.recordDeliveryError(error);
            }
        }
    }
    getReport() {
        return {
            authority: 'JamOSXRSemanticSoundEventChannel',
            scope: 'immersive-xr-only',
            delivery: 'synchronous-no-retained-replay',
            listenerCount: this.listeners.size,
            deliveryErrorCount: this.deliveryErrorCount,
            lastDeliveryError: this.lastDeliveryError,
        };
    }
    recordDeliveryError(error) {
        this.deliveryErrorCount += 1;
        this.lastDeliveryError = error instanceof Error ? error.message : String(error);
    }
}
export const sharedJamOSXRSemanticSoundEvents = new JamOSXRSemanticSoundEventChannel();
let jamOSXRSemanticSoundRevision = 0;
export function publishJamOSXRSemanticSoundEvent(type, source, transactionId = '') {
    const revision = ++jamOSXRSemanticSoundRevision;
    const event = {
        type,
        source: String(source || 'xr-semantic-authority'),
        transactionId: String(transactionId || `${type}:${revision}`),
        revision,
    };
    sharedJamOSXRSemanticSoundEvents.emit(event);
    return event;
}
