// PASS69.196 — immersive image stability and Quest rectangle correction.
// Request the normal full-resolution eye buffer and explicitly disable Three.js
// fixed foveated rendering. Three.js r160 initializes WebXR foveation to 1.0
// (maximum); on Meta Quest Browser, those fixed-foveation regions can appear as
// layered dark translucent rectangles over high-contrast content.
const XR_FRAMEBUFFER_SCALE = 1.0;
// PASS69.346 — fixed foveation is now a hard-disabled application invariant.
// The former query-string override could silently re-enable a headset-specific
// image-quality path. Essential XR UI must never depend on gaze region, URL
// parameters, or peripheral rendering quality.
const XR_FOVEATION_POLICY = 0;
export function isXRSessionInterruptedVisibilityState(state) {
    return state === "hidden" || state === "visible-blurred" || state === "hidden-blurred";
}
export class XRSessionManager {
    renderer;
    hooks;
    session = null;
    activeKind = null;
    requestedSessionMode = null;
    environmentBlendMode = null;
    passthroughState = "not-applicable";
    referenceSpaceType = "local";
    activeReferenceSpace = null;
    xrFrameLoopRunning = false;
    referenceSpaceResetHandler = null;
    sessionVisibilityHandler = null;
    activeEndHandler = null;
    xrEntryStartCommitted = false;
    sessionRevision = 0;
    referenceSpaceRevision = 0;
    referenceSpaceResetRevision = 0;
    constructor(renderer, hooks = {}) {
        this.renderer = renderer;
        this.hooks = hooks;
    }
    isActive() { return !!this.session; }
    getSession() { return this.session; }
    getActiveKind() { return this.activeKind; }
    getReferenceSpaceType() { return this.referenceSpaceType; }
    async isSupported(kind) {
        const requestedKind = String(kind ?? "").trim().toLowerCase() === "ar" ? "ar" : "vr";
        const xr = navigator.xr;
        if (!xr)
            return false;
        try {
            return await xr.isSessionSupported(requestedKind === "ar" ? "immersive-ar" : "immersive-vr");
        }
        catch {
            return false;
        }
    }
    stopXRFrameLoop(reason = "session-end") {
        void reason;
        this.xrFrameLoopRunning = false;
        this.xrEntryStartCommitted = false;
        try {
            this.renderer.setAnimationLoop(null);
        }
        catch { }
    }
    async enter(kind, frameLoop) {
        if (this.session)
            return this.session;
        const requestedKind = String(kind ?? "").trim().toLowerCase() === "ar" ? "ar" : "vr";
        const xr = navigator.xr;
        if (!xr)
            throw new Error("WebXR unavailable");
        const mode = requestedKind === "ar" ? "immersive-ar" : "immersive-vr";
        const choices = this.buildSessionChoices(requestedKind);
        let session = null;
        let chosen = null;
        for (const candidate of choices) {
            try {
                session = await xr.requestSession(mode, candidate.sessionInit);
                chosen = candidate;
                break;
            }
            catch {
                // Continue down the fallback ladder.
            }
        }
        if (!session || !chosen) {
            throw new Error(`Unable to start ${mode} session with supported reference space features.`);
        }
        const environmentBlendMode = String(session.environmentBlendMode ?? "").trim().toLowerCase();
        if (requestedKind === "ar" && environmentBlendMode === "opaque") {
            try {
                await session.end();
            }
            catch { }
            throw new Error("immersive-ar returned an opaque blend mode; passthrough is unavailable.");
        }
        this.session = session;
        this.activeKind = requestedKind;
        this.requestedSessionMode = mode;
        this.environmentBlendMode = environmentBlendMode || null;
        this.passthroughState = requestedKind === "ar"
            ? (environmentBlendMode === "opaque" ? "blocked" : environmentBlendMode ? "active" : "unknown")
            : "not-applicable";
        this.referenceSpaceType = chosen.referenceSpaceType;
        try {
            session.__jamosRequestedKind = requestedKind;
            session.__jamosRequestedSessionMode = mode;
            session.__jamosEnvironmentBlendMode = environmentBlendMode || null;
            session.__jamosPassthroughState = this.passthroughState;
        }
        catch { }
        this.sessionRevision += 1;
        this.referenceSpaceRevision = 0;
        this.referenceSpaceResetRevision = 0;
        // Pass 29: surface the chosen reference space on the session so the
        // XR layout audit can verify AR and VR are both on a floor-based
        // space (local-floor / bounded-floor) rather than the headset-relative
        // "local" space that previously elevated AR by ~1.6m.
        try {
            session.__jamosReferenceSpaceType = chosen.referenceSpaceType;
        }
        catch { }
        this.renderer.xr.enabled = true;
        this.renderer.xr.setReferenceSpaceType(this.referenceSpaceType);
        // WebXR framebuffer scale is a session-construction setting. Commit the
        // non-adaptive full-scale policy before setSession(); changing it after the
        // layer is presenting is too late in Three.js/WebXR.
        try {
            if (typeof this.renderer.xr.setFramebufferScaleFactor === "function") {
                this.renderer.xr.setFramebufferScaleFactor(XR_FRAMEBUFFER_SCALE);
            }
        }
        catch { }
        // Apply before setSession() so WebXRManager uses the policy while creating
        // the projection layer, then reassert it after creation because some XR
        // runtimes expose the layer's foveation property only while presenting.
        this.applyFoveationPolicy();
        await this.renderer.xr.setSession(session);
        this.applyFoveationPolicy();
        try {
            const diagnosticSession = session;
            diagnosticSession.__jamosXRImageQualityPolicy =
                'full-framebuffer-fixed-foveation-disabled';
            diagnosticSession.__jamosFoveationPolicy = XR_FOVEATION_POLICY;
        }
        catch { }
        this.attachXRSessionVisibilityListener(session);
        this.attachReferenceSpaceResetListener();
        let ended = false;
        const onEnd = () => {
            if (ended)
                return;
            ended = true;
            try {
                this.hooks.onBeforeEndCleanup?.('end');
            }
            catch { }
            this.detachXRSessionVisibilityListener(session);
            this.detachReferenceSpaceResetListener();
            this.stopXRFrameLoop('session-end');
            this.session = null;
            this.activeKind = null;
            this.requestedSessionMode = null;
            this.environmentBlendMode = null;
            this.passthroughState = "not-applicable";
            if (this.activeEndHandler === onEnd)
                this.activeEndHandler = null;
            try {
                this.renderer.xr.enabled = false;
            }
            catch { }
            this.hooks.onEnd?.();
        };
        this.activeEndHandler = onEnd;
        session.addEventListener("end", onEnd, { once: true });
        // PASS69_40: XR entry is transactional. The app-level onStart hook must
        // finish committing immersive ownership and the headset-facing front-stage
        // pose before the WebXR animation loop can deliver visible frames. The old
        // order registered setAnimationLoop first, allowing one or more frames to
        // render while XRFrontStageRoot was still at its default/old world pose.
        this.xrFrameLoopRunning = false;
        this.xrEntryStartCommitted = false;
        this.hooks.onStart?.(requestedKind, session, Object.freeze({
            sessionRevision: this.sessionRevision,
            referenceSpaceRevision: this.referenceSpaceRevision,
            referenceSpaceType: this.referenceSpaceType,
            sessionMode: this.requestedSessionMode,
            environmentBlendMode: this.environmentBlendMode,
            passthroughState: this.passthroughState,
        }));
        this.xrEntryStartCommitted = true;
        this.xrFrameLoopRunning = true;
        this.renderer.setAnimationLoop((time, frame) => {
            if (!this.xrFrameLoopRunning || !this.xrEntryStartCommitted)
                return;
            try {
                if (!this.renderer.xr.isPresenting)
                    return;
            }
            catch { }
            if (!this.activeReferenceSpace)
                this.attachReferenceSpaceResetListener();
            frameLoop(time, frame);
        });
        return session;
    }
    async exit() {
        const session = this.session;
        if (!session)
            return;
        try {
            await session.end();
        }
        catch {
            // Some WebXR runtimes can reject session.end() during interrupted exits.
            // Force the same cleanup path so the adapter cannot retain a stale session.
            try {
                this.activeEndHandler?.();
            }
            catch {
                try {
                    this.hooks.onBeforeEndCleanup?.('exit-error');
                }
                catch { }
                this.detachXRSessionVisibilityListener(session);
                this.detachReferenceSpaceResetListener();
                this.stopXRFrameLoop('exit-error');
                this.session = null;
                this.activeKind = null;
                this.activeEndHandler = null;
                try {
                    this.renderer.xr.enabled = false;
                }
                catch { }
                try {
                    this.hooks.onEnd?.();
                }
                catch { }
            }
        }
    }
    applyFoveationPolicy() {
        try {
            this.renderer.xr.setFoveation(XR_FOVEATION_POLICY);
        }
        catch {
            // Older/non-supporting runtimes may not expose a writable projection-layer
            // foveation property. Session startup must remain functional in that case.
        }
    }
    attachXRSessionVisibilityListener(session) {
        this.detachXRSessionVisibilityListener(session);
        const attachedSessionRevision = this.sessionRevision;
        this.sessionVisibilityHandler = () => {
            const visibilityState = String(session.visibilityState ?? "visible");
            // Meta trusted-UI transitions can rebuild or reconfigure the projection
            // surface. Reassert the production full-resolution policy every time the
            // session returns through a visibility transition.
            this.applyFoveationPolicy();
            if (isXRSessionInterruptedVisibilityState(visibilityState)) {
                try {
                    this.hooks.onBeforeEndCleanup?.('visibility-hidden');
                }
                catch { }
            }
            this.hooks.onVisibilityChange?.(visibilityState, session, Object.freeze({
                sessionRevision: attachedSessionRevision,
                referenceSpaceRevision: this.referenceSpaceRevision,
                referenceSpaceType: this.referenceSpaceType,
            }));
        };
        try {
            session.addEventListener("visibilitychange", this.sessionVisibilityHandler);
        }
        catch { }
    }
    detachXRSessionVisibilityListener(session = this.session) {
        if (!session || !this.sessionVisibilityHandler)
            return;
        try {
            session.removeEventListener("visibilitychange", this.sessionVisibilityHandler);
        }
        catch { }
        this.sessionVisibilityHandler = null;
    }
    attachReferenceSpaceResetListener() {
        const referenceSpace = (() => {
            try {
                return this.renderer.xr.getReferenceSpace?.() ?? null;
            }
            catch {
                return null;
            }
        })();
        if (!referenceSpace || referenceSpace === this.activeReferenceSpace)
            return;
        this.detachReferenceSpaceResetListener();
        this.referenceSpaceRevision += 1;
        const attachedSessionRevision = this.sessionRevision;
        const attachedReferenceSpaceRevision = this.referenceSpaceRevision;
        this.referenceSpaceResetHandler = (event) => {
            try {
                this.hooks.onBeforeEndCleanup?.('reference-space-reset');
            }
            catch { }
            const detail = Object.freeze({
                sessionRevision: attachedSessionRevision,
                referenceSpaceRevision: attachedReferenceSpaceRevision,
                resetRevision: ++this.referenceSpaceResetRevision,
                referenceSpaceType: this.referenceSpaceType,
                transform: event?.transform ?? null,
            });
            this.hooks.onReferenceSpaceReset?.(event, referenceSpace, detail);
        };
        this.activeReferenceSpace = referenceSpace;
        try {
            referenceSpace.addEventListener("reset", this.referenceSpaceResetHandler);
        }
        catch {
            this.activeReferenceSpace = null;
            this.referenceSpaceResetHandler = null;
        }
    }
    detachReferenceSpaceResetListener() {
        if (!this.activeReferenceSpace || !this.referenceSpaceResetHandler) {
            this.activeReferenceSpace = null;
            this.referenceSpaceResetHandler = null;
            return;
        }
        try {
            this.activeReferenceSpace.removeEventListener("reset", this.referenceSpaceResetHandler);
        }
        catch { }
        this.activeReferenceSpace = null;
        this.referenceSpaceResetHandler = null;
    }
    buildSessionChoices(kind) {
        // Pass 29: AR and VR share the same floor model. Both prefer "local-floor"
        // so that y=0 means the actual floor in both modes. This eliminates the
        // ~1.6m elevation that AR previously had when forced to "local" reference
        // space (where y=0 is at headset-start height, not at the floor).
        // AR-specific session features (hit-test, anchors, plane-detection) are
        // still requested as optional alongside local-floor; "local" remains a
        // last-resort fallback for headsets that cannot deliver local-floor.
        if (kind === "ar") {
            return [
                {
                    referenceSpaceType: "local-floor",
                    sessionInit: {
                        requiredFeatures: ["local-floor"],
                        optionalFeatures: ["local", "bounded-floor", "hit-test", "hand-tracking", "tracked-sources", "anchors", "plane-detection", "layers"],
                    },
                },
                {
                    referenceSpaceType: "local",
                    sessionInit: {
                        requiredFeatures: ["local"],
                        optionalFeatures: ["local-floor", "bounded-floor", "hit-test", "hand-tracking", "tracked-sources", "anchors", "plane-detection", "layers"],
                    },
                },
            ];
        }
        return [
            {
                referenceSpaceType: "local-floor",
                sessionInit: {
                    requiredFeatures: ["local-floor"],
                    optionalFeatures: ["bounded-floor", "hand-tracking", "tracked-sources", "layers", "local"],
                },
            },
            {
                referenceSpaceType: "local",
                sessionInit: {
                    requiredFeatures: ["local"],
                    optionalFeatures: ["local-floor", "bounded-floor", "hand-tracking", "tracked-sources", "layers"],
                },
            },
        ];
    }
}
