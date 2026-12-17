import * as THREE from "three";
import { resolveXRSectionVisualRoute } from "./XRSceneVisualRouteResolver.js";
/**
 * Owns only the immersive middle-depth Skills/Section visual atmosphere.
 *
 * Front-stage XR UI, far box-art billboards, and environment/floor systems stay
 * owned by their existing presenters. This manager keeps SectionVisualsSystem
 * and SkillsBackdropSystem behind front-stage UI but in front of the far box-art
 * horizon, without coupling them to xrBackdropRuntime visibility.
 */
export class XRSceneVisualsManager {
    sectionVisuals;
    skillsBackdrop;
    resolveWorldPosition;
    getStageQuaternion;
    tmpWorldPosition = new THREE.Vector3();
    // ★ PERF: reused scratch stage objects — avoids allocating a setXRStage literal for the
    // section + skills layers on every non-home immersive frame. setXRStage copies the fields
    // into the system's own xrStage synchronously and never retains the object (verified).
    _sectionStageScratch = { depth: 0, height: 0, followStrength: 3.6 };
    _skillsStageScratch = { depth: 0, height: 0, followStrength: 3.2 };
    lastSkillsVisualKey = null;
    lastDiagnostics = {
        actualRoute: "home",
        sectionVisualRoute: "home",
        sectionActive: false,
        skillsActive: false,
        activeCardIndex: null,
        activeCardLabel: null,
    };
    constructor(options) {
        this.sectionVisuals = options.sectionVisuals;
        this.skillsBackdrop = options.skillsBackdrop;
        this.resolveWorldPosition = options.resolveWorldPosition;
        this.getStageQuaternion = options.getStageQuaternion;
    }
    updateSystems(systems) {
        if ("sectionVisuals" in systems)
            this.sectionVisuals = systems.sectionVisuals ?? null;
        if ("skillsBackdrop" in systems)
            this.skillsBackdrop = systems.skillsBackdrop ?? null;
    }
    update(state) {
        const enabled = state.enabled !== false;
        const rawRoute = String(state.route || "home").trim().toLowerCase().replace(/^#?\/?/, "");
        const normalizedRoute = rawRoute.split(":")[0];
        const route = normalizedRoute === "about" || normalizedRoute === "projects"
            || normalizedRoute === "skills" || normalizedRoute === "contact" || normalizedRoute === "settings"
            ? normalizedRoute
            : "home";
        const sectionVisualRoute = resolveXRSectionVisualRoute(state);
        const mode = state.mode === "ar" ? "ar" : "vr";
        const sectionActive = enabled && route !== "skills";
        const skillsActive = enabled && route === "skills";
        this.lastDiagnostics = {
            actualRoute: route,
            sectionVisualRoute,
            sectionActive,
            skillsActive,
            activeCardIndex: Number.isFinite(state.activeCardIndex) ? Number(state.activeCardIndex) : null,
            activeCardLabel: String(state.activeCardLabel || "").trim() || null,
        };
        const contentDepth = this.safePositive(state.contentDepth, 2.8);
        const backdropDepth = Math.max(contentDepth + 1.25, this.safePositive(state.backdropDepth, contentDepth + 5.5));
        const depthSpan = Math.max(1.0, backdropDepth - contentDepth);
        const sceneBaseDepth = THREE.MathUtils.clamp(contentDepth + depthSpan * 0.48, contentDepth + 1.35, backdropDepth - 1.05);
        const sceneBaseY = THREE.MathUtils.clamp(this.safeNumber(state.backdropY, 2.35) - 1.6, -1.2, 2.4);
        if (this.sectionVisuals) {
            this.sectionVisuals.setMode(mode);
            this.sectionVisuals.setLayerMode("world");
            this.sectionVisuals.setRoute(sectionVisualRoute);
            this.sectionVisuals.setEnabled(sectionActive);
            this._sectionStageScratch.depth = sceneBaseDepth;
            this._sectionStageScratch.height = sceneBaseY;
            this._sectionStageScratch.followStrength = 3.6;
            this.sectionVisuals.setXRStage(this._sectionStageScratch);
            this.hardenLayer(this.sectionVisuals.root, sceneBaseY, -sceneBaseDepth, -48, mode);
        }
        if (this.skillsBackdrop) {
            this.skillsBackdrop.setMode(mode);
            this.skillsBackdrop.setLayerMode("world");
            this.skillsBackdrop.setEnabled(skillsActive);
            const nextSkillsVisualKey = skillsActive
                ? (String(state.activeCardLabel || state.activeCardId || "").trim() || null)
                : null;
            if (nextSkillsVisualKey !== this.lastSkillsVisualKey) {
                this.skillsBackdrop.setSkillSelected(nextSkillsVisualKey);
                this.lastSkillsVisualKey = nextSkillsVisualKey;
            }
            const skillsDepth = Math.max(contentDepth + 1.2, sceneBaseDepth - 0.25);
            this._skillsStageScratch.depth = skillsDepth;
            this._skillsStageScratch.height = sceneBaseY - 0.08;
            this._skillsStageScratch.followStrength = 3.2;
            this.skillsBackdrop.setXRStage(this._skillsStageScratch);
            this.hardenLayer(this.skillsBackdrop.root, sceneBaseY - 0.08, -skillsDepth, -46, mode);
        }
    }
    getDiagnostics() {
        return { ...this.lastDiagnostics };
    }
    hardenLayer(root, localY, localZ, renderOrder, _mode) {
        if (!root)
            return;
        const worldPosition = this.resolveWorldPosition
            ? this.resolveWorldPosition(0, localY, localZ, this.tmpWorldPosition)
            : this.tmpWorldPosition.set(0, localY, localZ);
        let transformChanged = false;
        if (root.position.distanceToSquared(worldPosition) > 0.000001) {
            root.position.copy(worldPosition);
            transformChanged = true;
        }
        const stageQuaternion = this.getStageQuaternion?.() ?? null;
        if (stageQuaternion && Math.abs(root.quaternion.dot(stageQuaternion)) < 0.999999) {
            root.quaternion.copy(stageQuaternion);
            transformChanged = true;
        }
        if (root.renderOrder !== renderOrder)
            root.renderOrder = renderOrder;
        if (transformChanged)
            root.updateMatrixWorld(false);
        // PASS69.136: this manager owns placement only. Visual effects keep their
        // own stable unlit shaders; authored UI is owned by the central authority.
        // No periodic traversal or material mutation is permitted here.
    }
    safePositive(value, fallback) {
        return Number.isFinite(value) ? Math.max(0.01, Number(value)) : fallback;
    }
    safeNumber(value, fallback) {
        return Number.isFinite(value) ? Number(value) : fallback;
    }
}
