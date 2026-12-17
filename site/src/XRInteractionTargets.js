import { defaultXRInteractionTargetRegistry, XR_INTERACTION_TARGET_KEY, XR_INTERACTION_LAYER, } from "./xr/input/XRInteractionTargetRegistry.js";
export { XR_INTERACTION_TARGET_KEY, XR_INTERACTION_LAYER, defaultXRInteractionTargetRegistry };
export function attachXRInteractionTarget(object, target) {
    return defaultXRInteractionTargetRegistry.register(object, target);
}
export function detachXRInteractionTarget(object) {
    defaultXRInteractionTargetRegistry.unregister(object);
}
export function getXRInteractionTarget(object) {
    return defaultXRInteractionTargetRegistry.getTargetForObject(object);
}
export function notifyXRInteractionTargetStateChanged(object, reason = 'target-state-changed') {
    defaultXRInteractionTargetRegistry.noteTargetStateChanged?.(object ?? null, reason);
}
export function replaceXRInteractionTargetGroup(groupId, entries) {
    return defaultXRInteractionTargetRegistry.replaceGroup(groupId, entries);
}
export function batchXRInteractionTargetMutation(reason, mutation) {
    return defaultXRInteractionTargetRegistry.runBatchMutation(reason, mutation);
}
export function detachXRInteractionTargetGroup(groupId) {
    defaultXRInteractionTargetRegistry.unregisterGroup(groupId);
}
export function setXRPrimitiveProxyDebugVisible(visible, groupId) {
    defaultXRInteractionTargetRegistry.setPrimitiveProxyDebugVisible(visible, groupId);
}
