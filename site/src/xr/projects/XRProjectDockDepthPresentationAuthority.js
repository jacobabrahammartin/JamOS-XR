import { XR_PROJECT_DOCK_DEPTH_STATE_MATRIX, XR_PROJECT_VIDEO_LAYER_OWNERSHIP, resolveXRProjectDockHoverOccupancy, } from "./XRProjectDockDepthStateModel.js";
const LABEL_FRONT_RENDER_ORDER_FLOOR = 2440;
const DOCK_FRONT_RENDER_ORDER_FLOOR = LABEL_FRONT_RENDER_ORDER_FLOOR + 10;
// The default Projects video scale control may render up to +165 above the
// media surface (160 presentation gap + model offset). Keep the label safely
// beyond that shared/default media cohort, then render the icon one lane later.
// This ordering is deliberate: a visible label contains an opaque inner-fill
// panel and must never be allowed to repaint a magnified icon merely because
// the label became active. Maximized video phases still restore authored dock
// depth through the existing video-owned state.
const LABEL_FRONT_RENDER_ORDER_GAP_ABOVE_SHARED_MEDIA = 192;
const DOCK_FRONT_RENDER_ORDER_GAP_ABOVE_LABEL = 10;
const HOVER_SOURCE_COMMANDS = Object.freeze({
    enter: (sources, sourceKey) => {
        sources.add(sourceKey);
    },
    leave: (sources, sourceKey) => {
        sources.delete(sourceKey);
    },
});
function captureRootDepthBinding(token, root) {
    const meshes = [];
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh)
            return;
        const materials = (Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material]).map((material) => Object.freeze({
            material,
            authoredDepthTest: material.depthTest,
            authoredDepthWrite: material.depthWrite,
            authoredTransparent: material.transparent,
        }));
        meshes.push(Object.freeze({
            mesh,
            authoredRenderOrder: mesh.renderOrder,
            materials: Object.freeze(materials),
        }));
    });
    return Object.freeze({ token, root, meshes: Object.freeze(meshes) });
}
function applyAuthoredDepth(binding) {
    for (const meshBinding of binding.meshes) {
        meshBinding.mesh.renderOrder = meshBinding.authoredRenderOrder;
        meshBinding.mesh.userData.jamosXRProjectsDockDepthState = "authored";
        for (const materialBinding of meshBinding.materials) {
            materialBinding.material.depthTest = materialBinding.authoredDepthTest;
            materialBinding.material.depthWrite = materialBinding.authoredDepthWrite;
            materialBinding.material.transparent = materialBinding.authoredTransparent;
        }
    }
}
function applyDockFrontDepth(binding, renderOrders) {
    const isLabel = binding.root.userData.jamosXRProjectsDockLabel === true;
    const frontOrder = isLabel ? renderOrders.label : renderOrders.dock;
    for (const meshBinding of binding.meshes) {
        meshBinding.mesh.renderOrder = Math.max(meshBinding.authoredRenderOrder, frontOrder);
        meshBinding.mesh.userData.jamosXRProjectsDockDepthState = "dock-front-hover";
        meshBinding.mesh.userData.jamosXRProjectsDockTransparentLane = isLabel ? "label" : "icon";
        for (const materialBinding of meshBinding.materials) {
            materialBinding.material.depthTest = false;
            materialBinding.material.depthWrite = false;
            // Labels fade by using material.transparent=true, while the authored
            // side-logo materials are opaque. Three.js renders opaque objects before
            // transparent objects regardless of numeric renderOrder. Move dock icons
            // into the transparent list only for this overlay state so the explicit
            // label-before-icon renderOrder is authoritative. Opacity remains 1.
            if (!isLabel)
                materialBinding.material.transparent = true;
        }
    }
}
function applyDepthState(binding, state, renderOrders) {
    if (state === "dock-front-hover") {
        applyDockFrontDepth(binding, renderOrders);
        return;
    }
    applyAuthoredDepth(binding);
}
export class XRProjectDockDepthPresentationAuthority {
    requestFiniteFrameWork;
    hoverSources = new Set();
    roots = new Map();
    sharedMediaSurface = null;
    videoOwnership = "shared";
    currentState = "authored";
    mutationRevision = 0;
    disposedState = "active";
    constructor(requestFiniteFrameWork) {
        this.requestFiniteFrameWork = requestFiniteFrameWork;
    }
    registerRoot(token, root) {
        this.unregisterRoot(token, "register-replaces-existing-root");
        const binding = captureRootDepthBinding(token, root);
        this.roots.set(token, binding);
        this.applyBindingState(binding);
        return () => this.unregisterRoot(token, "registration-release");
    }
    unregisterRoot(token, reason) {
        const binding = this.roots.get(token);
        if (!binding)
            return;
        applyAuthoredDepth(binding);
        this.roots.delete(token);
        this.requestFiniteFrameWork(`projects-dock-depth-root-release:${token}:${reason}`);
    }
    presentHover(command) {
        HOVER_SOURCE_COMMANDS[command.phase](this.hoverSources, command.sourceKey);
        this.scheduleCommit(`hover:${command.phase}:${command.sourceKey}`);
    }
    clearHoverSources(reason) {
        this.hoverSources.clear();
        this.scheduleCommit(`hover-clear:${reason}`);
    }
    presentSharedMediaSurface(mediaSurface, reason = "shared-media-surface") {
        const next = mediaSurface?.isObject3D === true ? mediaSurface : null;
        const changed = this.sharedMediaSurface !== next;
        this.sharedMediaSurface = next;
        const shouldRefreshFrontState = this.currentState === "dock-front-hover";
        if (shouldRefreshFrontState) {
            for (const binding of this.roots.values())
                this.applyBindingState(binding);
        }
        if (changed || shouldRefreshFrontState)
            this.requestFiniteFrameWork(`projects-dock-depth-media-surface:${reason}`);
    }
    presentVideoPhase(phase, reason) {
        this.videoOwnership = XR_PROJECT_VIDEO_LAYER_OWNERSHIP[phase];
        this.scheduleCommit(`video:${phase}:${reason}`);
    }
    dispose(reason = "dispose") {
        if (this.disposedState === "disposed")
            return;
        this.mutationRevision += 1;
        this.hoverSources.clear();
        for (const binding of this.roots.values())
            applyAuthoredDepth(binding);
        this.roots.clear();
        this.sharedMediaSurface = null;
        this.currentState = "authored";
        this.videoOwnership = "shared";
        this.disposedState = "disposed";
        this.requestFiniteFrameWork(`projects-dock-depth-dispose:${reason}`);
    }
    getReport() {
        const renderOrders = this.resolveFrontRenderOrders();
        return Object.freeze({
            role: "XRProjectDockDepthPresentationAuthority",
            state: this.currentState,
            videoOwnership: this.videoOwnership,
            hoverOccupancy: resolveXRProjectDockHoverOccupancy(this.hoverSources.size),
            hoverSources: Object.freeze([...this.hoverSources]),
            rootCount: this.roots.size,
            rootTokens: Object.freeze([...this.roots.keys()]),
            sharedMediaSurface: this.sharedMediaSurface?.name ?? null,
            sharedMediaRenderOrder: Number.isFinite(Number(this.sharedMediaSurface?.renderOrder))
                ? Number(this.sharedMediaSurface.renderOrder)
                : null,
            dockFrontRenderOrder: renderOrders.dock,
            labelFrontRenderOrder: renderOrders.label,
            defaultVideoFrontPolicy: "shared-media-and-controls -> active-label -> dock-icon; maximized-video-restores-authored-dock-depth",
            labelOcclusionPolicy: "active-label-renders-before-dock-icon-so-opaque-label-fill-cannot-overpaint-icon",
            dockFrontRenderListPolicy: "dock-icons-temporarily-join-transparent-list-at-opacity-1-so-label-before-icon-renderOrder-is-enforceable",
            raycastPolicy: "untouched",
            disposedState: this.disposedState,
        });
    }
    resolveFrontRenderOrders() {
        const mediaRenderOrder = Number(this.sharedMediaSurface?.renderOrder);
        const sharedMediaLabelOrder = Number.isFinite(mediaRenderOrder)
            ? mediaRenderOrder + LABEL_FRONT_RENDER_ORDER_GAP_ABOVE_SHARED_MEDIA
            : Number.NEGATIVE_INFINITY;
        const label = Math.max(LABEL_FRONT_RENDER_ORDER_FLOOR, sharedMediaLabelOrder);
        const dock = Math.max(DOCK_FRONT_RENDER_ORDER_FLOOR, label + DOCK_FRONT_RENDER_ORDER_GAP_ABOVE_LABEL);
        return Object.freeze({ dock, label });
    }
    applyBindingState(binding) {
        applyDepthState(binding, this.currentState, this.resolveFrontRenderOrders());
    }
    scheduleCommit(reason) {
        this.mutationRevision += 1;
        const scheduledRevision = this.mutationRevision;
        queueMicrotask(() => {
            if (scheduledRevision !== this.mutationRevision)
                return;
            this.commitResolvedState(reason);
        });
    }
    commitResolvedState(reason) {
        const occupancy = resolveXRProjectDockHoverOccupancy(this.hoverSources.size);
        const nextState = XR_PROJECT_DOCK_DEPTH_STATE_MATRIX[this.videoOwnership][occupancy];
        if (nextState === this.currentState)
            return;
        this.currentState = nextState;
        for (const binding of this.roots.values())
            this.applyBindingState(binding);
        this.requestFiniteFrameWork(`projects-dock-depth:${nextState}:${reason}`);
    }
}
export default XRProjectDockDepthPresentationAuthority;
