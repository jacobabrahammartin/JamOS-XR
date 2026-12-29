import * as THREE from "three";
import { HomeCardGraphicSlot } from '../home/HomeCardGraphics.js';
import { homeCardPreferences, resolveHomeGraphicBounds, resolveHomeCardIdentity } from '../home/HomeCardPreferences.js';
import { XR_IMMERSIVE_RAIL_SPACING_BASELINE, XR_IMMERSIVE_RAIL_SPACING_MAX, XR_IMMERSIVE_RAIL_SPACING_MIN, XR_IMMERSIVE_RAIL_SPACING_STEP, XR_IMMERSIVE_GRID_GAP_X_BASELINE, XR_IMMERSIVE_GRID_GAP_Y_BASELINE, } from '../XRLayoutRuntime.js';
import { createGLTFLoader, preloadDracoDecoder } from "../gltf/createGLTFLoader.js";
import { loadGLTFWithJamOSAssetFallback } from "../AssetUrlResolver.js";
import { detachXRInteractionTarget, replaceXRInteractionTargetGroup, XR_INTERACTION_LAYER, } from '../XRInteractionTargets.js';
import { markXRRouteCardAuthority, resolveRouteCardDimensionFamily } from './surfaces/XRFrontStagePanelAuthority.js';
import { sharedXRSectionSpotlightStateAuthority } from './XRSectionSpotlightStateAuthority.js';
import { XRSpotlightScaleModeController, } from './XRSpotlightScaleModeController.js';
import { XRSpotlightRailGapModeController, } from './XRSpotlightRailGapModeController.js';
import { sharedXRSectionNavigationAuthority, } from './navigation/XRSectionNavigationAuthority.js';
import { XRProjectDockPresenter, XR_PROJECTS_DOCK_ASSET_ROOT_NAME, XR_PROJECTS_DOCK_ROOT_NAME, XR_PROJECTS_DOCK_FOLDER_ICON_ROOT_NAME, XR_PROJECTS_DOCK_FOLDER_ICON_TRIGGER_NAME, } from './projects/XRProjectDockPresenter.js';
import { XRProjectFolderPresenter, XR_PROJECTS_FOLDER_ASSET_ROOT_NAME, XR_PROJECTS_FOLDER_RIG_ROOT_NAME, XR_PROJECTS_FOLDER_MASTER_HINGE_NAME, XR_PROJECTS_FOLDER_MOVING_ASSEMBLY_NAME, XR_PROJECTS_FOLDER_STATIC_BACK_NAME, } from './projects/XRProjectFolderPresenter.js';
import { XRProjectMediaSurfacePresenter } from './projects/XRProjectMediaSurfacePresenter.js';
import { XRProjectTheaterModeAtmosphere } from './projects/XRProjectTheaterModeAtmosphere.js';
import { XRProjectVideoMorphScaleController, } from './projects/XRProjectVideoMorphScaleController.js';
import { resolveXRProjectVideoAsset } from './projects/XRProjectVideoAssetRegistry.js';
import { XRProjectVideoPlaybackAuthority } from './projects/XRProjectVideoPlaybackAuthority.js';
import { XRProjectElevatorAuthority } from '../XRProjectElevatorAuthority.js';
import { XRProjectsSectionMeshTypefaceGlyphCache } from './projects/text/XRProjectsSectionMeshTypefaceGlyphCache.js';
import { XRBlackBoxProjects3DTextSystem } from './projects/text/XRBlackBoxProjects3DTextSystem.js';
import { XRFolderProjects3DTextSystem } from './projects/text/XRFolderProjects3DTextSystem.js';
import { XRCardSpotlightTextExtrusionPresenter } from './text/XRCardSpotlightTextExtrusionPresenter.js';
import { XRAdvancedCardRouteTransitionPresenter, } from './transitions/XRAdvancedCardRouteTransitionPresenter.js';
import { sharedXRImmersiveCardRailTextOcclusionAuthority } from './text/XRImmersiveCardRailTextOcclusionAuthority.js';
import { applyXRBakedUILuminanceToRoot, unregisterXRBakedUILuminanceRoot } from './assets/JamOSXRBakedUILuminanceAuthority.js';
import { publishJamOSXRSemanticSoundEvent } from './audio/JamOSXRSemanticSoundEvents.js';
import { buildXRGridTopology, getXRGridNeighbor, resolveXRGridRollingViewportWindow, } from './XRGridNavigationTopology.js';
import { XR_SECTION_TEXT_GLASS_SURFACE_EPSILON_Z, XR_SECTION_TEXT_GLASS_SURFACE_NAME, isXRSectionTextGlassSurface, resolveXRSectionTextGlassSurfaceAnchor, } from './layout/XRSectionTextGlassSurfaceAnchor.js';
import { XRImmersiveCardRailAquaGlassAuthority } from './XRImmersiveCardRailAquaGlassAuthority.js';
import { XRCardRailAccessibilityAccentAuthority } from './XRCardRailAccessibilityAccentAuthority.js';
import { XR_RESOURCE_ADMISSION_LANE, XR_RESOURCE_ADMISSION_STAGE } from './resources/XRResourceAdmissionAuthority.js';
// PASS69.148 — Zenith Spotlight Index Authority.
// The immutable atlas is authored once at module initialization. Navigation
// never rebuilds section arrays, reconstructs names, traverses the scene, or
// coerces an invalid index to card zero.
export const XR_SECTION_ORDER = [
    'home',
    'projects',
    'about',
    'skills',
    'contact',
    'systems',
];
function createSectionAtlas(sectionId, ordinal, source) {
    const entries = source.map(([itemId, cardName, sourceIndex], index) => Object.freeze({
        sectionId,
        index,
        itemId,
        cardName,
        actionId: `${sectionId}:card:${index}:select`,
        sourceIndex,
    }));
    return Object.freeze({
        sectionId,
        ordinal,
        cardCount: entries.length,
        entries: Object.freeze(entries),
    });
}
export const XR_INDEX_ATLAS = Object.freeze({
    home: createSectionAtlas('home', 0, [
        ['home-0-about-me', 'About Me', 0],
        ['home-1-projects', 'Projects', 1],
        ['home-2-skills', 'Skills', 2],
        ['home-3-contact', 'Contact', 3],
        ['home-4-settings', 'Settings', 4],
    ]),
    projects: createSectionAtlas('projects', 1, [
        ['projects-0-general-project-showreel', 'General Project Showreel', 0],
        ['projects-1-arturnia', 'Arturnia', 1],
        ['projects-2-cube-vortex-experiments', 'Cube Vortex Experiments', 2],
        ['projects-3-j-a-m-os-xr', 'J.A.M OS XR', 3],
        ['projects-4-m-r-roboto', 'M.R. Roboto', 4],
        ['projects-5-ftpxr', 'FTPXR', 5],
        ['projects-6-comptia-xr', 'CompTIA XR', 6],
        ['projects-7-anti-gravity-bowling', 'Anti-Gravity Bowling', 7],
        ['projects-8-laser-eyes-xr', 'Laser Eyes XR', 8],
        ['projects-9-more', 'More', 9],
    ]),
    about: createSectionAtlas('about', 2, [
        ['about-0-who-i-am', 'Who I Am', 0],
        ['about-1-how-i-work', 'How I Work', 1],
        ['about-2-pipeline', 'Pipeline', 2],
        ['about-3-xr-stack', 'XR Stack', 3],
    ]),
    skills: createSectionAtlas('skills', 3, [
        ['skills-0-unity-c', 'Unity / C#', 0],
        ['skills-1-three-js-typescript', 'Three.js / TypeScript', 1],
        ['skills-2-shaders', 'Shaders', 2],
        ['skills-3-ux-systems', 'UX / Systems', 3],
        ['skills-4-3d-modeling-blender', '3D Modeling • Blender', 4],
        ['skills-5-3d-modeling-nomad-sculpt', '3D Modeling • Nomad Sculpt', 5],
    ]),
    contact: createSectionAtlas('contact', 4, [
        ['contact-0-email', 'Email', 0],
        ['contact-1-linkedin', 'LinkedIn', 1],
        ['contact-2-github', 'GitHub', 2],
        ['contact-3-portfolio-ver-1-5', 'Portfolio Ver 1.5', 3],
    ]),
    systems: createSectionAtlas('systems', 5, [
        ['settings-0-os-settings', 'OS Settings', 0],
        ['settings-1-accessibility', 'Accessibility', 1],
        ['settings-2-system-overview', 'System Overview', 2],
    ]),
});
const XR_SECTION_ROUTE_KEY = Object.freeze({
    home: 'home',
    projects: 'projects',
    about: 'about',
    skills: 'skills',
    contact: 'contact',
    systems: 'settings',
});
function resolveXRSectionId(value) {
    const key = String(value ?? '').trim().toLowerCase().replace(/^#?\/?/, '');
    if (key === 'home' || key === 'root' || key === 'main')
        return 'home';
    if (key === 'projects' || key === 'all-projects' || key === 'allprojects' || key.startsWith('projects-') || key.startsWith('project-'))
        return 'projects';
    if (key === 'about' || key === 'about-me')
        return 'about';
    if (key === 'skills')
        return 'skills';
    if (key === 'contact')
        return 'contact';
    if (key === 'settings' || key === 'systems' || key === 'system' || key === 'system-overview' || key === 'accessibility' || key === 'xr-settings')
        return 'systems';
    return null;
}
function validateAtlasIndex(atlas, value) {
    if (!Number.isInteger(value))
        return { kind: 'rejected-invalid-number', receivedValue: value };
    const index = value;
    if (index < 0 || index >= atlas.cardCount) {
        return {
            kind: 'rejected-out-of-range',
            sectionId: atlas.sectionId,
            requestedIndex: index,
            cardCount: atlas.cardCount,
        };
    }
    return index;
}
function validateLiveItemIndex(sectionId, itemCount, value) {
    if (!Number.isInteger(value))
        return { kind: 'rejected-invalid-number', receivedValue: value };
    const index = value;
    const cardCount = Math.max(0, Math.trunc(itemCount));
    if (index < 0 || index >= cardCount) {
        return {
            kind: 'rejected-out-of-range',
            sectionId,
            requestedIndex: index,
            cardCount,
        };
    }
    return index;
}
function smoothSpotlightTransition(value) {
    const t = Math.min(1, Math.max(0, value));
    return t * t * (3 - 2 * t);
}
class XRSpotlightIndexAuthority {
    atlas;
    durationMs;
    callbacks;
    settledBySection = new Int16Array(XR_SECTION_ORDER.length);
    uninitializedPhase = { kind: 'uninitialized' };
    settledPhase = {
        kind: 'settled', sectionId: 'home', index: -1, destinationIndex: -1, revision: 0,
    };
    transitioningPhase = {
        kind: 'transitioning', sectionId: 'home', fromIndex: -1, toIndex: -1, destinationIndex: -1,
        startedAtMs: 0, durationMs: 0, source: 'route-entry', traversal: 'sequential-rail', revision: 0,
    };
    projectsClosePhase = {
        kind: 'projects-close-first', sectionId: 'projects', fromIndex: -1, destinationIndex: -1,
        transactionId: 0, source: 'route-entry', traversal: 'sequential-rail', revision: 0,
    };
    departedEvent = {
        kind: 'card-has-been-indexed', sectionId: 'home', index: -1, itemId: '', departedRevision: 0,
        nextIndex: -1, source: 'route-entry',
    };
    enteredEvent = {
        kind: 'card-indexing', sectionId: 'home', index: -1, itemId: '', enteredRevision: 0,
        previousIndex: -1, source: 'route-entry',
    };
    phase = this.uninitializedPhase;
    transactionId = 0;
    lastEntryPublishedRevision = -1;
    constructor(atlas, durationMs, callbacks) {
        this.atlas = atlas;
        this.durationMs = durationMs;
        this.callbacks = callbacks;
        this.settledBySection.fill(-1);
    }
    getPhase() { return this.phase; }
    getSectionId() {
        if (this.phase.kind === 'uninitialized')
            throw new Error('Spotlight section requested before explicit entry');
        return this.phase.sectionId;
    }
    getSettledIndex() {
        switch (this.phase.kind) {
            case 'settled': return this.phase.index;
            case 'transitioning': return this.phase.fromIndex;
            case 'projects-close-first': return this.phase.fromIndex;
            case 'uninitialized': throw new Error('Spotlight index requested before explicit entry');
        }
    }
    getDestinationIndex() {
        switch (this.phase.kind) {
            case 'settled': return this.phase.destinationIndex;
            case 'transitioning': return this.phase.destinationIndex;
            case 'projects-close-first': return this.phase.destinationIndex;
            case 'uninitialized': throw new Error('Spotlight destination requested before explicit entry');
        }
    }
    isTransitioning() { return this.phase.kind === 'transitioning'; }
    getStoredIndex(sectionId) {
        const value = this.settledBySection[this.atlas[sectionId].ordinal];
        return value >= 0 ? value : null;
    }
    dispatch(command, nowMs) {
        switch (command.kind) {
            case 'enter-initial-home': return this.enterSection('home', 0);
            case 'enter-section-from-home': return this.enterSection(command.sectionId, 0);
            case 'resume-section': return this.resumeSection(command.sectionId);
            case 'replace-active-section-card-set': return this.enterSection(command.sectionId, command.index);
            case 'presenter-handoff': return this.enterSection(command.sectionId, command.index);
            case 'step-next': return this.requestStep(1, command.source, nowMs);
            case 'step-previous': return this.requestStep(-1, command.source, nowMs);
            case 'request-index': return this.requestIndex(command.index, command.source, nowMs, 'sequential-rail');
            case 'request-grid-card': return this.requestIndex(command.index, command.source, nowMs, command.traversal);
        }
    }
    publishEntrySettlement(previousIndex, source) {
        const phase = this.phase;
        if (phase.kind !== 'settled')
            throw new Error('Entry settlement publication requires a settled phase');
        if (phase.revision === this.lastEntryPublishedRevision)
            return;
        this.lastEntryPublishedRevision = phase.revision;
        this.emitEntered(phase.sectionId, phase.index, phase.revision, previousIndex, source);
    }
    deferProjectsClose(destinationIndex, source, traversal = 'sequential-rail') {
        const phase = this.phase;
        if (phase.kind === 'uninitialized')
            return { kind: 'rejected-uninitialized' };
        if (phase.sectionId !== 'projects')
            return { kind: 'rejected-transition-in-progress', fromIndex: this.getSettledIndex(), toIndex: this.getSettledIndex() };
        const validated = validateAtlasIndex(this.atlas.projects, destinationIndex);
        if (typeof validated !== 'number')
            return validated;
        this.projectsClosePhase.fromIndex = this.getSettledIndex();
        this.projectsClosePhase.destinationIndex = validated;
        this.projectsClosePhase.transactionId = ++this.transactionId;
        this.projectsClosePhase.source = source;
        this.projectsClosePhase.traversal = traversal;
        this.projectsClosePhase.revision = this.getRevision();
        this.phase = this.projectsClosePhase;
        return {
            kind: 'deferred-projects-close',
            fromIndex: this.projectsClosePhase.fromIndex,
            destinationIndex: validated,
            transactionId: this.projectsClosePhase.transactionId,
        };
    }
    completeProjectsClose(transactionId, nowMs) {
        const phase = this.phase;
        if (phase.kind !== 'projects-close-first' || phase.transactionId !== transactionId) {
            return { kind: 'rejected-transition-in-progress', fromIndex: this.getSettledIndex(), toIndex: this.getSettledIndex() };
        }
        this.writeSettled('projects', phase.fromIndex, phase.destinationIndex, phase.revision);
        if (phase.fromIndex === phase.destinationIndex)
            return { kind: 'ignored-same-index', sectionId: 'projects', index: phase.fromIndex };
        this.beginNextIndexStep(this.settledPhase, phase.source, nowMs, phase.traversal);
        return { kind: 'accepted', sectionId: 'projects', destinationIndex: phase.destinationIndex };
    }
    update(nowMs) {
        if (this.phase.kind !== 'transitioning')
            return false;
        const transition = this.phase;
        if (nowMs - transition.startedAtMs < transition.durationMs)
            return true;
        const source = transition.source;
        this.commitSettledIndex(transition);
        if (this.settledPhase.index !== this.settledPhase.destinationIndex) {
            this.beginNextIndexStep(this.settledPhase, source, nowMs, transition.traversal);
        }
        return this.phase.kind === 'transitioning';
    }
    resolveVisualIndex(nowMs) {
        switch (this.phase.kind) {
            case 'settled': return this.phase.index;
            case 'transitioning': {
                const elapsed = nowMs - this.phase.startedAtMs;
                const normalized = Math.min(elapsed / this.phase.durationMs, 1);
                return THREE.MathUtils.lerp(this.phase.fromIndex, this.phase.toIndex, smoothSpotlightTransition(normalized));
            }
            case 'projects-close-first': return this.phase.fromIndex;
            case 'uninitialized': throw new Error('Spotlight visual index requested before explicit entry');
        }
    }
    resolveTransitionProgress(nowMs) {
        if (this.phase.kind !== 'transitioning')
            return 1;
        const elapsed = Math.max(0, nowMs - this.phase.startedAtMs);
        const normalized = this.phase.durationMs <= 0 ? 1 : Math.min(elapsed / this.phase.durationMs, 1);
        return smoothSpotlightTransition(normalized);
    }
    enterSection(sectionId, index) {
        const atlas = this.atlas[sectionId];
        const validated = validateAtlasIndex(atlas, index);
        if (typeof validated !== 'number')
            return validated;
        const revision = this.getRevision() + 1;
        this.writeSettled(sectionId, validated, validated, revision);
        return { kind: 'accepted', sectionId, destinationIndex: validated };
    }
    resumeSection(sectionId) {
        const atlas = this.atlas[sectionId];
        const saved = this.settledBySection[atlas.ordinal];
        if (saved < 0)
            return { kind: 'rejected-section-not-initialized', sectionId };
        const validated = validateAtlasIndex(atlas, saved);
        if (typeof validated !== 'number')
            return validated;
        const revision = this.getRevision() + 1;
        this.writeSettled(sectionId, validated, validated, revision);
        return { kind: 'accepted', sectionId, destinationIndex: validated };
    }
    requestStep(direction, source, nowMs) {
        if (this.phase.kind === 'uninitialized')
            return { kind: 'rejected-uninitialized' };
        return this.requestIndex(this.getDestinationIndex() + direction, source, nowMs, 'sequential-rail');
    }
    requestIndex(value, source, nowMs, traversal) {
        if (this.phase.kind === 'uninitialized')
            return { kind: 'rejected-uninitialized' };
        const atlas = this.atlas[this.phase.sectionId];
        const validated = validateAtlasIndex(atlas, value);
        if (typeof validated !== 'number')
            return validated;
        if (this.phase.kind === 'projects-close-first') {
            if (source === 'rail-hover')
                return { kind: 'ignored-hover-during-motion', movingToIndex: this.phase.destinationIndex };
            this.phase.destinationIndex = validated;
            this.phase.traversal = traversal;
            return { kind: 'accepted', sectionId: this.phase.sectionId, destinationIndex: validated };
        }
        if (this.phase.kind === 'transitioning') {
            if (source === 'rail-hover')
                return { kind: 'ignored-hover-during-motion', movingToIndex: this.phase.toIndex };
            if (source === 'grid-hover' && traversal === 'direct-grid-hover') {
                // PASS69.340: direct hover is latest-target-wins. Rebase the active
                // transition instead of allowing the previous hover destination to
                // commit stale focus/accessibility side effects before the new card.
                if (validated === this.phase.fromIndex) {
                    this.writeSettled(this.phase.sectionId, validated, validated, this.phase.revision + 1);
                    return { kind: 'accepted', sectionId: this.settledPhase.sectionId, destinationIndex: validated };
                }
                this.transitioningPhase.sectionId = this.phase.sectionId;
                this.transitioningPhase.fromIndex = this.phase.fromIndex;
                this.transitioningPhase.toIndex = validated;
                this.transitioningPhase.destinationIndex = validated;
                this.transitioningPhase.startedAtMs = nowMs;
                this.transitioningPhase.durationMs = this.durationMs;
                this.transitioningPhase.source = source;
                this.transitioningPhase.traversal = traversal;
                this.transitioningPhase.revision = this.phase.revision;
                this.phase = this.transitioningPhase;
                return { kind: 'accepted', sectionId: this.phase.sectionId, destinationIndex: validated };
            }
            this.phase.destinationIndex = validated;
            this.phase.traversal = traversal;
            return { kind: 'accepted', sectionId: this.phase.sectionId, destinationIndex: validated };
        }
        if (validated === this.phase.index)
            return { kind: 'ignored-same-index', sectionId: this.phase.sectionId, index: validated };
        this.phase.destinationIndex = validated;
        this.beginNextIndexStep(this.phase, source, nowMs, traversal);
        return { kind: 'accepted', sectionId: this.phase.sectionId, destinationIndex: validated };
    }
    beginNextIndexStep(phase, source, nowMs, traversal) {
        const delta = phase.destinationIndex - phase.index;
        const direction = Math.sign(delta);
        if (direction !== -1 && direction !== 1)
            return;
        this.transitioningPhase.sectionId = phase.sectionId;
        this.transitioningPhase.fromIndex = phase.index;
        this.transitioningPhase.toIndex = traversal === 'sequential-rail'
            ? phase.index + direction
            : phase.destinationIndex;
        this.transitioningPhase.destinationIndex = phase.destinationIndex;
        this.transitioningPhase.startedAtMs = nowMs;
        this.transitioningPhase.durationMs = this.durationMs;
        this.transitioningPhase.source = source;
        this.transitioningPhase.traversal = traversal;
        this.transitioningPhase.revision = phase.revision;
        this.phase = this.transitioningPhase;
    }
    commitSettledIndex(transition) {
        this.emitDeparted(transition);
        const nextRevision = transition.revision + 1;
        this.writeSettled(transition.sectionId, transition.toIndex, transition.destinationIndex, nextRevision);
        this.emitEntered(transition.sectionId, transition.toIndex, nextRevision, transition.fromIndex, transition.source);
    }
    writeSettled(sectionId, index, destinationIndex, revision) {
        this.settledPhase.sectionId = sectionId;
        this.settledPhase.index = index;
        this.settledPhase.destinationIndex = destinationIndex;
        this.settledPhase.revision = revision;
        this.settledBySection[this.atlas[sectionId].ordinal] = index;
        this.phase = this.settledPhase;
    }
    emitDeparted(transition) {
        const entry = this.atlas[transition.sectionId].entries[transition.fromIndex];
        const event = this.departedEvent;
        event.sectionId = transition.sectionId;
        event.index = transition.fromIndex;
        event.itemId = entry.itemId;
        event.departedRevision = transition.revision;
        event.nextIndex = transition.toIndex;
        event.source = transition.source;
        this.callbacks.onCardDeparted(this.departedEvent);
    }
    emitEntered(sectionId, index, revision, previousIndex, source) {
        const entry = this.atlas[sectionId].entries[index];
        const event = this.enteredEvent;
        event.sectionId = sectionId;
        event.index = index;
        event.itemId = entry.itemId;
        event.enteredRevision = revision;
        event.previousIndex = previousIndex;
        event.source = source;
        this.callbacks.onCardEntered(this.enteredEvent);
    }
    getRevision() {
        switch (this.phase.kind) {
            case 'settled': return this.phase.revision;
            case 'transitioning': return this.phase.revision;
            case 'projects-close-first': return this.phase.revision;
            case 'uninitialized': return this.settledPhase.revision;
        }
    }
}
const XR_PROJECTS_POSTER_SCREEN_CLOSED_WIDTH_RATIO = 0.86;
const XR_PROJECTS_POSTER_SCREEN_CLOSED_HEIGHT_RATIO = 0.62;
const XR_PROJECTS_POSTER_SCREEN_CLOSED_Y = 0.22;
const XR_PROJECTS_POSTER_SCREEN_CLOSED_Z = 0.084;
const XR_PROJECTS_POSTER_SCREEN_DEPTH_STEP = 0.004;
const XR_PROJECTS_POSTER_SCREEN_DEPTH_MIN = 0.0;
const XR_PROJECTS_POSTER_SCREEN_DEPTH_MAX = 0.20;
// PASS69.131 — all non-Projects authored rails share one explicit text-front
// contract. The prior generic planes lived at a fixed z=0.04 inside card
// shells whose authored front face can extend past z=0.10 after runtime fit.
// Route-local text now owns a dedicated front layer, is physically placed in
// front of the decoded shell once at bind time, and never relies on incidental
// transparent-sort behavior.
const XR_SECTION_TEXT_FALLBACK_FRONT_Z = 0.145;
const XR_SECTION_TEXT_FRONT_CLEARANCE = 0.028;
const XR_SECTION_TEXT_RENDER_ORDER_OFFSET = 1600;
// PASS69.122 — per-XR-frame GPU warmup budgets. Texture uploads are the
// dominant remaining commit-frame cost (canvas text, WebP-decoded GLB
// textures, posters). Uploading a small fixed count per preparation frame —
// while the previous section is still rendering — keeps each frame under
// budget instead of paying every upload on the first destination frame.
const ROUTE_WARMUP_TEXTURES_PER_FRAME = 3;
// Absolute frame cap so a lost compileAsync promise or a driver stall can
// never wedge navigation; when the cap is reached the transition commits with
// whatever warmup already completed (never worse than PASS69.121).
const ROUTE_WARMUP_MAX_FRAMES = 120;
const DEFAULT_FRAME_TEXTURE_URLS = Array.from({ length: 10 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return `/xr_primitives/cardrail_frames/neon_frame_morph_${n}_true_alpha.png`;
});
// PASS69.372 — Grid arrival keeps the established 0.72x contraction beat,
// then settles every card back to its natural rail-relative presentation size.
// The configured gridScale remains the contraction/profile control; its ratio to
// this authored baseline carries Developer Panel scale adjustments into the final
// settled grid size without changing their existing relative semantics.
const IMMERSIVE_GRID_ENTRY_CONTRACTION_BASELINE = 0.72;
const GRID_SCALE_PRESENTATION = Object.freeze({
    RAIL: 'rail',
    CONTRACTED: 'grid-contracted',
    EXPANDING: 'grid-expanding',
    SETTLED: 'grid-settled',
});
const DEFAULTS = {
    cardWidth: 3.6,
    cardHeight: 2.0,
    spacing: XR_IMMERSIVE_RAIL_SPACING_BASELINE,
    // Canonical authored card scale.
    scale: 1.0,
    frameScaleX: 1.52,
    frameScaleY: 1.63,
    depthStep: 0.88,
    depthPow: 1.08,
    yStep: 0.08,
    tiltDeg: 13,
    scaleDrop: 0.18,
    scalePow: 1.0,
    alphaFalloff: 0.16,
    spotDim: 0.42,
    gridCols: 3,
    gridGapX: XR_IMMERSIVE_GRID_GAP_X_BASELINE,
    gridGapY: XR_IMMERSIVE_GRID_GAP_Y_BASELINE,
    gridScale: IMMERSIVE_GRID_ENTRY_CONTRACTION_BASELINE,
    gridZStep: 0.0,
    gridOffsetY: 0.52,
    gridVisibleRows: 3,
    gridSpotlightVerticalGap: 0.12,
    gridSpotlightForwardOffset: 0.08,
    frameTextureUrls: DEFAULT_FRAME_TEXTURE_URLS,
    frameMorphSpeed: 10.0,
    frameGlowScale: 1.0,
    frameGlowOpacity: 0.52,
    frameOpacity: 1.0,
    backingColor: "#031522",
    backingOpacity: 0.66,
    textColor: "#e9f7ff",
    subTextColor: "#9ed7ff",
    glowColor: "#5ddcff",
    renderOrderBase: 2000,
    callbacks: {},
    textureLoader: new THREE.TextureLoader(),
    textureAnisotropy: 4,
    name: "ImmersiveCardRailXR",
    requestFiniteFrameWork: () => { },
    onProjectVideoStarted: () => { },
    onProjectVideoStopped: () => { },
    onProjectVideoEvent: () => { },
    getProjectScreenAnchor: () => null,
    presentProjectSpatialAtmosphereBlend: () => { },
};
// PASS69.74 — normal immersive rail scale tuning is intentionally separate
// from the About compact scale. The Developer Panel may scale every non-About
// authored section card rail by powers of two for XR calibration, but it may
// never shrink normal cards below their authored/default 1x size and may never
// multiply the About compact cards.
// PASS69.99: "authored/default 1x" now resolves through the half-size base
// card style scale above, so reset still means 1x of the new smaller baseline.
const ABOUT_IMMERSIVE_CARD_COMPACT_SCALE = 0.5;
// PASS69.243 — About owns a route-local rail Y baseline in the same
// existing section boundary as its compact scale. One developer-panel
// stage anchor step is 0.06 m; five lower steps = -0.30 m.
const ABOUT_IMMERSIVE_RAIL_Y_ANCHOR_STEP = 0.06;
const ABOUT_IMMERSIVE_RAIL_Y_LOWER_STEPS = 8;
const ABOUT_IMMERSIVE_RAIL_Y_OFFSET = -(ABOUT_IMMERSIVE_RAIL_Y_ANCHOR_STEP * ABOUT_IMMERSIVE_RAIL_Y_LOWER_STEPS);
const NORMAL_IMMERSIVE_CARD_SCALE_MIN = 1.0;
const NORMAL_IMMERSIVE_CARD_SCALE_MAX = 8.0;
const DEFAULT_RAIL_VISUAL_DAMPING = 2.35;
const DEFAULT_GRID_VISUAL_DAMPING = 5.25;
const MIN_RAIL_VISUAL_DAMPING = 0.18;
const MAX_RAIL_VISUAL_DAMPING = 8.0;
// PASS69.81: separate rail constraint/motion damping from visual index damping.
// The Developer Panel constraint controls must affect the actual per-card
// transform damping used by layoutCard(), not just the fractional index tween.
const DEFAULT_RAIL_CONSTRAINT_DAMPING = 4.2;
const MIN_RAIL_CONSTRAINT_DAMPING = 0.18;
const MAX_RAIL_CONSTRAINT_DAMPING = 12.0;
const GRID_CARD_TRANSFORM_DAMPING = 10.5;
const MIN_RAIL_CARD_SPACING = XR_IMMERSIVE_RAIL_SPACING_MIN;
const MAX_RAIL_CARD_SPACING = XR_IMMERSIVE_RAIL_SPACING_MAX;
const RAIL_CARD_SPACING_STEP = XR_IMMERSIVE_RAIL_SPACING_STEP;
// PASS69.98 — Projects entry progressive binding budget.  Home → Projects must
// not synchronously mount the whole 19MB Projects authored section hierarchy to
// every card slot before the rail is interactive.  Bind the spotlit card and
// its immediate rail neighbors first; stream the remaining authored roots one
// at a time after the section settles or when navigation makes a card relevant.
const PROJECTS_ENTRY_INITIAL_AUTHORED_BIND_RADIUS = 1;
const PROJECTS_ENTRY_NAVIGATION_AUTHORED_BIND_RADIUS = 2;
const PROJECTS_ENTRY_SETTLED_BIND_BUDGET_PER_FRAME = 1;
// PASS69.100 — live section GLB card roots are authored as complete rail-space
// cards. When each authored card root is reparented into a runtime card slot,
// its baked rail translation/scale must not be applied a second time. Normalize
// the root into the generated card slot so the card surface aligns with the
// generated title/text plane and the runtime base scale is visibly enforced.
const AUTHORED_SECTION_CARD_REFERENCE_FRAME_WIDTH = 7.502;
const AUTHORED_SECTION_CARD_REFERENCE_FRAME_HEIGHT = 5.0765;
const AUTHORED_SECTION_CARD_FIT_MARGIN = 1.0;
// PASS69.142 — the singleton Projects dock/folder composition uses one explicit
// card-local host pose. These values are the cached authored placement contract
// for the split accessory GLBs; runtime card/preview bounds never rescale or fit
// the dock or folder. The imported dock/folder local transforms remain untouched.
const XR_PROJECTS_ACCESSORY_HOST_AUTHORED_POSITION = Object.freeze({
    x: -0.1547449,
    y: 3.55963766,
    z: -0.19889993,
});
const XR_PROJECTS_ACCESSORY_HOST_AUTHORED_QUATERNION = Object.freeze({ x: 0, y: 0, z: 0, w: 1 });
const XR_PROJECTS_ACCESSORY_HOST_AUTHORED_SCALE = Object.freeze({ x: 1, y: 1, z: 1 });
// PASS69.198 — exact static folder glass/header mesh named by the headset review.
// The dock keeps its existing authored Y/elevator motion; only its one-time
// card-local depth pose is advanced enough to sit fully in front of this mesh.
const XR_PROJECTS_FOLDER_STATIC_BACK_GLASS_HEADER_REST_NAME = 'STATIC_BACK_GLASS_HEADER_REST__AGGRESSIVE_OPTIMIZED 1';
const XR_PROJECTS_DOCK_STATIC_HEADER_FRONT_CLEARANCE_Z = 0.018;
const XR_PROJECTS_DOCK_IMPORTED_LOCAL_POSE_KEY = 'jamosXRProjectsDockImportedLocalPosePass69198';
const XR_PROJECTS_DOCK_STATIC_HEADER_CLEARANCE_KEY = 'jamosXRProjectsDockStaticHeaderDepthClearance';
const ROUNDED_MEDIA_SHADER = {
    uniforms: {
        map: { value: null },
        opacity: { value: 1 },
        radius: { value: 0.12 },
    },
    vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
    fragmentShader: `
    uniform sampler2D map;
    uniform float opacity;
    uniform float radius;
    varying vec2 vUv;

    float roundedBoxSdf(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + vec2(r);
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    void main() {
      vec4 tex = texture2D(map, vUv);
      vec2 p = vUv * 2.0 - 1.0;
      float d = roundedBoxSdf(p, vec2(1.0), radius);
      float edge = fwidth(d) * 1.5;
      float a = 1.0 - smoothstep(-edge, edge, d);
      float finalAlpha = tex.a * a * opacity;
      if (finalAlpha <= 0.001) discard;
      gl_FragColor = vec4(tex.rgb, finalAlpha);
    }
  `,
};
function clamp01(v) {
    return Math.max(0, Math.min(1, v));
}
function finite(v, fallback) {
    return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
function damp(current, target, lambda, dt) {
    const k = 1 - Math.exp(-Math.max(0, lambda) * Math.max(0, dt));
    return current + (target - current) * k;
}
function setTextureColorSpace(texture) {
    const anyTex = texture;
    const anyThree = THREE;
    if (anyThree.SRGBColorSpace)
        anyTex.colorSpace = anyThree.SRGBColorSpace;
    else if (anyThree.sRGBEncoding)
        anyTex.encoding = anyThree.sRGBEncoding;
}
function configureTexture(texture, anisotropy) {
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.generateMipmaps = false;
    texture.anisotropy = Math.max(1, anisotropy);
    setTextureColorSpace(texture);
    texture.needsUpdate = true;
    return texture;
}
function canvas2D(width, height) {
    const Ctor = globalThis.OffscreenCanvas;
    if (!Ctor) {
        throw new Error("ImmersiveCardRailXR requires OffscreenCanvas for XR-owned text/icon textures. No DOM fallback is used.");
    }
    const canvas = new Ctor(Math.max(1, Math.floor(width)), Math.max(1, Math.floor(height)));
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx)
        throw new Error("ImmersiveCardRailXR could not create a 2D OffscreenCanvas context.");
    return { canvas, ctx };
}
function makeCanvasTexture(canvas, anisotropy) {
    const texture = new THREE.CanvasTexture(canvas);
    configureTexture(texture, anisotropy);
    return texture;
}
function makeTextTexture(text, opts) {
    const { canvas, ctx } = canvas2D(opts.width, opts.height);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const fontFamily = "Inter, Avenir Next, Segoe UI, Helvetica, Arial, sans-serif";
    const requestedFontPx = Math.max(1, opts.fontPx);
    let resolvedFontPx = requestedFontPx;
    const applyFont = () => {
        ctx.font = `${opts.weight ?? 700} ${resolvedFontPx}px ${fontFamily}`;
    };
    applyFont();
    ctx.textAlign = opts.align ?? "left";
    ctx.textBaseline = opts.baseline ?? "middle";
    ctx.fillStyle = opts.color;
    ctx.shadowColor = opts.glowColor;
    const padX = Math.max(24, Math.round(requestedFontPx * 0.5));
    const maxWidth = opts.maxWidthPx ?? (canvas.width - padX * 2);
    const words = String(text ?? "").split(/\s+/g).filter(Boolean);
    const clampLines = Math.max(1, opts.clampLines ?? 1);
    const overflowMode = 'fit';
    let lines = [];
    let resolvedLineHeight = opts.lineHeight ?? Math.round(resolvedFontPx * 1.18);
    const wrapAllWords = () => {
        const wrapped = [];
        let current = "";
        for (const word of words) {
            const test = current ? `${current} ${word}` : word;
            if (ctx.measureText(test).width > maxWidth && current) {
                wrapped.push(current);
                current = word;
            }
            else {
                current = test;
            }
        }
        if (current)
            wrapped.push(current);
        return wrapped;
    };
    const minFontPx = Math.max(12, Math.min(requestedFontPx, opts.minFontPx ?? Math.round(requestedFontPx * 0.52)));
    const availableHeight = Math.max(1, canvas.height - Math.max(24, Math.round(requestedFontPx * 0.55)) * 2);
    while (true) {
        applyFont();
        resolvedLineHeight = opts.lineHeight
            ? Math.max(1, Math.round(opts.lineHeight * (resolvedFontPx / requestedFontPx)))
            : Math.max(1, Math.round(resolvedFontPx * 1.18));
        lines = wrapAllWords();
        if ((lines.length <= clampLines && lines.length * resolvedLineHeight <= availableHeight) || resolvedFontPx <= minFontPx)
            break;
        resolvedFontPx = Math.max(minFontPx, resolvedFontPx - 2);
    }
    // PASS69.330: generated XR card text is always rendered as full copy.
    // No renderer-generated ellipsis is permitted for titles, subtitles, or
    // descriptions. Long expressions are fitted and horizontally compressed
    // only at draw time so every source character remains present.
    applyFont();
    ctx.shadowBlur = Math.max(2, resolvedFontPx * 0.18);
    const lineHeight = resolvedLineHeight;
    const totalH = lineHeight * lines.length;
    const startY = canvas.height * 0.5 - totalH * 0.5 + lineHeight * 0.5;
    const x = opts.align === "center" ? canvas.width * 0.5 : padX;
    let boundsLeft = Number.POSITIVE_INFINITY;
    let boundsRight = Number.NEGATIVE_INFINITY;
    let boundsTop = Number.POSITIVE_INFINITY;
    let boundsBottom = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const y = startY + i * lineHeight;
        const metrics = ctx.measureText(line);
        const measuredWidth = Math.max(0, Number(metrics.width) || 0);
        const widthCompression = measuredWidth > maxWidth && measuredWidth > 0 ? maxWidth / measuredWidth : 1;
        const actualLeft = Number(metrics.actualBoundingBoxLeft);
        const actualRight = Number(metrics.actualBoundingBoxRight);
        const hasActualHorizontalBounds = Number.isFinite(actualLeft) && Number.isFinite(actualRight) && actualLeft + actualRight > 0;
        const renderedWidth = measuredWidth * widthCompression;
        const left = hasActualHorizontalBounds ? x - actualLeft * widthCompression : (opts.align === "center" ? x - renderedWidth * 0.5 : x);
        const right = hasActualHorizontalBounds ? x + actualRight * widthCompression : left + renderedWidth;
        const ascent = Math.max(1, Number(metrics.actualBoundingBoxAscent) || resolvedFontPx * 0.78);
        const descent = Math.max(1, Number(metrics.actualBoundingBoxDescent) || resolvedFontPx * 0.22);
        boundsLeft = Math.min(boundsLeft, left);
        boundsRight = Math.max(boundsRight, right);
        boundsTop = Math.min(boundsTop, y - ascent);
        boundsBottom = Math.max(boundsBottom, y + descent);
        ctx.fillText(line, x, y, maxWidth);
    }
    const texture = makeCanvasTexture(canvas, opts.anisotropy);
    texture.userData.jamosXRTextVisibleBoundsPx = {
        canvasWidth: canvas.width, canvasHeight: canvas.height,
        left: Number.isFinite(boundsLeft) ? boundsLeft : 0,
        right: Number.isFinite(boundsRight) ? boundsRight : canvas.width,
        top: Number.isFinite(boundsTop) ? boundsTop : 0,
        bottom: Number.isFinite(boundsBottom) ? boundsBottom : canvas.height,
        authority: 'PASS69.207-one-time-generated-text-layout-metadata-no-canvas-readback',
    };
    texture.userData.jamosXRTextValue = String(text ?? '');
    texture.userData.jamosXRTextOverflowMode = overflowMode;
    texture.userData.jamosXRTextResolvedFontPx = resolvedFontPx;
    texture.userData.jamosXRTextRenderedLineCount = lines.length;
    texture.userData.jamosXRTextEllipsisInserted = false;
    return texture;
}
function isProjectsRouteItem(item) {
    const directPayload = (item?.payload ?? {});
    const section = String(item?.section ?? directPayload?.route ?? '').toLowerCase();
    const userData = (item?.userData ?? {});
    const payload = (userData?.payload ?? userData?.originalItem?.payload ?? directPayload ?? {});
    const original = userData?.originalItem ?? null;
    return section === 'projects'
        || String(payload?.route ?? '').toLowerCase() === 'projects'
        || String(original?.section ?? '').toLowerCase() === 'projects'
        || payload?.kind === 'project'
        || payload?.kind === 'project-more'
        || payload?.supportsProjectFolder === true
        || payload?.projectId != null
        || payload?.moreMenu === true
        || item?.moreMenu === true;
}
function isProjectsMoreRouteItem(item) {
    const directPayload = (item?.payload ?? {});
    const userData = (item?.userData ?? {});
    const payload = (userData?.payload ?? userData?.originalItem?.payload ?? directPayload ?? {});
    const original = userData?.originalItem ?? null;
    const label = String(item?.label ?? original?.label ?? '').toLowerCase();
    return payload?.kind === 'project-more'
        || payload?.moreMenu === true
        || original?.moreMenu === true
        || item?.moreMenu === true
        || (isProjectsRouteItem(item) && /more/.test(label));
}
function isActiveProjectsRouteKey(routeKey) {
    const key = normalizeRouteKey(routeKey);
    return key === 'projects' || key.startsWith('projects-subsection-');
}
function isProjectsCardShellRouteItem(item, activeRouteKey = '') {
    return isActiveProjectsRouteKey(activeRouteKey) && isProjectsRouteItem(item) && !isProjectsMoreRouteItem(item);
}
function resolveXRSectionCardComposition(item, activeRouteKey = '') {
    const route = normalizeRouteKey(activeRouteKey);
    const userData = (item?.userData ?? {});
    const original = userData?.originalItem ?? null;
    const payload = (userData?.payload ?? original?.payload ?? {});
    const section = String(item?.section ?? payload?.route ?? original?.section ?? '').toLowerCase();
    const label = String(item?.label ?? original?.label ?? '').toLowerCase();
    if (route === 'projects' || isProjectsRouteItem(item))
        return 'projects';
    if (route === 'about')
        return 'about';
    if (route === 'skills' || section === 'skills' || label.includes('skill'))
        return 'skills';
    if (route === 'contact' || section === 'contact' || label.includes('contact') || label.includes('email') || label.includes('linkedin'))
        return 'contact';
    if (route === 'settings' || route === 'system' || route === 'systems' || section === 'settings' || label.includes('setting') || label.includes('system'))
        return route === 'systems' || label.includes('system') ? 'systems' : 'settings';
    return 'home';
}
function resolveXRSectionScaleProfile(item) {
    const userData = (item?.userData ?? {});
    const original = userData?.originalItem ?? null;
    const payload = (userData?.payload ?? original?.payload ?? {});
    const section = String(item?.section ?? payload?.route ?? original?.section ?? '').toLowerCase();
    if (section === 'home')
        return 'home-card';
    if (section === 'about')
        return 'about-card';
    if (isProjectsRouteItem(item))
        return 'projects-card';
    if (section === 'skills')
        return 'skills-card';
    if (section === 'contact')
        return 'contact-card';
    if (section === 'settings')
        return 'settings-card';
    const label = String(item?.label ?? original?.label ?? '').toLowerCase();
    if (label.includes('skill'))
        return 'skills-card';
    if (label.includes('contact') || label.includes('email') || label.includes('linkedin'))
        return 'contact-card';
    if (label.includes('setting'))
        return 'settings-card';
    return 'home-card';
}
function resolveXRSectionScaleProfileForRoute(item, activeRouteKey = '') {
    const profile = resolveXRSectionScaleProfile(item);
    // About compact cards are a route-local presentation. A Home/navigation card
    // that points to About is not itself an About card and must not shrink the
    // Home/Projects/Skills/Contact/Settings rail after route transitions.
    if (profile === 'about-card' && normalizeRouteKey(activeRouteKey) !== 'about')
        return 'home-card';
    return profile;
}
function normalizeRouteKey(value) {
    return String(value ?? '').trim().toLowerCase().replace(/^#?\/?/, '');
}
function deriveRouteKeyFromRailItems(items) {
    const first = (Array.isArray(items) ? items : []).find((item) => !item.hidden) ?? null;
    const userData = (first?.userData ?? {});
    const original = userData?.originalItem ?? null;
    const payload = (userData?.payload ?? original?.payload ?? {});
    return normalizeRouteKey(payload?.route ?? first?.section ?? original?.section ?? '');
}
function resolveXRSectionCardTextData(item) {
    const userData = (item?.userData ?? {});
    const payload = (userData?.payload ?? {});
    const original = (userData?.originalItem ?? payload?.item ?? payload?.originalItem ?? {});
    const nestedPayload = (original?.payload ?? {});
    const firstText = (...values) => {
        for (const value of values) {
            const text = String(value ?? '').trim();
            if (text)
                return text;
        }
        return '';
    };
    return {
        title: firstText(item?.label, item?.title, original?.label, original?.title, payload?.label, nestedPayload?.label),
        subtitle: firstText(item?.sub, item?.subtitle, original?.sub, original?.subtitle, payload?.sub, payload?.subtitle, nestedPayload?.sub, nestedPayload?.subtitle),
        description: firstText(item?.desc, item?.description, original?.desc, original?.description, payload?.desc, payload?.description, nestedPayload?.desc, nestedPayload?.description),
    };
}
function requiresXRSkillsFullDescription(sectionKey, _title) {
    // Every XR Skills card must preserve its authored copy. Renderer-generated
    // ellipses are disabled for Skills only; other sections keep their existing
    // text policies and literal source punctuation remains untouched.
    return normalizeRouteKey(sectionKey) === 'skills';
}
const XR_PROJECTS_SUBSECTION_EXPECTED_ITEM_IDS = Object.freeze({
    'projects-subsection-unity': Object.freeze([
        'xr-projects-subsection-unity-base-index-0-unity-proxy-1-card',
        'xr-projects-subsection-unity-base-index-1-unity-proxy-2-card',
        'xr-projects-subsection-unity-base-index-2-unity-proxy-3-card',
        'xr-projects-subsection-unity-base-index-3-unity-proxy-4-card',
    ]),
    'projects-subsection-ux': Object.freeze([
        'xr-projects-subsection-ux-base-index-0-ux-proxy-1-card',
        'xr-projects-subsection-ux-base-index-1-ux-proxy-2-card',
        'xr-projects-subsection-ux-base-index-2-ux-proxy-3-card',
        'xr-projects-subsection-ux-base-index-3-ux-proxy-4-card',
    ]),
    'projects-subsection-curriculum': Object.freeze([
        'xr-projects-subsection-curriculum-base-index-0-curriculum-proxy-1-card',
        'xr-projects-subsection-curriculum-base-index-1-curriculum-proxy-2-card',
        'xr-projects-subsection-curriculum-base-index-2-curriculum-proxy-3-card',
        'xr-projects-subsection-curriculum-base-index-3-curriculum-proxy-4-card',
    ]),
    'projects-subsection-3d-modeling': Object.freeze([
        'xr-projects-subsection-3d-modeling-base-index-0-3d-modeling-proxy-1-card',
        'xr-projects-subsection-3d-modeling-base-index-1-3d-modeling-proxy-2-card',
        'xr-projects-subsection-3d-modeling-base-index-2-3d-modeling-proxy-3-card',
        'xr-projects-subsection-3d-modeling-base-index-3-3d-modeling-proxy-4-card',
    ]),
});
function resolveXRProjectsSubsectionRouteKey(value) {
    const resolved = resolveImmersiveSectionRailLiveKey(String(value ?? ''));
    return resolved?.startsWith('projects-subsection-') ? resolved : null;
}
const IMMERSIVE_SECTION_RAIL_LIVE_HIERARCHY_URLS = {
    home: '/assets/xr/immersive-card-rail/home/xr-home-immersive-card-rail.glb',
    about: '/assets/xr/immersive-card-rail/about/xr-about-immersive-card-rail.glb',
    skills: '/assets/xr/immersive-card-rail/skills/xr-skills-immersive-card-rail.glb',
    contact: '/assets/xr/immersive-card-rail/contact/xr-contact-immersive-card-rail.glb',
    settings: '/assets/xr/immersive-card-rail/settings/xr-settings-immersive-card-rail.glb',
    projects: '/assets/xr/immersive-card-rail/projects/xr-projects-immersive-card-rail.glb',
    'projects-subsection-unity': '/assets/xr/immersive-card-rail/projects/subsections/unity/xr-projects-unity-subsection-immersive-card-rail.glb',
    'projects-subsection-ux': '/assets/xr/immersive-card-rail/projects/subsections/ux/xr-projects-ux-subsection-immersive-card-rail.glb',
    'projects-subsection-curriculum': '/assets/xr/immersive-card-rail/projects/subsections/curriculum/xr-projects-curriculum-subsection-immersive-card-rail.glb',
    'projects-subsection-3d-modeling': '/assets/xr/immersive-card-rail/projects/subsections/3d-modeling/xr-projects-3d-modeling-subsection-immersive-card-rail.glb',
};
const XR_PROJECTS_ACCESSORY_URLS = {
    dock: '/assets/xr/immersive-card-rail/projects/xr-projects-icon-dock.glb',
    folder: '/assets/xr/immersive-card-rail/projects/xr-projects-folder.glb',
};
const XR_PROJECTS_MORE_INDEX = 9;
const XR_PROJECTS_MORE_ICONS_URL = '/assets/xr/immersive-card-rail/projects/subsections/xr-project-subsection-icons.glb';
const XR_PROJECTS_EXPECTED_CARD_ROOT_NAMES = [
    'xr-projects-base-index-0-general-project-showreel-card',
    'xr-projects-base-index-1-arturnia-card',
    'xr-projects-base-index-2-cube-vortex-experiments-card',
    'xr-projects-base-index-3-j-a-m-os-xr-card',
    'xr-projects-base-index-4-m-r-roboto-card',
    'xr-projects-base-index-5-ftpxr-card',
    'xr-projects-base-index-6-comptia-xr-card',
    'xr-projects-base-index-7-anti-gravity-bowling-card',
    'xr-projects-base-index-8-laser-eyes-xr-card',
    'xr-projects-base-index-9-morecard-card',
];
const XR_PROJECTS_MORE_MENU_OPTIONS = [
    { key: '3d-modeling', label: '3D Modeling' },
    { key: 'curriculum', label: 'Curriculum' },
    { key: 'unity', label: 'Unity' },
    { key: 'ux', label: 'UX' },
];
const XR_PROJECTS_MORE_ICON_NODE_NAMES = {
    '3d-modeling': '3d_modeling',
    curriculum: 'instructional_design',
    unity: 'unity',
    ux: 'ux',
};
const XR_PROJECTS_MORE_ICON_SLOT_POSITIONS = {
    '3d-modeling': new THREE.Vector3(-0.72, -0.12, 0),
    curriculum: new THREE.Vector3(-0.24, -0.12, 0),
    unity: new THREE.Vector3(0.24, -0.12, 0),
    ux: new THREE.Vector3(0.72, -0.12, 0),
};
const XR_PROJECTS_MORE_ICON_MAX_WIDTH = 0.34;
const XR_PROJECTS_MORE_ICON_MAX_HEIGHT = 0.22;
const XR_PROJECTS_MORE_MENU_HOST_POSITION = new THREE.Vector3(0, -0.16, 0.11);
const XR_PROJECTS_MORE_MENU_HOST_SCALE = 1.35;
const XR_PROJECTS_MORE_MENU_HIT_EXPANSION_X = 1.24;
const XR_PROJECTS_MORE_MENU_HIT_EXPANSION_Y = 1.30;
const XR_PROJECTS_MORE_MENU_HIT_EXPANSION_Z = 1.60;
const XR_PROJECTS_MORE_MENU_HIT_MIN_DEPTH = 0.10;
const XR_PROJECTS_MORE_MENU_INTERACTION_GROUP = 'xr-projects-more-menu-icons';
const XR_PROJECTS_MORE_MENU_INTERACTION_PRIORITY = 240;
function createProjectsMoreMenuLuminanceEntry() {
    return {
        id: 'xr-projects-more-authored-subsection-icons',
        src: XR_PROJECTS_MORE_ICONS_URL,
        kind: 'project-ui',
        owner: 'ImmersiveCardRailXR',
        semanticRole: 'authored-projects-more-subsection-icon-chooser',
        activation: 'on-demand',
        visibleWhen: 'Projects More card index 9 is fully settled and spotlit',
        dormantWhen: 'Projects More card is not the settled spotlight owner',
        expectedRoots: Object.values(XR_PROJECTS_MORE_ICON_NODE_NAMES),
        disposePolicy: 'dispose-on-session-end',
        updatePolicy: 'dirty-only',
        cullingPolicy: 'always-visible',
        materialPolicy: 'central-unlit',
        instancePolicy: 'preserve-authored-hierarchy',
    };
}
function layoutProjectsMoreAuthoredIconRoot(assetRoot, iconRoot, key) {
    assetRoot.updateWorldMatrix(true, true);
    iconRoot.updateWorldMatrix(true, true);
    const sourceBounds = new THREE.Box3().setFromObject(iconRoot);
    if (sourceBounds.isEmpty())
        throw new Error(`More-menu icon ${key} has empty authored bounds before fitting`);
    const sourceSize = sourceBounds.getSize(new THREE.Vector3());
    const uniformScale = Math.min(XR_PROJECTS_MORE_ICON_MAX_WIDTH / sourceSize.x, XR_PROJECTS_MORE_ICON_MAX_HEIGHT / sourceSize.y);
    if (!Number.isFinite(uniformScale) || !(uniformScale > 0)) {
        throw new Error(`More-menu icon ${key} produced invalid fit scale ${uniformScale}`);
    }
    iconRoot.scale.multiplyScalar(uniformScale);
    iconRoot.updateWorldMatrix(true, true);
    const fittedBounds = new THREE.Box3().setFromObject(iconRoot);
    const fittedCenterWorld = fittedBounds.getCenter(new THREE.Vector3());
    const targetWorld = assetRoot.localToWorld(XR_PROJECTS_MORE_ICON_SLOT_POSITIONS[key].clone());
    const parent = iconRoot.parent ?? assetRoot;
    parent.updateWorldMatrix(true, false);
    const fittedCenterParent = parent.worldToLocal(fittedCenterWorld.clone());
    const targetParent = parent.worldToLocal(targetWorld.clone());
    iconRoot.position.add(targetParent.sub(fittedCenterParent));
    iconRoot.updateWorldMatrix(true, true);
    const finalBounds = new THREE.Box3().setFromObject(iconRoot);
    const finalSize = finalBounds.getSize(new THREE.Vector3());
    iconRoot.userData.jamosXRProjectsMoreMenuAuthoredSourceBounds = {
        size: sourceSize.toArray(),
        min: sourceBounds.min.toArray(),
        max: sourceBounds.max.toArray(),
    };
    iconRoot.userData.jamosXRProjectsMoreMenuFittedLayout = {
        slot: XR_PROJECTS_MORE_ICON_SLOT_POSITIONS[key].toArray(),
        uniformScale,
        finalSize: finalSize.toArray(),
        policy: 'semantic-root-uniform-fit-authored-hierarchy-preserved',
    };
    iconRoot.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh)
            return;
        mesh.frustumCulled = false;
        mesh.renderOrder = Math.max(mesh.renderOrder, 4990);
        mesh.userData.jamosXRProjectsMoreMenuAuthoredArtwork = true;
    });
}
function resolveUniqueProjectsMoreRuntimeNode(root, authoredName) {
    const sanitizedName = THREE.PropertyBinding.sanitizeNodeName(authoredName);
    const matches = [];
    root.traverse((object) => {
        const name = String(object.name || '');
        if (name === authoredName || name === sanitizedName)
            matches.push(object);
    });
    const uniqueMatches = Array.from(new Set(matches));
    if (uniqueMatches.length !== 1) {
        throw new Error(`More-menu authored node contract failed for ${authoredName}: expected 1 runtime node, found ${uniqueMatches.length}`);
    }
    return uniqueMatches[0];
}
function createImmersiveSectionRailLuminanceEntry(key) {
    const src = IMMERSIVE_SECTION_RAIL_LIVE_HIERARCHY_URLS[key];
    return {
        id: `xr-immersive-section-card-rail-${key}`,
        src,
        kind: 'panel',
        owner: 'ImmersiveCardRailXR',
        semanticRole: 'authored-immersive-section-card-shell',
        activation: 'route-active',
        visibleWhen: `immersive XR route ${key} is active`,
        dormantWhen: `immersive XR route ${key} is inactive`,
        disposePolicy: 'cache-hidden',
        updatePolicy: 'dirty-only',
        cullingPolicy: 'normal',
    };
}
function hardenImmersiveSectionRailLuminanceOnce(root, key) {
    if (root.userData?.jamosXRImmersiveSectionRailLuminanceManaged)
        return;
    applyXRBakedUILuminanceToRoot(root, createImmersiveSectionRailLuminanceEntry(key), { recaptureSnapshot: true });
    root.userData.jamosXRImmersiveSectionRailLuminanceManaged = true;
    root.userData.jamosXRImmersiveSectionRailLuminancePolicy = 'one-time-authored-shell-enrollment-balanced-self-lit-mode-aware';
}
function resolveImmersiveSectionRailLiveKey(routeKey) {
    const key = normalizeRouteKey(routeKey);
    if (key === 'home' || key === 'root' || key === 'main' || key === '')
        return 'home';
    if (key === 'about' || key === 'about-me')
        return 'about';
    if (key === 'skills')
        return 'skills';
    if (key === 'contact')
        return 'contact';
    if (key === 'settings' || key === 'system' || key === 'system-overview' || key === 'accessibility' || key === 'xr-settings')
        return 'settings';
    if (key === 'projects-subsection-unity' || key === 'unity' || key === 'project-unity' || key === 'projects-unity')
        return 'projects-subsection-unity';
    if (key === 'projects-subsection-ux' || key === 'ux' || key === 'project-ux' || key === 'projects-ux')
        return 'projects-subsection-ux';
    if (key === 'projects-subsection-curriculum' || key === 'curriculum' || key === 'project-curriculum' || key === 'projects-curriculum')
        return 'projects-subsection-curriculum';
    if (key === 'projects-subsection-3d-modeling' || key === '3d-modeling' || key === 'modeling' || key === 'projects-3d-modeling')
        return 'projects-subsection-3d-modeling';
    if (key === 'projects' || key === 'all-projects' || key === 'allprojects' || key.startsWith('project'))
        return 'projects';
    return null;
}
function isImmersiveSectionCardRootName(name) {
    const n = String(name || '').toLowerCase();
    if (!n.includes('card'))
        return false;
    if (n.includes('immersive-card-rail-root'))
        return false;
    if (n.includes('folder-doc') || n.includes('folder-dock') || n.includes('dock'))
        return false;
    return /(?:^|[-_])index[-_]\d+/.test(n) || /xr-projects-base-index-\d+/.test(n) || /xr-projects-folder-dock-indexing-\d+/.test(n);
}
function parseImmersiveSectionCardRootIndex(name, fallback) {
    const n = String(name || '').toLowerCase();
    const m = n.match(/(?:^|[-_])index[-_](\d+)/) ?? n.match(/base-index-(\d+)/) ?? n.match(/indexing-(\d+)/);
    const parsed = m ? Number.parseInt(m[1], 10) : NaN;
    return Number.isFinite(parsed) ? parsed : fallback;
}
function markImmersiveSectionLiveCardRoot(root, key, cardIndex, sourceUrl) {
    // PASS69.93 surgical correction: authored section GLB meshes are live decoded
    // hierarchy resources, not cloned shell ingredients. Preserve authored
    // material/culling/raycast state; only stamp direct-access runtime metadata.
    root.traverse((obj) => {
        obj.userData = {
            ...(obj.userData ?? {}),
            jamosXRAuthoredImmersiveCardRailLiveHierarchy: true,
            jamosXRAuthoredImmersiveCardRailSection: key,
            jamosXRAuthoredImmersiveCardRailIndex: cardIndex,
            sourceUrl,
        };
    });
}
function resolveImmersiveSectionRailRoot(scene) {
    const direct = scene.children.find((child) => String(child.name || '').toLowerCase().includes('immersive-card-rail-root'));
    if (direct)
        return direct;
    if (String(scene.name || '').toLowerCase().includes('immersive-card-rail-root'))
        return scene;
    let found = null;
    scene.traverse((obj) => {
        if (found)
            return;
        if (String(obj.name || '').toLowerCase().includes('immersive-card-rail-root'))
            found = obj;
    });
    return found ?? scene;
}
function collectImmersiveSectionCardRoots(scene) {
    // PASS69.94 surgical Projects loading correction:
    // the section GLB root already owns direct indexed card children. Do not
    // traverse the whole Projects hierarchy looking for anything with "index"
    // in its name; that can accidentally collect nested presentation/media/dock
    // nodes and makes Projects entry pay a large scene walk before mounting.
    const sectionRoot = resolveImmersiveSectionRailRoot(scene);
    const roots = [];
    for (const child of sectionRoot.children) {
        if (!isImmersiveSectionCardRootName(child.name))
            continue;
        roots.push({ index: parseImmersiveSectionCardRootIndex(child.name, roots.length), object: child });
    }
    roots.sort((a, b) => a.index - b.index);
    return roots.map((entry) => entry.object);
}
function parseImmersiveSectionCardInternalHierarchy(card) {
    const seenHit = new Set();
    const seenMedia = new Set();
    const seenButton = new Set();
    const seenText = new Set();
    const seenMaterial = new Set();
    card.authoredRoot.traverse((obj) => {
        if (isXRSectionTextGlassSurface(obj)) {
            card.textGlassSurfaceMatchCount += 1;
            card.textGlassSurface = card.textGlassSurfaceMatchCount === 1 ? obj : null;
        }
        const name = String(obj.name || '').toLowerCase();
        if ((name.includes('hit') || name.includes('raycast') || name.includes('interaction')) && !seenHit.has(obj)) {
            card.hitRoots.push(obj);
            seenHit.add(obj);
        }
        if ((name.includes('media') || name.includes('video') || name.includes('poster') || name.includes('screen')) && !seenMedia.has(obj)) {
            card.mediaRoots.push(obj);
            seenMedia.add(obj);
        }
        if ((name.includes('button') || name.includes('close') || name.includes('select') || name.includes('more')) && !seenButton.has(obj)) {
            card.buttonRoots.push(obj);
            seenButton.add(obj);
        }
        if ((name.includes('title') || name.includes('subtitle') || name.includes('label') || name.includes('text')) && !seenText.has(obj)) {
            card.textRoots.push(obj);
            seenText.add(obj);
        }
        const mesh = obj;
        if (mesh.isMesh) {
            card.meshRoots.push(mesh);
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of mats) {
                if (!mat || seenMaterial.has(mat))
                    continue;
                seenMaterial.add(mat);
                if (mat.userData && mat.userData.baseOpacity === undefined)
                    mat.userData.baseOpacity = Number(mat.opacity ?? 1);
                card.opacityMaterials.push(mat);
            }
        }
        if (name.includes('mount') || name.includes('dock') || name.includes('folder'))
            card.mountRoots.set(name, obj);
    });
    card.authoredRoot.userData.jamosXRInstanceLocalNodeReferences = {
        sectionKey: card.sectionKey,
        index: card.index,
        hitRoots: card.hitRoots.length,
        mediaRoots: card.mediaRoots.length,
        buttonRoots: card.buttonRoots.length,
        textRoots: card.textRoots.length,
        meshRoots: card.meshRoots.length,
        mountRoots: card.mountRoots.size,
        policy: 'single-authoritative-instance-traversal-then-direct-live-references',
    };
    sharedXRSectionNavigationAuthority.noteInstanceReferenceIndex(card.sectionKey, card.authoredRoot.name || `card-${card.index}`, card.hitRoots.length + card.mediaRoots.length + card.buttonRoots.length + card.textRoots.length + card.meshRoots.length + card.mountRoots.size, 'authored-card-bind');
}
function createImmersiveSectionCardLiveRecord(key, root, fallbackIndex) {
    const record = {
        sectionKey: key,
        index: parseImmersiveSectionCardRootIndex(root.name, fallbackIndex),
        name: root.name || `${key}-index-${fallbackIndex}-card`,
        authoredRoot: root,
        originalParent: root.parent,
        runtimeRoot: null,
        hitRoots: [],
        mediaRoots: [],
        buttonRoots: [],
        textRoots: [],
        textGlassSurface: null,
        textGlassSurfaceMatchCount: 0,
        meshRoots: [],
        opacityMaterials: [],
        mountRoots: new Map(),
        isMounted: false,
        isIndexed: false,
    };
    parseCardInternalSafeTransform(root);
    parseImmersiveSectionCardInternalHierarchy(record);
    return record;
}
function parseCardInternalSafeTransform(root) {
    if (root.userData?.jamosXRAuthoredOriginalTransform)
        return;
    root.userData.jamosXRAuthoredOriginalTransform = {
        position: root.position.clone(),
        quaternion: root.quaternion.clone(),
        scale: root.scale.clone(),
    };
}
function restoreCardInternalSafeTransform(root) {
    const original = root.userData?.jamosXRAuthoredOriginalTransform;
    if (!original)
        return;
    root.position.copy(original.position);
    root.quaternion.copy(original.quaternion);
    root.scale.copy(original.scale);
}
function normalizeAuthoredSectionCardRootToRuntimeSlot(root, opts = {}) {
    const original = root.userData?.jamosXRAuthoredOriginalTransform;
    const originalScale = original?.scale ?? root.scale;
    const fitWidth = Number(opts.fitWidth ?? 0);
    const fitHeight = Number(opts.fitHeight ?? 0);
    const fitByWidth = fitWidth > 0
        ? fitWidth / Math.max(1e-6, AUTHORED_SECTION_CARD_REFERENCE_FRAME_WIDTH * Math.max(1e-6, Math.abs(originalScale.x || 1)))
        : 1;
    const fitByHeight = fitHeight > 0
        ? fitHeight / Math.max(1e-6, AUTHORED_SECTION_CARD_REFERENCE_FRAME_HEIGHT * Math.max(1e-6, Math.abs(originalScale.y || 1)))
        : fitByWidth;
    const fit = Math.max(0.001, Math.min(fitByWidth, fitByHeight) * AUTHORED_SECTION_CARD_FIT_MARGIN);
    // Neutralize baked section-rail placement. The runtime card slot now owns x/y/z;
    // the authored root contributes only the card composition itself.
    root.position.set(0, 0, 0);
    root.scale.set(Math.max(0.001, Math.abs(originalScale.x || 1) * fit), Math.max(0.001, Math.abs(originalScale.y || 1) * fit), Math.max(0.001, Math.abs(originalScale.z || 1) * fit));
    root.userData.jamosXRAuthoredCardSlotAlignmentPolicy = 'neutralize-baked-rail-offset-fit-to-runtime-card-frame-align-with-text';
    root.userData.jamosXRAuthoredCardSlotAlignmentReason = opts.source ?? 'runtime-slot-bind';
    root.userData.jamosXRAuthoredCardSlotOriginalPosition = original?.position
        ? { x: original.position.x, y: original.position.y, z: original.position.z }
        : null;
    root.userData.jamosXRAuthoredCardSlotFit = Number(fit.toFixed(5));
    root.userData.jamosXRAuthoredCardSlotFitFrame = {
        width: Number((fitWidth || 0).toFixed(4)),
        height: Number((fitHeight || 0).toFixed(4)),
    };
}
function readNomadAuthoredExtras(obj) {
    const userData = (obj.userData ?? {});
    const direct = userData.nomad;
    const nested = userData.extras?.nomad;
    return direct ?? nested ?? null;
}
function applyNomadAuthoredLocalMatrixHierarchy(root, reason = 'projects-folder-doc-special-root') {
    root.traverse((obj) => {
        const extras = readNomadAuthoredExtras(obj);
        if (!extras)
            return;
        if (typeof extras.visible === 'boolean' && obj.userData.jamosXRNomadAuthoredVisible === undefined) {
            obj.userData.jamosXRNomadAuthoredVisible = extras.visible;
            if (extras.visible === false)
                obj.visible = false;
        }
        if (obj.userData.jamosXRNomadAuthoredLocalMatrixApplied === true)
            return;
        const rawMatrix = extras.matrix;
        if (!Array.isArray(rawMatrix) || rawMatrix.length !== 16)
            return;
        const values = rawMatrix.map((value) => Number(value));
        if (values.some((value) => !Number.isFinite(value)))
            return;
        const matrix = new THREE.Matrix4().fromArray(values);
        const position = new THREE.Vector3();
        const quaternion = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        matrix.decompose(position, quaternion, scale);
        const safeScaleComponent = (value) => {
            if (!Number.isFinite(value))
                return 1;
            if (Math.abs(value) < 0.0001)
                return value < 0 ? -0.0001 : 0.0001;
            return value;
        };
        const safeScale = new THREE.Vector3(safeScaleComponent(scale.x), safeScaleComponent(scale.y), safeScaleComponent(scale.z));
        obj.position.copy(position);
        obj.quaternion.copy(quaternion);
        obj.scale.copy(safeScale);
        obj.userData.jamosXRNomadAuthoredLocalMatrixApplied = true;
        obj.userData.jamosXRNomadAuthoredLocalMatrixReason = reason;
        obj.userData.jamosXRNomadAuthoredLocalMatrixPosition = {
            x: Number(position.x.toFixed(5)),
            y: Number(position.y.toFixed(5)),
            z: Number(position.z.toFixed(5)),
        };
        obj.userData.jamosXRNomadAuthoredLocalMatrixScale = {
            x: Number(safeScale.x.toFixed(5)),
            y: Number(safeScale.y.toFixed(5)),
            z: Number(safeScale.z.toFixed(5)),
        };
    });
}
function setObjectVisibleDeep(root, visible) {
    if (!root)
        return;
    root.traverse((obj) => { obj.visible = visible; });
}
function storeObjectLocalPoseOnce(root, key) {
    if (root.userData[key])
        return;
    root.userData[key] = {
        position: root.position.clone(),
        quaternion: root.quaternion.clone(),
        scale: root.scale.clone(),
    };
}
function restoreObjectLocalPose(root, key) {
    const pose = root.userData[key];
    if (!pose)
        return;
    if (pose.position)
        root.position.copy(pose.position);
    if (pose.quaternion)
        root.quaternion.copy(pose.quaternion);
    if (pose.scale)
        root.scale.copy(pose.scale);
}
function computeObjectBoxInLocalSpace(object, relativeTo) {
    if (!object || !relativeTo)
        return null;
    object.updateWorldMatrix(true, true);
    relativeTo.updateWorldMatrix(true, false);
    const worldBox = new THREE.Box3().setFromObject(object);
    const min = worldBox.min;
    const max = worldBox.max;
    if (!Number.isFinite(min.x) || !Number.isFinite(min.y) || !Number.isFinite(min.z)
        || !Number.isFinite(max.x) || !Number.isFinite(max.y) || !Number.isFinite(max.z))
        return null;
    if (worldBox.isEmpty())
        return null;
    const inverse = new THREE.Matrix4().copy(relativeTo.matrixWorld).invert();
    const localBox = new THREE.Box3();
    const corner = new THREE.Vector3();
    for (const x of [min.x, max.x]) {
        for (const y of [min.y, max.y]) {
            for (const z of [min.z, max.z]) {
                corner.set(x, y, z).applyMatrix4(inverse);
                localBox.expandByPoint(corner);
            }
        }
    }
    return localBox.isEmpty() ? null : localBox;
}
function applyProjectsDockStaticHeaderDepthClearance(dockRoot, staticBackGlassHeaderRest, cardLocalRoot, reason) {
    storeObjectLocalPoseOnce(dockRoot, XR_PROJECTS_DOCK_IMPORTED_LOCAL_POSE_KEY);
    restoreObjectLocalPose(dockRoot, XR_PROJECTS_DOCK_IMPORTED_LOCAL_POSE_KEY);
    const cached = dockRoot.userData[XR_PROJECTS_DOCK_STATIC_HEADER_CLEARANCE_KEY];
    let offsetZ = cached?.targetUuid === staticBackGlassHeaderRest.uuid
        && Number.isFinite(Number(cached?.offsetZ))
        ? Math.max(0, Number(cached?.offsetZ))
        : Number.NaN;
    const source = Number.isFinite(offsetZ) ? 'cached-exact-mesh-clearance' : 'measured-exact-mesh-clearance';
    const authoredDockBox = computeObjectBoxInLocalSpace(dockRoot, cardLocalRoot);
    const targetBox = computeObjectBoxInLocalSpace(staticBackGlassHeaderRest, cardLocalRoot);
    if (!Number.isFinite(offsetZ)) {
        offsetZ = authoredDockBox && targetBox
            ? Math.max(0, targetBox.max.z + XR_PROJECTS_DOCK_STATIC_HEADER_FRONT_CLEARANCE_Z - authoredDockBox.min.z)
            : 0;
    }
    const parent = dockRoot.parent;
    if (offsetZ > 0 && parent) {
        cardLocalRoot.updateWorldMatrix(true, false);
        parent.updateWorldMatrix(true, false);
        const originWorld = cardLocalRoot.localToWorld(new THREE.Vector3());
        const advancedWorld = cardLocalRoot.localToWorld(new THREE.Vector3(0, 0, offsetZ));
        const originParent = parent.worldToLocal(originWorld);
        const advancedParent = parent.worldToLocal(advancedWorld);
        dockRoot.position.add(advancedParent.sub(originParent));
    }
    dockRoot.updateWorldMatrix(true, true);
    const finalDockBox = computeObjectBoxInLocalSpace(dockRoot, cardLocalRoot);
    const finalTargetBox = computeObjectBoxInLocalSpace(staticBackGlassHeaderRest, cardLocalRoot);
    const finalGapZ = finalDockBox && finalTargetBox
        ? finalDockBox.min.z - finalTargetBox.max.z
        : null;
    const applied = offsetZ > 0 && finalGapZ != null
        && finalGapZ >= XR_PROJECTS_DOCK_STATIC_HEADER_FRONT_CLEARANCE_Z - 1e-5;
    dockRoot.userData[XR_PROJECTS_DOCK_STATIC_HEADER_CLEARANCE_KEY] = {
        authority: 'PASS69.198-exact-static-back-glass-header-rest-depth-clearance',
        targetName: staticBackGlassHeaderRest.name,
        targetUuid: staticBackGlassHeaderRest.uuid,
        axis: 'card-local-positive-z',
        requestedGapZ: XR_PROJECTS_DOCK_STATIC_HEADER_FRONT_CLEARANCE_Z,
        offsetZ: Number(offsetZ.toFixed(6)),
        authoredDockMinZ: authoredDockBox ? Number(authoredDockBox.min.z.toFixed(6)) : null,
        targetMaxZ: targetBox ? Number(targetBox.max.z.toFixed(6)) : null,
        finalDockMinZ: finalDockBox ? Number(finalDockBox.min.z.toFixed(6)) : null,
        finalTargetMaxZ: finalTargetBox ? Number(finalTargetBox.max.z.toFixed(6)) : null,
        finalGapZ: finalGapZ == null ? null : Number(finalGapZ.toFixed(6)),
        applied,
        source,
        yElevatorMotionChanged: false,
        folderPoseChanged: false,
        measuredOnceReusedAcrossIndexedCards: true,
        reason,
    };
    return { applied, offsetZ, finalGapZ, source };
}
function applyProjectsAccessoryAuthoredCardLocalPose(accessoryHost, card, index, reason) {
    accessoryHost.position.set(XR_PROJECTS_ACCESSORY_HOST_AUTHORED_POSITION.x, XR_PROJECTS_ACCESSORY_HOST_AUTHORED_POSITION.y, XR_PROJECTS_ACCESSORY_HOST_AUTHORED_POSITION.z);
    accessoryHost.quaternion.set(XR_PROJECTS_ACCESSORY_HOST_AUTHORED_QUATERNION.x, XR_PROJECTS_ACCESSORY_HOST_AUTHORED_QUATERNION.y, XR_PROJECTS_ACCESSORY_HOST_AUTHORED_QUATERNION.z, XR_PROJECTS_ACCESSORY_HOST_AUTHORED_QUATERNION.w);
    accessoryHost.scale.set(XR_PROJECTS_ACCESSORY_HOST_AUTHORED_SCALE.x, XR_PROJECTS_ACCESSORY_HOST_AUTHORED_SCALE.y, XR_PROJECTS_ACCESSORY_HOST_AUTHORED_SCALE.z);
    accessoryHost.userData.jamosXRProjectsAccessoryAuthoredCardLocalPose = {
        authority: 'PASS69.142-explicit-authored-card-local-accessory-host-pose',
        indexedCard: index,
        parentCardRoot: card.authoredRoot.name || null,
        position: { ...XR_PROJECTS_ACCESSORY_HOST_AUTHORED_POSITION },
        quaternion: { ...XR_PROJECTS_ACCESSORY_HOST_AUTHORED_QUATERNION },
        scale: { ...XR_PROJECTS_ACCESSORY_HOST_AUTHORED_SCALE },
        dockLocalScaleMutated: false,
        folderRuntimeBoundsFit: false,
        reason,
    };
}
function findUniqueExactObject(root, exactName) {
    let found = null;
    let count = 0;
    root.traverse((object) => {
        if (object.name !== exactName)
            return;
        count++;
        if (!found)
            found = object;
    });
    return count === 1 ? found : null;
}
function findUniqueAuthoredObject(root, authoredName) {
    const sanitizedName = THREE.PropertyBinding.sanitizeNodeName(authoredName);
    let found = null;
    let count = 0;
    root.traverse((object) => {
        if (object.name !== authoredName && object.name !== sanitizedName)
            return;
        count++;
        if (!found)
            found = object;
    });
    return count === 1 ? found : null;
}
function objectIsWithin(object, ancestor) {
    let cursor = object;
    while (cursor) {
        if (cursor === ancestor)
            return true;
        cursor = cursor.parent;
    }
    return false;
}
function resolveProjectsDockAssetContract(scene) {
    const assetRoot = findUniqueExactObject(scene, XR_PROJECTS_DOCK_ASSET_ROOT_NAME);
    const dockRoot = findUniqueExactObject(scene, XR_PROJECTS_DOCK_ROOT_NAME);
    const folderIconRoot = findUniqueExactObject(scene, XR_PROJECTS_DOCK_FOLDER_ICON_ROOT_NAME);
    const folderIconTrigger = findUniqueExactObject(scene, XR_PROJECTS_DOCK_FOLDER_ICON_TRIGGER_NAME);
    if (!assetRoot || !dockRoot || !folderIconRoot || !folderIconTrigger)
        return null;
    if (!objectIsWithin(dockRoot, assetRoot))
        return null;
    if (!objectIsWithin(folderIconRoot, dockRoot))
        return null;
    if (!objectIsWithin(folderIconTrigger, folderIconRoot))
        return null;
    return { scene, assetRoot, dockRoot, folderIconRoot, folderIconTrigger };
}
function resolveProjectsFolderAssetContract(scene) {
    const assetRoot = findUniqueExactObject(scene, XR_PROJECTS_FOLDER_ASSET_ROOT_NAME);
    const folderRoot = findUniqueExactObject(scene, XR_PROJECTS_FOLDER_RIG_ROOT_NAME);
    const masterHinge = findUniqueExactObject(scene, XR_PROJECTS_FOLDER_MASTER_HINGE_NAME);
    const movingAssembly = findUniqueExactObject(scene, XR_PROJECTS_FOLDER_MOVING_ASSEMBLY_NAME);
    const staticBackRoot = findUniqueExactObject(scene, XR_PROJECTS_FOLDER_STATIC_BACK_NAME);
    const staticBackGlassHeaderRest = findUniqueAuthoredObject(scene, XR_PROJECTS_FOLDER_STATIC_BACK_GLASS_HEADER_REST_NAME);
    if (!assetRoot || !folderRoot || !masterHinge || !movingAssembly || !staticBackRoot
        || !staticBackGlassHeaderRest)
        return null;
    if (!objectIsWithin(folderRoot, assetRoot))
        return null;
    if (!objectIsWithin(masterHinge, folderRoot))
        return null;
    if (!objectIsWithin(movingAssembly, masterHinge))
        return null;
    if (!objectIsWithin(staticBackRoot, folderRoot) || objectIsWithin(staticBackRoot, masterHinge))
        return null;
    if (!objectIsWithin(staticBackGlassHeaderRest, staticBackRoot))
        return null;
    return {
        scene, assetRoot, folderRoot, masterHinge, movingAssembly, staticBackRoot, staticBackGlassHeaderRest,
    };
}
function sanitizeProjectsRuntimeName(value) {
    return String(value || 'project')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'project';
}
function resolveProjectsCardProjectName(card, index) {
    const source = String(card.name || card.authoredRoot.name || `project-${index}`);
    const exactPrefix = `xr-projects-base-index-${index}-`;
    const suffix = source.startsWith(exactPrefix) ? source.slice(exactPrefix.length) : source;
    return sanitizeProjectsRuntimeName(suffix.replace(/-card$/i, ''));
}
function applyProjectsFolderRuntimeIdentity(host, contract, card, index, reason) {
    const projectName = resolveProjectsCardProjectName(card, index);
    const runtimeRootName = `xr-projects-folder-base-index-${index}-${projectName}-card-root`;
    contract.assetRoot.name = runtimeRootName;
    contract.scene.name = `XRProjectsFolderAccessoryDecoded_${index}_${projectName}`;
    host.name = `xr-projects-accessory-host-indexing-${index}-${projectName}-card-root`;
    contract.assetRoot.userData.jamosXRProjectsFolderRuntimeIdentity = {
        authority: 'PASS69.139-card-indexed-folder-runtime-root',
        cardIndex: index,
        projectName,
        runtimeRootName,
        stableRigRootName: contract.folderRoot.name,
        masterHingeName: contract.masterHinge.name,
        reason,
    };
    return projectName;
}
function prepareProjectsFolderDocForSpotlitCard(folderDoc, dockRoot, authoredFolderRoot, card, index, reason) {
    applyNomadAuthoredLocalMatrixHierarchy(folderDoc, reason);
    storeObjectLocalPoseOnce(folderDoc, 'jamosXRProjectsFolderDocAuthoredLocalPose');
    restoreObjectLocalPose(folderDoc, 'jamosXRProjectsFolderDocAuthoredLocalPose');
    folderDoc.visible = true;
    setObjectVisibleDeep(dockRoot, true);
    setObjectVisibleDeep(authoredFolderRoot, true);
    applyProjectsAccessoryAuthoredCardLocalPose(folderDoc, card, index, reason);
    dockRoot.userData.jamosXRProjectsDockVisibleOnIndexedCard = index;
    dockRoot.userData.jamosXRProjectsDockPlacementAuthority =
        'PASS69.142-imported-dock-local-pose-under-explicit-accessory-host';
    dockRoot.userData.jamosXRProjectsDockRuntimeScaleMutation = false;
}
function collectImmersiveSectionSpecialRoots(scene, cardRoots) {
    // PASS69.94: special roots must be section-level siblings, not every nested
    // mesh whose name contains "dock". The previous scene-wide traversal could
    // flatten the Projects folder-doc hierarchy during suspendRecord() and could
    // choose a nested dock child instead of the shared folder-doc root.
    const specials = new Map();
    const cardSet = new Set(cardRoots);
    const root = resolveImmersiveSectionRailRoot(scene);
    for (const child of root.children) {
        if (cardSet.has(child))
            continue;
        if (!child.name)
            continue;
        if (String(child.name || '').toLowerCase().includes('folder-doc') || String(child.name || '').toLowerCase().includes('folder_dock') || String(child.name || '').toLowerCase().includes('dock')) {
            applyNomadAuthoredLocalMatrixHierarchy(child, 'collect-projects-special-root-from-section-glb');
        }
        specials.set(child.name, child);
    }
    return specials;
}
class ImmersiveSectionRailLiveHierarchyCache {
    loader = createGLTFLoader();
    records = new Map();
    activeKey = null;
    pendingProjectsFolderDocIndex = null;
    projectsAccessoryHost = new THREE.Group();
    projectsDockAssetContract = null;
    projectsFolderAssetContract = null;
    projectsAccessoryCompositionPromise = null;
    projectsAccessoryRecords = {
        dock: { kind: 'dock', url: XR_PROJECTS_ACCESSORY_URLS.dock, scene: null, loaded: false, failed: false, promise: null },
        folder: { kind: 'folder', url: XR_PROJECTS_ACCESSORY_URLS.folder, scene: null, loaded: false, failed: false, promise: null },
    };
    constructor() {
        this.projectsAccessoryHost.name = 'XRProjectsSpotlightAccessoryHost_Unbound';
        this.projectsAccessoryHost.visible = false;
        this.projectsAccessoryHost.userData.jamosXRProjectsSpotlightAccessoryAuthority = 'PASS69.142-eager-pooled-indexed-card-singleton-dock-folder-composition';
    }
    isLoaded(key) {
        return !!(key && this.records.get(key)?.loaded);
    }
    // PASS69.122 — read-only access to a decoded authored hierarchy for GPU
    // warmup traversal. Never triggers a load and never mutates record state.
    peekLoadedScene(key) {
        if (!key)
            return null;
        const record = this.records.get(key);
        return record?.loaded ? record.scene : null;
    }
    preload(key) {
        if (!key)
            return Promise.resolve(null);
        if (isActiveProjectsRouteKey(key))
            void this.preloadProjectsAccessoryComposition('projects-section-preload-batch');
        const url = IMMERSIVE_SECTION_RAIL_LIVE_HIERARCHY_URLS[key];
        if (!url)
            return Promise.resolve(null);
        const existing = this.records.get(key);
        if (existing?.loaded)
            return Promise.resolve(existing);
        if (existing?.promise)
            return existing.promise.then((record) => record).catch(() => null);
        const dormantRoot = new THREE.Group();
        dormantRoot.name = `ImmersiveSectionRailLiveHierarchyDormant_${key}`;
        dormantRoot.visible = false;
        const record = {
            key,
            url,
            scene: new THREE.Group(),
            dormantRoot,
            cardRoots: [],
            cards: [],
            cardByIndex: new Map(),
            cardByName: new Map(),
            specialRoots: new Map(),
            loaded: false,
            mounted: false,
            failed: false,
            state: 'loading',
            revision: 0,
            promise: null,
        };
        this.records.set(key, record);
        record.promise = new Promise((resolve, reject) => {
            loadGLTFWithJamOSAssetFallback(this.loader, url, (gltf) => {
                const scene = (gltf.scene || new THREE.Group());
                scene.name = `ImmersiveSectionRailLiveHierarchy_${key}`;
                const roots = collectImmersiveSectionCardRoots(scene);
                if (key === 'projects') {
                    const actualNames = roots.map((root) => String(root.name || ''));
                    const hierarchyValid = actualNames.length === XR_PROJECTS_EXPECTED_CARD_ROOT_NAMES.length
                        && XR_PROJECTS_EXPECTED_CARD_ROOT_NAMES.every((expected, index) => actualNames[index] === expected);
                    scene.userData.jamosXRProjectsAuthoredHierarchyValidation = {
                        valid: hierarchyValid,
                        expected: Array.from(XR_PROJECTS_EXPECTED_CARD_ROOT_NAMES),
                        actual: actualNames,
                        policy: 'PASS69.130-exact-direct-child-index-contract-fail-closed',
                    };
                    if (!hierarchyValid) {
                        const error = new Error(`Invalid XR Projects authored card hierarchy: ${actualNames.join(', ')}`);
                        record.loaded = false;
                        record.failed = true;
                        record.state = 'unloaded';
                        record.error = error;
                        record.promise = null;
                        reject(error);
                        return;
                    }
                }
                for (const root of roots)
                    hardenImmersiveSectionRailLuminanceOnce(root, key);
                const cards = roots.map((root, i) => createImmersiveSectionCardLiveRecord(key, root, i)).sort((a, b) => a.index - b.index);
                record.scene = scene;
                record.cardRoots = cards.map((card) => card.authoredRoot);
                record.cards = cards;
                record.cardByIndex.clear();
                record.cardByName.clear();
                for (const card of cards) {
                    record.cardByIndex.set(card.index, card);
                    record.cardByName.set(card.name, card);
                }
                record.specialRoots = collectImmersiveSectionSpecialRoots(scene, record.cardRoots);
                record.loaded = true;
                if (isActiveProjectsRouteKey(key) && this.activeKey === key && this.pendingProjectsFolderDocIndex != null) {
                    // Re-apply any spotlit folder/doc/dock ownership request that arrived
                    // before the Projects section GLB finished decoding.
                    queueMicrotask(() => {
                        try {
                            this.moveProjectsFolderDocToIndexedCard(this.pendingProjectsFolderDocIndex);
                        }
                        catch { }
                    });
                }
                record.mounted = false;
                record.failed = false;
                record.state = 'decoded';
                record.error = undefined;
                record.revision++;
                dormantRoot.add(scene);
                scene.userData.jamosXRAuthoredImmersiveCardRailLiveHierarchy = true;
                scene.userData.jamosXRAuthoredImmersiveCardRailSection = key;
                scene.userData.jamosXRAuthoredImmersiveCardRailCardRootCount = roots.length;
                scene.userData.jamosXRSectionResourceBoundaryState = 'decoded-dormant';
                resolve(record);
            }, undefined, (error) => {
                record.loaded = false;
                record.failed = true;
                record.state = 'unloaded';
                record.error = error;
                reject(error);
            });
        });
        return record.promise.then((record) => record).catch(() => null);
    }
    activateBoundary(key) {
        const previousKey = this.activeKey;
        if (previousKey !== key && previousKey && isActiveProjectsRouteKey(previousKey)) {
            this.suspendProjectsAccessories('projects-boundary-switch');
        }
        this.activeKey = key;
        if (key && isActiveProjectsRouteKey(key))
            void this.preloadProjectsAccessoryComposition('projects-boundary-activate');
        for (const [recordKey, record] of this.records) {
            if (recordKey === key) {
                record.state = record.mounted ? 'active' : record.loaded ? 'entering' : 'loading';
            }
            else if (record.loaded) {
                this.suspendRecord(record);
            }
            record.revision++;
        }
        if (!key || !isActiveProjectsRouteKey(key))
            this.suspendProjectsAccessories('projects-boundary-inactive');
    }
    suspendInactive(activeKey) {
        for (const [recordKey, record] of this.records)
            if (recordKey !== activeKey && record.loaded)
                this.suspendRecord(record);
        if (!activeKey || !isActiveProjectsRouteKey(activeKey))
            this.suspendProjectsAccessories('suspend-inactive-projects-accessories');
    }
    loadProjectsAccessory(kind) {
        const record = this.projectsAccessoryRecords[kind];
        if (record.loaded && record.scene)
            return Promise.resolve(record.scene);
        if (record.promise)
            return record.promise;
        record.failed = false;
        record.error = undefined;
        record.promise = new Promise((resolve) => {
            loadGLTFWithJamOSAssetFallback(this.loader, record.url, (gltf) => {
                const scene = (gltf.scene || new THREE.Group());
                scene.name = kind === 'dock' ? 'XRProjectsIconDockAccessoryDecoded' : 'XRProjectsFolderAccessoryDecoded_Unbound';
                scene.visible = true;
                scene.userData.jamosXRProjectsAccessoryKind = kind;
                scene.userData.jamosXRProjectsAccessoryUrl = record.url;
                scene.userData.jamosXRProjectsAccessoryLifecycle = 'eager-pooled-projects-accessory-composition';
                const contract = kind === 'dock'
                    ? resolveProjectsDockAssetContract(scene)
                    : resolveProjectsFolderAssetContract(scene);
                if (!contract) {
                    record.loaded = false;
                    record.failed = true;
                    record.error = new Error(`Invalid exact ${kind} GLB object contract: ${record.url}`);
                    record.promise = null;
                    scene.userData.jamosXRProjectsAccessoryContractError = String(record.error);
                    resolve(null);
                    return;
                }
                if (kind === 'dock')
                    this.projectsDockAssetContract = contract;
                else
                    this.projectsFolderAssetContract = contract;
                // PASS69.142: dock and folder decode as one eager pooled composition.
                // Both remain hierarchy-active while bound; closed/open is transform only.
                setObjectVisibleDeep(scene, true);
                hardenImmersiveSectionRailLuminanceOnce(scene, 'projects');
                record.scene = scene;
                record.loaded = true;
                record.failed = false;
                record.promise = null;
                this.projectsAccessoryHost.add(scene);
                scene.userData.jamosXRProjectsAccessoryExactObjectContract = {
                    authority: 'PASS69.139-exact-GLB-object-references-retained-after-decode',
                    kind,
                    noAliasLookup: true,
                    noRegexLookup: true,
                    noFallbackRoot: true,
                };
                resolve(scene);
            }, undefined, (error) => {
                record.loaded = false;
                record.failed = true;
                record.error = error;
                record.promise = null;
                resolve(null);
            });
        });
        return record.promise;
    }
    preloadProjectsAccessoryComposition(reason) {
        if (this.projectsAccessoryRecords.dock.loaded
            && this.projectsAccessoryRecords.folder.loaded
            && this.projectsDockAssetContract
            && this.projectsFolderAssetContract) {
            return Promise.resolve(true);
        }
        if (this.projectsAccessoryCompositionPromise)
            return this.projectsAccessoryCompositionPromise;
        this.projectsAccessoryCompositionPromise = Promise.all([
            this.loadProjectsAccessory('dock'),
            this.loadProjectsAccessory('folder'),
        ]).then(([dockScene, folderScene]) => {
            const ready = !!dockScene
                && !!folderScene
                && !!this.projectsDockAssetContract
                && !!this.projectsFolderAssetContract;
            this.projectsAccessoryHost.userData.jamosXRProjectsAccessoryCompositionPreload = {
                authority: 'PASS69.142-eager-pooled-accessory-batch',
                ready,
                dockLoaded: !!dockScene,
                folderLoaded: !!folderScene,
                reason,
            };
            if (ready && this.activeKey && isActiveProjectsRouteKey(this.activeKey) && this.pendingProjectsFolderDocIndex != null) {
                this.mountProjectsAccessoriesToIndexedCard(this.pendingProjectsFolderDocIndex, `${reason}:composition-ready-current-owner`);
            }
            return ready;
        }).catch(() => false).finally(() => {
            this.projectsAccessoryCompositionPromise = null;
        });
        return this.projectsAccessoryCompositionPromise;
    }
    getActiveProjectsBoundaryKey() {
        const key = this.activeKey;
        return key && isActiveProjectsRouteKey(key) ? key : null;
    }
    getProjectsBoundaryCardCount(key = this.getActiveProjectsBoundaryKey()) {
        if (!key)
            return 0;
        if (key === 'projects')
            return XR_INDEX_ATLAS.projects.cardCount;
        const subsectionKey = resolveXRProjectsSubsectionRouteKey(key);
        return subsectionKey ? XR_PROJECTS_SUBSECTION_EXPECTED_ITEM_IDS[subsectionKey].length : 0;
    }
    normalizeProjectsBoundaryCardIndex(index) {
        const numeric = typeof index === 'number' ? index : Number(index);
        if (!Number.isInteger(numeric))
            return null;
        const count = this.getProjectsBoundaryCardCount();
        return numeric >= 0 && numeric < count ? numeric : null;
    }
    mountProjectsAccessoriesToIndexedCard(index, reason) {
        const boundaryKey = this.getActiveProjectsBoundaryKey();
        const record = boundaryKey ? this.records.get(boundaryKey) : null;
        if (!record?.loaded)
            return false;
        const card = record.cardByIndex.get(index) ?? null;
        if (!card)
            return false;
        const dockContract = this.projectsDockAssetContract;
        const folderContract = this.projectsFolderAssetContract;
        if (!dockContract || !folderContract)
            return false;
        const dockAssetRoot = dockContract.scene;
        const folderAssetRoot = folderContract.scene;
        if (dockAssetRoot.parent !== this.projectsAccessoryHost)
            this.projectsAccessoryHost.add(dockAssetRoot);
        if (folderAssetRoot.parent !== this.projectsAccessoryHost)
            this.projectsAccessoryHost.add(folderAssetRoot);
        this.pendingProjectsFolderDocIndex = index;
        this.projectsAccessoryHost.visible = true;
        card.authoredRoot.add(this.projectsAccessoryHost);
        const projectName = applyProjectsFolderRuntimeIdentity(this.projectsAccessoryHost, folderContract, card, index, reason);
        setObjectVisibleDeep(dockContract.dockRoot, true);
        folderContract.scene.visible = true;
        folderContract.assetRoot.visible = true;
        setObjectVisibleDeep(folderContract.folderRoot, true);
        prepareProjectsFolderDocForSpotlitCard(this.projectsAccessoryHost, dockContract.dockRoot, folderContract.folderRoot, card, index, reason);
        this.projectsAccessoryHost.userData.jamosXRProjectsSharedFolderDocAuthority = 'PASS69.142-eager-pooled-singleton-accessory-host-current-spotlit-card';
        this.projectsAccessoryHost.userData.jamosXRProjectsSharedFolderDocIndexedCard = index;
        this.projectsAccessoryHost.userData.jamosXRProjectsSharedFolderDocProjectName = projectName;
        this.projectsAccessoryHost.userData.jamosXRProjectsSharedFolderDocMoveReason = reason;
        this.projectsAccessoryHost.userData.jamosXRProjectsAccessoryOwnership = {
            authority: 'PASS69.142-eager-pooled-dock-folder-sibling-card-media-isolation',
            boundaryKey,
            cardIndex: index,
            projectName,
            hostName: this.projectsAccessoryHost.name,
            hostParent: card.authoredRoot.name || null,
            dockAssetParent: dockAssetRoot.parent?.name ?? null,
            folderAssetParent: folderAssetRoot?.parent?.name ?? null,
            dockRoot: dockContract.dockRoot.name,
            exactFolderIconRoot: dockContract.folderIconRoot.name,
            exactFolderIconTrigger: dockContract.folderIconTrigger.name,
            folderRuntimeRoot: folderContract.assetRoot.name,
            stableFolderRigRoot: folderContract.folderRoot.name,
            masterHinge: folderContract.masterHinge.name,
            exactStaticBackGlassHeaderRest: folderContract.staticBackGlassHeaderRest.name,
            dockOwnsFolder: folderAssetRoot.parent === dockAssetRoot,
            folderOwnsDock: dockAssetRoot.parent === folderAssetRoot,
            reason,
        };
        return true;
    }
    async ensureProjectsAccessoryCompositionToIndexedCard(index, reason = 'ensure-projects-eager-pooled-accessory-composition') {
        const boundaryKey = this.getActiveProjectsBoundaryKey();
        const normalizedIndex = this.normalizeProjectsBoundaryCardIndex(index);
        if (!boundaryKey || normalizedIndex == null)
            return false;
        this.pendingProjectsFolderDocIndex = normalizedIndex;
        const ready = await this.preloadProjectsAccessoryComposition(reason);
        if (!ready || this.activeKey !== boundaryKey || this.pendingProjectsFolderDocIndex !== normalizedIndex)
            return false;
        return this.mountProjectsAccessoriesToIndexedCard(normalizedIndex, reason);
    }
    moveProjectsFolderDocToIndexedCard(index) {
        const normalizedIndex = index == null ? null : this.normalizeProjectsBoundaryCardIndex(index);
        this.pendingProjectsFolderDocIndex = normalizedIndex;
        if (normalizedIndex == null) {
            this.suspendProjectsAccessories('no-spotlit-project-card');
            return false;
        }
        if (!this.projectsAccessoryRecords.dock.loaded || !this.projectsAccessoryRecords.folder.loaded)
            return false;
        return this.mountProjectsAccessoriesToIndexedCard(normalizedIndex, 'move-loaded-projects-accessories-to-indexed-card');
    }
    getProjectsAuthoredCardRoot(index) {
        const normalizedIndex = index == null ? null : this.normalizeProjectsBoundaryCardIndex(index);
        const boundaryKey = this.getActiveProjectsBoundaryKey();
        const record = boundaryKey ? this.records.get(boundaryKey) : null;
        if (!record?.loaded || normalizedIndex == null)
            return null;
        return record.cardByIndex.get(normalizedIndex)?.authoredRoot ?? null;
    }
    getProjectsFolderDocCardBinding(index) {
        const normalizedIndex = index == null ? null : this.normalizeProjectsBoundaryCardIndex(index);
        const boundaryKey = this.getActiveProjectsBoundaryKey();
        const record = boundaryKey ? this.records.get(boundaryKey) : null;
        if (!record?.loaded
            || normalizedIndex == null
            || !this.projectsAccessoryRecords.dock.loaded
            || !this.projectsAccessoryRecords.folder.loaded)
            return null;
        const card = record.cardByIndex.get(normalizedIndex) ?? null;
        if (!card)
            return null;
        const dockContract = this.projectsDockAssetContract;
        const folderContract = this.projectsFolderAssetContract;
        if (!dockContract || !folderContract)
            return null;
        return {
            cardIndex: normalizedIndex,
            card,
            folderDocRoot: this.projectsAccessoryHost,
            dockRoot: dockContract.dockRoot,
            folderIconRoot: dockContract.folderIconRoot,
            folderIconTrigger: dockContract.folderIconTrigger,
            cardLocalRoot: card.authoredRoot,
            folderSceneRoot: folderContract.scene,
            folderRuntimeRoot: folderContract.assetRoot,
            folderRoot: folderContract.folderRoot,
            masterHinge: folderContract.masterHinge,
            movingAssembly: folderContract.movingAssembly,
            staticBackRoot: folderContract.staticBackRoot,
            staticBackGlassHeaderRest: folderContract.staticBackGlassHeaderRest,
        };
    }
    hasProjectsAccessoryCompositionReady() {
        return this.projectsAccessoryRecords.dock.loaded
            && this.projectsAccessoryRecords.folder.loaded
            && !!this.projectsDockAssetContract
            && !!this.projectsFolderAssetContract;
    }
    suspendProjectsAccessories(reason = 'suspend-projects-accessories') {
        this.projectsAccessoryHost.parent?.remove(this.projectsAccessoryHost);
        this.projectsAccessoryHost.visible = false;
        this.projectsAccessoryHost.userData.jamosXRProjectsAccessoryDormantReason = reason;
        if (this.projectsDockAssetContract)
            setObjectVisibleDeep(this.projectsDockAssetContract.dockRoot, false);
        if (this.projectsFolderAssetContract) {
            this.projectsFolderAssetContract.scene.visible = false;
            this.projectsFolderAssetContract.assetRoot.visible = false;
            setObjectVisibleDeep(this.projectsFolderAssetContract.folderRoot, false);
        }
    }
    suspendRecord(record) {
        for (const card of record.cards) {
            if (card.runtimeRoot)
                card.runtimeRoot.remove(card.authoredRoot);
            record.dormantRoot.add(card.authoredRoot);
            card.authoredRoot.visible = false;
            card.runtimeRoot = null;
            card.isMounted = false;
            card.isIndexed = false;
        }
        for (const root of record.specialRoots.values()) {
            record.dormantRoot.add(root);
            root.visible = false;
        }
        record.mounted = false;
        record.state = 'dormant';
        record.revision++;
    }
    bindCardRootToGeneratedMount(key, cardIndex, mount, opts = {}) {
        if (!key)
            return null;
        const url = IMMERSIVE_SECTION_RAIL_LIVE_HIERARCHY_URLS[key];
        if (!url)
            return null;
        const install = (record) => {
            if (!record?.loaded || record.failed)
                return null;
            // PASS69.106: exact index ownership only. Never modulo-reuse an authored
            // Projects card root for another index; that made poster/card art appear
            // random and allowed later Project cards to borrow earlier roots.
            const cardRecord = record.cardByIndex.get(cardIndex) ?? null;
            if (!cardRecord) {
                record.error = `missing-authored-card-index:${cardIndex}`;
                record.revision++;
                return null;
            }
            const source = cardRecord.authoredRoot;
            if (source.parent !== mount) {
                mount.clear();
                restoreCardInternalSafeTransform(source);
                normalizeAuthoredSectionCardRootToRuntimeSlot(source, { fitWidth: opts.fitWidth, fitHeight: opts.fitHeight, source: opts.source });
                markImmersiveSectionLiveCardRoot(source, key, cardRecord.index, url);
                source.name = source.name || `${key}-index-${cardRecord.index}-card`;
                if (opts.renderOrder !== undefined) {
                    for (let i = 0; i < cardRecord.meshRoots.length; i++) {
                        const mesh = cardRecord.meshRoots[i];
                        mesh.renderOrder = opts.renderOrder ?? mesh.renderOrder;
                    }
                }
                mount.add(source);
            }
            mount.visible = true;
            mount.userData.jamosXRAuthoredImmersiveSectionRailLiveMount = true;
            mount.userData.jamosXRAuthoredImmersiveSectionRailSection = key;
            mount.userData.jamosXRAuthoredImmersiveSectionRailIndex = cardRecord.index;
            mount.userData.jamosXRSectionResourceBoundary = key;
            mount.userData.cardRootName = cardRecord.name;
            mount.userData.sourceUrl = url;
            mount.userData.pass6996AuthoredCardBinding = 'direct-live-card-root-no-shell-instance-no-clone';
            source.visible = true;
            source.userData.jamosXRAuthoredImmersiveCardRailSourceRootName = cardRecord.name;
            source.userData.jamosXRAuthoredImmersiveCardRailScale = Number((source.scale.x || 1).toFixed(5));
            source.userData.jamosXRAuthoredImmersiveCardRailFitPolicy = 'runtime-slot-frame-fit-neutralized-baked-rail-offset';
            cardRecord.runtimeRoot = mount;
            cardRecord.isMounted = true;
            cardRecord.isIndexed = false;
            record.mounted = true;
            record.state = this.activeKey === key ? 'active' : 'decoded';
            record.revision++;
            if (isActiveProjectsRouteKey(key) && this.activeKey === key && this.pendingProjectsFolderDocIndex === cardIndex) {
                try {
                    this.moveProjectsFolderDocToIndexedCard(cardIndex);
                }
                catch { }
            }
            return cardRecord;
        };
        const existing = this.records.get(key);
        if (existing?.loaded && !existing.failed)
            return install(existing);
        void this.preload(key).then((record) => { install(record); });
        return null;
    }
    getDiagnostics() {
        const out = {};
        for (const [key, record] of this.records) {
            out[key] = {
                url: record.url,
                state: record.state,
                loaded: record.loaded,
                mounted: record.mounted,
                failed: record.failed,
                active: this.activeKey === key,
                cardRoots: record.cards.map((r) => r.name),
                cardCount: record.cards.length,
                specialRoots: Array.from(record.specialRoots.keys()),
                revision: record.revision,
                error: record.error instanceof Error ? record.error.message : record.error ? String(record.error) : null,
            };
        }
        out.projectsAccessories = {
            activeIndex: this.pendingProjectsFolderDocIndex,
            hostParent: this.projectsAccessoryHost.parent?.name ?? null,
            hostVisible: this.projectsAccessoryHost.visible,
            dock: {
                url: this.projectsAccessoryRecords.dock.url,
                loaded: this.projectsAccessoryRecords.dock.loaded,
                failed: this.projectsAccessoryRecords.dock.failed,
            },
            folder: {
                url: this.projectsAccessoryRecords.folder.url,
                loaded: this.projectsAccessoryRecords.folder.loaded,
                failed: this.projectsAccessoryRecords.folder.failed,
                policy: 'explicit-folder-intent-only',
            },
        };
        return out;
    }
}
const immersiveSectionRailLiveHierarchyCache = new ImmersiveSectionRailLiveHierarchyCache();
export class ImmersiveCardRailXR {
    object3d;
    opts;
    cardsRoot = new THREE.Group();
    hitObjects = [];
    runtimeTextures = new Set();
    runtimeGeometries = new Set();
    runtimeMaterials = new Set();
    sectionRailLiveHierarchyCache = immersiveSectionRailLiveHierarchyCache;
    aquaGlassAuthority = null;
    accessibilityAccentAuthority = null;
    // PASS69.122 — GPU warmup provider (renderer/camera/scene) supplied by the
    // integration layer. Optional by design: absent provider == PASS69.121 path.
    gpuWarmupProvider = null;
    // PASS69.509 — typed resource admission is a scheduling authority only.
    // Route semantics remain owned by the existing route transition state.
    resourceAdmissionAuthority = null;
    lastShellSettledMode = null;
    tmpPose = { x: 0, y: 0, z: 0, ry: 0, scale: 1, opacity: 1 };
    tmpRoutePose = { x: 0, y: 0, z: 0, ry: 0, scale: 1, opacity: 1 };
    tmpRouteTextSample = { sharpness: 1, visibleAmount: 1, bloom: 0, blurScale: 1.01 };
    spotlightScaleModeController = new XRSpotlightScaleModeController(2);
    spotlightRailGapModeController = new XRSpotlightRailGapModeController({
        defaultGap: XR_IMMERSIVE_RAIL_SPACING_BASELINE,
        minimumGap: XR_IMMERSIVE_RAIL_SPACING_MIN,
        maximumGap: XR_IMMERSIVE_RAIL_SPACING_MAX,
    });
    unsubscribeSpotlightScaleRailGap = () => undefined;
    railSpacingProfileRevision = 0;
    railProfileGapCommandHandlers = Object.freeze({
        'apply-default-profile-gap': (reason) => {
            this.beginLayoutTransition(`rail-profile-gap:${reason}`);
            this.requestDeveloperCardControlFrameWork(`rail-profile-gap:${reason}`);
        },
        'apply-maximum-gap': () => undefined,
        'retain-default-profile-gap': () => undefined,
        'retain-maximum-gap': () => undefined,
        'store-default-profile-gap': () => undefined,
    });
    cards = [];
    projectAuthoredRuntimeVisible = false;
    projectAuthoredRuntimeIndex = null;
    sectionGeneratedComponentRecords = new Map();
    homeGraphicSlots = new Set();
    activeSectionResourceBoundaryKey = null;
    sectionBoundaryRevision = 0;
    activeRouteKey = '';
    sectionRouteDescriptor = null;
    projectsRootIndexBeforeSubsection = XR_PROJECTS_MORE_INDEX;
    // PASS69.148 — the immutable XR_INDEX_ATLAS owns section/card identity.
    // The active loaded card roots are presentation only; they never become a
    // second semantic section directory or index authority.
    currentSectionId = 'home';
    spotlightAuthority = new XRSpotlightIndexAuthority(XR_INDEX_ATLAS, 380, {
        onCardDeparted: (event) => this.handleCardHasBeenIndexed(event),
        onCardEntered: (event) => this.handleCardIndexing(event),
    });
    spotlightNowMs = 0;
    spotlightFromWorld = new THREE.Vector3();
    spotlightToWorld = new THREE.Vector3();
    normalRailCardScaleMultiplier = NORMAL_IMMERSIVE_CARD_SCALE_MIN;
    // PASS69.440 — preserve the authored 0.084m Projects poster-screen depth as
    // the runtime baseline while allowing explicit XR Developer Panel tuning.
    projectsPosterScreenDepth = XR_PROJECTS_POSTER_SCREEN_CLOSED_Z;
    railVisualDampingStrength = DEFAULT_RAIL_VISUAL_DAMPING;
    railConstraintDampingStrength = DEFAULT_RAIL_CONSTRAINT_DAMPING;
    gridVisualDampingStrength = DEFAULT_GRID_VISUAL_DAMPING;
    // Pass 52 runtime completion: per-card section-exit animation. When the
    // active card set changes (route change in immersive AR/VR), the old
    // cards are detached from `cards` into `exitingCards`, where they are
    // ticked each frame to fade opacity + collapse scale, then disposed
    // when the exit completes. This is the CardRail-equivalent
    // collapse/fade exit animation; without it cards snap-pop when
    // sections change. The new card set immediately starts its entry
    // animation in parallel, matching the CardRail "old fades while new
    // fans in" motion language.
    exitingCards = [];
    items = [];
    layout = "rail";
    requestedLayout = 'rail';
    layoutRevision = 0;
    layoutPhase = { kind: 'settled', layout: 'rail', revision: 0 };
    gridScalePresentation = { kind: GRID_SCALE_PRESENTATION.RAIL, revision: 0, reason: 'constructed' };
    layoutPresentationListeners = new Set();
    layoutPresentationReason = 'constructed';
    pendingLayoutRequest = null;
    pendingProjectsLayoutClose = null;
    layoutSpotlightSettled = true;
    gridTopology = buildXRGridTopology(0, 3);
    gridViewport = {
        firstVisibleRow: 0,
        targetFirstVisibleRow: 0,
        currentOffsetY: 0,
        targetOffsetY: 0,
        visibleRows: 3,
        totalRows: 0,
        phase: 'settled',
        revision: 0,
        initiator: null,
        lockedCardIndex: null,
        ownerSourceId: null,
    };
    gridInteractionOwner = { kind: 'idle' };
    gridViewportRearmRequested = false;
    gridJoystickReleasePending = false;
    gridHoverObservationIndex = -1;
    hoveredIndex = -1;
    accessibilityTarget = 0;
    accessibilityT = 0;
    itemSignature = "";
    lastDuplicatePoseLogAt = 0;
    // PASS69.90 — XR zenith hotpath budget: once the section-owned rail is visually
    // settled, do not re-run every card layout/interior/render-order pass at headset
    // frame rate.  Dirty events below wake the layout path only when navigation,
    // layout mode, accessibility morph, entry/exit animation, or Projects folder
    // elevator state actually changes.
    pass6990LayoutDirty = true;
    motionPresenterActive = true;
    // PASS69.92 — Home Projects card local media gate.  This is intentionally
    // local to the Home Projects card media plane; it is not XR box art, not a
    // backdrop, and not the Projects-section authored media/folder/dock system.
    homeProjectsPreviewIndex = null;
    homeProjectsPreviewDwellStartedAt = 0;
    homeProjectsPreviewPlaying = false;
    homeProjectsPreviewVideo = null;
    homeProjectsPreviewTexture = null;
    homeProjectsPreviewPosterTexture = null;
    homeProjectsPreviewGateActive = false;
    // PASS69.125 (C-07) — cancellable dwell timer state (no frame polling).
    homeProjectsPreviewDwellTimer = null;
    homeProjectsPreviewDwellGeneration = 0;
    homeProjectsPreviewDwellElapsed = false;
    disposedFlagForPreviewDwell() {
        try {
            return !this.object3d || !this.cards;
        }
        catch {
            return true;
        }
    }
    // PASS69.121 — route entry is prepared while the current section remains
    // rendered.  The destination authored hierarchy and generated support are
    // made ready incrementally, then committed atomically on an XR update frame.
    pendingRouteExclusiveTransition = null;
    routeExclusiveTransitionToken = 0;
    advancedRouteTransitionPresenter = new XRAdvancedCardRouteTransitionPresenter();
    routeTransitionAnimationMode = 'advanced';
    routeTransitionCommitHeld = false;
    routeTransitionShouldForcePending = () => true;
    routeTransitionCommitGate = (token) => this.advancedRouteTransitionPresenter.canCommit(token);
    routeTransitionHasActive = () => this.advancedRouteTransitionPresenter.hasActiveTransaction();
    routeTransitionUpdate = (dt) => this.advancedRouteTransitionPresenter.update(dt);
    routeTransitionResolvePose = (index, steady, out) => this.advancedRouteTransitionPresenter.resolvePresentedPose(index, steady, out);
    routeTransitionStart = (token, toSection, layout, reason) => this.beginAdvancedRouteStack(token, toSection, layout, reason);
    routeTransitionCommitDestination = (destinationIndex, reason) => this.beginAdvancedRouteUnstack(destinationIndex, reason);
    lastPrewarmedSectionKey = null;
    pendingAuthoredSectionCardBinds = new Map();
    pendingAuthoredSectionCardBindOrder = [];
    fulfilledAuthoredSectionCardBinds = new Set();
    activeSectionBindQueueActive = false;
    lastProgressiveAuthoredBindReportAt = 0;
    projectElevatorAuthority = new XRProjectElevatorAuthority();
    projectVideoMorphScaleController = new XRProjectVideoMorphScaleController();
    projectTheaterModeAtmosphere;
    projectFolderPresenter = new XRProjectFolderPresenter(this.projectElevatorAuthority);
    projectsTextGlyphCache = new XRProjectsSectionMeshTypefaceGlyphCache();
    blackBoxProjects3DTextSystem = new XRBlackBoxProjects3DTextSystem(this.projectsTextGlyphCache);
    folderProjects3DTextSystem = new XRFolderProjects3DTextSystem(this.projectsTextGlyphCache, {
        requestFiniteFrameWork: (reason) => this.opts.requestFiniteFrameWork(reason),
    });
    cardSpotlightTextExtrusionPresenter = new XRCardSpotlightTextExtrusionPresenter({
        maxCachedCardPairs: 6,
    });
    projectsBlackBoxSurfaceByCardRoot = new WeakMap();
    projectsTextSessionActive = false;
    projectsTextSessionRevision = 0;
    unsubscribeProjectsFolderTextLifecycle = null;
    projectDockPresenter = new XRProjectDockPresenter({
        id: 'XRProjectsSectionGLBDockPresenter',
        folderPresenter: this.projectFolderPresenter,
        requestFiniteFrameWork: (reason) => this.opts.requestFiniteFrameWork(reason),
        requestFolderOpen: (context) => this.requestProjectsFolderOpenWithVideoArbitration(`folder-icon:${context?.sourceId ?? context?.handedness ?? 'controller'}`),
    });
    projectVideoPlaybackAuthority;
    projectMediaSurfacePresenter;
    unsubscribeProjectVideoMorphScale = () => undefined;
    pendingProjectFolderOpenAfterVideoDefault = false;
    projectsSpotlightPayload = null;
    projectsSpotlightRevision = 0;
    projectsSpotlightFinalizePending = false;
    projectsSpotlightFinalizedKey = '';
    projectsMoreMenuLoader = createGLTFLoader();
    projectsMoreMenuState = {
        host: null,
        root: null,
        loadState: 'unloaded',
        loadPromise: null,
        revision: 0,
        loadAttempts: 0,
        lastError: null,
        activeCardIndex: null,
        attachedSpotlightRevision: null,
        hoveredKey: null,
        resolvedRuntimeNames: {},
        hitObjects: [],
    };
    projectsMoreMenuInteractionRegistrationAllowed = false;
    lastSectionSpotlightSideEffectKey = null;
    projectsIndexedOwnership = null;
    projectsOwnershipTransactionId = 0;
    // Pass 69.38.30 — UNIVERSAL HOVER-TO-SPOTLIGHT RESTORE:
    // Hover is again allowed to commit spotlight/focus for the rail, matching the
    // universal XR interaction rule: the card under the ray may become the
    // spotlit/indexed card, while joystick indexing remains authoritative too.
    constructor(items = [], options = {}) {
        this.opts = {
            ...DEFAULTS,
            ...options,
            frameTextureUrls: options.frameTextureUrls?.length ? options.frameTextureUrls.slice() : DEFAULTS.frameTextureUrls.slice(),
            callbacks: options.callbacks ?? {},
            textureLoader: options.textureLoader ?? DEFAULTS.textureLoader,
            name: options.name ?? DEFAULTS.name,
        };
        // PASS69.137: constructor options cannot bypass the positive-gap rail
        // contract.  This retires stale callers still supplying 2.56 before the
        // Developer Panel/runtime profile has a chance to apply its baseline.
        this.opts.spacing = THREE.MathUtils.clamp(Number.isFinite(this.opts.spacing) ? this.opts.spacing : XR_IMMERSIVE_RAIL_SPACING_BASELINE, XR_IMMERSIVE_RAIL_SPACING_MIN, XR_IMMERSIVE_RAIL_SPACING_MAX);
        this.opts.gridVisibleRows = Math.max(1, Math.round(this.opts.gridVisibleRows));
        this.gridViewport.visibleRows = this.opts.gridVisibleRows;
        this.aquaGlassAuthority = new XRImmersiveCardRailAquaGlassAuthority({
            requestFiniteFrameWork: (reason) => this.opts.requestFiniteFrameWork(reason),
        });
        this.accessibilityAccentAuthority = new XRCardRailAccessibilityAccentAuthority({ scope: 'immersive-card-rail' });
        this.unsubscribeProjectsFolderTextLifecycle = this.projectFolderPresenter.subscribeLifecycle((event) => {
            if (event.type === 'open-requested') {
                this.blackBoxProjects3DTextSystem.notifyFolderOpening(event.revision);
                publishJamOSXRSemanticSoundEvent('folder-open-committed', 'XRProjectFolderPresenter:open-requested', `xr-project-folder-open:${event.revision}`);
            }
            else if (event.type === 'opened-at-rest') {
                this.folderProjects3DTextSystem.notifyFolderOpened(event.revision);
            }
            else if (event.type === 'close-requested') {
                this.folderProjects3DTextSystem.notifyFolderClosing(event.revision);
                publishJamOSXRSemanticSoundEvent('folder-close-committed', 'XRProjectFolderPresenter:close-requested', `xr-project-folder-close:${event.revision}`);
            }
            else if (event.type === 'closed-at-rest') {
                this.blackBoxProjects3DTextSystem.notifyFolderClosed(event.revision);
            }
            this.object3d?.userData && (this.object3d.userData.jamosXRProjectsTextFolderLifecycle = event);
        });
        this.projectTheaterModeAtmosphere = new XRProjectTheaterModeAtmosphere({
            presentSpatialAtmosphereBlend: (blend, targetBlend, generation, reason) => {
                this.opts.presentProjectSpatialAtmosphereBlend(blend, targetBlend, generation, reason);
            },
        });
        this.projectVideoPlaybackAuthority = new XRProjectVideoPlaybackAuthority({
            requestFiniteFrameWork: (reason) => this.opts.requestFiniteFrameWork(reason),
            onTextureCommit: (cardIndex, texture, reason) => {
                this.setProjectCardMediaTexture(cardIndex, texture, 'live-video', reason);
            },
            onPosterRestore: (cardIndex, posterTexture, reason) => {
                this.setProjectCardMediaTexture(cardIndex, posterTexture, 'poster', reason);
            },
            onPlaybackOpen: (cardIndex, reason) => {
                this.markProjectsMediaOpen(cardIndex, reason);
            },
            onPlaybackClosed: (cardIndex, reason) => {
                this.markProjectsMediaClosed(cardIndex, reason);
            },
            onVideoPlaybackStarted: (cardIndex, reason) => {
                this.opts.onProjectVideoStarted(cardIndex, reason);
            },
            onVideoPlaybackStopped: (cardIndex, reason) => {
                this.opts.onProjectVideoStopped(cardIndex, reason);
            },
            onPlaybackEvent: (event) => {
                this.opts.onProjectVideoEvent(event);
            },
            onSnapshot: (snapshot, reason) => {
                this.projectMediaSurfacePresenter?.presentPlaybackSnapshot(snapshot, reason);
                if (this.object3d) {
                    this.object3d.userData.jamosXRProjectsVideoPlayback = {
                        ...snapshot,
                        reason,
                        authority: 'PASS69.150-XRProjectVideoPlaybackAuthority',
                    };
                }
            },
        });
        this.projectMediaSurfacePresenter = new XRProjectMediaSurfacePresenter({
            id: 'XRProjectsSectionMediaSurfacePresenter',
            dispatchMediaCommand: (command) => this.projectVideoPlaybackAuthority.dispatch(command),
            getPlaybackSnapshot: () => this.projectVideoPlaybackAuthority.getSnapshot(),
            requestFiniteFrameWork: (reason) => this.opts.requestFiniteFrameWork(reason),
            videoMorphScaleController: this.projectVideoMorphScaleController,
            getMaximizedPresentationAnchor: () => this.opts.getProjectScreenAnchor(),
            presentTheaterAtmosphereBlend: (blend, targetBlend, generation, reason) => {
                this.projectTheaterModeAtmosphere.presentVideoBlend(blend, targetBlend, generation, reason);
            },
        });
        this.object3d = new THREE.Group();
        this.object3d.name = this.opts.name;
        this.object3d.userData.jamosXRRailSpacingAuthority = 'PASS69.137-XRLayoutRuntime-single-immersive-positive-gap-authority';
        this.object3d.userData.jamosXRSpotlightQueueAuthority = 'PASS69.148-one-semantic-index-one-finite-one-step-transition';
        this.object3d.userData.jamosXRGridSpotlightInterpolationAuthority = 'PASS69.148-grid-spotlight-finite-anchor-interpolation';
        this.object3d.userData.jamosXRSpotlightIdleAuthority = 'PASS69.148-idle-zero-spotlight-operations-no-timer-no-animation-callback';
        this.unsubscribeProjectVideoMorphScale = this.projectVideoMorphScaleController.subscribe((snapshot) => {
            this.projectTheaterModeAtmosphere.presentControllerSnapshot(snapshot);
            this.projectDockPresenter.presentVideoPresentationPhase(snapshot.phase, snapshot.reason);
            this.consumeProjectVideoMorphScaleSnapshot(snapshot);
        });
        this.object3d.userData.jamosXRRailSpacingBaseline = XR_IMMERSIVE_RAIL_SPACING_BASELINE;
        this.object3d.userData.jamosXRRailSpacingMinimum = XR_IMMERSIVE_RAIL_SPACING_MIN;
        this.object3d.userData.jamosXRRailSpacingOldOverlappingBaselineRetired = 2.56;
        this.object3d.userData.jamosXRRailSpacingIdleWork = 'zero-layout-work-after-transition-settles';
        this.applySpotlightRailGapSnapshot(this.spotlightRailGapModeController.commitProfileGap(this.opts.spacing, ++this.railSpacingProfileRevision, 'constructor-profile-gap'));
        this.unsubscribeSpotlightScaleRailGap = this.spotlightScaleModeController.subscribe((snapshot) => {
            this.consumeSpotlightScaleSnapshotForRailGap(snapshot);
            if (snapshot.stage === 'transition-settled') {
                publishJamOSXRSemanticSoundEvent(snapshot.mode === 'maximized' ? 'card-maximized-committed' : 'card-minimized-committed', `XRSpotlightScaleModeController:${snapshot.reason}`, `xr-spotlight-scale:${snapshot.routeKey}:${snapshot.spotlightIndex ?? 'none'}:${snapshot.mode}:${snapshot.revision}`);
            }
        });
        this.cardsRoot.name = `${this.opts.name}_CardsRoot`;
        this.object3d.add(this.cardsRoot);
        this.projectElevatorAuthority.setTargets({
            dockPresenter: this.projectDockPresenter,
            mediaPresenter: this.projectMediaSurfacePresenter,
        });
        // PASS69.93 — section resource boundaries: do not eager-preload every
        // immersive section rail GLB at XR entry. The active section is loaded on
        // route commit/prewarm and inactive section boundaries stay dormant,
        // unregistered, non-raycasted, and media-suspended. Static shells are not
        // the visual authority for authored immersive section rail cards.
        if (items.length > 0)
            this.setItems(items, "rail");
        else {
            this.layout = 'rail';
            this.requestedLayout = 'rail';
            this.layoutPhase = { kind: 'settled', layout: 'rail', revision: this.layoutRevision };
            this.setGridScalePresentation(GRID_SCALE_PRESENTATION.RAIL, 'constructor-empty');
            this.object3d.userData.jamosXRZenithSpotlightConstruction = 'uninitialized-no-card-zero-invented';
        }
    }
    get layoutMode() {
        return this.layout;
    }
    get activeIndex() {
        return this.getActiveIndex();
    }
    getInteractiveObjects() {
        return this.hitObjects.slice();
    }
    getHitObjects() {
        return this.getInteractiveObjects();
    }
    getGeneratedCostReport() {
        return {
            cardCount: this.cards.length,
            exitingCardCount: this.exitingCards.length,
            layout: this.layout,
            normalRailCardScaleMultiplier: this.normalRailCardScaleMultiplier,
            aboutCompactScale: ABOUT_IMMERSIVE_CARD_COMPACT_SCALE,
            gridScalePresentation: {
                ...this.gridScalePresentation,
                entryMultiplier: this.opts.gridScale,
                settledMultiplier: this.resolveGridSettledScaleMultiplier(),
            },
            railVisualDampingStrength: this.railVisualDampingStrength,
            railConstraintDampingStrength: this.railConstraintDampingStrength,
            railSpacing: this.spotlightRailGapModeController.getProfileGap(),
            railSpacingEffective: this.spotlightRailGapModeController.getEffectiveGap(),
            railSpacingMode: this.spotlightRailGapModeController.getMode(),
            railSpacingBaseline: XR_IMMERSIVE_RAIL_SPACING_BASELINE,
            railSpacingMinimum: XR_IMMERSIVE_RAIL_SPACING_MIN,
            railSpacingMaximum: XR_IMMERSIVE_RAIL_SPACING_MAX,
            railSpacingAuthority: 'PASS69.290-profile-gap-plus-spotlight-presentation-gap-state-machine',
            railMotionExecutionPolicy: 'dirty-only-awake-during-finite-index-or-card-pose-transition',
            gridVisualDampingStrength: this.gridVisualDampingStrength,
            staticShellAuthority: "removed-from-authored-immersive-section-rail-active-path",
            activeSectionResourceBoundary: this.activeSectionResourceBoundaryKey,
            sectionBoundaryRevision: this.sectionBoundaryRevision,
            generatedSectionComponentRecords: this.sectionGeneratedComponentRecords.size,
            generatedSectionComponentCount: Array.from(this.sectionGeneratedComponentRecords.values()).reduce((sum, record) => sum + record.componentsByIndex.size, 0),
            pendingRouteTransition: this.pendingRouteExclusiveTransition != null,
            lastPrewarmedSectionKey: this.lastPrewarmedSectionKey,
            currentShellMode: "live-section-hierarchy-no-static-shell",
            runtimeGeometries: this.runtimeGeometries.size,
            runtimeMaterials: this.runtimeMaterials.size,
            runtimeTextures: this.runtimeTextures.size,
            staticShellInstances: 0,
            shellCache: "not-active-for-authored-immersive-section-rail",
            immersiveSectionRailLiveHierarchyCache: this.sectionRailLiveHierarchyCache.getDiagnostics(),
            spotlightCardTextExtrusion: this.cardSpotlightTextExtrusionPresenter.getReport(),
            sectionResourceBoundaryPolicy: 'active-section-only-dormant-inactive-no-cross-section-lookup',
            buildCardRole: 'binder-only-authored-root-plus-cached-generated-support',
            sectionTextAuthority: {
                policy: 'PASS69.131-shared-XR-generated-title-subtitle-description-authority-no-GLB-mesh-text',
                activeSection: normalizeRouteKey(this.currentSectionId || this.activeRouteKey || 'home'),
                cards: this.cards.map((card) => ({
                    index: card.index,
                    label: card.item?.label ?? null,
                    projectsSpecialized: isProjectsRouteItem(card.item),
                    textRootVisible: card.textRoot.visible,
                    textRootFrontZ: Number(card.textRoot.position.z.toFixed(5)),
                    title: {
                        source: card.textData.title,
                        visible: card.title.visible,
                        opacity: Number((card.title.material.opacity ?? 0).toFixed(4)),
                        textureReady: !!card.title.material.map,
                    },
                    subtitle: card.sub ? {
                        source: card.textData.subtitle,
                        visible: card.sub.visible,
                        opacity: Number((card.sub.material.opacity ?? 0).toFixed(4)),
                        textureReady: !!card.sub.material.map,
                    } : null,
                    description: card.desc ? {
                        source: card.textData.description,
                        visible: card.desc.visible,
                        opacity: Number((card.desc.material.opacity ?? 0).toFixed(4)),
                        textureReady: !!card.desc.material.map,
                    } : null,
                })),
            },
        };
    }
    setCallbacks(callbacks) {
        this.opts.callbacks = callbacks ?? {};
    }
    setItems(items, layout = this.layout) {
        const nextItems = (items ?? []).filter((item) => !item.hidden);
        const nextLayout = layout === 'grid' ? 'grid' : 'rail';
        if (nextItems.length === 0) {
            if (this.spotlightAuthority.getPhase().kind !== 'uninitialized') {
                throw new Error('[PASS69.148][ZenithAtlas] Empty card sets cannot replace an initialized immersive section');
            }
            this.items = [];
            this.layout = nextLayout;
            this.requestedLayout = nextLayout;
            this.layoutPhase = { kind: 'settled', layout: nextLayout, revision: ++this.layoutRevision };
            this.setGridScalePresentation(nextLayout === 'grid' ? GRID_SCALE_PRESENTATION.SETTLED : GRID_SCALE_PRESENTATION.RAIL, 'setItems-empty');
            this.itemSignature = this.makeItemsSignature(nextItems, nextLayout);
            this.object3d.userData.jamosXRZenithSpotlightConstruction = 'uninitialized-empty-presentation-no-semantic-index';
            return;
        }
        const nextSignature = this.makeItemsSignature(nextItems, nextLayout);
        const nextSectionId = this.deriveSectionIdFromItems(nextItems);
        const nextRouteKey = deriveRouteKeyFromRailItems(nextItems) || XR_SECTION_ROUTE_KEY[nextSectionId];
        this.assertItemsMatchAtlas(nextSectionId, nextItems, nextRouteKey);
        if (nextSignature === this.itemSignature && this.cards.length === nextItems.length) {
            this.layout = nextLayout;
            this.requestedLayout = nextLayout;
            this.layoutPhase = { kind: 'settled', layout: nextLayout, revision: ++this.layoutRevision };
            this.setGridScalePresentation(nextLayout === 'grid' ? GRID_SCALE_PRESENTATION.SETTLED : GRID_SCALE_PRESENTATION.RAIL, 'setItems-same-section');
            this.activeRouteKey = nextRouteKey;
            this.syncSpotlightScaleModeContext('same-section-layout-presentation-sync');
            this.object3d.userData.jamosXRRailSameSectionSyncPolicy = 'PASS69.148-presentation-sync-never-writes-navigation';
            this.markLayoutDirty('same-section-layout-presentation-sync');
            return;
        }
        const previousPhase = this.spotlightAuthority.getPhase();
        const previousSectionId = previousPhase.kind === 'uninitialized' ? null : previousPhase.sectionId;
        const entryPlan = this.resolveSectionEntryPlan(nextSectionId, nextRouteKey);
        const entryCommand = entryPlan.command;
        if (previousSectionId !== nextSectionId)
            this.resetHomeProjectsPreview('setItems-section-changed');
        if (this.cards.length > 0)
            this.beginExitAnimation('setItems');
        else
            this.clearCards();
        this.items = nextItems;
        this.itemSignature = nextSignature;
        this.activeRouteKey = nextRouteKey;
        this.currentSectionId = nextSectionId;
        this.syncSpotlightScaleModeContext('setItems-route-context');
        this.object3d.userData.jamosXRSectionCardCompositionAuthority = 'PASS69.148-immutable-XR_INDEX_ATLAS-plus-finite-phase';
        this.layout = nextLayout;
        this.requestedLayout = nextLayout;
        this.layoutPhase = { kind: 'settled', layout: nextLayout, revision: ++this.layoutRevision };
        this.setGridScalePresentation(nextLayout === 'grid' ? GRID_SCALE_PRESENTATION.SETTLED : GRID_SCALE_PRESENTATION.RAIL, 'setItems-section-entry');
        this.hoveredIndex = -1;
        const cardBuildFailures = [];
        const cardBuildFailureDetails = [];
        for (let i = 0; i < this.items.length; i++) {
            try {
                const runtime = this.buildCard(i, this.items[i]);
                this.cards.push(runtime);
                this.cardsRoot.add(runtime.root);
            }
            catch (error) {
                cardBuildFailures.push(i);
                cardBuildFailureDetails.push({
                    index: i,
                    label: String(this.items[i]?.label ?? ''),
                    section: nextSectionId,
                    error: error instanceof Error ? error.message : String(error),
                });
            }
        }
        if (cardBuildFailures.length) {
            this.object3d.userData.jamosImmersiveCardRailBuildFailures = cardBuildFailures.slice();
            this.object3d.userData.jamosImmersiveCardRailBuildFailureDetails = cardBuildFailureDetails;
            console.error('[PASS69.131][XRSectionText][CardBuildFailure][PASS69.148-ZenithAtlas]', cardBuildFailureDetails);
        }
        this.rebuildGridTopology('setItems-card-build-complete');
        this.registerActiveSectionCards(nextSectionId);
        const previousEntryIndex = previousPhase.kind === 'uninitialized'
            ? entryPlan.index
            : this.spotlightAuthority.getSettledIndex();
        this.spotlightNowMs = this.nowMs();
        const outcome = this.spotlightAuthority.dispatch(entryCommand, this.spotlightNowMs);
        if (outcome.kind !== 'accepted' && outcome.kind !== 'ignored-same-index') {
            throw new Error(`[PASS69.148][ZenithAtlas] Section entry rejected: ${outcome.kind}:${nextSectionId}`);
        }
        this.applyLayoutImmediate('PASS69.148-explicit-section-entry-placement-before-presentation');
        this.spotlightAuthority.publishEntrySettlement(previousEntryIndex, this.commandSource(entryCommand));
        this.beginEntryAnimation('setItems');
        this.recoverLayoutIfStacked('setItems');
        this.markLayoutDirty('setItems');
    }
    assertItemsMatchAtlas(sectionId, items, routeKey = XR_SECTION_ROUTE_KEY[sectionId]) {
        const subsectionRouteKey = sectionId === 'projects' ? resolveXRProjectsSubsectionRouteKey(routeKey) : null;
        if (subsectionRouteKey) {
            const expectedIds = XR_PROJECTS_SUBSECTION_EXPECTED_ITEM_IDS[subsectionRouteKey];
            if (items.length !== expectedIds.length) {
                throw new Error(`[PASS69.179][ProjectsSubsection] ${subsectionRouteKey} item count ${items.length} does not match authored count ${expectedIds.length}`);
            }
            for (let index = 0; index < expectedIds.length; index++) {
                const item = items[index];
                if (!item || item.id !== expectedIds[index]) {
                    throw new Error(`[PASS69.179][ProjectsSubsection] ${subsectionRouteKey}[${index}] expected ${expectedIds[index]}, received ${String(item?.id ?? 'missing')}`);
                }
            }
            return;
        }
        const atlas = XR_INDEX_ATLAS[sectionId];
        if (items.length !== atlas.cardCount) {
            throw new Error(`[PASS69.148][ZenithAtlas] ${sectionId} item count ${items.length} does not match atlas count ${atlas.cardCount}`);
        }
        for (let index = 0; index < atlas.cardCount; index++) {
            const expected = atlas.entries[index];
            const item = items[index];
            if (!item || item.id !== expected.itemId) {
                throw new Error(`[PASS69.148][ZenithAtlas] ${sectionId}[${index}] expected ${expected.itemId}, received ${String(item?.id ?? 'missing')}`);
            }
        }
    }
    resolveSectionEntryPlan(sectionId, routeKey = XR_SECTION_ROUTE_KEY[sectionId]) {
        const phase = this.spotlightAuthority.getPhase();
        const nextSubsectionRouteKey = sectionId === 'projects' ? resolveXRProjectsSubsectionRouteKey(routeKey) : null;
        const previousSubsectionRouteKey = resolveXRProjectsSubsectionRouteKey(this.activeRouteKey);
        if (phase.kind === 'uninitialized') {
            return sectionId === 'home'
                ? { command: { kind: 'enter-initial-home' }, index: 0 }
                : { command: { kind: 'enter-section-from-home', sectionId }, index: 0 };
        }
        if (sectionId === 'projects' && nextSubsectionRouteKey) {
            if (!previousSubsectionRouteKey && phase.sectionId === 'projects') {
                this.projectsRootIndexBeforeSubsection = Math.max(0, Math.min(XR_INDEX_ATLAS.projects.cardCount - 1, this.spotlightAuthority.getSettledIndex()));
            }
            return {
                command: { kind: 'replace-active-section-card-set', sectionId: 'projects', index: 0 },
                index: 0,
            };
        }
        if (sectionId === 'projects' && previousSubsectionRouteKey && !nextSubsectionRouteKey) {
            const restoredIndex = Math.max(0, Math.min(XR_INDEX_ATLAS.projects.cardCount - 1, this.projectsRootIndexBeforeSubsection));
            return {
                command: { kind: 'replace-active-section-card-set', sectionId: 'projects', index: restoredIndex },
                index: restoredIndex,
            };
        }
        if (phase.sectionId === 'home' && phase.sectionId !== sectionId) {
            return { command: { kind: 'enter-section-from-home', sectionId }, index: 0 };
        }
        const stored = this.spotlightAuthority.getStoredIndex(sectionId);
        if (stored == null) {
            throw new Error(`[PASS69.148][ZenithAtlas] Cannot resume ${sectionId}; no explicit settled index has been stored`);
        }
        return { command: { kind: 'resume-section', sectionId }, index: stored };
    }
    setRouteTransitionAnimationMode(mode, reason = 'route-transition-mode') {
        if (this.pendingRouteExclusiveTransition || this.advancedRouteTransitionPresenter.hasActiveTransaction())
            return false;
        const next = mode === 'basic' ? 'basic' : 'advanced';
        if (next === this.routeTransitionAnimationMode)
            return false;
        this.routeTransitionAnimationMode = next;
        this.advancedRouteTransitionPresenter.cancel();
        this.cardSpotlightTextExtrusionPresenter.setRoutePresentation?.('idle', 1, this.getActiveIndex(), `${reason}:mode-reset`);
        if (next === 'advanced') {
            this.routeTransitionShouldForcePending = () => true;
            this.routeTransitionCommitGate = (token) => this.advancedRouteTransitionPresenter.canCommit(token);
            this.routeTransitionHasActive = () => this.advancedRouteTransitionPresenter.hasActiveTransaction();
            this.routeTransitionUpdate = (dt) => this.advancedRouteTransitionPresenter.update(dt);
            this.routeTransitionResolvePose = (index, steady, out) => this.advancedRouteTransitionPresenter.resolvePresentedPose(index, steady, out);
            this.routeTransitionStart = (token, toSection, layout, startReason) => this.beginAdvancedRouteStack(token, toSection, layout, startReason);
            this.routeTransitionCommitDestination = (destinationIndex, commitReason) => this.beginAdvancedRouteUnstack(destinationIndex, commitReason);
        }
        else {
            this.routeTransitionShouldForcePending = () => false;
            this.routeTransitionCommitGate = () => true;
            this.routeTransitionHasActive = () => false;
            this.routeTransitionUpdate = () => false;
            this.routeTransitionResolvePose = () => false;
            this.routeTransitionStart = () => { };
            this.routeTransitionCommitDestination = (_destinationIndex, commitReason) => {
                this.beginEntryAnimation(commitReason);
                this.recoverLayoutIfStacked(commitReason);
            };
        }
        this.object3d.userData.jamosXRRouteTransitionAnimationMode = {
            mode: next,
            reason,
            policy: 'event-time-presenter-selection-no-per-frame-mode-polling-advanced-default',
        };
        return true;
    }
    getRouteTransitionAnimationMode() {
        return this.routeTransitionAnimationMode;
    }
    setRouteTransitionCommitHold(held, reason = 'route-transition-external-commit-hold') {
        this.routeTransitionCommitHeld = !!held;
        this.object3d.userData.jamosXRRouteTransitionCommitHold = {
            held: this.routeTransitionCommitHeld,
            reason,
            policy: 'event-time-About-ArcSpine-completion-barrier-not-animation-mode-polling',
        };
        if (!this.routeTransitionCommitHeld) {
            try {
                this.opts.requestFiniteFrameWork(`${reason}:released`);
            }
            catch { }
        }
    }
    getRoutePresentationSnapshot() {
        if (this.routeTransitionAnimationMode === 'advanced')
            return this.advancedRouteTransitionPresenter.getSnapshot();
        return {
            mode: 'basic',
            kind: this.pendingRouteExclusiveTransition ? 'preparing' : 'idle',
            progress: this.pendingRouteExclusiveTransition ? 0 : 1,
            fromSection: this.currentSectionId,
            toSection: this.pendingRouteExclusiveTransition?.sectionId ?? this.currentSectionId,
            anchorIndex: this.getActiveIndex(),
        };
    }
    captureCurrentRoutePoses() {
        return this.cards.map((card) => ({
            x: card.root.position.x,
            y: card.root.position.y,
            z: card.root.position.z,
            ry: card.root.rotation.y,
            scale: card.root.scale.x,
            opacity: this.getCardCurrentOpacity(card),
        }));
    }
    captureGridCells() {
        return this.gridTopology.cells.map((cell, index) => ({
            row: Number(cell?.row ?? 0),
            column: Number(cell?.column ?? index),
        }));
    }
    resolveAdvancedDestinationDeckScale(sectionId, layout) {
        const base = layout === 'grid' ? this.resolveGridSettledBaseScale() : this.opts.scale;
        const sectionScale = this.getSectionCardScaleMultiplier(sectionId);
        const spotlightScale = this.spotlightScaleModeController.resolveScaleMultiplier(1);
        return Math.max(0.001, base * sectionScale * spotlightScale);
    }
    emitAdvancedRouteTransitionPhase(reason) {
        const snapshot = this.advancedRouteTransitionPresenter.getSnapshot();
        try {
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('jamos:xr-advanced-route-transition-phase', {
                    detail: { snapshot, reason },
                }));
            }
        }
        catch { }
    }
    beginAdvancedRouteStack(token, toSection, layout, reason) {
        if (!this.cards.length)
            return;
        const sourceIndex = THREE.MathUtils.clamp(this.getActiveIndex(), 0, Math.max(0, this.cards.length - 1));
        this.advancedRouteTransitionPresenter.beginStacking({
            token,
            layout,
            fromSection: this.currentSectionId,
            toSection,
            sourceIndex,
            sourcePoses: this.captureCurrentRoutePoses(),
            gridCells: layout === 'grid' ? this.captureGridCells() : undefined,
            destinationDeckScale: this.resolveAdvancedDestinationDeckScale(toSection, layout),
        });
        this.emitAdvancedRouteTransitionPhase(`${reason}:stacking-out`);
        for (const card of this.cards) {
            card.hitPlane.userData.jamosXRInputActive = false;
            card.hitPlane.userData.ignoreXRRaycast = true;
        }
        this.cardSpotlightTextExtrusionPresenter.setRoutePresentation?.('stacking-out', 0, sourceIndex, reason);
        this.hoveredIndex = -1;
        this.motionPresenterActive = true;
        this.markLayoutDirty(`advanced-route-stack:${reason}`);
        try {
            this.opts.requestFiniteFrameWork(`advanced-route-stack:${reason}`);
        }
        catch { }
        this.object3d.userData.jamosXRAdvancedRouteTransition = this.advancedRouteTransitionPresenter.getSnapshot();
    }
    beginAdvancedRouteUnstack(destinationIndex, reason) {
        const previous = this.advancedRouteTransitionPresenter.getSnapshot();
        if (previous.kind === 'idle') {
            this.beginEntryAnimation(reason);
            this.recoverLayoutIfStacked(reason);
            return;
        }
        const targets = [];
        for (let index = 0; index < this.cards.length; index++) {
            const pose = this.resolveTargetPose(index, destinationIndex, this.tmpPose);
            targets.push({ x: pose.x, y: pose.y, z: pose.z, ry: pose.ry, scale: pose.scale, opacity: pose.opacity });
        }
        this.advancedRouteTransitionPresenter.beginUnstacking({
            token: Number(previous.token ?? this.routeExclusiveTransitionToken),
            layout: this.layout,
            fromSection: String(previous.fromSection ?? this.currentSectionId),
            toSection: this.currentSectionId,
            destinationIndex,
            targetPoses: targets,
            gridCells: this.layout === 'grid' ? this.captureGridCells() : undefined,
        });
        this.emitAdvancedRouteTransitionPhase(`${reason}:unstacking-in`);
        this.cardSpotlightTextExtrusionPresenter.setRoutePresentation?.('unstacking-in', 0, destinationIndex, reason);
        this.motionPresenterActive = true;
        this.markLayoutDirty(`advanced-route-unstack:${reason}`);
        try {
            this.opts.requestFiniteFrameWork(`advanced-route-unstack:${reason}`);
        }
        catch { }
        this.object3d.userData.jamosXRAdvancedRouteTransition = this.advancedRouteTransitionPresenter.getSnapshot();
    }
    syncAdvancedSpotlightTextPresentation(reason) {
        const snapshot = this.advancedRouteTransitionPresenter.getSnapshot();
        const kind = snapshot.kind;
        if (kind === 'idle') {
            this.cardSpotlightTextExtrusionPresenter.setRoutePresentation?.('idle', 1, this.getActiveIndex(), reason);
            return;
        }
        this.cardSpotlightTextExtrusionPresenter.setRoutePresentation?.(kind, snapshot.progress, snapshot.anchorIndex, reason);
        this.object3d.userData.jamosXRAdvancedRouteTransition = snapshot;
    }
    applyAdvancedRouteTextPresentation(card, index) {
        const sample = this.tmpRouteTextSample;
        if (!this.advancedRouteTransitionPresenter.resolveTextSample(index, sample)) {
            for (const blur of card.routeTextBlurMeshes) {
                blur.visible = false;
                blur.material.opacity = 0;
            }
            return;
        }
        this.applyAdvancedRouteTextSource(card, card.title, 0, sample);
        this.applyAdvancedRouteTextSource(card, card.sub, 1, sample);
        this.applyAdvancedRouteTextSource(card, card.desc, 2, sample);
    }
    applyAdvancedRouteTextSource(card, source, sourceIndex, sample) {
        if (!source)
            return;
        const blur = card.routeTextBlurMeshes[sourceIndex];
        const routeBaseOpacity = Number(source.userData.jamosXRAdvancedRouteBaseOpacity);
        const baseOpacity = Number.isFinite(routeBaseOpacity) ? routeBaseOpacity : Number(source.material.opacity ?? 1);
        if (!Number.isFinite(routeBaseOpacity))
            source.userData.jamosXRAdvancedRouteBaseOpacity = baseOpacity;
        source.material.opacity = baseOpacity * sample.sharpness * sample.visibleAmount;
        if (!blur)
            return;
        blur.position.copy(source.position);
        blur.quaternion.copy(source.quaternion);
        blur.scale.copy(source.scale).multiplyScalar(sample.blurScale);
        blur.visible = source.visible && sample.bloom > 0.002;
        blur.material.opacity = baseOpacity * sample.bloom * sample.visibleAmount * 0.72;
    }
    hasPendingRouteTransition() {
        return this.pendingRouteExclusiveTransition != null || this.routeTransitionHasActive();
    }
    prewarmSectionForItems(items, reason = 'home-focus-section-prewarm') {
        const nextItems = (items ?? []).filter((item) => !item.hidden);
        const sectionId = this.deriveSectionIdFromItems(nextItems);
        const routeKey = deriveRouteKeyFromRailItems(nextItems) || XR_SECTION_ROUTE_KEY[sectionId];
        const authoredKey = resolveImmersiveSectionRailLiveKey(routeKey);
        if (!authoredKey)
            return;
        if (authoredKey && isActiveProjectsRouteKey(authoredKey)) {
            try {
                preloadDracoDecoder();
            }
            catch { }
        }
        this.lastPrewarmedSectionKey = authoredKey;
        void this.sectionRailLiveHierarchyCache.preload(authoredKey);
        this.object3d.userData.jamosXRPass69121SectionPrewarm = {
            sectionId,
            authoredKey,
            reason,
            policy: 'authored-hierarchy-and-draco-prewarm-only-no-route-mutation-no-generated-card-burst',
        };
    }
    makeRoutePreparationOrder(itemCount, restoredIndex) {
        if (itemCount <= 0)
            return [];
        const safeIndex = THREE.MathUtils.clamp(Math.trunc(restoredIndex), 0, itemCount - 1);
        const order = [safeIndex];
        for (let radius = 1; order.length < itemCount; radius++) {
            const left = safeIndex - radius;
            const right = safeIndex + radius;
            if (left >= 0)
                order.push(left);
            if (right < itemCount)
                order.push(right);
        }
        return order;
    }
    processPendingRouteExclusiveTransition() {
        const pending = this.pendingRouteExclusiveTransition;
        if (!pending)
            return;
        const record = this.ensureGeneratedSectionRecord(pending.routeKey, pending.signature);
        // One card support package per XR frame is deliberate. A support package
        // may include OffscreenCanvas text and a poster request, so count budgeting
        // is more predictable than an optimistic time loop on mobile XR hardware.
        let manufacturedThisFrame = 0;
        const generationBudget = pending.sectionId === 'projects' ? 4 : 1;
        while (pending.generationCursor < pending.generationOrder.length && manufacturedThisFrame < generationBudget) {
            const index = pending.generationOrder[pending.generationCursor++];
            const item = pending.items[index];
            if (!item || item.hidden || record.componentsByIndex.has(index))
                continue;
            this.manufactureGeneratedSectionCardComponent(record, pending.routeKey, index, item);
            manufacturedThisFrame++;
        }
        const expectedCount = pending.items.filter((item) => item && !item.hidden).length;
        record.manufactured = record.componentsByIndex.size >= expectedCount;
        this.object3d.userData.jamosXRPass69121RoutePreparation = {
            sectionId: pending.sectionId,
            authoredKey: pending.authoredKey,
            assetSettled: pending.assetSettled,
            assetReady: pending.assetReady,
            generatedReady: record.manufactured,
            generatedCount: record.componentsByIndex.size,
            expectedCount,
            generationCursor: pending.generationCursor,
            reason: pending.reason,
            policy: 'retain-current-section-disable-input-budget-one-destination-card-per-frame-atomic-commit',
        };
        if (!pending.assetSettled || !record.manufactured)
            return;
        // PASS69.130: only the restored/spotlit Projects card prepares an expensive
        // poster/text composition. The other nine generated packages are passive
        // hit planes plus small identity titles and never request posters.
        if (isActiveProjectsRouteKey(pending.routeKey)) {
            const payload = this.ensureProjectsSpotlightPayload();
            if (!pending.projectsVisualPreparationStarted) {
                pending.projectsVisualPreparationStarted = true;
                const revision = ++this.projectsSpotlightRevision;
                void this.prepareProjectsSpotlightVisual(pending.restoredIndex, revision, `${pending.reason}:critical-active-project-visual`, pending.items[pending.restoredIndex] ?? null);
                return;
            }
            if (payload.preparedIndex !== pending.restoredIndex || payload.posterState === 'fetching' || payload.posterState === 'not-requested')
                return;
        }
        // PASS69.122 — GPU warmup stage. Manufacturing produced every CPU-side
        // object, but the first frame the destination renders still pays shader
        // compilation and texture upload synchronously inside renderer.render().
        // Warm those GPU resources per-frame while the previous section is still
        // the rendered frame, and only then commit atomically.
        if (!this.advanceRouteExclusiveGPUWarmup(pending, record))
            return;
        // Advanced mode joins destination readiness with a fully closed source deck.
        // Basic mode installs a commit gate that always returns true.
        if (!this.routeTransitionCommitGate(pending.token))
            return;
        if (this.routeTransitionCommitHeld)
            return;
        const token = pending.token;
        const elapsedMs = (() => { try {
            return performance.now() - pending.startedAt;
        }
        catch {
            return Date.now() - pending.startedAt;
        } })();
        this.pendingRouteExclusiveTransition = null;
        this.routeTransitionCommitHeld = false;
        this.commitRouteExclusiveItems(pending.items, pending.layout, pending.reason, pending.signature, pending.entryCommand);
        this.object3d.userData.jamosXRPass69121RouteCommit = {
            token,
            sectionId: pending.sectionId,
            authoredKey: pending.authoredKey,
            authoredAssetReady: pending.assetReady,
            preparationElapsedMs: Math.max(0, Math.round(elapsedMs)),
            policy: 'atomic-XR-update-frame-commit-after-destination-preparation',
        };
    }
    // PASS69.122 — the integration layer wires the live renderer/camera/scene
    // once at construction time. The provider is invoked lazily per transition
    // so renderer swaps or XR session churn never leave a stale reference here.
    setSectionRouteDescriptor(descriptor, reason = 'section-route-descriptor') {
        const nextSignature = descriptor?.signature ?? '';
        if ((this.sectionRouteDescriptor?.signature ?? '') === nextSignature)
            return false;
        this.sectionRouteDescriptor = descriptor;
        this.object3d.userData.jamosXRSectionRouteDescriptor = descriptor;
        this.object3d.userData.jamosXRSectionRouteDescriptorReason = reason;
        return true;
    }
    setGPUWarmupProvider(provider) {
        this.gpuWarmupProvider = provider ?? null;
        this.object3d.userData.jamosXRPass69122GPUWarmupProviderWired = !!provider;
    }
    setResourceAdmissionAuthority(authority) {
        this.resourceAdmissionAuthority = authority ?? null;
        this.object3d.userData.jamosXRPass69509ResourceAdmissionAuthorityWired = !!authority;
    }
    resolveGPUWarmupContext() {
        if (!this.gpuWarmupProvider)
            return null;
        try {
            const ctx = this.gpuWarmupProvider();
            if (!ctx || !ctx.renderer || !ctx.camera)
                return null;
            return ctx;
        }
        catch {
            return null;
        }
    }
    static textureHasUploadableSource(tex) {
        const image = tex.image;
        if (!image)
            return false;
        // Video textures upload per-frame anyway; skip them.
        if (typeof image.readyState === 'number')
            return false;
        const width = Number(image.width ?? 0);
        const height = Number(image.height ?? 0);
        return width > 0 && height > 0;
    }
    collectRouteWarmupTextures(pending, record) {
        const unique = new Set();
        const harvest = (root) => {
            if (!root)
                return;
            root.traverse((obj) => {
                const holder = obj;
                if (!holder.material)
                    return;
                const mats = Array.isArray(holder.material) ? holder.material : [holder.material];
                for (const mat of mats) {
                    const anyMat = mat;
                    for (const key of ['map', 'emissiveMap', 'aoMap', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'lightMap']) {
                        const tex = anyMat[key];
                        if (tex && tex.isTexture && ImmersiveCardRailXR.textureHasUploadableSource(tex))
                            unique.add(tex);
                    }
                }
            });
        };
        if (isActiveProjectsRouteKey(pending.routeKey)) {
            // All ten authored shells share the same materials/textures. Warm the
            // base authored rail plus the singleton active composition only; passive
            // title canvases and all deferred dock/folder/subsection assets stay out
            // of the route-entry GPU critical path.
            harvest(this.projectsSpotlightPayload?.root ?? null);
            harvest(this.sectionRailLiveHierarchyCache.peekLoadedScene(pending.authoredKey));
        }
        else {
            for (const generated of record.componentsByIndex.values())
                harvest(generated.root);
            harvest(this.sectionRailLiveHierarchyCache.peekLoadedScene(pending.authoredKey));
        }
        return Array.from(unique);
    }
    /**
     * PASS69.122 — per-frame GPU warmup for a prepared route destination.
     * Returns true when warmup has settled (or is unavailable) and the atomic
     * commit may proceed on this XR frame. Strictly budgeted and frame-capped:
     * it can delay the commit by a bounded number of already-stable frames, but
     * it can never block a frame, wedge navigation, or mutate route state.
     */
    advanceRouteExclusiveGPUWarmup(pending, record) {
        if (pending.warmupSettled)
            return true;
        const ctx = this.resolveGPUWarmupContext();
        if (!ctx) {
            pending.warmupSettled = true;
            this.object3d.userData.jamosXRPass69122RouteGPUWarmup = {
                sectionId: pending.sectionId,
                policy: 'no-warmup-provider-available-pass69121-immediate-commit-path',
            };
            return true;
        }
        pending.warmupFrames++;
        const admission = this.resourceAdmissionAuthority;
        if (admission) {
            if (!pending.warmupAdmissionBatchId) {
                const textures = this.collectRouteWarmupTextures(pending, record);
                const spotlitRoot = isActiveProjectsRouteKey(pending.routeKey)
                    ? (this.projectsSpotlightPayload?.root ?? null)
                    : (record.componentsByIndex.get(pending.restoredIndex)?.root
                        ?? record.componentsByIndex.values().next().value?.root
                        ?? null);
                const authoredScene = this.sectionRailLiveHierarchyCache.peekLoadedScene(pending.authoredKey);
                const compileTargets = [];
                if (authoredScene)
                    compileTargets.push(authoredScene);
                if (spotlitRoot)
                    compileTargets.push(spotlitRoot);
                const batchId = `route-warmup:${pending.token}:${pending.sectionId}:${pending.authoredKey ?? 'generated'}`;
                pending.warmupAdmissionBatchId = batchId;
                pending.warmupQueue = textures;
                pending.warmupCursor = 0;
                const token = pending.token;
                admission.submitGPUWarmup({
                    batchId,
                    lane: XR_RESOURCE_ADMISSION_LANE.NEXT_PRESENTATION,
                    textures,
                    compileTargets,
                    reason: `${pending.reason}:route-exclusive-destination-gpu-warmup`,
                    metadata: { sectionId: pending.sectionId, authoredKey: pending.authoredKey, token },
                    onSettled: () => {
                        const active = this.pendingRouteExclusiveTransition;
                        if (!active || active.token !== token)
                            return;
                        active.warmupCompileSettled = true;
                        try {
                            this.opts.requestFiniteFrameWork(`${pending.reason}:route-resource-admission-settled`);
                        }
                        catch { }
                    },
                });
            }
            const status = admission.getBatchStatus(pending.warmupAdmissionBatchId);
            const textureStage = status?.stages?.[XR_RESOURCE_ADMISSION_STAGE.TEXTURE_UPLOAD] ?? null;
            const compileStage = status?.stages?.[XR_RESOURCE_ADMISSION_STAGE.SHADER_COMPILE] ?? null;
            pending.warmupCursor = textureStage ? (textureStage.settled + textureStage.failed + textureStage.cancelled) : 0;
            const texturesDone = !textureStage || pending.warmupCursor >= textureStage.total;
            if (texturesDone && isActiveProjectsRouteKey(pending.routeKey) && this.projectsSpotlightPayload?.posterState === 'decoded')
                this.projectsSpotlightPayload.posterState = 'gpu-warmed';
            pending.warmupCompileStarted = !compileStage || compileStage.total === 0
                || (compileStage.running + compileStage.settled + compileStage.failed + compileStage.cancelled) > 0;
            pending.warmupCompileSettled = !compileStage || compileStage.total === 0
                || (compileStage.settled + compileStage.failed + compileStage.cancelled) >= compileStage.total;
            const frameCapReached = pending.warmupFrames >= ROUTE_WARMUP_MAX_FRAMES;
            pending.warmupSettled = status?.state === 'settled' || frameCapReached;
            if (frameCapReached && status && status.state !== 'settled')
                admission.cancelBatch(pending.warmupAdmissionBatchId, 'route-warmup-frame-cap-reached');
            this.object3d.userData.jamosXRPass69122RouteGPUWarmup = {
                sectionId: pending.sectionId,
                authoredKey: pending.authoredKey,
                textures: textureStage?.total ?? 0,
                texturesUploaded: pending.warmupCursor,
                compileStarted: pending.warmupCompileStarted,
                compileSettled: pending.warmupCompileSettled,
                warmupFrames: pending.warmupFrames,
                frameCapReached,
                settled: pending.warmupSettled,
                admissionLane: status?.lane ?? XR_RESOURCE_ADMISSION_LANE.NEXT_PRESENTATION,
                admissionState: status?.state ?? 'missing',
                policy: 'pass69.509-central-resource-admission-next-presentation-texture-then-shader-no-semantic-authority',
            };
            return pending.warmupSettled;
        }
        if (pending.warmupQueue == null) {
            pending.warmupQueue = this.collectRouteWarmupTextures(pending, record);
            pending.warmupCursor = 0;
        }
        let uploadedThisFrame = 0;
        while (pending.warmupCursor < pending.warmupQueue.length && uploadedThisFrame < ROUTE_WARMUP_TEXTURES_PER_FRAME) {
            const tex = pending.warmupQueue[pending.warmupCursor++];
            try {
                ctx.renderer.initTexture(tex);
            }
            catch { }
            uploadedThisFrame++;
        }
        const texturesDone = pending.warmupCursor >= pending.warmupQueue.length;
        if (texturesDone && isActiveProjectsRouteKey(pending.routeKey) && this.projectsSpotlightPayload?.posterState === 'decoded') {
            this.projectsSpotlightPayload.posterState = 'gpu-warmed';
        }
        if (texturesDone && !pending.warmupCompileStarted) {
            pending.warmupCompileStarted = true;
            const spotlitRoot = isActiveProjectsRouteKey(pending.routeKey)
                ? (this.projectsSpotlightPayload?.root ?? null)
                : (record.componentsByIndex.get(pending.restoredIndex)?.root
                    ?? record.componentsByIndex.values().next().value?.root
                    ?? null);
            const authoredScene = this.sectionRailLiveHierarchyCache.peekLoadedScene(pending.authoredKey);
            const compileTargets = [];
            if (authoredScene)
                compileTargets.push(authoredScene);
            if (spotlitRoot)
                compileTargets.push(spotlitRoot);
            const r = ctx.renderer;
            const token = pending.token;
            const markCompiled = () => {
                const active = this.pendingRouteExclusiveTransition;
                if (!active || active.token !== token)
                    return;
                active.warmupCompileSettled = true;
                try {
                    this.opts.requestFiniteFrameWork(`${pending.reason}:route-gpu-compile-settled`);
                }
                catch { }
            };
            let asyncPending = false;
            for (const target of compileTargets) {
                try {
                    if (typeof r.compileAsync === 'function') {
                        asyncPending = true;
                        const p = r.compileAsync(target, ctx.camera, ctx.scene ?? null);
                        if (p && typeof p.then === 'function')
                            p.then(markCompiled, markCompiled);
                        else
                            markCompiled();
                    }
                    else if (typeof r.compile === 'function') {
                        r.compile(target, ctx.camera, ctx.scene ?? null);
                    }
                }
                catch { }
            }
            if (!asyncPending || compileTargets.length === 0)
                pending.warmupCompileSettled = true;
        }
        const frameCapReached = pending.warmupFrames >= ROUTE_WARMUP_MAX_FRAMES;
        pending.warmupSettled = (texturesDone && pending.warmupCompileStarted && pending.warmupCompileSettled) || frameCapReached;
        this.object3d.userData.jamosXRPass69122RouteGPUWarmup = {
            sectionId: pending.sectionId,
            authoredKey: pending.authoredKey,
            textures: pending.warmupQueue.length,
            texturesUploaded: pending.warmupCursor,
            compileStarted: pending.warmupCompileStarted,
            compileSettled: pending.warmupCompileSettled,
            warmupFrames: pending.warmupFrames,
            frameCapReached,
            settled: pending.warmupSettled,
            policy: 'legacy-budgeted-texture-upload-and-parallel-shader-compile-fallback',
        };
        return pending.warmupSettled;
    }
    commitRouteExclusiveItems(nextItems, nextLayout, reason, nextSignature, entryCommand) {
        const previousPhase = this.spotlightAuthority.getPhase();
        const previousEntryIndex = previousPhase.kind === 'uninitialized'
            ? this.resolveCommandDestination(entryCommand)
            : this.spotlightAuthority.getSettledIndex();
        if (previousEntryIndex == null)
            throw new Error('[PASS69.148][ZenithAtlas] Entry command has no explicit destination');
        this.disposeExitingCardsNow(reason);
        this.clearCards();
        const nextSectionId = this.deriveSectionIdFromItems(nextItems);
        const nextRouteKey = deriveRouteKeyFromRailItems(nextItems) || XR_SECTION_ROUTE_KEY[nextSectionId];
        this.assertItemsMatchAtlas(nextSectionId, nextItems, nextRouteKey);
        this.items = nextItems;
        this.itemSignature = nextSignature;
        this.activeRouteKey = nextRouteKey;
        this.currentSectionId = nextSectionId;
        this.syncSpotlightScaleModeContext('route-exclusive-commit-context');
        this.layout = nextLayout;
        this.requestedLayout = nextLayout;
        this.layoutPhase = { kind: 'settled', layout: nextLayout, revision: ++this.layoutRevision };
        this.setGridScalePresentation(nextLayout === 'grid' ? GRID_SCALE_PRESENTATION.SETTLED : GRID_SCALE_PRESENTATION.RAIL, 'route-exclusive-section-entry');
        this.hoveredIndex = -1;
        const cardBuildFailuresRoute = [];
        const cardBuildFailureDetailsRoute = [];
        for (let i = 0; i < this.items.length; i++) {
            try {
                const runtime = this.buildCard(i, this.items[i]);
                this.cards.push(runtime);
                this.cardsRoot.add(runtime.root);
            }
            catch (error) {
                cardBuildFailuresRoute.push(i);
                cardBuildFailureDetailsRoute.push({
                    index: i,
                    label: String(this.items[i]?.label ?? ''),
                    section: nextSectionId,
                    error: error instanceof Error ? error.message : String(error),
                });
            }
        }
        if (cardBuildFailuresRoute.length) {
            this.object3d.userData.jamosImmersiveCardRailBuildFailures = cardBuildFailuresRoute.slice();
            this.object3d.userData.jamosImmersiveCardRailBuildFailureDetails = cardBuildFailureDetailsRoute;
            console.error('[PASS69.148][ZenithAtlas][RouteCommitCardBuildFailure]', cardBuildFailureDetailsRoute);
        }
        this.rebuildGridTopology('route-exclusive-card-build-complete');
        this.registerActiveSectionCards(nextSectionId);
        this.spotlightNowMs = this.nowMs();
        const outcome = this.spotlightAuthority.dispatch(entryCommand, this.spotlightNowMs);
        if (outcome.kind !== 'accepted' && outcome.kind !== 'ignored-same-index') {
            throw new Error(`[PASS69.148][ZenithAtlas] Route commit rejected: ${outcome.kind}:${nextSectionId}`);
        }
        this.applyLayoutImmediate('PASS69.148-route-entry-placement-before-presentation');
        this.spotlightAuthority.publishEntrySettlement(previousEntryIndex, this.commandSource(entryCommand));
        this.routeTransitionCommitDestination(this.getActiveIndex(), reason);
        this.markLayoutDirty(reason);
    }
    setItemsRouteExclusive(items, layout = this.layout, reason = "route-exclusive-setItems") {
        const nextItems = (items ?? []).filter((item) => !item.hidden);
        const nextLayout = layout === "grid" ? "grid" : "rail";
        const nextSignature = this.makeItemsSignature(nextItems, nextLayout);
        const nextSectionId = this.deriveSectionIdFromItems(nextItems);
        const nextRouteKey = deriveRouteKeyFromRailItems(nextItems) || XR_SECTION_ROUTE_KEY[nextSectionId];
        this.assertItemsMatchAtlas(nextSectionId, nextItems, nextRouteKey);
        const entryPlan = this.resolveSectionEntryPlan(nextSectionId, nextRouteKey);
        const authoredKey = resolveImmersiveSectionRailLiveKey(nextRouteKey);
        const restoredIndex = entryPlan.index;
        const generatedRecordKey = this.resolveGeneratedSectionRecordKey(nextRouteKey, nextSignature);
        const generatedRecord = this.sectionGeneratedComponentRecords.get(generatedRecordKey);
        const projectsCriticalVisualReady = !isActiveProjectsRouteKey(nextRouteKey)
            || (this.projectsSpotlightPayload?.preparedIndex === restoredIndex
                && this.projectsSpotlightPayload.posterState !== 'not-requested'
                && this.projectsSpotlightPayload.posterState !== 'fetching');
        const destinationAlreadyReady = (!authoredKey || this.sectionRailLiveHierarchyCache.isLoaded(authoredKey))
            && !!generatedRecord?.manufactured
            && generatedRecord.componentsByIndex.size >= nextItems.length
            && projectsCriticalVisualReady;
        const supersededWarmupBatchId = this.pendingRouteExclusiveTransition?.warmupAdmissionBatchId ?? null;
        if (supersededWarmupBatchId)
            this.resourceAdmissionAuthority?.cancelBatch?.(supersededWarmupBatchId, `${reason}:route-transition-superseded`);
        this.resetHomeProjectsPreview(`${reason}:route-exclusive-section-change`);
        this.routeExclusiveTransitionToken++;
        // Initial construction has no stable previous frame to preserve. Basic mode
        // retains the cached-destination shortcut. Advanced mode always closes the
        // current deck so cached and uncached routes share one visual identity.
        const forceClosedDeck = this.routeTransitionShouldForcePending();
        if (this.cards.length === 0 || (!forceClosedDeck && destinationAlreadyReady)) {
            this.pendingRouteExclusiveTransition = null;
            this.commitRouteExclusiveItems(nextItems, nextLayout, reason, nextSignature, entryPlan.command);
            return;
        }
        const token = this.routeExclusiveTransitionToken;
        const pending = {
            token,
            items: nextItems,
            layout: nextLayout,
            reason,
            signature: nextSignature,
            sectionId: nextSectionId,
            routeKey: nextRouteKey,
            entryCommand: entryPlan.command,
            authoredKey,
            restoredIndex,
            generationOrder: this.makeRoutePreparationOrder(nextItems.length, restoredIndex),
            generationCursor: 0,
            assetSettled: !authoredKey || this.sectionRailLiveHierarchyCache.isLoaded(authoredKey),
            assetReady: !authoredKey || this.sectionRailLiveHierarchyCache.isLoaded(authoredKey),
            startedAt: (() => { try {
                return performance.now();
            }
            catch {
                return Date.now();
            } })(),
            warmupQueue: null,
            warmupCursor: 0,
            warmupFrames: 0,
            warmupCompileStarted: false,
            warmupCompileSettled: false,
            warmupSettled: false,
            warmupAdmissionBatchId: null,
            projectsVisualPreparationStarted: false,
        };
        this.pendingRouteExclusiveTransition = pending;
        this.routeTransitionStart(token, nextSectionId, nextLayout, reason);
        this.hoveredIndex = -1;
        try {
            this.opts.requestFiniteFrameWork(`${reason}:route-exclusive-destination-preparation`);
        }
        catch { }
        this.object3d.userData.jamosXRPass69121StablePreviousSectionRetained = {
            from: this.currentSectionId,
            to: nextSectionId,
            reason,
            policy: 'current-rendered-section-remains-visible-until-destination-ready',
        };
        if (authoredKey && isActiveProjectsRouteKey(authoredKey)) {
            try {
                preloadDracoDecoder();
            }
            catch { }
        }
        if (authoredKey && !pending.assetSettled) {
            void this.sectionRailLiveHierarchyCache.preload(authoredKey).then((record) => {
                const active = this.pendingRouteExclusiveTransition;
                if (!active || active.token !== token)
                    return;
                active.assetSettled = true;
                active.assetReady = !!record?.loaded;
                try {
                    this.opts.requestFiniteFrameWork(`${reason}:authored-asset-settled`);
                }
                catch { }
                this.object3d.userData.jamosXRPass69121AuthoredAssetSettled = {
                    sectionId: active.sectionId,
                    authoredKey,
                    ready: active.assetReady,
                    token,
                };
            }).catch(() => {
                const active = this.pendingRouteExclusiveTransition;
                if (!active || active.token !== token)
                    return;
                active.assetSettled = true;
                active.assetReady = false;
                try {
                    this.opts.requestFiniteFrameWork(`${reason}:authored-asset-failed`);
                }
                catch { }
            });
        }
    }
    transitionTo(items, layout = this.layout) {
        this.setItems(items, layout);
    }
    transitionToRouteExclusive(items, layout = this.layout, reason = "route-exclusive-transition") {
        this.setItemsRouteExclusive(items, layout, reason);
    }
    resolveGridMetrics() {
        // Grid topology protects the final natural-size footprint, not only the
        // temporary 0.72x arrival contraction. This preserves positive gaps as
        // cards finish their settle-up presentation.
        const scale = this.resolveGridSettledBaseScale();
        const visualW = this.frameWidth() * scale;
        const minStrideX = visualW + 0.12;
        const minStrideY = this.frameHeight() * scale + 0.28;
        return {
            strideX: Math.max(minStrideX, this.opts.gridGapX),
            strideY: Math.max(this.opts.gridGapY, minStrideY),
            scale,
        };
    }
    resolveLayoutHandoffIndex() {
        if (this.spotlightAuthority.getPhase().kind === 'uninitialized')
            return 0;
        const maxIndex = Math.max(0, Math.min(this.items.length, this.cards.length) - 1);
        const destination = this.spotlightAuthority.getDestinationIndex();
        return Math.max(0, Math.min(maxIndex, destination));
    }
    rebuildGridTopology(reason) {
        const metrics = this.resolveGridMetrics();
        this.gridTopology = buildXRGridTopology(this.cards.length, Math.max(1, Math.round(this.opts.gridCols)), metrics.strideX, metrics.strideY);
        this.gridViewport.visibleRows = Math.max(1, Math.round(this.opts.gridVisibleRows));
        this.gridViewport.totalRows = this.gridTopology.rows;
        const preservedIndex = this.resolveLayoutHandoffIndex();
        this.prepareGridViewportForIndex(preservedIndex, true);
        this.object3d.userData.jamosXRGridTopologyAuthority = {
            pass: 'PASS69.175',
            reason,
            cardCount: this.gridTopology.cardCount,
            columns: this.gridTopology.columns,
            rows: this.gridTopology.rows,
            visibleRows: this.gridViewport.visibleRows,
            traversal: 'geometric-neighbor-only-index-is-identity-not-path',
        };
    }
    setGridInteractionOwner(owner, reason) {
        const previous = this.gridInteractionOwner;
        const unchanged = JSON.stringify(previous) === JSON.stringify(owner);
        this.gridInteractionOwner = owner;
        if (!unchanged) {
            this.object3d.userData.jamosXRGridInteractionOwnerTransition = {
                from: previous,
                to: owner,
                reason,
                at: this.nowMs(),
                policy: 'PASS69.340-exclusive-grid-owner-one-command-authority-at-a-time',
            };
        }
        this.object3d.userData.jamosXRGridInteractionOwner = owner;
    }
    isGridViewportMotionPhase(phase = this.gridViewport.phase) {
        return phase === 'hover-scroll-moving' || phase === 'joystick-scroll-moving';
    }
    isGridViewportMotionActive() {
        return this.isGridViewportMotionPhase() || this.gridViewport.phase === 'settle-rearming';
    }
    isGridHoverRetargetingSuppressed() {
        if (this.layout !== 'grid')
            return false;
        if (this.layoutPhase.kind === 'transitioning')
            return true;
        if (this.gridViewport.phase !== 'settled')
            return true;
        return this.gridInteractionOwner.kind === 'joystick'
            || this.gridInteractionOwner.kind === 'navigational-hover'
            || this.gridInteractionOwner.kind === 'viewport-motion'
            || this.gridInteractionOwner.kind === 'layout-transition';
    }
    getGridInteractionSnapshot() {
        const phase = this.spotlightAuthority.getPhase();
        const destination = phase.kind === 'uninitialized' ? null : this.spotlightAuthority.getDestinationIndex();
        const committed = phase.kind === 'uninitialized' ? null : this.spotlightAuthority.getSettledIndex();
        return Object.freeze({
            owner: this.gridInteractionOwner,
            viewportPhase: this.gridViewport.phase,
            firstVisibleRow: this.gridViewport.firstVisibleRow,
            targetFirstVisibleRow: this.gridViewport.targetFirstVisibleRow,
            lockedCardIndex: this.gridViewport.lockedCardIndex,
            ownerSourceId: this.gridViewport.ownerSourceId,
            hoverObservationIndex: this.gridHoverObservationIndex >= 0 ? this.gridHoverObservationIndex : null,
            hoverPreviewIndex: this.hoveredIndex >= 0 ? this.hoveredIndex : null,
            navigationDestinationIndex: destination,
            committedIndex: committed,
            hoverRetargetingSuppressed: this.isGridHoverRetargetingSuppressed(),
        });
    }
    prepareGridViewportForIndex(index, immediate) {
        const cell = this.gridTopology.cells[index] ?? this.gridTopology.cells[0] ?? null;
        const row = cell?.row ?? 0;
        const window = resolveXRGridRollingViewportWindow(row, this.gridTopology.rows, this.gridViewport.visibleRows);
        this.gridViewport.targetFirstVisibleRow = window.firstVisibleRow;
        this.gridViewport.targetOffsetY = window.firstVisibleRow * this.gridTopology.strideY;
        if (immediate) {
            this.gridViewport.firstVisibleRow = window.firstVisibleRow;
            this.gridViewport.currentOffsetY = this.gridViewport.targetOffsetY;
            this.gridViewport.phase = 'settled';
            this.gridViewport.initiator = null;
            this.gridViewport.lockedCardIndex = null;
            this.gridViewport.ownerSourceId = null;
            this.gridViewportRearmRequested = false;
        }
        else if (Math.abs(this.gridViewport.currentOffsetY - this.gridViewport.targetOffsetY) > 0.0005) {
            const started = this.startGridViewportMotion(window.firstVisibleRow, 'joystick', index, 'layout-reassert', 'grid-viewport-prepare');
            if (started)
                this.gridJoystickReleasePending = true;
        }
    }
    startGridViewportMotion(targetFirstVisibleRow, initiator, lockedCardIndex, sourceId, reason) {
        if (this.gridViewport.phase !== 'settled')
            return false;
        const finalRow = Math.max(0, this.gridTopology.rows - 1);
        const nextFirstVisibleRow = THREE.MathUtils.clamp(Math.round(targetFirstVisibleRow), 0, finalRow);
        const nextOffsetY = nextFirstVisibleRow * this.gridTopology.strideY;
        if (nextFirstVisibleRow === this.gridViewport.firstVisibleRow
            && Math.abs(this.gridViewport.currentOffsetY - nextOffsetY) <= 0.0005)
            return false;
        this.gridViewport.targetFirstVisibleRow = nextFirstVisibleRow;
        this.gridViewport.targetOffsetY = nextOffsetY;
        this.gridViewport.phase = initiator === 'navigational-hover'
            ? 'hover-scroll-moving'
            : 'joystick-scroll-moving';
        this.gridViewport.initiator = initiator;
        this.gridViewport.lockedCardIndex = lockedCardIndex;
        this.gridViewport.ownerSourceId = sourceId;
        this.gridViewport.revision += 1;
        this.gridViewportRearmRequested = false;
        this.motionPresenterActive = true;
        this.setGridInteractionOwner({
            kind: 'viewport-motion',
            initiator,
            cardIndex: lockedCardIndex,
            sourceId,
        }, reason);
        this.object3d.userData.jamosXRGridViewportMotion = {
            initiator,
            lockedCardIndex,
            sourceId,
            fromFirstVisibleRow: this.gridViewport.firstVisibleRow,
            targetFirstVisibleRow: nextFirstVisibleRow,
            reason,
            policy: 'atomic-one-owner-one-locked-card-hover-retargeting-disabled-until-rearm',
        };
        try {
            this.opts.requestFiniteFrameWork(`grid-viewport-motion:${initiator}:${lockedCardIndex}:${nextFirstVisibleRow}`);
        }
        catch { }
        this.markLayoutDirty(reason);
        return true;
    }
    ensureGridIndexVisible(index, initiator = 'joystick', sourceId = initiator, alignRowToLead = false) {
        const cell = this.gridTopology.cells[index];
        if (!cell)
            return false;
        let targetFirstVisibleRow;
        if (alignRowToLead) {
            // Navigational hover is a direct presentation request: the hovered
            // absolute row becomes relative viewport row zero, including the final
            // row through the existing trailing-empty-space composition.
            targetFirstVisibleRow = cell.row;
        }
        else {
            const window = resolveXRGridRollingViewportWindow(cell.row, this.gridTopology.rows, this.gridViewport.visibleRows);
            const regularMaxFirstVisibleRow = Math.max(0, this.gridTopology.rows - this.gridViewport.visibleRows);
            const isPreservingTrailingScroll = this.gridViewport.targetFirstVisibleRow > regularMaxFirstVisibleRow
                && cell.row === Math.max(0, this.gridTopology.rows - 1);
            if (isPreservingTrailingScroll)
                return false;
            targetFirstVisibleRow = window.firstVisibleRow;
        }
        if (targetFirstVisibleRow === this.gridViewport.targetFirstVisibleRow
            && this.gridViewport.phase === 'settled')
            return false;
        return this.startGridViewportMotion(targetFirstVisibleRow, initiator, index, sourceId, alignRowToLead
            ? 'grid-navigational-hover-row-to-lead'
            : 'grid-joystick-ensure-visible');
    }
    requestGridTrailingViewportStep(direction, currentIndex, sourceId = 'joystick-grid') {
        const cell = this.gridTopology.cells[currentIndex];
        const finalRow = Math.max(0, this.gridTopology.rows - 1);
        if (!cell || cell.row !== finalRow)
            return null;
        const regularWindow = resolveXRGridRollingViewportWindow(cell.row, this.gridTopology.rows, this.gridViewport.visibleRows);
        const regularFirstVisibleRow = regularWindow.firstVisibleRow;
        const trailingLimit = Math.max(regularFirstVisibleRow, finalRow);
        const currentFirstVisibleRow = this.gridViewport.targetFirstVisibleRow;
        if (direction > 0) {
            if (currentFirstVisibleRow >= trailingLimit)
                return null;
        }
        else if (currentFirstVisibleRow <= regularFirstVisibleRow) {
            return null;
        }
        if (this.gridViewport.phase !== 'settled') {
            return {
                kind: 'rejected-transition-in-progress',
                fromIndex: currentIndex,
                toIndex: currentIndex,
            };
        }
        const nextFirstVisibleRow = direction > 0
            ? Math.min(trailingLimit, Math.max(regularFirstVisibleRow, currentFirstVisibleRow) + 1)
            : Math.max(regularFirstVisibleRow, currentFirstVisibleRow - 1);
        if (nextFirstVisibleRow === currentFirstVisibleRow)
            return null;
        if (!this.startGridViewportMotion(nextFirstVisibleRow, 'joystick', currentIndex, sourceId, 'grid-trailing-viewport-step'))
            return null;
        this.object3d.userData.jamosXRGridTrailingViewportStep = {
            direction,
            index: currentIndex,
            regularFirstVisibleRow,
            firstVisibleRow: nextFirstVisibleRow,
            trailingLimit,
            policy: 'final-row-can-rise-to-lead-lane-one-settled-step-at-a-time',
        };
        return {
            kind: 'accepted-grid-viewport-step',
            sectionId: this.currentSectionId,
            index: currentIndex,
            firstVisibleRow: nextFirstVisibleRow,
        };
    }
    updateGridViewport(dt) {
        if (!this.isGridViewportMotionPhase())
            return false;
        const previous = this.gridViewport.currentOffsetY;
        this.gridViewport.currentOffsetY = damp(this.gridViewport.currentOffsetY, this.gridViewport.targetOffsetY, GRID_CARD_TRANSFORM_DAMPING, dt);
        if (Math.abs(this.gridViewport.currentOffsetY - this.gridViewport.targetOffsetY) <= 0.001) {
            this.gridViewport.currentOffsetY = this.gridViewport.targetOffsetY;
            this.gridViewport.firstVisibleRow = this.gridViewport.targetFirstVisibleRow;
            this.gridViewport.phase = 'settle-rearming';
            this.gridViewportRearmRequested = true;
            this.markLayoutDirty('grid-viewport-settle-rearming');
            this.object3d.userData.jamosXRGridViewportSettleRearm = {
                lockedCardIndex: this.gridViewport.lockedCardIndex,
                initiator: this.gridViewport.initiator,
                firstVisibleRow: this.gridViewport.firstVisibleRow,
                policy: 'rebuild-interaction-window-then-reconcile-stationary-controller-rays-once',
            };
            try {
                this.opts.requestFiniteFrameWork('grid-viewport-settle-rearming');
            }
            catch { }
        }
        return Math.abs(previous - this.gridViewport.currentOffsetY) > 0.0001
            || this.isGridViewportMotionPhase()
            || this.gridViewport.phase === 'settle-rearming';
    }
    consumeGridViewportRearmRequest() {
        if (!this.gridViewportRearmRequested)
            return false;
        this.gridViewportRearmRequested = false;
        return true;
    }
    completeGridViewportRearm(reason = 'grid-viewport-interaction-rearmed') {
        if (this.gridViewport.phase !== 'settle-rearming')
            return;
        const initiator = this.gridViewport.initiator;
        const lockedCardIndex = this.gridViewport.lockedCardIndex;
        const sourceId = this.gridViewport.ownerSourceId ?? initiator ?? 'grid';
        this.gridViewport.phase = 'settled';
        if (initiator === 'navigational-hover' && lockedCardIndex != null && this.hoveredIndex === lockedCardIndex) {
            this.setGridInteractionOwner({ kind: 'ordinary-hover', cardIndex: lockedCardIndex, sourceId }, reason);
        }
        else if (initiator === 'joystick' && lockedCardIndex != null && !this.gridJoystickReleasePending) {
            this.setGridInteractionOwner({ kind: 'joystick', cardIndex: lockedCardIndex, sourceId }, reason);
        }
        else {
            this.setGridInteractionOwner({ kind: 'idle' }, reason);
        }
        this.gridJoystickReleasePending = false;
        this.gridViewport.initiator = null;
        this.gridViewport.lockedCardIndex = null;
        this.gridViewport.ownerSourceId = null;
        this.markLayoutDirty(reason);
        try {
            this.opts.requestFiniteFrameWork(reason);
        }
        catch { }
    }
    releaseGridJoystickOwnership(sourceId = null, reason = 'joystick-neutral-return') {
        const owner = this.gridInteractionOwner;
        const ownerMatches = owner.kind === 'joystick'
            ? sourceId == null || owner.sourceId === sourceId
            : owner.kind === 'viewport-motion' && owner.initiator === 'joystick'
                ? sourceId == null || owner.sourceId === sourceId
                : false;
        if (!ownerMatches)
            return;
        if (this.isGridViewportMotionActive()) {
            this.gridJoystickReleasePending = true;
            this.object3d.userData.jamosXRGridJoystickReleaseDeferred = { sourceId, reason, phase: this.gridViewport.phase };
            return;
        }
        this.gridJoystickReleasePending = false;
        this.setGridInteractionOwner({ kind: 'idle' }, reason);
    }
    parkGridViewportAfterRailEntry() {
        this.gridViewport.firstVisibleRow = 0;
        this.gridViewport.targetFirstVisibleRow = 0;
        this.gridViewport.currentOffsetY = 0;
        this.gridViewport.targetOffsetY = 0;
        this.gridViewport.phase = 'settled';
        this.gridViewport.initiator = null;
        this.gridViewport.lockedCardIndex = null;
        this.gridViewport.ownerSourceId = null;
        this.gridViewportRearmRequested = false;
        this.gridJoystickReleasePending = false;
        this.gridHoverObservationIndex = -1;
        this.setGridInteractionOwner({ kind: 'idle' }, 'grid-viewport-parked-after-rail-entry');
    }
    isGridCardWithinInteractionWindow(index) {
        if (this.layout !== 'grid')
            return true;
        const cell = this.gridTopology.cells[index];
        if (!cell)
            return false;
        // Visual presentation follows the destination window while cards move.
        // Ray interaction uses the stricter settled-window gate below.
        const first = this.gridViewport.targetFirstVisibleRow;
        const last = first + this.gridViewport.visibleRows - 1;
        return cell.row >= first && cell.row <= last;
    }
    isGridCardInteractionEligible(index) {
        if (this.layout !== 'grid')
            return true;
        if (this.layoutPhase.kind !== 'settled'
            || this.gridViewport.phase !== 'settled'
            || this.gridScalePresentation.kind !== GRID_SCALE_PRESENTATION.SETTLED)
            return false;
        const cell = this.gridTopology.cells[index];
        if (!cell)
            return false;
        const first = this.gridViewport.firstVisibleRow;
        const last = first + this.gridViewport.visibleRows - 1;
        return cell.row >= first && cell.row <= last;
    }
    setGridScalePresentation(kind, reason = 'grid-scale-presentation') {
        this.gridScalePresentation = {
            kind,
            revision: this.layoutRevision,
            reason,
        };
        this.object3d.userData.jamosXRGridScalePresentation = {
            ...this.gridScalePresentation,
            entryMultiplier: this.opts.gridScale,
            settledMultiplier: this.resolveGridSettledScaleMultiplier(),
            policy: 'PASS69.372-contract-at-configured-grid-scale-then-finite-settle-to-natural-size',
        };
        return this.gridScalePresentation;
    }
    resolveGridSettledScaleMultiplier() {
        return Math.max(0.001, this.opts.gridScale / IMMERSIVE_GRID_ENTRY_CONTRACTION_BASELINE);
    }
    resolveGridPresentationScaleMultiplier() {
        switch (this.gridScalePresentation.kind) {
            case GRID_SCALE_PRESENTATION.CONTRACTED:
                return this.opts.gridScale;
            case GRID_SCALE_PRESENTATION.EXPANDING:
            case GRID_SCALE_PRESENTATION.SETTLED:
                return this.resolveGridSettledScaleMultiplier();
            case GRID_SCALE_PRESENTATION.RAIL:
            default:
                return 1;
        }
    }
    resolveGridSettledBaseScale() {
        return this.opts.scale * this.resolveGridSettledScaleMultiplier();
    }
    commitGridScalePresentationExact(reason = 'grid-scale-exact-commit') {
        const center = this.getActiveIndex();
        for (let i = 0; i < this.cards.length; i++) {
            const card = this.cards[i];
            const target = this.resolveTargetPose(i, center, this.tmpPose);
            card.root.scale.setScalar(target.scale);
            card.target.scale = target.scale;
            this.syncProjectsMediaHostCardScale(card, reason);
        }
        this.object3d.userData.jamosXRGridScaleExactCommit = {
            phase: this.gridScalePresentation.kind,
            reason,
            revision: this.layoutRevision,
            policy: 'one-shot-transition-boundary-exact-scale-commit-no-drift',
        };
    }
    beginLayoutTransaction(nextLayout, immediate, reason) {
        const fromLayout = this.requestedLayout;
        const preservedIndex = this.resolveLayoutHandoffIndex();
        this.requestedLayout = nextLayout;
        this.layout = nextLayout;
        this.layoutRevision += 1;
        const gridScalePresentationKind = nextLayout === 'grid'
            ? (immediate ? GRID_SCALE_PRESENTATION.SETTLED : GRID_SCALE_PRESENTATION.CONTRACTED)
            : GRID_SCALE_PRESENTATION.RAIL;
        this.setGridScalePresentation(gridScalePresentationKind, `layout-transaction:${reason}`);
        this.layoutSpotlightSettled = immediate;
        this.layoutPhase = immediate
            ? { kind: 'settled', layout: nextLayout, revision: this.layoutRevision }
            : {
                kind: 'transitioning',
                fromLayout,
                toLayout: nextLayout,
                preservedIndex,
                reason,
                revision: this.layoutRevision,
            };
        this.hoveredIndex = -1;
        this.gridHoverObservationIndex = -1;
        this.gridJoystickReleasePending = false;
        if (nextLayout === 'grid') {
            this.prepareGridViewportForIndex(preservedIndex, true);
            this.setGridInteractionOwner(immediate ? { kind: 'idle' } : { kind: 'layout-transition', cardIndex: preservedIndex }, `layout-transaction:${reason}`);
        }
        else {
            this.setGridInteractionOwner({ kind: 'idle' }, `layout-transaction:${reason}:rail`);
        }
        this.object3d.userData.jamosXRUnifiedRailGridInteractionPolicy = 'PASS69.169-one-semantic-index-layout-presentation-transaction';
        this.object3d.userData.jamosXRLayoutSwitchPublicationPolicy = 'layout-presentation-only-preserved-index-no-index-publication';
        this.object3d.userData.jamosXRLayoutPhase = { ...this.layoutPhase };
        this.object3d.userData.jamosXRSpotlightPositionOwnership = {
            layout: nextLayout,
            owner: nextLayout === 'grid' ? 'grid-transition-card-anchor' : 'rail-fixed-front-stage-anchor',
            handoffIndex: preservedIndex,
            revision: this.layoutRevision,
            policy: 'PASS69.339-exactly-one-layout-position-owner-destination-index-handoff',
        };
        this.publishLayoutPresentation({
            layout: nextLayout,
            phase: immediate ? 'settled' : 'transitioning',
            revision: this.layoutRevision,
            reason,
        });
        if (immediate) {
            this.applyLayoutImmediate(`${reason}:immediate`);
            if (nextLayout === 'rail')
                this.parkGridViewportAfterRailEntry();
            this.opts.callbacks.onLayoutChanged?.({ layout: nextLayout });
        }
        else {
            this.beginLayoutTransition(reason);
            this.motionPresenterActive = true;
        }
        this.markLayoutDirty(`setLayout:${nextLayout}`);
    }
    setLayout(layout, immediate = false, reason = 'layout-api') {
        const nextLayout = layout === 'grid' ? 'grid' : 'rail';
        if (this.pendingProjectsLayoutClose) {
            this.pendingProjectsLayoutClose.layout = nextLayout;
            this.pendingProjectsLayoutClose.immediate = immediate;
            this.pendingProjectsLayoutClose.reason = reason;
            this.object3d.userData.jamosXRProjectsLayoutCloseFirstRetargeted = {
                ownerIndex: this.pendingProjectsLayoutClose.ownerIndex,
                requestedLayout: nextLayout,
                transactionId: this.pendingProjectsLayoutClose.transactionId,
                policy: 'latest-layout-request-wins-while-projects-composition-finishes-closing',
            };
            return;
        }
        if (nextLayout === this.requestedLayout && this.layoutPhase.kind === 'settled') {
            if (immediate) {
                this.applyLayoutImmediate('same-layout');
            }
            else if (nextLayout === 'grid') {
                // PASS69.175: a same-grid reassertion must reconcile the grid's own
                // topology/viewport presentation. The retired generic stack recovery
                // can restore absolute pre-viewport poses and make the live grid look
                // unchanged even though the geometric authority moved internally.
                this.prepareGridViewportForIndex(this.resolveLayoutHandoffIndex(), false);
                this.motionPresenterActive = true;
                this.markLayoutDirty('same-grid-layout-reassert');
            }
            else {
                // Rail behavior is intentionally unchanged.
                this.recoverLayoutIfStacked('same-layout');
            }
            return;
        }
        const phase = this.spotlightAuthority.getPhase();
        if (!immediate && (phase.kind === 'transitioning' || phase.kind === 'projects-close-first')) {
            this.pendingLayoutRequest = { layout: nextLayout, immediate, reason };
            this.object3d.userData.jamosXRPendingLayoutRequest = {
                layout: nextLayout,
                reason,
                policy: 'defer-until-index-and-projects-close-first-settle',
            };
            return;
        }
        if (!immediate
            && phase.kind !== 'uninitialized'
            && phase.sectionId === 'projects'
            && this.projectsOwnershipRequiresClose()) {
            const ownerIndex = this.spotlightAuthority.getSettledIndex();
            const transactionId = ++this.projectsOwnershipTransactionId;
            this.pendingProjectsLayoutClose = {
                layout: nextLayout,
                immediate,
                reason,
                ownerIndex,
                transactionId,
            };
            this.projectsIndexedOwnership = {
                kind: 'closing-for-index-transition',
                ownerIndex,
                destinationIndex: ownerIndex,
                transactionId,
                traversal: this.layout === 'grid' ? 'geometric-grid-step' : 'sequential-rail',
            };
            this.projectFolderPresenter.close();
            const mediaOutcome = this.projectVideoPlaybackAuthority.dispatch({
                type: 'unbind',
                reason: 'projects-layout-close-first',
            });
            this.object3d.userData.jamosXRProjectsLayoutCloseFirst = {
                ownerIndex,
                requestedLayout: nextLayout,
                transactionId,
                mediaOutcome,
                policy: 'close-transient-projects-composition-preserve-owner-index-before-layout-morph',
            };
            this.markLayoutDirty('projects-layout-close-first');
            return;
        }
        this.pendingLayoutRequest = null;
        this.beginLayoutTransaction(nextLayout, immediate, reason);
    }
    getRequestedLayout() { return this.requestedLayout; }
    getLayoutPresentationSnapshot(reason = this.layoutPresentationReason) {
        return Object.freeze({
            layout: this.requestedLayout,
            phase: this.layoutPhase.kind === 'transitioning' ? 'transitioning' : 'settled',
            revision: this.layoutRevision,
            reason,
        });
    }
    subscribeLayoutPresentation(listener, emitCurrent = true) {
        this.layoutPresentationListeners.add(listener);
        if (emitCurrent)
            listener(this.getLayoutPresentationSnapshot('layout-presentation-subscribe'));
        return () => {
            this.layoutPresentationListeners.delete(listener);
        };
    }
    publishLayoutPresentation(snapshot) {
        this.layoutPresentationReason = snapshot.reason;
        this.object3d.userData.jamosXRLayoutPresentationSnapshot = snapshot;
        this.object3d.userData.jamosXRLayoutPresentationPolicy = 'accepted-layout-transaction-event-no-button-press-coupling';
        for (const listener of this.layoutPresentationListeners)
            listener(snapshot);
    }
    getSettledLayout() {
        return this.layoutPhase.kind === 'settled' ? this.layoutPhase.layout : this.layoutPhase.fromLayout;
    }
    getLayoutPhase() { return this.layoutPhase; }
    isLayoutTransitioning() {
        return this.layoutPhase.kind === 'transitioning' || this.pendingProjectsLayoutClose != null;
    }
    notifySpotlightAtTarget(atTarget) {
        const next = !!atTarget;
        if (this.layoutSpotlightSettled === next)
            return;
        this.layoutSpotlightSettled = next;
        if (next)
            this.markLayoutDirty('layout-spotlight-settled');
    }
    tryCompleteLayoutTransition() {
        if (this.layoutPhase.kind !== 'transitioning')
            return;
        if (this.hasCardPoseMotion())
            return;
        if (this.layout === 'grid' && this.gridViewport.phase !== 'settled')
            return;
        if (!this.layoutSpotlightSettled)
            return;
        const completed = this.layoutPhase;
        if (completed.toLayout === 'grid'
            && this.gridScalePresentation.kind === GRID_SCALE_PRESENTATION.CONTRACTED) {
            this.commitGridScalePresentationExact('grid-arrival-contracted-exact');
            this.setGridScalePresentation(GRID_SCALE_PRESENTATION.EXPANDING, `${completed.reason}:grid-arrival-scale-up`);
            this.markLayoutDirty('grid-arrival-scale-up');
            try {
                this.opts.requestFiniteFrameWork('grid-arrival-scale-up');
            }
            catch { }
            return;
        }
        if (completed.toLayout === 'grid'
            && this.gridScalePresentation.kind === GRID_SCALE_PRESENTATION.EXPANDING) {
            this.commitGridScalePresentationExact('grid-arrival-natural-size-exact');
            this.setGridScalePresentation(GRID_SCALE_PRESENTATION.SETTLED, `${completed.reason}:grid-arrival-scale-settled`);
        }
        this.layoutPhase = { kind: 'settled', layout: completed.toLayout, revision: completed.revision };
        if (completed.toLayout === 'rail')
            this.parkGridViewportAfterRailEntry();
        else if (this.gridInteractionOwner.kind === 'layout-transition') {
            this.setGridInteractionOwner({ kind: 'idle' }, 'grid-layout-transition-settled');
        }
        this.object3d.userData.jamosXRLayoutPhase = { ...this.layoutPhase };
        this.publishLayoutPresentation({
            layout: completed.toLayout,
            phase: 'settled',
            revision: completed.revision,
            reason: `${completed.reason}:settled`,
        });
        this.opts.callbacks.onLayoutChanged?.({ layout: completed.toLayout });
    }
    toggleLayout() {
        this.setLayout(this.layout === 'rail' ? 'grid' : 'rail');
    }
    setAccessibilityEnabled(enabled, immediate = false) {
        this.accessibilityTarget = enabled ? 1 : 0;
        if (immediate)
            this.accessibilityT = this.accessibilityTarget;
        this.markLayoutDirty(immediate ? 'accessibility-immediate' : 'accessibility-morph');
    }
    setVisible(visible) {
        this.object3d.visible = visible;
    }
    dispatchSpotlightCommand(command) {
        if (this.pendingRouteExclusiveTransition)
            return { kind: 'rejected-transition-in-progress', fromIndex: this.getActiveIndex(), toIndex: this.getActiveIndex() };
        const nowMs = this.nowMs();
        const requestedDestination = this.resolveCommandDestination(command);
        const phase = this.spotlightAuthority.getPhase();
        const settledIndexBeforeCommand = this.spotlightAuthority.getSettledIndex();
        if (requestedDestination != null && (requestedDestination < 0 || requestedDestination >= this.items.length)) {
            const outcome = {
                kind: 'rejected-out-of-range',
                sectionId: this.currentSectionId,
                requestedIndex: requestedDestination,
                cardCount: this.items.length,
            };
            this.recordCommandOutcome(command, outcome);
            return outcome;
        }
        if (requestedDestination != null
            && phase.kind !== 'uninitialized'
            && phase.sectionId === 'projects'
            && requestedDestination !== this.spotlightAuthority.getSettledIndex()
            && this.projectsOwnershipRequiresClose()) {
            const traversal = this.commandTraversal(command);
            const outcome = this.spotlightAuthority.deferProjectsClose(requestedDestination, this.commandSource(command), traversal);
            if (outcome.kind === 'deferred-projects-close') {
                this.blackBoxProjects3DTextSystem.notifySpotlightTransferStarted(outcome.transactionId);
                this.folderProjects3DTextSystem.notifySpotlightTransferStarted(outcome.transactionId);
                this.projectsIndexedOwnership = {
                    kind: 'closing-for-index-transition',
                    ownerIndex: outcome.fromIndex,
                    destinationIndex: outcome.destinationIndex,
                    transactionId: outcome.transactionId,
                    traversal,
                };
                this.projectFolderPresenter.close();
                this.requestProjectsMediaCloseForIndexTransition(outcome.fromIndex, outcome.destinationIndex, outcome.transactionId, `${command.kind}:${this.commandSource(command)}`);
                this.markLayoutDirty('projects-close-first');
            }
            this.recordCommandOutcome(command, outcome);
            return outcome;
        }
        const outcome = this.spotlightAuthority.dispatch(command, nowMs);
        if (outcome.kind === 'accepted') {
            if (this.layout === 'grid') {
                // Grid navigation also moves the external SpatialSpotlight3D target.
                // Wake the integration-owned rail/spotlight finite-work lanes at the
                // command boundary so joystick and direct hover motion stay visible
                // throughout the finite card-to-card transition.
                try {
                    this.opts.requestFiniteFrameWork(`grid-spotlight-command:${command.kind}:${this.commandSource(command)}`);
                }
                catch { }
            }
            if (phase.kind !== 'uninitialized' && phase.sectionId === 'projects' && requestedDestination != null && requestedDestination !== settledIndexBeforeCommand) {
                const transferRevision = this.projectsOwnershipTransactionId + 1;
                this.blackBoxProjects3DTextSystem.notifySpotlightTransferStarted(transferRevision);
                this.folderProjects3DTextSystem.notifySpotlightTransferStarted(transferRevision);
            }
            this.motionPresenterActive = this.spotlightAuthority.isTransitioning();
            this.markLayoutDirty(`spotlight-command:${command.kind}`);
        }
        this.recordCommandOutcome(command, outcome);
        return outcome;
    }
    requestOpenProjectsFolderBodyPageStep(direction) {
        if (!isActiveProjectsRouteKey(this.activeRouteKey))
            return false;
        return this.folderProjects3DTextSystem.requestBodyPageStep(direction);
    }
    focusNext(source = 'joystick-horizontal') {
        if (this.layout === 'grid')
            return this.requestGridDirection('right', source);
        return this.dispatchSpotlightCommand({ kind: 'step-next', source });
    }
    focusPrevious(source = 'joystick-horizontal') {
        if (this.layout === 'grid')
            return this.requestGridDirection('left', source);
        return this.dispatchSpotlightCommand({ kind: 'step-previous', source });
    }
    focusUp() {
        if (this.layout !== 'grid')
            return this.focusPrevious('joystick-horizontal');
        return this.requestGridDirection('up', 'joystick-grid');
    }
    focusDown() {
        if (this.layout !== 'grid')
            return this.focusNext('joystick-horizontal');
        return this.requestGridDirection('down', 'joystick-grid');
    }
    requestGridDirection(direction, source = 'joystick-grid', sourceId = 'joystick-grid') {
        const phase = this.spotlightAuthority.getPhase();
        const fallbackIndex = phase.kind === 'uninitialized' ? -1 : this.spotlightAuthority.getDestinationIndex();
        if (this.layout !== 'grid'
            || this.layoutPhase.kind === 'transitioning'
            || this.gridViewport.phase !== 'settled'
            || this.gridInteractionOwner.kind === 'navigational-hover'
            || this.gridInteractionOwner.kind === 'viewport-motion'
            || this.gridInteractionOwner.kind === 'layout-transition') {
            return { kind: 'rejected-transition-in-progress', fromIndex: fallbackIndex, toIndex: fallbackIndex };
        }
        const currentIndex = this.spotlightAuthority.getDestinationIndex();
        if (direction === 'up') {
            const reverseTrailingStep = this.requestGridTrailingViewportStep(-1, currentIndex, sourceId);
            if (reverseTrailingStep) {
                this.hoveredIndex = -1;
                this.markLayoutDirty('grid-joystick-preempt-hover-trailing-reverse');
                return reverseTrailingStep;
            }
        }
        const destination = getXRGridNeighbor(this.gridTopology, currentIndex, direction);
        if (destination == null) {
            if (direction === 'down') {
                const trailingStep = this.requestGridTrailingViewportStep(1, currentIndex, sourceId);
                if (trailingStep) {
                    this.hoveredIndex = -1;
                    this.markLayoutDirty('grid-joystick-preempt-hover-trailing-forward');
                    return trailingStep;
                }
            }
            return {
                kind: 'ignored-same-index',
                sectionId: this.currentSectionId,
                index: currentIndex,
            };
        }
        const outcome = this.dispatchSpotlightCommand({
            kind: 'request-grid-card',
            index: destination,
            source,
            traversal: 'geometric-grid-step',
        });
        const accepted = outcome.kind === 'accepted' || outcome.kind === 'deferred-projects-close';
        if (!accepted)
            return outcome;
        // Joystick acquires ownership only after the semantic command is accepted.
        // Its destination now outranks any ordinary hover preview; wrapper-side
        // ray observations may remain latent for post-neutral reconciliation.
        this.hoveredIndex = -1;
        this.gridJoystickReleasePending = false;
        this.setGridInteractionOwner({ kind: 'joystick', cardIndex: destination, sourceId }, `grid-joystick-accepted:${direction}`);
        const viewportStarted = this.ensureGridIndexVisible(destination, 'joystick', sourceId, false);
        if (!viewportStarted)
            this.markLayoutDirty('grid-joystick-destination-without-viewport-motion');
        return outcome;
    }
    next() { return this.focusNext(); }
    previous() { return this.focusPrevious(); }
    getLayoutMode() { return this.layout; }
    setLayoutMode(layout, immediate = false) { this.setLayout(layout, immediate); }
    preparePresenterHandoff(handoff = {}, reason = 'spatial-presenter-handoff') {
        if (!this.items.length || !this.currentSectionId)
            return { kind: 'rejected-unavailable', reason };
        const requestedSection = String(handoff.sectionKey ?? handoff.routeKey ?? this.currentSectionId).toLowerCase();
        if (requestedSection && requestedSection !== this.currentSectionId)
            return { kind: 'rejected-section-mismatch', requestedSection, currentSectionId: this.currentSectionId };
        let index = Number.isInteger(handoff.index) ? handoff.index : -1;
        const itemId = handoff.itemId == null ? null : String(handoff.itemId);
        if (itemId) {
            const identityIndex = this.items.findIndex((item) => String(item?.id ?? '') === itemId);
            if (identityIndex >= 0)
                index = identityIndex;
        }
        if (!Number.isInteger(index) || index < 0 || index >= this.items.length)
            return { kind: 'rejected-invalid-index', index, cardCount: this.items.length };
        const previousIndex = this.spotlightAuthority.getPhase().kind === 'uninitialized'
            ? -1
            : this.spotlightAuthority.getSettledIndex();
        const outcome = this.spotlightAuthority.dispatch({
            kind: 'presenter-handoff',
            sectionId: this.currentSectionId,
            index,
            source: 'spatial-presenter-handoff',
        }, this.spotlightNowMs);
        if (outcome?.kind !== 'accepted')
            return outcome;
        this.hoveredIndex = -1;
        this.applyLayoutImmediate(`PASS69.432:${reason}:selected-before-visible-unstack`);
        this.spotlightAuthority.publishEntrySettlement(previousIndex, 'spatial-presenter-handoff');
        this.object3d.userData.jamosXRSpatialPresenterHandoff = {
            reason,
            sectionId: this.currentSectionId,
            index,
            itemId: this.items[index]?.id ?? null,
            previousIndex,
            policy: 'semantic-destination-committed-before-immersive-presenter-reveal-existing-unstack-reused',
        };
        this.requestDeveloperCardControlFrameWork?.(`spatial-presenter-handoff:${index}`);
        return { ...outcome, itemId: this.items[index]?.id ?? null, previousIndex };
    }
    requestIndex(index, source) {
        if (this.layout === 'grid' && source === 'joystick-grid') {
            const outcome = this.dispatchSpotlightCommand({
                kind: 'request-grid-card',
                index,
                source,
                traversal: 'geometric-grid-step',
            });
            if (outcome.kind === 'accepted' || outcome.kind === 'deferred-projects-close') {
                this.hoveredIndex = -1;
                this.setGridInteractionOwner({ kind: 'joystick', cardIndex: index, sourceId: source }, 'grid-request-index-joystick');
                this.ensureGridIndexVisible(index, 'joystick', source, false);
            }
            return outcome;
        }
        if (this.layout === 'grid' && source === 'grid-hover')
            return this.setHoveredIndex(index, source) ?? {
                kind: 'ignored-same-index',
                sectionId: this.currentSectionId,
                index,
            };
        return this.dispatchSpotlightCommand({ kind: 'request-index', index, source });
    }
    setHoveredIndex(index, sourceId = 'grid-hover') {
        if (index == null) {
            this.gridHoverObservationIndex = -1;
            if (this.layout === 'grid' && this.isGridHoverRetargetingSuppressed())
                return null;
            if (this.hoveredIndex === -1)
                return null;
            this.hoveredIndex = -1;
            if (this.gridInteractionOwner.kind === 'ordinary-hover') {
                this.setGridInteractionOwner({ kind: 'idle' }, 'grid-hover-cleared');
            }
            this.markLayoutDirty('hover-cleared');
            if (this.layout === 'grid') {
                try {
                    this.opts.requestFiniteFrameWork('grid-hover-visual-cleared');
                }
                catch { }
            }
            return null;
        }
        if (this.layoutPhase.kind === 'transitioning') {
            if (this.hoveredIndex !== -1) {
                this.hoveredIndex = -1;
                this.markLayoutDirty('layout-transition-hover-suppressed');
            }
            const transitionOwner = this.layoutPhase.preservedIndex;
            return {
                kind: 'rejected-transition-in-progress',
                fromIndex: transitionOwner,
                toIndex: transitionOwner,
            };
        }
        const validation = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        if (typeof validation !== 'number') {
            const rejectionCommand = this.layout === 'grid'
                ? { kind: 'request-grid-card', index, source: 'grid-hover', traversal: 'direct-grid-hover' }
                : { kind: 'request-index', index, source: 'rail-hover' };
            this.recordCommandOutcome(rejectionCommand, validation);
            return validation;
        }
        this.gridHoverObservationIndex = validation;
        if (this.layout === 'grid' && this.isGridHoverRetargetingSuppressed()) {
            const destination = this.spotlightAuthority.getPhase().kind === 'uninitialized'
                ? validation
                : this.spotlightAuthority.getDestinationIndex();
            if (this.gridInteractionOwner.kind === 'joystick' && destination === validation) {
                this.object3d.userData.jamosXRGridSameCardInputCoalesced = {
                    cardIndex: validation,
                    joystickSourceId: this.gridInteractionOwner.sourceId,
                    hoverSourceId: sourceId,
                    policy: 'agreement-recorded-no-duplicate-command-or-animation',
                };
                return { kind: 'ignored-same-index', sectionId: this.currentSectionId, index: validation };
            }
            return { kind: 'ignored-hover-during-motion', movingToIndex: destination };
        }
        this.hoveredIndex = validation;
        this.markLayoutDirty(`hover-visual:${validation}`);
        if (this.layout === 'grid') {
            try {
                this.opts.requestFiniteFrameWork(`grid-hover-visual:${validation}`);
            }
            catch { }
            if (!this.isGridCardInteractionEligible(validation))
                return null;
            const cell = this.gridTopology.cells[validation];
            if (!cell)
                return null;
            const relativeRow = cell.row - this.gridViewport.firstVisibleRow;
            const outcome = this.dispatchSpotlightCommand({
                kind: 'request-grid-card',
                index: validation,
                source: 'grid-hover',
                traversal: 'direct-grid-hover',
            });
            const accepted = outcome.kind === 'accepted'
                || outcome.kind === 'ignored-same-index'
                || outcome.kind === 'deferred-projects-close';
            if (!accepted)
                return outcome;
            if (relativeRow === 0) {
                this.setGridInteractionOwner({ kind: 'ordinary-hover', cardIndex: validation, sourceId }, 'grid-ordinary-hover-row-zero');
            }
            else {
                this.setGridInteractionOwner({ kind: 'navigational-hover', cardIndex: validation, sourceId }, 'grid-navigational-hover-acquired');
                const viewportStarted = this.ensureGridIndexVisible(validation, 'navigational-hover', sourceId, true);
                if (!viewportStarted) {
                    this.setGridInteractionOwner({ kind: 'ordinary-hover', cardIndex: validation, sourceId }, 'grid-hover-already-in-lead-row');
                }
            }
            return outcome;
        }
        return this.dispatchSpotlightCommand({ kind: 'request-index', index: validation, source: 'rail-hover' });
    }
    markProjectsMediaOpen(index, reason = 'projects-media-open') {
        const validated = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        const phase = this.spotlightAuthority.getPhase();
        if (typeof validated !== 'number'
            || phase.kind !== 'settled'
            || phase.sectionId !== 'projects'
            || phase.index !== validated)
            return false;
        this.projectsIndexedOwnership = {
            kind: 'media-open',
            ownerIndex: validated,
            transactionId: ++this.projectsOwnershipTransactionId,
        };
        this.object3d.userData.jamosXRProjectsIndexedOwnership = {
            ...this.projectsIndexedOwnership,
            reason,
            authority: 'PASS69.148-explicit-projects-media-ownership-bridge',
        };
        return true;
    }
    markProjectsMediaClosed(index = null, reason = 'projects-media-closed') {
        const ownership = this.projectsIndexedOwnership;
        if (!ownership || ownership.kind !== 'media-open')
            return;
        if (index != null && (!Number.isInteger(index) || ownership.ownerIndex !== index))
            return;
        this.projectsIndexedOwnership = { kind: 'closed', ownerIndex: ownership.ownerIndex };
        this.object3d.userData.jamosXRProjectsIndexedOwnership = {
            ...this.projectsIndexedOwnership,
            reason,
            authority: 'PASS69.148-explicit-projects-media-ownership-bridge',
        };
    }
    requestProjectsMediaCloseForIndexTransition(ownerIndex, destinationIndex, transactionId, reason) {
        const detail = {
            ownerIndex,
            destinationIndex,
            transactionId,
            reason,
            authority: 'PASS69.148-projects-close-first-media-stop-request',
        };
        this.object3d.userData.jamosXRProjectsCloseFirstMediaRequest = detail;
        const outcome = this.projectVideoPlaybackAuthority.dispatch({
            type: 'unbind',
            reason: 'projects-close-first',
        });
        this.object3d.userData.jamosXRProjectsCloseFirstMediaOutcome = {
            ...outcome,
            ownerIndex,
            destinationIndex,
            transactionId,
            authority: 'PASS69.150-direct-typed-close-first-media-command',
        };
    }
    resolveCommandDestination(command) {
        switch (command.kind) {
            case 'request-index': return Number.isInteger(command.index) ? command.index : null;
            case 'request-grid-card': return Number.isInteger(command.index) ? command.index : null;
            case 'step-next': return this.spotlightAuthority.getDestinationIndex() + 1;
            case 'step-previous': return this.spotlightAuthority.getDestinationIndex() - 1;
            case 'enter-initial-home':
            case 'enter-section-from-home': return 0;
            case 'resume-section': return this.spotlightAuthority.getStoredIndex(command.sectionId);
            case 'replace-active-section-card-set': return command.index;
        }
    }
    commandSource(command) {
        switch (command.kind) {
            case 'step-next':
            case 'step-previous':
            case 'request-index':
            case 'request-grid-card': return command.source;
            case 'resume-section': return 'section-resume';
            case 'replace-active-section-card-set': return 'route-entry';
            case 'enter-initial-home':
            case 'enter-section-from-home': return 'route-entry';
        }
    }
    commandTraversal(command) {
        switch (command.kind) {
            case 'request-grid-card': return command.traversal;
            case 'step-next':
            case 'step-previous':
            case 'request-index':
            case 'enter-initial-home':
            case 'enter-section-from-home':
            case 'resume-section':
            case 'replace-active-section-card-set': return 'sequential-rail';
        }
    }
    projectsOwnershipRequiresClose() {
        const ownerIndex = this.spotlightAuthority.getSettledIndex();
        const folderOpen = this.projectFolderPresenter.requestedEndpoint === 'open';
        const currentOwnership = this.projectsIndexedOwnership;
        const mediaOpen = currentOwnership?.kind === 'media-open' && currentOwnership.ownerIndex === ownerIndex;
        if (folderOpen) {
            this.projectsIndexedOwnership = {
                kind: 'folder-open',
                ownerIndex,
                transactionId: ++this.projectsOwnershipTransactionId,
            };
        }
        else if (!mediaOpen && (currentOwnership?.kind === 'folder-open' || currentOwnership?.kind === 'media-open')) {
            this.projectsIndexedOwnership = { kind: 'closed', ownerIndex };
        }
        return folderOpen || mediaOpen;
    }
    recordCommandOutcome(command, outcome) {
        const phase = this.spotlightAuthority.getPhase();
        if (outcome.kind === 'accepted-grid-viewport-step') {
            publishJamOSXRSemanticSoundEvent('grid-step-committed', `ImmersiveCardRailXR:${command.kind}:viewport-step`, `xr-grid-viewport:${outcome.sectionId}:${outcome.firstVisibleRow}`);
        }
        else if (outcome.kind === 'accepted' && phase.kind === 'transitioning') {
            if (phase.traversal === 'geometric-grid-step') {
                publishJamOSXRSemanticSoundEvent('grid-step-committed', `ImmersiveCardRailXR:${command.kind}:${phase.source}`, `xr-grid-step:${phase.sectionId}:${phase.fromIndex}:${phase.toIndex}:${phase.revision}`);
            }
            else if (phase.traversal === 'sequential-rail' && phase.source !== 'rail-hover' && phase.source !== 'programmatic-demo') {
                publishJamOSXRSemanticSoundEvent(phase.toIndex > phase.fromIndex ? 'rail-step-right-committed' : 'rail-step-left-committed', `ImmersiveCardRailXR:${command.kind}:${phase.source}`, `xr-rail-step:${phase.sectionId}:${phase.fromIndex}:${phase.toIndex}:${phase.revision}`);
            }
        }
        this.object3d.userData.jamosXRZenithSpotlightCommand = {
            command,
            outcome,
            phase: { ...phase },
            policy: 'PASS69.148-explicit-command-named-outcome-no-navigation-booleans',
        };
    }
    pick(raycaster) {
        const hits = raycaster.intersectObjects(this.hitObjects, false);
        if (!hits.length) {
            this.setHoveredIndex(null);
            return null;
        }
        const hit = hits[0];
        const ud = hit.object.userData;
        const index = Number.isFinite(ud.cardIndex) ? Number(ud.cardIndex) : -1;
        if (index < 0 || index >= this.items.length)
            return null;
        this.setHoveredIndex(index);
        const kind = (ud.hitKind ?? "card");
        return {
            kind: kind === "action" ? "card" : kind,
            index,
            item: this.items[index],
            object: hit.object,
            point: hit.point.clone(),
            distance: hit.distance,
        };
    }
    getTriggerActivationOutcome(value) {
        const phase = this.spotlightAuthority.getPhase();
        if (phase.kind === 'uninitialized')
            return { kind: 'rejected-uninitialized' };
        const validated = validateLiveItemIndex(phase.sectionId, this.items.length, value);
        if (typeof validated !== 'number')
            return validated;
        if (phase.kind === 'transitioning') {
            return { kind: 'rejected-transition-in-progress', fromIndex: phase.fromIndex, toIndex: phase.toIndex };
        }
        if (phase.kind === 'projects-close-first') {
            return { kind: 'rejected-transition-in-progress', fromIndex: phase.fromIndex, toIndex: phase.destinationIndex };
        }
        if (validated !== phase.index) {
            return {
                kind: 'rejected-not-settled-index',
                sectionId: phase.sectionId,
                requestedIndex: validated,
                settledIndex: phase.index,
            };
        }
        return { kind: 'accepted', sectionId: phase.sectionId, index: validated };
    }
    selectHit(hit) {
        if (!hit)
            return;
        const triggerOutcome = this.getTriggerActivationOutcome(hit.index);
        this.object3d.userData.jamosXRTriggerOutcome = triggerOutcome;
        if (triggerOutcome.kind !== 'accepted')
            return;
        const activeIndex = triggerOutcome.index;
        if (hit.kind === "action" && hit.action) {
            this.opts.callbacks.onActionSelected?.({
                index: hit.index,
                item: hit.item,
                action: hit.action,
                actionKey: hit.action.key,
                layout: this.layout,
            });
            return;
        }
        this.cards[activeIndex]?.homeVisual?.select();
        this.opts.callbacks.onCardSelected?.({ index: activeIndex, item: this.items[activeIndex], layout: this.layout });
    }
    selectFocused() {
        const index = this.getActiveIndex();
        const triggerOutcome = this.getTriggerActivationOutcome(index);
        this.object3d.userData.jamosXRTriggerOutcome = triggerOutcome;
        if (triggerOutcome.kind !== 'accepted')
            return;
        const item = this.items[index];
        if (!item)
            return;
        this.cards[index]?.homeVisual?.select();
        this.opts.callbacks.onCardSelected?.({ index, item, layout: this.layout });
    }
    getActiveItem() {
        return this.items[this.getActiveIndex()] ?? null;
    }
    getCardCount() {
        // Keep the immutable atlas lookup available for diagnostics while the live
        // route-owned item set defines the selectable range (subsections have four).
        const atlasCardCount = XR_INDEX_ATLAS[this.currentSectionId].cardCount;
        this.object3d.userData.jamosXRSectionAtlasCardCount = atlasCardCount;
        return this.items.length;
    }
    getLength() {
        return this.items.length;
    }
    getCardObject3D(index) {
        const validated = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        return typeof validated === 'number' ? (this.cards[validated]?.root ?? null) : null;
    }
    getCardHoverVisualRoot(index) {
        return this.getCardObject3D(index);
    }
    getCardHoverRoundedPanel(index) {
        const validated = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        if (typeof validated !== 'number')
            return null;
        const card = this.cards[validated] ?? null;
        if (!card)
            return null;
        const width = this.frameWidth();
        const height = this.frameHeight();
        const minDimension = Math.min(width, height);
        return {
            width,
            height,
            cornerRadius: minDimension * 0.075,
            borderThickness: minDimension * 0.018,
            z: card.hitPlane.position.z + 0.0015,
            strength: 0.65,
            renderOrder: this.opts.renderOrderBase + 120,
        };
    }
    getCardLocalPose(index) {
        const root = this.getCardObject3D(index);
        if (!root)
            return null;
        return { position: root.position.clone(), quaternion: root.quaternion.clone(), scale: root.scale.clone() };
    }
    getCardWorldPose(index) {
        const root = this.getCardObject3D(index);
        if (!root)
            return null;
        root.updateWorldMatrix(true, false);
        return { position: root.getWorldPosition(new THREE.Vector3()), quaternion: root.getWorldQuaternion(new THREE.Quaternion()), scale: root.getWorldScale(new THREE.Vector3()) };
    }
    getFocusedCardWorldCenter(target = new THREE.Vector3()) {
        const root = this.getCardObject3D(this.getActiveIndex());
        if (!root)
            return target.set(0, 0, 0);
        return root.getWorldPosition(target);
    }
    getSpotlightTargetWorldPosition(target = new THREE.Vector3()) {
        if (this.layout === 'rail') {
            this.cardsRoot.updateWorldMatrix(true, false);
            return this.cardsRoot.getWorldPosition(target);
        }
        if (this.layoutPhase.kind === 'transitioning' && this.layoutPhase.toLayout === 'grid') {
            // PASS69.339: grid owns XYZ from the first grid transaction frame. The
            // spotlight continuously follows the preserved destination card's live
            // under-card anchor while that card morphs from rail into its grid cell.
            const transitionAnchor = this.cards[this.layoutPhase.preservedIndex]?.gridSpotlightAnchor ?? null;
            if (transitionAnchor)
                return transitionAnchor.getWorldPosition(target);
        }
        if (this.gridViewport.lockedCardIndex != null && this.gridViewport.phase !== 'settled') {
            // PASS69.340: viewport movement is atomic. The initiating hover/joystick
            // card remains the sole positional target while its row moves to the
            // requested presentation lane; cards crossing a stationary ray cannot
            // retarget the spotlight mid-scroll.
            const lockedAnchor = this.cards[this.gridViewport.lockedCardIndex]?.gridSpotlightAnchor ?? null;
            if (lockedAnchor)
                return lockedAnchor.getWorldPosition(target);
        }
        // In settled grid mode a live ray hover is the visual anchor authority.
        // During rail/grid morphs, hover is intentionally suppressed so the
        // preserved semantic index remains the single stable destination until the
        // layout transaction completes and grid targets are rearmed.
        if (this.hoveredIndex >= 0 && this.isGridCardWithinInteractionWindow(this.hoveredIndex)) {
            const hoveredAnchor = this.cards[this.hoveredIndex]?.gridSpotlightAnchor ?? null;
            if (hoveredAnchor)
                return hoveredAnchor.getWorldPosition(target);
        }
        const phase = this.spotlightAuthority.getPhase();
        if (phase.kind === 'uninitialized')
            throw new Error('Grid spotlight requested before explicit section entry');
        if (phase.kind === 'transitioning') {
            const fromAnchor = this.cards[phase.fromIndex]?.gridSpotlightAnchor ?? null;
            const toAnchor = this.cards[phase.toIndex]?.gridSpotlightAnchor ?? null;
            if (fromAnchor && toAnchor) {
                fromAnchor.getWorldPosition(this.spotlightFromWorld);
                toAnchor.getWorldPosition(this.spotlightToWorld);
                return target.lerpVectors(this.spotlightFromWorld, this.spotlightToWorld, this.spotlightAuthority.resolveTransitionProgress(this.spotlightNowMs));
            }
        }
        const anchor = this.cards[this.spotlightAuthority.getSettledIndex()]?.gridSpotlightAnchor ?? null;
        return anchor ? anchor.getWorldPosition(target) : target.set(0, 0, 0);
    }
    getFocusedCardWorldBounds() {
        const pose = this.getCardWorldPose(this.getActiveIndex());
        if (!pose)
            return null;
        return { center: pose.position, width: this.frameWidth() * pose.scale.x, height: this.frameHeight() * pose.scale.y };
    }
    applyLayoutImmediate(reason = "manual") {
        this.spotlightNowMs = this.nowMs();
        const center = this.getActiveIndex();
        for (let i = 0; i < this.cards.length; i++) {
            this.applyPoseImmediate(this.cards[i], i, center, this.resolveTargetPose(i, center, this.tmpPose), reason);
        }
        this.pass6990LayoutDirty = false;
        this.motionPresenterActive = false;
        this.detectDuplicateCardCurrentPoses(reason);
    }
    recoverLayoutIfStacked(reason = "unspecified") {
        if (this.routeTransitionHasActive())
            return;
        if (!this.cards.length)
            return;
        if (!this.hasDuplicateCurrentPoses())
            return;
        // PASS69.74: duplicate/stack detection is no longer allowed to snap the
        // rail immediately or reassert a stale spotlight transform. The explicit
        // section index remains the authority; layoutCard() will damp each card
        // toward its target on subsequent frames. This preserves recovery without
        // creating the visible "race to spotlight" / hard snap behavior.
        this.object3d.userData.jamosXRRailStackRecoveryPolicy = 'damped-targets-no-immediate-snap';
        this.object3d.userData.jamosXRRailStackRecoveryReason = reason;
        this.markLayoutDirty('recover-layout-if-stacked:' + reason);
    }
    markLayoutDirty(reason = 'layout-dirty') {
        this.pass6990LayoutDirty = true;
        this.motionPresenterActive = true;
        this.object3d.userData.jamosXRPass6990LastLayoutDirtyReason = reason;
    }
    /** PASS69.166: developer controls publish one explicit finite-work wake. */
    requestDeveloperCardControlFrameWork(reason) {
        const taggedReason = `developer-card-control:${reason}`;
        this.object3d.userData.jamosXRDeveloperCardControlLastWakeReason = taggedReason;
        this.object3d.userData.jamosXRDeveloperCardControlLastWakeAt = performance.now();
        this.object3d.userData.jamosXRDeveloperCardControlPolicy = 'event-command-mutation-bounded-rail-presenter-wake-no-frame-polling';
        try {
            this.opts.requestFiniteFrameWork(taggedReason);
        }
        catch { }
    }
    resizeProjectsPosterVideoScreen(media, item, card, reason = 'projects-poster-video-screen-resize') {
        const posterAspect = Math.max(0.1, finite(item.mediaAspect ?? item.video?.aspect, 16 / 9));
        const maxPosterW = this.frameWidth() * XR_PROJECTS_POSTER_SCREEN_CLOSED_WIDTH_RATIO;
        const maxPosterH = this.frameHeight() * XR_PROJECTS_POSTER_SCREEN_CLOSED_HEIGHT_RATIO;
        const posterW = maxPosterW;
        const posterH = maxPosterH;
        try {
            media.geometry.dispose();
        }
        catch { }
        media.geometry = this.trackGeometry(new THREE.PlaneGeometry(posterW, posterH));
        media.position.set(0, XR_PROJECTS_POSTER_SCREEN_CLOSED_Y, this.projectsPosterScreenDepth);
        media.scale.set(1, 1, 1);
        media.frustumCulled = false;
        try {
            const mat = media.material;
            if (mat) {
                mat.side = THREE.DoubleSide;
                mat.depthTest = true;
                mat.depthWrite = true;
                mat.userData.jamosXRProjectsVideoDepthOcclusionAuthority = 'PASS69.326-rounded-visible-pixels-depth-read-write';
                mat.needsUpdate = true;
            }
        }
        catch { }
        media.userData.jamosXRProjectsPosterScreen = true;
        media.userData.jamosXRProjectsPosterScreenRole = 'project-card-shell-poster-video-area';
        media.userData.jamosXRProjectsPosterScreenWidth = posterW;
        media.userData.jamosXRProjectsPosterScreenHeight = posterH;
        media.userData.jamosXRProjectsPosterVideoScreenAuthority = 'PASS69.143-expanded-card-local-poster-video-screen';
        media.userData.jamosXRProjectsPosterClamp = {
            maxWidth: Number(maxPosterW.toFixed(4)), maxHeight: Number(maxPosterH.toFixed(4)),
            width: Number(posterW.toFixed(4)), height: Number(posterH.toFixed(4)),
            aspect: Number(posterAspect.toFixed(4)),
            policy: 'expanded-projects-card-local-video-screen-not-home-preview-not-overlay', reason,
        };
        media.userData.jamosXRProjectsPosterScreenExpandedBasePose = {
            position: media.position.toArray(), scale: media.scale.toArray(),
            width: Number(posterW.toFixed(4)), height: Number(posterH.toFixed(4)), reason,
        };
        card.userData.jamosXRProjectsPosterVideoScreenCriteria = {
            authority: 'PASS69.143-video-poster-screen-only',
            rest: { width: Number(posterW.toFixed(4)), height: Number(posterH.toFixed(4)), y: XR_PROJECTS_POSTER_SCREEN_CLOSED_Y, z: this.projectsPosterScreenDepth, scale: 1 },
            homePreviewUnaffected: true,
        };
    }
    hasProjectsFolderOrElevatorAnimation() {
        return this.projectFolderPresenter.hasActiveAnimation()
            || this.projectElevatorAuthority.hasActiveAnimation();
    }
    hasCardPoseMotion(epsilon = 0.0012) {
        for (const card of this.cards) {
            if (!card?.root?.visible)
                continue;
            const root = card.root;
            if (Math.abs(root.position.x - card.target.x) > epsilon)
                return true;
            if (Math.abs(root.position.y - card.target.y) > epsilon)
                return true;
            if (Math.abs(root.position.z - card.target.z) > epsilon)
                return true;
            if (Math.abs(root.rotation.y - card.target.ry) > epsilon)
                return true;
            if (Math.abs(root.scale.x - card.target.scale) > epsilon)
                return true;
            if (Math.abs(this.getCardCurrentOpacity(card) - card.target.opacity) > epsilon * 2)
                return true;
        }
        return false;
    }
    activeSectionBindQueueHasWork() {
        if (!this.activeSectionBindQueueActive || this.pendingAuthoredSectionCardBinds.size === 0)
            return false;
        const activeSection = normalizeRouteKey(this.activeRouteKey || this.currentSectionId || 'home');
        for (const key of this.pendingAuthoredSectionCardBindOrder) {
            const entry = this.pendingAuthoredSectionCardBinds.get(key);
            if (entry && normalizeRouteKey(entry.sectionKey) === activeSection)
                return true;
        }
        return false;
    }
    isSettledForInteraction() {
        const phase = this.spotlightAuthority.getPhase();
        return phase.kind === 'settled'
            && this.exitingCards.length === 0
            && !this.motionPresenterActive
            && !this.pass6990LayoutDirty
            && !this.hasCardPoseMotion()
            && !this.hasProjectsFolderOrElevatorAnimation();
    }
    isHomeProjectsPreviewCard(card) {
        if (!card)
            return false;
        const anyItem = card.item;
        const payload = anyItem?.payload ?? anyItem?.userData?.payload ?? {};
        return normalizeRouteKey(this.currentSectionId || this.activeRouteKey) === 'home'
            && !!payload?.homeProjectsPreviewGate
            && !!card.media;
    }
    setHomeProjectsPreviewMediaTexture(card, texture, reason) {
        if (!card.media)
            return;
        const mat = card.media.material;
        if (!mat?.uniforms?.map)
            return;
        // ShaderMaterial already has a persistent map uniform; changing the
        // texture value is a uniform/resource binding update, not a program change.
        mat.uniforms.map.value = texture;
        card.media.userData.jamosXRHomeProjectsPreviewTextureState = texture === this.homeProjectsPreviewTexture ? 'live-video' : 'poster';
        card.media.userData.jamosXRHomeProjectsPreviewReason = reason;
    }
    resetHomeProjectsPreview(reason = 'reset-home-projects-preview') {
        if (this.homeProjectsPreviewIndex != null) {
            const card = this.cards[this.homeProjectsPreviewIndex];
            if (card?.media && this.homeProjectsPreviewPosterTexture)
                this.setHomeProjectsPreviewMediaTexture(card, this.homeProjectsPreviewPosterTexture, `${reason}:restore-poster`);
        }
        try {
            this.homeProjectsPreviewVideo?.pause();
        }
        catch { }
        try {
            if (this.homeProjectsPreviewVideo)
                this.homeProjectsPreviewVideo.currentTime = 0;
        }
        catch { }
        this.homeProjectsPreviewPlaying = false;
        this.homeProjectsPreviewGateActive = false;
        this.homeProjectsPreviewIndex = null;
        this.homeProjectsPreviewDwellStartedAt = 0;
        // PASS69.125 (C-07): cancel the pending dwell timer; a stale elapse can
        // never start playback for a card the user already left.
        this.homeProjectsPreviewDwellGeneration++;
        this.homeProjectsPreviewDwellElapsed = false;
        if (this.homeProjectsPreviewDwellTimer != null) {
            try {
                clearTimeout(this.homeProjectsPreviewDwellTimer);
            }
            catch { }
            this.homeProjectsPreviewDwellTimer = null;
        }
        this.object3d.userData.jamosXRHomeProjectsPreviewState = 'poster-idle';
        this.object3d.userData.jamosXRHomeProjectsPreviewReason = reason;
    }
    areHotpathDiagnosticsEnabled() {
        try {
            return !!globalThis.__JAMOS_XR_DIAGNOSTICS_ENABLED__;
        }
        catch {
            return false;
        }
    }
    ensureHomeProjectsPreviewVideo(card) {
        if (this.homeProjectsPreviewTexture)
            return this.homeProjectsPreviewTexture;
        const anyItem = card.item;
        const payload = anyItem?.payload ?? anyItem?.userData?.payload ?? {};
        const src = String(payload?.homeProjectsPreviewVideoSrc ?? anyItem?.video?.src ?? '').trim();
        if (!src || typeof document === 'undefined')
            return null;
        try {
            const video = document.createElement('video');
            video.src = src.startsWith('/') || /^https?:/i.test(src) ? src : `/${src.replace(/^\/+/, '')}`;
            video.muted = true;
            video.loop = true;
            video.playsInline = true;
            video.preload = 'metadata';
            video.dataset.jamosXRHomeProjectsPreviewAuthority = 'PASS69.92-local-home-card-dwell-gate';
            video.dataset.jamosXRHomeProjectsPreviewRole = 'home-card-media-plane-not-backdrop-not-box-art';
            const texture = new THREE.VideoTexture(video);
            configureTexture(texture, this.opts.textureAnisotropy);
            this.runtimeTextures.add(texture);
            this.homeProjectsPreviewVideo = video;
            this.homeProjectsPreviewTexture = texture;
            return texture;
        }
        catch {
            return null;
        }
    }
    updateHomeProjectsPreviewGate(centerIndex) {
        const card = this.cards[centerIndex];
        const isCandidate = this.isHomeProjectsPreviewCard(card) && !card?.homeVisual?.ownsOriginalMedia();
        const settled = this.isSettledForInteraction();
        const now = (() => { try {
            return performance.now();
        }
        catch {
            return Date.now();
        } })();
        if (!isCandidate) {
            if (this.homeProjectsPreviewIndex != null || this.homeProjectsPreviewPlaying || this.homeProjectsPreviewGateActive)
                this.resetHomeProjectsPreview('home-projects-preview-left-card-or-route');
            return;
        }
        // PASS69.125 (C-07): being the spotlit candidate is not frame work. The
        // gate claims frame work only in the bounded window between dwell elapse
        // and playback start; rail motion during settling owns its own wake.
        if (!settled) {
            if (this.homeProjectsPreviewIndex != null || this.homeProjectsPreviewPlaying)
                this.resetHomeProjectsPreview('home-projects-preview-waiting-for-settle');
            return;
        }
        if (this.homeProjectsPreviewIndex !== centerIndex) {
            this.resetHomeProjectsPreview('home-projects-preview-new-spotlit-card');
            this.homeProjectsPreviewIndex = centerIndex;
            this.homeProjectsPreviewDwellStartedAt = now;
            this.homeProjectsPreviewPosterTexture = card.media?.material?.uniforms?.map?.value ?? null;
            this.object3d.userData.jamosXRHomeProjectsPreviewState = 'dwell-armed';
            this.object3d.userData.jamosXRHomeProjectsPreviewCardIndex = centerIndex;
            if (this.areHotpathDiagnosticsEnabled())
                this.object3d.userData.jamosXRHomeProjectsPreviewDwellMs = 0;
            // PASS69.125 (C-07): the dwell is one cancellable, generation-keyed
            // timer — not three seconds of per-frame elapsed checks. While waiting,
            // the gate holds no frame work, so the rail lane may sleep.
            this.homeProjectsPreviewDwellElapsed = false;
            this.homeProjectsPreviewGateActive = false;
            const generation = ++this.homeProjectsPreviewDwellGeneration;
            if (this.homeProjectsPreviewDwellTimer != null) {
                try {
                    clearTimeout(this.homeProjectsPreviewDwellTimer);
                }
                catch { }
            }
            this.homeProjectsPreviewDwellTimer = setTimeout(() => {
                this.homeProjectsPreviewDwellTimer = null;
                if (generation !== this.homeProjectsPreviewDwellGeneration || this.disposedFlagForPreviewDwell())
                    return;
                this.homeProjectsPreviewDwellElapsed = true;
                this.homeProjectsPreviewGateActive = true;
                this.markLayoutDirty('home-projects-preview-dwell-elapsed');
                this.object3d.userData.jamosXRHomeProjectsPreviewState = 'dwell-elapsed-pending-start';
            }, 3000);
            return;
        }
        if (this.areHotpathDiagnosticsEnabled())
            this.object3d.userData.jamosXRHomeProjectsPreviewDwellMs = Math.round(now - this.homeProjectsPreviewDwellStartedAt);
        if (this.homeProjectsPreviewPlaying || !this.homeProjectsPreviewDwellElapsed)
            return;
        const texture = this.ensureHomeProjectsPreviewVideo(card);
        if (!texture || !this.homeProjectsPreviewVideo)
            return;
        this.setHomeProjectsPreviewMediaTexture(card, texture, 'home-projects-preview-3s-dwell-autoplay');
        this.homeProjectsPreviewPlaying = true;
        this.homeProjectsPreviewGateActive = false;
        this.object3d.userData.jamosXRHomeProjectsPreviewState = 'playing-local-card-media';
        try {
            this.homeProjectsPreviewVideo.currentTime = 0;
            const p = this.homeProjectsPreviewVideo.play?.();
            if (p && typeof p.catch === 'function') {
                p.catch((err) => {
                    this.object3d.userData.jamosXRHomeProjectsPreviewState = 'play-blocked-poster-restored';
                    this.object3d.userData.jamosXRHomeProjectsPreviewPlayBlocked = String(err?.name ?? err ?? 'unknown');
                    this.setHomeProjectsPreviewMediaTexture(card, this.homeProjectsPreviewPosterTexture, 'home-projects-preview-play-blocked-restore-poster');
                    this.homeProjectsPreviewPlaying = false;
                    this.homeProjectsPreviewGateActive = false;
                });
            }
        }
        catch {
            this.setHomeProjectsPreviewMediaTexture(card, this.homeProjectsPreviewPosterTexture, 'home-projects-preview-play-exception-restore-poster');
            this.homeProjectsPreviewPlaying = false;
            this.homeProjectsPreviewGateActive = false;
        }
    }
    updateHomeCardGraphics(dt) {
        this.cards.forEach(card => {
            const slot = card.homeVisual;
            slot && (() => {
                const header = card.sub ?? card.title;
                const bottom = -this.frameHeight() * .39;
                const top = this.frameHeight() * .39;
                const headerBottom = header.position.y - header.geometry.parameters.height * header.scale.y * .2;
                const bounds = resolveHomeGraphicBounds(this.frameWidth() * .82, top-bottom, headerBottom, bottom, top, slot.bounds);
                slot.setBounds(bounds.width,bounds.height,bounds.centerY);
                slot.root.position.z = .025;
                slot.update(dt,this.getVisualSpotlightAmount(card.index),card.root.visible && this.getCardCurrentOpacity(card) > .001 ? 'visible' : 'hidden',
                    this.currentSectionId === 'home' && this.object3d.visible ? 'active' : 'inactive');
            })();
        });
    }
    hasActiveFrameWork() {
        const phase = this.spotlightAuthority.getPhase();
        const navigationMoving = phase.kind === 'transitioning' || phase.kind === 'projects-close-first';
        const accessibilityMoving = Math.abs(this.accessibilityT - this.accessibilityTarget) > 0.001;
        return this.cards.some(card => card.homeVisual?.hasActiveWork())
            || this.pendingRouteExclusiveTransition != null
            || this.routeTransitionHasActive()
            || this.exitingCards.length > 0
            || navigationMoving
            || this.layoutPhase.kind === 'transitioning'
            || this.pendingProjectsLayoutClose != null
            || this.isGridViewportMotionActive()
            || this.motionPresenterActive
            || this.spotlightScaleModeController.hasActiveAnimation()
            || this.pass6990LayoutDirty
            || accessibilityMoving
            || this.hasProjectsFolderOrElevatorAnimation()
            || this.projectDockPresenter.hasActiveFrameWork()
            || this.projectVideoPlaybackAuthority.hasActiveFrameWork()
            || this.projectMediaSurfacePresenter.hasActiveFrameWork()
            || this.folderProjects3DTextSystem.hasActiveFrameWork()
            || this.cardSpotlightTextExtrusionPresenter.hasActiveFrameWork()
            || this.hasCardPoseMotion()
            || this.activeSectionBindQueueHasWork()
            || this.projectsSpotlightFinalizePending
            || (this.homeProjectsPreviewGateActive && this.currentSectionId === 'home');
    }
    update(dt) {
        const safeDt = Math.min(0.1, Math.max(0, finite(dt, 0)));
        this.spotlightNowMs = this.nowMs();
        this.updateHomeCardGraphics(safeDt);
        if (this.pendingRouteExclusiveTransition)
            this.processPendingRouteExclusiveTransition();
        const routeWasActive = this.routeTransitionHasActive();
        const routeTransitionAnimated = this.routeTransitionUpdate(safeDt);
        const routeIsActive = this.routeTransitionHasActive();
        if (routeWasActive || routeIsActive || routeTransitionAnimated) {
            this.syncAdvancedSpotlightTextPresentation(routeIsActive ? 'advanced-route-progress' : 'advanced-route-settled');
            this.markLayoutDirty(routeIsActive ? 'advanced-route-progress' : 'advanced-route-settled');
            if (routeWasActive && !routeIsActive)
                this.emitAdvancedRouteTransitionPhase('advanced-route-settled');
        }
        const spotlightScaleAnimated = this.spotlightScaleModeController.update(safeDt);
        if (spotlightScaleAnimated) {
            this.markLayoutDirty('spotlight-scale-finite-interpolation');
            this.object3d.userData.jamosXRSpotlightScaleModeSnapshot = this.spotlightScaleModeController.getSnapshot();
            this.object3d.userData.jamosXRSpotlightScaleAnimationPolicy = 'PASS69.295-current-visible-multiplier-finite-interpolation-no-endpoint-snap';
        }
        const folderAnimated = this.projectFolderPresenter.update(safeDt);
        const elevatorAnimated = this.projectElevatorAuthority.update(safeDt);
        const mediaEntryAnimated = this.projectMediaSurfacePresenter.update(safeDt);
        const dockIconAnimated = this.projectDockPresenter.update(safeDt);
        const videoAnimated = this.projectVideoPlaybackAuthority.update(safeDt);
        const folderTextAnimated = this.folderProjects3DTextSystem.update(safeDt);
        const cardTextExtrusionAnimated = this.cardSpotlightTextExtrusionPresenter.update(safeDt);
        const viewportAnimated = this.layout === 'grid' && this.updateGridViewport(safeDt);
        if (viewportAnimated)
            this.markLayoutDirty('grid-viewport-finite-step');
        const phaseBeforeUpdate = this.spotlightAuthority.getPhase();
        if (phaseBeforeUpdate.kind === 'projects-close-first'
            && this.projectFolderPresenter.isClosedAtRest()
            && this.projectElevatorAuthority.isAtRest()) {
            this.projectsIndexedOwnership = { kind: 'closed', ownerIndex: phaseBeforeUpdate.fromIndex };
            const outcome = this.spotlightAuthority.completeProjectsClose(phaseBeforeUpdate.transactionId, this.spotlightNowMs);
            this.object3d.userData.jamosXRProjectsCloseTransactionOutcome = outcome;
            this.markLayoutDirty('projects-close-transaction-complete');
        }
        if (this.pendingProjectsLayoutClose
            && this.projectFolderPresenter.isClosedAtRest()
            && this.projectElevatorAuthority.isAtRest()
            && !this.projectVideoPlaybackAuthority.hasActiveFrameWork()) {
            const pending = this.pendingProjectsLayoutClose;
            this.pendingProjectsLayoutClose = null;
            this.projectsIndexedOwnership = { kind: 'closed', ownerIndex: pending.ownerIndex };
            this.object3d.userData.jamosXRProjectsLayoutCloseFirstCompleted = {
                ownerIndex: pending.ownerIndex,
                requestedLayout: pending.layout,
                transactionId: pending.transactionId,
            };
            if (pending.layout !== this.requestedLayout || this.layoutPhase.kind !== 'settled') {
                this.beginLayoutTransaction(pending.layout, pending.immediate, pending.reason);
            }
        }
        const navigationMoving = this.spotlightAuthority.update(this.spotlightNowMs);
        if (navigationMoving)
            this.markLayoutDirty('finite-spotlight-transition');
        const exitAnimationActive = this.exitingCards.length > 0;
        if (exitAnimationActive)
            this.tickExitingCards(safeDt);
        const prevAccessibilityT = this.accessibilityT;
        const accessibilityTargetMoving = Math.abs(this.accessibilityT - this.accessibilityTarget) > 0.001;
        if (accessibilityTargetMoving || this.motionPresenterActive) {
            this.accessibilityT = damp(this.accessibilityT, this.accessibilityTarget, this.opts.frameMorphSpeed, safeDt);
        }
        const accessibilityMoving = Math.abs(this.accessibilityT - this.accessibilityTarget) > 0.001
            || Math.abs(this.accessibilityT - prevAccessibilityT) > 0.0005;
        const currentPhase = this.spotlightAuthority.getPhase();
        const phaseActive = currentPhase.kind === 'transitioning' || currentPhase.kind === 'projects-close-first';
        const shouldSampleCardPose = this.motionPresenterActive || this.pass6990LayoutDirty || phaseActive || accessibilityMoving;
        const cardPoseMovingBeforeLayout = shouldSampleCardPose ? this.hasCardPoseMotion() : false;
        const layoutPhaseActive = this.layoutPhase.kind === 'transitioning' || this.pendingProjectsLayoutClose != null;
        const spotlightScaleAnimationActive = this.spotlightScaleModeController.hasActiveAnimation();
        const motionActive = routeWasActive || routeIsActive || routeTransitionAnimated || exitAnimationActive || phaseActive || layoutPhaseActive || viewportAnimated || accessibilityMoving || cardPoseMovingBeforeLayout || spotlightScaleAnimationActive || spotlightScaleAnimated;
        const bindQueueHasWork = this.activeSectionBindQueueHasWork();
        const homePreviewTick = this.homeProjectsPreviewGateActive && this.currentSectionId === 'home';
        const projectsSpotlightFinalizeTick = this.projectsSpotlightFinalizePending;
        if (!motionActive && !this.pass6990LayoutDirty && !bindQueueHasWork && !homePreviewTick && !projectsSpotlightFinalizeTick
            && !folderAnimated && !elevatorAnimated && !mediaEntryAnimated && !dockIconAnimated && !videoAnimated && !folderTextAnimated
            && !cardTextExtrusionAnimated && !viewportAnimated)
            return;
        if (!motionActive && bindQueueHasWork) {
            this.processPendingAuthoredSectionCardBinds('active-section-progressive-authored-bind', PROJECTS_ENTRY_SETTLED_BIND_BUDGET_PER_FRAME);
        }
        const center = this.getActiveIndex();
        if (this.pass6990LayoutDirty || motionActive) {
            for (let i = 0; i < this.cards.length; i++)
                this.layoutCard(this.cards[i], i, center, safeDt);
            this.pass6990LayoutDirty = false;
            this.motionPresenterActive = this.routeTransitionHasActive()
                || currentPhase.kind === 'transitioning'
                || this.isGridViewportMotionActive()
                || this.layoutPhase.kind === 'transitioning'
                || this.hasCardPoseMotion();
            this.object3d.userData.jamosXRPass6990LayoutBudget = motionActive
                ? 'awake-finite-transition-or-presentation-motion'
                : 'single-dirty-layout-presenter-refresh';
        }
        if (homePreviewTick) {
            try {
                this.updateHomeProjectsPreviewGate(center);
            }
            catch { }
        }
        if (projectsSpotlightFinalizeTick) {
            try {
                this.finalizeProjectsSpotlightIfSettled('projects-spotlight-settled-update');
            }
            catch { }
        }
        this.tryCompleteLayoutTransition();
        const settledPhase = this.spotlightAuthority.getPhase();
        if (this.pendingLayoutRequest && settledPhase.kind === 'settled' && this.layoutPhase.kind === 'settled') {
            const pending = this.pendingLayoutRequest;
            this.pendingLayoutRequest = null;
            this.beginLayoutTransaction(pending.layout, pending.immediate, pending.reason);
        }
    }
    ensureProjectsSpotlightPayload() {
        if (this.projectsSpotlightPayload)
            return this.projectsSpotlightPayload;
        const root = new THREE.Group();
        root.name = 'XRProjectsSpotlightActiveComposition_Singleton';
        root.visible = false;
        root.userData.jamosXRProjectsSpotlightPayloadAuthority = 'PASS69.130-one-expensive-active-composition';
        const mediaUniforms = THREE.UniformsUtils.clone(ROUNDED_MEDIA_SHADER.uniforms);
        mediaUniforms.map.value = null;
        mediaUniforms.opacity.value = 1;
        mediaUniforms.radius.value = 0.18;
        const mediaMaterial = this.trackMaterial(new THREE.ShaderMaterial({
            uniforms: mediaUniforms,
            vertexShader: ROUNDED_MEDIA_SHADER.vertexShader,
            fragmentShader: ROUNDED_MEDIA_SHADER.fragmentShader,
            transparent: true,
            depthWrite: true,
            depthTest: true,
            toneMapped: false,
        }));
        const media = new THREE.Mesh(this.trackGeometry(new THREE.PlaneGeometry(this.frameWidth() * XR_PROJECTS_POSTER_SCREEN_CLOSED_WIDTH_RATIO, this.frameHeight() * XR_PROJECTS_POSTER_SCREEN_CLOSED_HEIGHT_RATIO)), mediaMaterial);
        media.name = 'XRProjectsSpotlightPosterVideoSurface';
        media.userData.jamosXRSpatialAtmosphereExempt = true;
        mediaMaterial.userData.jamosXRSpatialAtmosphereExempt = true;
        media.position.set(0, XR_PROJECTS_POSTER_SCREEN_CLOSED_Y, this.projectsPosterScreenDepth);
        media.renderOrder = this.opts.renderOrderBase + 16;
        media.userData.jamosXRProjectsSpotlightSingletonMedia = true;
        media.userData.jamosXRProjectsVideoDepthOcclusionAuthority = 'PASS69.326-rounded-visible-pixels-depth-read-write';
        root.add(media);
        this.projectsSpotlightPayload = {
            root,
            media,
            opacityMaterials: [media.material],
            activeIndex: null,
            revision: 0,
            preparedIndex: null,
            posterState: 'not-requested',
            posterTexture: null,
            posterTextureOwned: false,
        };
        return this.projectsSpotlightPayload;
    }
    releaseProjectsSpotlightPoster(reason) {
        const payload = this.projectsSpotlightPayload;
        if (!payload)
            return;
        if (payload.posterTexture && payload.posterTextureOwned) {
            this.runtimeTextures.delete(payload.posterTexture);
            try {
                payload.posterTexture.dispose();
            }
            catch { }
        }
        payload.posterTexture = null;
        payload.posterTextureOwned = false;
        payload.posterState = 'not-requested';
        payload.media.material.uniforms.map.value = null;
        payload.media.visible = false;
        payload.root.userData.jamosXRProjectsSpotlightPosterReleaseReason = reason;
    }
    async prepareProjectsSpotlightVisual(index, revision, reason, itemOverride) {
        const payload = this.ensureProjectsSpotlightPayload();
        const item = itemOverride ?? this.items[index] ?? null;
        if (!item)
            return 'error';
        payload.revision = revision;
        payload.preparedIndex = index;
        this.releaseProjectsSpotlightPoster(`${reason}:replace-previous-active-poster`);
        if ((normalizeRouteKey(this.activeRouteKey) === 'projects' && index === XR_PROJECTS_MORE_INDEX) || isProjectsMoreRouteItem(item)) {
            payload.posterState = 'presented';
            payload.media.visible = false;
            payload.root.userData.jamosXRProjectsSpotlightVisual = { index, posterState: payload.posterState, moreCard: true, reason };
            return payload.posterState;
        }
        const provided = item.mediaTexture ?? item.video?.texture ?? item.video?.posterTexture ?? null;
        if (provided) {
            if (revision !== this.projectsSpotlightRevision || payload.preparedIndex !== index)
                return 'error';
            const texture = configureTexture(provided, this.opts.textureAnisotropy);
            payload.posterTexture = texture;
            payload.posterTextureOwned = false;
            payload.posterState = 'decoded';
            payload.media.material.uniforms.map.value = texture;
            payload.media.visible = true;
            return payload.posterState;
        }
        const url = item.mediaUrl ?? item.video?.posterUrl ?? null;
        if (!url) {
            payload.posterState = 'error';
            payload.media.visible = false;
            return payload.posterState;
        }
        payload.posterState = 'fetching';
        return await new Promise((resolve) => {
            this.opts.textureLoader.load(url, (loaded) => {
                const texture = configureTexture(loaded, this.opts.textureAnisotropy);
                if (revision !== this.projectsSpotlightRevision || payload.preparedIndex !== index) {
                    try {
                        texture.dispose();
                    }
                    catch { }
                    resolve('error');
                    return;
                }
                payload.posterTexture = texture;
                payload.posterTextureOwned = true;
                payload.posterState = 'decoded';
                payload.media.material.uniforms.map.value = texture;
                payload.media.visible = true;
                this.runtimeTextures.add(texture);
                payload.root.userData.jamosXRProjectsSpotlightVisual = { index, posterState: payload.posterState, url, reason };
                this.markLayoutDirty(`${reason}:active-poster-decoded`);
                try {
                    this.opts.requestFiniteFrameWork(`${reason}:active-poster-decoded`);
                }
                catch { }
                resolve(payload.posterState);
            }, undefined, () => {
                if (revision === this.projectsSpotlightRevision && payload.preparedIndex === index) {
                    payload.posterState = 'error';
                    payload.media.visible = false;
                }
                try {
                    this.opts.requestFiniteFrameWork(`${reason}:active-poster-error`);
                }
                catch { }
                resolve('error');
            });
        });
    }
    detachProjectsSpotlightPayload(reason) {
        const payload = this.projectsSpotlightPayload;
        if (!payload)
            return;
        const previousIndex = payload.activeIndex;
        if (previousIndex != null) {
            const previousCard = this.cards[previousIndex] ?? null;
            if (previousCard) {
                previousCard.title.visible = true;
                previousCard.media = undefined;
                previousCard.opacityMaterials = previousCard.opacityMaterials.filter((material) => !payload.opacityMaterials.includes(material));
                previousCard.root.userData.jamosXRProjectsSpotlightPromoted = false;
            }
        }
        payload.root.parent?.remove(payload.root);
        payload.root.visible = false;
        payload.activeIndex = null;
        try {
            this.projectMediaSurfacePresenter.unregister(`${reason}:demote-media`);
        }
        catch { }
        try {
            this.projectDockPresenter.unregister(`${reason}:demote-dock`);
        }
        catch { }
        try {
            this.projectFolderPresenter.unbind();
        }
        catch { }
        this.sectionRailLiveHierarchyCache.suspendProjectsAccessories(`${reason}:demote-accessories`);
        this.hideProjectsMoreMenu(`${reason}:demote-more`);
    }
    promoteProjectsSpotlightIndex(index, reason) {
        if (this.currentSectionId !== 'projects') {
            this.detachProjectsSpotlightPayload(`${reason}:outside-projects`);
            return;
        }
        const validated = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        if (typeof validated !== 'number') {
            this.object3d.userData.jamosXRProjectsSpotlightPromotionRejected = validated;
            return;
        }
        const payload = this.ensureProjectsSpotlightPayload();
        const targetCard = this.cards[validated] ?? null;
        if (!targetCard)
            return;
        if (payload.activeIndex === validated && payload.root.parent === targetCard.root) {
            payload.root.visible = true;
            this.projectMediaSurfacePresenter.setActive(true, `${reason}:same-index-reaffirm`);
            return;
        }
        if (!this.projectFolderPresenter.isClosedAtRest() || !this.projectElevatorAuthority.isAtRest()) {
            this.object3d.userData.jamosXRProjectsSpotlightPromotionRejected = {
                kind: 'rejected-accessory-not-closed-at-settlement', index: validated, reason,
            };
            return;
        }
        this.detachProjectsSpotlightPayload(`${reason}:settled-owner-demotion`);
        const card = this.cards[validated];
        if (!card)
            return;
        const revision = ++this.projectsSpotlightRevision;
        payload.activeIndex = validated;
        payload.revision = revision;
        payload.root.visible = true;
        card.root.add(payload.root);
        this.resizeProjectsPosterVideoScreen(payload.media, card.item, card.root, `${reason}:promoted-settled-media`);
        // PASS69.163: the settled card keeps its one card-owned static title.
        // The promoted media payload must never hide it or manufacture a duplicate.
        card.title.visible = true;
        card.media = payload.media;
        for (const material of payload.opacityMaterials)
            if (!card.opacityMaterials.includes(material))
                card.opacityMaterials.push(material);
        payload.media.userData = {
            ...(payload.media.userData ?? {}), immersiveCardRailXR: true, cardIndex: validated,
            hitKind: 'media', item: card.item, jamosXRProjectsActiveIndexOnly: true,
        };
        card.root.userData.jamosXRProjectsSpotlightPromoted = true;
        card.root.userData.jamosXRProjectsSpotlightPromotionRevision = revision;
        card.root.userData.jamosXRProjectsSpotlightResourcePolicy = 'settled-index-only-resource-owner';
        this.projectsIndexedOwnership = { kind: 'closed', ownerIndex: validated };
        this.projectsSpotlightFinalizePending = true;
        this.projectsSpotlightFinalizedKey = '';
        const preparedForIndex = payload.preparedIndex === validated
            && payload.posterState !== 'not-requested'
            && payload.posterState !== 'fetching';
        if (preparedForIndex)
            payload.revision = revision;
        else {
            void this.prepareProjectsSpotlightVisual(validated, revision, `${reason}:prepare-active-visual`).then(() => {
                if (revision !== this.projectsSpotlightRevision || this.getActiveIndex() !== validated)
                    return;
                this.projectsSpotlightFinalizePending = true;
                this.markLayoutDirty(`${reason}:visual-prepared`);
            });
        }
        this.markLayoutDirty(`${reason}:active-payload-attached`);
    }
    isProjectsRailSettledForSpotlight(index) {
        const phase = this.spotlightAuthority.getPhase();
        if (this.currentSectionId !== 'projects' || phase.kind !== 'settled')
            return false;
        if (phase.index !== index)
            return false;
        return !this.motionPresenterActive && !this.pass6990LayoutDirty && !this.hasCardPoseMotion();
    }
    finalizeProjectsSpotlightIfSettled(reason) {
        if (!this.projectsSpotlightFinalizePending)
            return;
        const payload = this.projectsSpotlightPayload;
        const index = payload?.activeIndex ?? null;
        if (index == null || !this.isProjectsRailSettledForSpotlight(index))
            return;
        const revision = this.projectsSpotlightRevision;
        const key = `${revision}:${index}:${payload?.posterState ?? 'none'}`;
        if (this.projectsSpotlightFinalizedKey === key) {
            this.projectsSpotlightFinalizePending = false;
            return;
        }
        this.projectsSpotlightFinalizedKey = key;
        this.projectsSpotlightFinalizePending = false;
        const isMoreCard = (normalizeRouteKey(this.activeRouteKey) === 'projects' && index === XR_PROJECTS_MORE_INDEX) || isProjectsMoreRouteItem(this.items[index]);
        if (!isMoreCard && payload && (payload.posterState === 'not-requested' || payload.posterState === 'fetching')) {
            // Do not let the texture-heavy dock compete with the active poster on the
            // entry critical path. The async poster completion explicitly wakes this
            // one-shot finalizer again; there is no frame-loop readiness polling.
            payload.root.userData.jamosXRProjectsSpotlightFinalizeWaitingForPoster = {
                index,
                revision,
                posterState: payload.posterState,
                reason,
            };
            return;
        }
        if (!isMoreCard && payload?.posterState === 'error') {
            // Fail closed: no trigger, media presenter, dock, or folder ownership is
            // armed for a card whose current-index poster failed to resolve.
            // PASS69.140: a poster decode failure does not own dock/folder lifetime.
            // Keep the authored accessory composition mounted and disable only media
            // interaction until a poster/live texture is available.
            try {
                this.projectMediaSurfacePresenter.setActive(false, `${reason}:poster-error-interaction-only`);
            }
            catch { }
            payload.root.userData.jamosXRProjectsSpotlightFinalizeBlocked = 'active-poster-error';
            return;
        }
        if (payload && (payload.posterState === 'decoded' || payload.posterState === 'gpu-warmed'))
            payload.posterState = 'presented';
        if (isMoreCard) {
            const moreCard = this.cards[index] ?? null;
            if (moreCard)
                this.bindProjectsBlackBoxText(index, moreCard.root, Math.max(1, revision), `${reason}:more-card-blackbox`);
            try {
                this.projectMediaSurfacePresenter.unregister(`${reason}:more-card-no-media`);
            }
            catch { }
            try {
                this.projectDockPresenter.unregister(`${reason}:more-card-no-project-dock`);
            }
            catch { }
            this.sectionRailLiveHierarchyCache.suspendProjectsAccessories(`${reason}:more-card-no-project-accessories`);
            void this.ensureProjectsMoreMenuLoaded(index, revision, reason);
        }
        else {
            this.hideProjectsMoreMenu(`${reason}:non-more-card`);
            const authoredCardRoot = this.sectionRailLiveHierarchyCache.getProjectsAuthoredCardRoot(index) ?? this.cards[index]?.root ?? null;
            const blackBoxReferencePromise = authoredCardRoot
                ? this.bindProjectsBlackBoxText(index, authoredCardRoot, Math.max(1, revision), `${reason}:settled-card-blackbox-independent`)
                : Promise.resolve(null);
            this.bindProjectsSpotlitMediaSurface(index, `${reason}:active-media-only`);
            void this.sectionRailLiveHierarchyCache.ensureProjectsAccessoryCompositionToIndexedCard(index, `${reason}:settled-active-accessory-composition`).then(async (mounted) => {
                if (!mounted || revision !== this.projectsSpotlightRevision || this.getActiveIndex() !== index)
                    return;
                if (!this.bindProjectsDockFolderPresenters(index, `${reason}:settled-active-accessory-composition-bound`))
                    return;
                const referenceWorldCapHeight = await blackBoxReferencePromise;
                if (!(referenceWorldCapHeight && referenceWorldCapHeight > 0)) {
                    this.object3d.userData.jamosXRProjectsFolderTextBindFailure = {
                        authority: 'PASS69.171-local-folder-text-failure-cannot-gate-accessories-or-blackbox',
                        index,
                        projectId: String(this.items[index]?.id ?? XR_INDEX_ATLAS.projects.entries[index]?.itemId ?? ''),
                        compositionRevision: Math.max(1, revision),
                        reason: 'blackbox-reference-unavailable-after-accessories-mounted',
                        dockAndFolderRemainMounted: true,
                    };
                    return;
                }
                if (revision !== this.projectsSpotlightRevision || this.getActiveIndex() !== index)
                    return;
                const currentBinding = this.sectionRailLiveHierarchyCache.getProjectsFolderDocCardBinding(index);
                if (!currentBinding)
                    return;
                this.bindProjectsFolderText(index, currentBinding, Math.max(1, revision), referenceWorldCapHeight);
            });
        }
        this.object3d.userData.jamosXRPass69130ProjectsSpotlightFinalized = {
            index,
            revision,
            posterState: payload?.posterState ?? null,
            moreCard: (normalizeRouteKey(this.activeRouteKey) === 'projects' && index === XR_PROJECTS_MORE_INDEX) || isProjectsMoreRouteItem(this.items[index]),
            reason,
            policy: 'event-woken-on-index-change-finalize-once-after-rail-settled',
        };
    }
    setProjectsMoreMenuInteractionRegistrationActive(active, reason = 'wrapper-interaction-gate') {
        const next = !!active;
        if (this.projectsMoreMenuInteractionRegistrationAllowed === next) {
            if (next)
                this.registerProjectsMoreMenuInteractionTargets(`${reason}:reassert`);
            return;
        }
        this.projectsMoreMenuInteractionRegistrationAllowed = next;
        if (next)
            this.registerProjectsMoreMenuInteractionTargets(`${reason}:enabled`);
        else
            this.unregisterProjectsMoreMenuInteractionTargets(`${reason}:disabled`);
    }
    unregisterProjectsMoreMenuInteractionTargets(reason) {
        const state = this.projectsMoreMenuState;
        for (const entry of state.hitObjects) {
            detachXRInteractionTarget(entry.hitProxy);
            entry.hitProxy.userData.jamosXRProjectsMoreMenuInteractionRegistered = false;
            entry.hitProxy.userData.jamosXRProjectsMoreMenuInteractionDormantReason = reason;
        }
        this.object3d.userData.jamosXRProjectsMoreMenuInteractionRegistry = {
            active: false,
            group: XR_PROJECTS_MORE_MENU_INTERACTION_GROUP,
            targetCount: 0,
            reason,
            policy: 'central-registry-icons-retired-before-more-card-or-route-can-own-the-ray',
        };
    }
    registerProjectsMoreMenuInteractionTargets(reason) {
        const state = this.projectsMoreMenuState;
        if (!this.projectsMoreMenuInteractionRegistrationAllowed
            || normalizeRouteKey(this.activeRouteKey) !== 'projects'
            || this.getActiveIndex() !== XR_PROJECTS_MORE_INDEX
            || state.activeCardIndex !== XR_PROJECTS_MORE_INDEX
            || state.loadState !== 'ready'
            || state.host?.visible !== true
            || state.root?.visible !== true
            || !this.isProjectsRailSettledForSpotlight(XR_PROJECTS_MORE_INDEX)) {
            this.unregisterProjectsMoreMenuInteractionTargets(`${reason}:not-current`);
            return;
        }
        const targetEntries = [];
        for (const entry of state.hitObjects) {
            const proxy = entry.hitProxy;
            proxy.visible = true;
            proxy.frustumCulled = false;
            proxy.layers.enable(XR_INTERACTION_LAYER);
            proxy.userData.jamosXRInputActive = true;
            proxy.userData.ignoreXRRaycast = false;
            proxy.userData.jamosXRProjectsMoreMenuInteractionRegistered = true;
            const target = {
                id: `xr-projects-more-menu:${entry.key}`,
                kind: 'xr-projects-more-menu-icon',
                object: proxy,
                root: entry.iconRoot,
                layer: XR_PROJECTS_MORE_MENU_INTERACTION_GROUP,
                priority: XR_PROJECTS_MORE_MENU_INTERACTION_PRIORITY,
                blocksRaycastBehind: true,
                acceptedModalities: ['controller', 'screen', 'unknown'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press', 'screen'],
                handRayProject: {
                    layer: 'more-menu-icon',
                    cardIndex: XR_PROJECTS_MORE_INDEX,
                    semanticId: entry.key,
                    isEnabled: () => normalizeRouteKey(this.activeRouteKey) === 'projects'
                        && this.getActiveIndex() === XR_PROJECTS_MORE_INDEX
                        && state.activeCardIndex === XR_PROJECTS_MORE_INDEX
                        && state.host?.visible === true
                        && state.root?.visible === true,
                },
                hoverVisual: { root: entry.iconRoot, profile: 'selection-icon', modeScope: 'immersive-card-rail' },
                hoverTarget: {
                    id: `xr-projects-more-menu:${entry.key}`,
                    type: 'submenu',
                    source: 'ImmersiveCardRailXR',
                    payload: { key: entry.key, label: entry.label, cardIndex: XR_PROJECTS_MORE_INDEX },
                },
                activate: (_context) => {
                    if (!this.deactivateProjectsMoreMenuForSelection(entry.key))
                        return;
                    this.opts.callbacks.onProjectsMoreMenuSelected?.({
                        key: entry.key,
                        label: entry.label,
                        cardIndex: XR_PROJECTS_MORE_INDEX,
                    });
                },
                onHoverChange: (hovered) => {
                    this.setProjectsMoreMenuHover(hovered ? entry.key : null, hovered ? XR_PROJECTS_MORE_INDEX : -1);
                },
                getRaycastObjects: () => (proxy.visible !== false
                    && proxy.userData.jamosXRInputActive !== false
                    && proxy.userData.ignoreXRRaycast !== true
                    ? [proxy]
                    : []),
                userData: {
                    groupId: XR_PROJECTS_MORE_MENU_INTERACTION_GROUP,
                    key: entry.key,
                    label: entry.label,
                    cardIndex: XR_PROJECTS_MORE_INDEX,
                    rayOwnership: 'icon-priority-over-more-card-occluder',
                },
            };
            targetEntries.push({ object: proxy, target });
        }
        const registered = replaceXRInteractionTargetGroup(XR_PROJECTS_MORE_MENU_INTERACTION_GROUP, targetEntries).length;
        this.object3d.userData.jamosXRProjectsMoreMenuInteractionRegistry = {
            active: registered === state.hitObjects.length && registered > 0,
            group: XR_PROJECTS_MORE_MENU_INTERACTION_GROUP,
            targetCount: registered,
            priority: XR_PROJECTS_MORE_MENU_INTERACTION_PRIORITY,
            cardIndex: XR_PROJECTS_MORE_INDEX,
            reason,
            policy: 'central-registry-icon-targets-win-over-card-plane-and-block-ray-through',
        };
        try {
            this.opts.requestFiniteFrameWork?.(`projects-more-menu-interaction-register:${reason}`);
        }
        catch { }
    }
    hideProjectsMoreMenu(reason) {
        this.unregisterProjectsMoreMenuInteractionTargets(reason);
        const state = this.projectsMoreMenuState;
        if (state.host) {
            state.host.visible = false;
            state.host.userData.jamosXRProjectsMoreMenuDormantReason = reason;
        }
        if (state.root) {
            state.root.visible = false;
            state.root.userData.jamosXRProjectsMoreMenuDormantReason = reason;
        }
        for (const hit of state.hitObjects) {
            hit.hitProxy.userData.jamosXRInputActive = false;
            hit.hitProxy.userData.ignoreXRRaycast = true;
            hit.iconRoot.scale.copy(hit.baseScale);
            hit.iconRoot.userData.jamosXRProjectsMoreMenuHovered = false;
        }
        state.activeCardIndex = null;
        state.attachedSpotlightRevision = null;
        state.hoveredKey = null;
    }
    ensureProjectsMoreMenuHost(cardIndex) {
        if (cardIndex !== XR_PROJECTS_MORE_INDEX)
            return null;
        const card = this.cards[cardIndex] ?? null;
        if (!card)
            return null;
        const state = this.projectsMoreMenuState;
        const host = state.host ?? new THREE.Group();
        if (!state.host) {
            host.name = 'XRProjectsMoreMenuHost';
            host.userData.jamosXRProjectsMoreMenuHostAuthority = 'PASS69.164-direct-more-card-composition-host';
            host.userData.jamosXRProjectsMoreMenuNotSpotlightPayloadOwned = true;
            host.userData.jamosXRSectionResourceBoundary = 'projects';
            state.host = host;
        }
        if (host.parent !== card.root) {
            host.parent?.remove(host);
            card.root.add(host);
        }
        host.position.copy(XR_PROJECTS_MORE_MENU_HOST_POSITION);
        host.quaternion.identity();
        host.scale.setScalar(XR_PROJECTS_MORE_MENU_HOST_SCALE);
        host.visible = true;
        host.userData.jamosXRProjectsMoreMenuCardIndex = cardIndex;
        host.userData.jamosXRProjectsMoreMenuCardRoot = card.root.name;
        return host;
    }
    createProjectsMoreMenuHitProxy(assetRoot, iconRoot, option) {
        assetRoot.updateMatrixWorld(true);
        iconRoot.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(iconRoot);
        if (bounds.isEmpty())
            throw new Error(`More-menu icon ${option.key} has empty authored bounds`);
        const centerWorld = bounds.getCenter(new THREE.Vector3());
        const center = assetRoot.worldToLocal(centerWorld.clone());
        const size = bounds.getSize(new THREE.Vector3());
        const proxySize = new THREE.Vector3(Math.max(0.08, size.x * XR_PROJECTS_MORE_MENU_HIT_EXPANSION_X), Math.max(0.08, size.y * XR_PROJECTS_MORE_MENU_HIT_EXPANSION_Y), Math.max(XR_PROJECTS_MORE_MENU_HIT_MIN_DEPTH, size.z * XR_PROJECTS_MORE_MENU_HIT_EXPANSION_Z));
        const material = this.trackMaterial(new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0.001,
            colorWrite: false,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
            side: THREE.DoubleSide,
        }));
        const proxy = new THREE.Mesh(this.trackGeometry(new THREE.BoxGeometry(proxySize.x, proxySize.y, proxySize.z)), material);
        proxy.name = `XRProjectsMoreMenuHitProxy_${option.key}`;
        proxy.position.copy(center);
        // Keep the exact icon target physically in front of the More-card body
        // occluder, so geometric occlusion blocks targets behind the card without
        // clipping the four intended subsection controls.
        proxy.position.z += 0.018;
        proxy.visible = true;
        proxy.frustumCulled = false;
        proxy.renderOrder = this.opts.renderOrderBase + 5000;
        proxy.userData.jamosXRProjectsMoreMenuKey = option.key;
        proxy.userData.jamosXRProjectsMoreMenuLabel = option.label;
        proxy.userData.jamosXRProjectsMoreMenuCardIndex = XR_PROJECTS_MORE_INDEX;
        proxy.userData.jamosXRProjectsMoreMenuHitProxy = true;
        proxy.userData.jamosXRProjectsMoreMenuPriority = 'higher-than-more-card-surface';
        proxy.userData.jamosXRProjectsMoreMenuAuthoredBounds = {
            size: size.toArray(),
            fittedProxySize: proxySize.toArray(),
            center: center.toArray(),
        };
        proxy.userData.jamosXRInputActive = false;
        proxy.userData.ignoreXRRaycast = true;
        assetRoot.add(proxy);
        return proxy;
    }
    attachProjectsMoreMenuIfCurrent(cardIndex, spotlightRevision, reason) {
        const state = this.projectsMoreMenuState;
        if (!state.root
            || state.loadState !== 'ready'
            || cardIndex !== XR_PROJECTS_MORE_INDEX
            || normalizeRouteKey(this.activeRouteKey) !== 'projects'
            || spotlightRevision !== this.projectsSpotlightRevision
            || this.getActiveIndex() !== XR_PROJECTS_MORE_INDEX
            || !this.isProjectsRailSettledForSpotlight(cardIndex))
            return false;
        const host = this.ensureProjectsMoreMenuHost(cardIndex);
        if (!host)
            return false;
        if (state.root.parent !== host) {
            state.root.parent?.remove(state.root);
            host.add(state.root);
        }
        state.root.position.set(0, 0, 0);
        state.root.quaternion.identity();
        state.root.scale.set(1, 1, 1);
        state.root.visible = true;
        host.visible = true;
        state.activeCardIndex = cardIndex;
        state.attachedSpotlightRevision = spotlightRevision;
        for (const hit of state.hitObjects) {
            hit.hitProxy.userData.jamosXRInputActive = true;
            hit.hitProxy.userData.ignoreXRRaycast = false;
            hit.iconRoot.userData.jamosXRInputActive = false;
            hit.iconRoot.userData.ignoreXRRaycast = true;
        }
        state.root.userData.jamosXRProjectsMoreMenuPolicy = 'icons-only-while-settled-more-card-no-subsection-assets-until-selection';
        state.root.userData.jamosXRProjectsMoreMenuAttachReason = reason;
        state.root.userData.jamosXRProjectsMoreMenuAttachedTo = host.name;
        state.root.userData.jamosXRProjectsMoreMenuAttachedSpotlightRevision = spotlightRevision;
        this.object3d.userData.jamosXRProjectsMoreMenuLastAttach = {
            cardIndex,
            spotlightRevision,
            host: host.name,
            root: state.root.name,
            hitProxyCount: state.hitObjects.length,
            reason,
            policy: 'direct-more-card-composition-host-not-promoted-spotlight-payload',
        };
        this.registerProjectsMoreMenuInteractionTargets(`${reason}:central-registry`);
        return true;
    }
    disposeUnacceptedProjectsMoreMenuRoot(root) {
        unregisterXRBakedUILuminanceRoot(root);
        const geometries = new Set();
        const materials = new Set();
        const textures = new Set();
        root.traverse((object) => {
            const mesh = object;
            if (mesh.geometry)
                geometries.add(mesh.geometry);
            const materialList = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
            for (const material of materialList) {
                materials.add(material);
                const record = material;
                for (const value of Object.values(record))
                    if (value instanceof THREE.Texture)
                        textures.add(value);
            }
        });
        for (const texture of textures) {
            try {
                texture.dispose();
            }
            catch { }
        }
        for (const material of materials) {
            try {
                material.dispose();
            }
            catch { }
        }
        for (const geometry of geometries) {
            try {
                geometry.dispose();
            }
            catch { }
        }
        root.parent?.remove(root);
    }
    async ensureProjectsMoreMenuLoaded(cardIndex, spotlightRevision, reason) {
        if (cardIndex !== XR_PROJECTS_MORE_INDEX
            || normalizeRouteKey(this.activeRouteKey) !== 'projects'
            || this.getActiveIndex() !== XR_PROJECTS_MORE_INDEX
            || !this.isProjectsRailSettledForSpotlight(cardIndex))
            return;
        const state = this.projectsMoreMenuState;
        if (state.loadState === 'ready' && state.root) {
            this.attachProjectsMoreMenuIfCurrent(cardIndex, spotlightRevision, `${reason}:cached-ready`);
            return;
        }
        if (state.loadPromise) {
            await state.loadPromise;
            this.attachProjectsMoreMenuIfCurrent(cardIndex, spotlightRevision, `${reason}:deduplicated-load-complete`);
            return;
        }
        state.loadState = 'loading';
        state.loadAttempts += 1;
        state.lastError = null;
        const loadRevision = ++state.revision;
        const loadPromise = new Promise((resolve) => {
            loadGLTFWithJamOSAssetFallback(this.projectsMoreMenuLoader, XR_PROJECTS_MORE_ICONS_URL, (gltf) => {
                const loadedRoot = (gltf.scene || new THREE.Group());
                if (state.revision !== loadRevision) {
                    this.disposeUnacceptedProjectsMoreMenuRoot(loadedRoot);
                    resolve();
                    return;
                }
                try {
                    loadedRoot.name = 'XRProjectsMoreSubsectionIcons_Authored';
                    loadedRoot.visible = false;
                    applyXRBakedUILuminanceToRoot(loadedRoot, createProjectsMoreMenuLuminanceEntry(), { recaptureSnapshot: true });
                    loadedRoot.userData.jamosXRProjectsMoreMenuAssetAuthority = 'PASS69.165-restored-authored-semantic-roots';
                    const nextHitObjects = [];
                    const resolvedRuntimeNames = {};
                    for (const option of XR_PROJECTS_MORE_MENU_OPTIONS) {
                        const iconRoot = resolveUniqueProjectsMoreRuntimeNode(loadedRoot, XR_PROJECTS_MORE_ICON_NODE_NAMES[option.key]);
                        iconRoot.userData.jamosXRProjectsMoreMenuKey = option.key;
                        iconRoot.userData.jamosXRProjectsMoreMenuLabel = option.label;
                        iconRoot.userData.jamosXRProjectsMoreMenuCardIndex = XR_PROJECTS_MORE_INDEX;
                        iconRoot.userData.jamosXRProjectsMoreMenuAuthoredVisual = true;
                        iconRoot.userData.jamosXRInputActive = false;
                        iconRoot.userData.ignoreXRRaycast = true;
                        layoutProjectsMoreAuthoredIconRoot(loadedRoot, iconRoot, option.key);
                        const hitProxy = this.createProjectsMoreMenuHitProxy(loadedRoot, iconRoot, option);
                        resolvedRuntimeNames[option.key] = iconRoot.name;
                        nextHitObjects.push({
                            key: option.key,
                            label: option.label,
                            iconRoot,
                            hitProxy,
                            baseScale: iconRoot.scale.clone(),
                        });
                    }
                    if (nextHitObjects.length !== XR_PROJECTS_MORE_MENU_OPTIONS.length) {
                        throw new Error(`More-menu icon contract resolved ${nextHitObjects.length} of ${XR_PROJECTS_MORE_MENU_OPTIONS.length} roots`);
                    }
                    if (state.root && state.root !== loadedRoot)
                        this.disposeUnacceptedProjectsMoreMenuRoot(state.root);
                    state.root = loadedRoot;
                    state.hitObjects = nextHitObjects;
                    state.resolvedRuntimeNames = resolvedRuntimeNames;
                    state.loadState = 'ready';
                    state.lastError = null;
                    loadedRoot.userData.jamosXRProjectsMoreMenuResolvedRuntimeNames = { ...resolvedRuntimeNames };
                    loadedRoot.userData.jamosXRProjectsMoreMenuSingleton = true;
                    loadedRoot.userData.jamosXRProjectsMoreMenuLoadAttempts = state.loadAttempts;
                    this.object3d.userData.jamosXRProjectsMoreMenuPreparation = {
                        state: 'ready',
                        url: XR_PROJECTS_MORE_ICONS_URL,
                        loadAttempts: state.loadAttempts,
                        resolvedRuntimeNames,
                        hitProxyCount: nextHitObjects.length,
                        policy: 'deferred-until-more-settled-cache-dormant-if-owner-changes',
                    };
                    this.attachProjectsMoreMenuIfCurrent(cardIndex, spotlightRevision, `${reason}:fresh-load`);
                }
                catch (error) {
                    this.disposeUnacceptedProjectsMoreMenuRoot(loadedRoot);
                    state.root = null;
                    state.hitObjects = [];
                    state.resolvedRuntimeNames = {};
                    state.loadState = 'unloaded';
                    state.lastError = error instanceof Error ? error.message : String(error);
                    this.object3d.userData.jamosXRProjectsMoreMenuPreparation = {
                        state: 'retryable-error',
                        url: XR_PROJECTS_MORE_ICONS_URL,
                        loadAttempts: state.loadAttempts,
                        error: state.lastError,
                        policy: 'retry-on-next-valid-more-settlement-no-generated-fallback',
                    };
                }
                resolve();
            }, undefined, (error) => {
                if (state.revision === loadRevision) {
                    state.loadState = 'unloaded';
                    state.lastError = error instanceof Error ? error.message : String(error || 'unknown-more-menu-load-error');
                    this.object3d.userData.jamosXRProjectsMoreMenuPreparation = {
                        state: 'retryable-error',
                        url: XR_PROJECTS_MORE_ICONS_URL,
                        loadAttempts: state.loadAttempts,
                        error: state.lastError,
                        policy: 'retry-on-next-valid-more-settlement-no-generated-fallback',
                    };
                }
                resolve();
            });
        });
        state.loadPromise = loadPromise;
        await loadPromise;
        if (state.loadPromise === loadPromise)
            state.loadPromise = null;
    }
    pickProjectsMoreMenu(raycaster) {
        const state = this.projectsMoreMenuState;
        if (normalizeRouteKey(this.activeRouteKey) !== 'projects'
            || this.getActiveIndex() !== XR_PROJECTS_MORE_INDEX
            || state.activeCardIndex !== XR_PROJECTS_MORE_INDEX
            || state.loadState !== 'ready'
            || !this.isProjectsRailSettledForSpotlight(XR_PROJECTS_MORE_INDEX))
            return null;
        if (state.host?.visible !== true || state.root?.visible !== true)
            return null;
        const active = state.hitObjects
            .filter((entry) => entry.hitProxy.visible !== false && entry.hitProxy.userData.jamosXRInputActive !== false)
            .map((entry) => entry.hitProxy);
        if (!active.length)
            return null;
        const hits = raycaster.intersectObjects(active, false);
        for (const intersection of hits) {
            const key = intersection.object.userData.jamosXRProjectsMoreMenuKey;
            if (!key)
                continue;
            const option = state.hitObjects.find((entry) => entry.key === key);
            if (option)
                return { key, label: option.label, cardIndex: XR_PROJECTS_MORE_INDEX };
        }
        return null;
    }
    deactivateProjectsMoreMenuForSelection(key) {
        const normalizedKey = String(key || '').trim();
        const accepted = normalizeRouteKey(this.activeRouteKey) === 'projects'
            && this.getActiveIndex() === XR_PROJECTS_MORE_INDEX
            && this.projectsMoreMenuState.activeCardIndex === XR_PROJECTS_MORE_INDEX
            && XR_PROJECTS_MORE_MENU_OPTIONS.some((option) => option.key === normalizedKey);
        if (!accepted)
            return false;
        this.hideProjectsMoreMenu(`subsection-selected:${normalizedKey}`);
        this.object3d.userData.jamosXRProjectsMoreMenuLastSelection = {
            key: normalizedKey,
            accepted: true,
            cardIndex: XR_PROJECTS_MORE_INDEX,
            policy: 'deactivate-chooser-before-router-loads-selected-subsection-only',
        };
        return true;
    }
    setProjectsMoreMenuHover(key, cardIndex) {
        const state = this.projectsMoreMenuState;
        const next = cardIndex === XR_PROJECTS_MORE_INDEX && XR_PROJECTS_MORE_MENU_OPTIONS.some((option) => option.key === key)
            ? key
            : null;
        if (state.hoveredKey === next)
            return;
        state.hoveredKey = next;
        for (const entry of state.hitObjects) {
            entry.iconRoot.scale.copy(entry.baseScale);
            if (entry.key === next && state.activeCardIndex === XR_PROJECTS_MORE_INDEX)
                entry.iconRoot.scale.multiplyScalar(1.12);
            entry.iconRoot.userData.jamosXRProjectsMoreMenuHovered = entry.key === next;
            entry.hitProxy.userData.jamosXRProjectsMoreMenuHovered = entry.key === next;
        }
    }
    getProjectsMoreMenuHoverVisualRoot(key, cardIndex) {
        if (cardIndex !== XR_PROJECTS_MORE_INDEX || this.projectsMoreMenuState.activeCardIndex !== XR_PROJECTS_MORE_INDEX)
            return null;
        const normalized = String(key || '').trim();
        return this.projectsMoreMenuState.hitObjects.find((entry) => entry.key === normalized)?.iconRoot ?? null;
    }
    getProjectsDockHoverVisualRoot(cardIndex) {
        return this.projectDockPresenter.getHoverVisualRoot(cardIndex);
    }
    getProjectsMoreMenuOptions(cardIndex) {
        const state = this.projectsMoreMenuState;
        if (cardIndex !== XR_PROJECTS_MORE_INDEX
            || normalizeRouteKey(this.activeRouteKey) !== 'projects'
            || this.getActiveIndex() !== XR_PROJECTS_MORE_INDEX
            || state.activeCardIndex !== XR_PROJECTS_MORE_INDEX
            || state.loadState !== 'ready'
            || state.host?.visible !== true
            || state.root?.visible !== true
            || !this.isProjectsRailSettledForSpotlight(XR_PROJECTS_MORE_INDEX))
            return [];
        return XR_PROJECTS_MORE_MENU_OPTIONS.map((option) => ({ ...option, cardIndex: XR_PROJECTS_MORE_INDEX }));
    }
    isProjectsSpotlightInteractionReady(index) {
        if (!isActiveProjectsRouteKey(this.activeRouteKey))
            return true;
        const validated = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        if (typeof validated !== 'number')
            return false;
        const safeIndex = validated;
        const payload = this.projectsSpotlightPayload;
        if (!payload || payload.activeIndex !== safeIndex || this.getActiveIndex() !== safeIndex || !this.isProjectsRailSettledForSpotlight(safeIndex))
            return false;
        if (normalizeRouteKey(this.activeRouteKey) === 'projects' && safeIndex === XR_PROJECTS_MORE_INDEX) {
            return this.projectsMoreMenuState.loadState === 'ready'
                && this.projectsMoreMenuState.activeCardIndex === XR_PROJECTS_MORE_INDEX
                && this.projectsMoreMenuState.host?.visible === true
                && this.projectsMoreMenuState.root?.visible === true;
        }
        return payload.posterState === 'presented' && payload.media.visible;
    }
    clearProjectsSpotlightTransientHover(reason = 'clear-projects-transient-hover') {
        try {
            this.projectMediaSurfacePresenter.setExternalHover(false, `${reason}:media`);
        }
        catch { }
        try {
            this.projectDockPresenter.setExternalDockHover(false, `${reason}:dock`);
        }
        catch { }
        try {
            this.setProjectsMoreMenuHover(null, -1);
        }
        catch { }
    }
    pickProjectsDock(raycaster) {
        if (!isActiveProjectsRouteKey(this.activeRouteKey))
            return null;
        return this.projectDockPresenter.pick(raycaster);
    }
    pickProjectsMediaSurface(raycaster) {
        if (!isActiveProjectsRouteKey(this.activeRouteKey))
            return null;
        return this.projectMediaSurfacePresenter.pick(raycaster);
    }
    /**
     * Pass 57 — set the index of the project card that owns the OPEN folder
     * state, or null to indicate no card is in the open-folder state.
     *
     * Only the card at this index renders the elevator pose (video shrunk
     * vertically, dock raised, description text suppressed). Side cards
     * remain in the closed pose. The transition is damped in update() so
     * opening / closing the folder is a smooth elevator motion. Setting a
     * different index transfers ownership of the open-folder state without
     * leaving an orphan elevator pose on the previous card.
     */
    beginProjectsTextSession(reason) {
        if (this.projectsTextSessionActive)
            return;
        this.projectsTextSessionActive = true;
        const revision = ++this.projectsTextSessionRevision;
        this.blackBoxProjects3DTextSystem.beginSession(revision);
        this.folderProjects3DTextSystem.beginSession(revision);
        this.object3d.userData.jamosXRProjectsTextSession = { active: true, revision, reason };
    }
    endProjectsTextSession(reason) {
        if (!this.projectsTextSessionActive)
            return;
        this.projectsTextSessionActive = false;
        this.blackBoxProjects3DTextSystem.endSession(reason);
        this.folderProjects3DTextSystem.endSession(reason);
        this.object3d.userData.jamosXRProjectsTextSession = { active: false, revision: this.projectsTextSessionRevision, reason };
    }
    resolveProjectsBlackBoxSurface(root) {
        if (this.projectsBlackBoxSurfaceByCardRoot.has(root))
            return this.projectsBlackBoxSurfaceByCardRoot.get(root) ?? null;
        let found = null;
        root.traverse((object) => {
            if (found)
                return;
            const normalized = String(object.name || '').toLowerCase().replace(/_/g, ' ');
            if (normalized.startsWith('black text box'))
                found = object;
        });
        this.projectsBlackBoxSurfaceByCardRoot.set(root, found);
        return found;
    }
    bindProjectsBlackBoxText(index, cardRoot, compositionRevision, reason) {
        const blackBoxSurface = this.resolveProjectsBlackBoxSurface(cardRoot);
        if (!blackBoxSurface) {
            this.object3d.userData.jamosXRProjectsBlackBoxTextBindFailure = { index, reason, cardRoot: cardRoot.name };
            return Promise.resolve(null);
        }
        const item = this.items[index] ?? null;
        const originalItem = (item?.userData?.originalItem ?? {});
        const payload = (item?.userData?.payload ?? originalItem?.payload ?? {});
        const projectId = String(item?.id ?? XR_INDEX_ATLAS.projects.entries[index]?.itemId ?? '');
        const text = String(payload?.blackBoxText ?? item?.desc ?? originalItem?.desc ?? originalItem?.description ?? '').trim() || undefined;
        this.beginProjectsTextSession(`${reason}:begin`);
        return this.blackBoxProjects3DTextSystem.bindSettledProject({
            projectId, cardIndex: index, spotlightRevision: this.projectsSpotlightRevision, compositionRevision, text,
            surfaceBinding: { projectId, cardIndex: index, cardRoot, blackBoxSurface, compositionRevision },
        });
    }
    bindProjectsFolderText(index, binding, compositionRevision, referenceWorldCapHeight) {
        const item = this.items[index] ?? null;
        const originalItem = (item?.userData?.originalItem ?? {});
        const payload = (item?.userData?.payload ?? originalItem?.payload ?? {});
        const projectId = String(item?.id ?? XR_INDEX_ATLAS.projects.entries[index]?.itemId ?? '');
        const folderCopy = payload?.folderCopy && Array.isArray(payload.folderCopy.header) && Array.isArray(payload.folderCopy.body)
            ? payload.folderCopy
            : undefined;
        const canonicalPose = this.projectFolderPresenter.getTextPreparationPose();
        if (!canonicalPose) {
            this.object3d.userData.jamosXRProjectsFolderTextBindFailure = {
                authority: 'PASS69.172-local-folder-text-canonical-pose-only',
                index,
                projectId,
                compositionRevision,
                reason: 'canonical-folder-pose-unavailable',
                dockAndFolderRemainMounted: true,
            };
            return;
        }
        this.beginProjectsTextSession('folder-text-bind');
        this.folderProjects3DTextSystem.bindSettledProject({
            projectId, cardIndex: index, compositionRevision, referenceWorldCapHeight, copy: folderCopy,
            surfaceBinding: {
                projectId,
                cardIndex: index,
                folderRoot: binding.folderRoot,
                masterHingeRoot: binding.masterHinge,
                staticBackRoot: binding.staticBackRoot,
                movingAssemblyRoot: binding.movingAssembly,
                canonicalPose,
                bindingRevision: compositionRevision,
            },
        });
    }
    bindProjectsDockFolderPresenters(index, reason = 'projects-dock-folder-presenter-bind') {
        const binding = this.sectionRailLiveHierarchyCache.getProjectsFolderDocCardBinding(index);
        if (!binding) {
            this.object3d.userData.jamosXRProjectsDockFolderPresenterBind = { authority: 'PASS69.143-XRProjectsAccessoryCompositionPresenters', success: false, index, reason };
            return false;
        }
        const projectId = String(this.items[index]?.id ?? this.items[index]?.userData?.projectId ?? index);
        const item = this.items[index] ?? null;
        const itemUserData = (item?.userData ?? {});
        const originalItem = (itemUserData?.originalItem ?? {});
        const payload = (itemUserData?.payload ?? originalItem?.payload ?? item?.payload ?? {});
        const sourceProjectItem = (payload?.item ?? originalItem ?? item ?? {});
        const hasSkillsMetadata = Object.prototype.hasOwnProperty.call(sourceProjectItem, 'leftIcons');
        const hasAffiliationsMetadata = Object.prototype.hasOwnProperty.call(sourceProjectItem, 'rightIcons');
        const iconPolicy = hasSkillsMetadata || hasAffiliationsMetadata ? 'project-filtered' : 'all-authored';
        const requestedSkills = hasSkillsMetadata && Array.isArray(sourceProjectItem.leftIcons) ? sourceProjectItem.leftIcons : undefined;
        const requestedAffiliations = hasAffiliationsMetadata && Array.isArray(sourceProjectItem.rightIcons) ? sourceProjectItem.rightIcons : undefined;
        const dockStaticHeaderClearance = applyProjectsDockStaticHeaderDepthClearance(binding.dockRoot, binding.staticBackGlassHeaderRest, binding.cardLocalRoot, `${reason}:exact-static-back-header-depth-clearance`);
        const dockBound = this.projectDockPresenter.bindToSpotlitCard({
            folderDocRoot: binding.folderDocRoot, dockRoot: binding.dockRoot, folderRoot: binding.folderRoot,
            folderIconRoot: binding.folderIconRoot, folderIconTrigger: binding.folderIconTrigger,
            cardRoot: binding.card.runtimeRoot?.parent ?? binding.card.runtimeRoot ?? binding.card.authoredRoot,
            mediaSurface: this.cards[index]?.media ?? null,
            cardIndex: index, projectId, iconPolicy, requestedSkills, requestedAffiliations, reason,
        });
        const folderBound = this.projectFolderPresenter.bindToSpotlitCard({
            folderRoot: binding.folderRoot, masterHinge: binding.masterHinge,
            folderIconTrigger: binding.folderIconTrigger, cardLocalRoot: binding.cardLocalRoot,
        });
        this.projectDockPresenter.syncFolderHandBlocker(`${reason}:folder-presenter-bound`);
        const mediaLayout = binding.dockRoot ? this.projectMediaSurfacePresenter.configureAuthoredLayout({ authoredCardRoot: binding.card.authoredRoot, dockRoot: binding.dockRoot, reason: `${reason}:authored-glass-dock-layout` }) : null;
        if (mediaLayout)
            this.projectDockPresenter.setElevatedYOffset(mediaLayout.dockElevatedYOffset, `${reason}:match-collapsed-media-bottom`);
        this.projectElevatorAuthority.setTargets({ dockPresenter: this.projectDockPresenter, mediaPresenter: this.projectMediaSurfacePresenter });
        this.object3d.userData.jamosXRProjectsDockFolderPresenterBind = {
            authority: 'PASS69.143-direct-dock-folder-elevator-ownership', success: dockBound && folderBound,
            dockBound, folderBound, index, projectId,
            folderDocRoot: binding.folderDocRoot.name || null, dockRoot: binding.dockRoot?.name ?? null,
            exactFolderIconRoot: binding.folderIconRoot.name, exactFolderIconTrigger: binding.folderIconTrigger.name,
            folderRoot: binding.folderRoot?.name ?? null, masterHinge: binding.masterHinge?.name ?? null,
            movingAssembly: binding.movingAssembly?.name ?? null,
            exactStaticBackGlassHeaderRest: binding.staticBackGlassHeaderRest.name,
            dockStaticHeaderClearance,
            iconPolicy,
            requestedSkills: requestedSkills ?? null,
            requestedAffiliations: requestedAffiliations ?? null,
            mediaLayout, reason,
        };
        return dockBound && folderBound;
    }
    bindProjectsSpotlitMediaSurface(index, reason = 'projects-media-surface-presenter-bind') {
        if (this.currentSectionId !== 'projects') {
            this.projectMediaSurfacePresenter.unregister(`${reason}:non-projects-section`);
            return;
        }
        const activeIndex = this.getSectionIndex('projects');
        const validated = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        if (typeof validated !== 'number' || validated !== activeIndex) {
            this.projectMediaSurfacePresenter.unregister(`${reason}:not-spotlit`);
            return;
        }
        const card = this.cards[activeIndex] ?? null;
        if (!card?.media) {
            this.projectMediaSurfacePresenter.unregister(`${reason}:missing-media-surface`);
            this.object3d.userData.jamosXRProjectsMediaSurfacePresenterBind = { authority: 'PASS69.143-XRProjectMediaSurfacePresenter', success: false, index: activeIndex, reason, blocked: 'missing-card-media' };
            return;
        }
        const projectId = String(card.item?.id ?? card.item?.userData?.projectId ?? activeIndex);
        const originalItem = card.item?.userData?.originalItem;
        const authoredVideoUrl = card.item?.video?.src
            ?? originalItem?.video?.src
            ?? originalItem?.payload?.videoSrc
            ?? null;
        const posterUrl = card.item?.video?.posterUrl
            ?? originalItem?.video?.posterUrl
            ?? originalItem?.video?.poster
            ?? originalItem?.payload?.posterSrc
            ?? card.item?.mediaUrl
            ?? null;
        const material = card.media.material;
        const posterTexture = card.item?.video?.posterTexture
            ?? card.item?.mediaTexture
            ?? material?.uniforms?.map?.value
            ?? null;
        const videoAsset = resolveXRProjectVideoAsset({
            cardIndex: activeIndex,
            projectId,
            projectLabel: card.item?.label ?? projectId,
            authoredVideoUrl,
            posterUrl,
            isMoreCard: originalItem?.payload?.isMore === true || /more/i.test(projectId) || (normalizeRouteKey(this.activeRouteKey) === 'projects' && activeIndex === XR_PROJECTS_MORE_INDEX),
        });
        const success = this.projectMediaSurfacePresenter.bindToSpotlitCard({
            mediaSurface: card.media,
            cardRoot: card.root,
            cardIndex: activeIndex,
            projectId,
            projectLabel: card.item?.label ?? null,
            videoAsset,
            posterTexture,
            posterAspect: Math.max(0.1, finite(card.item?.mediaAspect ?? card.item?.video?.aspect, 16 / 9)),
            bindingRevision: this.projectsSpotlightRevision,
            reason,
        });
        if (success) {
            const accessoryBinding = this.sectionRailLiveHierarchyCache.getProjectsFolderDocCardBinding(activeIndex);
            if (accessoryBinding?.dockRoot) {
                const mediaLayout = this.projectMediaSurfacePresenter.configureAuthoredLayout({ authoredCardRoot: accessoryBinding.card.authoredRoot, dockRoot: accessoryBinding.dockRoot, reason: `${reason}:dock-already-ready` });
                if (mediaLayout)
                    this.projectDockPresenter.setElevatedYOffset(mediaLayout.dockElevatedYOffset, `${reason}:dock-already-ready`);
            }
            this.projectElevatorAuthority.setTargets({ mediaPresenter: this.projectMediaSurfacePresenter });
            this.projectMediaSurfacePresenter.presentElevatorProgress(this.projectElevatorAuthority.getProgress());
        }
        this.object3d.userData.jamosXRProjectsMediaSurfacePresenterBind = { authority: 'PASS69.150-XRProjectMediaSurfacePresenter', success, index: activeIndex, projectId, mediaSurface: card.media.name, reason, priority: 82, exactSurfaceOnly: true, videoAsset };
    }
    /**
     * PASS69.321 — folder/elevator and maximized video are mutually exclusive.
     * The dock publishes folder intent here; no interaction code writes media
     * transforms. A maximized or transitioning video first returns to the exact
     * default spotlight overlay pose. The folder opens only after that endpoint
     * is committed by XRProjectMediaSurfacePresenter.
     */
    requestProjectsFolderOpenWithVideoArbitration(reason = 'projects-folder-open-requested') {
        const snapshot = this.projectVideoMorphScaleController.getSnapshot();
        if (snapshot.bound && snapshot.phase !== 'default') {
            this.pendingProjectFolderOpenAfterVideoDefault = true;
            const accepted = this.projectVideoMorphScaleController.requestDefault(`${reason}:restore-video-default-first`);
            this.object3d?.userData && (this.object3d.userData.jamosXRProjectsFolderVideoPresentationArbitration = {
                action: 'restore-default-before-folder-open',
                accepted,
                phase: snapshot.phase,
                bindingRevision: snapshot.spotlightBindingRevision,
                reason,
            });
            if (accepted)
                this.opts.requestFiniteFrameWork(`${reason}:video-default-before-folder-open`);
            return accepted;
        }
        this.pendingProjectFolderOpenAfterVideoDefault = false;
        const opened = this.projectFolderPresenter.open();
        this.object3d?.userData && (this.object3d.userData.jamosXRProjectsFolderVideoPresentationArbitration = {
            action: 'folder-open-direct-from-default-video-pose',
            opened,
            phase: snapshot.phase,
            bindingRevision: snapshot.spotlightBindingRevision,
            reason,
        });
        if (opened)
            this.opts.requestFiniteFrameWork(`${reason}:folder-opened`);
        return opened;
    }
    consumeProjectVideoMorphScaleSnapshot(snapshot) {
        if (this.object3d) {
            this.object3d.userData.jamosXRProjectVideoMorphScale = {
                ...snapshot,
                authority: 'PASS69.321-XRProjectVideoMorphScaleController',
            };
        }
        if (snapshot.phase === 'unbound' || snapshot.phase === 'disposed' || snapshot.stage === 'binding-released') {
            this.pendingProjectFolderOpenAfterVideoDefault = false;
            return;
        }
        if (!this.pendingProjectFolderOpenAfterVideoDefault || snapshot.phase !== 'default')
            return;
        if (this.currentSectionId !== 'projects') {
            this.pendingProjectFolderOpenAfterVideoDefault = false;
            return;
        }
        this.pendingProjectFolderOpenAfterVideoDefault = false;
        const opened = this.projectFolderPresenter.open();
        if (this.object3d) {
            this.object3d.userData.jamosXRProjectsFolderVideoPresentationArbitration = {
                action: 'folder-open-after-default-commit',
                opened,
                controllerRevision: snapshot.revision,
                bindingRevision: snapshot.spotlightBindingRevision,
                reason: snapshot.reason,
            };
        }
        if (opened)
            this.opts.requestFiniteFrameWork('projects-folder-open-after-video-default-commit');
    }
    releaseProjectVideoPlayback(reason = 'release-project-video-playback') {
        const outcome = this.projectVideoPlaybackAuthority.dispatch({ type: 'unbind', reason });
        this.object3d.userData.jamosXRProjectsVideoRelease = {
            ...outcome,
            reason,
            authority: 'PASS69.154-direct-XRProjectVideoPlaybackAuthority-release',
        };
    }
    getProjectVideoPlaybackReport() {
        return {
            playback: this.projectVideoPlaybackAuthority.getDiagnostics(),
            presenter: this.projectMediaSurfacePresenter.getReport(),
            theaterModeAtmosphere: this.projectTheaterModeAtmosphere.getReport(),
            assetPolicy: 'ordered-authored-get-decode-first-single-entry-proxy-fallback-on-confirmed-pre-first-frame-failure',
            htmlVideoElementInProjectsPlayback: false,
            windowMediaCommandTransport: false,
        };
    }
    setProjectCardMediaTexture(index, texture, state = 'poster', reason = 'set-project-card-media-texture') {
        const validated = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        if (typeof validated !== 'number')
            return false;
        const safeIndex = validated;
        const card = this.cards[safeIndex] ?? null;
        if (!card?.media)
            return false;
        const material = card.media.material;
        if (!material?.uniforms?.map)
            return false;
        // Persistent map uniform: no material.needsUpdate/program invalidation.
        material.uniforms.map.value = texture;
        card.media.userData.jamosXRProjectsMediaTextureState = state;
        card.media.userData.jamosXRProjectsMediaTextureReason = reason;
        card.media.userData.jamosXRProjectsMediaTextureUpdatedAt = (() => { try {
            return performance.now();
        }
        catch {
            return Date.now();
        } })();
        card.root.userData.jamosXRProjectsMediaTextureState = state;
        card.root.userData.jamosXRProjectsMediaTextureReason = reason;
        this.object3d.userData.jamosXRProjectsLastMediaTextureBind = {
            authority: 'PASS69.119-section-card-media-direct-swap-no-inactive-window-presenter-required',
            index: safeIndex,
            state,
            textureBound: !!texture,
            reason,
        };
        return true;
    }
    setProjectCardMediaHoverState(index, hovered, reason = 'project-card-media-hover') {
        const validated = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        if (typeof validated !== 'number')
            return;
        const safeIndex = validated;
        const card = this.cards[safeIndex] ?? null;
        if (!card?.media)
            return;
        card.media.userData.jamosXRProjectsMediaSurfaceHovered = !!hovered;
        card.media.userData.jamosXRProjectsMediaSurfaceHoverReason = reason;
        card.root.userData.jamosXRProjectsMediaSurfaceHovered = !!hovered;
    }
    setAquaGlassPresentationState(state, reason = 'immersive-rail-presentation') {
        return this.aquaGlassAuthority?.setPresentationState?.(state, reason) ?? 'dormant';
    }
    getAquaGlassDiagnostics() {
        return this.aquaGlassAuthority?.getDiagnostics?.() ?? null;
    }
    getAccessibilityAccentDiagnostics() {
        return this.accessibilityAccentAuthority?.getDiagnostics?.() ?? null;
    }
    /**
     * Projects elevator sink. XRProjectMediaSurfacePresenter owns the complete
     * centered expanded/collapsed screen pose. This rail-level sink now owns only
     * the generated description-opacity response for the active card.
     */
    dispose() {
        this.homeGraphicSlots.forEach(slot => slot.dispose());
        this.homeGraphicSlots.clear();
        const activeWarmupBatchId = this.pendingRouteExclusiveTransition?.warmupAdmissionBatchId ?? null;
        if (activeWarmupBatchId)
            this.resourceAdmissionAuthority?.cancelBatch?.(activeWarmupBatchId, 'immersive-card-rail-dispose');
        try { this.aquaGlassAuthority?.dispose?.(); } catch { }
        this.aquaGlassAuthority = null;
        try { this.accessibilityAccentAuthority?.dispose?.(); } catch { }
        this.accessibilityAccentAuthority = null;
        this.unsubscribeSpotlightScaleRailGap();
        this.unsubscribeSpotlightScaleRailGap = () => undefined;
        try {
            this.unsubscribeProjectVideoMorphScale();
        }
        catch { }
        this.unsubscribeProjectVideoMorphScale = () => undefined;
        this.pendingProjectFolderOpenAfterVideoDefault = false;
        this.setProjectsMoreMenuInteractionRegistrationActive(false, 'dispose');
        this.pendingLayoutRequest = null;
        this.pendingProjectsLayoutClose = null;
        this.layoutPresentationListeners.clear();
        this.layoutPhase = { kind: 'settled', layout: this.requestedLayout, revision: ++this.layoutRevision };
        this.setGridScalePresentation(this.requestedLayout === 'grid' ? GRID_SCALE_PRESENTATION.SETTLED : GRID_SCALE_PRESENTATION.RAIL, 'dispose');
        this.gridViewport.phase = 'settled';
        this.gridViewport.currentOffsetY = this.gridViewport.targetOffsetY;
        this.projectsMoreMenuState.revision += 1;
        this.projectsMoreMenuState.loadPromise = null;
        try {
            this.projectsMoreMenuState.host?.parent?.remove(this.projectsMoreMenuState.host);
        }
        catch { }
        try {
            if (this.projectsMoreMenuState.root)
                this.disposeUnacceptedProjectsMoreMenuRoot(this.projectsMoreMenuState.root);
        }
        catch { }
        this.projectsMoreMenuState.host = null;
        this.projectsMoreMenuState.root = null;
        this.projectsMoreMenuState.hitObjects = [];
        this.projectsMoreMenuState.loadState = 'unloaded';
        try {
            this.unsubscribeProjectsFolderTextLifecycle?.();
        }
        catch { }
        this.unsubscribeProjectsFolderTextLifecycle = null;
        try {
            this.blackBoxProjects3DTextSystem.dispose();
        }
        catch { }
        try {
            this.folderProjects3DTextSystem.dispose();
        }
        catch { }
        try {
            this.cardSpotlightTextExtrusionPresenter.dispose();
        }
        catch { }
        try {
            this.projectsTextGlyphCache.dispose();
        }
        catch { }
        try {
            this.projectDockPresenter.dispose();
        }
        catch { }
        try {
            this.projectFolderPresenter.dispose();
        }
        catch { }
        try {
            this.projectMediaSurfacePresenter.dispose();
        }
        catch { }
        try {
            this.projectTheaterModeAtmosphere.dispose('immersive-card-rail-dispose');
        }
        catch { }
        try {
            this.projectVideoMorphScaleController.dispose('immersive-card-rail-dispose');
        }
        catch { }
        try {
            this.projectVideoPlaybackAuthority.dispose();
        }
        catch { }
        // Pass 52 runtime: also dispose any in-flight section-exit cards.
        for (const e of this.exitingCards) {
            try {
                this.disposeCard(e.card);
            }
            catch { }
        }
        this.exitingCards.length = 0;
        this.clearCards();
        try {
            sharedXRSectionSpotlightStateAuthority.clear('immersive-card-rail-dispose');
        }
        catch { }
        for (const tex of this.runtimeTextures)
            tex.dispose();
        this.runtimeTextures.clear();
        for (const geo of this.runtimeGeometries)
            geo.dispose();
        this.runtimeGeometries.clear();
        for (const mat of this.runtimeMaterials)
            mat.dispose();
        this.runtimeMaterials.clear();
        this.object3d.clear();
    }
    makeItemsSignature(items, layout) {
        return `${layout}|${items.map((item, index) => [
            item.id ?? `idx-${index}`,
            item.label ?? "",
            item.sub ?? "",
            item.desc ?? "",
            item.mediaUrl ?? "",
            item.video?.posterUrl ?? "",
        ].join("~")).join("|")}`;
    }
    beginLayoutTransition(reason) {
        this.motionPresenterActive = true;
        const center = this.getActiveIndex();
        for (let i = 0; i < this.cards.length; i++) {
            const target = this.resolveTargetPose(i, center, this.tmpPose);
            const card = this.cards[i];
            card.target.x = target.x;
            card.target.y = target.y;
            card.target.z = target.z;
            card.target.ry = target.ry;
            card.target.scale = target.scale;
            card.target.opacity = target.opacity;
        }
        this.detectDuplicateCardTargets(reason);
    }
    /**
     * Pass 52 runtime completion: detach current cards into the exiting list
     * so they fade out instead of snapping. Their hit targets are removed
     * immediately so input cannot land on cards that are visibly leaving;
     * their visuals tick in update() until the tween completes, then they
     * are disposed.
     */
    beginExitAnimation(reason) {
        this.motionPresenterActive = true;
        const exitDur = 0.42; // seconds — matches the CardRail-like collapse
        for (const card of this.cards) {
            // Disable input on exiting cards (Pass 52 acceptance: "input
            // disabled before visual fade").
            try {
                card.hitPlane.visible = false;
            }
            catch { }
            this.exitingCards.push({ card, t: 0, dur: exitDur });
        }
        this.cards.length = 0;
        this.hitObjects.length = 0;
        // The exiting cards remain attached to cardsRoot until they finish.
        try {
            console.info('[Pass52][ExitAnim]', { reason, count: this.exitingCards.length });
        }
        catch { }
    }
    /** Pass 52 runtime: tick + dispose exiting cards. Call from update(). */
    tickExitingCards(safeDt) {
        if (this.exitingCards.length === 0)
            return;
        const remaining = [];
        for (const e of this.exitingCards) {
            e.card.homeVisual?.update(safeDt, 1, "visible");
            e.t += safeDt;
            const p = Math.min(1, e.t / e.dur);
            const ease = 1 - Math.pow(1 - p, 3); // cubic-out
            const opacity = 1 - ease;
            e.card.homeVisual?.setOpacity(opacity);
            const scale = 1 - ease * 0.18;
            const dropY = -ease * 0.06;
            // Apply
            try {
                e.card.root.scale.setScalar(Math.max(0.001, scale));
                e.card.root.position.y += dropY * safeDt * 4; // additive nudge
                for (const m of e.card.opacityMaterials) {
                    m.opacity = opacity;
                    m.transparent = true;
                }
            }
            catch { }
            if (p < 1)
                remaining.push(e);
            else {
                try {
                    this.disposeCard(e.card);
                }
                catch { }
            }
        }
        this.exitingCards = remaining;
    }
    beginEntryAnimation(reason) {
        this.motionPresenterActive = true;
        const center = this.getActiveIndex();
        for (let i = 0; i < this.cards.length; i++) {
            const target = this.resolveTargetPose(i, center, this.tmpPose);
            const seed = this.entryPoseForTarget(i, center, target);
            this.applyPoseImmediate(this.cards[i], i, center, seed, `entry:${reason}`);
            this.cards[i].target.x = target.x;
            this.cards[i].target.y = target.y;
            this.cards[i].target.z = target.z;
            this.cards[i].target.ry = target.ry;
            this.cards[i].target.scale = target.scale;
            this.cards[i].target.opacity = target.opacity;
        }
        this.detectDuplicateCardCurrentPoses(`entry:${reason}`);
        this.detectDuplicateCardTargets(`entry:${reason}`);
    }
    entryPoseForTarget(i, center, target) {
        const offset = i - center;
        const stagger = (i - (this.cards.length - 1) * 0.5) * 0.035;
        const seed = { ...target };
        if (this.layout === "grid") {
            seed.x = target.x * 0.18 + stagger;
            seed.y = target.y * 0.22 + ((i % 2) - 0.5) * 0.035;
            seed.z = target.z * 0.18 + 0.04 + i * 0.012;
            seed.ry = target.ry * 0.2;
            seed.scale = Math.max(0.34, target.scale * 0.58);
            seed.opacity = 0.18 + Math.min(0.22, i * 0.025);
        }
        else {
            seed.x = target.x * 0.22 + Math.sign(offset || 1) * Math.min(0.08, Math.abs(offset) * 0.035);
            seed.y = target.y * 0.30 + stagger * 0.25;
            seed.z = target.z * 0.18 - Math.abs(offset) * 0.035 - i * 0.006;
            seed.ry = target.ry * 0.35;
            seed.scale = Math.max(0.42, target.scale * (i === center ? 0.72 : 0.60));
            seed.opacity = i === center ? 0.42 : 0.26;
        }
        return seed;
    }
    applyPoseImmediate(card, i, center, pose, _reason) {
        card.root.position.set(pose.x, pose.y, pose.z);
        card.root.rotation.set(0, pose.ry, 0);
        card.root.scale.setScalar(pose.scale);
        card.target.x = pose.x;
        card.target.y = pose.y;
        card.target.z = pose.z;
        card.target.ry = pose.ry;
        card.target.scale = pose.scale;
        card.target.opacity = pose.opacity;
        const active = i === center;
        this.applyCardInteriorLayout(card, active, 1 / 30);
        this.setCardOpacity(card, clamp01(pose.opacity), active);
        this.setCardRenderOrder(card, i, center);
    }
    hasDuplicateCurrentPoses() {
        // Pass 69.16: this runs EVERY XR frame as a stacking-recovery guard. The
        // previous implementation allocated a Map + array + one template-literal
        // string key PER CARD PER FRAME. Replaced with an allocation-free numeric
        // O(n^2) scan (card counts are small) that early-exits on the first
        // duplicate. Same detection semantics (~1mm rounding via 1e-3 tolerance).
        const cards = this.cards;
        const n = cards.length;
        if (n < 2)
            return false;
        const TOL = 0.0005; // 0.5mm: matches the prior Math.round(x*1000) key bucket
        for (let i = 0; i < n; i++) {
            const a = cards[i];
            if (!a.root.visible)
                continue;
            const ax = a.root.position.x, ay = a.root.position.y, az = a.root.position.z;
            for (let j = i + 1; j < n; j++) {
                const b = cards[j];
                if (!b.root.visible)
                    continue;
                if (Math.abs(ax - b.root.position.x) < TOL &&
                    Math.abs(ay - b.root.position.y) < TOL &&
                    Math.abs(az - b.root.position.z) < TOL) {
                    return true;
                }
            }
        }
        return false;
    }
    detectDuplicateCardCurrentPoses(reason) {
        if (this.routeTransitionHasActive())
            return;
        const duplicates = this.findDuplicatePoseKeys(false);
        if (duplicates.length)
            this.logDuplicatePose(reason, duplicates, false);
    }
    detectDuplicateCardTargets(reason) {
        if (this.routeTransitionHasActive())
            return;
        const duplicates = this.findDuplicatePoseKeys(true);
        if (duplicates.length)
            this.logDuplicatePose(reason, duplicates, true);
    }
    findDuplicatePoseKeys(useTarget) {
        const seen = new Map();
        const duplicates = [];
        for (let i = 0; i < this.cards.length; i++) {
            const card = this.cards[i];
            if (!card.root.visible)
                continue;
            const p = useTarget ? card.target : { x: card.root.position.x, y: card.root.position.y, z: card.root.position.z };
            const key = `${Math.round(p.x * 1000)}:${Math.round(p.y * 1000)}:${Math.round(p.z * 1000)}`;
            const previous = seen.get(key);
            if (previous != null)
                duplicates.push(`${previous}/${i}@${key}`);
            else
                seen.set(key, i);
        }
        return duplicates;
    }
    logDuplicatePose(reason, duplicates, targets) {
        const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
        if (now - this.lastDuplicatePoseLogAt < 700)
            return;
        this.lastDuplicatePoseLogAt = now;
        try {
            console.warn("[Pass43][ImmersiveCardRailXR][DuplicatePose]", {
                reason,
                targets,
                layout: this.layout,
                activeIndex: this.getActiveIndex(),
                cardCount: this.cards.length,
                duplicates,
                signature: this.itemSignature,
                cards: this.cards.map((card) => ({
                    index: card.index,
                    label: card.item?.label,
                    current: card.root.position.toArray().map((v) => Number(v.toFixed(3))),
                    target: [card.target.x, card.target.y, card.target.z].map((v) => Number(v.toFixed(3))),
                    visible: card.root.visible,
                })),
            });
        }
        catch { }
    }
    frameWidth() {
        return this.opts.cardWidth * this.opts.frameScaleX;
    }
    frameHeight() {
        return this.opts.cardHeight * this.opts.frameScaleY;
    }
    setProjectsAuthoredRuntimeVisible(index, visible, reason = 'projects-authored-runtime-authority') {
        const stillInProjects = isActiveProjectsRouteKey(this.activeRouteKey);
        const validation = index == null ? null : validateLiveItemIndex(this.currentSectionId, this.items.length, index);
        const requestedIndex = typeof validation === 'number' ? validation : null;
        if (index != null && requestedIndex == null) {
            this.object3d.userData.jamosXRProjectsRuntimeVisibilityRejected = validation;
            return;
        }
        if (!visible && stillInProjects) {
            // PASS69.140: transient readiness/raycast/settling signals are interaction
            // gates only. They never own the lifetime of the authored poster, dock,
            // folder presenter, or accessory host. Preserve the current composition.
            const preservedIndex = this.projectsSpotlightPayload?.activeIndex ?? this.projectAuthoredRuntimeIndex ?? requestedIndex ?? this.getActiveIndex();
            this.projectAuthoredRuntimeVisible = preservedIndex != null;
            this.projectAuthoredRuntimeIndex = preservedIndex;
            this.projectMediaSurfacePresenter.setActive(false, `${reason}:interaction-gated-visuals-preserved`);
            this.object3d.userData.jamosXRProjectsActiveVisualAuthoritySetReason = reason;
            this.object3d.userData.jamosXRProjectsActiveVisualAuthority = 'PASS69.140-projects-visual-lifetime-independent-of-transient-interaction-readiness';
            this.object3d.userData.jamosXRProjectsActiveVisualAuthorityIndex = preservedIndex;
            this.object3d.userData.jamosXRProjectsTransientInteractionGate = true;
            for (const card of this.cards)
                this.applyProjectsAuthoredRuntimeSuppression(card);
            return;
        }
        this.projectAuthoredRuntimeVisible = !!visible && requestedIndex != null;
        this.projectAuthoredRuntimeIndex = this.projectAuthoredRuntimeVisible ? requestedIndex : null;
        this.object3d.userData.jamosXRProjectsActiveVisualAuthoritySetReason = reason;
        this.object3d.userData.jamosXRProjectsActiveVisualAuthority = this.projectAuthoredRuntimeVisible
            ? 'PASS69.140-authored-projects-spotlight-composition-mounted'
            : 'projects-route-inactive';
        this.object3d.userData.jamosXRProjectsActiveVisualAuthorityIndex = this.projectAuthoredRuntimeIndex;
        this.object3d.userData.jamosXRProjectsTransientInteractionGate = false;
        if (this.projectAuthoredRuntimeVisible && this.projectAuthoredRuntimeIndex != null) {
            if (this.projectAuthoredRuntimeIndex === this.getActiveIndex()) {
                this.promoteProjectsSpotlightIndex(this.projectAuthoredRuntimeIndex, `${reason}:runtime-visible-reaffirm`);
            }
            this.projectMediaSurfacePresenter.setActive(true, `${reason}:interaction-active`);
        }
        else {
            this.detachProjectsSpotlightPayload(`${reason}:true-projects-route-exit`);
        }
        for (const card of this.cards)
            this.applyProjectsAuthoredRuntimeSuppression(card);
    }
    applyProjectsAuthoredRuntimeSuppression(card) {
        if (!isProjectsRouteItem(card.item))
            return;
        // PASS69_45: the authored Projects runtime no longer suppresses the card slot.
        // Every Projects index remains a real Projects card shell; the authored runtime
        // supplies only the spotlit dock/folder/live-action layer.
        const activeSpotlit = this.projectAuthoredRuntimeVisible && this.projectAuthoredRuntimeIndex === card.index;
        card.root.userData.jamosXRProjectsGeneratedCardSuppressedByAuthoredRuntime = false;
        card.root.userData.jamosXRProjectsGeneratedCardSuppressionReason = 'none-projects-card-shell-is-visual-authority';
        card.root.userData.jamosXRProjectsSpotlitSharedLayerActive = activeSpotlit;
        card.root.userData.jamosXRProjectsVisualAuthority = 'section-specific-projects-card-shell-never-mini-card';
        card.hitPlane.visible = true;
        card.hitPlane.userData.ignoreXRRaycast = false;
        card.hitPlane.userData.jamosXRProjectGeneratedHitSuppressedByAuthoredWindow = false;
        card.hitPlane.userData.jamosXRProjectGeneratedVisualSuppressedByAuthoredWindow = false;
    }
    applySpotlightRailGapSnapshot(snapshot) {
        this.opts.spacing = snapshot.effectiveGap;
        this.object3d.userData.jamosXRSpotlightRailGapMode = snapshot.mode;
        this.object3d.userData.jamosXRSpotlightRailGapSnapshot = snapshot;
        this.object3d.userData.jamosXRSpotlightRailGapProfile = snapshot.profileGap;
        this.object3d.userData.jamosXRSpotlightRailGapEffective = snapshot.effectiveGap;
        this.object3d.userData.jamosXRSpotlightRailGapMaximum = snapshot.maximumGap;
        this.object3d.userData.jamosXRSpotlightRailGapPolicy = 'event-coupled-scale-state-default-profile-or-maximum-gap-no-polling';
        this.object3d.userData.jamosXRSpotlightRailGapIdleCost = 'zero-no-permanent-frame-loop';
    }
    consumeSpotlightScaleSnapshotForRailGap(snapshot) {
        this.applySpotlightRailGapSnapshot(this.spotlightRailGapModeController.acceptScaleSnapshot(snapshot));
    }
    getSpotlightRailGapModeSnapshot() {
        return this.spotlightRailGapModeController.getSnapshot();
    }
    getSpotlightScaleModeContext() {
        const phase = this.spotlightAuthority.getPhase();
        const spotlightIndex = phase.kind === 'uninitialized'
            ? null
            : this.spotlightAuthority.getDestinationIndex();
        return {
            routeKey: normalizeRouteKey(this.activeRouteKey || this.currentSectionId || 'home'),
            spotlightIndex,
            cardCount: this.items.length,
        };
    }
    syncSpotlightScaleModeContext(reason = 'spotlight-scale-context-sync') {
        const before = this.spotlightScaleModeController.getSnapshot();
        const snapshot = this.spotlightScaleModeController.syncContext(this.getSpotlightScaleModeContext(), reason);
        this.object3d.userData.jamosXRSpotlightScaleMode = snapshot.mode;
        this.object3d.userData.jamosXRSpotlightScaleModeSnapshot = snapshot;
        this.object3d.userData.jamosXRSpotlightScaleModePolicy = 'PASS69.295-master-mode-follows-spotlight-index-home-about-excluded-finite-visible-scale-interpolation';
        const contextChanged = before.revision !== snapshot.revision;
        const scaleTransitionRelevant = before.mode === 'maximized'
            || snapshot.mode === 'maximized'
            || before.eligible !== snapshot.eligible;
        if (contextChanged && scaleTransitionRelevant) {
            this.beginLayoutTransition(`spotlight-scale-context:${reason}`);
            this.markLayoutDirty(`spotlight-scale-context:${reason}`);
            this.requestDeveloperCardControlFrameWork(`spotlight-scale-context:${reason}`);
            this.object3d.userData.jamosXRSpotlightScaleContextReapplied = {
                from: { routeKey: before.routeKey, spotlightIndex: before.spotlightIndex, mode: before.mode },
                to: { routeKey: snapshot.routeKey, spotlightIndex: snapshot.spotlightIndex, mode: snapshot.mode },
                reason,
            };
        }
        return snapshot;
    }
    setSpotlightScaleMode(mode, reason = 'spotlight-scale-mode') {
        const before = this.spotlightScaleModeController.getSnapshot();
        const snapshot = this.spotlightScaleModeController.setMode(mode, this.getSpotlightScaleModeContext(), reason);
        this.object3d.userData.jamosXRSpotlightScaleMode = snapshot.mode;
        this.object3d.userData.jamosXRSpotlightScaleModeSnapshot = snapshot;
        this.object3d.userData.jamosXRSpotlightScaleModePolicy = 'PASS69.295-one-master-mode-current-spotlight-animates-to-immutable-two-x-endpoint';
        if (before.mode !== snapshot.mode || before.eligible !== snapshot.eligible || snapshot.spotlightIndex != null) {
            this.beginLayoutTransition(`spotlight-scale-mode:${reason}`);
            this.markLayoutDirty(`spotlight-scale-mode:${reason}`);
            this.requestDeveloperCardControlFrameWork(`spotlight-scale-mode:${reason}`);
        }
        return snapshot;
    }
    getSpotlightScaleMode() {
        return this.spotlightScaleModeController.getMode();
    }
    getSpotlightScaleModeSnapshot() {
        return this.syncSpotlightScaleModeContext('snapshot-read');
    }
    subscribeSpotlightScaleMode(listener) {
        return this.spotlightScaleModeController.subscribe(listener);
    }
    isSpotlightScaleMaximized() {
        return this.spotlightScaleModeController.isMaximized();
    }
    setZenithExpanded(index, expanded, _camera, _rect, opts) {
        if (expanded) {
            const validated = validateLiveItemIndex(this.currentSectionId, this.items.length, index);
            const phase = this.spotlightAuthority.getPhase();
            if (typeof validated !== 'number' || phase.kind !== 'settled' || phase.index !== validated) {
                this.object3d.userData.jamosXRZenithExpandRejected = typeof validated === 'number'
                    ? { kind: 'rejected-card-not-settled-index', requestedIndex: validated, settledIndex: this.getActiveIndex(), phase: phase.kind }
                    : validated;
                return;
            }
        }
        const reason = typeof opts === 'object' && opts && 'reason' in opts
            ? String(opts.reason ?? 'legacy-zenith-bridge')
            : 'legacy-zenith-bridge';
        this.setSpotlightScaleMode(expanded ? 'maximized' : 'default', reason);
    }
    isZenithExpanded() {
        return this.isSpotlightScaleMaximized();
    }
    getZenithExpandedIndex() {
        return this.isSpotlightScaleMaximized() ? this.getActiveIndex() : null;
    }
    getNormalRailCardScaleMultiplier() {
        return this.normalRailCardScaleMultiplier;
    }
    scaleNormalRailCardsUp2x() {
        return this.setNormalRailCardScaleMultiplier(this.normalRailCardScaleMultiplier * 2, 'developer-scale-up-2x');
    }
    scaleNormalRailCardsDownHalf() {
        return this.setNormalRailCardScaleMultiplier(this.normalRailCardScaleMultiplier / 2, 'developer-scale-down-half');
    }
    resetNormalRailCardScale() {
        return this.setNormalRailCardScaleMultiplier(NORMAL_IMMERSIVE_CARD_SCALE_MIN, 'developer-scale-reset');
    }
    setNormalRailCardScaleMultiplier(value, reason = 'set-normal-card-scale') {
        const finiteValue = Number.isFinite(value) ? value : NORMAL_IMMERSIVE_CARD_SCALE_MIN;
        const next = THREE.MathUtils.clamp(finiteValue, NORMAL_IMMERSIVE_CARD_SCALE_MIN, NORMAL_IMMERSIVE_CARD_SCALE_MAX);
        if (Math.abs(next - this.normalRailCardScaleMultiplier) <= 1e-6)
            return this.normalRailCardScaleMultiplier;
        this.normalRailCardScaleMultiplier = next;
        this.object3d.userData.jamosXRNormalRailCardScaleMultiplier = next;
        this.object3d.userData.jamosXRNormalRailCardScalePolicy = 'non-about-authored-section-cards-only-min-1x';
        this.object3d.userData.jamosXRNormalRailCardScaleReason = reason;
        this.markLayoutDirty(`normal-card-scale:${reason}`);
        this.object3d.userData.jamosXRNormalRailCardScaleAppliedAt = performance.now();
        this.object3d.userData.jamosXRNormalRailCardScaleEventDriven = true;
        this.requestDeveloperCardControlFrameWork(`normal-card-scale:${reason}`);
        // No card respawn or index reset: layoutCard() applies the scale state on the next finite XR frame.
        return this.normalRailCardScaleMultiplier;
    }
    getProjectsDockScaleMultiplier() {
        return this.projectDockPresenter.getScaleMultiplier();
    }
    setProjectsDockScaleMultiplier(value, reason = 'set-projects-dock-scale') {
        const next = this.projectDockPresenter.setScaleMultiplier(value, reason);
        this.object3d.userData.jamosXRProjectsDockScaleMultiplier = next;
        this.object3d.userData.jamosXRProjectsDockScalePolicy = 'PASS69.327-project-dock-presenter-sole-transform-owner-folder-independent';
        this.object3d.userData.jamosXRProjectsDockScaleReason = reason;
        return next;
    }
    adjustProjectsDockScale(direction, reason = 'adjust-projects-dock-scale') {
        const next = this.projectDockPresenter.adjustScale(direction, reason);
        this.object3d.userData.jamosXRProjectsDockScaleMultiplier = next;
        this.object3d.userData.jamosXRProjectsDockScalePolicy = 'PASS69.327-project-dock-presenter-sole-transform-owner-folder-independent';
        this.object3d.userData.jamosXRProjectsDockScaleReason = reason;
        return next;
    }
    getProjectsPosterScreenDepth() {
        return this.projectsPosterScreenDepth;
    }
    setProjectsPosterScreenDepth(value, reason = 'set-projects-poster-screen-depth') {
        const finiteValue = Number.isFinite(value) ? value : XR_PROJECTS_POSTER_SCREEN_CLOSED_Z;
        const next = THREE.MathUtils.clamp(finiteValue, XR_PROJECTS_POSTER_SCREEN_DEPTH_MIN, XR_PROJECTS_POSTER_SCREEN_DEPTH_MAX);
        if (Math.abs(next - this.projectsPosterScreenDepth) <= 1e-6)
            return this.projectsPosterScreenDepth;
        this.projectsPosterScreenDepth = next;
        this.object3d.userData.jamosXRProjectsPosterScreenDepth = next;
        this.object3d.userData.jamosXRProjectsPosterScreenDepthBaseline = XR_PROJECTS_POSTER_SCREEN_CLOSED_Z;
        this.object3d.userData.jamosXRProjectsPosterScreenDepthPolicy = 'PASS69.440-developer-panel-event-driven-project-poster-z-depth';
        this.object3d.userData.jamosXRProjectsPosterScreenDepthReason = reason;
        for (const card of this.cards) {
            const media = card?.media;
            if (!media?.userData?.jamosXRProjectsPosterScreen)
                continue;
            media.position.z = next;
            const basePose = media.userData.jamosXRProjectsPosterScreenExpandedBasePose;
            if (basePose?.position)
                basePose.position = [media.position.x, media.position.y, next];
            const criteria = card?.root?.userData?.jamosXRProjectsPosterVideoScreenCriteria;
            if (criteria?.rest)
                criteria.rest.z = next;
            if (card?.root?.userData?.jamosXRProjectsPosterVideoExpandedBasePose?.position)
                card.root.userData.jamosXRProjectsPosterVideoExpandedBasePose.position = [media.position.x, media.position.y, next];
        }
        const spotlightMedia = this.projectsSpotlightPayload?.media;
        if (spotlightMedia)
            spotlightMedia.position.z = next;
        this.requestDeveloperCardControlFrameWork(`projects-poster-screen-depth:${reason}`);
        return this.projectsPosterScreenDepth;
    }
    adjustProjectsPosterScreenDepth(direction, reason = 'adjust-projects-poster-screen-depth') {
        const signedDirection = direction > 0 ? 1 : direction < 0 ? -1 : 0;
        if (signedDirection === 0)
            return this.projectsPosterScreenDepth;
        return this.setProjectsPosterScreenDepth(
            this.projectsPosterScreenDepth + (XR_PROJECTS_POSTER_SCREEN_DEPTH_STEP * signedDirection),
            reason,
        );
    }
    getRailVisualDampingStrength() {
        return this.railVisualDampingStrength;
    }
    getRailConstraintDampingStrength() {
        return this.railConstraintDampingStrength;
    }
    getScale() {
        return this.opts.scale;
    }
    setScale(value, reason = 'set-card-base-scale') {
        const finiteValue = Number.isFinite(value) ? value : DEFAULTS.scale;
        const next = THREE.MathUtils.clamp(finiteValue, 0.08, 2.0);
        if (Math.abs(next - this.opts.scale) <= 1e-6)
            return this.opts.scale;
        this.opts.scale = next;
        this.object3d.userData.jamosXRCardBaseScale = next;
        this.object3d.userData.jamosXRCardBaseScalePolicy = 'enforced-runtime-target-scale-not-style-default-only';
        this.object3d.userData.jamosXRCardBaseScaleReason = reason;
        this.rebuildGridTopology(`card-base-scale:${reason}`);
        this.beginLayoutTransition(reason);
        this.requestDeveloperCardControlFrameWork(`rail-scale:${reason}`);
        return this.opts.scale;
    }
    getRailSpacing() {
        return this.spotlightRailGapModeController.getProfileGap();
    }
    getEffectiveRailSpacing() {
        return this.spotlightRailGapModeController.getEffectiveGap();
    }
    setRailSpacing(value, reason = 'set-rail-spacing') {
        const finiteValue = Number.isFinite(value) ? value : DEFAULTS.spacing;
        const next = THREE.MathUtils.clamp(finiteValue, MIN_RAIL_CARD_SPACING, MAX_RAIL_CARD_SPACING);
        const snapshot = this.spotlightRailGapModeController.commitProfileGap(next, ++this.railSpacingProfileRevision, reason);
        this.applySpotlightRailGapSnapshot(snapshot);
        this.object3d.userData.jamosXRRailSpacing = snapshot.profileGap;
        this.object3d.userData.jamosXRRailSpacingEffective = snapshot.effectiveGap;
        this.object3d.userData.jamosXRRailSpacingPolicy = 'xr-layout-profile-default-gap-plus-spotlight-maximum-gap-presentation-state';
        this.object3d.userData.jamosXRRailSpacingReason = reason;
        this.railProfileGapCommandHandlers[snapshot.command](reason);
        return snapshot.profileGap;
    }
    getGridScale() { return this.opts.gridScale; }
    setGridScale(value, reason = 'set-grid-scale') {
        const finiteValue = Number.isFinite(value) ? value : DEFAULTS.gridScale;
        const next = THREE.MathUtils.clamp(finiteValue, 0.12, 2.5);
        if (Math.abs(next - this.opts.gridScale) <= 1e-6)
            return this.opts.gridScale;
        this.opts.gridScale = next;
        this.object3d.userData.jamosXRGridScale = next;
        this.object3d.userData.jamosXRGridScaleReason = reason;
        this.object3d.userData.jamosXRGridScaleContract = {
            entryMultiplier: next,
            settledMultiplier: this.resolveGridSettledScaleMultiplier(),
            authoredEntryBaseline: IMMERSIVE_GRID_ENTRY_CONTRACTION_BASELINE,
            policy: 'PASS69.372-grid-scale-control-preserves-relative-profile-entry-contract-and-natural-size-settle',
        };
        this.rebuildGridTopology(`grid-scale:${reason}`);
        this.beginLayoutTransition(reason);
        this.requestDeveloperCardControlFrameWork(`grid-scale:${reason}`);
        return this.opts.gridScale;
    }
    getGridGapX() { return this.opts.gridGapX; }
    setGridGapX(value, reason = 'set-grid-gap-x') {
        const finiteValue = Number.isFinite(value) ? value : DEFAULTS.gridGapX;
        const next = THREE.MathUtils.clamp(finiteValue, 0.4, 12.0);
        if (Math.abs(next - this.opts.gridGapX) <= 1e-6)
            return this.opts.gridGapX;
        this.opts.gridGapX = next;
        this.object3d.userData.jamosXRGridGapX = next;
        this.object3d.userData.jamosXRGridGapXReason = reason;
        this.rebuildGridTopology(`grid-gap-x:${reason}`);
        this.beginLayoutTransition(reason);
        this.requestDeveloperCardControlFrameWork(`grid-gap-x:${reason}`);
        return this.opts.gridGapX;
    }
    getGridGapY() { return this.opts.gridGapY; }
    setGridGapY(value, reason = 'set-grid-gap-y') {
        const finiteValue = Number.isFinite(value) ? value : DEFAULTS.gridGapY;
        const next = THREE.MathUtils.clamp(finiteValue, 0.3, 10.0);
        if (Math.abs(next - this.opts.gridGapY) <= 1e-6)
            return this.opts.gridGapY;
        this.opts.gridGapY = next;
        this.object3d.userData.jamosXRGridGapY = next;
        this.object3d.userData.jamosXRGridGapYReason = reason;
        this.rebuildGridTopology(`grid-gap-y:${reason}`);
        this.beginLayoutTransition(reason);
        this.requestDeveloperCardControlFrameWork(`grid-gap-y:${reason}`);
        return this.opts.gridGapY;
    }
    getGridColumnCount() { return Math.max(1, Math.round(this.opts.gridCols)); }
    setGridColumns(value, reason = 'set-grid-columns') {
        const next = THREE.MathUtils.clamp(Math.round(Number.isFinite(value) ? value : DEFAULTS.gridCols), 1, 8);
        if (next === this.opts.gridCols)
            return this.opts.gridCols;
        this.opts.gridCols = next;
        this.rebuildGridTopology(`grid-columns:${reason}`);
        this.beginLayoutTransition(reason);
        this.requestDeveloperCardControlFrameWork(`grid-columns:${reason}`);
        return this.opts.gridCols;
    }
    getGridOffsetY() { return this.opts.gridOffsetY; }
    setGridOffsetY(value, reason = 'set-grid-offset-y') {
        const next = THREE.MathUtils.clamp(Number.isFinite(value) ? value : DEFAULTS.gridOffsetY, -6, 6);
        if (Math.abs(next - this.opts.gridOffsetY) <= 1e-6)
            return this.opts.gridOffsetY;
        this.opts.gridOffsetY = next;
        this.beginLayoutTransition(reason);
        this.requestDeveloperCardControlFrameWork(`grid-offset-y:${reason}`);
        return this.opts.gridOffsetY;
    }
    getGridVisibleRows() { return this.gridViewport.visibleRows; }
    setGridVisibleRows(value, reason = 'set-grid-visible-rows') {
        const next = THREE.MathUtils.clamp(Math.round(Number.isFinite(value) ? value : DEFAULTS.gridVisibleRows), 1, 8);
        if (next === this.gridViewport.visibleRows)
            return this.gridViewport.visibleRows;
        this.opts.gridVisibleRows = next;
        this.gridViewport.visibleRows = next;
        this.prepareGridViewportForIndex(this.spotlightAuthority.getDestinationIndex(), true);
        this.beginLayoutTransition(reason);
        this.requestDeveloperCardControlFrameWork(`grid-visible-rows:${reason}`);
        return this.gridViewport.visibleRows;
    }
    setGridOptions(options, reason = 'set-grid-options') {
        if (options.columns != null)
            this.setGridColumns(options.columns, `${reason}:columns`);
        if (options.gapX != null)
            this.setGridGapX(options.gapX, `${reason}:gap-x`);
        if (options.gapY != null)
            this.setGridGapY(options.gapY, `${reason}:gap-y`);
        if (options.scale != null)
            this.setGridScale(options.scale, `${reason}:scale`);
        if (options.offsetY != null)
            this.setGridOffsetY(options.offsetY, `${reason}:offset-y`);
        if (options.visibleRows != null)
            this.setGridVisibleRows(options.visibleRows, `${reason}:visible-rows`);
        return {
            columns: this.opts.gridCols,
            gapX: this.opts.gridGapX,
            gapY: this.opts.gridGapY,
            scale: this.opts.gridScale,
            offsetY: this.opts.gridOffsetY,
            visibleRows: this.gridViewport.visibleRows,
        };
    }
    getGridRuntimeReport() {
        return {
            topology: {
                cardCount: this.gridTopology.cardCount,
                columns: this.gridTopology.columns,
                rows: this.gridTopology.rows,
                cells: this.gridTopology.cells.map((cell) => ({
                    index: cell.index,
                    row: cell.row,
                    column: cell.column,
                    localX: cell.localX,
                    neighbors: { ...cell.neighbors },
                })),
            },
            viewport: { ...this.gridViewport },
            interaction: this.getGridInteractionSnapshot(),
            layoutPhase: { ...this.layoutPhase },
            scalePresentation: {
                ...this.gridScalePresentation,
                entryMultiplier: this.opts.gridScale,
                settledMultiplier: this.resolveGridSettledScaleMultiplier(),
                normalDefaultEntryScale: this.opts.scale * this.opts.gridScale,
                normalDefaultSettledScale: this.resolveGridSettledBaseScale(),
                aboutDefaultEntryScale: this.opts.scale * this.opts.gridScale * ABOUT_IMMERSIVE_CARD_COMPACT_SCALE,
                aboutDefaultSettledScale: this.resolveGridSettledBaseScale() * ABOUT_IMMERSIVE_CARD_COMPACT_SCALE,
            },
            requestedLayout: this.requestedLayout,
            settledLayout: this.getSettledLayout(),
            traversalPolicy: 'rail-sequential-grid-geometric-or-direct',
            ownershipPolicy: 'PASS69.340-exclusive-owner-atomic-viewport-motion-hover-row-to-lead',
        };
    }
    adjustRailSpacing(direction) {
        return this.setRailSpacing(this.getRailSpacing() + (RAIL_CARD_SPACING_STEP * direction), direction > 0 ? 'developer-rail-spacing-up' : 'developer-rail-spacing-down');
    }
    adjustRailVisualDamping(direction) {
        const multiplier = direction > 0 ? 1.25 : 0.8;
        return this.setRailVisualDampingStrength(this.railVisualDampingStrength * multiplier, direction > 0 ? 'developer-damping-up' : 'developer-damping-down');
    }
    setRailVisualDampingStrength(value, reason = 'set-rail-damping') {
        const finiteValue = Number.isFinite(value) ? value : DEFAULT_RAIL_VISUAL_DAMPING;
        const next = THREE.MathUtils.clamp(finiteValue, MIN_RAIL_VISUAL_DAMPING, MAX_RAIL_VISUAL_DAMPING);
        if (Math.abs(next - this.railVisualDampingStrength) <= 1e-6)
            return this.railVisualDampingStrength;
        this.railVisualDampingStrength = next;
        this.object3d.userData.jamosXRRailVisualDampingStrength = next;
        this.object3d.userData.jamosXRRailVisualDampingPolicy = 'animation-only-index-damping-explicit-section-index-authority';
        this.object3d.userData.jamosXRRailVisualDampingReason = reason;
        this.requestDeveloperCardControlFrameWork(`rail-visual-damping:${reason}`);
        return this.railVisualDampingStrength;
    }
    adjustRailConstraintDamping(direction) {
        const multiplier = direction > 0 ? 1.25 : 0.8;
        return this.setRailConstraintDampingStrength(this.railConstraintDampingStrength * multiplier, direction > 0 ? 'developer-constraint-damping-up' : 'developer-constraint-damping-down');
    }
    setRailConstraintDampingStrength(value, reason = 'set-rail-constraint-damping') {
        const finiteValue = Number.isFinite(value) ? value : DEFAULT_RAIL_CONSTRAINT_DAMPING;
        const next = THREE.MathUtils.clamp(finiteValue, MIN_RAIL_CONSTRAINT_DAMPING, MAX_RAIL_CONSTRAINT_DAMPING);
        if (Math.abs(next - this.railConstraintDampingStrength) <= 1e-6)
            return this.railConstraintDampingStrength;
        this.railConstraintDampingStrength = next;
        this.object3d.userData.jamosXRRailConstraintDampingStrength = next;
        this.object3d.userData.jamosXRRailConstraintDampingPolicy = 'developer-panel-controls-live-card-transform-damping';
        this.object3d.userData.jamosXRRailConstraintDampingReason = reason;
        this.object3d.userData.jamosXRRailConstraintDampingAppliedAt = performance.now();
        this.beginLayoutTransition(reason);
        this.requestDeveloperCardControlFrameWork(`rail-constraint-damping:${reason}`);
        return this.railConstraintDampingStrength;
    }
    getHoveredIndex() {
        return this.hoveredIndex >= 0 ? this.hoveredIndex : null;
    }
    getFocusedIndex() {
        return this.getSectionIndex(this.currentSectionId);
    }
    getSpotlightIndex() {
        return this.getFocusedIndex();
    }
    getDestinationIndex() {
        return this.spotlightAuthority.getDestinationIndex();
    }
    getCurrentSectionId() {
        return this.currentSectionId;
    }
    getActiveIndex() {
        return this.getSpotlightIndex();
    }
    deriveSectionIdFromItems(items) {
        const resolved = resolveXRSectionId(deriveRouteKeyFromRailItems(items));
        if (!resolved)
            throw new Error('[PASS69.148][ZenithAtlas] Unsupported immersive section items');
        return resolved;
    }
    getSectionIndex(sectionId = this.currentSectionId) {
        if (sectionId === this.currentSectionId)
            return this.spotlightAuthority.getSettledIndex();
        const stored = this.spotlightAuthority.getStoredIndex(sectionId);
        if (stored == null)
            throw new Error(`[PASS69.148][ZenithAtlas] ${sectionId} has no stored settled index`);
        return stored;
    }
    registerActiveSectionCards(sectionId = this.currentSectionId) {
        this.currentSectionId = sectionId;
        this.object3d.userData.jamosXRSectionDirectoryActiveSection = sectionId;
        this.object3d.userData.jamosXRSectionDirectoryCardCount = this.items.length;
        this.object3d.userData.jamosXRSectionDirectoryAtlasCardCount = XR_INDEX_ATLAS[sectionId].cardCount;
        this.object3d.userData.jamosXRSectionDirectoryAuthority = 'PASS69.148-immutable-precompiled-index-atlas';
        if (sectionId === 'projects')
            this.beginProjectsTextSession('active-projects-section');
        else
            this.endProjectsTextSession(`section-changed:${sectionId}`);
    }
    publishSettledSpotlightState(reason = 'spotlight-settled') {
        const phase = this.spotlightAuthority.getPhase();
        if (phase.kind !== 'settled')
            return false;
        const atlas = XR_INDEX_ATLAS[phase.sectionId];
        const entry = atlas.entries[phase.index];
        const item = this.items[phase.index] ?? null;
        const routeKey = normalizeRouteKey(this.activeRouteKey || XR_SECTION_ROUTE_KEY[phase.sectionId]);
        // A live rail always publishes its actual item count (including the four-card
        // Projects subsection boundary). Authority-only regression harnesses may
        // intentionally drive the settled index before attaching card instances;
        // in that case the immutable section atlas remains the valid count instead
        // of publishing an impossible zero-card spotlight state.
        const publishedCardCount = this.items.length > 0 ? this.items.length : atlas.cardCount;
        const beforeRevision = sharedXRSectionSpotlightStateAuthority.getRevision();
        const state = sharedXRSectionSpotlightStateAuthority.publish({
            active: true,
            routeKey,
            sectionKey: routeKey,
            index: phase.index,
            cardCount: publishedCardCount,
            itemId: item?.id ?? entry.itemId,
            itemLabel: item?.label ?? entry.cardName,
            layout: this.layout,
            railOwnerId: this.opts.name,
            source: reason,
        }, reason);
        const changed = state.revision !== beforeRevision;
        if (changed)
            this.applySectionSpotlightSideEffects(state, reason);
        this.object3d.userData.jamosXRSectionSpotlightState = {
            revision: state.revision,
            sectionKey: state.sectionKey,
            index: state.index,
            itemLabel: state.itemLabel,
            layout: state.layout,
            source: reason,
            policy: 'PASS69.148-settled-publication-one-way-no-force-no-navigation-write',
        };
        return changed;
    }
    applySectionSpotlightSideEffects(state, reason = 'spotlight-state-side-effects') {
        const sideEffectKey = `${state.key}|${this.layout}`;
        if (this.lastSectionSpotlightSideEffectKey === sideEffectKey)
            return;
        this.lastSectionSpotlightSideEffectKey = sideEffectKey;
        const sectionId = resolveXRSectionId(state.sectionKey);
        if (!sectionId)
            return;
        try {
            this.cardSpotlightTextExtrusionPresenter.activateCard(state.sectionKey, state.index, reason);
        }
        catch { }
        try {
            this.bindAuthoredNeighborhoodForActiveIndex(state.sectionKey, state.index, `${reason}:event-neighborhood`);
        }
        catch { }
        try {
            if (isActiveProjectsRouteKey(state.sectionKey))
                this.promoteProjectsSpotlightIndex(state.index, `${reason}:settled-resource-promotion`);
            else
                this.detachProjectsSpotlightPayload(`${reason}:section-exit-demotion`);
        }
        catch { }
        try {
            if (state.sectionKey === 'home')
                this.updateHomeProjectsPreviewGate(state.index);
            else
                this.resetHomeProjectsPreview(`${reason}:non-home-section-spotlight`);
        }
        catch { }
    }
    nowMs() {
        try {
            return performance.now();
        }
        catch {
            return Date.now();
        }
    }
    handleCardHasBeenIndexed(event) {
        this.object3d.userData.jamosXRCardHasBeenIndexedEvent = {
            ...event,
            policy: 'PASS69.148-event-not-per-card-history-boolean',
        };
    }
    handleCardIndexing(event) {
        this.currentSectionId = event.sectionId;
        this.syncSpotlightScaleModeContext(`card-indexing:${event.index}`);
        this.object3d.userData.jamosXRCardIndexingEvent = {
            ...event,
            policy: 'PASS69.148-settlement-only-resource-transfer',
        };
        this.publishSettledSpotlightState(`card-indexing:${event.source}`);
        this.notifyFocusChanged();
        this.markLayoutDirty(`card-indexing:${event.index}`);
    }
    notifyFocusChanged() {
        const index = this.getActiveIndex();
        const item = this.items[index];
        if (!item)
            return;
        this.opts.callbacks.onFocusChanged?.({ index, item, layout: this.layout });
    }
    disposeExitingCardsNow(reason = "manual") {
        if (this.exitingCards.length === 0)
            return;
        for (const entry of this.exitingCards) {
            try {
                this.disposeCard(entry.card);
            }
            catch { }
        }
        this.exitingCards.length = 0;
        try {
            console.info('[Pass56][RouteExclusiveRailClear]', { reason });
        }
        catch { }
    }
    clearCards() {
        this.detachProjectsSpotlightPayload('clear-cards');
        for (const card of this.cards)
            this.disposeCard(card);
        this.cards.length = 0;
        this.hitObjects.length = 0;
        this.cardsRoot.clear();
        this.pendingAuthoredSectionCardBinds.clear();
        this.pendingAuthoredSectionCardBindOrder.length = 0;
        this.activeSectionBindQueueActive = false;
        // Pass 57 — clear per-card elevator state when cards are released so
        // the next route's cards start with a clean closed-state pose. Without
        // this, an open-folder elevator factor on index N could survive a
        // route transition and apply incorrectly to a different card at the
        // same index in the new route.
        try {
            this.projectMediaSurfacePresenter.unregister('clear-cards');
        }
        catch { }
    }
    disposeCard(card) {
        card.homeVisual?.release();
        // PASS69.93: generated section support components are manufactured once per
        // section boundary and reused. Card disposal during section exit is now an
        // unmount/suspend operation, not a geometry/material/texture teardown.
        if (card.root.userData?.jamosXRSectionGeneratedRuntimeRoot) {
            if (card.root.parent)
                card.root.parent.remove(card.root);
            card.root.visible = false;
            return;
        }
        card.root.traverse((obj) => {
            if (obj.userData?.jamosStaticCardShell)
                return;
            const mesh = obj;
            if (mesh.isMesh) {
                const geo = mesh.geometry;
                const mat = mesh.material;
                if (geo)
                    geo.dispose();
                if (Array.isArray(mat))
                    mat.forEach((m) => m.dispose());
                else
                    mat?.dispose();
            }
        });
        this.cardsRoot.remove(card.root);
    }
    trackGeometry(geo) {
        this.runtimeGeometries.add(geo);
        return geo;
    }
    trackMaterial(mat) {
        this.runtimeMaterials.add(mat);
        return mat;
    }
    resolveActiveSectionBoundaryKey() {
        const authoredKey = resolveImmersiveSectionRailLiveKey(this.activeRouteKey || this.currentSectionId || deriveRouteKeyFromRailItems(this.items));
        return authoredKey ?? (normalizeRouteKey(this.activeRouteKey || this.currentSectionId || 'home') || 'home');
    }
    resolveGeneratedSectionRecordKey(sectionKey, signature) {
        return `${sectionKey}:${signature || this.itemSignature || this.makeItemsSignature(this.items, this.layout)}`;
    }
    activateSectionResourceBoundary(sectionKey) {
        if (this.activeSectionResourceBoundaryKey === sectionKey)
            return;
        this.activeSectionResourceBoundaryKey = sectionKey;
        this.sectionBoundaryRevision++;
        this.cardSpotlightTextExtrusionPresenter.setActiveSection(sectionKey, 'active-section-resource-boundary');
        const authoredKey = resolveImmersiveSectionRailLiveKey(sectionKey);
        this.sectionRailLiveHierarchyCache.activateBoundary(authoredKey);
        this.sectionRailLiveHierarchyCache.suspendInactive(authoredKey);
        this.pendingAuthoredSectionCardBinds.clear();
        this.pendingAuthoredSectionCardBindOrder.length = 0;
        this.activeSectionBindQueueActive = false;
        this.fulfilledAuthoredSectionCardBinds.clear();
        this.object3d.userData.jamosXRActiveSectionResourceBoundary = sectionKey;
        this.object3d.userData.jamosXRSectionResourceBoundaryRevision = this.sectionBoundaryRevision;
    }
    authoredBindKey(sectionKey, index) {
        return `${normalizeRouteKey(sectionKey) || 'home'}:${Math.max(0, Math.trunc(index))}`;
    }
    removePendingAuthoredSectionCardBindKey(key) {
        const at = this.pendingAuthoredSectionCardBindOrder.indexOf(key);
        if (at >= 0)
            this.pendingAuthoredSectionCardBindOrder.splice(at, 1);
        if (this.pendingAuthoredSectionCardBinds.size === 0 || this.pendingAuthoredSectionCardBindOrder.length === 0)
            this.activeSectionBindQueueActive = false;
    }
    insertPendingAuthoredSectionCardBindKey(key, entry) {
        if (this.pendingAuthoredSectionCardBindOrder.includes(key))
            return;
        let insertAt = this.pendingAuthoredSectionCardBindOrder.length;
        for (let i = 0; i < this.pendingAuthoredSectionCardBindOrder.length; i++) {
            const other = this.pendingAuthoredSectionCardBinds.get(this.pendingAuthoredSectionCardBindOrder[i]);
            if (!other)
                continue;
            const sectionCompare = normalizeRouteKey(entry.sectionKey).localeCompare(normalizeRouteKey(other.sectionKey));
            if (sectionCompare < 0 || (sectionCompare === 0 && (entry.index < other.index || (entry.index === other.index && entry.requestedAt < other.requestedAt)))) {
                insertAt = i;
                break;
            }
        }
        this.pendingAuthoredSectionCardBindOrder.splice(insertAt, 0, key);
        this.activeSectionBindQueueActive = true;
    }
    isProgressiveProjectsAuthoredBindingActive(_sectionKey) {
        // PASS69.130: the ten Projects shells are a small, shared-resource authored
        // rail and mount atomically. Progressive work is reserved for the singleton
        // active visual payload and genuinely separate accessories.
        return false;
    }
    shouldBindAuthoredCardImmediately(_sectionKey, _index, _radius = PROJECTS_ENTRY_INITIAL_AUTHORED_BIND_RADIUS) {
        return true;
    }
    placeSectionTextAuthorityInFrontOfAuthoredShell(sectionKey, index, mount, authoredRoot, textGlassSurface, textGlassSurfaceMatchCount, source) {
        if (normalizeRouteKey(sectionKey) === 'projects')
            return;
        const runtimeRoot = mount.parent;
        const textRoot = mount.userData.jamosXRSectionTextAuthorityRoot;
        if (!runtimeRoot || !textRoot)
            return;
        const exactGlassAnchor = textGlassSurfaceMatchCount === 1
            ? resolveXRSectionTextGlassSurfaceAnchor(textGlassSurface, runtimeRoot)
            : null;
        const authoredBox = exactGlassAnchor ? null : computeObjectBoxInLocalSpace(authoredRoot, runtimeRoot);
        const authoredFrontZ = exactGlassAnchor?.glassSurfaceZ
            ?? (authoredBox && Number.isFinite(authoredBox.max.z) ? authoredBox.max.z : null);
        const frontZ = exactGlassAnchor?.textSurfaceZ ?? Math.max(XR_SECTION_TEXT_FALLBACK_FRONT_Z, authoredFrontZ == null
            ? XR_SECTION_TEXT_FALLBACK_FRONT_Z
            : authoredFrontZ + XR_SECTION_TEXT_FRONT_CLEARANCE);
        textRoot.position.z = frontZ;
        textRoot.visible = true;
        textRoot.userData.jamosXRSectionTextAuthority = exactGlassAnchor
            ? 'PASS69.207-exact-authored-front-glass-surface-one-time-placement'
            : 'PASS69.131-authored-shell-front-derived-one-time-placement';
        textRoot.userData.jamosXRSectionTextSection = normalizeRouteKey(sectionKey);
        textRoot.userData.jamosXRSectionTextCardIndex = index;
        textRoot.userData.jamosXRSectionTextFrontZ = Number(frontZ.toFixed(5));
        textRoot.userData.jamosXRSectionTextAuthoredFrontZ = authoredFrontZ == null ? null : Number(authoredFrontZ.toFixed(5));
        textRoot.userData.jamosXRSectionTextFrontClearance = exactGlassAnchor ? XR_SECTION_TEXT_GLASS_SURFACE_EPSILON_Z : XR_SECTION_TEXT_FRONT_CLEARANCE;
        textRoot.userData.jamosXRSectionTextGlassSurfaceName = exactGlassAnchor ? XR_SECTION_TEXT_GLASS_SURFACE_NAME : null;
        textRoot.userData.jamosXRSectionTextGlassSurfaceMatchCount = textGlassSurfaceMatchCount;
        textRoot.userData.jamosXRSectionTextPlacementSource = source;
        runtimeRoot.userData.jamosXRSectionTextPresentation = {
            authority: exactGlassAnchor
                ? 'PASS69.207-exact-authored-glass-anchor-master-elevation-preserved'
                : 'PASS69.131-single-shared-non-project-section-text-authority',
            sectionKey: normalizeRouteKey(sectionKey),
            index,
            authoredFrontZ: textRoot.userData.jamosXRSectionTextAuthoredFrontZ,
            textFrontZ: textRoot.userData.jamosXRSectionTextFrontZ,
            exactGlassSurface: exactGlassAnchor !== null,
            glassSurfaceMatchCount: textGlassSurfaceMatchCount,
            visible: true,
            source,
        };
        this.cardSpotlightTextExtrusionPresenter.notifyCardSurfaceCommitted(sectionKey, index, exactGlassAnchor ? `${source}:exact-glass-surface` : `${source}:authored-shell-fallback`);
    }
    bindAuthoredSectionCardNow(sectionKey, index, mount, renderOrder, source) {
        const authoredKey = resolveImmersiveSectionRailLiveKey(sectionKey);
        const key = this.authoredBindKey(sectionKey, index);
        const authoredRecord = this.sectionRailLiveHierarchyCache.bindCardRootToGeneratedMount(authoredKey, index, mount, {
            renderOrder,
            source,
            fitWidth: this.frameWidth(),
            fitHeight: this.frameHeight(),
        });
        if (authoredRecord) {
            this.pendingAuthoredSectionCardBinds.delete(key);
            this.removePendingAuthoredSectionCardBindKey(key);
            this.fulfilledAuthoredSectionCardBinds.add(key);
            this.sectionBoundaryRevision++;
            this.markLayoutDirty('authored-card-bind-complete:' + key);
            mount.visible = true;
            mount.userData.jamosXRProgressiveAuthoredBindState = 'bound';
            mount.userData.jamosXRProgressiveAuthoredBindReason = source;
            this.placeSectionTextAuthorityInFrontOfAuthoredShell(sectionKey, index, mount, authoredRecord.authoredRoot, authoredRecord.textGlassSurface, authoredRecord.textGlassSurfaceMatchCount, source);
            this.aquaGlassAuthority?.registerCardRoot?.(authoredRecord.authoredRoot, { sectionKey, index, source });
            this.accessibilityAccentAuthority?.registerImmersiveCardRoot?.(authoredRecord.authoredRoot, { sectionKey, index, source });
            this.object3d.userData.jamosXRPass6998ProjectsProgressiveAuthoredBinding = {
                policy: 'spotlit-neighborhood-first-remaining-card-roots-streamed-after-settle',
                lastBound: key,
                pending: this.pendingAuthoredSectionCardBinds.size,
                fulfilled: this.fulfilledAuthoredSectionCardBinds.size,
                sectionKey,
            };
            return authoredRecord;
        }
        return null;
    }
    queueAuthoredSectionCardBind(sectionKey, index, mount, renderOrder, source) {
        const key = this.authoredBindKey(sectionKey, index);
        if (this.fulfilledAuthoredSectionCardBinds.has(key))
            return;
        mount.visible = false;
        mount.userData.jamosXRProgressiveAuthoredBindState = 'deferred';
        mount.userData.jamosXRProgressiveAuthoredBindReason = source;
        const entry = {
            sectionKey,
            authoredKey: resolveImmersiveSectionRailLiveKey(sectionKey),
            index,
            mount,
            renderOrder,
            source,
            requestedAt: (() => { try {
                return performance.now();
            }
            catch {
                return Date.now();
            } })(),
        };
        this.pendingAuthoredSectionCardBinds.set(key, entry);
        this.insertPendingAuthoredSectionCardBindKey(key, entry);
        this.object3d.userData.jamosXRPass6998ProjectsProgressiveAuthoredBinding = {
            policy: 'spotlit-neighborhood-first-remaining-card-roots-streamed-after-settle',
            queued: key,
            pending: this.pendingAuthoredSectionCardBinds.size,
            fulfilled: this.fulfilledAuthoredSectionCardBinds.size,
            sectionKey,
        };
    }
    requestAuthoredSectionCardBind(sectionKey, index, mount, renderOrder, source, force = false) {
        const key = this.authoredBindKey(sectionKey, index);
        if (this.fulfilledAuthoredSectionCardBinds.has(key) && mount.children.length > 0)
            return null;
        if (force || this.shouldBindAuthoredCardImmediately(sectionKey, index)) {
            const bound = this.bindAuthoredSectionCardNow(sectionKey, index, mount, renderOrder, source);
            if (bound)
                return bound;
        }
        this.queueAuthoredSectionCardBind(sectionKey, index, mount, renderOrder, source);
        return null;
    }
    bindAuthoredNeighborhoodForActiveIndex(sectionKey = this.currentSectionId, activeIndex = this.getActiveIndex(), reason = 'active-neighborhood') {
        if (!this.isProgressiveProjectsAuthoredBindingActive(sectionKey))
            return;
        const radius = PROJECTS_ENTRY_NAVIGATION_AUTHORED_BIND_RADIUS;
        const generatedKey = this.resolveGeneratedSectionRecordKey(sectionKey);
        const record = this.sectionGeneratedComponentRecords.get(generatedKey);
        if (!record || record.disposed)
            return;
        for (let i = Math.max(0, activeIndex - radius); i <= Math.min(this.items.length - 1, activeIndex + radius); i++) {
            const generated = record.componentsByIndex.get(i);
            if (!generated)
                continue;
            this.requestAuthoredSectionCardBind(sectionKey, i, generated.authoredMount, this.opts.renderOrderBase + 3, `${reason}:priority-neighborhood`, true);
        }
    }
    processPendingAuthoredSectionCardBinds(reason = 'progressive-bind-update', budget = PROJECTS_ENTRY_SETTLED_BIND_BUDGET_PER_FRAME) {
        if (!this.activeSectionBindQueueActive || this.pendingAuthoredSectionCardBinds.size === 0 || budget <= 0)
            return;
        const activeSection = normalizeRouteKey(this.activeRouteKey || this.currentSectionId || 'home');
        const activeIndex = this.getActiveIndex();
        let processed = 0;
        for (let cursor = 0; cursor < this.pendingAuthoredSectionCardBindOrder.length && processed < budget;) {
            const key = this.pendingAuthoredSectionCardBindOrder[cursor];
            const entry = this.pendingAuthoredSectionCardBinds.get(key);
            if (!entry || this.fulfilledAuthoredSectionCardBinds.has(key)) {
                this.pendingAuthoredSectionCardBinds.delete(key);
                this.pendingAuthoredSectionCardBindOrder.splice(cursor, 1);
                continue;
            }
            if (normalizeRouteKey(entry.sectionKey) !== activeSection) {
                cursor++;
                continue;
            }
            const bound = this.bindAuthoredSectionCardNow(entry.sectionKey, entry.index, entry.mount, entry.renderOrder, `${reason}:budget-${processed + 1}`);
            if (bound)
                processed++;
            else
                cursor++;
        }
        if (this.pendingAuthoredSectionCardBinds.size === 0 || this.pendingAuthoredSectionCardBindOrder.length === 0)
            this.activeSectionBindQueueActive = false;
        const now = (() => { try {
            return performance.now();
        }
        catch {
            return Date.now();
        } })();
        if (processed > 0 || (this.areHotpathDiagnosticsEnabled() && now - this.lastProgressiveAuthoredBindReportAt > 500)) {
            this.lastProgressiveAuthoredBindReportAt = now;
            this.object3d.userData.jamosXRPass6998ProjectsProgressiveAuthoredBinding = {
                policy: 'PASS69.111-event-presented-active-section-queue-budgeted-only-while-work-exists',
                reason,
                processed,
                pending: this.pendingAuthoredSectionCardBinds.size,
                fulfilled: this.fulfilledAuthoredSectionCardBinds.size,
                activeSection,
                activeIndex,
            };
        }
    }
    ensureGeneratedSectionRecord(sectionKey, signature) {
        const recordKey = this.resolveGeneratedSectionRecordKey(sectionKey, signature);
        const existing = this.sectionGeneratedComponentRecords.get(recordKey);
        if (existing && !existing.disposed)
            return existing;
        const record = {
            sectionKey,
            signature,
            componentsByIndex: new Map(),
            manufactured: false,
            disposed: false,
            revision: 1,
        };
        this.sectionGeneratedComponentRecords.set(recordKey, record);
        return record;
    }
    manufactureGeneratedSectionCardComponent(record, sectionKey, index, item) {
        const existing = record.componentsByIndex.get(index);
        if (existing)
            return existing;
        if (!item || item.hidden)
            return null;
        const runtime = this.manufactureGeneratedCardSupportForSectionCardOnce(index, item, sectionKey);
        const authoredMount = new THREE.Group();
        authoredMount.name = `${runtime.root.name}_AuthoredLiveHierarchyMount`;
        authoredMount.userData.jamosXRAuthoredLiveHierarchyMount = true;
        authoredMount.userData.jamosXRSectionResourceBoundary = sectionKey;
        authoredMount.userData.pass6996AuthoredMountOwner = 'section-generated-component-manufacturer';
        authoredMount.position.z = -0.012;
        authoredMount.userData.jamosXRSectionTextAuthorityRoot = runtime.textRoot;
        runtime.root.add(authoredMount);
        // Keep the section-owned text authority as the final direct child. This is
        // not a sorting crutch—the planes are also physically in front—but it makes
        // authored hierarchy/debug inspection deterministic.
        runtime.root.add(runtime.textRoot);
        runtime.root.userData.jamosXRSectionGeneratedRuntimeRoot = true;
        runtime.root.userData.jamosXRSectionGeneratedManufacturingAuthority = 'PASS69.121-budgeted-section-preparation-one-card-at-a-time';
        runtime.root.userData.jamosXRSectionResourceBoundary = sectionKey;
        runtime.root.userData.pass6996BuildCardManufacturingRemoved = true;
        const generated = {
            index,
            runtime,
            root: runtime.root,
            authoredMount,
            textRoot: runtime.textRoot,
            hitPlane: runtime.hitPlane,
            title: runtime.title,
            sub: runtime.sub,
            desc: runtime.desc,
            media: runtime.media,
            opacityMaterials: runtime.opacityMaterials,
        };
        record.componentsByIndex.set(index, generated);
        record.revision++;
        return generated;
    }
    buildCard(index, item) {
        const sectionKey = this.resolveActiveSectionBoundaryKey();
        this.activateSectionResourceBoundary(sectionKey);
        const signature = this.itemSignature || this.makeItemsSignature(this.items, this.layout);
        const generatedRecord = this.ensureGeneratedSectionRecord(sectionKey, signature);
        const generated = generatedRecord.componentsByIndex.get(index)
            ?? this.manufactureGeneratedSectionCardComponent(generatedRecord, sectionKey, index, item);
        if (!generated)
            throw new Error(`Missing generated card components for ${sectionKey}:${index}`);
        const runtime = generated.runtime;
        const homeId = sectionKey === 'home' ? resolveHomeCardIdentity(item) : null;
        homeId && (() => {
            runtime.homeVisual ??= new HomeCardGraphicSlot(homeId, runtime.root, runtime.media, homeCardPreferences,
                () => this.currentSectionId === 'home' && this.opts.requestFiniteFrameWork('home-card-graphic-state'));
            this.homeGraphicSlots.add(runtime.homeVisual);
        })();
        runtime.index = index;
        runtime.item = item;
        runtime.target = { x: 0, y: 0, z: 0, ry: 0, scale: 1, opacity: 1 };
        runtime.root.userData.item = item;
        runtime.root.userData.jamosXRBuildCardRole = 'binder-only-authored-root-plus-cached-section-generated-support';
        runtime.root.userData.jamosXRSectionResourceBoundary = sectionKey;
        runtime.hitPlane.userData.item = item;
        runtime.hitPlane.userData.cardIndex = index;
        if (runtime.media) {
            runtime.media.userData.item = item;
            runtime.media.userData.cardIndex = index;
        }
        this.exitingCards = this.exitingCards.filter((entry) => entry.card.root !== runtime.root);
        if (runtime.root.parent)
            runtime.root.parent.remove(runtime.root);
        runtime.root.visible = true;
        if (!this.hitObjects.includes(runtime.hitPlane))
            this.hitObjects.push(runtime.hitPlane);
        if (runtime.media && !this.hitObjects.includes(runtime.media))
            this.hitObjects.push(runtime.media);
        const authoredRecord = this.requestAuthoredSectionCardBind(sectionKey, index, generated.authoredMount, this.opts.renderOrderBase + 3, 'buildCard-progressive-binder');
        generated.mountedToCardName = authoredRecord?.name ?? `${sectionKey}:${index}:pending-progressive-authored-glb`;
        generated.authoredMount.userData.jamosXRBuildCardBinding = 'direct-live-authored-card-root-no-static-shell-instance';
        generated.authoredMount.userData.jamosXRBuildCardBoundIndex = index;
        generated.authoredMount.userData.jamosXRBuildCardBoundSection = sectionKey;
        this.cardSpotlightTextExtrusionPresenter.bindCard({
            sectionKey,
            index,
            itemId: String(item.id ?? `${sectionKey}-${index}`),
            itemLabel: String(item.label ?? ''),
            cardRoot: runtime.root,
            textRoot: runtime.textRoot,
            titleTarget: runtime.title,
            subtitleTarget: runtime.sub,
            requestFiniteFrameWork: (workReason) => this.opts.requestFiniteFrameWork(workReason),
        });
        return runtime;
    }
    manufactureGeneratedCardSupportForSectionCardOnce(index, item, sectionKey = this.resolveActiveSectionBoundaryKey()) {
        const fw = this.frameWidth();
        const fh = this.frameHeight();
        const root = new THREE.Group();
        root.name = `ImmersiveCardRailXR_Card_${index}_${item.label}`;
        root.userData = { immersiveCardRailXR: true, cardIndex: index, hitKind: "card", item };
        const gridSpotlightAnchor = new THREE.Object3D();
        gridSpotlightAnchor.name = `${root.name}_GridSpotlightAnchor`;
        gridSpotlightAnchor.position.set(0, -fh * 0.5 - this.opts.gridSpotlightVerticalGap, this.opts.gridSpotlightForwardOffset);
        gridSpotlightAnchor.userData.jamosXRGridSpotlightAnchorAuthority = 'PASS69.169-card-local-under-anchor-no-per-frame-bounds';
        root.add(gridSpotlightAnchor);
        const routeCardProfile = resolveXRSectionScaleProfileForRoute(item, sectionKey);
        const routeCardDimensionFamily = resolveRouteCardDimensionFamily(routeCardProfile);
        markXRRouteCardAuthority(root, routeCardProfile, "section-generated-card-support-manufacturer");
        root.userData.jamosXRRouteCardDimensionFamily = routeCardDimensionFamily;
        // This full-card plane is input geometry only. On additive XR displays even
        // a nominal 0.001 alpha rectangle can become a visible square glow layer.
        // Keep the mesh raycastable, but guarantee that it writes no pixels so the
        // authored rounded glass shell remains the only camera-visible panel.
        const hitMat = this.trackMaterial(new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            depthWrite: false,
            depthTest: false,
            colorWrite: false,
            toneMapped: false,
        }));
        const hitPlane = new THREE.Mesh(this.trackGeometry(new THREE.PlaneGeometry(fw, fh)), hitMat);
        hitPlane.name = `${root.name}_Hit`;
        hitPlane.position.z = 0.075;
        hitPlane.userData = {
            immersiveCardRailXR: true,
            cardIndex: index,
            hitKind: 'card',
            item,
            jamosXRSectionGeneratedHitPlane: true,
            jamosXRInputOnlyHitTarget: true,
            jamosXRNoRenderedPixels: true,
            jamosXRHoverGlowExclude: true,
            jamosXRInputActive: true,
            ignoreXRRaycast: false,
            jamosXRGeneratedHitPlaneVisualAuthority: 'PASS69.216-zero-pixel-input-only-rounded-shell-front-authority',
        };
        root.add(hitPlane);
        this.hitObjects.push(hitPlane);
        root.userData.pass6996StaticShellVisualAuthorityRemoved = true;
        // PASS69.93: authored section GLB live roots are bound by buildCard() after
        // the generated support component set is retrieved/manufactured once per section.
        const projectCard = isProjectsRouteItem(item);
        const projectsSectionTextLayout = isActiveProjectsRouteKey(sectionKey) && projectCard;
        const sectionTextCentered = !projectsSectionTextLayout;
        const skillsFullCopy = normalizeRouteKey(sectionKey) === 'skills';
        // The authored section GLBs are shell/control hierarchies, not text databases.
        // Every non-Projects section therefore receives its route-owned generated
        // title/subtitle/description surfaces. Projects keeps its specialized title
        // and poster-only composition.
        const manufactureFullInterior = !projectsSectionTextLayout;
        // PASS69.163: Projects cards retain one static card-owned identity title above
        // the authored shell. This is not an animated typing authority. The retired
        // spotlight title/subtitle/description payload remains removed.
        const manufactureRichTitle = true;
        const textData = resolveXRSectionCardTextData(item);
        const textRoot = new THREE.Group();
        textRoot.name = `${root.name}_SectionTextAuthority`;
        textRoot.position.z = projectsSectionTextLayout ? 0 : XR_SECTION_TEXT_FALLBACK_FRONT_Z;
        textRoot.renderOrder = this.opts.renderOrderBase + XR_SECTION_TEXT_RENDER_ORDER_OFFSET;
        textRoot.userData.jamosXRSectionTextAuthority = projectsSectionTextLayout
            ? 'projects-authored-card-title-no-generated-text-layer'
            : 'PASS69.131-single-shared-non-project-section-text-authority';
        textRoot.userData.jamosXRSectionTextSection = normalizeRouteKey(sectionKey);
        textRoot.userData.jamosXRSectionTextCardIndex = index;
        textRoot.userData.jamosXRSectionTextData = {
            title: textData.title,
            subtitle: textData.subtitle,
            description: textData.description,
        };
        textRoot.visible = true;
        root.add(textRoot);
        root.userData.jamosXRPass69121GeneratedInteriorPolicy = projectsSectionTextLayout
            ? 'projects-authored-shell-plus-one-static-card-title-active-spotlight-singleton-owns-poster-and-new-mesh-text-systems'
            : 'authored-section-shell-plus-route-owned-generated-title-subtitle-description';
        root.userData.jamosXRCardInteriorTextLayoutAuthority = sectionTextCentered
            ? 'non-project-section-card-title-header-and-body-centered'
            : 'projects-section-custom-text-layout-exempt';
        root.userData.jamosXRCardInteriorTextLayoutProjectsExempt = projectsSectionTextLayout;
        let title;
        if (textData.title && manufactureRichTitle) {
            // Non-Projects generated card support retains its existing static text path.
            const titleTextureWidth = projectsSectionTextLayout ? 384 : 1024;
            const titleTextureHeight = projectsSectionTextLayout ? 96 : 256;
            const titleTex = makeTextTexture(textData.title, {
                width: titleTextureWidth,
                height: titleTextureHeight,
                fontPx: projectsSectionTextLayout ? 42 : 96,
                weight: 800,
                color: this.opts.textColor,
                glowColor: this.opts.glowColor,
                maxWidthPx: projectsSectionTextLayout ? 340 : 820,
                clampLines: skillsFullCopy ? 2 : 1,
                overflowMode: 'fit',
                minFontPx: skillsFullCopy ? 56 : 28,
                align: sectionTextCentered ? "center" : "left",
                anisotropy: this.opts.textureAnisotropy,
            });
            this.runtimeTextures.add(titleTex);
            const titleMat = this.trackMaterial(new THREE.MeshBasicMaterial({ map: titleTex, transparent: true, opacity: projectsSectionTextLayout ? 0.82 : 1, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide }));
            titleMat.forceSinglePass = true;
            titleMat.userData.jamosXRTransparentSinglePassCertification = 'PASS69.509-generated-card-title-explicit-PlaneGeometry';
            const titleW = this.opts.cardWidth * (projectsSectionTextLayout ? 0.70 : 0.78);
            const titleH = titleW * (titleTextureHeight / titleTextureWidth);
            title = new THREE.Mesh(this.trackGeometry(new THREE.PlaneGeometry(titleW, titleH)), titleMat);
            title.userData.jamosXRProjectsPassiveStaticTitle = projectsSectionTextLayout;
            if (projectsSectionTextLayout) {
                title.userData.jamosXRProjectTitleOwner = 'projects-card-composition';
                title.userData.jamosXRProjectTitlePlacement = 'above-card-top-edge-outside-card-not-video-screen';
                title.userData.jamosXRProjectTitleSectionKey = normalizeRouteKey(sectionKey);
                title.userData.jamosXRProjectTitleCardIndex = index;
                title.userData.jamosXRProjectTitleItemId = String(item.id ?? item.label ?? index);
                title.userData.jamosXRProjectTitleAnimatedTyping = false;
                title.userData.jamosXRProjectTitleSingletonPerCard = true;
            }
        }
        else {
            // A deterministic tiny title mesh keeps the runtime contract intact
            // without manufacturing a canvas for malformed/empty labels.
            const titleMat = this.trackMaterial(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false, colorWrite: false, toneMapped: false, side: THREE.DoubleSide }));
            title = new THREE.Mesh(this.trackGeometry(new THREE.PlaneGeometry(0.001, 0.001)), titleMat);
        }
        title.name = `${root.name}_Title`;
        title.position.set(sectionTextCentered ? 0 : this.opts.cardWidth * 0.20, 0.46, projectsSectionTextLayout ? 0.04 : 0.003);
        title.userData.jamosXRCardTextLayoutAuthority = sectionTextCentered
            ? 'non-project-card-title-center-header'
            : 'projects-card-text-layout-preserved';
        title.userData.jamosXRTextMaterialAuthority = 'unlit-tone-mapped-off-depth-tested-card-local';
        title.frustumCulled = false;
        textRoot.add(title);
        let sub;
        if (manufactureFullInterior && textData.subtitle) {
            const subTex = makeTextTexture(textData.subtitle, {
                width: 1024,
                height: 192,
                fontPx: 64,
                weight: 700,
                color: this.opts.subTextColor,
                glowColor: this.opts.glowColor,
                maxWidthPx: 860,
                clampLines: skillsFullCopy ? 2 : 1,
                overflowMode: 'fit',
                minFontPx: skillsFullCopy ? 38 : 22,
                align: sectionTextCentered ? "center" : "left",
                anisotropy: this.opts.textureAnisotropy,
            });
            this.runtimeTextures.add(subTex);
            const subMat = this.trackMaterial(new THREE.MeshBasicMaterial({ map: subTex, transparent: true, opacity: 1, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide }));
            subMat.forceSinglePass = true;
            subMat.userData.jamosXRTransparentSinglePassCertification = 'PASS69.509-generated-card-subtitle-explicit-PlaneGeometry';
            const subW = this.opts.cardWidth * 0.82;
            const subH = subW * (192 / 1024);
            sub = new THREE.Mesh(this.trackGeometry(new THREE.PlaneGeometry(subW, subH)), subMat);
            sub.name = `${root.name}_Sub`;
            sub.position.set(sectionTextCentered ? 0 : this.opts.cardWidth * 0.22, 0.08, 0.004);
            sub.userData.jamosXRCardTextLayoutAuthority = sectionTextCentered
                ? 'non-project-card-subtitle-centered-under-title'
                : 'projects-card-text-layout-preserved';
            sub.userData.jamosXRTextMaterialAuthority = 'unlit-tone-mapped-off-depth-tested-card-local';
            sub.frustumCulled = false;
            textRoot.add(sub);
        }
        let desc;
        if (manufactureFullInterior && textData.description) {
            const compactText = normalizeRouteKey(sectionKey) === 'about';
            const fullSkillsDescription = requiresXRSkillsFullDescription(sectionKey, textData.title);
            // PASS69.230: Skills-only full-copy policy. The authored Skills title,
            // subtitle, and description are wrapped/fitted without renderer-generated
            // ellipses. Bullets and literal punctuation in source data are preserved.
            const descriptionTextureHeight = fullSkillsDescription ? 384 : (compactText ? 360 : 320);
            const descTex = makeTextTexture(textData.description, {
                width: 1024,
                height: descriptionTextureHeight,
                fontPx: compactText ? 38 : (fullSkillsDescription ? 40 : 48),
                weight: 650,
                color: this.opts.subTextColor,
                glowColor: this.opts.glowColor,
                maxWidthPx: compactText ? 820 : (fullSkillsDescription ? 900 : 880),
                clampLines: compactText ? 4 : (fullSkillsDescription ? 6 : 3),
                lineHeight: compactText ? 46 : (fullSkillsDescription ? 44 : 60),
                overflowMode: 'fit',
                minFontPx: fullSkillsDescription ? 24 : 18,
                align: sectionTextCentered ? "center" : "left",
                anisotropy: this.opts.textureAnisotropy,
            });
            this.runtimeTextures.add(descTex);
            const descMat = this.trackMaterial(new THREE.MeshBasicMaterial({ map: descTex, transparent: true, opacity: 0.0, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide }));
            descMat.forceSinglePass = true;
            descMat.userData.jamosXRTransparentSinglePassCertification = 'PASS69.509-generated-card-description-explicit-PlaneGeometry';
            const descW = this.opts.cardWidth * 0.86;
            const descH = descW * (descriptionTextureHeight / 1024);
            desc = new THREE.Mesh(this.trackGeometry(new THREE.PlaneGeometry(descW, descH)), descMat);
            desc.name = `${root.name}_Desc`;
            desc.position.set(sectionTextCentered ? 0 : this.opts.cardWidth * 0.09, -0.60, 0.005);
            desc.userData.jamosXRCardTextLayoutAuthority = sectionTextCentered
                ? 'non-project-card-description-centered-under-title-stack'
                : 'projects-card-text-layout-preserved';
            desc.userData.jamosXRTextMaterialAuthority = 'unlit-tone-mapped-off-depth-tested-card-local';
            desc.userData.jamosXRSkillsFullDescription = fullSkillsDescription;
            desc.userData.jamosXRSkillsDescriptionEllipsisAllowed = false;
            desc.userData.jamosXRDescriptionEllipsisAllowed = false;
            desc.userData.jamosXRDescriptionFullCopyAuthority = fullSkillsDescription
                ? 'PASS69.230-XR-Skills-only-full-copy-without-generated-ellipsis'
                : 'PASS69.330-all-generated-XR-card-text-full-copy-without-ellipsis';
            desc.frustumCulled = false;
            textRoot.add(desc);
        }
        // Advanced mode uses additive duplicates instead of a fullscreen blur.
        // They are non-interactive and remain hidden while the selected presenter
        // is Basic or the Advanced presenter is settled.
        const routeTextBlurMeshes = [];
        for (const source of [title, sub, desc].filter(Boolean)) {
            const blurMaterial = this.trackMaterial(source.material.clone());
            blurMaterial.transparent = true;
            blurMaterial.opacity = 0;
            blurMaterial.depthWrite = false;
            blurMaterial.depthTest = false;
            blurMaterial.toneMapped = false;
            blurMaterial.blending = THREE.AdditiveBlending;
            blurMaterial.color.set(this.opts.glowColor);
            const blur = new THREE.Mesh(this.trackGeometry(source.geometry.clone()), blurMaterial);
            blur.name = `${source.name}_AdvancedRoutePS2Blur`;
            blur.visible = false;
            blur.frustumCulled = false;
            blur.userData.jamosXRAdvancedRouteTextBlur = true;
            blur.userData.ignoreXRRaycast = true;
            blur.raycast = () => undefined;
            textRoot.add(blur);
            routeTextBlurMeshes.push(blur);
        }
        sharedXRImmersiveCardRailTextOcclusionAuthority.bindTextSubtree(textRoot, 'generated-2d-card-text', `${normalizeRouteKey(sectionKey)}:${index}:generated-card-text-committed`);
        root.userData.jamosXRImmersiveCardRailTextOcclusion = sharedXRImmersiveCardRailTextOcclusionAuthority.getReport();
        root.userData.jamosXRSectionTextGenerationState = {
            authority: projectsSectionTextLayout
                ? 'projects-one-static-card-title-plus-PASS69.163-independent-folder-blackbox-mesh-conductors'
                : 'PASS69.131-shared-XR-generated-title-subtitle-description-authority',
            sectionKey: normalizeRouteKey(sectionKey),
            index,
            titleGenerated: !!textData.title,
            subtitleGenerated: manufactureFullInterior && !!textData.subtitle,
            descriptionGenerated: manufactureFullInterior && !!textData.description,
            generatedTextIsGLBMeshText: false,
            source: projectsSectionTextLayout
                ? 'authored-projects-card-static-title-and-PASS69.163-repaired-mesh-glyph-conductors-no-animated-canvas-text'
                : 'OffscreenCanvas-to-CanvasTexture-card-local-XR-text',
        };
        let media;
        // PASS69.130: no per-card Projects poster/media allocation. The single
        // spotlit payload resolves and owns the only active poster/video surface.
        const mediaTexture = manufactureFullInterior ? this.resolveMediaTexture(item) : null;
        if (mediaTexture) {
            const aspect = finite(item.mediaAspect ?? item.video?.aspect, 16 / 9);
            const mediaW = this.opts.cardWidth * 0.42;
            const mediaH = mediaW / Math.max(0.1, aspect);
            const mediaUniforms = THREE.UniformsUtils.clone(ROUNDED_MEDIA_SHADER.uniforms);
            mediaUniforms.map.value = mediaTexture;
            mediaUniforms.opacity.value = 1;
            mediaUniforms.radius.value = 0.18;
            const mediaMat = this.trackMaterial(new THREE.ShaderMaterial({
                uniforms: mediaUniforms,
                vertexShader: ROUNDED_MEDIA_SHADER.vertexShader,
                fragmentShader: ROUNDED_MEDIA_SHADER.fragmentShader,
                transparent: true,
                depthWrite: true,
                depthTest: true,
            }));
            media = new THREE.Mesh(this.trackGeometry(new THREE.PlaneGeometry(mediaW, mediaH)), mediaMat);
            media.name = `${root.name}_Media`;
            media.position.set(this.opts.cardWidth * 0.43, -0.16, 0.045);
            media.userData = { immersiveCardRailXR: true, cardIndex: index, hitKind: "media", item };
            const homeProjectsPreviewGate = !!(item?.payload?.homeProjectsPreviewGate ?? item?.userData?.payload?.homeProjectsPreviewGate);
            if (homeProjectsPreviewGate) {
                const previewW = this.opts.cardWidth * 0.56;
                const previewH = previewW / Math.max(0.1, aspect);
                media.geometry.dispose();
                media.geometry = this.trackGeometry(new THREE.PlaneGeometry(previewW, previewH));
                media.position.set(0, -0.28, 0.056);
                media.userData.jamosXRHomeProjectsPreviewGate = true;
                media.userData.jamosXRHomeProjectsPreviewPlacement = 'fitted-below-projects-title-on-home-card-not-backdrop';
                media.userData.jamosXRHomeProjectsPreviewClamp = {
                    width: Number(previewW.toFixed(4)),
                    height: Number(previewH.toFixed(4)),
                    aspect: Number(aspect.toFixed(4)),
                    policy: 'home-card-local-media-plane-below-projects-text',
                };
            }
            root.add(media);
            this.hitObjects.push(media);
        }
        const opacityMaterials = [hitMat, title.material];
        if (sub)
            opacityMaterials.push(sub.material);
        if (desc)
            opacityMaterials.push(desc.material);
        if (media)
            opacityMaterials.push(media.material);
        let projectBlackbox;
        if (projectCard) {
            const projectMoreCard = isProjectsMoreRouteItem(item);
            const authoredProjectsRoute = isProjectsCardShellRouteItem(item, sectionKey);
            root.userData.jamosXRProjectsRendererAuthority = authoredProjectsRoute
                ? 'ProjectsLiveHierarchyDirectCardRoot_SpotlitDockFolderShared'
                : 'ProjectsVirtualizedPosterRail';
            root.userData.jamosXRProjectsNoLegacyActions = true;
            root.userData.jamosXRProjectsNoEmptyCardVisual = true;
            root.userData.jamosXRProjectsMoreCard = projectMoreCard;
            root.userData.jamosXRProjectsMiniatureCardVisualSpawnAllowed = false;
            root.userData.jamosXRProjectsTitleOwner = projectsSectionTextLayout
                ? 'projects-card-composition'
                : 'rail-card-title';
            root.userData.jamosXRProjectsStaticTitleCount = projectsSectionTextLayout ? 1 : 0;
            root.userData.jamosXRProjectsStaticTitleAnimatedTyping = false;
            root.userData.jamosXRSectionCardComposition = resolveXRSectionCardComposition(item, sectionKey);
            root.userData.jamosXRProjectsCardComposition = authoredProjectsRoute
                ? 'live-hierarchy-projects-card-root-clamped-poster-no-blackbox-no-dock-no-folder'
                : 'standard-section-card';
            if (authoredProjectsRoute) {
                title.visible = true;
                title.position.set(0, fh * 0.5 + 0.20, 0.065);
                title.userData.jamosXRProjectsTitleAuthority = 'card-local-title-above-actual-project-card';
                if (sub)
                    sub.visible = false;
                if (desc)
                    desc.visible = false;
                if (media) {
                    this.resizeProjectsPosterVideoScreen(media, item, root, 'create-authored-projects-card');
                    media.userData.jamosXRProjectsPosterScreenOnlyPass = 'PASS69.120';
                    root.userData.jamosXRProjectsPosterVideoExpandedBasePose = media.userData.jamosXRProjectsPosterScreenExpandedBasePose;
                    root.userData.jamosXRProjectsPosterVideoScreenSizing = media.userData.jamosXRProjectsPosterClamp;
                    root.userData.jamosXRProjectsPosterVideoBasePoseReady = true;
                }
                projectBlackbox = undefined;
                root.userData.jamosXRProjectsBlackPreviewBoxRemoved = true;
                root.userData.jamosXRProjectsBlackPreviewBoxPolicy = 'no-generated-black-screen-no-creased-overlay-poster-is-card-local';
                root.userData.jamosXRProjectsMiniatureGeneratedCardVisualRemoved = true;
                root.userData.jamosXRProjectsVisualAuthority = 'project-card-shell-clamped-poster-no-blackbox-no-title-no-dock-no-folder';
                root.userData.jamosXRProjectsSpotlitSharedComponents = 'dock-and-folder-reparent-to-current-spotlit-project-card';
            }
            else {
                title.visible = true;
                if (sub)
                    sub.visible = true;
                if (desc)
                    desc.visible = !projectMoreCard;
                if (media)
                    media.visible = !projectMoreCard;
            }
        }
        return {
            index,
            item,
            root,
            gridSpotlightAnchor,
            hitPlane,
            textRoot,
            textData,
            routeTextBlurMeshes,
            shellMode: "rounded-static",
            title,
            sub,
            desc,
            media,
            projectBlackbox,
            opacityMaterials,
            target: { x: 0, y: 0, z: 0, ry: 0, scale: 1, opacity: 1 },
        };
    }
    resolveCardShellMode() {
        const t = clamp01(this.accessibilityT);
        return t >= 0.96 ? "rect-static" : "rounded-static";
    }
    applyCardShellMode(card, mode) {
        if (card.shellMode === mode && this.lastShellSettledMode === mode)
            return;
        card.shellMode = mode;
        card.root.userData.jamosXRStaticShellAuthority = 'removed-from-active-authored-section-rail-path';
    }
    resolveMediaTexture(item) {
        const texture = item.mediaTexture ?? item.video?.texture ?? item.video?.posterTexture ?? null;
        if (texture)
            return configureTexture(texture, this.opts.textureAnisotropy);
        const url = item.mediaUrl ?? item.video?.posterUrl;
        if (!url)
            return null;
        const tex = this.opts.textureLoader.load(url, (loaded) => configureTexture(loaded, this.opts.textureAnisotropy));
        configureTexture(tex, this.opts.textureAnisotropy);
        this.runtimeTextures.add(tex);
        return tex;
    }
    resolveProjectsHostCardScaleMultiplier(card) {
        if (!card || !isActiveProjectsRouteKey(this.activeRouteKey) || !isProjectsRouteItem(card.item))
            return 1;
        const masterMultiplier = this.spotlightScaleModeController.getCurrentScaleMultiplier();
        if (masterMultiplier <= 1.000001)
            return 1;
        const sectionScale = this.getItemScaleMultiplier(card.item);
        const layoutBase = this.layout === "grid"
            ? this.opts.scale * this.resolveGridPresentationScaleMultiplier()
            : this.opts.scale;
        const baseline = Math.max(0.001, layoutBase * sectionScale);
        const applied = Math.max(0.001, card.root.scale.x);
        return THREE.MathUtils.clamp(applied / baseline, 1, Math.max(1, this.spotlightScaleModeController.getMaximizedScaleMultiplier()));
    }
    syncProjectsMediaHostCardScale(card, reason = 'projects-media-host-card-scale') {
        if (!isProjectsRouteItem(card?.item))
            return false;
        return this.projectMediaSurfacePresenter.presentHostCardScaleMultiplier(
            card.index,
            this.resolveProjectsHostCardScaleMultiplier(card),
            reason,
        );
    }
    layoutCard(card, i, centerIndex, dt) {
        const steadyTarget = this.resolveTargetPose(i, centerIndex, this.tmpPose);
        const directRoutePresentation = this.routeTransitionResolvePose(i, steadyTarget, this.tmpRoutePose);
        const target = directRoutePresentation ? this.tmpRoutePose : steadyTarget;
        card.target.x = target.x;
        card.target.y = target.y;
        card.target.z = target.z;
        card.target.ry = target.ry;
        card.target.scale = target.scale;
        card.target.opacity = target.opacity;
        const navigationPhase = this.spotlightAuthority.getPhase();
        const navigationTransition = navigationPhase.kind === 'transitioning';
        const snapForSequentialRailTransition = navigationTransition && this.layout === 'rail';
        const speed = this.layout === "grid" ? GRID_CARD_TRANSFORM_DAMPING : this.railConstraintDampingStrength;
        if (snapForSequentialRailTransition || directRoutePresentation) {
            card.root.position.set(target.x, target.y, target.z);
            card.root.rotation.y = target.ry;
            card.root.scale.setScalar(target.scale);
        }
        else {
            card.root.position.x = damp(card.root.position.x, target.x, speed, dt);
            card.root.position.y = damp(card.root.position.y, target.y, speed, dt);
            card.root.position.z = damp(card.root.position.z, target.z, speed, dt);
            card.root.rotation.y = damp(card.root.rotation.y, target.ry, speed, dt);
            card.root.scale.setScalar(damp(card.root.scale.x, target.scale, speed, dt));
        }
        this.syncProjectsMediaHostCardScale(card, 'card-layout-applied-scale');
        const opacity = snapForSequentialRailTransition || directRoutePresentation
            ? clamp01(target.opacity)
            : clamp01(damp(this.getCardCurrentOpacity(card), target.opacity, speed * 1.5, dt));
        const active = i === centerIndex || this.getVisualSpotlightAmount(i) > 0.58;
        this.applyCardInteriorLayout(card, active, dt);
        this.setCardOpacity(card, opacity, active);
        this.applyAdvancedRouteTextPresentation(card, i);
        this.setCardRenderOrder(card, i, centerIndex);
        const gridInteractionEligible = this.isGridCardInteractionEligible(i);
        card.hitPlane.userData.jamosXRGridViewportInteractionEligible = this.layout !== 'grid' || gridInteractionEligible;
        if (directRoutePresentation) {
            card.hitPlane.userData.jamosXRInputActive = false;
            card.hitPlane.userData.ignoreXRRaycast = true;
        }
        else if (this.layout === 'grid') {
            card.hitPlane.userData.jamosXRInputActive = gridInteractionEligible;
            card.hitPlane.userData.ignoreXRRaycast = !gridInteractionEligible;
        }
        else {
            // PASS69.447: advanced route presentation temporarily disables every
            // generated card hit plane. Grid already had an explicit settled-state
            // rearm path, but Rail did not, so a completed/re-entered presentation
            // could leave the already-spotlit front card (and sometimes the whole
            // rail ray lane) carrying stale disabled flags until a section rebuild.
            // Converge the existing hit plane back to normal steady Rail eligibility
            // without touching navigation, spotlight index, route state, or XR
            // session entry/exit semantics.
            card.hitPlane.userData.jamosXRInputActive = true;
            card.hitPlane.userData.ignoreXRRaycast = false;
        }
    }
    getSectionCardScaleMultiplier(sectionId = this.currentSectionId) {
        // PASS69.74: About compact scale is a separate section-owned rule. The
        // Developer Panel normal-card multiplier applies to every other authored
        // immersive rail section, cannot go below 1x, and never multiplies/divides
        // the About cards.
        return normalizeRouteKey(sectionId || this.activeRouteKey) === 'about'
            ? ABOUT_IMMERSIVE_CARD_COMPACT_SCALE
            : this.normalRailCardScaleMultiplier;
    }
    getItemScaleMultiplier(_item) {
        return this.getSectionCardScaleMultiplier(this.currentSectionId);
    }
    getVisualSpotlightAmount(i) {
        if (this.layout === 'grid') {
            const phase = this.spotlightAuthority.getPhase();
            if (phase.kind === 'transitioning') {
                const progress = this.spotlightAuthority.resolveTransitionProgress(this.spotlightNowMs);
                if (i === phase.fromIndex)
                    return 1 - progress;
                if (i === phase.toIndex)
                    return progress;
                return 0;
            }
            if (phase.kind === 'settled')
                return i === phase.index ? 1 : 0;
            if (phase.kind === 'projects-close-first')
                return i === phase.fromIndex ? 1 : 0;
            return 0;
        }
        const visualIndex = this.spotlightAuthority.resolveVisualIndex(this.spotlightNowMs);
        return clamp01(1 - Math.abs(i - visualIndex));
    }
    resolveTargetPose(i, _centerIndex, out) {
        const o = this.opts;
        out.x = 0;
        out.y = 0;
        out.z = 0;
        out.ry = 0;
        out.scale = 1;
        out.opacity = 1;
        const sectionLayoutYOffset = this.currentSectionId === 'about'
            ? ABOUT_IMMERSIVE_RAIL_Y_OFFSET
            : 0;
        if (this.layout === "rail") {
            const t = i - this.spotlightAuthority.resolveVisualIndex(this.spotlightNowMs);
            const absT = Math.abs(t);
            const stepped = Math.sign(t) * Math.pow(absT, 0.92);
            out.z = -o.depthStep * Math.pow(absT, o.depthPow);
            out.y = sectionLayoutYOffset - (absT * o.yStep);
            out.x = stepped * o.spacing;
            out.ry = -Math.sign(t) * THREE.MathUtils.degToRad(o.tiltDeg) * clamp01(Math.min(1, absT));
            out.scale = o.scale;
            const baseAlpha = 1.0 - clamp01(o.alphaFalloff * absT);
            const spotlightAmount = clamp01(1 - absT);
            const dimK = (1.0 - o.spotDim) + (o.spotDim * spotlightAmount);
            out.opacity = clamp01(baseAlpha * dimK);
            out.scale *= this.getItemScaleMultiplier(this.items[i]);
            out.scale *= this.spotlightScaleModeController.resolveScaleMultiplier(spotlightAmount);
            return out;
        }
        const cell = this.gridTopology.cells[i];
        const sc = o.scale * this.resolveGridPresentationScaleMultiplier();
        const row = cell?.row ?? 0;
        out.x = cell?.localX ?? 0;
        out.y = sectionLayoutYOffset + o.gridOffsetY + (cell?.localY ?? 0) + this.gridViewport.currentOffsetY;
        out.z = -row * o.gridZStep;
        out.ry = 0;
        out.scale = sc;
        const inWindow = this.isGridCardWithinInteractionWindow(i);
        const focusAmount = this.getVisualSpotlightAmount(i);
        out.opacity = inWindow
            ? THREE.MathUtils.lerp(1.0 - o.spotDim * 0.35, 1.0, focusAmount)
            : 0;
        out.scale *= this.getItemScaleMultiplier(this.items[i]);
        out.scale *= this.spotlightScaleModeController.resolveScaleMultiplier(focusAmount);
        return out;
    }
    applyCardInteriorLayout(card, active, dt) {
        const rail = this.layout === "rail";
        const centeredSectionText = !(isActiveProjectsRouteKey(this.activeRouteKey) && isProjectsRouteItem(card.item));
        const targetTitleX = centeredSectionText ? 0 : (rail && active ? this.opts.cardWidth * 0.21 : this.opts.cardWidth * 0.20);
        const targetTitleY = rail && active ? 0.47 : 0.46;
        const targetSubX = centeredSectionText ? 0 : this.opts.cardWidth * 0.22;
        const targetSubY = rail && active ? 0.09 : 0.08;
        const targetDescX = centeredSectionText ? 0 : this.opts.cardWidth * 0.09;
        const targetDescY = -0.60;
        const k = rail ? 12 : 16;
        if (isActiveProjectsRouteKey(this.activeRouteKey) && isProjectsRouteItem(card.item)) {
            const projectTitleX = 0;
            const projectTitleY = this.frameHeight() * 0.5 + 0.20;
            card.title.position.x = damp(card.title.position.x, projectTitleX, k, dt);
            card.title.position.y = damp(card.title.position.y, projectTitleY, k, dt);
        }
        else {
            card.title.position.x = damp(card.title.position.x, targetTitleX, k, dt);
            card.title.position.y = damp(card.title.position.y, targetTitleY, k, dt);
        }
        card.title.userData.jamosXRCardTextLayoutAuthority = centeredSectionText
            ? 'non-project-card-title-center-header'
            : 'projects-card-text-layout-preserved';
        if (card.sub) {
            card.sub.position.x = damp(card.sub.position.x, targetSubX, k, dt);
            card.sub.position.y = damp(card.sub.position.y, targetSubY, k, dt);
            card.sub.userData.jamosXRCardTextLayoutAuthority = centeredSectionText
                ? 'non-project-card-subtitle-centered-under-title'
                : 'projects-card-text-layout-preserved';
        }
        if (card.desc) {
            card.desc.position.x = damp(card.desc.position.x, targetDescX, k, dt);
            card.desc.position.y = damp(card.desc.position.y, targetDescY, k, dt);
            card.desc.userData.jamosXRCardTextLayoutAuthority = centeredSectionText
                ? 'non-project-card-description-centered-under-title-stack'
                : 'projects-card-text-layout-preserved';
        }
    }
    getCardCurrentOpacity(card) {
        return clamp01(Number(card.title.material.opacity ?? 1));
    }
    setCardOpacity(card, opacity, active) {
        card.homeVisual?.setOpacity(opacity);
        card.hitPlane.material.opacity = 0.001;
        card.title.material.opacity = opacity;
        if (card.sub)
            card.sub.material.opacity = opacity;
        const descOpacity = active && this.layout === "rail" ? opacity * 0.72 : 0;
        if (card.desc)
            card.desc.material.opacity = damp(card.desc.material.opacity, descOpacity, 10, 1 / 60);
        const mediaMat = card.media?.material;
        if (mediaMat)
            mediaMat.uniforms.opacity.value = opacity;
        this.applyCardShellMode(card, this.resolveCardShellMode());
        if (!isProjectsRouteItem(card.item)) {
            const hasTitle = card.textData.title.length > 0;
            const hasSubtitle = card.textData.subtitle.length > 0;
            const hasDescription = card.textData.description.length > 0;
            const showDescription = hasDescription && (active || this.layout === 'grid');
            card.textRoot.visible = hasTitle || hasSubtitle || hasDescription;
            card.title.visible = hasTitle;
            card.title.material.opacity = hasTitle ? opacity : 0;
            if (card.sub) {
                card.sub.visible = hasSubtitle;
                card.sub.material.opacity = hasSubtitle ? opacity * (active ? 1 : 0.9) : 0;
            }
            if (card.desc) {
                card.desc.visible = showDescription;
                const visibleDescriptionOpacity = this.layout === 'grid' ? opacity * 0.58 : opacity * 0.72;
                card.desc.material.opacity = showDescription ? visibleDescriptionOpacity : 0;
            }
            card.root.userData.jamosXRSectionTextPresentation = {
                ...(card.root.userData.jamosXRSectionTextPresentation ?? {}),
                authority: 'PASS69.131-single-shared-non-project-section-text-authority',
                sectionKey: normalizeRouteKey(this.currentSectionId || this.activeRouteKey),
                index: card.index,
                active,
                layout: this.layout,
                titleVisible: card.title.visible,
                subtitleVisible: card.sub?.visible ?? false,
                descriptionVisible: card.desc?.visible ?? false,
                textRootVisible: card.textRoot.visible,
            };
        }
        if (isProjectsRouteItem(card.item)) {
            const shellProjectCard = isProjectsCardShellRouteItem(card.item, this.activeRouteKey);
            const isMoreCard = isProjectsMoreRouteItem(card.item);
            card.root.userData.pass6996ProjectsVisualOwner = 'live-authored-card-root-plus-generated-support';
            if (shellProjectCard) {
                card.title.visible = true;
                card.title.material.opacity = opacity;
                card.title.userData.jamosXRProjectsTitleAuthority = 'card-local-title-above-actual-project-card';
                if (card.sub)
                    card.sub.visible = false;
                if (card.desc)
                    card.desc.visible = false;
                if (card.media) {
                    card.media.visible = true;
                    const mat = card.media.material;
                    mat.uniforms.opacity.value = opacity;
                }
                if (card.projectBlackbox) {
                    card.projectBlackbox.visible = true;
                    card.projectBlackbox.material.opacity = opacity * 0.96;
                }
                card.root.userData.jamosXRProjectsVisualAuthority = 'project-card-shell-visible-selector-clamped-poster-no-blackbox';
            }
            else {
                card.title.visible = true;
                if (card.sub)
                    card.sub.visible = true;
                if (card.media)
                    card.media.visible = !isMoreCard;
                if (card.desc)
                    card.desc.visible = !isMoreCard;
                if (card.projectBlackbox)
                    card.projectBlackbox.visible = false;
                card.title.material.opacity = opacity;
                if (card.sub)
                    card.sub.material.opacity = opacity * (active ? 1 : 0.82);
                if (card.media) {
                    const mat = card.media.material;
                    mat.uniforms.opacity.value = isMoreCard ? 0 : opacity;
                }
                if (card.desc) {
                    const descTarget = isMoreCard ? 0 : opacity * (this.layout === 'grid' ? 0.54 : (active ? 0.72 : 0.48));
                    card.desc.material.opacity = descTarget;
                }
            }
        }
    }
    setCardRenderOrder(card, i, centerIndex) {
        const dist = Math.abs(i - centerIndex);
        const order = this.opts.renderOrderBase + Math.max(0, 100 - Math.round(dist * 10)) * 10 + (i === centerIndex ? 200 : 0);
        card.homeVisual?.setRenderOrder(order + 6);
        const textOrder = order + XR_SECTION_TEXT_RENDER_ORDER_OFFSET;
        card.textRoot.renderOrder = textOrder;
        card.title.renderOrder = textOrder + 1;
        if (card.sub)
            card.sub.renderOrder = textOrder + 2;
        if (card.desc)
            card.desc.renderOrder = textOrder + 3;
        for (let j = 0; j < card.routeTextBlurMeshes.length; j++)
            card.routeTextBlurMeshes[j].renderOrder = textOrder - 1 + j;
        if (card.media)
            card.media.renderOrder = order + 5;
        if (card.projectBlackbox)
            card.projectBlackbox.renderOrder = order + 3;
        card.hitPlane.renderOrder = order + 20;
    }
}
export default ImmersiveCardRailXR;
