import * as THREE from "three";

export const XR_HAND_SURFACE_PROXY_KIND = Object.freeze({
    THENAR_PROMINENCE: "thenar-prominence",
    INDEX_PROXIMAL_SIDE: "index-proximal-side",
    INNER_WRIST: "inner-wrist",
});

export const XR_SURFACE_PROXY_STATE = Object.freeze({
    UNRESOLVED: "unresolved",
    CALIBRATING: "calibrating",
    CURRENT: "current",
    SUSPENDED: "suspended",
    LOST: "lost",
});

export const XR_SURFACE_PROXY_ELIGIBILITY = Object.freeze({
    HAND_OWNED: "hand-owned",
    CONTROLLER_OWNED: "controller-owned",
    SOURCE_UNAVAILABLE: "source-unavailable",
    VISIBILITY_SUSPENDED: "visibility-suspended",
});

export const XR_SURFACE_PROXY_CONTACT = Object.freeze({
    CLEAR: "clear",
    CONTACT: "contact",
    HELD: "held",
});

export const XR_HAND_SURFACE_PROXY_EVENT = Object.freeze({
    LEFT_WRIST_ACTIVATED: "left-wrist-activated",
    RIGHT_WRIST_ACTIVATED: "right-wrist-activated",
});

// PASS69.516: every anatomical surface anchor uses one local convention.
// +Y follows the local anatomical longitudinal axis and +Z points outward
// from the tracked body surface. Functional proxy meshes are static-local
// children placed on +Z by their own half-depth plus a tiny clearance.
export const XR_HAND_SURFACE_AXIS = Object.freeze({
    TANGENT_X: "x",
    LONGITUDINAL_Y: "y",
    OUTWARD_Z: "z",
});

const SIDES = Object.freeze(["left", "right"]);
const UNIT_Y = Object.freeze(new THREE.Vector3(0, 1, 0));
const EPSILON = 1e-7;

const CONTACT_PROFILE = Object.freeze({
    enterGapMeters: 0.0045,
    releaseGapMeters: 0.014,
    heldMs: 90,
});

const CALIBRATION_PROFILE = Object.freeze({
    palmWidthMinMeters: 0.050,
    palmWidthMaxMeters: 0.105,
    surfaceClearanceMeters: 0.0015,
    thenar: Object.freeze({
        // The thenar control is an anatomical patch, not another fingertip-sized
        // button. Its broad/shallow proportions intentionally follow the virtual
        // thumb-prominence region while remaining independent from the visual mesh.
        widthRatio: 0.58,
        lengthRatio: 0.82,
        depthRatio: 0.095,
        minWidth: 0.030,
        maxWidth: 0.060,
        minLength: 0.040,
        maxLength: 0.080,
        minDepth: 0.006,
        maxDepth: 0.010,
        // PASS69.521 — the thenar center is authored from thumb-base + proximal/palm
        // relationship, not interpolated upward from the wrist/heel. The wrist is
        // only a lower boundary. This keeps the broad patch high on the actual
        // thumb prominence seen in a natural fist.
        thumbProximalBlendRatio: 0.46,
        transverseTowardIndexRatio: 0.16,
        longitudinalTowardFingersRatio: 0.06,
        surfaceRiseRatio: 0.10,
        minSurfaceRise: 0.007,
        maxSurfaceRise: 0.016,
    }),
    index: Object.freeze({
        radiusPalmRatio: 0.10,
        minRadius: 0.006,
        maxRadius: 0.010,
        // The contact strip belongs on the thumb-facing lower/proximal index
        // segment where an upright thumb naturally lands in a fist.
        centerAlongSegmentRatio: 0.34,
        lengthSegmentRatio: 0.62,
        minLength: 0.016,
        maxLength: 0.034,
        depthRadiusRatio: 1.05,
        minDepth: 0.0055,
        maxDepth: 0.009,
        surfaceRadiusFallbackRatio: 0.085,
        minSurfaceRadius: 0.0045,
        maxSurfaceRadius: 0.012,
    }),
    wrist: Object.freeze({
        widthRatio: 0.66,
        lengthRatio: 0.50,
        depthRatio: 0.10,
        minWidth: 0.032,
        maxWidth: 0.064,
        minLength: 0.026,
        maxLength: 0.050,
        minDepth: 0.006,
        maxDepth: 0.011,
        proximalOffsetRatio: 0.19,
        surfaceRiseRatio: 0.10,
        minSurfaceRise: 0.007,
        maxSurfaceRise: 0.017,
    }),
});

const PROXY_COLOR = Object.freeze({
    [XR_HAND_SURFACE_PROXY_KIND.THENAR_PROMINENCE]: 0x4fb6ff,
    [XR_HAND_SURFACE_PROXY_KIND.INDEX_PROXIMAL_SIDE]: 0xff8a00,
    [XR_HAND_SURFACE_PROXY_KIND.INNER_WRIST]: 0x00eaff,
});

