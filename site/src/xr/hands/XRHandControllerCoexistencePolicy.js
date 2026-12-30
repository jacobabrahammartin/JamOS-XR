// #region XR hand/controller coexistence policy
// Presentation and interaction are deliberately separate. Quest may expose a
// tracked hand and a tracked controller for the same side at the same time.
// The hand can remain visible and anatomically follow the controller while the
// controller remains the only semantic interaction owner until release.

export const XR_HAND_CONTROLLER_PRESENTATION_MODE = Object.freeze({
    NONE: 'none',
    FREE_HAND: 'free-hand',
    CONTROLLER_GRASP: 'controller-grasp',
});

export function resolveXRHandControllerCoexistence({
    handPresent = false,
    handPoseReady = false,
    controllerPresent = false,
    controllerPoseReady = false,
    ownerKind = null,
} = {}) {
    const hasHandPose = handPresent === true && handPoseReady === true;
    const hasControllerPose = controllerPresent === true && controllerPoseReady === true;
    const controllerOwnsInteraction = ownerKind === 'controller' && hasControllerPose;
    const handOwnsInteraction = ownerKind === 'hand' && hasHandPose;

    return Object.freeze({
        mode: controllerOwnsInteraction
            ? XR_HAND_CONTROLLER_PRESENTATION_MODE.CONTROLLER_GRASP
            : hasHandPose
                ? XR_HAND_CONTROLLER_PRESENTATION_MODE.FREE_HAND
                : XR_HAND_CONTROLLER_PRESENTATION_MODE.NONE,
        handVisible: hasHandPose,
        controllerVisible: hasControllerPose && controllerOwnsInteraction,
        handInteractionActive: handOwnsInteraction,
        controllerInteractionActive: controllerOwnsInteraction,
        interactionOwner: controllerOwnsInteraction ? 'controller' : handOwnsInteraction ? 'hand' : null,
        duplicateInteractionPrevented: controllerOwnsInteraction || handOwnsInteraction,
    });
}
// #endregion