const OPACITY_BY_CONTACT = Object.freeze({
    [XR_SURFACE_PROXY_CONTACT.CLEAR]: 0.20,
    [XR_SURFACE_PROXY_CONTACT.CONTACT]: 0.58,
    [XR_SURFACE_PROXY_CONTACT.HELD]: 0.90,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
const ellipsoidExteriorEquation = (lambda, x, y, z, aa, bb, cc) => {
    const da = lambda + aa;
    const db = lambda + bb;
    const dc = lambda + cc;
    return (aa * x * x) / (da * da)
        + (bb * y * y) / (db * db)
        + (cc * z * z) / (dc * dc) - 1;
};
const validJoint = (state, name) => {
    const joint = state?.joints?.get?.(name);
    return joint?.valid === true ? joint : null;
};
const firstValidJoint = (state, names) => {
    for (const name of names) {
        const joint = validJoint(state, name);
        if (joint)
            return joint;
    }
    return null;
};
const terminalRadius = (joint) => Math.max(0.0035, Number(joint?.radius) || 0.0075);
const jointSurfaceRadius = (joint, fallback, min, max) => clamp(
    Number(joint?.radius) > 0 ? Number(joint.radius) : fallback,
    min,
    max,
);

const FINGER_TERMINALS = Object.freeze([
    Object.freeze(["index-finger-tip", "index-finger-phalanx-distal"]),
    Object.freeze(["middle-finger-tip", "middle-finger-phalanx-distal"]),
    Object.freeze(["ring-finger-tip", "ring-finger-phalanx-distal"]),
    Object.freeze(["pinky-finger-tip", "pinky-finger-phalanx-distal"]),
]);
const THUMB_CONTACT_JOINTS = Object.freeze(["thumb-phalanx-distal", "thumb-tip"]);

function makeProxyMaterial(kind) {
    const material = new THREE.MeshBasicMaterial({
        color: PROXY_COLOR[kind],
        transparent: true,
        opacity: OPACITY_BY_CONTACT[XR_SURFACE_PROXY_CONTACT.CLEAR],
        depthWrite: false,
        depthTest: true,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    material.userData = {
        ...(material.userData ?? {}),
        jamosXRHandSurfaceProxyMaterial: true,
        jamosXRSpatialAtmosphereExempt: true,
        jamosXRInputPresentation: true,
    };
    return material;
}

function createProxyMesh(kind) {
    const geometry = kind === XR_HAND_SURFACE_PROXY_KIND.INDEX_PROXIMAL_SIDE
        ? new THREE.CapsuleGeometry(1, 1, 8, 14)
        : new THREE.SphereGeometry(1, 18, 12);
    const material = makeProxyMaterial(kind);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `JamOSXRHandSurfaceProxy:${kind}`;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 12020;
    mesh.userData = {
        ...(mesh.userData ?? {}),
        jamosXRHandSurfaceProxy: true,
        jamosXRInputActive: false,
        jamosXRSpatialAtmosphereExempt: true,
        jamosXRInputPresentation: true,
        ignoreXRRaycast: true,
        nonVisualInteractionProxy: true,
    };
    mesh.raycast = () => undefined;
    return mesh;
}

function createProxyRecord(handedness, kind, anchor) {
    const mesh = createProxyMesh(kind);
    anchor.add(mesh);
    return {
        handedness,
        kind,
        anchor,
        mesh,
        state: XR_SURFACE_PROXY_STATE.UNRESOLVED,
        contact: XR_SURFACE_PROXY_CONTACT.CLEAR,
        sourceRef: null,
        sourceEpoch: -1,
        calibratedSourceEpoch: -1,
        enteredAtMs: 0,
        heldAtMs: 0,
        lastTransitionAtMs: 0,
        lastGapMeters: Number.POSITIVE_INFINITY,
        activationArmed: true,
        calibration: {
            palmWidthMeters: 0,
            widthMeters: 0,
            lengthMeters: 0,
            depthMeters: 0,
            radiusMeters: 0,
            segmentHalfLengthMeters: 0,
            surfaceRadiusMeters: 0,
            surfaceClearanceMeters: CALIBRATION_PROFILE.surfaceClearanceMeters,
            halfDepthMeters: 0,
        },
    };
}

function createSideRig(scene, handedness) {
    const root = new THREE.Group();
    root.name = `JamOSXRHandSurfaceProxyRigRoot:${handedness}`;
    root.matrixAutoUpdate = true;
    root.userData = {
        ...(root.userData ?? {}),
        jamosXRHandSurfaceProxyRig: true,
        jamosXRHandedness: handedness,
        jamosXRInputActive: false,
        ignoreXRRaycast: true,
    };
    const thenarAnchor = new THREE.Group();
    thenarAnchor.name = `JamOSXRHandSurfaceAnchor:${handedness}:thenar`;
    const indexAnchor = new THREE.Group();
    indexAnchor.name = `JamOSXRHandSurfaceAnchor:${handedness}:index-proximal`;
    const wristAnchor = new THREE.Group();
    wristAnchor.name = `JamOSXRHandSurfaceAnchor:${handedness}:inner-wrist`;
    for (const anchor of [thenarAnchor, indexAnchor, wristAnchor]) {
        anchor.userData = {
            ...(anchor.userData ?? {}),
            jamosXRHandSurfaceAnatomicalAnchor: true,
            jamosXRHandedness: handedness,
            jamosXRInputActive: false,
            ignoreXRRaycast: true,
        };
        root.add(anchor);
    }
    scene?.add?.(root);
    const proxies = new Map([
        [XR_HAND_SURFACE_PROXY_KIND.THENAR_PROMINENCE, createProxyRecord(handedness, XR_HAND_SURFACE_PROXY_KIND.THENAR_PROMINENCE, thenarAnchor)],
        [XR_HAND_SURFACE_PROXY_KIND.INDEX_PROXIMAL_SIDE, createProxyRecord(handedness, XR_HAND_SURFACE_PROXY_KIND.INDEX_PROXIMAL_SIDE, indexAnchor)],
        [XR_HAND_SURFACE_PROXY_KIND.INNER_WRIST, createProxyRecord(handedness, XR_HAND_SURFACE_PROXY_KIND.INNER_WRIST, wristAnchor)],
    ]);
    return {
        handedness,
        root,
        thenarAnchor,
        indexAnchor,
        wristAnchor,
        proxies,
        sourceRef: null,
        sourceEpoch: -1,
        state: XR_SURFACE_PROXY_STATE.UNRESOLVED,
        eligibility: XR_SURFACE_PROXY_ELIGIBILITY.SOURCE_UNAVAILABLE,
        palmWidthMeters: 0,
        lastCurrentAtMs: 0,
        palmarNormal: new THREE.Vector3(0, 0, 1),
        longitudinalAxis: new THREE.Vector3(0, 1, 0),
        indexThumbFacingLocal: new THREE.Vector3(1, 0, 0),
        indexSurfacePointLocal: new THREE.Vector3(),
        indexSurfaceQuaternionLocal: new THREE.Quaternion(),
        thenarAnchorCalibratedSourceEpoch: -1,
        indexSideCalibratedSourceEpoch: -1,
        wristAnchorCalibratedSourceEpoch: -1,
        thenarSurfaceRiseMeters: 0,
        thenarLengthBasisMeters: 0,
        thenarWidthBasisMeters: 0,
        indexSurfaceRadiusMeters: 0,
        wristSurfaceRiseMeters: 0,
    };
}

export class XRHandSurfaceProxyRig {
    constructor({ scene } = {}) {
        this.scene = scene ?? null;
        this.sideRigs = new Map(SIDES.map((side) => [side, createSideRig(this.scene, side)]));
        this.debugVisible = false;
        this.pendingEvents = [];

        this.rootXAxis = new THREE.Vector3();
        this.rootYAxis = new THREE.Vector3();
        this.rootZAxis = new THREE.Vector3();
        this.axisScratch = new THREE.Vector3();
        this.axisScratch2 = new THREE.Vector3();
        this.positionScratch = new THREE.Vector3();
        this.positionScratch2 = new THREE.Vector3();
        this.localScratch = new THREE.Vector3();
        this.localScratch2 = new THREE.Vector3();
        this.worldQuatScratch = new THREE.Quaternion();
        this.worldPositionScratch = new THREE.Vector3();
        this.worldQuatInverseScratch = new THREE.Quaternion();
        this.parentQuatScratch = new THREE.Quaternion();
        this.parentQuatInverseScratch = new THREE.Quaternion();
        this.matrixScratch = new THREE.Matrix4();
        this.worldScaleScratch = new THREE.Vector3(1, 1, 1);
    }

    getSideRig(handedness) {
        return this.sideRigs.get(handedness) ?? null;
    }

    getProxy(handedness, kind) {
        return this.getSideRig(handedness)?.proxies?.get(kind) ?? null;
    }

    getAnchor(handedness, kind = XR_HAND_SURFACE_PROXY_KIND.INNER_WRIST) {
        const side = this.getSideRig(handedness);
        if (!side)
            return null;
        if (kind === XR_HAND_SURFACE_PROXY_KIND.THENAR_PROMINENCE)
            return side.thenarAnchor;
        if (kind === XR_HAND_SURFACE_PROXY_KIND.INDEX_PROXIMAL_SIDE)
            return side.indexAnchor;
        return side.wristAnchor;
    }

    getContactState(handedness, kind) {
        return this.getProxy(handedness, kind)?.contact ?? XR_SURFACE_PROXY_CONTACT.CLEAR;
    }

    getProxyState(handedness, kind) {
        return this.getProxy(handedness, kind)?.state ?? XR_SURFACE_PROXY_STATE.UNRESOLVED;
    }

    clearMaterializationContacts(handedness, nowMs = performance.now()) {
        for (const kind of [XR_HAND_SURFACE_PROXY_KIND.THENAR_PROMINENCE, XR_HAND_SURFACE_PROXY_KIND.INDEX_PROXIMAL_SIDE]) {
            const proxy = this.getProxy(handedness, kind);
            if (!proxy)
                continue;
            this.clearContact(proxy, nowMs);
            this.syncProxyVisual(proxy);
        }
    }

    setDebugVisible(visible) {
        this.debugVisible = visible === true;
        for (const side of this.sideRigs.values()) {
            for (const proxy of side.proxies.values())
                this.syncProxyVisual(proxy);
        }
    }

    reset(reason = "reset") {
        void reason;
        this.pendingEvents.length = 0;
        for (const side of this.sideRigs.values()) {
            side.state = XR_SURFACE_PROXY_STATE.UNRESOLVED;
            side.eligibility = XR_SURFACE_PROXY_ELIGIBILITY.SOURCE_UNAVAILABLE;
            side.sourceRef = null;
            side.sourceEpoch = -1;
            side.palmWidthMeters = 0;
            side.lastCurrentAtMs = 0;
            side.thenarAnchorCalibratedSourceEpoch = -1;
            side.indexSideCalibratedSourceEpoch = -1;
            side.wristAnchorCalibratedSourceEpoch = -1;
            side.thenarSurfaceRiseMeters = 0;
            side.thenarLengthBasisMeters = 0;
            side.thenarWidthBasisMeters = 0;
            side.indexSurfaceRadiusMeters = 0;
            side.wristSurfaceRiseMeters = 0;
            side.root.visible = false;
            side.root.position.set(0, 0, 0);
            side.root.quaternion.identity();
            for (const proxy of side.proxies.values())
                this.invalidateProxy(proxy, XR_SURFACE_PROXY_STATE.UNRESOLVED, 0);
        }
    }

    prepareSourceReentry(handedness, sourceEpoch = -1) {
        const side = this.getSideRig(handedness);
        if (!side)
            return;
        side.sourceEpoch = Number(sourceEpoch);
        side.state = XR_SURFACE_PROXY_STATE.CALIBRATING;
        side.eligibility = XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED;
        side.thenarAnchorCalibratedSourceEpoch = -1;
        side.indexSideCalibratedSourceEpoch = -1;
        side.wristAnchorCalibratedSourceEpoch = -1;
        for (const proxy of side.proxies.values()) {
            proxy.calibratedSourceEpoch = -1;
            this.clearContact(proxy, 0);
            proxy.state = XR_SURFACE_PROXY_STATE.CALIBRATING;
            this.syncProxyVisual(proxy);
        }
    }

    releaseSource(handedness, nowMs = performance.now()) {
        const side = this.getSideRig(handedness);
        if (!side)
            return;
        side.state = XR_SURFACE_PROXY_STATE.LOST;
        side.eligibility = XR_SURFACE_PROXY_ELIGIBILITY.SOURCE_UNAVAILABLE;
        side.sourceRef = null;
        side.root.visible = false;
        for (const proxy of side.proxies.values())
            this.invalidateProxy(proxy, XR_SURFACE_PROXY_STATE.LOST, nowMs);
    }

    suspendSide(handedness, eligibility = XR_SURFACE_PROXY_ELIGIBILITY.CONTROLLER_OWNED, nowMs = performance.now()) {
        const side = this.getSideRig(handedness);
        if (!side)
            return;
        side.state = XR_SURFACE_PROXY_STATE.SUSPENDED;
        side.eligibility = eligibility;
        side.root.visible = false;
        for (const proxy of side.proxies.values()) {
            proxy.state = XR_SURFACE_PROXY_STATE.SUSPENDED;
            this.clearContact(proxy, nowMs);
            this.syncProxyVisual(proxy);
        }
    }

    suspendForVisibility(nowMs = performance.now()) {
        this.pendingEvents.length = 0;
        for (const side of this.sideRigs.values())
            this.suspendSide(side.handedness, XR_SURFACE_PROXY_ELIGIBILITY.VISIBILITY_SUSPENDED, nowMs);
    }

    invalidateProxy(proxy, state, nowMs) {
        proxy.state = state;
        proxy.lastGapMeters = Number.POSITIVE_INFINITY;
        proxy.activationArmed = true;
        this.clearContact(proxy, nowMs);
        this.syncProxyVisual(proxy);
    }

    clearContact(proxy, nowMs) {
        if (proxy.contact !== XR_SURFACE_PROXY_CONTACT.CLEAR)
            proxy.lastTransitionAtMs = Number(nowMs) || 0;
        proxy.contact = XR_SURFACE_PROXY_CONTACT.CLEAR;
        proxy.enteredAtMs = 0;
        proxy.heldAtMs = 0;
        proxy.lastGapMeters = Number.POSITIVE_INFINITY;
        proxy.activationArmed = true;
    }

    resolvePalmBasis(handState, side) {
        const wrist = validJoint(handState, "wrist");
        const indexMeta = validJoint(handState, "index-finger-metacarpal");
        const middleMeta = validJoint(handState, "middle-finger-metacarpal");
        const pinkyMeta = validJoint(handState, "pinky-finger-metacarpal");
        if (!wrist || !indexMeta || !middleMeta || !pinkyMeta)
            return null;

        this.rootYAxis.copy(middleMeta.position).sub(wrist.position);
        if (this.rootYAxis.lengthSq() <= EPSILON)
            return null;
        this.rootYAxis.normalize();

        // Handed ordering is explicit so the constructed frame remains right-handed
        // while its +Z consistently addresses the palmar/inner surface convention.
        if (side.handedness === "left")
            this.rootXAxis.copy(indexMeta.position).sub(pinkyMeta.position);
        else
            this.rootXAxis.copy(pinkyMeta.position).sub(indexMeta.position);
        this.rootXAxis.addScaledVector(this.rootYAxis, -this.rootXAxis.dot(this.rootYAxis));
        if (this.rootXAxis.lengthSq() <= EPSILON)
            return null;
        this.rootXAxis.normalize();
        this.rootZAxis.crossVectors(this.rootXAxis, this.rootYAxis);
        if (this.rootZAxis.lengthSq() <= EPSILON)
            return null;
        this.rootZAxis.normalize();
        this.rootXAxis.crossVectors(this.rootYAxis, this.rootZAxis).normalize();

        // PASS69.518 — explicit palmar/anterior normal. This intentionally
        // matches XRControllerLocatorAuthority's established handedness
        // convention: (index - pinky), inverted for LEFT, crossed with the
        // wrist -> middle-metacarpal finger axis. PASS69.516 used the opposite
        // sign for the thenar patch, placing it on the dorsal/back surface.
        side.palmarNormal.copy(indexMeta.position).sub(pinkyMeta.position);
        if (side.handedness === "left")
            side.palmarNormal.multiplyScalar(-1);
        side.palmarNormal.addScaledVector(this.rootYAxis, -side.palmarNormal.dot(this.rootYAxis));
        if (side.palmarNormal.lengthSq() <= EPSILON)
            return null;
        side.palmarNormal.normalize();
        side.palmarNormal.cross(this.rootYAxis).normalize();
        side.longitudinalAxis.copy(this.rootYAxis);

        this.matrixScratch.makeBasis(this.rootXAxis, this.rootYAxis, this.rootZAxis);
        side.root.position.copy(wrist.position);
        side.root.quaternion.setFromRotationMatrix(this.matrixScratch).normalize();
        side.root.updateMatrix();
        side.root.updateMatrixWorld(true);

        const rawPalmWidth = indexMeta.position.distanceTo(pinkyMeta.position);
        side.palmWidthMeters = clamp(rawPalmWidth, CALIBRATION_PROFILE.palmWidthMinMeters, CALIBRATION_PROFILE.palmWidthMaxMeters);
        return {
            wrist,
            indexMeta,
            middleMeta,
            pinkyMeta,
            palmWidth: side.palmWidthMeters,
            palmarNormal: side.palmarNormal,
        };
    }

    setAnchorFromWorldFrame(side, anchor, worldPosition, worldYAxis, worldZHint) {
        this.axisScratch.copy(worldYAxis);
        if (this.axisScratch.lengthSq() <= EPSILON)
            return false;
        this.axisScratch.normalize();
        this.axisScratch2.copy(worldZHint);
        this.axisScratch2.addScaledVector(this.axisScratch, -this.axisScratch2.dot(this.axisScratch));
        if (this.axisScratch2.lengthSq() <= EPSILON)
            return false;
        this.axisScratch2.normalize();
        this.rootXAxis.crossVectors(this.axisScratch, this.axisScratch2).normalize();
        this.axisScratch2.crossVectors(this.rootXAxis, this.axisScratch).normalize();
        this.matrixScratch.makeBasis(this.rootXAxis, this.axisScratch, this.axisScratch2);
        this.worldQuatScratch.setFromRotationMatrix(this.matrixScratch).normalize();

        side.root.worldToLocal(this.localScratch.copy(worldPosition));
        anchor.position.copy(this.localScratch);
        side.root.getWorldQuaternion(this.parentQuatScratch);
        this.parentQuatInverseScratch.copy(this.parentQuatScratch).invert();
        anchor.quaternion.copy(this.parentQuatInverseScratch).multiply(this.worldQuatScratch).normalize();
        anchor.updateMatrix();
        anchor.updateMatrixWorld(true);
        return true;
    }

    setAnchorFromWorldPose(side, anchor, worldPosition, worldQuaternion) {
        side.root.worldToLocal(this.localScratch.copy(worldPosition));
        anchor.position.copy(this.localScratch);
        side.root.getWorldQuaternion(this.parentQuatScratch);
        this.parentQuatInverseScratch.copy(this.parentQuatScratch).invert();
        anchor.quaternion.copy(this.parentQuatInverseScratch).multiply(worldQuaternion).normalize();
        anchor.updateMatrix();
        anchor.updateMatrixWorld(true);
        return true;
    }

    updateAnatomicalAnchors(handState, side, palmBasis) {
        const thumbMeta = validJoint(handState, "thumb-metacarpal");
        const thumbProximal = validJoint(handState, "thumb-phalanx-proximal");
        const indexProximal = validJoint(handState, "index-finger-phalanx-proximal");
        const indexIntermediate = validJoint(handState, "index-finger-phalanx-intermediate");
        const palmWidth = palmBasis.palmWidth;

        // PASS69.521 — palm controls remain source-epoch-calibrated static-local
        // anatomy. The thenar apex now includes the tracked thumb-proximal/MCP
        // landmark so the broad patch is centered on the fleshy prominence rather
        // than the low thumb-metacarpal base.
        let thenarCurrent = side.thenarAnchorCalibratedSourceEpoch === side.sourceEpoch;
        if (!thenarCurrent && thumbMeta) {
            const trackedRise = Math.max(
                Number(thumbMeta.radius) || 0,
                Number(thumbProximal?.radius) || 0,
                Number(palmBasis.wrist.radius) || 0,
                palmWidth * CALIBRATION_PROFILE.thenar.surfaceRiseRatio,
            );
            side.thenarSurfaceRiseMeters = clamp(
                trackedRise,
                CALIBRATION_PROFILE.thenar.minSurfaceRise,
                CALIBRATION_PROFILE.thenar.maxSurfaceRise,
            );
            const thumbProminenceReference = this.positionScratch.copy(thumbMeta.position);
            if (thumbProximal)
                thumbProminenceReference.lerp(thumbProximal.position, CALIBRATION_PROFILE.thenar.thumbProximalBlendRatio);
            side.thenarLengthBasisMeters = palmBasis.wrist.position.distanceTo(thumbProminenceReference);
            side.thenarWidthBasisMeters = thumbProminenceReference.distanceTo(palmBasis.indexMeta.position);

            const thenarCenterline = this.positionScratch2.copy(thumbProminenceReference)
                .lerp(palmBasis.indexMeta.position, CALIBRATION_PROFILE.thenar.transverseTowardIndexRatio)
                .addScaledVector(side.longitudinalAxis, palmWidth * CALIBRATION_PROFILE.thenar.longitudinalTowardFingersRatio);
            const thenarSurfacePoint = this.localScratch.copy(thenarCenterline)
                .addScaledVector(palmBasis.palmarNormal, side.thenarSurfaceRiseMeters);
            const thenarAxis = this.localScratch2.copy(thumbProximal?.position ?? thumbMeta.position).sub(thumbMeta.position);
            if (thenarAxis.lengthSq() <= EPSILON)
                thenarAxis.copy(thumbMeta.position).sub(palmBasis.wrist.position);
            thenarCurrent = this.setAnchorFromWorldFrame(
                side,
                side.thenarAnchor,
                thenarSurfacePoint,
                thenarAxis,
                palmBasis.palmarNormal,
            );
            if (thenarCurrent)
                side.thenarAnchorCalibratedSourceEpoch = side.sourceEpoch;
        }

        // The index control uses the sampled proximal-joint quaternion as the live
        // anatomical frame. Its thumb-facing surface pose is calibrated exactly once
        // in that joint's local coordinates, then remains a static-local child. This
        // removes the residual palm-frame roll reconstruction from PASS69.520.
        let indexCurrent = false;
        if (indexProximal && indexIntermediate) {
            indexCurrent = this.setAnchorFromWorldPose(
                side,
                side.indexAnchor,
                indexProximal.position,
                indexProximal.quaternion,
            );
            const segmentAxis = this.positionScratch.copy(indexIntermediate.position).sub(indexProximal.position);
            const segmentLength = segmentAxis.length();
            if (indexCurrent && segmentLength > 0.006) {
                segmentAxis.multiplyScalar(1 / segmentLength);
                if (side.indexSideCalibratedSourceEpoch !== side.sourceEpoch && thumbMeta) {
                    const centerline = this.positionScratch2.copy(indexProximal.position)
                        .addScaledVector(segmentAxis, segmentLength * CALIBRATION_PROFILE.index.centerAlongSegmentRatio);
                    const thumbFacingWorld = this.localScratch.copy(thumbMeta.position).sub(centerline)
                        .addScaledVector(segmentAxis, -this.localScratch.dot(segmentAxis));
                    if (thumbFacingWorld.lengthSq() > EPSILON) {
                        thumbFacingWorld.normalize();
                        const trackedRadius = Math.max(
                            Number(indexProximal.radius) || 0,
                            Number(indexIntermediate.radius) || 0,
                        );
                        side.indexSurfaceRadiusMeters = jointSurfaceRadius(
                            trackedRadius > 0 ? { radius: trackedRadius } : null,
                            palmWidth * CALIBRATION_PROFILE.index.surfaceRadiusFallbackRatio,
                            CALIBRATION_PROFILE.index.minSurfaceRadius,
                            CALIBRATION_PROFILE.index.maxSurfaceRadius,
                        );
                        const indexSurfacePoint = centerline
                            .addScaledVector(thumbFacingWorld, side.indexSurfaceRadiusMeters);

                        this.rootXAxis.crossVectors(segmentAxis, thumbFacingWorld).normalize();
                        this.axisScratch2.copy(thumbFacingWorld);
                        this.axisScratch2.crossVectors(this.rootXAxis, segmentAxis).normalize();
                        this.matrixScratch.makeBasis(this.rootXAxis, segmentAxis, this.axisScratch2);
                        this.worldQuatScratch.setFromRotationMatrix(this.matrixScratch).normalize();

                        side.indexAnchor.worldToLocal(side.indexSurfacePointLocal.copy(indexSurfacePoint));
                        side.indexAnchor.getWorldQuaternion(this.parentQuatScratch);
                        this.parentQuatInverseScratch.copy(this.parentQuatScratch).invert();
                        side.indexSurfaceQuaternionLocal.copy(this.parentQuatInverseScratch)
                            .multiply(this.worldQuatScratch)
                            .normalize();
                        side.indexThumbFacingLocal.set(0, 0, 1).applyQuaternion(side.indexSurfaceQuaternionLocal).normalize();
                        side.indexSideCalibratedSourceEpoch = side.sourceEpoch;
                    }
                }
                indexCurrent = side.indexSideCalibratedSourceEpoch === side.sourceEpoch;
            }
            else {
                indexCurrent = false;
            }
        }

        let wristCurrent = side.wristAnchorCalibratedSourceEpoch === side.sourceEpoch;
        if (!wristCurrent) {
            side.wristSurfaceRiseMeters = jointSurfaceRadius(
                palmBasis.wrist,
                palmWidth * CALIBRATION_PROFILE.wrist.surfaceRiseRatio,
                CALIBRATION_PROFILE.wrist.minSurfaceRise,
                CALIBRATION_PROFILE.wrist.maxSurfaceRise,
            );
            const wristSurfacePoint = this.positionScratch.copy(palmBasis.wrist.position)
                .addScaledVector(side.longitudinalAxis, -palmWidth * CALIBRATION_PROFILE.wrist.proximalOffsetRatio)
                .addScaledVector(palmBasis.palmarNormal, side.wristSurfaceRiseMeters);
            wristCurrent = this.setAnchorFromWorldFrame(
                side,
                side.wristAnchor,
                wristSurfacePoint,
                side.longitudinalAxis,
                palmBasis.palmarNormal,
            );
            if (wristCurrent)
                side.wristAnchorCalibratedSourceEpoch = side.sourceEpoch;
        }

        return {
            thenarCurrent,
            indexCurrent,
            wristCurrent,
            indexProximal,
            indexIntermediate,
            thenarSurfaceRiseMeters: side.thenarSurfaceRiseMeters,
            thenarLengthBasisMeters: side.thenarLengthBasisMeters,
            thenarWidthBasisMeters: side.thenarWidthBasisMeters,
            indexSurfaceRadiusMeters: side.indexSurfaceRadiusMeters,
            wristSurfaceRiseMeters: side.wristSurfaceRiseMeters,
        };
    }

    calibrateProxyIfNeeded(proxy, palmWidth, context = {}) {
        if (proxy.calibratedSourceEpoch === proxy.sourceEpoch)
            return;
        proxy.state = XR_SURFACE_PROXY_STATE.CALIBRATING;
        const calibration = proxy.calibration;
        calibration.palmWidthMeters = palmWidth;
        calibration.surfaceClearanceMeters = CALIBRATION_PROFILE.surfaceClearanceMeters;
        if (proxy.kind === XR_HAND_SURFACE_PROXY_KIND.THENAR_PROMINENCE) {
            const trackedThenarWidth = Math.max(
                palmWidth * CALIBRATION_PROFILE.thenar.widthRatio,
                (Number(context.thenarWidthBasisMeters) || 0) * 1.35,
            );
            const trackedThenarLength = Math.max(
                palmWidth * CALIBRATION_PROFILE.thenar.lengthRatio,
                (Number(context.thenarLengthBasisMeters) || 0) * 0.92,
            );
            calibration.widthMeters = clamp(trackedThenarWidth, CALIBRATION_PROFILE.thenar.minWidth, CALIBRATION_PROFILE.thenar.maxWidth);
            calibration.lengthMeters = clamp(trackedThenarLength, CALIBRATION_PROFILE.thenar.minLength, CALIBRATION_PROFILE.thenar.maxLength);
            calibration.depthMeters = clamp(palmWidth * CALIBRATION_PROFILE.thenar.depthRatio, CALIBRATION_PROFILE.thenar.minDepth, CALIBRATION_PROFILE.thenar.maxDepth);
            calibration.halfDepthMeters = calibration.depthMeters * 0.5;
            calibration.surfaceRadiusMeters = Number(context.thenarSurfaceRiseMeters) || 0;
            proxy.mesh.scale.set(calibration.widthMeters * 0.5, calibration.lengthMeters * 0.5, calibration.halfDepthMeters);
            proxy.mesh.position.set(0, 0, calibration.halfDepthMeters + calibration.surfaceClearanceMeters);
        }
        else if (proxy.kind === XR_HAND_SURFACE_PROXY_KIND.INDEX_PROXIMAL_SIDE) {
            const segmentLength = Math.max(0.012, Number(context.segmentLength) || palmWidth * 0.36);
            calibration.radiusMeters = clamp(palmWidth * CALIBRATION_PROFILE.index.radiusPalmRatio, CALIBRATION_PROFILE.index.minRadius, CALIBRATION_PROFILE.index.maxRadius);
            calibration.lengthMeters = clamp(segmentLength * CALIBRATION_PROFILE.index.lengthSegmentRatio, CALIBRATION_PROFILE.index.minLength, CALIBRATION_PROFILE.index.maxLength);
            calibration.depthMeters = clamp(
                calibration.radiusMeters * CALIBRATION_PROFILE.index.depthRadiusRatio,
                CALIBRATION_PROFILE.index.minDepth,
                CALIBRATION_PROFILE.index.maxDepth,
            );
            calibration.halfDepthMeters = calibration.depthMeters * 0.5;
            calibration.surfaceRadiusMeters = Number(context.indexSurfaceRadiusMeters) || 0;
            const cylinderLength = Math.max(0.001, calibration.lengthMeters - calibration.radiusMeters * 2);
            calibration.segmentHalfLengthMeters = cylinderLength * 0.5;
            // One actual rounded capsule/slab is both functional truth and Developer
            // visualization. Z is compressed to keep the index control surface-like.
            proxy.mesh.geometry?.dispose?.();
            proxy.mesh.geometry = new THREE.CapsuleGeometry(calibration.radiusMeters, cylinderLength, 8, 14);
            proxy.mesh.scale.set(1, 1, calibration.halfDepthMeters / calibration.radiusMeters);
            const side = this.getSideRig(proxy.handedness);
            if (!side)
                return;
            proxy.mesh.quaternion.copy(side.indexSurfaceQuaternionLocal);
            const outwardLocal = this.localScratch2.set(0, 0, 1).applyQuaternion(proxy.mesh.quaternion).normalize();
            proxy.mesh.position.copy(side.indexSurfacePointLocal)
                .addScaledVector(outwardLocal, calibration.halfDepthMeters + calibration.surfaceClearanceMeters);
        }
        else {
            calibration.widthMeters = clamp(palmWidth * CALIBRATION_PROFILE.wrist.widthRatio, CALIBRATION_PROFILE.wrist.minWidth, CALIBRATION_PROFILE.wrist.maxWidth);
            calibration.lengthMeters = clamp(palmWidth * CALIBRATION_PROFILE.wrist.lengthRatio, CALIBRATION_PROFILE.wrist.minLength, CALIBRATION_PROFILE.wrist.maxLength);
            calibration.depthMeters = clamp(palmWidth * CALIBRATION_PROFILE.wrist.depthRatio, CALIBRATION_PROFILE.wrist.minDepth, CALIBRATION_PROFILE.wrist.maxDepth);
            calibration.halfDepthMeters = calibration.depthMeters * 0.5;
            calibration.surfaceRadiusMeters = Number(context.wristSurfaceRiseMeters) || 0;
            proxy.mesh.scale.set(calibration.widthMeters * 0.5, calibration.lengthMeters * 0.5, calibration.halfDepthMeters);
            proxy.mesh.position.set(0, 0, calibration.halfDepthMeters + calibration.surfaceClearanceMeters);
        }
        proxy.mesh.updateMatrix();
        proxy.calibratedSourceEpoch = proxy.sourceEpoch;
        proxy.state = XR_SURFACE_PROXY_STATE.CURRENT;
    }

    observeSideAttachment(handState, nowMs) {
        const handedness = handState?.handedness;
        const side = this.getSideRig(handedness);
        if (!side)
            return;
        const sourceRef = handState?.sourcePresent === true ? handState?.sourceRef ?? null : null;
        const sourceEpoch = Number(handState?.visualRigSourceEpoch ?? -1);
        const sourceChanged = side.sourceRef !== sourceRef || side.sourceEpoch !== sourceEpoch;
        if (sourceChanged) {
            side.sourceRef = sourceRef;
            side.sourceEpoch = sourceEpoch;
            side.state = sourceRef ? XR_SURFACE_PROXY_STATE.CALIBRATING : XR_SURFACE_PROXY_STATE.LOST;
            side.thenarAnchorCalibratedSourceEpoch = -1;
            side.indexSideCalibratedSourceEpoch = -1;
            side.wristAnchorCalibratedSourceEpoch = -1;
            side.thenarSurfaceRiseMeters = 0;
            side.thenarLengthBasisMeters = 0;
            side.thenarWidthBasisMeters = 0;
            side.indexSurfaceRadiusMeters = 0;
            side.wristSurfaceRiseMeters = 0;
            for (const proxy of side.proxies.values()) {
                proxy.sourceRef = sourceRef;
                proxy.sourceEpoch = sourceEpoch;
                proxy.calibratedSourceEpoch = -1;
                this.clearContact(proxy, nowMs);
                proxy.state = sourceRef ? XR_SURFACE_PROXY_STATE.CALIBRATING : XR_SURFACE_PROXY_STATE.LOST;
            }
        }
        if (!sourceRef) {
            this.releaseSource(handedness, nowMs);
            return;
        }

        side.eligibility = XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED;
        side.root.visible = true;
        const palmBasis = this.resolvePalmBasis(handState, side);
        if (!palmBasis) {
            side.state = XR_SURFACE_PROXY_STATE.LOST;
            for (const proxy of side.proxies.values())
                this.invalidateProxy(proxy, XR_SURFACE_PROXY_STATE.LOST, nowMs);
            return;
        }
        const anchorTruth = this.updateAnatomicalAnchors(handState, side, palmBasis);
        const indexSegmentLength = anchorTruth.indexProximal && anchorTruth.indexIntermediate
            ? anchorTruth.indexProximal.position.distanceTo(anchorTruth.indexIntermediate.position)
            : 0;
        for (const [kind, proxy] of side.proxies) {
            const branchCurrent = kind === XR_HAND_SURFACE_PROXY_KIND.THENAR_PROMINENCE
                ? anchorTruth.thenarCurrent
                : kind === XR_HAND_SURFACE_PROXY_KIND.INDEX_PROXIMAL_SIDE
                    ? anchorTruth.indexCurrent
                    : anchorTruth.wristCurrent;
            if (branchCurrent !== true) {
                this.invalidateProxy(proxy, XR_SURFACE_PROXY_STATE.LOST, nowMs);
                continue;
            }
            this.calibrateProxyIfNeeded(proxy, palmBasis.palmWidth, {
                segmentLength: indexSegmentLength,
                thenarSurfaceRiseMeters: anchorTruth.thenarSurfaceRiseMeters,
                thenarLengthBasisMeters: anchorTruth.thenarLengthBasisMeters,
                thenarWidthBasisMeters: anchorTruth.thenarWidthBasisMeters,
                indexSurfaceRadiusMeters: anchorTruth.indexSurfaceRadiusMeters,
                wristSurfaceRiseMeters: anchorTruth.wristSurfaceRiseMeters,
            });
            proxy.state = XR_SURFACE_PROXY_STATE.CURRENT;
            this.syncProxyVisual(proxy);
        }
        side.state = anchorTruth.thenarCurrent || anchorTruth.indexCurrent || anchorTruth.wristCurrent
            ? XR_SURFACE_PROXY_STATE.CURRENT
            : XR_SURFACE_PROXY_STATE.LOST;
        side.lastCurrentAtMs = side.state === XR_SURFACE_PROXY_STATE.CURRENT ? nowMs : side.lastCurrentAtMs;
    }

    pointToProxyPhysicalLocal(proxy, worldPoint) {
        // Remove translation/rotation but intentionally retain physical meters. Mesh
        // scale encodes the rendered primitive's semiaxes and must not normalize the
        // query point before the contact-distance metric is evaluated.
        proxy.mesh.updateWorldMatrix?.(true, false);
        proxy.mesh.getWorldPosition(this.worldPositionScratch);
        proxy.mesh.getWorldQuaternion(this.worldQuatScratch);
        this.worldQuatInverseScratch.copy(this.worldQuatScratch).invert();
        return this.localScratch.copy(worldPoint)
            .sub(this.worldPositionScratch)
            .applyQuaternion(this.worldQuatInverseScratch);
    }

    ellipsoidSurfaceGapMeters(localPoint, hx, hy, hz) {
        const x = Math.abs(localPoint.x);
        const y = Math.abs(localPoint.y);
        const z = Math.abs(localPoint.z);
        const a = Math.max(0.001, hx);
        const b = Math.max(0.001, hy);
        const c = Math.max(0.001, hz);
        const normalizedSq = (x * x) / (a * a) + (y * y) / (b * b) + (z * z) / (c * c);
        const length = Math.sqrt(x * x + y * y + z * z);

        // Interior points are already authoritative contact. Return a physically
        // signed radial penetration in meters; exterior points use the exact closest
        // point of the axis-aligned ellipsoid so 4.5/14 mm hysteresis is directionally
        // consistent around the visible Developer Mode primitive.
        if (normalizedSq <= 1) {
            if (length <= EPSILON)
                return -Math.min(a, b, c);
            const dx = x / length;
            const dy = y / length;
            const dz = z / length;
            const surfaceRadius = 1 / Math.sqrt(
                (dx * dx) / (a * a) + (dy * dy) / (b * b) + (dz * dz) / (c * c)
            );
            return length - surfaceRadius;
        }

        const aa = a * a;
        const bb = b * b;
        const cc = c * c;
        let low = 0;
        let high = Math.max(a, b, c) * Math.max(length, Math.max(a, b, c));
        for (let bracket = 0; bracket < 12
            && ellipsoidExteriorEquation(high, x, y, z, aa, bb, cc) > 0; bracket++)
            high *= 2;
        for (let iteration = 0; iteration < 24; iteration++) {
            const mid = (low + high) * 0.5;
            if (ellipsoidExteriorEquation(mid, x, y, z, aa, bb, cc) > 0)
                low = mid;
            else
                high = mid;
        }
        const lambda = (low + high) * 0.5;
        const qx = aa * x / (lambda + aa);
        const qy = bb * y / (lambda + bb);
        const qz = cc * z / (lambda + cc);
        const ex = x - qx;
        const ey = y - qy;
        const ez = z - qz;
        return Math.sqrt(ex * ex + ey * ey + ez * ez);
    }

    ellipsoidGapMeters(proxy, worldPoint, pointRadius = 0) {
        const local = this.pointToProxyPhysicalLocal(proxy, worldPoint);
        const c = proxy.calibration;
        return this.ellipsoidSurfaceGapMeters(
            local,
            c.widthMeters * 0.5,
            c.lengthMeters * 0.5,
            c.depthMeters * 0.5,
        ) - pointRadius;
    }

    capsuleGapMeters(proxy, worldPoint, pointRadius = 0) {
        const local = this.pointToProxyPhysicalLocal(proxy, worldPoint);
        const c = proxy.calibration;
        const half = Math.max(0, c.segmentHalfLengthMeters);
        const centerY = clamp(local.y, -half, half);
        this.localScratch2.set(local.x, local.y - centerY, local.z);
        return this.ellipsoidSurfaceGapMeters(
            this.localScratch2,
            Math.max(0.001, c.radiusMeters),
            Math.max(0.001, c.radiusMeters),
            Math.max(0.001, c.halfDepthMeters),
        ) - pointRadius;
    }

    resolveThenarGap(handState, proxy) {
        let bestGap = Number.POSITIVE_INFINITY;
        for (const names of FINGER_TERMINALS) {
            const terminal = firstValidJoint(handState, names);
            if (!terminal)
                continue;
            bestGap = Math.min(bestGap, this.ellipsoidGapMeters(proxy, terminal.position, terminalRadius(terminal)));
        }
        return bestGap;
    }

    resolveIndexSideGap(handState, proxy) {
        let bestGap = Number.POSITIVE_INFINITY;
        for (const name of THUMB_CONTACT_JOINTS) {
            const joint = validJoint(handState, name);
            if (!joint)
                continue;
            bestGap = Math.min(
                bestGap,
                this.capsuleGapMeters(proxy, joint.position, terminalRadius(joint)),
            );
        }
        return bestGap;
    }

    resolveWristGap(pressingHandState, proxy) {
        const index = validJoint(pressingHandState, "index-finger-tip")
            ?? validJoint(pressingHandState, "index-finger-phalanx-distal");
        if (!index)
            return Number.POSITIVE_INFINITY;
        return this.ellipsoidGapMeters(proxy, index.position, terminalRadius(index));
    }

    advanceContact(proxy, gapMeters, nowMs, activationEvent = null, pressingHandedness = null) {
        proxy.lastGapMeters = gapMeters;
        const enter = Number.isFinite(gapMeters) && gapMeters <= CONTACT_PROFILE.enterGapMeters;
        const retained = Number.isFinite(gapMeters) && gapMeters <= CONTACT_PROFILE.releaseGapMeters;
        const previous = proxy.contact;
        if (previous === XR_SURFACE_PROXY_CONTACT.CLEAR) {
            if (enter) {
                proxy.contact = XR_SURFACE_PROXY_CONTACT.CONTACT;
                proxy.enteredAtMs = nowMs;
                proxy.lastTransitionAtMs = nowMs;
                if (activationEvent && proxy.activationArmed) {
                    proxy.activationArmed = false;
                    this.pendingEvents.push(Object.freeze({
                        type: activationEvent,
                        wristHandedness: proxy.handedness,
                        pressingHandedness,
                        atMs: nowMs,
                    }));
                }
            }
        }
        else if (previous === XR_SURFACE_PROXY_CONTACT.CONTACT) {
            if (!retained) {
                proxy.contact = XR_SURFACE_PROXY_CONTACT.CLEAR;
                proxy.enteredAtMs = 0;
                proxy.lastTransitionAtMs = nowMs;
                proxy.activationArmed = true;
            }
            else if (nowMs - proxy.enteredAtMs >= CONTACT_PROFILE.heldMs) {
                proxy.contact = XR_SURFACE_PROXY_CONTACT.HELD;
                proxy.heldAtMs = nowMs;
                proxy.lastTransitionAtMs = nowMs;
            }
        }
        else if (previous === XR_SURFACE_PROXY_CONTACT.HELD) {
            if (!retained) {
                proxy.contact = XR_SURFACE_PROXY_CONTACT.CLEAR;
                proxy.enteredAtMs = 0;
                proxy.heldAtMs = 0;
                proxy.lastTransitionAtMs = nowMs;
                proxy.activationArmed = true;
            }
        }
        else {
            this.clearContact(proxy, nowMs);
        }
        this.syncProxyVisual(proxy);
        return proxy.contact;
    }

    observeCurrentSample(handStates, nowMs = performance.now(), policy = {}) {
        let leftHand = null;
        let rightHand = null;
        for (const handState of handStates ?? []) {
            if (handState?.handedness === "left")
                leftHand = handState;
            else if (handState?.handedness === "right")
                rightHand = handState;
        }

        for (const sideName of SIDES) {
            const hand = sideName === "left" ? leftHand : rightHand;
            const eligibility = typeof policy.eligibilityForSide === "function"
                ? policy.eligibilityForSide(sideName, hand)
                : XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED;
            if (eligibility === XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED && hand) {
                this.observeSideAttachment(hand, nowMs);
                continue;
            }
            if (hand) {
                this.suspendSide(sideName, eligibility, nowMs);
                continue;
            }
            this.releaseSource(sideName, nowMs);
        }

        for (const sideName of SIDES) {
            const hand = sideName === "left" ? leftHand : rightHand;
            const sideRig = this.getSideRig(sideName);
            const materializationEnabled = sideRig?.eligibility === XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED
                && (typeof policy.materializationContactEnabled === "function"
                    ? policy.materializationContactEnabled(sideName, hand) === true
                    : policy.materializationContactEnabled !== false);
            for (const kind of [XR_HAND_SURFACE_PROXY_KIND.THENAR_PROMINENCE, XR_HAND_SURFACE_PROXY_KIND.INDEX_PROXIMAL_SIDE]) {
                const proxy = this.getProxy(sideName, kind);
                if (!proxy || proxy.state !== XR_SURFACE_PROXY_STATE.CURRENT || !hand || !materializationEnabled) {
                    proxy && this.clearContact(proxy, nowMs);
                    proxy && this.syncProxyVisual(proxy);
                    continue;
                }
                const gap = kind === XR_HAND_SURFACE_PROXY_KIND.THENAR_PROMINENCE
                    ? this.resolveThenarGap(hand, proxy)
                    : this.resolveIndexSideGap(hand, proxy);
                this.advanceContact(proxy, gap, nowMs);
            }
        }

        for (const wristSide of SIDES) {
            const pressingSide = wristSide === "left" ? "right" : "left";
            const targetSideRig = this.getSideRig(wristSide);
            const pressingSideRig = this.getSideRig(pressingSide);
            const proxy = this.getProxy(wristSide, XR_HAND_SURFACE_PROXY_KIND.INNER_WRIST);
            const pressingHand = pressingSide === "left" ? leftHand : rightHand;
            const wristEnabled = targetSideRig?.eligibility === XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED
                && pressingSideRig?.eligibility === XR_SURFACE_PROXY_ELIGIBILITY.HAND_OWNED
                && (typeof policy.wristContactEnabled === "function"
                    ? policy.wristContactEnabled(wristSide, pressingSide, pressingHand) === true
                    : policy.wristContactEnabled !== false);
            if (!proxy || proxy.state !== XR_SURFACE_PROXY_STATE.CURRENT || !pressingHand || !wristEnabled) {
                proxy && this.clearContact(proxy, nowMs);
                proxy && this.syncProxyVisual(proxy);
                continue;
            }
            const gap = this.resolveWristGap(pressingHand, proxy);
            const event = wristSide === "left"
                ? XR_HAND_SURFACE_PROXY_EVENT.LEFT_WRIST_ACTIVATED
                : XR_HAND_SURFACE_PROXY_EVENT.RIGHT_WRIST_ACTIVATED;
            this.advanceContact(proxy, gap, nowMs, event, pressingSide);
        }
    }

    syncProxyVisual(proxy) {
        const current = proxy.state === XR_SURFACE_PROXY_STATE.CURRENT;
        proxy.mesh.visible = current && this.debugVisible;
        if (!proxy.mesh.visible)
            return;
        const material = proxy.mesh.material;
        material.color.setHex(proxy.contact === XR_SURFACE_PROXY_CONTACT.HELD
            ? 0xffffff
            : PROXY_COLOR[proxy.kind]);
        material.opacity = proxy.contact === XR_SURFACE_PROXY_CONTACT.CLEAR && this.debugVisible
            ? OPACITY_BY_CONTACT[XR_SURFACE_PROXY_CONTACT.CLEAR]
            : OPACITY_BY_CONTACT[proxy.contact] ?? 0.2;
    }

    consumeActivationEvents(out = []) {
        for (const event of this.pendingEvents)
            out.push(event);
        this.pendingEvents.length = 0;
        return out;
    }

    getDiagnostics() {
        return SIDES.map((handedness) => {
            const side = this.getSideRig(handedness);
            return {
                handedness,
                state: side?.state ?? XR_SURFACE_PROXY_STATE.UNRESOLVED,
                eligibility: side?.eligibility ?? XR_SURFACE_PROXY_ELIGIBILITY.SOURCE_UNAVAILABLE,
                sourceEpoch: side?.sourceEpoch ?? -1,
                palmWidthMeters: side?.palmWidthMeters ?? 0,
                proxies: Array.from(side?.proxies?.values?.() ?? []).map((proxy) => ({
                    kind: proxy.kind,
                    state: proxy.state,
                    contact: proxy.contact,
                    lastGapMeters: proxy.lastGapMeters,
                    sourceEpoch: proxy.sourceEpoch,
                    calibratedSourceEpoch: proxy.calibratedSourceEpoch,
                    activationArmed: proxy.activationArmed,
                    calibration: { ...proxy.calibration },
                })),
            };
        });
    }

    dispose() {
        this.pendingEvents.length = 0;
        for (const side of this.sideRigs.values()) {
            for (const proxy of side.proxies.values()) {
                proxy.mesh.geometry?.dispose?.();
                proxy.mesh.material?.dispose?.();
            }
            side.root.removeFromParent?.();
        }
        this.sideRigs.clear();
    }
}
