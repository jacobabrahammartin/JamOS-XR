/*â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  main.ts â€¢ Scene + Neon Portfolio Rail + Router + HUD + GUI + Voxel Clouds
  (Desktop + Mobile build â€¢ No XR)

  MOBILE STRATEGY UPGRADE:
  1. Landscape Enforcer: Blocks UI on Portrait Mobile to preserve 3D aspect ratio.
  2. Physics: Added Momentum/Inertia system for "Throw" scrolling.
  3. Sensitivity: Calibrated for thumb-range motion.
  4. Visuals: Instant touch-feedback on grab.
â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€*/
import * as THREE from "three";
import { homeCardPreferences } from "./home/HomeCardPreferences.js";
import { mountHomeCardGraphicsPreferences } from "./home/HomeCardGraphicsPreferencesUI.js";
import { mountPortraitLayoutTuningPreferences } from "./home/PortraitLayoutTuningPreferencesUI.js";
import { cursorParams, XR_NATIVE_CURSOR_RIPPLE_AVAILABLE, readGuiSettingsStorage, writeGuiSettingsStorage, clearGuiSettingsStorage } from "./Settings.js";
import { addXRDeveloperModeListener, isXRDeveloperModeEnabled, resetXRDeveloperModeDefaultOn, setXRDeveloperModeEnabled } from "./XRDeveloperModeAuthority.js";
import { PASS66_BROWSER_ANIMATION_OWNER_NAMES, pauseBrowserAnimationOwner, resumeBrowserAnimationOwner, cancelBrowserAnimationOwnerFrames, getReadOnlyBrowserAnimationGateDiagnostics } from "./BrowserAnimationOwnershipGate.js";
import { dispatchOfficialDOMPresenterPause, dispatchOfficialDOMPresenterResume } from "./DOMPresenterEventGuard.js";
import { VideoModalSystem } from "./VideoModalSystem.js?v=portrait-6";
import { JamOSViewportCoordinator, VIEWPORT_PHASE, VIEWPORT_POLICY, createViewportSnapshot, resolveNativeOrientation } from "./web/viewport/JamOSViewportCoordinator.js?v=portrait-6";
import { isPortraitWebViewport, resolvePortraitWelcome, resolvePortraitCardProfile, remapGridFocus } from "./web/portrait/JamOSPortraitLayout.js?v=portrait-6";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import GUI from "lil-gui";
import { DebugPanelDockController } from "./DebugPanelDockController.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createJamOSWebSceneShell, createJamOSXRSceneShell, installJamOSSceneShellDiagnostic, setJamOSActiveRenderAuthority, getJamOSActiveRenderAuthority, } from "./JamOSSceneShell.js";
import { JamOSRuntimeDormancyAuthority } from "./JamOSRuntimeDormancyAuthority.js";
import { getJamOSDeveloperFinalizationMode } from "./JamOSDeveloperFinalizationMode.js";
import { getJamOSMediaProxyAuthority } from "./JamOSMediaProxyAuthority.js";
import { JamOSWebGifBadgeRuntime } from "./badge/JamOSWebGifBadgeRuntime.js?v=boot-viewport-21";
import { JamOSInputOwnershipDirector } from "./input/JamOSInputOwnershipDirector.js";
import { resolveXRBrowserWebRailStep } from "./input/XRBrowserWebRailNavigation.js";
import badgeGifUrl from "./3dgifmaker82186.gif.js";
import { XRJamosBadgePresenter } from "./XRJamosBadgePresenter.js";
import { XRBadgeScaleAnimationController } from "./xr/badge/XRBadgeScaleAnimationController.js";
import { JamOSXRPerformanceHotPath } from "./JamOSXRPerformanceHotPath.js";
import { CardRail } from "./CardRail.js?v=home-card-graphics-1";
import { HandheldProjectRailGesture } from "./input/HandheldProjectRailGesture.js?v=portrait-6";
import { matchesProjectDockPress } from "./projects/ProjectOverlayLayoutResolver.js?v=portrait-6.1";
import { usesAboutWebLayout, resolveAboutLayout, fitAboutTimelineScale, fitAboutProjectedCard } from "./web/about/JamOSAboutLayout.js?v=about-layout-13";
import { resolveAboutZenithProfile, buildAboutTimelineClip } from "./web/about/JamOSAboutZenith.js?v=about-zenith-14";
import { ReverseDockElevator } from "./ReverseDockElevator.js";
import { MobileZenithExpander } from "./MobileZenithExpander.js?v=portrait-6";
import { DesktopZenithExpander } from "./DesktopZenithExpander.js?v=about-zenith-14";
import { AgentInputShield } from "./AgentInputShield.js";
import { AgentScanningShield } from "./systems/AgentScanningShield.js";
import { Router, isHome } from "./router.js";
import { SECTIONS } from "./sections.js?v=more-icons-8";
import { buildJamOSSearchCardIndex, buildJamOSSearchSectionIndex } from "./search/JamOSSearchIndex.js?v=section-search-7";
import { JamOSWebSearchCardRail, JAMOS_SEARCH_TX_EFFECT, JAMOS_SEARCH_SELECTION_DISPOSITION } from "./web/search-card-rail/JamOSWebSearchCardRail.js?v=portrait-6";
// Pass 69.19: web badge animation is atlas-owned, not direct GIF-owned.
// Legacy GIF imports intentionally removed from runtime badge ownership.
import { VoxelCloudSystem } from "./VoxelClouds.js";
import { AccessibilityManager } from "./AccessibilityManager.js";
import { JamOSTTSTransportController } from "./JamOSTTSTransportController.js";
import { SystemOverviewOverlayController } from "./SystemOverviewOverlayController.js?v=overview-12";
import { TTSEnergyDriver } from "./TTSEnergyDriver.js";
import { TTSOrbVisualizer } from "./TTSOrbVisualizer.js";
import { getJamOSTargetCoordinator } from "./TargetCoordinator.js";
import { MaskCard } from "./MaskCard.js";
import { SkillsBackdropSystem } from './SkillsBackdropSystem.js';
import { createSkillsBackdropDebugMenu } from './SkillsBackdropDebugMenu.js';
import { SectionVisualsSystem } from './SectionVisualsSystem.js';
import { createSectionVisualsDebugMenu } from './SectionVisualsDebugMenu.js';
import TypewriterTitle from "./TypewriterTitle.js";
import { Timeline3D } from "./Timeline3D.js";
import { ArcSpineSpatial3D } from "./ArcSpineSpatial3D.js";
import { Timeline3DDebugPanel } from "./Timeline3DDebugPanel.js";
import { JamOSCursor } from "./CursorSystem.js";
import { ENABLE_EXPERIMENTAL_MAGNIFIER, shouldAllowExperimentalMagnifierRuntimeForMode, shouldAllowMagnifierReadingModeForMode, shouldAllowStandardWebCursorDomEffectsForMode, } from "./experimental/magnifier/MagnifierOwnershipGate.js";
import { MouseWaterRippleEffect } from "./MouseWaterRippleEffect.js";
import { FlyingBadgeSystem } from "./FlyingBadgeSystem.js";
import { JamosLogoZenithFX } from "./JamosLogoZenithFX.js?v=portrait-1";
import { HelloAndWelcomeLogoZenithFX } from "./HelloAndWelcomeLogoZenithFX.js?v=portrait-1";
import { prepareWelcomeWordmark, releaseWelcomeWordmarkPreparation } from "./WelcomeWordmarkAssets.js?v=portrait-1";
import { resolveWelcomeHeaderPlacement } from "./WelcomeHeaderLayout.js?v=welcome-113";
import { DigitalRippleScene } from "./DigitalRippleScene.js?v=welcome-111";
import { isInstalledJamOSLaunch, mountJamOSInstallChoice } from "./web/pwa/JamOSPwaLaunch.js";
import { BootBiosLogoPresenter } from "./BootBiosLogoPresenter.js?v=boot-viewport-19";
import { TetrisGateway } from "./TetrisGateway.js";
import { PlaylistUI } from "./PlaylistUI.js?v=portrait-6";
import { autoTracks, autoPlaylistSourceMode } from "./autoPlaylist.js";
import { AutonomousJamOSAgent } from "./systems/AutonomousJamOSAgent.js";
import { JamOSLocator } from "./JamOSLocator.js";
import { installJamOSEventBridge } from "./EventBridge.js";
import { AgentTTS } from "./systems/AgentTTS.js";
import { OperatingInstructionsController } from "./OperatingInstructionsController.js";
import { JamOSSystemSounds } from "./JamOSSystemSounds.js";
import { HUDAnimationController } from "./HUDAnimationController.js";
import { ModeGate } from "./ModeGate.js";
import { jamOSDomOwnershipReclaimer } from "./JamOSDomOwnershipReclaimer.js";
import { jamOSPresenterOwnership } from "./JamOSPresenterOwnershipRegistry.js";
import { JamOSCore } from "./JamOSCore.js";
import { JamOSWebAdapter } from "./JamOSWebAdapter.js";
import { JamOSXRAdapter } from "./JamOSXRAdapter.js";
import { XRSceneVisualsManager } from "./XRSceneVisualsManager.js";
import { XRNativeSceneVisuals } from "./xr/XRNativeSceneVisuals.js";
import { XRSystemGateRegistry } from "./XRSystemGateRegistry.js";
import { defaultXRHoverGlowStateMachine, XR_HOVER_GLOW_MATERIALS_COMPILED_EVENT } from "./xr/interaction/XRHoverGlowStateMachine.js";
import { defaultXR3DGlowModeAuthority } from "./xr/interaction/XR3DGlowModeAuthority.js";
import { XRSpatialAtmosphereAuthority, getXRSpatialAtmosphereDefaultSettings, normalizeXRSpatialAtmosphereSettings } from "./xr/atmosphere/XRSpatialAtmosphereAuthority.js";
import { xrSafe } from "./xrSafe.js";
import { detectRuntimeEnvironment, shouldShowXRBootButtons, shouldUseXRBrowserWebOwnership } from "./RuntimeEnvironment.js";
import { applyJamOSBrowserSurfaceDatasetSafely, confirmJamOSXRCapabilities, getJamOSBrowserSurface, getXRRestoreTargetFromBrowserSurface, installJamOSBrowserSurfaceReport, refreshJamOSBrowserSurfaceForViewport, resolveJamOSBrowserSurfacePreWelcome, setJamOSBrowserSurface, shouldUseHandheldMobileLayout, shouldUseXRBrowserLayout, getJamOSBrowserSurfaceMode, } from "./JamOSBrowserSurfaceAuthority.js";
import { XRLayoutRuntime, XR_IMMERSIVE_GRID_GAP_X_BASELINE, XR_IMMERSIVE_GRID_GAP_Y_BASELINE, XR_IMMERSIVE_RAIL_SPACING_BASELINE } from "./XRLayoutRuntime.js";
import { XRDeveloperPanelRuntime } from "./XRDeveloperPanelRuntime.js";
import { HolographicSyntaxSpotlight } from "./HolographicSyntaxSpotlight.js";
import { ImmersiveHolographicSyntaxSpotlight } from "./ImmersiveHolographicSyntaxSpotlight.js";
import { SpatialSpotlight3D } from "./SpatialSpotlight3D.js";
import { SpatialCardRailXR } from "./SpatialCardRailXR.js";
import { createXRFrontStageContinuityState, reduceXRFrontStageContinuity, XR_FRONT_STAGE_CONTINUITY_EVENT, XR_FRONT_STAGE_CONTINUITY_EFFECT } from "./xr/lifecycle/XRFrontStageContinuityMachine.js";
import { SPATIAL_RAIL_MOTION_EFFECT } from "./xr/spatial-rail/SpatialCardRailMotionMachine.js";
import { SpatialCardRailKeyboardXR } from "./xr/spatial-keyboard/SpatialCardRailKeyboardXR.js";
import { SpatialCardRailVoiceInput } from "./xr/spatial-keyboard/SpatialCardRailVoiceInput.js";
import { SpatialCardRailSearchTransaction, SPATIAL_CARD_SEARCH_TX_EVENT, SPATIAL_CARD_SEARCH_TX_EFFECT, SPATIAL_CARD_SEARCH_PRESENTATION_MODE } from "./xr/spatial-keyboard/SpatialCardRailSearchTransaction.js";
import { ImmersiveCardRailXR } from "./ImmersiveCardRailXR.js?v=home-card-graphics-1";
import { sharedXRSectionSpotlightStateAuthority } from "./xr/XRSectionSpotlightStateAuthority.js";
import { resolveEffectiveXRGridPresenterOwner, XR_GRID_PRESENTATION_ROUTING_POLICY } from "./xr/XRGridPresentationRouter.js";
import { sharedXRPresenterWakeRegistry, } from "./xr/XRPresenterWakeRegistry.js";
import { XRResourceAdmissionAuthority, XR_RESOURCE_ADMISSION_LANE } from "./xr/resources/XRResourceAdmissionAuthority.js";
import { describeXRSectionRoute, sharedXRSectionNavigationAuthority, } from "./xr/navigation/XRSectionNavigationAuthority.js";
import { sharedXRAccessibilitySessionAuthority } from "./xr/XRAccessibilitySessionAuthority.js";
import { sharedXRExperienceModeSessionAuthority } from "./xr/XRExperienceModeSessionAuthority.js";
import { JAMOS_XR_ACCESSIBILITY_TOGGLE_REQUESTED, JAMOS_XR_OPERATING_INSTRUCTIONS_TOGGLE_REQUESTED, dispatchXRAccessibilityToggleRequest, dispatchXROperatingInstructionsToggleRequest, getXRUtilityControlEventDiagnostics, isXRUtilityControlRequestDetail, } from "./xr/XRUtilityControlEvents.js";
import { SpatialCardRailMiniSpotlight } from "./SpatialCardRailMiniSpotlight.js";
import { createSpatialCardTextAtlasMesh } from "./xr/spatial-rail/SpatialCardTextAtlas.js";
import { SpatialCardRailReturnBeacon } from "./SpatialCardRailReturnBeacon.js";
import { createTextPlane } from "./XRSpatialUIPrimitives.js";
import { XRControlsMediaRuntime } from "./XRControlsMediaRuntime.js";
import { XRSpatialPlaylistUIRuntime } from "./xr/playlist/XRSpatialPlaylistUIRuntime.js";
import { XRMP3PlaylistElevationController } from "./xr/playlist/XRMP3PlaylistElevationController.js";
import { XRSpatialPlaylistEventChannel } from "./xr/playlist/XRSpatialPlaylistEvents.js";
import { JamOSXRSystemSounds } from "./xr/audio/JamOSXRSystemSounds.js";
import { publishJamOSXRSemanticSoundEvent, sharedJamOSXRSemanticSoundEvents } from "./xr/audio/JamOSXRSemanticSoundEvents.js";
import { defaultXRInteractionTargetRegistry } from "./XRInteractionTargets.js";
import { XRPanelsStorageRuntime } from "./XRPanelsStorageRuntime.js";
import { XRSectionalDirective3DTextSystem } from "./xr/text/XRSectionalDirective3DTextSystem.js";
import { XRSectionIdentityTransformController } from "./xr/layout/XRSectionIdentityTransformController.js";
import { XRFrontStageAscensionAuthority } from "./xr/layout/XRFrontStageAscensionAuthority.js";
import { XRProjectsFrontStageAscensionController } from "./xr/layout/XRProjectsFrontStageAscensionController.js";
import { isXRStoredPanelOverlayKind } from "./xr/XRImmersiveOverlayKind.js";
import { XRExperienceModeMeshPanelPresenter } from "./xr/presenters/XRExperienceModeMeshPanelPresenter.js";
import { XRGuidanceRuntime } from "./XRGuidanceRuntime.js";
import { XR_UI_TEXTURES, validateXRUITexturePaths, listXRUITexturePaths, isRetiredXRMeshReplacedTexturePath } from "./XRUITextureRegistry.js";
import { sharedJamOSXRAssetRegistry } from "./xr/assets/JamOSXRAssetRegistry.js";
import { getXRBakedUILuminanceDiagnostics, setXRBakedUIRootOpacity, } from "./xr/assets/JamOSXRBakedUILuminanceAuthority.js";
import { sharedXRAuthoredMeshCounterpartRegistry } from "./xr/assets/XRAuthoredMeshCounterpartRegistry.js";
import { XRStageFloorPresenter } from "./xr/presenters/XRStageFloorPresenter.js";
import { XRSettingsAccessibilityAuthoredPresenter } from "./xr/presenters/XRSettingsAccessibilityAuthoredPresenter.js";
import { XRSystemOverviewAuthoredPresenter } from "./xr/presenters/XRSystemOverviewAuthoredPresenter.js";
import { XRStaticControlSurfacePresenter } from "./xr/presenters/XRStaticControlSurfacePresenter.js";
import { XRSpatialBottomControlProjection } from "./xr/presenters/XRSpatialBottomControlProjection.js";
import { XROperatingInstructionsAuthoredPanelPresenter } from "./xr/presenters/XROperatingInstructionsAuthoredPanelPresenter.js";
import { XRContactWebSnapshotPresenter } from "./xr/contact/XRContactWebSnapshotPresenter.js";
import { XRContactLinkHintPresenter } from "./xr/contact/XRContactLinkHintPresenter.js";
import { getXRWebSnapshotDescriptor, resolveXRWebSnapshotForContactItem } from "./xr/contact/XRWebSnapshotCatalog.js";
import { XRExternalHandoffController } from "./xr/lifecycle/XRExternalHandoffController.js";
import { createXROperatingInstructionsDocument } from "./xr/operating-instructions-text/XROperatingInstructionsDocumentFactory.js";
import { XRWindowControlMeshPresenter } from "./xr/presenters/XRWindowControlMeshPresenter.js";
import { isXRSpotlightScaleEligibleRoute } from "./xr/XRSpotlightScaleModeController.js";
import { XRIndexedBoxArtPresenter } from "./xr/presenters/XRIndexedBoxArtPresenter.js";
import { sharedXRMeshTypefaceGlyphCache } from "./xr/text/XRMeshTypefaceGlyphCache.js";
// Pass 69.38 Section F â€” centralized experience-chooser gate (single source of truth).
import { JAMOS_EXPERIENCE_CHOOSER_ENABLED, JAMOS_FORCED_EXPERIENCE_MODE, describeForcedExperienceState as pass6938DescribeForcedExperienceState, isExperienceChooserForcedOff, } from "./JamOSExperienceChooserGate.js";
import { JAMOS_EXPERIENCE_EVENT_AUTONOMOUS_SELECTED, JAMOS_EXPERIENCE_EVENT_OFF_SELECTED, JAMOS_EXPERIENCE_EVENT_TUTORIAL_SELECTED, dispatchJamOSExplicitExperienceMode, getJamOSExplicitExperienceEventReport, } from "./ExperienceModeEvents.js";
import { WebEnvironmentalModePanel } from "./WebEnvironmentalModePanel.js";
import { installJamOSProductionMediaResolverDiagnostics, resolveJamOSMediaUrlAsync, resolveJamOSMediaUrlSync, warmJamOSProductionMedia, } from "./JamOSProductionMediaResolver.js";
import { getWebHostedMediaRoute, getWebMediaPreferredUrl, markWebHostedMediaFailed, refreshWebHostedMediaCatalog } from "./JamOSWebMediaAuthority.js";
const xrResourceAdmissionAuthority = new XRResourceAdmissionAuthority({
    onRunnableWork: (reason) => {
        sharedXRPresenterWakeRegistry.wakeFrameWork(
            'asset-warmup-runtime',
            'pass69.509-resource-admission',
            'resource-admission',
            reason,
        );
    },
    onNoRunnableWork: (reason) => {
        sharedXRPresenterWakeRegistry.sleep(
            'asset-warmup-runtime',
            'resource-admission',
            reason,
        );
    },
});

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Public URL helpers
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function inferJamOSMediaKindForPublicUrl(rel) {
    const clean = String(rel ?? '').replace(/^\/+/, '').replace(/^\.\/+/, '').toLowerCase();
    if (/^(audio|assets\/xr\/audio|assets\/web\/audio|media_proxy)\//.test(clean))
        return 'audio';
    if (/^(videos?|assets\/xr\/media|assets\/xr\/videos|assets\/web\/media)\//.test(clean))
        return 'video';
    if (/^(boxart|assets\/xr\/box-art|assets\/xr\/boxart|assets\/xr\/3d%20box%20art|assets\/xr\/3d box art|assets\/web\/boxart)\//.test(clean))
        return 'boxart';
    if (/^(doc_icons|assets\/xr\/doc_icons|assets\/web\/doc_icons)\//.test(clean))
        return 'doc_icon';
    if (/^(system_sounds)\//.test(clean))
        return 'system_sound';
    return null;
}
function publicUrl(rel) {
    const clean = rel.replace(/^\/+/, "");
    const mediaKind = inferJamOSMediaKindForPublicUrl(clean);
    if (mediaKind)
        return resolveJamOSMediaUrlSync(clean, mediaKind).url || `./${clean}`;
    return `./${clean}`;
}
function tePublicUrl(rel) {
    const clean = rel.replace(/^\/+/, "");
    const parts = clean.split("/");
    if (parts.length > 0 && parts[0].length > 0) {
        parts[0] = `te_${parts[0]}`;
    }
    return publicUrl(parts.join("/"));
}
const DOM_BADGE_SVG_FRAME_MANIFEST_URL = publicUrl("assets/web/badge/jamos_svg_badge_frames_manifest.json");
const DOM_BADGE_STATIC_FIRST_FRAME_URL = publicUrl("assets/web/badge/svg_frames/jamos_frame_001.svg");
// Post-XR stabilization: the main browser badge is native DOM GIF-owned again.
// The SVG frame manifest remains a historical/static fallback only and must not own playback.
const DOM_BADGE_NATIVE_GIF_URL = badgeGifUrl || publicUrl("3dgifmaker82186.gif");
const DOM_BADGE_ATLAS_MANIFEST_URL = DOM_BADGE_SVG_FRAME_MANIFEST_URL;
const XR_GLB_BADGE_URL = publicUrl("xr_ui/badges/jamos_fill_plus_tight_hug_outline_parent_optimized_balanced_outline_smoothed.glb");
// Keep this alias for section/background systems that expect a single logo texture.
const badgeUrl = DOM_BADGE_STATIC_FIRST_FRAME_URL;
const XR_GIF_BADGE_URL = DOM_BADGE_NATIVE_GIF_URL;
const bootToneUrl = publicUrl("audio/boot-tone.mp3");
const bootMusicUrl = publicUrl("audio/boot-music.mp3");
const bgLoopUrl = publicUrl("audio/bg-loop.mp3");
const landingHomeUrl = publicUrl("audio/landing-home.mp3");
const jumpButtonUrl = publicUrl("audio/jump-button.mp3");
const cyberspaceBarUrl = publicUrl("audio/cyber-spacebar.mp3");
const bootBiosLogoUrl = publicUrl("assets/web/boot/jamos_bios_logo_uvfixed_unlit.glb");
const biosSelectLogoUrl = publicUrl("system_sounds/bios_select_logo.mp3");
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Boot welcome text / FX toggle
// true  = keep legacy typed/static text header
// false = use HelloAndWelcomeLogoZenithFX as the default boot header
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const USE_LEGACY_BOOT_WELCOME_TEXT = false;
const HELLO_WELCOME_BORDER_TEXTURE_CANDIDATES = [
    publicUrl("textures/hello_and_welcome_to_border_stroke_matched.png"),
    publicUrl("hello_and_welcome_to_border_stroke_matched.png"),
    publicUrl("textures/hello_and_welcome_to_outline_clean.png"),
    publicUrl("hello_and_welcome_to_outline_clean.png"),
];
const HELLO_WELCOME_FILL_TEXTURE_CANDIDATES = [
    publicUrl("textures/hello_and_welcome_to_inner_fill_matched.png"),
    publicUrl("hello_and_welcome_to_inner_fill_matched.png"),
    publicUrl("textures/hello_and_welcome_to_filled_clean.png"),
    publicUrl("hello_and_welcome_to_filled_clean.png"),
];
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Welcome screen sequencing / layout tuning
// Scoped to the boot welcome screen only.
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const WELCOME_SCREEN_TUNING = {
    desktop: {
        titleTopPx: 55,
        rootTopPercent: 41,
        rootWidthCss: "min(92vw, 1100px)",
        rootGapPx: 4,
        helloWidthCss: "min(960px, 84vw)",
        helloHeightPx: 150,
        jamosWidthCss: "min(560px, 62vw)",
        jamosHeightPx: 96,
        jamosOffsetYPx: -14,
        controlsMaxWidthPx: 340,
        controlsOffsetYPx: -20,
        stageWidthCss: "min(860px, 92vw)",
        stageHeightPx: 350,
        stageOffsetYPx: -155,
        jamosScale: 1.5,
    },
    xrBrowser: {
        titleTopPx: 55,
        rootTopPercent: 41,
        rootWidthCss: "min(92vw, 1100px)",
        rootGapPx: 4,
        helloWidthCss: "min(960px, 84vw)",
        helloHeightPx: 150,
        jamosWidthCss: "min(560px, 62vw)",
        jamosHeightPx: 96,
        jamosOffsetYPx: -14,
        controlsMaxWidthPx: 340,
        controlsOffsetYPx: -20,
        stageWidthCss: "min(860px, 92vw)",
        stageHeightPx: 350,
        stageOffsetYPx: -155,
        jamosScale: 1.5,
    },
    mobileLandscape: {
        titleTopPx: 36,
        rootTopPercent: 60,
        rootWidthCss: "min(92vw, 760px)",
        rootGapPx: 8,
        helloWidthCss: "min(78vw, 620px)",
        helloHeightPx: 46,
        jamosWidthCss: "min(300px, 46vw)",
        jamosHeightPx: 56,
        jamosOffsetYPx: -20,
        controlsMaxWidthPx: 250,
        controlsOffsetYPx: -8,
        stageWidthCss: "min(540px, 72vw)",
        stageHeightPx: 180,
        stageOffsetYPx: -90,
        jamosScale: 1.,
    },
    ripple: {
        desktop: {
            dropDelayMs: 0,
            yOffsetPx: 250,
            widthMinPx: 560,
            widthMaxPx: 980,
            safeWidthFactor: 0.70,
            heightMinPx: 600,
            heightMaxPx: 700,
            heightViewportFactor: 0.65,
            overscanScale: 1.5,
            visualScale: 1.0,
        },
        mobileLandscape: {
            dropDelayMs: 0,
            yOffsetPx: 92,
            widthMinPx: 320,
            widthMaxPx: 560,
            safeWidthFactor: 0.44,
            heightMinPx: 240,
            heightMaxPx: 360,
            heightViewportFactor: 0.44,
            overscanScale: 1.35,
            visualScale: 0.84,
        },
    },
    sequence: {
        titleRestartText: "Jacob A. Martins XR Portfolio Experience",
        titleCurtainHoldMs: 3000,
        titleFontLoadTimeoutMs: 1800,
        titleCompleteFallbackMs: 8000,
        titleSettleDelayMs: 0,
        biosModelLoadWatchdogMs: 4500,
        biosLogoEnterMs: 1050,
        biosPromptEnterMs: 760,
        biosPromptExitMs: 320,
        biosLogoExitMs: 520,
        hiddenWarmStartDelayMs: 180,
        hiddenWarmHelloDelayMs: 0,
        hiddenWarmJamosDelayMs: 320,
        hiddenWarmRippleDelayMs: 760,
        hiddenWarmIdleTimeoutMs: 220,
        jamosStartDelayAfterHelloMs: 90,
        controlsRevealDelayAfterJamosMs: 80,
        rippleStartDelayAfterControlsMs: 100,
        controlsFocusDelayMs: 120,
        cursorRevealDelayAfterRippleStartMs: 1450,
        cursorFadeInDurationMs: 900,
    },
};
const WELCOME_CURSOR_REVEAL_EVENT = "jamos:welcome-cursor-reveal";
const DEV_ACCESS_KEY = "jam.dev.access";
const DEBUG_VISIBLE_KEY = "jam.debug.visible";
const DEFAULT_MOUSE_RIPPLE_ENABLED = false;
function hasDeveloperAccess() {
    try {
        return localStorage.getItem(DEV_ACCESS_KEY) === "1";
    }
    catch {
        return false;
    }
}
function setDeveloperAccess(unlocked) {
    try {
        localStorage.setItem(DEV_ACCESS_KEY, unlocked ? "1" : "0");
    }
    catch { }
}
function initializeDeveloperSessionOnBoot() {
    // Preserve an existing developer unlock/visibility choice across reloads.
    // The previous boot path forcibly wrote both keys to "0" on every page load,
    // which made the developer UI appear to switch itself back off.
    try {
        if (localStorage.getItem(DEV_ACCESS_KEY) === null)
            localStorage.setItem(DEV_ACCESS_KEY, "0");
        if (localStorage.getItem(DEBUG_VISIBLE_KEY) === null)
            localStorage.setItem(DEBUG_VISIBLE_KEY, "0");
    }
    catch { }
}
initializeDeveloperSessionOnBoot();
let xrSharedDebugCarryoverActive = false;
function isDeveloperDebugDockVisible() {
    try {
        const unlocked = hasDeveloperAccess();
        const visible = unlocked && localStorage.getItem(DEBUG_VISIBLE_KEY) === "1";
        return visible && !document.body.classList.contains("debug-off");
    }
    catch {
        return false;
    }
}
function captureXRSharedDebugCarryoverFromWeb() {
    xrSharedDebugCarryoverActive = isDeveloperDebugDockVisible();
}
function clearXRSharedDebugCarryover() {
    xrSharedDebugCarryoverActive = false;
}
function isSharedDeveloperDebugActive() {
    return xrSharedDebugCarryoverActive || isDeveloperDebugDockVisible();
}
try {
    cursorParams.mouseRippleEnabled = DEFAULT_MOUSE_RIPPLE_ENABLED;
}
catch { }
const setTimeout = window.setTimeout.bind(window);
const clearTimeout = window.clearTimeout.bind(window);
function getHudBottomPx(height = window.innerHeight) {
    if (!isMobile)
        return 14;
    const vh = Math.max(320, height | 0);
    return vh <= 460 ? 2 : 4;
}
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Global State for Systems
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Global State for Systems
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// â˜… GLOBAL VARIABLES (RESTORED)
// Place these at the top level of main.ts (after imports)
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
let tetrisGateway = null;
// 1. Define the Global Variables explicitly so other functions can see them
let voxelClouds = null;
let cloudSpeedMult = 1.0;
let cloudSpeedMultPrev = 1.0;
// 3. Define the Object with "Tranquil Light Show" Settings
const MODEL_URLS = Array.from({ length: 7 }, (_, i) => publicUrl(`voxelclouds/voxel-cloud-${i}.obj`));
const cloudParams = {
    enabled: false,
    driftAxis: "z",
    // --- UPDATED FROM SCREENSHOT 1 ---
    cloudCount: 12, // Increased density
    cloudScale: 1.0,
    maxInstancesPerCloud: 1500,
    modelCount: 0,
    cubeSize: 0.25,
    grid: { x: 30, y: 16, z: 30 },
    // --- STRUCTURE ---
    baseWidth: 10, // Matches Screenshot
    baseDepth: 6,
    tetrisSprawl: 1.2,
    verticalHeight: 4,
    // --- LEGACY (Unused but required) ---
    noiseScale: 0.1, threshold: 0.5, fbmOctaves: 4, fbmGain: 0.56, fbmLacunarity: 1.9,
    adaptive: false, targetFill: 0.5,
    // --- PLACEMENT ---
    areaSize: 120,
    xRange: [-25, 25],
    zRange: [-10, -50],
    // --- UPDATED FROM SCREENSHOT 2 (High Altitude) ---
    yRange: [8.5, 10.5], // Min 8.5, Max 10.5
    nearZ: 1.6,
    // --- PHYSICS ---
    speedRange: [0.15, 0.3],
    wobbleAmp: 0.05,
    wobbleSpeed: [0.1, 0.2],
    // --- VISUALS ---
    colorTop: 0xffffff,
    colorBottom: 0xcccccc,
    brighten: 1.0,
    // Light Show Settings
    glowMin: 0.2,
    glowBoost: 0.65,
    mistDensity: 0.02,
    pulseSpeed: [0.2, 0.6],
    wireframe: true,
    additive: false,
    opacity: 0.85,
    seed: 2025,
    // --- MODELS ---
    modelUrls: MODEL_URLS,
    modelChance: 0.2,
    modelScale: 0.15,
    modelRotateY: true,
    modelWireOverlay: true,
};
// #region Public Asset URL Helpers (tiiny.host-safe + te_ fallback)
/**
 * Returns a small candidate list for assets that might exist in normal or te_ folders.
 * Use with loaders or fetch fallback logic.
 */
// #endregion
/* #region Device Detection & Renderer */
const jamosBrowserSurfacePreWelcome = setJamOSBrowserSurface(resolveJamOSBrowserSurfacePreWelcome(), "main-prewelcome");
applyJamOSBrowserSurfaceDatasetSafely(jamosBrowserSurfacePreWelcome);
installJamOSBrowserSurfaceReport();
void confirmJamOSXRCapabilities(jamosBrowserSurfacePreWelcome).catch(() => undefined);
let jamosBrowserSurfaceResizeRaf = 0;
try {
    window.addEventListener("resize", () => {
        if (jamosBrowserSurfaceResizeRaf)
            cancelAnimationFrame(jamosBrowserSurfaceResizeRaf);
        jamosBrowserSurfaceResizeRaf = requestAnimationFrame(() => {
            jamosBrowserSurfaceResizeRaf = 0;
            try {
                refreshJamOSBrowserSurfaceForViewport("window-resize");
            }
            catch { }
        });
    }, { passive: true });
}
catch { }
// Browser-surface authority: this remains as a compatibility selector for older
// code paths, but it is no longer allowed to classify Quest Browser from raw
// Android/viewport evidence. Quest/HMD/XR browser surfaces derive false here.
const isMobile = shouldUseHandheldMobileLayout();
const PRESERVE_DRAWING_BUFFER_MAGNIFIER_KEY = "jamos.magnifier.preserve-drawing-buffer";
const XR_BROWSER_RUNTIME_UA = /\bOculusBrowser\b/i;
function isLikelyXRBrowserRuntime() {
    try {
        if (shouldUseXRBrowserLayout())
            return true;
        return XR_BROWSER_RUNTIME_UA.test(String(navigator.userAgent || ""));
    }
    catch {
        return false;
    }
}
function readPreserveDrawingBufferBootPreference() {
    try {
        return localStorage.getItem(PRESERVE_DRAWING_BUFFER_MAGNIFIER_KEY) === "1";
    }
    catch {
        return false;
    }
}
function writePreserveDrawingBufferBootPreference(enabled) {
    try {
        localStorage.setItem(PRESERVE_DRAWING_BUFFER_MAGNIFIER_KEY, enabled ? "1" : "0");
    }
    catch { }
}
function isStandardWebMagnifierCaptureRuntime() {
    // Preserve drawing buffers only for ordinary browser sessions on desktop/mobile.
    // Never allow this in XR browser runtimes or immersive XR paths.
    if (isLikelyXRBrowserRuntime())
        return false;
    return true;
}
function shouldBootWithPreserveDrawingBuffer() {
    // XR-safe integrated build: never boot preserveDrawingBuffer contexts.
    return false;
}
const SHOULD_BOOT_WITH_PRESERVE_DRAWING_BUFFER = shouldBootWithPreserveDrawingBuffer();
const canvas = document.getElementById("app");
const renderer = new THREE.WebGLRenderer({
    canvas: canvas ?? undefined,
    antialias: true,
    powerPreference: "high-performance",
    alpha: true,
    // Preserve the buffer only for the desktop/mobile magnifier boot path.
    preserveDrawingBuffer: SHOULD_BOOT_WITH_PRESERVE_DRAWING_BUFFER,
});
// Per-surface max device-pixel-ratio cap. Mobile is capped lower for fill cost.
// XR_BROWSER_WEB_MAX_PIXEL_RATIO governs the Quest *flat* browser panel only and
// defaults to 2 (unchanged from before); lowering it to 1.5 cuts Quest fill cost
// at a small sharpness cost on that one surface. Immersive AR/VR resolution is
// governed by foveation / framebuffer scale in XRSessionManager, not this value.
const XR_BROWSER_WEB_MAX_PIXEL_RATIO = 2;
const maxPixelRatio = isMobile
    ? 1.5
    : ((() => { try {
        return getJamOSBrowserSurfaceMode() === "xr-browser-web";
    }
    catch {
        return false;
    } })()
        ? XR_BROWSER_WEB_MAX_PIXEL_RATIO
        : 2);
// â”€â”€ Mobile-only adaptive pixel ratio â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Phones and tablets vary enormously in CSS size Ã— DPR, so a single fixed cap
// over-renders large screens (tablets) and pushes more fragments than a mobile GPU
// can comfortably shade. This targets a drawing-buffer PIXEL BUDGET: small screens
// keep a high ratio (crisp), large screens scale down automatically â€” adaptive to
// screen size and aspect, across the full range of phones/tablets. It applies ONLY
// to mobile-web; desktop and xr-browser-web keep their existing ratio untouched, and
// nothing here changes surface detection (XR is never treated as a phone).
// All three knobs are tunable: lower MOBILE_MAX_PIXEL_RATIO for more speed/less sharp.
const MOBILE_MAX_PIXEL_RATIO = 1.25; // mobile ceiling (XR/desktop stay 2). 1.0 = fastest.
const MOBILE_MIN_PIXEL_RATIO = 1.0; // never below this (keeps text/edges crisp)
const MOBILE_PIXEL_BUDGET = 1_500_000; // max drawing-buffer px; scales large screens down
function computeAdaptivePixelRatio(viewport = null) {
    const dpr = Math.max(1, viewport?.pixelRatio || window.devicePixelRatio || 1);
    if (!isMobile)
        return Math.min(dpr, maxPixelRatio); // desktop / xr-browser-web: unchanged
    const w = Math.max(1, Math.floor(viewport?.width ?? window.innerWidth));
    const h = Math.max(1, Math.floor(viewport?.height ?? window.innerHeight));
    const budgetRatio = Math.sqrt(MOBILE_PIXEL_BUDGET / (w * h));
    return Math.max(MOBILE_MIN_PIXEL_RATIO, Math.min(dpr, MOBILE_MAX_PIXEL_RATIO, budgetRatio));
}
renderer.setPixelRatio(computeAdaptivePixelRatio());
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
// CRITICAL: Prevent browser scrolling while interacting with 3D elements
renderer.domElement.style.touchAction = "none";
renderer.domElement.style.userSelect = "none";
renderer.domElement.style.webkitUserSelect = "none";
renderer.domElement.style.webkitTapHighlightColor = "transparent";
// Expose renderer canvas for all projected-rect helpers (A11Y + Agent).
try {
    window.__JAMOS_CANVAS__ = renderer.domElement;
}
catch { }
// Pass 69.38.32 â€” XR-browser-web viewport/canvas stability authority.
// Quest Browser is not handheld mobile, even when its flat browser panel reports
// a narrow CSS viewport, coarse pointer, Android UA, or touch-capable surface.
// This guard locks the renderer surface to a stable unzoomed viewport and gives
// downstream layout/input code one canonical predicate for â€œactual handheld mobileâ€.
const STANDARD_WEB_VIEWPORT_META = "width=device-width, initial-scale=1, viewport-fit=cover";
const XR_BROWSER_WEB_LOCKED_VIEWPORT_META = STANDARD_WEB_VIEWPORT_META;
function hasExplicitXRBrowserHmdRuntimeEvidence() {
    // Pass 69.38.35 â€” Meta Quest Browser only.
    // Do not use navigator.xr, gamepads, viewport size, Android UA, coarse pointer,
    // or generic VR tokens to classify xr-browser-web. The user is targeting Meta
    // Quest Browser specifically; everything else stays normal web/mobile.
    try {
        const surface = getJamOSBrowserSurface?.();
        if (surface?.kind === 'meta-quest-browser')
            return true;
        const ev = surface?.evidence ?? {};
        if (surface?.runtimeSurface === 'xr-browser-web' && ev.hasOculusBrowserToken === true)
            return true;
    }
    catch { }
    try {
        const ua = String(navigator.userAgent || '');
        // OculusBrowser is the Meta Quest HMD Browser token. Do not require a
        // second Quest-model token; some Quest Browser UA strings omit/alter it.
        return /\bOculusBrowser\b/i.test(ua);
    }
    catch { }
    return false;
}
function isConfirmedHandheldMobileWebSurface() {
    try {
        const surface = getJamOSBrowserSurface?.();
        if (surface?.deviceClass === 'handheld-mobile')
            return true;
        if (surface?.policy?.useHandheldMobileLayout === true || surface?.policy?.useMobileGestureModel === true)
            return true;
    }
    catch { }
    try {
        const html = document.documentElement;
        const body = document.body;
        if (html?.dataset?.jamosDeviceClass === 'handheld-mobile' || body?.dataset?.jamosDeviceClass === 'handheld-mobile')
            return true;
        if (html?.dataset?.jamosUseHandheldMobileLayout === 'true' || body?.dataset?.jamosUseHandheldMobileLayout === 'true')
            return true;
    }
    catch { }
    return false;
}
function getJamOSActiveSurfaceMode() {
    try {
        const mode = String(xrModeGate?.getMode?.() ?? 'web');
        if (mode === 'xr-vr' || mode === 'xr-ar')
            return 'immersive-xr';
    }
    catch { }
    try {
        const surfaceMode = getJamOSBrowserSurfaceMode?.();
        if (surfaceMode === 'xr-browser-web' && hasExplicitXRBrowserHmdRuntimeEvidence())
            return 'xr-browser-web';
        if (surfaceMode === 'mobile-web')
            return 'mobile-web';
        return 'desktop-web';
    }
    catch { }
    return isConfirmedHandheldMobileWebSurface() ? 'mobile-web' : 'desktop-web';
}
function isDesktopWebSurfaceMode() { return getJamOSActiveSurfaceMode() === 'desktop-web'; }
function isMobileWebSurfaceMode() { return getJamOSActiveSurfaceMode() === 'mobile-web'; }
function isXRBrowserWebSurfaceMode() { return getJamOSActiveSurfaceMode() === 'xr-browser-web'; }
function hardDisableXRBrowserWebControllerArtifactsOnNonXRBrowserWeb(reason = 'non-xr-browser-web-boundary') {
    const activeSurfaceMode = getJamOSActiveSurfaceMode();
    if (activeSurfaceMode === 'xr-browser-web' || activeSurfaceMode === 'immersive-xr')
        return;
    try {
        hideXRBrowserWebDualControllerCursorOverlay(reason);
    }
    catch { }
    try {
        clearXRWebDomPointerFallbackState();
    }
    catch { }
    try {
        clearXRWebControllerInputState();
    }
    catch { }
    try {
        hardClearXRBrowserWebCursorBridgeState(reason);
    }
    catch { }
    try {
        document.body?.classList?.remove('jamos-xr-browser-web-active');
    }
    catch { }
    try {
        document.documentElement?.classList?.remove('jamos-xr-browser-web-modal-active');
    }
    catch { }
    try {
        document.body?.classList?.remove('jamos-xr-browser-web-modal-active');
    }
    catch { }
    try {
        document.body.dataset.jamosXRBrowserWebSurfaceInputEnabled = 'false';
    }
    catch { }
    try {
        document.body.dataset.jamosXRBrowserWebSurfaceInputReason = reason;
    }
    catch { }
    try {
        document.body.dataset.jamosSurfaceModeAuthorityLastScrub = reason;
    }
    catch { }
    try {
        document.body.dataset.jamosMobileTouchOnly = activeSurfaceMode === 'mobile-web' ? 'true' : 'false';
    }
    catch { }
    try {
        document.body.dataset.jamosDesktopPointerOnly = activeSurfaceMode === 'desktop-web' ? 'true' : 'false';
    }
    catch { }
    try {
        document.body.dataset.jamosXRBrowserControllerOnly = 'false';
    }
    catch { }
    try {
        if (String(xrModeGate?.getMode?.() ?? '') === 'xr-browser-web') {
            xrModeGate.setMode('web');
            xrCore?.setMode?.('web');
            xrSystemGates?.setMode?.('web', reason);
        }
    }
    catch { }
}
function applyJamOSThreeSurfaceModeAuthority(reason = 'surface-mode-authority') {
    const activeSurfaceMode = getJamOSActiveSurfaceMode();
    try {
        document.documentElement.dataset.jamosActiveSurfaceMode = activeSurfaceMode;
    }
    catch { }
    try {
        document.body.dataset.jamosActiveSurfaceMode = activeSurfaceMode;
    }
    catch { }
    try {
        document.body.dataset.jamosSurfaceModeAuthorityReason = reason;
    }
    catch { }
    if (activeSurfaceMode === 'desktop-web' || activeSurfaceMode === 'mobile-web') {
        hardDisableXRBrowserWebControllerArtifactsOnNonXRBrowserWeb(reason + ':' + activeSurfaceMode);
        try {
            xrControlsMediaRuntime?.setVisible(false);
        }
        catch { }
        try {
            xrPanelsStorageRuntime?.setVisible(false);
        }
        catch { }
        try {
            xrGuidanceRuntime?.setVisible(false);
        }
        catch { }
        try {
            xrAuthoredWindowControlPresenter?.setVisible(false, reason + ':non-immersive-surface');
        }
        catch { }
        try {
            xrAuthoredStaticControlsPresenter?.setVisible(false, reason + ':non-immersive-surface');
        }
        catch { }
        try {
            xrSettingsAccessibilityPresenter?.requestClose(reason + ':non-immersive-surface');
        }
        catch { }
        try {
            releaseXRSystemOverviewPresenter(`${reason}:non-immersive-surface`);
        }
        catch { }
        try {
            xrOperatingInstructionsAuthoredPanelPresenter?.requestClose(reason + ':non-immersive-surface');
        }
        catch { }
        try {
            releaseInactiveXRProjectVideoPool?.(null, reason + ':non-immersive-surface');
        }
        catch { }
        try {
            rail?.setRuntimeMode?.('web');
        }
        catch { }
        try {
            rail?.setInputLocked?.(false);
        }
        catch { }
        try {
            rail?.setXRInputLock?.(false);
        }
        catch { }
    }
    else if (activeSurfaceMode === 'xr-browser-web') {
        try {
            document.body.dataset.jamosMobileTouchOnly = 'false';
        }
        catch { }
        try {
            document.body.dataset.jamosDesktopPointerOnly = 'false';
        }
        catch { }
        try {
            document.body.dataset.jamosXRBrowserControllerOnly = 'true';
        }
        catch { }
        try {
            document.body.classList.add('jamos-xr-browser-web-active');
        }
        catch { }
        try {
            rail?.setRuntimeMode?.('xr-browser-web');
        }
        catch { }
    }
    return activeSurfaceMode;
}
function buildJamOSThreeSurfaceModeAuthorityReport(reason = 'manual') {
    const activeSurfaceMode = getJamOSActiveSurfaceMode();
    const surface = (() => { try {
        return getJamOSBrowserSurface();
    }
    catch {
        return null;
    } })();
    const input = (() => { try {
        return jamosInputOwnershipDirector?.getReport?.() ?? null;
    }
    catch {
        return null;
    } })();
    const report = {
        reason,
        generatedAt: new Date().toISOString(),
        activeSurfaceMode,
        xrModeGateMode: (() => { try {
            return xrModeGate.getMode();
        }
        catch {
            return 'unknown';
        } })(),
        surfaceKind: surface?.kind ?? null,
        browserSurfaceMode: (() => { try {
            return getJamOSBrowserSurfaceMode();
        }
        catch {
            return null;
        } })(),
        deviceClass: surface?.deviceClass ?? null,
        runtimeSurface: surface?.runtimeSurface ?? null,
        inputOwnership: input,
        lanes: {
            desktopWeb: {
                active: activeSurfaceMode === 'desktop-web',
                browserCardRail: activeSurfaceMode === 'desktop-web',
                inputModel: 'mouse-keyboard-pointer',
                xrBrowserBridge: false,
                dualCursors: false,
                gamepadPolling: false,
            },
            mobileWeb: {
                active: activeSurfaceMode === 'mobile-web',
                browserCardRail: activeSurfaceMode === 'mobile-web',
                inputModel: 'touch-only',
                xrBrowserBridge: false,
                dualCursors: false,
                gamepadPolling: false,
            },
            xrBrowserWeb: {
                active: activeSurfaceMode === 'xr-browser-web',
                browserCardRail: activeSurfaceMode === 'xr-browser-web',
                inputModel: 'meta-quest-controller-raycast',
                xrBrowserBridge: activeSurfaceMode === 'xr-browser-web' && !!input?.xrBrowserWebSurfaceEnabled,
                dualCursors: (() => { try {
                    return !!xrBrowserWebDualCursorRuntime.visible;
                }
                catch {
                    return false;
                } })(),
                gamepadPolling: activeSurfaceMode === 'xr-browser-web',
            },
            immersiveXR: {
                active: activeSurfaceMode === 'immersive-xr',
                browserCardRail: false,
                xrBrowserBridge: false,
                immersiveInput: !!input?.xrImmersiveInputEnabled,
            },
        },
        invariants: {
            mobileCannotUseXRBrowserWeb: activeSurfaceMode !== 'mobile-web' || !input?.xrBrowserWebSurfaceEnabled,
            desktopCannotUseXRBrowserWeb: activeSurfaceMode !== 'desktop-web' || !input?.xrBrowserWebSurfaceEnabled,
            xrBrowserRequiresQuestToken: activeSurfaceMode !== 'xr-browser-web' || hasExplicitXRBrowserHmdRuntimeEvidence(),
            xrBrowserAndImmersiveNotBothEnabled: !(input?.xrBrowserWebSurfaceEnabled && input?.xrImmersiveInputEnabled),
        },
    };
    try {
        console.info('[Pass69.38.44][ThreeSurfaceModeAuthorityReport]', report);
    }
    catch { }
    return report;
}
try {
    window.__JAMOS_THREE_SURFACE_MODE_AUTHORITY_REPORT__ = (reason) => buildJamOSThreeSurfaceModeAuthorityReport(reason || 'manual');
}
catch { }
function hardDisableXRBrowserWebControllerArtifactsOnMobile(reason = 'mobile-boundary') {
    if (!isConfirmedHandheldMobileWebSurface())
        return;
    try {
        hideXRBrowserWebDualControllerCursorOverlay(reason);
    }
    catch { }
    try {
        clearXRWebDomPointerFallbackState();
    }
    catch { }
    try {
        clearXRWebControllerInputState();
    }
    catch { }
    try {
        document.body?.classList?.remove('jamos-xr-browser-web-active');
    }
    catch { }
    try {
        document.documentElement?.classList?.remove('jamos-xr-browser-web-modal-active');
    }
    catch { }
    try {
        if (String(xrModeGate?.getMode?.() ?? '') === 'xr-browser-web') {
            xrModeGate.setMode('web');
            xrCore?.setMode?.('web');
            xrSystemGates?.setMode?.('web', reason);
        }
    }
    catch { }
}
function isXRBrowserWebSurfacePolicyActive() {
    // xr-browser-web is allowed only on Meta Quest Browser. Stale classes, stale
    // mode flags, prior datasets, or mobile/tablet multi-touch can never activate
    // the XR browser surface by themselves.
    // â˜… FIX (mobile lag): this is a PURE predicate and must NOT mutate the DOM. It is called
    // from 15+ sites â€” layout, overlay, input and per-interaction paths (e.g. getActiveZenithExpander,
    // __isMobileViewportForOverlayUi). The prior version ran hardDisableXRBrowserWebControllerArtifactsOnMobile()
    // (overlay-hide + pointer/controller state clears + classList mutations) on EVERY call on
    // non-Quest devices, thrashing the DOM on mobile. The stale-state scrub now happens once on
    // surface transitions (ensureDesktopWebXrInactive / mode change / boot), not inside a hot predicate.
    if (!hasExplicitXRBrowserHmdRuntimeEvidence())
        return false;
    try {
        const surface = getJamOSBrowserSurface?.();
        if (surface?.kind === 'meta-quest-browser' || surface?.runtimeSurface === 'xr-browser-web')
            return true;
    }
    catch { }
    try {
        if (shouldUseXRBrowserLayout())
            return true;
    }
    catch { }
    try {
        if (String(xrModeGate?.getMode?.() ?? '') === 'xr-browser-web')
            return true;
    }
    catch { }
    return false;
}
function shouldUseHandheldMobileViewportUi() {
    // `isMobile` is the stable handheld policy resolved by JamOSBrowserSurfaceAuthority.
    // Width/coarse-pointer fallbacks are intentionally forbidden for xr-browser-web.
    if (isXRBrowserWebSurfacePolicyActive())
        return false;
    return !!isMobile || isConfirmedHandheldMobileWebSurface();
}
function isXRBrowserWebFlatSurfaceActive() {
    // Pass 69.38.44: stale DOM classes/datasets are no longer sufficient to make
    // desktop or handheld mobile behave like Meta Quest HMD Browser. The only
    // allowed xr-browser-web flat-surface authority is the current Quest/HMD
    // surface policy.
    // â˜… FIX (mobile lag): PURE predicate â€” no DOM mutation. (Previously scrubbed XR artifacts
    // on every call on non-Quest devices; the scrub now runs on surface transitions only.)
    try {
        if (!hasExplicitXRBrowserHmdRuntimeEvidence())
            return false;
        return isXRBrowserWebSurfacePolicyActive();
    }
    catch {
        return false;
    }
}
function shouldUseDomMobileSizing() {
    // Meta Quest HMD Browser is a browser-surface mode, not handheld mobile.
    // This predicate replaces old direct `isMobile` layout decisions for HUD/
    // shell controls so Quest panel narrow/coarse evidence cannot shove controls
    // off the visible browser surface.
    if (isXRBrowserWebFlatSurfaceActive())
        return false;
    return !!isMobile || isConfirmedHandheldMobileWebSurface();
}
function applyXRBrowserWebShellFit(reason = 'xr-browser-web-shell-fit') {
    const active = isXRBrowserWebFlatSurfaceActive();
    try {
        const html = document.documentElement;
        html.classList.toggle('jamos-xr-browser-web-shell-fit', active);
        if (active)
            html.dataset.jamosXrBrowserWebShellFit = reason;
        else
            delete html.dataset.jamosXrBrowserWebShellFit;
    }
    catch { }
    try {
        const body = document.body;
        body?.classList?.toggle('jamos-xr-browser-web-shell-fit', active);
        if (active && body)
            body.dataset.jamosXrBrowserWebShellFit = reason;
        else if (body)
            delete body.dataset.jamosXrBrowserWebShellFit;
    }
    catch { }
    if (!active)
        return;
    try {
        const hud = document.querySelector('.hud');
        if (hud) {
            hud.style.left = '50%';
            hud.style.right = 'auto';
            hud.style.bottom = '22px';
            hud.style.transform = 'translateX(-50%)';
            hud.style.maxWidth = 'min(92vw, 720px)';
            hud.style.alignItems = 'center';
            hud.style.gap = '10px';
            hud.style.pointerEvents = 'none';
            hud.dataset.jamosXrBrowserWebShellFit = reason;
        }
    }
    catch { }
    try {
        const title = document.querySelector('.title');
        if (title) {
            title.style.top = '34px';
            title.style.left = '50%';
            title.style.transform = 'translateX(-50%)';
            title.style.width = 'min(78vw, 560px)';
            title.style.maxWidth = 'min(78vw, 560px)';
            title.style.fontSize = '15px';
            title.style.pointerEvents = 'none';
            title.dataset.jamosXrBrowserWebShellFit = reason;
        }
    }
    catch { }
    try {
        const topButtons = [
            [document.getElementById('a11y-btn'), 'left'],
            [document.getElementById('ops-btn'), 'right'],
        ];
        for (const [btn, side] of topButtons) {
            if (!btn)
                continue;
            btn.style.position = 'fixed';
            btn.style.top = '16px';
            btn.style.left = side === 'left' ? '16px' : 'auto';
            btn.style.right = side === 'right' ? '16px' : 'auto';
            btn.style.maxWidth = 'min(36vw, 260px)';
            btn.style.overflow = 'hidden';
            btn.style.textOverflow = 'ellipsis';
            btn.style.whiteSpace = 'nowrap';
            btn.style.fontSize = '11px';
            btn.style.padding = '8px 13px';
            btn.style.transform = 'none';
            btn.style.zIndex = '10003';
            btn.dataset.jamosXrBrowserWebShellFit = reason;
        }
    }
    catch { }
    try {
        const mp3 = document.getElementById('media-player-root');
        if (mp3) {
            mp3.style.left = '50%';
            mp3.style.right = 'auto';
            mp3.style.top = '2px';
            mp3.style.maxWidth = 'min(82vw, 640px)';
            mp3.style.transformOrigin = 'top center';
            mp3.dataset.jamosXrBrowserWebShellFit = reason;
            mp3.querySelectorAll('.mp-full-controls,.mp-mini-controls').forEach((el) => {
                el.style.maxWidth = 'min(82vw, 640px)';
                el.style.boxSizing = 'border-box';
            });
        }
    }
    catch { }
    try {
        const playlist = document.getElementById('playlist-ui-root');
        if (playlist) {
            playlist.style.maxWidth = 'min(86vw, 680px)';
            playlist.style.left = '50%';
            playlist.style.right = 'auto';
            playlist.style.transformOrigin = 'top center';
            playlist.dataset.jamosXrBrowserWebShellFit = reason;
        }
    }
    catch { }
    try {
        const report = {
            pass: '69.38.40',
            reason,
            mode: String(xrModeGate?.getMode?.() ?? 'unknown'),
            route: String(route ?? 'unknown'),
            inner: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
            railPreserved: true,
            shellFitPolicy: 'dom-hud-and-backdrop-fit-only-cardrail-scale-preserved',
            backHiddenOnHome: String(route ?? 'home') === 'home',
        };
        window.__JAMOS_XR_BROWSER_WEB_SHELL_FIT_REPORT__ = () => report;
    }
    catch { }
}
function getOrCreateViewportMeta() {
    try {
        let meta = document.querySelector('meta[name="viewport"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'viewport';
            document.head?.appendChild(meta);
        }
        return meta;
    }
    catch {
        return null;
    }
}
// Tracks the last surface state applied by applyXRBrowserWebViewportStability so the
// html/body/canvas DOM reconcile only runs on an actual xr-browser-web <-> web transition
// (see the pass 69.38.35 mobile-lag fix inside the function). null = not yet applied.
let _xrViewportStabilityLastXrBrowserWeb = null;
function applyXRBrowserWebViewportStability(reason = 'viewport-stability') {
    const xrBrowserWeb = isXRBrowserWebSurfacePolicyActive();
    // Pass 69.38.35 â€” no runtime zoom lock. The previous pass used maximum-scale,
    // user-scalable=no, fixed 100dvw/100dvh sizing, inline zoom, and scroll resets.
    // On Meta Quest Browser that can preserve or amplify a panel zoom state before
    // Jam OS input is even released. Keep the normal responsive viewport meta and
    // invalidate rect caches only; do not manipulate browser zoom or canvas scale.
    try {
        const meta = getOrCreateViewportMeta();
        if (meta && meta.getAttribute('content') !== STANDARD_WEB_VIEWPORT_META) {
            meta.setAttribute('content', STANDARD_WEB_VIEWPORT_META);
        }
    }
    catch { }
    // â˜… FIX (pass 69.38.35 mobile-lag regression): pass 69.38.34 early-returned on the
    // non-xr-browser-web (mobile/desktop) path, so the html/body/canvas dataset + style
    // reconcile below NEVER ran on mobile. Pass 69.38.35 removed that guard, so the
    // continuous mobile viewport/scroll events ran ~20 DOM style mutations (and forced
    // touch-action:none on the canvas) every time â€” that is the mobile slowdown. The
    // reconcile only needs to run when the surface STATE actually changes (xr <-> web);
    // repeated same-state calls are a no-op. This restores pass 69.38.34 mobile behaviour
    // while keeping pass 69.38.35's Meta-Quest-only detection and stale-XR-state release.
    if (xrBrowserWeb !== _xrViewportStabilityLastXrBrowserWeb) {
        _xrViewportStabilityLastXrBrowserWeb = xrBrowserWeb;
        try {
            const html = document.documentElement;
            if (xrBrowserWeb)
                html.dataset.jamosXrBrowserWebViewportLocked = 'quest-only-no-zoom-lock';
            else
                delete html.dataset.jamosXrBrowserWebViewportLocked;
            html.style.removeProperty('touch-action');
            html.style.removeProperty('overscroll-behavior');
            html.style.removeProperty('-webkit-text-size-adjust');
            html.style.removeProperty('text-size-adjust');
            html.style.removeProperty('transform');
            try {
                html.style.zoom = '';
            }
            catch { }
        }
        catch { }
        try {
            const body = document.body;
            if (xrBrowserWeb)
                body.dataset.jamosXrBrowserWebViewportLocked = 'quest-only-no-zoom-lock';
            else
                delete body.dataset.jamosXrBrowserWebViewportLocked;
            body.style.removeProperty('touch-action');
            body.style.removeProperty('overscroll-behavior');
            body.style.removeProperty('-webkit-text-size-adjust');
            body.style.removeProperty('text-size-adjust');
            body.style.removeProperty('transform');
            try {
                body.style.zoom = '';
            }
            catch { }
        }
        catch { }
        try {
            const c = renderer?.domElement;
            if (c) {
                c.style.removeProperty('position');
                c.style.removeProperty('left');
                c.style.removeProperty('top');
                c.style.removeProperty('width');
                c.style.removeProperty('height');
                c.style.removeProperty('max-width');
                c.style.removeProperty('max-height');
                c.style.removeProperty('transform');
                try {
                    c.style.zoom = '';
                }
                catch { }
                // touch-action:none on the canvas is an XR-browser-web concern (controller-ray
                // routing). Pass 34 never applied it on mobile; only set it for xr-browser-web.
                if (xrBrowserWeb)
                    c.style.setProperty('touch-action', 'none');
                else
                    c.style.removeProperty('touch-action');
            }
        }
        catch { }
    }
    try { syncHandheldProjectGestureSurface(); } catch { }
    try {
        invalidateRendererRectCache();
    }
    catch { }
    try {
        applyXRBrowserWebShellFit(`${reason}:shell-fit`);
    }
    catch { }
    try {
        const vv = window.visualViewport;
        window.__JAMOS_XR_BROWSER_WEB_VIEWPORT_STABILITY_REPORT__ = () => ({
            pass: '69.38.35',
            reason,
            policy: 'Meta Quest Browser only; standard viewport meta; no runtime zoom/100dvw/fixed canvas lock',
            mode: (() => { try {
                return String(xrModeGate?.getMode?.() ?? 'unknown');
            }
            catch {
                return 'unknown';
            } })(),
            route: (() => { try {
                return String(route ?? 'unknown');
            }
            catch {
                return 'unknown';
            } })(),
            surface: (() => { try {
                return getJamOSBrowserSurface();
            }
            catch {
                return null;
            } })(),
            metaQuestEvidence: (() => { try {
                return hasExplicitXRBrowserHmdRuntimeEvidence();
            }
            catch {
                return false;
            } })(),
            isMobileConstant: !!isMobile,
            handheldMobileUi: shouldUseHandheldMobileViewportUi(),
            xrBrowserWebSurfacePolicyActive: isXRBrowserWebSurfacePolicyActive(),
            inner: { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: window.devicePixelRatio },
            visualViewport: vv ? { width: vv.width, height: vv.height, scale: vv.scale, offsetLeft: vv.offsetLeft, offsetTop: vv.offsetTop } : null,
            rendererRect: (() => {
                try {
                    const r = renderer.domElement.getBoundingClientRect();
                    return { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
                }
                catch {
                    return null;
                }
            })(),
            canvasStyle: (() => { try {
                return renderer.domElement.getAttribute('style');
            }
            catch {
                return null;
            } })(),
            viewportMeta: (() => { try {
                return document.querySelector('meta[name="viewport"]')?.content ?? null;
            }
            catch {
                return null;
            } })(),
            input: (() => { try {
                return window.__JAMOS_INPUT_OWNERSHIP_REPORT__?.() ?? null;
            }
            catch {
                return null;
            } })(),
            pointerTrace: (() => { try {
                return window.__JAMOS_XR_BROWSER_WEB_LAST_POINTER_TRACE__ ?? null;
            }
            catch {
                return null;
            } })(),
            controllerOnlyInput: (() => { try {
                return window.__JAMOS_XR_BROWSER_WEB_CONTROLLER_ONLY_INPUT_REPORT__?.('viewport-report') ?? null;
            }
            catch {
                return null;
            } })(),
        });
    }
    catch { }
}
// â”€â”€ XR-browser-web viewport listener OWNERSHIP (Pass 69.38.46) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// These viewport-stability listeners exist ONLY to drive applyXRBrowserWebViewportStability,
// which is a Meta-Quest-Browser concern. Pass 69.38.35 installed them globally, so on mobile
// they woke on every visualViewport scroll/resize/URL-bar event â€” the mobile-lag regression.
// Per the 38_46 boundary rule they are now OWNED by the xr-browser-web surface: installed only
// while xr-browser-web is active, uninstalled otherwise. On mobile/desktop they never run, so
// there is nothing to wake. Named handlers (not inline arrows) so they can be removed.
let _xrbwViewportListenersInstalled = false;
let _xrbwVvDebounceT = null;
let _xrbwViewportListenerSyncCount = 0;
function _xrbwRerun(reason) { try {
    applyXRBrowserWebViewportStability(reason);
}
catch { } }
function _xrbwRerunDebounced(reason) {
    if (_xrbwVvDebounceT)
        clearTimeout(_xrbwVvDebounceT);
    _xrbwVvDebounceT = setTimeout(() => { _xrbwVvDebounceT = null; _xrbwRerun(reason); }, 160);
}
function _xrbwOnWindowResize() { _xrbwRerun('window-resize'); }
function _xrbwOnOrientationChange() { _xrbwRerun('orientationchange'); }
function _xrbwOnVvResize() { _xrbwRerunDebounced('visualViewport-resize'); }
function _xrbwOnVvScroll() { _xrbwRerunDebounced('visualViewport-scroll'); }
function _xrbwOnGestureStart(event) {
    if (!isXRBrowserWebSurfacePolicyActive())
        return;
    try {
        event.preventDefault();
    }
    catch { }
    _xrbwRerun('gesturestart-prevented-no-zoom-mutation');
}
function _xrbwOnWheel(event) {
    if (!isXRBrowserWebSurfacePolicyActive())
        return;
    if (!event.ctrlKey && !event.metaKey)
        return;
    try {
        event.preventDefault();
    }
    catch { }
    _xrbwRerun('wheel-zoom-prevented-no-zoom-mutation');
}
function installXRBrowserWebViewportListeners() {
    if (_xrbwViewportListenersInstalled)
        return;
    _xrbwViewportListenersInstalled = true;
    try {
        window.addEventListener('resize', _xrbwOnWindowResize, { passive: true });
    }
    catch { }
    try {
        window.addEventListener('orientationchange', _xrbwOnOrientationChange, { passive: true });
    }
    catch { }
    try {
        window.visualViewport?.addEventListener('resize', _xrbwOnVvResize, { passive: true });
    }
    catch { }
    try {
        window.visualViewport?.addEventListener('scroll', _xrbwOnVvScroll, { passive: true });
    }
    catch { }
    try {
        document.addEventListener('gesturestart', _xrbwOnGestureStart, { passive: false });
    }
    catch { }
    try {
        document.addEventListener('wheel', _xrbwOnWheel, { passive: false, capture: true });
    }
    catch { }
}
function uninstallXRBrowserWebViewportListeners() {
    if (!_xrbwViewportListenersInstalled)
        return;
    _xrbwViewportListenersInstalled = false;
    if (_xrbwVvDebounceT) {
        clearTimeout(_xrbwVvDebounceT);
        _xrbwVvDebounceT = null;
    }
    try {
        window.removeEventListener('resize', _xrbwOnWindowResize);
    }
    catch { }
    try {
        window.removeEventListener('orientationchange', _xrbwOnOrientationChange);
    }
    catch { }
    try {
        window.visualViewport?.removeEventListener('resize', _xrbwOnVvResize);
    }
    catch { }
    try {
        window.visualViewport?.removeEventListener('scroll', _xrbwOnVvScroll);
    }
    catch { }
    try {
        document.removeEventListener('gesturestart', _xrbwOnGestureStart);
    }
    catch { }
    try {
        document.removeEventListener('wheel', _xrbwOnWheel, { capture: true });
    }
    catch { }
}
// Install/uninstall the XR-browser-web viewport listeners to match the active surface.
// Must run on boot and every surface/mode transition (xr-browser-web activate/deactivate,
// immersive entry/exit). On mobile-web/desktop-web this guarantees the listeners are absent.
function syncXRBrowserWebViewportListenerOwnership(reason) {
    _xrbwViewportListenerSyncCount++;
    let shouldInstall = false;
    try {
        shouldInstall = isXRBrowserWebSurfacePolicyActive();
    }
    catch {
        shouldInstall = false;
    }
    if (shouldInstall) {
        installXRBrowserWebViewportListeners();
    }
    else {
        uninstallXRBrowserWebViewportListeners();
    }
    // One reconcile for the current surface (state-guarded: a single DOM pass on the first
    // transition, then a no-op). With listeners uninstalled on mobile, nothing re-triggers it.
    _xrbwRerun(`ownership-${shouldInstall ? 'install' : 'release'}:${reason}`);
}
syncXRBrowserWebViewportListenerOwnership('boot');
// â”€â”€ Pass 69.38.46 boundary audit (read-only diagnostic; no UI) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// window.__JAMOS_38_35_MOBILE_REGRESSION_AUDIT__() proves the XR-browser-web viewport
// listeners are NOT installed on mobile/desktop (the 38_35 regression) and reports owned
// listener state + any violations. Aliased to __JAMOS_SURFACE_MODE_BOUNDARY_REPORT__.
try {
    const _boundaryAudit = () => {
        const surface = (() => { try {
            return getJamOSActiveSurfaceMode();
        }
        catch {
            return 'unknown';
        } })();
        const xrbwActive = (() => { try {
            return isXRBrowserWebSurfacePolicyActive();
        }
        catch {
            return false;
        } })();
        const violations = [];
        if (surface === 'mobile-web' && _xrbwViewportListenersInstalled)
            violations.push('mobile-web-with-xr-browser-web-viewport-listeners-installed');
        if (surface === 'desktop-web' && _xrbwViewportListenersInstalled)
            violations.push('desktop-web-with-xr-browser-web-viewport-listeners-installed');
        if (surface === 'xr-browser-web' && !xrbwActive)
            violations.push('xr-browser-web-without-confirmed-quest-policy');
        return {
            tag: 'pass69.38.46-38_35-mobile-regression-reversal',
            activeSurfaceMode: surface,
            isXRBrowserWebSurfacePolicyActive: xrbwActive,
            isMobileConstant: !!isMobile,
            handheldMobileViewportUi: (() => { try {
                return shouldUseHandheldMobileViewportUi();
            }
            catch {
                return false;
            } })(),
            listenerOwnership: {
                xrBrowserWebViewportListenersInstalled: _xrbwViewportListenersInstalled,
                ownershipSyncCount: _xrbwViewportListenerSyncCount,
                viewportStabilityLastSurfaceState: _xrViewportStabilityLastXrBrowserWeb,
            },
            rules: [
                'xr-browser-web-listeners-owned-by-xr-browser-web-only',
                'mobile-touch-never-enters-quest-ray-bridge',
                'desktop-web-never-enters-xr-browser-web-bridge',
                'visualViewport-quest-stability-not-installed-on-mobile',
            ],
            violations,
            clean: violations.length === 0,
        };
    };
    window.__JAMOS_38_35_MOBILE_REGRESSION_AUDIT__ = _boundaryAudit;
    window.__JAMOS_SURFACE_MODE_BOUNDARY_REPORT__ = _boundaryAudit;
}
catch { }
// Pass 69.38.35 â€” XR-browser-web / mobile boundary correction.
// In the flat Quest browser surface, controller rays may be delivered as
// mouse-like pointer events. Handheld/mobile touch events are explicitly not a
// valid xr-browser-web CardRail input source. This keeps the Quest controller
// experience separate from desktop mouse and handheld mobile touch behavior.
function isXRBrowserWebControllerPointerType(event) {
    if (!hasExplicitXRBrowserHmdRuntimeEvidence())
        return false;
    // In Meta Quest Browser, controller ray/select events can be delivered as
    // mouse, pen, empty, or even touch-flavored pointer events by the flat browser
    // surface. Since xr-browser-web is now Quest-only, pointerType no longer needs
    // to distinguish mobile from Quest. Mobile never reaches this mode.
    const pointerType = String(event?.pointerType ?? '').toLowerCase();
    return pointerType === '' || pointerType === 'mouse' || pointerType === 'pen' || pointerType === 'touch';
}
function blockXRBrowserWebTouchEvent(event) {
    // Pass 69.38.35 â€” no capture-phase Quest touch blocking. The boundary is now
    // enforced by Meta Quest Browser classification, not by pointerType. Blocking
    // touch events here prevented Quest controller ray/select from entering Jam OS
    // when Meta Browser delivered those rays as touch-like events.
    if (!isXRBrowserWebSurfacePolicyActive())
        return;
    try {
        window.__JAMOS_XR_BROWSER_WEB_LAST_TOUCH_BLOCK__ = {
            type: event.type,
            pass: '69.38.35',
            reason: 'not-blocked-meta-quest-browser-pointerType-may-be-touch',
            timestamp: (() => { try {
                return performance.now();
            }
            catch {
                return Date.now();
            } })(),
        };
    }
    catch { }
}
function installXRBrowserWebControllerOnlyInputGuards() {
    // Classification now does the protection: only Meta Quest Browser can become
    // xr-browser-web. Do not globally block touch events, because Meta Quest
    // controller rays may be surfaced to the page as touch-flavored pointer events.
    try {
        document.addEventListener('pointerdown', (event) => {
            if (!isXRBrowserWebSurfacePolicyActive())
                return;
            if (isXRBrowserWebControllerPointerType(event))
                return;
            try {
                event.preventDefault();
            }
            catch { }
            try {
                event.stopPropagation();
            }
            catch { }
            try {
                clearXRWebDomPointerFallbackState();
            }
            catch { }
        }, { passive: false, capture: true });
    }
    catch { }
}
installXRBrowserWebControllerOnlyInputGuards();
// Zenith foreground overlay render path:
// - main canvas renders the background scene + non-zenith cards
// - BlurGlassCard injects a DOM backdrop-filter layer above the main canvas
// - a second transparent WebGL canvas renders the active zenith card above that blur layer
const ZENITH_FOREGROUND_LAYER = 14;
const zenithOverlayHost = document.createElement("div");
zenithOverlayHost.id = "zenith-foreground-overlay-host";
zenithOverlayHost.dataset.jamosDomOnly = "true";
zenithOverlayHost.setAttribute("aria-hidden", "true");
zenithOverlayHost.style.position = "fixed";
zenithOverlayHost.style.left = "0px";
zenithOverlayHost.style.top = "0px";
zenithOverlayHost.style.width = "1px";
zenithOverlayHost.style.height = "1px";
zenithOverlayHost.style.pointerEvents = "none";
zenithOverlayHost.style.zIndex = "9001";
zenithOverlayHost.style.background = "transparent";
zenithOverlayHost.style.overflow = "hidden";
zenithOverlayHost.style.contain = "layout style paint size";
zenithOverlayHost.style.display = "none";
document.body.appendChild(zenithOverlayHost);
const zenithOverlayCanvas = document.createElement("canvas");
zenithOverlayCanvas.id = "zenith-foreground-overlay-canvas";
zenithOverlayCanvas.setAttribute("aria-hidden", "true");
zenithOverlayCanvas.style.position = "absolute";
zenithOverlayCanvas.style.inset = "0";
zenithOverlayCanvas.style.width = "100%";
zenithOverlayCanvas.style.height = "100%";
zenithOverlayCanvas.style.display = "block";
zenithOverlayCanvas.style.pointerEvents = "none";
zenithOverlayCanvas.style.background = "transparent";
zenithOverlayHost.appendChild(zenithOverlayCanvas);
const zenithOverlayRenderer = new THREE.WebGLRenderer({
    canvas: zenithOverlayCanvas,
    antialias: true,
    alpha: true,
    premultipliedAlpha: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: SHOULD_BOOT_WITH_PRESERVE_DRAWING_BUFFER,
});
zenithOverlayRenderer.outputColorSpace = THREE.SRGBColorSpace;
zenithOverlayRenderer.toneMapping = THREE.ACESFilmicToneMapping;
zenithOverlayRenderer.toneMappingExposure = 1.15;
zenithOverlayRenderer.autoClear = true;
zenithOverlayRenderer.setClearColor(0x000000, 0);
zenithOverlayRenderer.domElement.style.touchAction = "none";
zenithOverlayRenderer.domElement.style.pointerEvents = "none";
let __zenithOverlayCssW = -1;
let __zenithOverlayCssH = -1;
let __zenithOverlayCssL = Number.NaN;
let __zenithOverlayCssT = Number.NaN;
let __zenithForegroundCardIndex = -1;
// â˜… PERF: Shared renderer canvas rect cache â€“ avoids 3-5 redundant getBoundingClientRect() per frame.
// Both overlay sync functions, toNDC(), and __isClientPointWithinRenderer() all need the same rect.
let __rendererRectCache = null;
let __rendererRectFrame = -1;
function getRendererRect() {
    const frame = __rendererRectFrame;
    // Invalidate once per animation frame (lazy; first caller each frame pays the cost).
    const currentFrame = performance.now() | 0; // cheap integer frame id
    if (!__rendererRectCache || frame !== currentFrame) {
        __rendererRectCache = renderer.domElement.getBoundingClientRect();
        __rendererRectFrame = currentFrame;
    }
    return __rendererRectCache;
}
function invalidateRendererRectCache() {
    __rendererRectFrame = -1;
    __rendererRectCache = null;
}
function syncZenithOverlayCanvasBounds(force = false) {
    const rect = getRendererRect();
    const left = Math.round(rect.left);
    const top = Math.round(rect.top);
    const width = Math.max(1, Math.round(rect.width || innerWidth));
    const height = Math.max(1, Math.round(rect.height || innerHeight));
    if (force ||
        left !== __zenithOverlayCssL ||
        top !== __zenithOverlayCssT ||
        width !== __zenithOverlayCssW ||
        height !== __zenithOverlayCssH) {
        __zenithOverlayCssL = left;
        __zenithOverlayCssT = top;
        __zenithOverlayCssW = width;
        __zenithOverlayCssH = height;
        zenithOverlayHost.style.left = `${left}px`;
        zenithOverlayHost.style.top = `${top}px`;
        zenithOverlayHost.style.width = `${width}px`;
        zenithOverlayHost.style.height = `${height}px`;
        zenithOverlayRenderer.setPixelRatio(computeAdaptivePixelRatio());
        zenithOverlayRenderer.setSize(width, height, false);
    }
}
syncZenithOverlayCanvasBounds(true);
try {
    window.__JAMOS_ZENITH_OVERLAY_CANVAS__ = zenithOverlayRenderer.domElement;
}
catch { }
// TTS Orb Overlay: dedicated transparent canvas to avoid CardRail/postpass render conflicts.
// IMPORTANT: we lock the overlay to the *main renderer canvas bounds* (not document.body full size)
// so the orb keeps the same visual scale/projection space as the main scene.
const orbOverlayHost = document.createElement("div");
orbOverlayHost.id = "tts-orb-overlay-host";
orbOverlayHost.dataset.jamosDomOnly = "true";
orbOverlayHost.setAttribute("aria-hidden", "true");
orbOverlayHost.style.position = "fixed";
orbOverlayHost.style.left = "0px";
orbOverlayHost.style.top = "0px";
orbOverlayHost.style.width = "1px";
orbOverlayHost.style.height = "1px";
orbOverlayHost.style.pointerEvents = "none";
orbOverlayHost.style.zIndex = "1004"; // above main WebGL, below most UI overlays (adjust if needed)
orbOverlayHost.style.background = "transparent";
orbOverlayHost.style.overflow = "hidden";
orbOverlayHost.style.contain = "layout style paint size";
document.body.appendChild(orbOverlayHost);
const orbCanvas = document.createElement("canvas");
orbCanvas.id = "tts-orb-overlay-canvas";
orbCanvas.setAttribute("aria-hidden", "true");
orbCanvas.style.position = "absolute";
orbCanvas.style.inset = "0";
orbCanvas.style.width = "100%";
orbCanvas.style.height = "100%";
orbCanvas.style.display = "block";
orbCanvas.style.pointerEvents = "none";
orbCanvas.style.background = "transparent";
orbOverlayHost.appendChild(orbCanvas);
const orbRenderer = new THREE.WebGLRenderer({
    canvas: orbCanvas,
    antialias: true,
    alpha: true,
    premultipliedAlpha: false, // critical for additive glow on transparent canvas (prevents white compositor blowout)
    powerPreference: "high-performance",
    preserveDrawingBuffer: SHOULD_BOOT_WITH_PRESERVE_DRAWING_BUFFER,
});
orbRenderer.outputColorSpace = THREE.SRGBColorSpace;
orbRenderer.toneMapping = THREE.NoToneMapping;
orbRenderer.autoClear = true;
orbRenderer.setClearColor(0x000000, 0);
orbRenderer.domElement.style.touchAction = "none";
orbRenderer.domElement.style.pointerEvents = "none";
let __orbOverlayCssW = -1;
let __orbOverlayCssH = -1;
let __orbOverlayCssL = Number.NaN;
let __orbOverlayCssT = Number.NaN;
function syncTTSOrbOverlayCanvasBounds(force = false) {
    const rect = getRendererRect();
    const left = Math.round(rect.left);
    const top = Math.round(rect.top);
    const width = Math.max(1, Math.round(rect.width || innerWidth));
    const height = Math.max(1, Math.round(rect.height || innerHeight));
    if (force ||
        left !== __orbOverlayCssL ||
        top !== __orbOverlayCssT ||
        width !== __orbOverlayCssW ||
        height !== __orbOverlayCssH) {
        __orbOverlayCssL = left;
        __orbOverlayCssT = top;
        __orbOverlayCssW = width;
        __orbOverlayCssH = height;
        orbOverlayHost.style.left = `${left}px`;
        orbOverlayHost.style.top = `${top}px`;
        orbOverlayHost.style.width = `${width}px`;
        orbOverlayHost.style.height = `${height}px`;
        orbRenderer.setPixelRatio(computeAdaptivePixelRatio());
        orbRenderer.setSize(width, height, false);
    }
}
syncTTSOrbOverlayCanvasBounds(true);
try {
    window.__JAMOS_TTS_ORB_CANVAS__ = orbRenderer.domElement;
}
catch { }
try {
    window.__JAMOS_TTS_ORB_OVERLAY_HOST__ = orbOverlayHost;
}
catch { }
let __mobileOrbBadgeFade = 0;
let __mobileOrbBadgeTarget = 0;
// â˜… PERF: last-written values so we only touch the DOM when they actually change.
let __mobileOrbBadgeLastBlur = -1;
let __mobileOrbBadgeLastDim = -1;
function syncMobileOrbOverlayAndBadgeState(dt) {
    const orbVisible = !!(ttsOrb?.object3d?.visible);
    const mobileRailOrbVisible = !!(isMobile && layout === "rail" && orbVisible);
    __mobileOrbBadgeTarget = mobileRailOrbVisible ? 1 : 0;
    const d = Math.max(0, Math.min(0.05, dt || 0));
    const speed = __mobileOrbBadgeTarget > __mobileOrbBadgeFade ? 10.5 : 8.25;
    __mobileOrbBadgeFade += (__mobileOrbBadgeTarget - __mobileOrbBadgeFade) * (1 - Math.exp(-speed * d));
    if (__mobileOrbBadgeFade < 0.001)
        __mobileOrbBadgeFade = 0;
    if (__mobileOrbBadgeFade > 0.999)
        __mobileOrbBadgeFade = 1;
    try {
        const instructionsOpen = !!__getOperatingInstructionsHeaderOrbTarget();
        if (instructionsOpen && orbVisible) {
            orbOverlayHost.style.zIndex = "10050";
        }
        else if (isMobile) {
            orbOverlayHost.style.zIndex = orbVisible ? "10006" : "1004";
        }
        else {
            orbOverlayHost.style.zIndex = "1004";
        }
    }
    catch { }
    if (!badgeImg)
        return;
    const blurPx = 10 * __mobileOrbBadgeFade;
    const dimOpacity = 1 - (0.86 * __mobileOrbBadgeFade);
    // â˜… PERF: only touch the DOM when the value actually changed. When the orb fade is
    // settled (the common case, every frame the orb is steadily shown/hidden) this skips
    // a per-frame style write + CSS blur/drop-shadow re-parse. Visually identical.
    const blurR = Math.round(blurPx * 100) / 100;
    const dimR = Math.round(dimOpacity * 1000) / 1000;
    if (blurR !== __mobileOrbBadgeLastBlur || dimR !== __mobileOrbBadgeLastDim) {
        __mobileOrbBadgeLastBlur = blurR;
        __mobileOrbBadgeLastDim = dimR;
        badgeImg.style.opacity = `${dimR.toFixed(3)}`;
        badgeImg.style.filter = `blur(${blurR.toFixed(2)}px) drop-shadow(0 0 12px rgba(120,200,255,.65))`;
    }
}
// Enforce touch-action on body to prevent overscroll bounce
document.body.style.touchAction = "none";
document.body.style.overflow = "hidden";
renderer.toneMappingExposure = 1.15;
/*â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  Pass 69.11 â€” Web/XR Scene Shell Separation.

  Browser and XR visuals no longer share one THREE.Scene/camera. Two independent
  shells are created from the SAME WebGLRenderer:

    webShell : browser / desktop / mobile / xr-browser-web 3D presentation.
    xrShell  : immersive AR/VR presentation.

  Contract:
    - webShell.scene  !== xrShell.scene   (separate scene graphs)
    - webShell.camera !== xrShell.camera  (separate camera objects)
    - The post-processing composer renders ONLY webShell.scene + webShell.camera.
    - JamOSXRAdapter receives ONLY xrShell.scene + xrShell.camera.
    - During an active WebXR session the real headset view is driven by
      renderer.xr / the XR runtime per-eye cameras. xrReferenceCamera is the
      minimal reference object passed to renderer.render(xrScene, xrReferenceCamera);
      Three.js writes the head pose into its matrixWorld each XR frame. Nothing
      here manually orbits or fakes the headset camera.

  Inside this file `scene`/`camera` continue to name the BROWSER (web) shell so
  the ~85 browser-context references stay correct; XR-context code uses
  `xrScene`/`xrReferenceCamera` explicitly.
â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€*/
const __jamosCameraConfig = { fov: 45, aspect: innerWidth / innerHeight, near: 0.01, far: 100, position: { x: 0, y: 1.0, z: 5.0 } };
const webShell = createJamOSWebSceneShell(renderer, __jamosCameraConfig);
const xrShell = createJamOSXRSceneShell(renderer, __jamosCameraConfig);
// Browser shell handles (existing code keeps using `scene`/`camera`).
const scene = webShell.scene;
const webCamera = webShell.camera;
// XR shell handles. xrReferenceCamera is NEVER the same object as webCamera.
const xrScene = xrShell.scene;
const xrReferenceCamera = xrShell.camera;
// PASS69.196 â€” headset verification for the fixed-foveation rectangle fix.
// Call window.__JAMOS_XR_CONTEXT_REPORT__() after entering XR. The production
// values must report configuredFoveationPolicy: 0 and effectiveFoveation: 0.
try {
    const diagnosticWindow = window;
    diagnosticWindow.__JAMOS_XR_CONTEXT_REPORT__ = () => {
        const session = renderer.xr.getSession();
        const report = {
            presenting: renderer.xr.isPresenting,
            visibilityState: session?.visibilityState ?? null,
            baseLayerType: (() => {
                try {
                    return renderer.xr.getBaseLayer()?.constructor?.name ?? "none";
                }
                catch {
                    return "unknown";
                }
            })(),
            imageQualityPolicy: session?.__jamosXRImageQualityPolicy ?? null,
            configuredFoveationPolicy: session?.__jamosFoveationPolicy ?? 0,
            effectiveFoveation: (() => {
                try {
                    return renderer.xr.getFoveation();
                }
                catch {
                    return null;
                }
            })(),
            framebufferScaleFactor: 1.0,
            contextAttributes: renderer.getContext().getContextAttributes?.() ?? null,
            threeRevision: THREE.REVISION,
        };
        console.info("[JamOS XR context report]", report);
        return report;
    };
}
catch { }
let xrRendererSessionSnapshot = null;
function acquireXRRendererSessionOwnership() {
    if (xrRendererSessionSnapshot)
        return;
    xrRendererSessionSnapshot = {
        toneMapping: renderer.toneMapping,
        toneMappingExposure: renderer.toneMappingExposure,
    };
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    xrScene.environment = null;
    (renderer.userData ??= {}).jamosXRRendererOwner = 'immersive-xr';
}
function releaseXRRendererSessionOwnership() {
    const prior = xrRendererSessionSnapshot;
    if (!prior)
        return;
    renderer.toneMapping = prior.toneMapping;
    renderer.toneMappingExposure = prior.toneMappingExposure;
    xrRendererSessionSnapshot = null;
    (renderer.userData ??= {}).jamosXRRendererOwner = 'browser';
}
const orbScene = new THREE.Scene();
// Pass 69.11: expose window.__JAMOS_SCENE_SHELL_REPORT__ alongside the existing
// Pass 69.7-69.10 diagnostics. Root getters are lazy closures resolved only at
// report time, so they safely reference roots declared later in this module.
installJamOSSceneShellDiagnostic({
    browserCardRail: () => (rail?.object3d ?? null),
    browserGrid: () => grid,
    browserBackdrop: () => backdrop,
    xrBackground: () => (xrAdapter?.background?.root ?? null),
    xrFrontStage: () => xrFrontStageRoot,
    immersiveCardRail: () => (immersiveCardRailXR ?? spatialCardRailXR ?? null),
    browserTTSOrb: () => (ttsOrb?.object3d ?? null),
    xrTTSOrb: () => (xrTTSOrb?.object3d ?? null),
    // Pass 69.13: secondary leakage-prone roots (update-ownership proof).
    spatialSpotlight3D: () => (spatialSpotlight3D?.root ?? null),
    immersiveHolographicSyntaxSpotlight: () => (immersiveHolographicSyntaxSpotlight?.root ?? immersiveHolographicSyntaxSpotlight ?? null),
    spatialGridRailBackButtons: () => (spatialGridRailBackButtons?.root ?? null),
    flyingBadgesXR: () => (flyingBadgesXR?.root ?? null),
    xrSectionVisuals: () => (xrSectionVisuals?.root ?? null),
    xrSkillsBackdrop: () => (xrSkillsBackdrop?.root ?? null),
    browserSectionVisuals: () => (sectionVisuals?.root ?? null),
    browserSkillsBackdrop: () => (skillsBackdrop?.root ?? null),
    browserFlyingBadges: () => (flyingBadges?.root ?? null),
    browserSpot: () => (spot ?? null),
    browserSyntaxSpot: () => (syntaxSpot ?? null),
    browserVideoModal: () => (videoModalSystem?.modalMesh ?? null),
    xrVideoModal: () => (spatialProjectVideoModalSystem?.modalMesh ?? null),
}, {
    getMode: () => { try {
        return String(xrModeGate?.getMode?.() ?? xrModeGate?.mode ?? 'web');
    }
    catch {
        return 'web';
    } },
    getXrSessionPhase: () => { try {
        return String(getXRSessionPhase());
    }
    catch {
        return 'unknown';
    } },
    isRendererPresenting: () => { try {
        return !!renderer?.xr?.isPresenting;
    }
    catch {
        return false;
    } },
    getActiveRenderAuthority: () => getJamOSActiveRenderAuthority(),
    // Pass 69.12: report actual render authority, not just renderer-presenting.
    // The web composer is allowed only while the web shell owns rendering. This
    // prevents diagnostics from masking a stale composer.render() during XR entry,
    // immersed, or exit transition windows.
    isComposerRenderingWeb: () => {
        try {
            return getJamOSActiveRenderAuthority() === 'web' && !renderer?.xr?.isPresenting;
        }
        catch {
            return false;
        }
    },
    // The XR frame loop renders the XR shell only while the XR shell owns rendering.
    isXRLoopRenderingXR: () => {
        try {
            return getJamOSActiveRenderAuthority() === 'xr' && !!renderer?.xr?.isPresenting;
        }
        catch {
            return false;
        }
    },
});
// â”€â”€ Pass 69.13/69.14: Runtime Dormancy Authority â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Single source of truth for runtime "lanes". Pass 69.11 separated webScene /
// xrScene, but tickXR still drove browser-owned visual systems (CardRail
// transform, SectionVisuals, SkillsBackdrop, spotlight/syntax-spot meshes,
// VideoModalSystem, AgentScanningShield) every immersive frame. Those roots
// live in webScene and are not rendered during XR, so the work was invisible
// AND harmful (wasted XR-critical-path CPU + web-transform corruption + a media
// loading entry point). This authority gates those updates and proves update
// ownership at runtime.
const runtimeDormancy = new JamOSRuntimeDormancyAuthority({
    isImmersiveXRActive: () => {
        try {
            if (renderer?.xr?.isPresenting)
                return true;
        }
        catch { }
        try {
            return !!xrModeGate?.isImmersiveXR?.();
        }
        catch { }
        try {
            const m = String(xrModeGate?.getMode?.() ?? '');
            return m === 'xr-vr' || m === 'xr-ar';
        }
        catch { }
        return false;
    },
    getMode: () => { try {
        return String(xrModeGate?.getMode?.() ?? xrModeGate?.mode ?? 'web');
    }
    catch {
        return 'web';
    } },
    getActiveRenderAuthority: () => { try {
        return String(getJamOSActiveRenderAuthority());
    }
    catch {
        return 'web';
    } },
    isRendererPresenting: () => { try {
        return !!renderer?.xr?.isPresenting;
    }
    catch {
        return false;
    } },
});
try {
    runtimeDormancy.installDiagnostics();
}
catch { }
try {
    window.__JAMOS_RUNTIME_DORMANCY_AUTHORITY__ = runtimeDormancy;
}
catch { }
// â”€â”€ Pass 69.15: Developer Finalization Mode (dedicated policy module) â”€â”€â”€â”€â”€â”€â”€
// Restores/recreates the dedicated finalization policy layer as a real module
// (not a single inline condition). ON by default for this debugging phase. It
// broadly suppresses optional audio/video LOADING + PLAYBACK + video-texture
// creation while preserving MP3/player UI structure, playlist/card semantic
// state, and placeholder state. PNG/box-art/UI/XR textures are unaffected.
const developerFinalizationMode = getJamOSDeveloperFinalizationMode();
const mediaProxyAuthority = getJamOSMediaProxyAuthority();
const isDownloadSafeDropInAudioManifest = () => /download-safe|drop-in-manifest/i.test(String(autoPlaylistSourceMode ?? ''));
const hasRealOrDropInPlaylistTracks = () => {
    // A download-safe drop-in manifest lists intended /audio files, but those files
    // are intentionally not bundled in the ZIP. Do not treat that manifest as proof
    // that real playlist media exists; otherwise the proxy music is suppressed and
    // the MP3 player can report â€œplayingâ€ while its current /audio/*.mp3 source 404s.
    if (isDownloadSafeDropInAudioManifest())
        return false;
    return Array.isArray(autoTracks) && autoTracks.some((t) => !!String(t?.src ?? '').trim() && !/media_proxy/i.test(String(t?.src ?? '')));
};
try {
    developerFinalizationMode.setContext({
        getPlaylistTrackCount: () => { try {
            return music?.getPlaylist?.()?.length ?? music?.playlist?.length ?? 0;
        }
        catch {
            return 0;
        } },
        getPlaceholderTrackCount: () => {
            try {
                const pl = music?.getPlaylist?.() ?? music?.playlist ?? [];
                return Array.isArray(pl) ? pl.filter((t) => !t?.src || /placeholder|fallback/i.test(String(t?.src ?? ''))).length : 0;
            }
            catch {
                return 0;
            }
        },
    });
}
catch { }
try {
    developerFinalizationMode.installDiagnostics();
}
catch { }
try {
    window.__JAMOS_DEVELOPER_FINALIZATION_MODE__ = developerFinalizationMode;
}
catch { }
// Bridge: the dormancy authority's heavy-media gate now delegates to the
// dedicated finalization policy so both report consistently.
try {
    runtimeDormancy.setDeveloperFinalizationMode(developerFinalizationMode.shouldSuppressHeavyMediaLoading());
}
catch { }
try {
    mediaProxyAuthority.setContext({
        getPolicy: () => developerFinalizationMode.getMediaRuntimePolicy(),
        isDeveloperFinalizationEnabled: () => developerFinalizationMode.isEnabled(),
        hasRealPlaylistTracks: () => hasRealOrDropInPlaylistTracks(),
        getCurrentSemanticMediaId: () => { try {
            return `${route}:${layout}:${getActiveImmersiveRailIndex?.() ?? 0}`;
        }
        catch {
            return null;
        } },
    });
    mediaProxyAuthority.installDiagnostics();
    window.__JAMOS_MEDIA_PROXY_AUTHORITY__ = mediaProxyAuthority;
}
catch { }
try {
    installJamOSProductionMediaResolverDiagnostics();
    // MP03: refresh metadata only, never preload remote media in the warm queue.
    setTimeout(() => { void refreshWebHostedMediaCatalog(); }, 1800);
}
catch { }
try {
    const warmInputs = [];
    try {
        for (const track of (Array.isArray(autoTracks) ? autoTracks : [])) {
            const src = String(track?.src ?? '').trim();
            if (src)
                warmInputs.push({ src, kind: 'audio', label: String(track?.title ?? '') });
        }
    }
    catch { }
    try {
        const sections = SECTIONS;
        for (const routeKey of Object.keys(sections ?? {})) {
            const items = Array.isArray(sections?.[routeKey]?.items) ? sections[routeKey].items : [];
            for (const item of items) {
                const label = String(item?.label ?? item?.id ?? routeKey);
                const videoSrc = String(item?.video?.src ?? '').trim();
                if (videoSrc)
                    warmInputs.push({ src: videoSrc, kind: 'video', label });
                const poster = String(item?.video?.poster ?? item?.poster ?? item?.boxart ?? '').trim();
                if (poster)
                    warmInputs.push({ src: poster, kind: 'boxart', label });
                for (const icon of [].concat(item?.techIcons ?? [], item?.leftIcons ?? [], item?.rightIcons ?? [])) {
                    if (icon)
                        warmInputs.push({ src: String(icon), kind: 'doc_icon', label: String(icon) });
                }
            }
        }
    }
    catch { }
    warmJamOSProductionMedia(warmInputs, 'boot-welcome-background-root-first-media-proof');
}
catch { }
try {
    window.addEventListener('jamos:developer-finalization-policy-change', () => {
        try {
            runtimeDormancy.setDeveloperFinalizationMode(developerFinalizationMode.shouldSuppressHeavyMediaLoading());
        }
        catch { }
    });
}
catch { }
// â”€â”€ Pass 69.16: XR runtime hot-path performance diagnostics â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Counters-only, lazy report. The per-frame path does integer increments and a
// couple of float compares â€” no allocation. Helps localize remaining Quest
// choppiness (draw / raycast / CardRail / background / diagnostics / alloc).
const xrPerf = new JamOSXRPerformanceHotPath({
    getActiveRenderAuthority: () => { try {
        return String(getJamOSActiveRenderAuthority());
    }
    catch {
        return "unknown";
    } },
    getXRSessionPhase: () => { try {
        return String(getXRSessionPhase());
    }
    catch {
        return "unknown";
    } },
    isRendererPresenting: () => { try {
        return !!renderer?.xr?.isPresenting;
    }
    catch {
        return false;
    } },
    getActiveImmersiveSessionKind: () => { try {
        return runtimeDormancy.getActiveImmersiveKind?.() ?? null;
    }
    catch {
        return null;
    } },
    isDeveloperFinalizationEnabled: () => { try {
        return developerFinalizationMode.isEnabled();
    }
    catch {
        return false;
    } },
});
try {
    xrPerf.installDiagnostics();
}
catch { }
let xrDiagnosticsEnabled = false;
function setJamOSXRDiagnosticsEnabled(_enabled, reason = 'manual') {
    // Diagnostics are derived from the single XR Developer Mode authority.
    // Independent callers cannot create a half-enabled developer runtime.
    xrDiagnosticsEnabled = isXRDeveloperModeEnabled();
    try {
        xrPerf.setEnabled(xrDiagnosticsEnabled);
    }
    catch { }
    try {
        if (xrDiagnosticsEnabled)
            window.__JAMOS_XR_PERFORMANCE_MONITOR__ = xrPerf;
        else
            delete window.__JAMOS_XR_PERFORMANCE_MONITOR__;
        window.__JAMOS_XR_DIAGNOSTICS_ENABLED__ = xrDiagnosticsEnabled;
        window.dispatchEvent(new CustomEvent('jamos:xr-diagnostics-toggle', { detail: { enabled: xrDiagnosticsEnabled, reason } }));
    }
    catch { }
    return xrDiagnosticsEnabled;
}
try {
    window.__JAMOS_SET_XR_DIAGNOSTICS_ENABLED__ = setJamOSXRDiagnosticsEnabled;
    window.__JAMOS_GET_XR_DIAGNOSTICS_ENABLED__ = () => xrDiagnosticsEnabled;
}
catch { }
setJamOSXRDiagnosticsEnabled(false, 'jamxr-developer-default-off');
// TTS orb (reference-inspired speech energy visualizer) lives on its own overlay canvas/renderer
const ttsEnergy = new TTSEnergyDriver(48);
const ttsOrb = new TTSOrbVisualizer(orbScene, { bandCount: 48, radius: 0.08 });
// Pass 69.12: the immersive TTS orb is a dedicated XR-owned counterpart. The
// browser overlay orb remains parented to orbScene forever; it is never moved
// into xrScene. This preserves the Web/XR scene-shell contract and removes the
// last latent cross-context Object3D reparenting path from Pass 69.11.
const xrTTSOrb = new TTSOrbVisualizer(xrScene, { bandCount: 48, radius: 0.08 });
try {
    xrTTSOrb.object3d.visible = false;
}
catch { }
try {
    window.__JAMOS_TTS_ORB__ = ttsOrb;
}
catch { }
try {
    window.__JAMOS_XR_TTS_ORB__ = xrTTSOrb;
}
catch { }
// â˜… PERF: Cache ttsOrb method refs â€“ eliminates ~12 typeof checks per frame in updateTTSOrb()
const _ttsOrbSetPreset = typeof ttsOrb.setVisualPreset === "function" ? ttsOrb.setVisualPreset.bind(ttsOrb) : null;
const _ttsOrbSetScaleMul = typeof ttsOrb.setScaleMultiplier === "function" ? ttsOrb.setScaleMultiplier.bind(ttsOrb) : null;
const _ttsOrbSetOverlayPush = typeof ttsOrb.setOverlayPush === "function" ? ttsOrb.setOverlayPush.bind(ttsOrb) : null;
const _xrTTSOrbSetPreset = typeof xrTTSOrb.setVisualPreset === "function" ? xrTTSOrb.setVisualPreset.bind(xrTTSOrb) : null;
const _xrTTSOrbSetScaleMul = typeof xrTTSOrb.setScaleMultiplier === "function" ? xrTTSOrb.setScaleMultiplier.bind(xrTTSOrb) : null;
const _xrTTSOrbSetOverlayPush = typeof xrTTSOrb.setOverlayPush === "function" ? xrTTSOrb.setOverlayPush.bind(xrTTSOrb) : null;
let __ttsOrbImmersiveTwinAttached = false;
function __applyXRTTSOrbVisualState(preset, scaleMul, overlayPush) {
    if (_xrTTSOrbSetPreset && preset) {
        try {
            _xrTTSOrbSetPreset(preset);
        }
        catch { }
    }
    if (_xrTTSOrbSetScaleMul) {
        try {
            _xrTTSOrbSetScaleMul(scaleMul);
        }
        catch { }
    }
    if (_xrTTSOrbSetOverlayPush) {
        try {
            _xrTTSOrbSetOverlayPush(overlayPush);
        }
        catch { }
    }
}
function __ensureBrowserTTSOrbRootOwnership(reason) {
    const orbObject = ttsOrb?.object3d;
    if (!orbObject || orbObject.parent === orbScene)
        return;
    // Defensive recovery only. This should only run if a stale older build or a
    // third-party hook moved the browser orb out of its overlay scene. We do not
    // move it into XR, ever.
    try {
        orbScene.attach(orbObject);
    }
    catch {
        try {
            orbObject.parent?.remove(orbObject);
            orbScene.add(orbObject);
        }
        catch { }
    }
    try {
        console.warn('[Pass69.12][TTSOrb] Recovered browser orb ownership', { reason });
    }
    catch { }
}
function setTTSOrbImmersiveTwinEnabled(enabled) {
    __ensureBrowserTTSOrbRootOwnership(enabled ? 'enable-xr-counterpart' : 'disable-xr-counterpart');
    const xrOrbObject = xrTTSOrb?.object3d;
    if (!xrOrbObject)
        return;
    if (enabled) {
        // Pass 69.12: enable the XR-owned counterpart without moving the browser
        // overlay orb across render contexts. Position/energy are state-mirrored,
        // not Object3D-shared.
        try {
            const webOrbObject = ttsOrb?.object3d;
            if (webOrbObject) {
                xrTTSOrb.setTargetWorldPosition(webOrbObject.getWorldPosition(tmp3));
            }
        }
        catch { }
        try {
            __applyXRTTSOrbVisualState('rail', 1.0, 0.026);
        }
        catch { }
        try {
            xrTTSOrb.setActive?.(ttsEnergy.isActive());
        }
        catch { }
        try {
            xrOrbObject.visible = !!ttsEnergy.isActive();
        }
        catch { }
        __ttsOrbImmersiveTwinAttached = true;
        try {
            orbOverlayHost.dataset.xrTwinMode = 'xr-counterpart';
        }
        catch { }
        return;
    }
    try {
        xrTTSOrb.setActive?.(false);
    }
    catch { }
    try {
        xrOrbObject.visible = false;
    }
    catch { }
    __ttsOrbImmersiveTwinAttached = false;
    try {
        orbOverlayHost.dataset.xrTwinMode = 'web';
    }
    catch { }
}
let __targetCoordinator = null;
scene.background = new THREE.Color(0x07101b);
scene.fog = new THREE.FogExp2(0x050b14, 0.097);
// --- ADD THIS BLOCK FOR GLASS SUPPORT ---
const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
// -
// PASS69.152 â€” XR reflection eradication. The browser may retain its PMREM
// environment, but immersive XR owns an independent reflection-free scene.
// Authored XR UI is centrally unlit and never inherits browser IBL.
xrScene.environment = null;
xrScene.userData.jamosXRReflectionPolicy = 'environment-null-unlit-ui';
const xrSceneHemisphereLight = new THREE.HemisphereLight(0xffffff, 0x1a2433, 0.85);
xrSceneHemisphereLight.name = "JamOSXRSceneHemisphereLight";
xrScene.add(xrSceneHemisphereLight);
const camera = webCamera;
camera.position.set(0, 1.0, 5.0);
const xrFrontStageRoot = new THREE.Group();
xrFrontStageRoot.name = "XRFrontStageRoot";
// PASS69_40: keep the front stage invisible until immersive entry has
// transactionally committed a headset-facing pose. This prevents the old/default
// world pose from flashing behind or beside the user before the first locked XR
// frame.
xrFrontStageRoot.visible = false;
xrFrontStageRoot.userData.jamosXRFrontStageVisiblePolicy = 'hidden-until-immersive-entry-pose-committed';
// Pass 69.11: XRFrontStageRoot is an XR-only root. It belongs to the XR scene
// shell and is never added to the web scene.
xrScene.add(xrFrontStageRoot);
// Pass 29: Shared XR floor model. AR and VR both use local-floor reference
// space (see XRSessionManager) so y=0 is the actual floor in both modes.
// All front-stage anchors below are local to XRFrontStageRoot; their Y
// values are head-height-relative for buttons/cards and floor-relative for
// the spotlight. Do not introduce AR-only Y offsets â€” adjust passthrough
// material contrast/opacity instead if AR readability is the concern.
const XR_SHARED_FLOOR_Y = 0;
try {
    window.__JAMOS_XR_SHARED_FLOOR_Y__ = XR_SHARED_FLOOR_Y;
}
catch { }
// PASS69_44 â€” XR STAGE-SPACE AUTHORITY:
// Front-stage translation is deterministic stage-space math, not headset/camera
// X/Z. The player/session origin is the grid origin and the floor is y=0. At
// immersive entry or explicit reset we sample the camera ONCE for flattened,
// snapped entrance yaw so the static stage faces the user's spawn direction,
// then lock it. Passive syncs must not chase headset translation or yaw.
const XR_STAGE_ORIGIN = new THREE.Vector3(0, XR_SHARED_FLOOR_Y, 0);
const XR_STAGE_FORWARD = new THREE.Vector3(0, 0, -1);
const XR_STAGE_RIGHT = new THREE.Vector3(1, 0, 0);
const XR_STAGE_UP = new THREE.Vector3(0, 1, 0);
const XR_STAGE_ROOT_QUATERNION = new THREE.Quaternion();
const XR_STAGE_ENTRANCE_YAW_SNAP_DEGREES = 0;
const XR_STATIC_FRONT_STAGE_YAW_RADIANS = 0;
let xrStageEntranceYawRadians = 0;
let xrStageEntranceYawSampled = false;
let xrStageEntranceYawReason = 'never';
const XR_STAGE_CARD_RAIL_Z = -2.52;
const XR_STAGE_BOX_ART_HORIZON_Z = -18.0;
const XR_STAGE_BOX_ART_HOME_Y = 1.45;
const XR_STAGE_BOX_ART_PROJECT_Y = 1.65;
try {
    window.__JAMOS_XR_STAGE_SPACE__ = {
        origin: XR_STAGE_ORIGIN.toArray(),
        forward: XR_STAGE_FORWARD.toArray(),
        right: XR_STAGE_RIGHT.toArray(),
        up: XR_STAGE_UP.toArray(),
        cardRailZ: XR_STAGE_CARD_RAIL_Z,
        boxArtHorizonZ: XR_STAGE_BOX_ART_HORIZON_Z,
        authority: 'PASS69_104_static_identity_front_stage_box_art_forward',
    };
}
catch { }
const XR_FRONT_STAGE_ANCHOR_LOCAL_POSES = {
    // PASS 69.23 â€” XR GLOBAL UTILITY BAND RULE:
    // The ImmersiveCardRailXR remains the center reference.  These anchors
    // express the mobile/web composition in XR meters: utility controls form a
    // top band above the rail, playlist opens downward from the MP3 bar, and the
    // Grid/Rail toggle lives below the rail instead of on the floor/grid plane.
    AudioPlayerAnchor: new THREE.Vector3(0.00, 2.28, -2.22),
    // PASS 69.26: Playlist is no longer an independent stage anchor; it is
    // retained as a compatibility slot but the visible collapsed handle is
    // attached beneath AudioPlayerAnchor inside XRControlsMediaRuntime.
    PlaylistAnchor: new THREE.Vector3(0.00, 2.04, -2.22),
    // PASS69.159: authored sectional typing surface. Static stage anchor;
    // typing/untype changes mesh visibility only and never repositions per frame.
    SectionalDirectiveTextAnchor: new THREE.Vector3(0.00, 1.90, -2.23),
    // CORRECTIVE LAYOUT PASS (user-directed, headset-verified screenshots):
    // Every control gets its OWN independent static world position. They do not
    // share an anchor and are not stacked. Top utility band sits ABOVE the cards;
    // the bottom Immersive / Switch / Spatial band sits well BELOW the cards near
    // the rail-mode spotlight column. The bottom band was previously at y=1.06,
    // z=-2.18 â€” only 0.06 m below the card center (y=1.12) and 0.34 m in front of
    // it â€” so the large focused card OVERLAPPED the centre Switch button and its
    // (depthTest:false) hit proxy. That overlap made a card press land on the
    // Switch-to-Grid proxy, which is why selecting a card flipped to grid. Moving
    // the band down to y=0.42 gives a ~0.70 m vertical gap and removes the overlap.
    AccessibilityButtonAnchor: new THREE.Vector3(-1.78, 2.00, -2.34), // top-left, in FOV
    OperatingInstructionsButtonAnchor: new THREE.Vector3(1.78, 2.00, -2.34), // top-right, in FOV
    // Identity stack: authored/static XR badge only. Legacy generated route-title
    // and generated section-label panels were removed in PASS69.105.
    AnimatedGifBadgeAnchor: new THREE.Vector3(0.00, 1.76, -2.24),
    // Main rail: stable spatial reference; do not move surrounding UI by
    // touching the rail.  Move the utility anchors instead.
    ImmersiveCardRailAnchor: new THREE.Vector3(0.00, 1.12, -2.52),
    // PASS69.429: stationary SpatialCardRailXR has a first-class front-stage home.
    // Keep this anchor at the stage origin so the existing railRoot-authored launch
    // pose remains byte-for-byte/numerically identical while lifecycle recovery
    // can restore parentage without camera/eye-height math. This is NOT the Return Beacon.
    SpatialCardRailAnchor: new THREE.Vector3(0.00, 0.00, 0.00),
    // Pass 29: spotlight is on the FLOOR under the active rail/card, lifted
    // by 0.015m only to avoid z-fighting with the grid plane. Same value in
    // AR and VR â€” see XR_SHARED_FLOOR_Y.
    SpotlightAnchor: new THREE.Vector3(0.00, XR_SHARED_FLOOR_Y + 0.015, -2.52),
    // Bottom layout toggle band: raised presentation-plane chrome BELOW the rail,
    // aligned to the rail-mode spotlight column (zâ‰ˆ-2.42). Three SEPARATE anchors:
    // Immersive (left) â€” Switch (center) â€” Spatial (right). Static: they stay put
    // even when the grid-mode spotlight moves.
    BottomNavigationAnchor: new THREE.Vector3(0.00, 0.42, -2.42),
    GridRailSwitchButtonAnchor: new THREE.Vector3(0.00, 0.42, -2.42),
    ImmersiveCardRailButtonAnchor: new THREE.Vector3(-0.92, 0.42, -2.42),
    SpatialCardRailButtonAnchor: new THREE.Vector3(0.92, 0.42, -2.42),
    XROverlayPanelSlot: new THREE.Vector3(0.00, 1.58, -1.62),
    XRSystemOverviewPresentationAnchor: new THREE.Vector3(0.00, 1.50, -1.36),
    // Folder/project screens expand from the rail â€” front-stage relative,
    // never camera-anchored or origin-attached.
    FolderScreenAnchor: new THREE.Vector3(0.00, 1.18, -2.06),
    ProjectScreenAnchor: new THREE.Vector3(0.00, 1.18, -2.04),
    SectionVisualsAnchor: new THREE.Vector3(0.00, 1.28, -4.25),
    BackgroundHorizonAnchor: new THREE.Vector3(0.00, 2.00, -9.20),
};
// Environmental Mode uses the existing local-bounds wrapper at the XR overlay slot.
// The panel is gated by proof that the literal HOME title has revealed its final
// E mesh. Exactly one second after that proof timestamp, the presenter is created directly
// beneath XROverlayPanelSlot, prepared at origin scale, then performs the same finite Aqua
// entry character as XR Operating Instructions.
const XR_ENVIRONMENTAL_MODE_PANEL_AFTER_HOME_TYPING_DELAY_MS = 1_000;
const XR_ENVIRONMENTAL_MODE_PANEL_ANCHOR_READY_RETRY_DELAY_MS = 50;
const XR_ENVIRONMENTAL_MODE_PANEL_ANCHOR_READY_MAX_RETRIES = 120;
const xrFrontStageAnchors = new Map();
function getXRFrontStageAnchor(name) {
    let anchor = xrFrontStageAnchors.get(name);
    if (!anchor) {
        anchor = new THREE.Group();
        anchor.name = name;
        xrFrontStageAnchors.set(name, anchor);
    }
    if (anchor.parent !== xrFrontStageRoot)
        xrFrontStageRoot.add(anchor);
    anchor.position.copy(XR_FRONT_STAGE_ANCHOR_LOCAL_POSES[name]);
    // Pass 69.38.17: developer-panel real-time vertical trim. These offsets are
    // intentionally applied at the anchor boundary so all downstream presenters
    // inherit the exact tuned placement without hardcoded per-frame bandages.
    if (name === 'ImmersiveCardRailAnchor')
        anchor.position.y += Number(xrStageTuning.immersiveRailYOffset || 0);
    if (name === 'BottomNavigationAnchor' || name === 'GridRailSwitchButtonAnchor' || name === 'ImmersiveCardRailButtonAnchor' || name === 'SpatialCardRailButtonAnchor')
        anchor.position.y += Number(xrStageTuning.modeControlsYOffset || 0);
    if (name === 'SpotlightAnchor')
        anchor.position.y += Number(xrStageTuning.spotlightYOffset || 0) * 0.25;
    anchor.rotation.set(0, 0, 0);
    anchor.scale.set(1, 1, 1);
    return anchor;
}
function getReadyXREnvironmentalModeOverlaySlot(reason) {
    const overlaySlot = getXRFrontStageAnchor('XROverlayPanelSlot');
    xrFrontStageRoot.updateWorldMatrix(true, true);
    overlaySlot.updateWorldMatrix(true, true);
    const expectedLocal = XR_FRONT_STAGE_ANCHOR_LOCAL_POSES.XROverlayPanelSlot;
    const matrix = overlaySlot.matrixWorld.elements;
    const matrixFinite = matrix.every((value) => Number.isFinite(value));
    const localPoseReady = overlaySlot.position.distanceToSquared(expectedLocal) <= 1e-10
        && overlaySlot.quaternion.angleTo(new THREE.Quaternion()) <= 1e-7
        && overlaySlot.scale.distanceToSquared(new THREE.Vector3(1, 1, 1)) <= 1e-10;
    const ready = xrFrontStageRoot.parent === xrScene
        && xrFrontStageRootPlaced
        && xrFrontStageRootWorldLocked
        && xrFrontStageRoot.visible
        && overlaySlot.parent === xrFrontStageRoot
        && localPoseReady
        && matrixFinite;
    try {
        document.body.dataset.jamosXREnvironmentalPanelAnchorReady = String(ready);
        document.body.dataset.jamosXREnvironmentalPanelAnchorReadyReason = reason;
    }
    catch { }
    if (!ready) {
        try {
            console.warn('[JAM OS XR] Environmental Mode spawn remains gated until XROverlayPanelSlot is committed.', {
                reason,
                frontStageParent: xrFrontStageRoot.parent?.name ?? null,
                frontStagePlaced: xrFrontStageRootPlaced,
                frontStageWorldLocked: xrFrontStageRootWorldLocked,
                frontStageVisible: xrFrontStageRoot.visible,
                overlayParent: overlaySlot.parent?.name ?? null,
                overlayLocalPosition: overlaySlot.position.toArray(),
                expectedLocalPosition: expectedLocal.toArray(),
                matrixFinite,
            });
        }
        catch { }
        return null;
    }
    return overlaySlot;
}
async function createAndPrepareXREnvironmentalModePanel(context) {
    for (let retry = 0; retry <= XR_ENVIRONMENTAL_MODE_PANEL_ANCHOR_READY_MAX_RETRIES; retry += 1) {
        if (!pass49IsImmersiveRuntimeMode() || context.sessionRevision !== xrImmersiveSessionRevision)
            return null;
        const overlaySlot = getReadyXREnvironmentalModeOverlaySlot(`${context.reason}:anchor-ready-attempt-${retry}`);
        if (overlaySlot) {
            if (xrEnvironmentalModePanel)
                return xrEnvironmentalModePanel;
            const panel = new XRExperienceModeMeshPanelPresenter(overlaySlot, {
                onFrameWorkRequest: (frameReason) => {
                    try {
                        sharedXRPresenterWakeRegistry.wakeFrameWork('panels-storage-presenter', 'environmental-panel-aqua-origin-scale', 'presenter-state', `environmental-panel:${frameReason}`);
                    }
                    catch { }
                },
                onSelectionCloseComplete: ({ option, reason: closeReason }) => {
                    const completion = sharedXRExperienceModeSessionAuthority.completeSelection(`${String(option)}-row-aqua-close-complete`);
                    if (!completion.accepted)
                        return;
                    try {
                        resetXRImmersiveOverlayState(`experience-mode-${String(option)}-row-aqua-close-complete`);
                    }
                    catch { }
                    try {
                        pass69123ReconcilePresenterActivities('overlay-state', `environmental-panel-close-complete:${closeReason}`);
                    }
                    catch { }
                },
            });
            if (panel.root.parent !== overlaySlot) {
                try {
                    panel.dispose();
                }
                catch { }
                return null;
            }
            xrEnvironmentalModePanel = panel;
            xrEnvironmentalModePanelSpawnCount += 1;
            xrEnvironmentalModePanelSpawnedAt = performance.now();
            panel.root.userData.jamosXREnvironmentalPanelInstantiation = 'single-authority-hidden-prepare-after-literal-home-final-e-plus-1s-aqua-entry';
            panel.root.userData.jamosXREnvironmentalPanelSpawnReason = context.reason;
            panel.root.userData.jamosXREnvironmentalPanelSpawnCount = xrEnvironmentalModePanelSpawnCount;
            panel.root.userData.jamosXREnvironmentalPanelSessionResidenceMs = Math.max(0, xrEnvironmentalModePanelSpawnedAt - xrEnvironmentalModePanelSessionStartedAt);
            try {
                await panel.prepare();
                return panel;
            }
            catch (error) {
                try {
                    panel.dispose();
                }
                catch { }
                if (xrEnvironmentalModePanel === panel)
                    xrEnvironmentalModePanel = null;
                throw error;
            }
        }
        await new Promise((resolve) => setTimeout(resolve, XR_ENVIRONMENTAL_MODE_PANEL_ANCHOR_READY_RETRY_DELAY_MS));
    }
    return null;
}
function syncXREnvironmentalPanelInteractionArbitration(reason) {
    const state = sharedXRExperienceModeSessionAuthority.getState();
    const higherPriorityOverlayActive = xrImmersiveOverlayKind !== 'none' && xrImmersiveOverlayKind !== 'experience-mode';
    sharedXRExperienceModeSessionAuthority.setInteractionSuspended(state.kind === 'presented' && higherPriorityOverlayActive, reason);
}
function markXREnvironmentalModePanelLiteralHomeTypingComplete(event) {
    if (!pass49IsImmersiveRuntimeMode())
        return;
    const transition = sharedXRExperienceModeSessionAuthority.recordLiteralHomeSettled(event);
    try {
        document.body.dataset.jamosXREnvironmentalPanelHomeTypingState = transition.accepted
            ? `complete:literal-home-final-e-visible:${event.reason}`
            : `ignored:${transition.reason}`;
    }
    catch { }
}
sharedXRExperienceModeSessionAuthority.configure({
    afterHomeDelayMs: XR_ENVIRONMENTAL_MODE_PANEL_AFTER_HOME_TYPING_DELAY_MS,
    prewarmAsset: () => sharedJamOSXRAssetRegistry.ensure('xr-experience-mode-selectable-panel'),
    createAndPreparePresenter: createAndPrepareXREnvironmentalModePanel,
    onPresented: ({ reason }) => {
        if (xrImmersiveOverlayKind === 'none' || xrImmersiveOverlayKind === 'experience-mode') {
            xrImmersiveOverlayKind = 'experience-mode';
        }
        try {
            xrPanelsStorageRuntime?.setVisible(false);
        }
        catch { }
        syncXREnvironmentalPanelInteractionArbitration(`authority-presented:${reason}`);
        try {
            syncXROverlayModalInteractionState(`authority-presented:${reason}`);
        }
        catch { }
        syncXRTopUtilityControlVisualStates(`authority-presented:${reason}`);
        try {
            document.body.dataset.jamosXRFrontStageOverlayKind = String(xrImmersiveOverlayKind);
            document.body.dataset.jamosXRExperienceModeSessionPresentation = 'literal-home-final-e-visible-plus-1s-aqua-presented';
        }
        catch { }
        pass69123WakeXRPresenters(['panels-storage-presenter', 'ownership-readmodel-presenter'], 'overlay-state', `environmental-panel:${reason}`);
    },
    onStateChanged: (state) => {
        if (state.kind === 'failed' || state.kind === 'outside-session')
            xrEnvironmentalModePanel = null;
        try {
            document.body.dataset.jamosXREnvironmentalPanelLifecycle = `${state.kind}:${state.reason}`;
            window.__JAMOS_XR_ENVIRONMENTAL_PANEL_DIAGNOSTICS__ = sharedXRExperienceModeSessionAuthority.getDiagnostics();
        }
        catch { }
    },
});
function syncXRFrontStageAnchors() { Object.keys(XR_FRONT_STAGE_ANCHOR_LOCAL_POSES).forEach((name) => getXRFrontStageAnchor(name)); }
function bootstrapJamOSLocator(services) {
    JamOSLocator.provide("scene", services.scene);
    JamOSLocator.provide("renderer", services.renderer);
    JamOSLocator.provide("camera", services.camera);
    if (services.accessibilityManager)
        JamOSLocator.provide("accessibilityManager", services.accessibilityManager);
    else
        JamOSLocator.remove("accessibilityManager");
    if (services.ttsOrb)
        JamOSLocator.provide("ttsOrb", services.ttsOrb);
    else
        JamOSLocator.remove("ttsOrb");
    if (services.targetCoordinator)
        JamOSLocator.provide("targetCoordinator", services.targetCoordinator);
    else
        JamOSLocator.remove("targetCoordinator");
}
function syncRailLocator(railRef) {
    if (railRef) {
        JamOSLocator.provide("rail", railRef);
        JamOSLocator.provide("cardRail", railRef);
    }
    else {
        JamOSLocator.remove("rail");
        JamOSLocator.remove("cardRail");
    }
}
function syncTimelineLocator(timelineRef) {
    if (timelineRef)
        JamOSLocator.provide("timeline3D", timelineRef);
    else
        JamOSLocator.remove("timeline3D");
}
function syncAgentNavModeLocator(mode) {
    JamOSLocator.provide("agentNavMode", String(mode ?? "rail"));
}
function syncJamOSRuntimeLocatorRefs(params) {
    if ("rail" in params)
        syncRailLocator(params.rail ?? null);
    if ("timeline3D" in params)
        syncTimelineLocator(params.timeline3D ?? null);
    if ("agentNavMode" in params)
        syncAgentNavModeLocator(String(params.agentNavMode ?? "rail"));
    if ("autoAgentActive" in params)
        JamOSLocator.provide("autoAgentActive", !!params.autoAgentActive);
}
// Seed runtime services early to avoid transient lookup warnings during boot.
syncJamOSRuntimeLocatorRefs({
    rail: null,
    timeline3D: null,
    agentNavMode: "rail",
    autoAgentActive: false,
});
bootstrapJamOSLocator({
    scene,
    renderer,
    camera,
    accessibilityManager: null,
    ttsOrb,
    targetCoordinator: null,
});
// Step C: Initialize subsystems only after core services are provided.
__targetCoordinator = getJamOSTargetCoordinator({ debug: !!window.__JAMOS_DEBUG_TARGETS__ });
bootstrapJamOSLocator({ scene, renderer, camera, accessibilityManager: null, ttsOrb, targetCoordinator: __targetCoordinator });
const environmentGroup = new THREE.Group();
scene.add(environmentGroup);
/* #endregion */
/* #region Strategy 1: Landscape Enforcer */
class OrientationEnforcer {
    shouldEnforceHandheldLandscape() {
        // Primary authority: the live browser-surface policy. Quest Browser remains
        // explicitly excluded because its flat HMD surface owns a different layout.
        try {
            const surface = getJamOSBrowserSurface();
            if (surface?.kind === "meta-quest-browser" || surface?.runtimeSurface === "xr-browser-web")
                return false;
            if (surface?.policy?.allowMobileLandscapePrompt || shouldUseHandheldMobileLayout())
                return true;
        }
        catch { }
        // Defensive handheld fallback for Android/iOS browsers that temporarily
        // report a desktop-style UA or viewport during startup.
        try {
            const ua = String(navigator.userAgent || "");
            if (/\bOculusBrowser\b/i.test(ua))
                return false;
            const explicitPhoneUa = /Android|iPhone|iPod|Mobile/i.test(ua);
            const touchCapable = Number(navigator.maxTouchPoints || 0) > 0;
            const coarsePointer = !!window.matchMedia?.("(pointer: coarse)")?.matches;
            const screenMin = Math.min(Number(screen.width || 0), Number(screen.height || 0));
            const viewportMin = Math.min(window.innerWidth, window.innerHeight);
            const phoneSized = (screenMin > 0 && screenMin < 800) || (viewportMin > 0 && viewportMin < 700);
            return explicitPhoneUa || (touchCapable && coarsePointer && phoneSized);
        }
        catch {
            return false;
        }
    }
    present(cover, policy) {
        const root = document.documentElement;
        root.dataset.jamosOrientationCover = cover;
        root.dataset.jamosOrientationPrompt = cover === "hidden" ? "hidden" : "visible";
        root.dataset.jamosOrientationHandheld = String(policy === VIEWPORT_POLICY.HANDHELD_LANDSCAPE);
    }
}
const orientationEnforcer = new OrientationEnforcer();
let viewportCoordinator = null;
let viewportApplySnapshot = null;
let webPresentationGeneration = 0;
let pendingWebPresentation = null;
let committedWebAnchor = null;
let webLayoutDiagnostic = null;
let pendingWebCardSample = null;

function requestWebPresentation() {
    return usesBrowserVerticalLayout() && advanceWebPresentation();
}

function advanceWebPresentation() {
    webPresentationGeneration += 1;
    pendingWebPresentation ??= queueWebPresentation();
}

function queueWebPresentation() {
    queueMicrotask(() => {
        pendingWebPresentation = null;
        viewportCoordinator?.notify("presentation");
    });
    return "queued";
}

function getWebPresentationWork() {
    return { revision: getViewportRevision(), generation: webPresentationGeneration };
}

function webPresentationWorkIsCurrent({ revision, generation }) {
    return generation === webPresentationGeneration && viewportWorkIsCurrent(revision);
}
function readJamOSViewport() {
    const policy = isImmersiveOwnershipModeActive() ? VIEWPORT_POLICY.IMMERSIVE
        : isXRBrowserWebSurfacePolicyActive() ? VIEWPORT_POLICY.XR_BROWSER
        : orientationEnforcer.shouldEnforceHandheldLandscape() ? VIEWPORT_POLICY.HANDHELD_LANDSCAPE
        : VIEWPORT_POLICY.DESKTOP;
    const native = screen.orientation;
    const canvas = renderer.domElement;
    return createViewportSnapshot({
        innerWidth: window.innerWidth, innerHeight: window.innerHeight,
        canvasWidth: canvas.clientWidth, canvasHeight: canvas.clientHeight,
        pixelRatio: window.devicePixelRatio,
        nativeOrientation: resolveNativeOrientation(native?.type, window.orientation),
        nativeType: native?.type, angle: native?.angle ?? window.orientation ?? 0, policy,
        allowPortrait: policy === VIEWPORT_POLICY.HANDHELD_LANDSCAPE && getJamOSBrowserSurface().policy.useHandheldMobileLayout,
        presentation: document.fullscreenElement === document.documentElement ? "fullscreen" : "windowed",
        presentationGeneration: webPresentationGeneration,
        startupVisualViewport: window.bootVis?.loginContainer ? window.visualViewport : null,
        previousGeometry: viewportCoordinator?.geometry,
        inputViewport: document.activeElement?.matches?.("input:not([type=button]):not([type=range]),textarea,[contenteditable=true]") ? "editing" : "scene",
    });
}
function getWebLayoutViewport() {
    const geometry = viewportApplySnapshot ?? viewportCoordinator?.geometry;
    return geometry ?? { width: window.innerWidth, height: window.innerHeight, top: 0, left: 0,
        right: window.innerWidth, bottom: window.innerHeight,
        presentation: document.fullscreenElement === document.documentElement ? "fullscreen" : "windowed" };
}
function isHandheldPortraitLayout() { return isPortraitWebViewport(getWebLayoutViewport()); }
function getViewportRevision() { return viewportCoordinator?.revision ?? 0; }
function viewportWorkIsCurrent(revision) {
    return revision === getViewportRevision() && ![VIEWPORT_PHASE.PORTRAIT_BLOCKED, VIEWPORT_PHASE.SETTLING,
        VIEWPORT_PHASE.RECOVERING, VIEWPORT_PHASE.SUSPENDED, VIEWPORT_PHASE.FAILED].includes(viewportCoordinator?.phase);
}
/* #endregion */
/* #region Composer & Bloom Optimization */
const composer = new EffectComposer(renderer);
// Pass 69.11: the post-processing composer renders ONLY the web scene shell.
// webShell.scene/webShell.camera are distinct objects from the XR shell's.
composer.addPass(new RenderPass(webShell.scene, webShell.camera));
// Bloom internal buffer resolution â€” web composer path only (desktop-web, mobile-web,
// xr-browser-web flat); immersive AR/VR bypasses the composer entirely. Mobile already
// renders bloom at half resolution. XR_BROWSER_WEB_HALF_RES_BLOOM, when true, also halves
// bloom resolution on the Quest flat browser panel â€” usually imperceptible (bloom is a
// blur) and a real fragment-cost saving. Defaults false = unchanged output.
const XR_BROWSER_WEB_HALF_RES_BLOOM = false;
const __bloomHalfRes = isMobile
    || (XR_BROWSER_WEB_HALF_RES_BLOOM
        && (() => { try {
            return getJamOSBrowserSurfaceMode() === "xr-browser-web";
        }
        catch {
            return false;
        } })());
const bloomRes = __bloomHalfRes
    ? new THREE.Vector2(innerWidth / 2, innerHeight / 2)
    : new THREE.Vector2(innerWidth, innerHeight);
const bloom = new UnrealBloomPass(bloomRes, 0.9, 0.8, 0.85);
if (isMobile)
    bloom.radius = 0.6;
composer.addPass(bloom);
/* #endregion */
// â”€â”€ Boot-time shader pre-warm (safe, non-destructive) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Lazy GLSL compilation is a top cause of "janky right after the intro": the first
// time each material renders, the GPU compiles its program synchronously and stalls
// the frame â€” worst on mobile. Pre-compile the web scene's programs during the boot
// curtain (spare GPU time) so the first post-boot frames are already warm. This only
// FRONT-LOADS compilation â€” no scene, render, layout, timing, routing or visual change.
// Fire-and-forget + guarded; scheduled (not inline) so it runs after the synchronous
// module init has populated the scene, and re-run across the curtain hold to also catch
// async-loaded (GLB) materials before the curtain lifts.
function warmWebSceneShaders() {
    try {
        const r = renderer;
        if (typeof r.compileAsync === "function") {
            const p = r.compileAsync(scene, camera);
            if (p && typeof p.catch === "function")
                p.catch(() => { });
        }
        else if (typeof r.compile === "function") {
            r.compile(scene, camera);
        }
    }
    catch { /* noop */ }
}
try {
    const _scheduleWarm = (ms) => {
        const ric = globalThis.requestIdleCallback;
        if (typeof ric === "function")
            ric(() => warmWebSceneShaders(), { timeout: ms });
        else
            setTimeout(() => warmWebSceneShaders(), ms);
    };
    _scheduleWarm(700); // after synchronous init populates the scene
    _scheduleWarm(2000); // catch async-loaded (GLB) materials, still under the curtain hold
}
catch { /* noop */ }
/* #region Grid */
const grid = new THREE.Group();
environmentGroup.add(grid);
{
    const gridMat = new THREE.LineBasicMaterial({
        color: 0x226e9f,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
    });
    const size = 100, step = 1;
    // â˜… PERF: Merge all 402 individual Line objects â†’ 2 LineSegments draw calls.
    const lineCount = ((size * 2) / step) + 1;
    const hVerts = new Float32Array(lineCount * 6);
    const vVerts = new Float32Array(lineCount * 6);
    let hI = 0, vI = 0;
    for (let i = -size; i <= size; i += step) {
        hVerts[hI++] = -size;
        hVerts[hI++] = 0;
        hVerts[hI++] = i;
        hVerts[hI++] = size;
        hVerts[hI++] = 0;
        hVerts[hI++] = i;
        vVerts[vI++] = i;
        vVerts[vI++] = 0;
        vVerts[vI++] = -size;
        vVerts[vI++] = i;
        vVerts[vI++] = 0;
        vVerts[vI++] = size;
    }
    const hGeo = new THREE.BufferGeometry();
    hGeo.setAttribute("position", new THREE.BufferAttribute(hVerts, 3));
    const vGeo = new THREE.BufferGeometry();
    vGeo.setAttribute("position", new THREE.BufferAttribute(vVerts, 3));
    grid.add(new THREE.LineSegments(hGeo, gridMat));
    grid.add(new THREE.LineSegments(vGeo, gridMat));
    grid.position.y = 0; // Pass 34: floor/grid baseline matches XR local-floor y=0; no floating above/below floor.
}
let jamosWorldEnvironmentOwner = 'browser-web';
let browserWorldEnvironmentSnapshot = null;
let pass68LastWebLoopTimestampMs = 0;
let pass68WebLoopFrameCount = 0;
// PASS69.125 (F-14): the immersive frame counter increments inside the WebXR
// callback (tickXR). The suspended web loop can no longer masquerade as the
// immersive FPS source.
let pass69125XRLoopFrameCount = 0;
// â”€â”€ Safe, opt-in performance HUD (OFF by default; enable with ?perf=1) â”€â”€â”€â”€â”€â”€
// Read-only diagnostic so we can SEE what's heavy on a given device (esp. mobile)
// without a profiler or remote debugging: FPS + draw calls + triangles + resource
// counts + pixel ratio + surface. Fully decoupled from rendering â€” it runs on its
// own 500ms interval and only READS the existing frame counter and renderer.info,
// so it cannot affect the render loop, logic, flow, or routing in any way.
const PERF_HUD_ENABLED = (() => { try {
    return /[?&]perf=1\b/.test(location.search);
}
catch {
    return false;
} })();
if (PERF_HUD_ENABLED) {
    try {
        const el = document.createElement("div");
        el.id = "jamos-perf-hud";
        el.style.cssText = "position:fixed;top:8px;left:8px;z-index:2147483647;font:11px/1.35 ui-monospace,monospace;color:#9effa0;background:rgba(0,0,0,.72);padding:6px 8px;border-radius:6px;white-space:pre;pointer-events:none;max-width:66vw";
        const attach = () => { try {
            (document.body || document.documentElement).appendChild(el);
        }
        catch { /* noop */ } };
        if (document.body)
            attach();
        else
            window.addEventListener("DOMContentLoaded", attach, { once: true });
        // Long-task tracking â€” the definitive signal for main-thread (JS) jank. A long task is
        // >50ms of blocked main thread. High block ms/s => CPU/JS bound (something is blocking the
        // loop). Low block ms/s with low fps + high tris/calls => GPU/fill bound. (Not on iOS Safari.)
        let _ltCount = 0;
        let _ltMs = 0;
        try {
            const obs = new PerformanceObserver((list) => { for (const e of list.getEntries()) {
                _ltCount++;
                _ltMs += e.duration;
            } });
            obs.observe({ entryTypes: ["longtask"] });
        }
        catch { /* longtask unsupported */ }
        let _lastT = performance.now();
        let _lastFrames = pass68WebLoopFrameCount + pass69125XRLoopFrameCount;
        setInterval(() => {
            try {
                const now = performance.now();
                const dt = Math.max(1, now - _lastT);
                // PASS69.125 (F-14): during immersive XR the web loop is suspended and
                // the XR callback counter carries the frame rate; in web mode the XR
                // counter is static. Summing both yields the FPS of whichever loop
                // actually owns rendering.
                const frames = pass68WebLoopFrameCount + pass69125XRLoopFrameCount;
                const fps = (frames - _lastFrames) * 1000 / dt;
                _lastFrames = frames;
                _lastT = now;
                const ltMsPerSec = _ltMs * 1000 / dt;
                const ltPerSec = _ltCount * 1000 / dt;
                _ltCount = 0;
                _ltMs = 0;
                const info = renderer.info;
                const rr = info?.render ?? {};
                const mm = info?.memory ?? {};
                const tris = rr.triangles ?? 0;
                const calls = rr.calls ?? 0;
                const surf = (() => { try {
                    return getJamOSActiveSurfaceMode();
                }
                catch {
                    return "?";
                } })();
                const dpr = (() => { try {
                    return renderer.getPixelRatio?.().toFixed(2) ?? "?";
                }
                catch {
                    return "?";
                } })();
                let verdict = "ok";
                if (ltMsPerSec > 250)
                    verdict = "MAIN-THREAD BOUND (JS)";
                else if (fps < 40 && tris > 1_500_000)
                    verdict = "GPU BOUND (fill/geometry)";
                else if (fps < 40 && calls > 250)
                    verdict = "GPU BOUND (draw calls)";
                else if (fps < 40)
                    verdict = "slow: compare block vs tris";
                el.style.color = verdict.startsWith("MAIN") ? "#ff8a8a" : verdict.startsWith("GPU") ? "#ffd27a" : "#9effa0";
                el.textContent =
                    `fps    ${fps.toFixed(0)}  (${(1000 / Math.max(1, fps)).toFixed(0)}ms/frame)\n` +
                        `block  ${ltMsPerSec.toFixed(0)}ms/s  x${ltPerSec.toFixed(0)} tasks\n` +
                        `calls  ${calls}\n` +
                        `tris   ${tris.toLocaleString()}\n` +
                        `geo ${mm.geometries ?? "?"}  tex ${mm.textures ?? "?"}  dpr ${dpr}\n` +
                        `${surf}\n` +
                        `Â» ${verdict}`;
            }
            catch { /* noop */ }
        }, 1000);
    }
    catch { /* noop */ }
}
let pass68LastXRBrowserInputTimestampMs = 0;
let pass68LastXRBrowserCursorSeedTimestampMs = 0;
let pass68LastXRBrowserModalClosedAt = 0;
let pass68LastXRBrowserEnvironmentRestoreAt = 0;
let pass681LastImmersiveRouteEntry = {
    requestedRoute: null,
    actualRoute: null,
    source: null,
    requestedAt: 0,
    reassertedAt: 0,
    itemCount: null,
    focusedIndex: null,
    immersiveRailVisible: null,
    immersiveRailInteractionActive: null,
    spatialRailVisible: null,
    activePresenterOwner: null,
    registeredRoots: null,
    note: null,
};
let pass682RoutePresentationProbe = {
    activeMode: null,
    activeRoute: null,
    lastSemanticRoute: null,
    lastImmersiveRouteCommit: null,
    lastImmersiveRouteCommitReason: null,
    lastImmersiveRouteCommitAt: 0,
    lastBrowserRouteCommit: null,
    lastBrowserRouteCommitReason: null,
    lastBrowserRouteCommitAt: 0,
    lastBrowserRouteCommitSkipped: null,
    lastBrowserRouteCommitSkipReason: null,
    lastBrowserCardRailRebuildRoute: null,
    lastBrowserCardRailRebuildMode: null,
    lastDomTypewriterRoute: null,
    lastDomTypewriterRouteMode: null,
    lastBrowserBackdropMutationRoute: null,
    lastBrowserBackdropMutationMode: null,
    immersiveRailItemCount: null,
    immersiveRailItemLabels: [],
    immersiveRailFocusedIndex: null,
    domCardRailVisibleWhileImmersive: null,
    domTypewriterActiveWhileImmersive: null,
};
// Pass 68.3: quarantine state is owned internally by the transition/recovery
// transaction. Window flags are mirrored for diagnostics/backward compatibility
// only; they are not the authoritative source of truth.
let pass682BrowserRoutePresentationQuarantined = false;
let pass682DomTypewriterQuarantined = false;
let pass682BrowserRestoreReplayActive = false;
function pass682Now() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function pass682CurrentMode() {
    try {
        return String(xrModeGate?.getMode?.() ?? 'web');
    }
    catch {
        return 'web';
    }
}
function pass682IsImmersiveRuntimeMode() {
    try {
        return pass49IsImmersiveRuntimeMode();
    }
    catch {
        const mode = pass682CurrentMode();
        try {
            setXRActiveSectionResourceBoundary(targetRoute, reason + ':commit-boundary');
        }
        catch { }
        return mode === 'xr-vr' || mode === 'xr-ar';
    }
}
function pass682SetDomTypewriterQuarantine(active, reason = 'pass68.3') {
    pass682DomTypewriterQuarantined = !!active;
    try {
        window.__JAMOS_DOM_TYPEWRITER_QUARANTINED__ = !!active;
    }
    catch { }
    try {
        document.body.dataset.jamosDomTypewriterQuarantined = active ? 'true' : 'false';
    }
    catch { }
    try {
        document.body.dataset.jamosDomTypewriterQuarantineReason = reason;
    }
    catch { }
    if (active) {
        try {
            typewriter?.cancel?.(reason);
        }
        catch { }
    }
}
function pass682SetBrowserRoutePresentationQuarantine(active, reason = 'pass68.3') {
    pass682BrowserRoutePresentationQuarantined = !!active;
    try {
        window.__JAMOS_BROWSER_ROUTE_PRESENTATION_QUARANTINED__ = !!active;
    }
    catch { }
    try {
        document.body.dataset.jamosBrowserRoutePresentationQuarantined = active ? 'true' : 'false';
    }
    catch { }
    try {
        document.body.dataset.jamosBrowserRoutePresentationQuarantineReason = reason;
    }
    catch { }
    pass682SetDomTypewriterQuarantine(active, reason);
}
const DOM_TYPING_TITLE_OWNER = 'dom-typewriter-title';
const domTypingTitleXRState = {
    suspended: false,
    reason: '',
    snapshotText: '',
    pendingRouteTitle: null,
    lastRestoredTitle: null,
    lastSuspendedAt: 0,
    lastRestoredAt: 0,
    token: 0,
    restoreReplayActive: false,
};
function getDomTypingTitleElement() {
    try {
        return titleEl ?? document.querySelector('.title');
    }
    catch { }
    try {
        return document.querySelector('.title');
    }
    catch { }
    return null;
}
function normalizeTypingTitleText(text) {
    return String(text ?? '').replace(/â–Œ$/g, '').trim();
}
function getDomTypingTitleText() {
    const el = getDomTypingTitleElement();
    return normalizeTypingTitleText(el?.textContent ?? '');
}
function resolveBrowserRouteTypingTitleForRoute(r = route) {
    const key = String(r || 'home').trim().toLowerCase();
    return key === 'home' ? 'HOME' : key.toUpperCase();
}
function exposeDomTypingTitleXRReport(reason = 'report') {
    const el = getDomTypingTitleElement();
    const report = {
        reason,
        suspended: domTypingTitleXRState.suspended,
        stateReason: domTypingTitleXRState.reason,
        snapshotText: domTypingTitleXRState.snapshotText,
        pendingRouteTitle: domTypingTitleXRState.pendingRouteTitle,
        lastRestoredTitle: domTypingTitleXRState.lastRestoredTitle,
        token: domTypingTitleXRState.token,
        restoreReplayActive: domTypingTitleXRState.restoreReplayActive,
        currentText: normalizeTypingTitleText(el?.textContent ?? ''),
        titleConnected: !!el?.isConnected,
        titleVisible: (() => {
            try {
                if (!el)
                    return false;
                const cs = window.getComputedStyle(el);
                return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity || '1') > 0.01;
            }
            catch {
                return null;
            }
        })(),
        titleDisplay: (() => { try {
            return el ? window.getComputedStyle(el).display : null;
        }
        catch {
            return null;
        } })(),
        titleVisibility: (() => { try {
            return el ? window.getComputedStyle(el).visibility : null;
        }
        catch {
            return null;
        } })(),
        titleOpacity: (() => { try {
            return el ? window.getComputedStyle(el).opacity : null;
        }
        catch {
            return null;
        } })(),
        titleAriaHidden: (() => { try {
            return el?.getAttribute('aria-hidden') ?? null;
        }
        catch {
            return null;
        } })(),
        titleInert: (() => { try {
            return !!el?.inert;
        }
        catch {
            return null;
        } })(),
        titleDomOnly: (() => { try {
            return el?.getAttribute('data-jamos-dom-only') ?? null;
        }
        catch {
            return null;
        } })(),
        titleXRSuspended: (() => { try {
            return el?.getAttribute('data-jamos-title-xr-suspended') ?? null;
        }
        catch {
            return null;
        } })(),
        titlePass48Suspended: (() => { try {
            return el?.getAttribute('data-jamos-pass48-suspended') ?? null;
        }
        catch {
            return null;
        } })(),
        titleBrowserShellDetached: (() => { try {
            return el?.getAttribute('data-jamos-browser-shell-detached') ?? null;
        }
        catch {
            return null;
        } })(),
        typewriterQuarantined: (() => { try {
            return !!pass682DomTypewriterQuarantined;
        }
        catch {
            return null;
        } })(),
        typewriterActive: (() => { try {
            return !!typewriter?.isTyping;
        }
        catch {
            return null;
        } })(),
        animationOwner: (() => { try {
            return getReadOnlyBrowserAnimationGateDiagnostics().getOwnerState(DOM_TYPING_TITLE_OWNER);
        }
        catch {
            return null;
        } })(),
        xrSessionPhase: (() => { try {
            return xrSessionPhase;
        }
        catch {
            return null;
        } })(),
        xrExitRecoveryPending: (() => { try {
            return !!xrExitRecoveryPending;
        }
        catch {
            return null;
        } })(),
        mode: (() => { try {
            return pass682CurrentMode();
        }
        catch {
            return null;
        } })(),
        timestamp: Date.now(),
    };
    try {
        window.__JAMOS_DOM_TYPING_TITLE_XR_REPORT__ = report;
    }
    catch { }
    return report;
}
function setDomTypingTitleSuspendedElementState(active, reason) {
    const el = getDomTypingTitleElement();
    if (!el)
        return;
    try {
        el.setAttribute('data-jamos-dom-only', 'true');
    }
    catch { }
    try {
        el.setAttribute('data-jamos-dom-presenter', DOM_TYPING_TITLE_OWNER);
    }
    catch { }
    try {
        el.setAttribute('data-jamos-xr-counterpart', 'none');
    }
    catch { }
    try {
        el.setAttribute('data-jamos-browser-only', 'true');
    }
    catch { }
    if (active) {
        try {
            el.setAttribute('data-jamos-title-xr-suspended', 'true');
        }
        catch { }
        try {
            el.setAttribute('data-jamos-dom-suspended', 'true');
        }
        catch { }
        try {
            el.setAttribute('data-jamos-title-xr-suspend-reason', reason);
        }
        catch { }
        try {
            el.setAttribute('aria-hidden', 'true');
        }
        catch { }
        try {
            el.inert = true;
        }
        catch { }
        try {
            el.style.opacity = '0';
        }
        catch { }
        try {
            el.style.visibility = 'hidden';
        }
        catch { }
        try {
            el.style.pointerEvents = 'none';
        }
        catch { }
    }
    else {
        try {
            el.removeAttribute('data-jamos-title-xr-suspended');
        }
        catch { }
        try {
            el.removeAttribute('data-jamos-title-xr-suspend-reason');
        }
        catch { }
        try {
            el.removeAttribute('data-jamos-dom-suspended');
        }
        catch { }
        try {
            el.removeAttribute('aria-hidden');
        }
        catch { }
        try {
            el.inert = false;
        }
        catch { }
        try {
            el.style.visibility = 'visible';
        }
        catch { }
        try {
            if (!el.style.opacity || el.style.opacity === '0')
                el.style.opacity = '0.8';
        }
        catch { }
        try {
            el.style.pointerEvents = 'none';
        }
        catch { }
    }
}
function suspendDomTypingTitleForImmersive(reason) {
    const token = ++domTypingTitleXRState.token;
    domTypingTitleXRState.suspended = true;
    domTypingTitleXRState.reason = reason;
    domTypingTitleXRState.snapshotText = getDomTypingTitleText();
    domTypingTitleXRState.lastSuspendedAt = pass682Now();
    try {
        pass682SetDomTypewriterQuarantine(true, reason + ':quarantine');
    }
    catch { }
    try {
        typewriter?.cancel?.(reason + ':cancel');
    }
    catch { }
    try {
        pauseBrowserAnimationOwner(DOM_TYPING_TITLE_OWNER, reason);
    }
    catch { }
    try {
        cancelBrowserAnimationOwnerFrames(DOM_TYPING_TITLE_OWNER, reason);
    }
    catch { }
    try {
        jamOSPresenterOwnership.registerDOMSuspendable(DOM_TYPING_TITLE_OWNER, getDomTypingTitleElement());
    }
    catch { }
    try {
        jamOSPresenterOwnership.updatePresenter(DOM_TYPING_TITLE_OWNER, { visible: false, inputActive: false, transitionState: 'suspended' }, reason);
    }
    catch { }
    setDomTypingTitleSuspendedElementState(true, reason);
    try {
        invalidateImmersiveDomCaches();
    }
    catch { }
    const report = exposeDomTypingTitleXRReport('suspend:' + reason);
    try {
        if (report.titleVisible === true) {
            reportXRDeveloperIncident({ severity: 'warning', category: 'xr-session', message: 'DOM typing title remained visible after immersive suspension', phase: getXRSessionPhase(), raw: report });
        }
    }
    catch { }
    try {
        if (token !== domTypingTitleXRState.token)
            exposeDomTypingTitleXRReport('suspend-token-superseded:' + reason);
    }
    catch { }
}
function deferDomTypingTitleRouteCommitWhileImmersive(title, reason) {
    domTypingTitleXRState.pendingRouteTitle = String(title || resolveBrowserRouteTypingTitleForRoute(route));
    try {
        typewriter?.cancel?.(reason + ':defer');
    }
    catch { }
    try {
        exposeDomTypingTitleXRReport('defer-route-title:' + reason);
    }
    catch { }
}
function restoreDomTypingTitleAfterImmersive(targetMode, reason) {
    if (targetMode !== 'web' && targetMode !== 'xr-browser-web')
        return;
    const token = ++domTypingTitleXRState.token;
    const restoredTitle = domTypingTitleXRState.pendingRouteTitle || resolveBrowserRouteTypingTitleForRoute(route);
    domTypingTitleXRState.suspended = false;
    domTypingTitleXRState.reason = '';
    domTypingTitleXRState.pendingRouteTitle = null;
    domTypingTitleXRState.lastRestoredTitle = restoredTitle;
    domTypingTitleXRState.lastRestoredAt = pass682Now();
    try {
        pass682SetDomTypewriterQuarantine(false, reason + ':unquarantine');
    }
    catch { }
    try {
        resumeBrowserAnimationOwner(DOM_TYPING_TITLE_OWNER, reason);
    }
    catch { }
    try {
        jamOSPresenterOwnership.registerDOMSuspendable(DOM_TYPING_TITLE_OWNER, getDomTypingTitleElement());
    }
    catch { }
    try {
        jamOSPresenterOwnership.updatePresenter(DOM_TYPING_TITLE_OWNER, { visible: true, inputActive: false, transitionState: 'active' }, reason);
    }
    catch { }
    setDomTypingTitleSuspendedElementState(false, reason);
    try {
        typewriter?.resetToText?.(restoredTitle, reason);
    }
    catch {
        try {
            typewriter?.setTextImmediate?.(restoredTitle);
        }
        catch { }
    }
    try {
        invalidateImmersiveDomCaches();
    }
    catch { }
    const report = exposeDomTypingTitleXRReport('restore:' + reason);
    try {
        const current = normalizeTypingTitleText(report.currentText);
        if (current !== restoredTitle) {
            reportXRDeveloperIncident({ severity: 'warning', category: 'xr-session', message: 'DOM typing title restore text did not match expected route title', phase: getXRSessionPhase(), raw: { ...report, expectedTitle: restoredTitle } });
        }
    }
    catch { }
    try {
        if (token !== domTypingTitleXRState.token)
            exposeDomTypingTitleXRReport('restore-token-superseded:' + reason);
    }
    catch { }
}
function commitDomTypingTitleForBrowserRoute(r, reason = 'browser-route-title') {
    const title = resolveBrowserRouteTypingTitleForRoute(r);
    pass682RoutePresentationProbe = {
        ...pass682RoutePresentationProbe,
        lastDomTypewriterRoute: String(r || 'home'),
        lastDomTypewriterRouteMode: pass682CurrentMode(),
    };
    const immersiveOrBlocked = (() => {
        try {
            if (domTypingTitleXRState.suspended)
                return true;
        }
        catch { }
        try {
            if (pass682DomTypewriterQuarantined)
                return true;
        }
        catch { }
        try {
            if (pass682IsImmersiveRuntimeMode())
                return true;
        }
        catch { }
        try {
            if (xrSessionPhase === 'entry' || xrSessionPhase === 'immersed' || xrSessionPhase === 'exit')
                return true;
        }
        catch { }
        return false;
    })();
    if (immersiveOrBlocked) {
        deferDomTypingTitleRouteCommitWhileImmersive(title, reason);
        return;
    }
    // Browser restore replay should rehydrate title state, not replay the full
    // intro/name -> pause -> HOME sequence after exiting XR.
    if (domTypingTitleXRState.restoreReplayActive || pass682BrowserRestoreReplayActive) {
        try {
            typewriter?.resetToText?.(title, reason + ':immediate');
        }
        catch {
            try {
                typewriter?.setTextImmediate?.(title);
            }
            catch { }
        }
        try {
            exposeDomTypingTitleXRReport('commit-immediate:' + reason);
        }
        catch { }
        return;
    }
    if (bootTitleCarryoverPending) {
        typewriter.adoptCurrentDomText();
        bootTitleCarryoverPending = false;
        typewriter.setRouteTitle(WELCOME_SCREEN_TUNING.sequence.titleRestartText);
    }
    else if (r === 'home') {
        const fullName = WELCOME_SCREEN_TUNING.sequence.titleRestartText;
        typewriter.setRouteTitle(fullName).then(() => {
            return new Promise(res => window.setTimeout(res, 600));
        }).then(() => {
            return typewriter.setRouteTitle('HOME');
        }).catch(() => { });
    }
    else {
        typewriter.setRouteTitle(title);
    }
}
function shouldCommitBrowserPresentationForRoute(_route) {
    const mode = pass682CurrentMode();
    if (mode === 'xr-vr' || mode === 'xr-ar')
        return false;
    if (pass682IsImmersiveRuntimeMode())
        return false;
    try {
        if (xrEntryRequestPending)
            return false;
    }
    catch { }
    try {
        if (xrSessionPhase === 'entry' || xrSessionPhase === 'immersed' || xrSessionPhase === 'exit')
            return false;
    }
    catch { }
    try {
        if (xrExitRecoveryPending && !pass682BrowserRestoreReplayActive)
            return false;
    }
    catch { }
    return true;
}
function pass682RecordBrowserRouteSkipped(r, reason) {
    pass682RoutePresentationProbe = {
        ...pass682RoutePresentationProbe,
        activeMode: pass682CurrentMode(),
        activeRoute: String(route || r || 'home'),
        lastSemanticRoute: String(r || route || 'home'),
        lastBrowserRouteCommitSkipped: String(r || route || 'home'),
        lastBrowserRouteCommitSkipReason: reason,
        domCardRailVisibleWhileImmersive: (() => { try {
            return pass682IsImmersiveRuntimeMode() ? !!rail?.object3d?.visible : null;
        }
        catch {
            return null;
        } })(),
        domTypewriterActiveWhileImmersive: (() => { try {
            return pass682IsImmersiveRuntimeMode() ? !!typewriter?.isTyping : null;
        }
        catch {
            return null;
        } })(),
    };
}
function pass682RecordBrowserRouteCommit(r, reason) {
    pass682RoutePresentationProbe = {
        ...pass682RoutePresentationProbe,
        activeMode: pass682CurrentMode(),
        activeRoute: String(route || r || 'home'),
        lastSemanticRoute: String(r || route || 'home'),
        lastBrowserRouteCommit: String(r || route || 'home'),
        lastBrowserRouteCommitReason: reason,
        lastBrowserRouteCommitAt: pass682Now(),
    };
}
function quarantineBrowserRoutePresentationForImmersive(r = route, reason = 'pass68.2-immersive-route-quarantine') {
    if (!pass682IsImmersiveRuntimeMode())
        return;
    pass682SetBrowserRoutePresentationQuarantine(true, reason);
    pass682RecordBrowserRouteSkipped(r, reason);
    try {
        typewriter?.cancel?.(reason);
    }
    catch { }
    try {
        if (rail?.object3d)
            rail.object3d.visible = false;
    }
    catch { }
    try {
        rail?.setXRInputLock?.(true);
    }
    catch { }
    try {
        backdrop.visible = false;
    }
    catch { }
    try {
        timelineUI?.setVisible?.(false);
    }
    catch { }
}
function pass69182ResolveSectionDescriptor(targetRoute = route) {
    const path = (() => { try {
        return String(router?.path ?? targetRoute);
    }
    catch {
        return String(targetRoute);
    } })();
    const params = (() => { try {
        return { ...(router?.params ?? {}) };
    }
    catch {
        return {};
    } })();
    return describeXRSectionRoute(path, targetRoute, params);
}
function pass69182CommitSectionDescriptor(targetRoute = route, reason = 'pass69.182-route-descriptor', descriptorOverride) {
    const descriptor = descriptorOverride ?? pass69182ResolveSectionDescriptor(targetRoute);
    sharedXRSectionNavigationAuthority.commit(descriptor, reason);
    try {
        immersiveCardRailXR?.setSectionRouteDescriptor?.(descriptor, reason);
    }
    catch { }
    try {
        spatialCardRailXR?.setSectionRouteDescriptor?.(descriptor, reason);
    }
    catch { }
    return descriptor;
}
function pass69182VerifyPreviousSectionShutdown(reason) {
    const navigation = sharedXRSectionNavigationAuthority.getDiagnostics();
    const previous = navigation?.previousDescriptor ?? null;
    const active = navigation?.activeDescriptor ?? null;
    const targetDiagnostics = (() => { try {
        return defaultXRInteractionTargetRegistry.getDiagnostics();
    }
    catch {
        return null;
    } })();
    const targets = Array.isArray(targetDiagnostics?.targets) ? targetDiagnostics.targets : [];
    const previousKey = String(previous?.sectionKey ?? '');
    const activeKey = String(active?.sectionKey ?? '');
    const staleSectionTargets = previousKey && previousKey !== activeKey
        ? targets.filter((target) => {
            const id = String(target?.id ?? '').toLowerCase();
            const sectionId = String(target?.sectionId ?? '').toLowerCase();
            if (sectionId && sectionId === previousKey.toLowerCase())
                return true;
            if (id.includes(`:${previousKey.toLowerCase()}:`))
                return true;
            if (previousKey === 'projects' && activeKey !== 'projects' && !activeKey.startsWith('projects-subsection-')) {
                return String(target?.kind ?? '').startsWith('xr-projects-');
            }
            return false;
        })
        : [];
    sharedXRSectionNavigationAuthority.noteShutdownVerification({
        reason,
        previousSectionKey: previousKey || null,
        activeSectionKey: activeKey || null,
        registryRevision: targetDiagnostics?.revision ?? null,
        targetCount: targetDiagnostics?.count ?? null,
        staleSectionTargetIds: staleSectionTargets.map((target) => String(target?.id ?? '')).slice(0, 24),
        clean: staleSectionTargets.length === 0,
        policy: 'post-commit-verification-only-no-retained-section-no-speculative-load',
    });
}
let pass69218NavigationGeneration = 0;
let pass69218PendingNavigation = null;
let pass69218NavigationFlushScheduled = false;
let pass69218LastCommittedNavigationKey = '';
let pass69218LastCommittedNavigationAt = 0;
let pass69218LastFrontStageRouteSyncKey = '';
let pass69218LastHomeFocusedIndex = 0;
let pass69218LastHomeLayout = 'rail';
const pass69218RecentNavigationCommits = [];
const pass69218NavigationStats = {
    requests: 0,
    coalescedRequests: 0,
    replacedPendingRequests: 0,
    staleGenerationSkips: 0,
    duplicateCommitSkips: 0,
    committedTransactions: 0,
    canceledOutsideImmersive: 0,
    frontStageSyncs: 0,
    frontStageSyncSkips: 0,
    homeReturnLanePreparations: 0,
};
function pass69218NowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function pass69218NavigationCommitKey(descriptor) {
    const mode = (() => { try {
        return pass682CurrentMode();
    }
    catch {
        return 'unknown';
    } })();
    const sessionRevision = (() => { try {
        return xrImmersiveSessionRevision;
    }
    catch {
        return 0;
    } })();
    return `${mode}|session:${sessionRevision}|${descriptor.signature}`;
}
function pass69218PrepareHomeReturnLane(reason = 'section-active') {
    try {
        const homeDescriptor = describeXRSectionRoute('home', 'home', {});
        const homeItems = buildImmersiveCardItemsForRoute('home');
        void homeDescriptor;
        void homeItems;
        pass69218NavigationStats.homeReturnLanePreparations += 1;
        try {
            sharedXRSectionNavigationAuthority.noteMarker('home-return-lane-ready', reason);
        }
        catch { }
    }
    catch { }
}
function pass69218RailTransformMatchesFrontStage() {
    try {
        const railObject = immersiveCardRailXR?.object3d;
        if (!railObject)
            return false;
        const anchor = getXRFrontStageAnchor('ImmersiveCardRailAnchor');
        if (railObject.parent !== anchor)
            return false;
        const eps = 1e-6;
        if (railObject.position.lengthSq() > eps)
            return false;
        if (Math.abs(railObject.rotation.x - THREE.MathUtils.degToRad(-4)) > 1e-5)
            return false;
        if (Math.abs(railObject.rotation.y) > eps || Math.abs(railObject.rotation.z) > eps)
            return false;
        if (Math.abs(railObject.scale.x - 1) > eps || Math.abs(railObject.scale.y - 1) > eps || Math.abs(railObject.scale.z - 1) > eps)
            return false;
        return true;
    }
    catch {
        return false;
    }
}
function pass69218RecenterRoutePresentersIfNeeded(reason = 'route-commit') {
    const owner = (() => { try {
        return getXRActiveRailPresenterOwner();
    }
    catch {
        return 'immersive-default';
    } })();
    const key = [
        (() => { try {
            return xrImmersiveSessionRevision;
        }
        catch {
            return 0;
        } })(),
        Math.round(Number(xrFrontStageRootPlacementAt || 0)),
        owner,
        layout,
        xrFrontStageRootPlaced ? 1 : 0,
        xrFrontStageRootWorldLocked ? 1 : 0,
    ].join('|');
    const defaultAligned = pass69218RailTransformMatchesFrontStage();
    if (xrFrontStageRootPlaced && xrFrontStageRootWorldLocked && defaultAligned && owner === 'immersive-default') {
        pass69218LastFrontStageRouteSyncKey = key;
        pass69218NavigationStats.frontStageSyncSkips += 1;
        return false;
    }
    if (pass69218LastFrontStageRouteSyncKey === key && defaultAligned) {
        pass69218NavigationStats.frontStageSyncSkips += 1;
        return false;
    }
    try {
        recenterXRImmersiveRailPresentersToFrontStage(reason);
    }
    catch { }
    pass69218LastFrontStageRouteSyncKey = key;
    pass69218NavigationStats.frontStageSyncs += 1;
    return true;
}
function pass69218RecordNavigationCommit(request, elapsedMs) {
    pass69218RecentNavigationCommits.push(Object.freeze({
        generation: request.generation,
        signature: request.descriptor.signature,
        route: request.targetRoute,
        reasons: Array.from(request.reasons),
        elapsedMs: Math.max(0, Number(elapsedMs.toFixed(3))),
        committedAt: pass69218NowMs(),
    }));
    if (pass69218RecentNavigationCommits.length > 24)
        pass69218RecentNavigationCommits.splice(0, pass69218RecentNavigationCommits.length - 24);
}
function pass69218FlushImmersiveNavigationTransaction() {
    pass69218NavigationFlushScheduled = false;
    const request = pass69218PendingNavigation;
    pass69218PendingNavigation = null;
    if (!request)
        return;
    if (request.generation !== pass69218NavigationGeneration) {
        pass69218NavigationStats.staleGenerationSkips += 1;
        return;
    }
    if (!pass682IsImmersiveRuntimeMode()) {
        pass69218NavigationStats.canceledOutsideImmersive += 1;
        return;
    }
    const currentDescriptor = pass69182ResolveSectionDescriptor(route);
    if (currentDescriptor.signature !== request.descriptor.signature || String(route) !== String(request.targetRoute)) {
        pass69218NavigationStats.staleGenerationSkips += 1;
        return;
    }
    const commitKey = pass69218NavigationCommitKey(request.descriptor);
    const activeDescriptor = sharedXRSectionNavigationAuthority.getActiveDescriptor();
    if (commitKey === pass69218LastCommittedNavigationKey && activeDescriptor?.signature === request.descriptor.signature) {
        pass69218NavigationStats.duplicateCommitSkips += 1;
        try {
            sharedXRSectionNavigationAuthority.noteMarker('navigation-duplicate-skipped', Array.from(request.reasons).join('+'));
        }
        catch { }
        return;
    }
    const startedAt = pass69218NowMs();
    if (request.targetRoute === 'projects') {
        try {
            setXRProjectsSubsectionActive(request.descriptor.subsectionKey, `pass69.218-transaction:${request.descriptor.signature}`);
        }
        catch { }
    }
    const committed = commitImmersiveRoutePresentation(request.targetRoute, `pass69.218-atomic-navigation:${Array.from(request.reasons).join('+')}`, request.descriptor);
    if (!committed)
        return;
    pass69218LastCommittedNavigationKey = commitKey;
    pass69218LastCommittedNavigationAt = pass69218NowMs();
    pass69218NavigationStats.committedTransactions += 1;
    pass69218RecordNavigationCommit(request, pass69218LastCommittedNavigationAt - startedAt);
    if (request.targetRoute !== 'home') {
        pass69218PrepareHomeReturnLane(`after:${request.descriptor.signature}`);
    }
}
function requestPass69218ImmersiveNavigationCommit(targetRoute = route, reason = 'navigation-request', descriptorOverride) {
    if (!pass682IsImmersiveRuntimeMode())
        return 0;
    pass69218NavigationStats.requests += 1;
    const descriptor = descriptorOverride ?? pass69182ResolveSectionDescriptor(targetRoute);
    if (pass69218PendingNavigation?.descriptor.signature === descriptor.signature) {
        pass69218PendingNavigation.reasons.add(reason);
        pass69218NavigationStats.coalescedRequests += 1;
        return pass69218PendingNavigation.generation;
    }
    if (pass69218PendingNavigation)
        pass69218NavigationStats.replacedPendingRequests += 1;
    const generation = ++pass69218NavigationGeneration;
    pass69218PendingNavigation = {
        generation,
        targetRoute,
        descriptor,
        reasons: new Set([reason]),
        requestedAt: pass69218NowMs(),
    };
    if (!pass69218NavigationFlushScheduled) {
        pass69218NavigationFlushScheduled = true;
        try {
            queueMicrotask(pass69218FlushImmersiveNavigationTransaction);
        }
        catch {
            Promise.resolve().then(pass69218FlushImmersiveNavigationTransaction);
        }
    }
    return generation;
}
try {
    window.__JAMOS_XR_PASS69_218_NAVIGATION_OPTIMIZATION_REPORT__ = () => ({
        pass: '69.218',
        architecture: 'single-atomic-signature-transaction-cancellable-generation-cached-descriptors-cached-route-items-gated-front-stage-sync',
        generation: pass69218NavigationGeneration,
        pending: pass69218PendingNavigation ? {
            generation: pass69218PendingNavigation.generation,
            signature: pass69218PendingNavigation.descriptor.signature,
            route: pass69218PendingNavigation.targetRoute,
            reasons: Array.from(pass69218PendingNavigation.reasons),
        } : null,
        lastCommittedNavigationKey: pass69218LastCommittedNavigationKey,
        lastCommittedNavigationAt: pass69218LastCommittedNavigationAt,
        lastHomeFocusedIndex: pass69218LastHomeFocusedIndex,
        lastHomeLayout: pass69218LastHomeLayout,
        itemCache: {
            entries: pass69218ImmersiveItemCache.size,
            hits: pass69218ImmersiveItemCacheHits,
            misses: pass69218ImmersiveItemCacheMisses,
            mediaRefreshes: pass69218ImmersiveItemMediaRefreshes,
        },
        stats: { ...pass69218NavigationStats },
        recentCommits: pass69218RecentNavigationCommits.slice(),
        sectionAuthority: sharedXRSectionNavigationAuthority.getDiagnostics(),
    });
    window.__JAMOS_XR_PASS69_218_INVALIDATE_NAVIGATION_CACHE__ = (reason) => pass69218InvalidateImmersiveItemCache(reason || 'diagnostic');
}
catch { }
function commitImmersiveRoutePresentation(targetRoute = route, reason = 'pass68.2-immersive-route-commit', descriptorOverride) {
    if (!pass682IsImmersiveRuntimeMode())
        return false;
    const descriptor = pass69182CommitSectionDescriptor(targetRoute, `${reason}:descriptor`, descriptorOverride);
    const mode = pass682CurrentMode();
    const immersiveItems = (() => { try {
        return buildImmersiveCardItemsForRoute(targetRoute);
    }
    catch {
        return [];
    } })();
    const labels = immersiveItems.map((item) => String(item?.label ?? item?.title ?? '')).filter(Boolean);
    pass682SetBrowserRoutePresentationQuarantine(true, reason);
    try {
        quarantineBrowserRoutePresentationForImmersive(targetRoute, reason + ':browser-quarantine');
    }
    catch { }
    // syncSpatialProjectSectionForCurrentRoute owns chain creation and the
    // route-exclusive item transition; do not invoke the same chain setup twice.
    try {
        syncSpatialProjectSectionForCurrentRoute(targetRoute);
    }
    catch { }
    try {
        xrCore.setRoute(targetRoute);
    }
    catch { }
    try {
        syncXRImmersiveRailPresenterVisibility(reason);
    }
    catch { }
    try {
        pass69218RecenterRoutePresentersIfNeeded(reason);
    }
    catch { }
    // PASS69.96: browser SectionVisuals / SkillsBackdrop are not XR section
    // boundary owners. Keep them dormant while immersive XR owns presentation;
    // XR-native section visuals must be activated through the active boundary.
    try {
        skillsBackdrop?.setSkillHover?.(null);
    }
    catch { }
    try {
        skillsBackdrop?.setSkillSelected?.(null);
    }
    catch { }
    try {
        skillsBackdrop?.setEnabled?.(false);
    }
    catch { }
    try {
        sectionVisuals?.setEnabled?.(false);
    }
    catch { }
    pass682RoutePresentationProbe = {
        ...pass682RoutePresentationProbe,
        activeMode: mode,
        activeRoute: String(targetRoute || route || 'home'),
        lastSemanticRoute: String(targetRoute || route || 'home'),
        lastImmersiveRouteCommit: String(targetRoute || route || 'home'),
        lastImmersiveRouteCommitReason: reason,
        lastImmersiveRouteCommitAt: pass682Now(),
        immersiveRailItemCount: immersiveItems.length,
        immersiveRailItemLabels: labels,
        xrSectionDescriptor: descriptor,
        immersiveRailFocusedIndex: (() => { try {
            return getActiveImmersiveRailIndex();
        }
        catch {
            return null;
        } })(),
        domCardRailVisibleWhileImmersive: (() => { try {
            return !!rail?.object3d?.visible;
        }
        catch {
            return null;
        } })(),
        domTypewriterActiveWhileImmersive: (() => { try {
            return !!typewriter?.isTyping;
        }
        catch {
            return null;
        } })(),
    };
    try {
        pass681RecordImmersiveRouteEntry(targetRoute, reason, 'pass68.2-committed');
    }
    catch { }
    sharedXRSectionNavigationAuthority.noteMarker('immersive-presentation-committed', reason);
    const verificationGeneration = pass69218NavigationGeneration;
    const verifyCommittedSection = () => {
        if (verificationGeneration !== pass69218NavigationGeneration) {
            pass69218NavigationStats.staleGenerationSkips += 1;
            return;
        }
        if (sharedXRSectionNavigationAuthority.getActiveDescriptor()?.signature !== descriptor.signature) {
            pass69218NavigationStats.staleGenerationSkips += 1;
            return;
        }
        pass69182VerifyPreviousSectionShutdown(`${reason}:post-commit`);
    };
    try {
        queueMicrotask(verifyCommittedSection);
    }
    catch {
        Promise.resolve().then(verifyCommittedSection);
    }
    return true;
}
const pass6933RouteAuthorityReport = {
    authoritativeRoute: 'home',
    browserPresentationRoute: 'home',
    webCardRailRoute: 'home',
    webCardRailFirstCardSection: null,
    immersiveRoute: 'home',
    lastHydrationReason: 'boot',
    lastHydrationAt: 0,
    browserReleasedAfterHydration: false,
    homeFallbackUsedDuringXRExit: false,
    verificationError: null,
};
// Pass 69.37 â€” explicit ownership flags. These are intentionally single-source
// switches so diagnostic/product behavior can be reversed without deleting the
// old implementations.
// Pass 69.38 Section F: JAMOS_EXPERIENCE_CHOOSER_ENABLED and
// JAMOS_FORCED_EXPERIENCE_MODE are now imported from JamOSExperienceChooserGate
// (single source of truth) â€” see the import block above.
const JAMOS_XR_ROUTE_TYPING_DIAGNOSTICS_ENABLED = true;
const PROJECTS_INITIAL_ACTIVE_INDEX = 0;
const PROJECTS_RAIL_WRAP_ENABLED = false;
const XR_BOX_ART_GRID_FAR_BACKDROP = {
    fallbackZ: -18.0,
    y: 1.65,
    x: 0.0,
    zInsetFromFarEdge: 0.35,
};
const XR_MODE_LAYOUT_CONTROLS_ANCHOR_OFFSET = {
    x: 0.0,
    y: -0.42,
    z: 0.035,
};
const routeTypingDiagnosticState = {
    enabled: JAMOS_XR_ROUTE_TYPING_DIAGNOSTICS_ENABLED,
    lastTokenId: null,
    lastRoute: null,
    lastText: null,
    lastPhase: null,
    lastReason: null,
    emittedAt: null,
};
const browserRestoreTransactionState = {
    phase: null,
    targetRoute: null,
    cardRailVerified: false,
    typingVerified: false,
    inputReleasedAfterVerification: false,
    failureReason: null,
    // Pass 69.38 Section C â€” web typing retype witness (restore path).
    webTypingRetypedOnRestore: false,
    webTypingPreVerified: false,
    webTypingPostVerified: false,
    webTypingExpectedText: null,
    webTypingTypedText: null,
    webTypingFailureReason: null,
    webTypingFailClosedHeld: false,
    // Pass 69.38 Section L â€” xr-browser-web input cleanup witnesses (input release).
    hoverRaycastCleared: false,
    xrBrowserWebModalReconciled: false,
};
const jamOSRouteAuthority = {
    sequence: 0,
    currentToken: null,
    acceptedToken: null,
    activeXRRestoreToken: null,
};
function pass6937Uuid(prefix = 'tok') {
    try {
        return `${prefix}-${crypto.randomUUID()}`;
    }
    catch {
        return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    }
}
function pass6937StrictNormalizeRoute(value) {
    const raw = String(value ?? '').replace(/^#\/?/, '').replace(/^\/?/, '').trim().toLowerCase().split(/[?#]/)[0];
    if (!raw)
        return null;
    return SECTIONS?.[raw] ? raw : null;
}
function pass6937TokenKindForRoute(r) { return `${r}-token`; }
function pass6937CardIdFromItem(item, index, r) {
    const raw = String(item?.id ?? item?.payload?.projectId ?? item?.label ?? `${r}-${index}`);
    return raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `${r}-${index}`;
}
function isKnownQuestBrowserSurface() {
    try {
        return /quest|oculus|meta quest|horizon/i.test(navigator.userAgent || '');
    }
    catch {
        return false;
    }
}
function getJamOSInputSurfaceKind() {
    try {
        if (isImmersiveOwnershipModeActive())
            return 'immersive-xr';
    }
    catch { }
    try {
        if (isConfirmedHandheldMobileWebSurface() && !hasExplicitXRBrowserHmdRuntimeEvidence())
            return 'handheld-mobile-web';
    }
    catch { }
    try {
        if ((xrModeGate?.getMode?.() === 'xr-browser-web' || shouldUseXRBrowserLayout?.() || isKnownQuestBrowserSurface()) && hasExplicitXRBrowserHmdRuntimeEvidence())
            return 'xr-browser-web';
    }
    catch { }
    try {
        if (shouldUseHandheldMobileLayout())
            return 'handheld-mobile-web';
    }
    catch { }
    return 'desktop-web';
}
function getCardRailInputOwner() {
    const surface = getJamOSInputSurfaceKind();
    if (surface === 'immersive-xr')
        return 'immersive-xr';
    if (surface === 'xr-browser-web')
        return 'xr-browser-web';
    if (surface === 'handheld-mobile-web')
        return 'mobile-touch';
    return 'desktop';
}
function buildSemanticRouteToken(input) {
    const r = input.route;
    const items = (SECTIONS?.[r]?.items ?? []).filter((item) => !item?.hidden);
    const activeCardIndex = Math.max(0, Math.min(Math.max(0, items.length - 1), Math.round(input.activeCardIndex ?? getActiveImmersiveRailIndex?.() ?? 0)));
    const cardIds = items.map((item, i) => pass6937CardIdFromItem(item, i, r));
    const activeCardId = cardIds[activeCardIndex] ?? null;
    const surface = input.surface ?? getJamOSInputSurfaceKind();
    return {
        tokenId: pass6937Uuid(`${r}-token`),
        kind: pass6937TokenKindForRoute(r),
        route: r,
        surface,
        source: input.source ?? 'diagnostic',
        sequence: 0,
        createdAt: 0,
        reason: input.reason ?? 'build-semantic-route-token',
        presentation: {
            mode: r === 'settings' ? 'settings-overlay' : (r === 'projects' ? 'project-window' : 'rail'),
            layoutMode: input.layoutMode ?? (() => { try {
                return layout === 'grid' ? 'grid' : 'rail';
            }
            catch {
                return 'rail';
            } })(),
            activeCardIndex,
            activeCardId,
            focusedCardId: activeCardId,
        },
        sectionData: {
            sectionId: r,
            sectionTitle: String(SECTIONS?.[r]?.title ?? r),
            cardIds,
            cardCount: cardIds.length,
            expectedFirstCardId: cardIds[0] ?? null,
            expectedTypingText: String(SECTIONS?.[r]?.title ?? r).toUpperCase(),
        },
        xrState: {
            activeRailPresenter: getXRActiveRailPresenterOwner?.() === 'spatial-alternate' ? 'spatial' : 'immersive',
            settingsPanelOpen: r === 'settings' ? (xrImmersiveOverlayKind === 'accessibility-settings' ? 'accessibility' : xrImmersiveOverlayKind === 'os-settings' ? 'mode' : null) : undefined,
        },
        verification: {
            requiresCardRailSignature: true,
            requiresTypingTextMatch: true,
            forbidsHomeFallback: r !== 'home',
            requiresInputSurfaceMatch: true,
        },
    };
}
function commitSemanticRouteToken(token, reason) {
    const committed = { ...token, sequence: ++jamOSRouteAuthority.sequence, createdAt: performance.now(), reason };
    jamOSRouteAuthority.currentToken = committed;
    if (jamOSRouteAuthority.activeXRRestoreToken && committed.surface === 'immersive-xr') {
        jamOSRouteAuthority.activeXRRestoreToken.exitRouteToken = committed;
        jamOSRouteAuthority.activeXRRestoreToken.updatedAt = committed.createdAt;
    }
    return committed;
}
function acceptSemanticRouteToken(token, reason) {
    const accepted = { ...token, reason };
    jamOSRouteAuthority.acceptedToken = accepted;
    // Pass 69.38 Section A: record a web typing witness for the accepted route on
    // every accept (best-effort; never throws, never drives typing here).
    try {
        pass6938NoteWebTypingWitnessForAcceptedToken(accepted, reason);
    }
    catch { }
    return accepted;
}
function ensureAcceptedSemanticRouteToken(r, reason) {
    const current = jamOSRouteAuthority.acceptedToken;
    if (current?.route === r)
        return current;
    const token = commitSemanticRouteToken(buildSemanticRouteToken({ route: r, source: reason === 'initial-boot' ? 'initial-boot' : 'browser-router', reason }), reason);
    return acceptSemanticRouteToken(token, reason);
}
function beginXRRestoreToken(mode) {
    const entryToken = jamOSRouteAuthority.acceptedToken ?? ensureAcceptedSemanticRouteToken((pass6937StrictNormalizeRoute(route) ?? 'home'), 'xr-entry-token-bootstrap');
    const token = {
        restoreId: pass6937Uuid('xr-restore'),
        createdAt: performance.now(),
        updatedAt: performance.now(),
        entrySurface: getJamOSInputSurfaceKind() === 'xr-browser-web' ? 'xr-browser-web' : 'desktop-web',
        immersiveSurface: mode,
        entryRouteToken: entryToken,
        entryImmersiveRouteToken: { ...entryToken, surface: 'immersive-xr', source: 'xr-entry', reason: `xr-entry-${mode}` },
        exitRouteToken: entryToken,
        consumed: false,
        accepted: false,
        rejectedReason: null,
        consumedAt: null,
    };
    jamOSRouteAuthority.activeXRRestoreToken = token;
    return token;
}
function getBrowserRailItemsForSignature() {
    try {
        const directItems = rail?.items;
        if (Array.isArray(directItems) && directItems.length)
            return directItems;
    }
    catch { }
    try {
        const getterItems = rail?.getItems?.();
        if (Array.isArray(getterItems) && getterItems.length)
            return getterItems;
    }
    catch { }
    try {
        const len = Math.max(0, Math.round(Number(rail?.length ?? 0)));
        const items = [];
        for (let i = 0; i < len; i++) {
            const item = rail?.getItem?.(i);
            if (item)
                items.push(item);
        }
        if (items.length)
            return items;
    }
    catch { }
    return [];
}
function inferBrowserRailSectionId(items, fallbackRoute) {
    const sectionVotes = new Map();
    for (const item of items) {
        const candidate = pass6937StrictNormalizeRoute(item?.section ?? item?.payload?.route ?? item?.route ?? item?.sectionId);
        if (!candidate)
            continue;
        sectionVotes.set(candidate, (sectionVotes.get(candidate) ?? 0) + 1);
    }
    let best = null;
    let bestCount = 0;
    for (const [candidate, count] of sectionVotes) {
        if (count > bestCount) {
            best = candidate;
            bestCount = count;
        }
    }
    return best ?? fallbackRoute;
}
function getBrowserCardRailSignature() {
    const items = getBrowserRailItemsForSignature();
    const browserRoute = pass6937StrictNormalizeRoute(router?.route ?? route ?? window.location.hash) ?? 'home';
    const sectionId = inferBrowserRailSectionId(items, browserRoute);
    const activeIndex = (() => {
        try {
            return Math.max(0, Math.min(Math.max(0, items.length - 1), Math.round(Number(rail?.getFocusedIndex?.() ?? rail?.index ?? 0))));
        }
        catch {
            return 0;
        }
    })();
    return {
        route: browserRoute,
        sectionId,
        cardIds: items.map((item, i) => pass6937CardIdFromItem(item, i, sectionId)),
        activeCardId: items[activeIndex] ? pass6937CardIdFromItem(items[activeIndex], activeIndex, sectionId) : null,
        layoutMode: (layout === 'grid' ? 'grid' : 'rail'),
        itemCount: items.length,
    };
}
function forceBrowserRouterToToken(token, reason) {
    const target = token.route;
    route = target;
    try {
        router.route = target;
        router.path = target;
        router.params = {};
    }
    catch { }
    try {
        const nextHash = `#/${target}`;
        if (window.location.hash !== nextHash) {
            try {
                window.history?.replaceState?.(null, '', nextHash);
            }
            catch {
                window.location.hash = nextHash;
            }
        }
    }
    catch { }
    try {
        pass682RecordBrowserRouteCommit(target, `pass69.37:${reason}:force-browser-router-token`);
    }
    catch { }
}
function emitTypingDiagnosticForToken(token, context) {
    if (!JAMOS_XR_ROUTE_TYPING_DIAGNOSTICS_ENABLED)
        return;
    const text = token.sectionData.expectedTypingText;
    try {
        commitDomTypingTitleForBrowserRoute(token.route, `pass69.37:${context.phase}:${context.reason}`);
    }
    catch { }
    try {
        typewriter?.setRouteTitle?.(text);
    }
    catch { }
    routeTypingDiagnosticState.enabled = true;
    routeTypingDiagnosticState.lastTokenId = token.tokenId;
    routeTypingDiagnosticState.lastRoute = token.route;
    routeTypingDiagnosticState.lastText = text;
    routeTypingDiagnosticState.lastPhase = context.phase;
    routeTypingDiagnosticState.lastReason = context.reason;
    routeTypingDiagnosticState.emittedAt = performance.now();
}
function verifyTypingDiagnosticMatchesToken(token) {
    if (!token.verification.requiresTypingTextMatch)
        return;
    if (routeTypingDiagnosticState.lastRoute !== token.route)
        throw new Error(`[Pass69.37][RouteToken] Typing route mismatch token=${token.route} typing=${routeTypingDiagnosticState.lastRoute}`);
    if (routeTypingDiagnosticState.lastText !== token.sectionData.expectedTypingText)
        throw new Error(`[Pass69.37][RouteToken] Typing text mismatch expected=${token.sectionData.expectedTypingText} actual=${routeTypingDiagnosticState.lastText}`);
    browserRestoreTransactionState.typingVerified = true;
}
function verifyBrowserCardRailMatchesToken(token) {
    const actual = getBrowserCardRailSignature();
    if (actual.route !== token.route) {
        throw new Error(`[Pass69.37][RouteToken] Browser route mismatch expected=${token.route} actual=${actual.route}`);
    }
    if (actual.sectionId !== token.sectionData.sectionId) {
        throw new Error(`[Pass69.37][RouteToken] CardRail section mismatch expected=${token.sectionData.sectionId} actual=${actual.sectionId}`);
    }
    const expectedIds = token.sectionData.cardIds;
    const actualIds = actual.cardIds;
    if (expectedIds.length > 0 && actualIds.length === 0) {
        throw new Error(`[Pass69.37][RouteToken] CardRail card signature unavailable for route=${token.route}; refusing verified input release.`);
    }
    const expected = expectedIds.join('|');
    const actualCards = actualIds.join('|');
    if (expected !== actualCards) {
        throw new Error(`[Pass69.37][RouteToken] CardRail card mismatch expected=${expected} actual=${actualCards}`);
    }
    if (token.sectionData.expectedFirstCardId && actualIds[0] !== token.sectionData.expectedFirstCardId) {
        throw new Error(`[Pass69.37][RouteToken] First card mismatch expected=${token.sectionData.expectedFirstCardId} actual=${actualIds[0] ?? '(none)'}`);
    }
    if (actual.layoutMode !== token.presentation.layoutMode) {
        throw new Error(`[Pass69.37][RouteToken] Layout mode mismatch expected=${token.presentation.layoutMode} actual=${actual.layoutMode}`);
    }
    browserRestoreTransactionState.cardRailVerified = true;
}
function releaseBrowserInputAfterTokenAccepted(token, txId) {
    void token;
    void txId;
    try {
        releaseBrowserShellInputOwnershipAfterEnvironmentPrompt('pass69.37-token-accepted');
    }
    catch { }
    try {
        reacquireXRBrowserWebCardRailInputAfterModal('pass69.37-token-accepted');
    }
    catch { }
    try {
        rail?.setInputLocked?.(false);
    }
    catch { }
    try {
        rail?.setXRInputLock?.(false);
    }
    catch { }
    try {
        rail?.endDrag?.();
    }
    catch { }
    try {
        dragging = false;
        momentumVelocity = 0;
        scrollState.isTouching = false;
    }
    catch { }
    try {
        scrubLegacyExperienceLockClasses();
    }
    catch { }
    // Pass 69.38 Section L â€” clear stale hover/raycast state on every rail surface
    // and drop the xr-browser-web controller/pointer/cursor-bridge state so no
    // hover or pointer capture survives the modal/restore handoff into input.
    let hoverRaycastCleared = false;
    try {
        rail?.clearHover?.();
        hoverRaycastCleared = true;
    }
    catch { }
    try {
        immersiveCardRailXR?.clearHover?.();
    }
    catch { }
    try {
        spatialCardRailXR?.clearHover?.();
    }
    catch { }
    try {
        clearXRWebControllerInputState(true);
        hoverRaycastCleared = true;
    }
    catch { }
    browserRestoreTransactionState.hoverRaycastCleared = hoverRaycastCleared;
    // Reconcile the xr-browser-web experience-prompt cursor ownership. This is a
    // no-op unless a prompt is actually visible (the helper early-returns), so it
    // safely tears down any lingering modal cursor lock without touching the
    // desktop/mobile path. The experience chooser itself stays forced-off
    // (Section F), so tutorial/autonomous runtimes are already inert here.
    try {
        if (isXRBrowserWebExperiencePromptVisible()) {
            reconcileXRBrowserWebExperiencePromptCursorOwnership('pass69.38-token-accepted-input-release');
            browserRestoreTransactionState.xrBrowserWebModalReconciled = true;
        }
    }
    catch { }
    browserRestoreTransactionState.inputReleasedAfterVerification = true;
}
function runBrowserRestoreTransaction(input) {
    browserRestoreTransactionState.phase = 'created';
    browserRestoreTransactionState.targetRoute = input.routeToken.route;
    browserRestoreTransactionState.cardRailVerified = false;
    browserRestoreTransactionState.typingVerified = false;
    browserRestoreTransactionState.inputReleasedAfterVerification = false;
    browserRestoreTransactionState.failureReason = null;
    browserRestoreTransactionState.webTypingRetypedOnRestore = false;
    browserRestoreTransactionState.webTypingPreVerified = false;
    browserRestoreTransactionState.webTypingPostVerified = false;
    browserRestoreTransactionState.webTypingExpectedText = null;
    browserRestoreTransactionState.webTypingTypedText = null;
    browserRestoreTransactionState.webTypingFailureReason = null;
    browserRestoreTransactionState.webTypingFailClosedHeld = false;
    browserRestoreTransactionState.hoverRaycastCleared = false;
    browserRestoreTransactionState.xrBrowserWebModalReconciled = false;
    try {
        browserRestoreTransactionState.phase = 'input-frozen';
        try {
            rail?.setInputLocked?.(true);
        }
        catch { }
        const restoreSurface = (input.restoreToken?.entrySurface === 'xr-browser-web') ? 'xr-browser-web' : pass6938CurrentBrowserSurface();
        const token = commitSemanticRouteToken({ ...input.routeToken, surface: input.restoreToken?.entrySurface ?? getJamOSInputSurfaceKind(), source: 'restore-transaction' }, input.reason);
        browserRestoreTransactionState.phase = 'route-token-committed';
        forceBrowserRouterToToken(token, input.reason);
        browserRestoreTransactionState.phase = 'browser-route-forced';
        pass6933ForceHydrateBrowserPresentationForRouteWithoutTokenLoop(token.route, 'xr-exit');
        browserRestoreTransactionState.phase = 'presentation-hydrated';
        // Pass 69.38.1 Section C: run the real Jam OS Web typewriter sequence
        // on XR-browser-web restore. The restore transaction intentionally holds
        // browser input frozen until this async witness + CardRail verification
        // finishes. Do not use resetToText() here; typing is a witness layer.
        const restoreWitness = buildBrowserTypingWitnessForRoute({ route: token.route, surface: restoreSurface, token, source: 'xr-browser-restore-token' });
        browserRestoreTransactionState.webTypingRetypedOnRestore = true;
        browserRestoreTransactionState.webTypingExpectedText = restoreWitness.expectedText;
        browserRestoreTransactionState.phase = 'typing-diagnostic-emitted';
        void (async () => {
            try {
                await webTypingTitleAuthority.runVerifiedRetypeSequence(restoreWitness, {
                    reason: input.reason,
                    requireCompletionBeforeInputRelease: true,
                });
                const restoreVerification = webTypingTitleAuthority.getLastRestoreVerification?.() ?? null;
                const post = webTypingTitleAuthority.getReport?.()?.postTypeVerification ?? null;
                browserRestoreTransactionState.webTypingPreVerified = !!(webTypingTitleAuthority.getReport?.()?.preTypeVerification?.ok);
                browserRestoreTransactionState.webTypingPostVerified = !!post?.ok;
                browserRestoreTransactionState.webTypingTypedText = webTypingTitleAuthority.getCurrentText?.() ?? null;
                browserRestoreTransactionState.webTypingFailureReason = post?.failureReason ?? null;
                emitTypingDiagnosticForToken(token, { phase: 'browser-restore', reason: input.reason });
                verifyBrowserCardRailMatchesToken(token);
                browserRestoreTransactionState.phase = 'cardrail-verified';
                verifyTypingDiagnosticMatchesToken(token);
                browserRestoreTransactionState.phase = 'typing-verified';
                acceptSemanticRouteToken(token, input.reason);
                const failMode = getTypingVerificationFailureMode(restoreSurface);
                if (!browserRestoreTransactionState.webTypingPostVerified && failMode === 'fail-closed-before-input-release') {
                    browserRestoreTransactionState.webTypingFailClosedHeld = true;
                    browserRestoreTransactionState.failureReason = browserRestoreTransactionState.failureReason ?? (browserRestoreTransactionState.webTypingFailureReason ?? 'xr-browser-web-restore-typing-unverified');
                    browserRestoreTransactionState.phase = 'failed';
                    try {
                        console.warn(`[Pass69.38.1][Restore] xr-browser-web typing retype unverified â€” holding input (fail-closed). reason=${browserRestoreTransactionState.failureReason}`);
                    }
                    catch { }
                    return;
                }
                releaseBrowserInputAfterTokenAccepted(token, input.reason);
                browserRestoreTransactionState.phase = 'input-released';
                browserRestoreTransactionState.phase = 'complete';
            }
            catch (err) {
                browserRestoreTransactionState.phase = 'failed';
                browserRestoreTransactionState.failureReason = err instanceof Error ? err.message : String(err);
                try {
                    console.error('[Pass69.38.1][Restore] async restore verification failed', err);
                }
                catch { }
            }
        })();
    }
    catch (err) {
        browserRestoreTransactionState.phase = 'failed';
        browserRestoreTransactionState.failureReason = err instanceof Error ? err.message : String(err);
        throw err;
    }
}
function getXRBrowserWebAuthorityReport() {
    const accepted = jamOSRouteAuthority.acceptedToken;
    const current = jamOSRouteAuthority.currentToken;
    const restore = jamOSRouteAuthority.activeXRRestoreToken;
    const inputOwner = getCardRailInputOwner();
    return {
        routeAuthority: {
            currentTokenKind: current?.kind ?? null,
            currentRoute: current?.route ?? null,
            acceptedTokenKind: accepted?.kind ?? null,
            acceptedRoute: accepted?.route ?? null,
            sequence: jamOSRouteAuthority.sequence,
            lastCommitSource: current?.source ?? null,
        },
        xrRestoreToken: {
            active: !!restore,
            consumed: !!restore?.consumed,
            accepted: !!restore?.accepted,
            entryRoute: restore?.entryRouteToken?.route ?? null,
            exitRoute: restore?.exitRouteToken?.route ?? null,
            homeFallbackUsedDuringXRExit: !!pass6933RouteAuthorityReport.homeFallbackUsedDuringXRExit,
            rejectedReason: restore?.rejectedReason ?? null,
        },
        browserRestoreTransaction: { ...browserRestoreTransactionState },
        inputSurface: {
            kind: getJamOSInputSurfaceKind(),
            usingHandheldMobileInputModel: inputOwner === 'mobile-touch',
            usingXRBrowserInputModel: inputOwner === 'xr-browser-web',
        },
        experienceChooser: {
            enabled: JAMOS_EXPERIENCE_CHOOSER_ENABLED,
            forcedMode: JAMOS_FORCED_EXPERIENCE_MODE,
            // Pass 69.38 Section F: canonical forced-state from the centralized gate.
            gate: (() => { try {
                return pass6938DescribeForcedExperienceState();
            }
            catch {
                return null;
            } })(),
            promptVisible: (() => { try {
                return isXRBrowserWebExperiencePromptVisible();
            }
            catch {
                return false;
            } })(),
            tutorialRuntimeActive: !!window.__JAMOS_TUTORIAL_RUNTIME_ACTIVE__,
            autonomousRuntimeActive: (() => { try {
                return isAutonomousAgentRuntimeActiveForInput();
            }
            catch {
                return false;
            } })(),
            modalInputLockActive: (() => { try {
                return !!isXRBrowserWebExperiencePromptVisible();
            }
            catch {
                return false;
            } })(),
        },
        webTypingWitness: (() => {
            const rv = (() => { try {
                return webTypingTitleAuthority.getLastRestoreVerification();
            }
            catch {
                return null;
            } })();
            return {
                retypedOnRestore: browserRestoreTransactionState.webTypingRetypedOnRestore,
                expectedText: browserRestoreTransactionState.webTypingExpectedText ?? rv?.expectedText ?? null,
                typedText: browserRestoreTransactionState.webTypingTypedText ?? rv?.postType.typedText ?? null,
                preTypeVerified: browserRestoreTransactionState.webTypingPreVerified,
                postTypeVerified: browserRestoreTransactionState.webTypingPostVerified,
                inputReleasedAfterTypingVerification: browserRestoreTransactionState.inputReleasedAfterVerification && browserRestoreTransactionState.webTypingPostVerified,
                failClosedHeld: browserRestoreTransactionState.webTypingFailClosedHeld,
                failureReason: browserRestoreTransactionState.webTypingFailureReason,
            };
        })(),
        railInput: {
            locked: (() => { try {
                return !!rail?.isInputLocked?.();
            }
            catch {
                return false;
            } })(),
            xrBrowserWebModalActive: (() => { try {
                return !!isXRBrowserWebExperiencePromptVisible();
            }
            catch {
                return false;
            } })(),
            pointerCaptureStale: false,
            dragStateCleared: !dragging && !scrollState.isTouching,
            // Pass 69.38 Section L â€” input-release cleanup witnesses.
            hoverRaycastCleared: browserRestoreTransactionState.hoverRaycastCleared,
            xrBrowserWebModalReconciled: browserRestoreTransactionState.xrBrowserWebModalReconciled,
            owner: inputOwner,
        },
        typingDiagnostics: { ...routeTypingDiagnosticState, source: routeTypingDiagnosticState.lastRoute ? 'route-token' : null },
    };
}
try {
    window.__JAMOS_XR_BROWSER_WEB_AUTHORITY_REPORT__ = () => getXRBrowserWebAuthorityReport();
}
catch { }
// Section E â€” single failure-mode policy used by every typing-verification site.
function getTypingVerificationFailureMode(surface) {
    if (surface === 'xr-browser-web')
        return 'fail-closed-before-input-release';
    return 'repair-and-warn';
}
function pass6938CurrentBrowserSurface() {
    const surface = getJamOSInputSurfaceKind();
    if (surface === 'xr-browser-web')
        return 'xr-browser-web';
    if (surface === 'handheld-mobile-web')
        return 'handheld-mobile-web';
    // immersive-xr is not a browser typing surface; treat as desktop for the
    // browser witness (the immersive XR title is owned by Section B instead).
    return surface === 'desktop-web' ? 'desktop-web' : 'desktop-web';
}
function pass6938CurrentBrowserRoute() {
    return (pass6937StrictNormalizeRoute(router?.route ?? route ?? window.location.hash) ?? 'home');
}
// Builds a witness for a route. Desktop/mobile use SECTIONS + the live card
// rail signature (no semantic token requirement); xr-browser-web requires the
// semantic token to match and carries the token id/kind.
function buildBrowserTypingWitnessForRoute(input) {
    const surface = input.surface ?? pass6938CurrentBrowserSurface();
    const route = input.route;
    const section = SECTIONS?.[route];
    const expectedText = resolveBrowserRouteTypingTitleForRoute(route);
    let cardIds = [];
    let expectedFirstCardId = null;
    try {
        const sig = getBrowserCardRailSignature();
        if (sig.sectionId === route) {
            cardIds = Array.isArray(sig.cardIds) ? sig.cardIds.slice() : [];
            expectedFirstCardId = cardIds[0] ?? null;
        }
    }
    catch { }
    if (cardIds.length === 0 && input.token && input.token.route === route) {
        cardIds = Array.isArray(input.token.sectionData?.cardIds) ? input.token.sectionData.cardIds.slice() : [];
        expectedFirstCardId = input.token.sectionData?.expectedFirstCardId ?? cardIds[0] ?? null;
    }
    const isXR = surface === 'xr-browser-web';
    return {
        witnessId: pass6937Uuid('web-typing-witness'),
        surface,
        route,
        expectedText,
        source: input.source ?? (isXR ? 'xr-browser-semantic-token' : 'browser-router'),
        tokenId: isXR ? (input.token?.tokenId ?? jamOSRouteAuthority.acceptedToken?.tokenId ?? null) : null,
        tokenKind: isXR ? (input.token?.kind ?? jamOSRouteAuthority.acceptedToken?.kind ?? null) : null,
        sectionData: {
            sectionId: route,
            sectionTitle: String(section?.title ?? route),
            cardIds,
            expectedFirstCardId,
        },
        verification: {
            requiresCardRailSignature: cardIds.length > 0,
            requiresTypedTextMatch: true,
            requiresSemanticTokenMatch: isXR,
        },
    };
}
function verifyWebTypingBeforeTyping(witness) {
    const browserRoute = pass6938CurrentBrowserRoute();
    const section = SECTIONS?.[witness.route];
    const result = {
        ok: false,
        surface: witness.surface,
        routeMatched: browserRoute === witness.route,
        sectionExists: !!section,
        expectedTextResolved: !!witness.expectedText,
        cardDataResolved: witness.sectionData.cardIds.length > 0 || !witness.verification.requiresCardRailSignature,
        semanticTokenMatched: true,
        failureReason: null,
    };
    if (witness.verification.requiresSemanticTokenMatch) {
        const accepted = jamOSRouteAuthority.acceptedToken ?? jamOSRouteAuthority.currentToken;
        result.semanticTokenMatched = accepted?.tokenId === witness.tokenId && accepted?.route === witness.route;
    }
    if (!result.routeMatched) {
        result.failureReason = 'browser-route-mismatch-before-web-typing';
        return result;
    }
    if (!result.sectionExists) {
        result.failureReason = 'missing-section-before-web-typing';
        return result;
    }
    if (!result.expectedTextResolved) {
        result.failureReason = 'missing-expected-text-before-web-typing';
        return result;
    }
    if (!result.cardDataResolved) {
        result.failureReason = 'missing-card-data-before-web-typing';
        return result;
    }
    if (!result.semanticTokenMatched) {
        result.failureReason = 'semantic-token-mismatch-before-xr-browser-web-typing';
        return result;
    }
    result.ok = true;
    return result;
}
function verifyWebTypingAfterTyping(witness) {
    const typedText = webTypingTitleAuthority.getCurrentText();
    const result = {
        ok: false,
        surface: witness.surface,
        expectedText: witness.expectedText,
        typedText,
        typedTextMatched: typedText === witness.expectedText,
        cardRailMatched: true,
        semanticTokenStillMatched: true,
        failureReason: null,
    };
    if (witness.verification.requiresCardRailSignature) {
        try {
            const signature = getBrowserCardRailSignature();
            result.cardRailMatched =
                signature.sectionId === witness.sectionData.sectionId &&
                    signature.cardIds.join('|') === witness.sectionData.cardIds.join('|');
        }
        catch {
            result.cardRailMatched = false;
        }
    }
    if (witness.verification.requiresSemanticTokenMatch) {
        const accepted = jamOSRouteAuthority.acceptedToken ?? jamOSRouteAuthority.currentToken;
        result.semanticTokenStillMatched = accepted?.tokenId === witness.tokenId && accepted?.route === witness.route;
    }
    if (witness.verification.requiresTypedTextMatch && !result.typedTextMatched) {
        result.failureReason = 'web-typed-text-does-not-match-witness';
        return result;
    }
    if (!result.cardRailMatched) {
        result.failureReason = 'cardrail-does-not-match-web-typing-witness';
        return result;
    }
    if (!result.semanticTokenStillMatched) {
        result.failureReason = 'semantic-token-changed-during-web-typing';
        return result;
    }
    result.ok = true;
    return result;
}
class JamOSWebTypingTitleAuthority {
    activeWitness = null;
    phase = 'idle';
    lastPre = null;
    lastPost = null;
    lastReason = '';
    lastRestoreVerification = null;
    // Reads the real settled DOM title text. Never echoes the witness back.
    getCurrentText() {
        try {
            return getDomTypingTitleText();
        }
        catch {
            return '';
        }
    }
    getActiveWitness() { return this.activeWitness; }
    getPhase() { return this.phase; }
    getLastRestoreVerification() { return this.lastRestoreVerification; }
    // Record the witness for the active route and run pre-type verification. Does
    // not drive typing â€” the existing router/typewriter performs the animated
    // sequence on normal navigation; this observes + verifies it.
    setRouteWitness(witness, reason) {
        this.activeWitness = witness;
        this.lastReason = reason;
        this.phase = 'pre-verify';
        const pre = verifyWebTypingBeforeTyping(witness);
        this.lastPre = pre;
        if (!pre.ok) {
            // Section E: desktop/mobile repair-and-warn (never crash, never invoke XR
            // brain); xr-browser-web records the failure for fail-closed handling.
            this.phase = 'verification-failed';
            const mode = getTypingVerificationFailureMode(witness.surface);
            try {
                console.warn(`[Pass69.38][WebTyping] pre-verify failed (${mode}) reason=${pre.failureReason} route=${witness.route} surface=${witness.surface}`);
            }
            catch { }
            return;
        }
        this.phase = 'typing-next';
    }
    // Authority-owned animated retype: untype current, type next, post-verify.
    // Wraps the existing typewriter engine. Used where the authority should own
    // the typing (not normal router navigation).
    async runVerifiedRetypeSequence(witness, options) {
        this.activeWitness = witness;
        this.lastReason = options.reason;
        this.phase = 'pre-verify';
        const pre = verifyWebTypingBeforeTyping(witness);
        this.lastPre = pre;
        if (!pre.ok) {
            this.phase = 'verification-failed';
            return;
        }
        this.phase = 'untyping-current';
        try {
            // setRouteTitle untypes the current text then types the next â€” the
            // existing animated engine. We do not recompute or replace it.
            this.phase = 'typing-next';
            await typewriter?.setRouteTitle?.(witness.expectedText);
        }
        catch { /* tolerated; post-verify will reflect real DOM */ }
        this.phase = 'post-verify';
        const post = verifyWebTypingAfterTyping(witness);
        this.lastPost = post;
        if (witness.source === 'xr-browser-restore-token' || options.requireCompletionBeforeInputRelease) {
            this.lastRestoreVerification = {
                tokenId: witness.tokenId ?? '',
                tokenKind: witness.tokenKind ?? 'home-token',
                route: witness.route,
                expectedText: witness.expectedText,
                preType: {
                    ok: pre.ok,
                    browserRouteMatched: pre.routeMatched,
                    sectionDataMatched: pre.sectionExists && pre.cardDataResolved,
                    expectedTextResolved: pre.expectedTextResolved,
                    previousTypingCleared: true,
                    failureReason: pre.failureReason,
                },
                postType: {
                    ok: post.ok,
                    typedText: post.typedText,
                    expectedText: witness.expectedText,
                    typedTextMatchedToken: post.typedTextMatched,
                    tokenStillCurrent: post.semanticTokenStillMatched,
                    failureReason: post.failureReason,
                },
            };
        }
        this.phase = post.ok ? 'complete' : 'verification-failed';
    }
    // Synchronous restore retype used by the browser restore transaction (which
    // is synchronous and must verify before input release). Clears the current
    // title and sets the restored title immediately (parity with restore-replay
    // immediate mode), then verifies the real DOM synchronously.
    runVerifiedRestoreRetypeSync(witness, token, reason) {
        this.activeWitness = witness;
        this.lastReason = reason;
        this.phase = 'pre-verify';
        const browserRoute = pass6938CurrentBrowserRoute();
        const sectionDataMatched = witness.sectionData.sectionId === token.route && witness.route === token.route;
        let previousTypingCleared = false;
        // Clear (untype-equivalent) immediately.
        try {
            typewriter?.resetToText?.('', `${reason}:clear`);
            previousTypingCleared = this.getCurrentText() === '';
        }
        catch {
            try {
                typewriter?.setTextImmediate?.('');
                previousTypingCleared = this.getCurrentText() === '';
            }
            catch { }
        }
        const preOk = browserRoute === witness.route && sectionDataMatched && !!witness.expectedText;
        const preType = {
            ok: preOk,
            browserRouteMatched: browserRoute === witness.route,
            sectionDataMatched,
            expectedTextResolved: !!witness.expectedText,
            previousTypingCleared,
            failureReason: preOk ? null : (browserRoute !== witness.route ? 'restore-browser-route-mismatch' : (!sectionDataMatched ? 'restore-section-data-mismatch' : 'restore-expected-text-unresolved')),
        };
        // Retype restored title immediately so it is verifiable synchronously.
        this.phase = 'typing-next';
        try {
            typewriter?.resetToText?.(witness.expectedText, `${reason}:retype`);
        }
        catch {
            try {
                typewriter?.setTextImmediate?.(witness.expectedText);
            }
            catch { }
        }
        this.phase = 'post-verify';
        const typedText = this.getCurrentText();
        const accepted = jamOSRouteAuthority.acceptedToken ?? jamOSRouteAuthority.currentToken;
        const tokenStillCurrent = (accepted?.route ?? token.route) === token.route;
        const typedTextMatchedToken = typedText === witness.expectedText;
        const postOk = preType.ok && typedTextMatchedToken && tokenStillCurrent;
        const postType = {
            ok: postOk,
            typedText,
            expectedText: witness.expectedText,
            typedTextMatchedToken,
            tokenStillCurrent,
            failureReason: postOk ? null : (!typedTextMatchedToken ? 'restore-typed-text-mismatch' : (!tokenStillCurrent ? 'restore-token-superseded' : 'restore-pre-verify-failed')),
        };
        // Keep report fields honest.
        this.lastPost = {
            ok: postOk,
            surface: witness.surface,
            expectedText: witness.expectedText,
            typedText,
            typedTextMatched: typedTextMatchedToken,
            cardRailMatched: true,
            semanticTokenStillMatched: tokenStillCurrent,
            failureReason: postType.failureReason,
        };
        this.phase = postOk ? 'complete' : 'verification-failed';
        const verification = {
            tokenId: token.tokenId,
            tokenKind: token.kind,
            route: token.route,
            expectedText: witness.expectedText,
            preType,
            postType,
        };
        this.lastRestoreVerification = verification;
        return verification;
    }
    // Lightweight per-frame refresh of the post-verify snapshot from the real DOM
    // so the report reflects the settled title even on normal navigation.
    update(_deltaSeconds) {
        if (!this.activeWitness)
            return;
        if (this.phase === 'typing-next' || this.phase === 'post-verify' || this.phase === 'complete') {
            const post = verifyWebTypingAfterTyping(this.activeWitness);
            this.lastPost = post;
            if (this.phase === 'typing-next' && post.ok)
                this.phase = 'complete';
        }
    }
    getReport() {
        const w = this.activeWitness;
        return {
            surface: w?.surface ?? pass6938CurrentBrowserSurface(),
            activeRoute: w?.route ?? pass6938CurrentBrowserRoute(),
            expectedText: w?.expectedText ?? null,
            typedText: this.getCurrentText(),
            source: w?.source ?? null,
            phase: this.phase,
            lastReason: this.lastReason || null,
            preTypeVerification: this.lastPre,
            postTypeVerification: this.lastPost,
            restoreVerification: this.lastRestoreVerification,
            failureMode: getTypingVerificationFailureMode(w?.surface ?? pass6938CurrentBrowserSurface()),
            desktopUsesSemanticBrain: false,
            mobileUsesSemanticBrain: false,
            xrBrowserWebUsesSemanticBrain: true,
            wrapsExistingTypingSequence: true,
            replacesExistingTypingSequence: false,
            timestamp: Date.now(),
        };
    }
}
const webTypingTitleAuthority = new JamOSWebTypingTitleAuthority();
// Defensive accept-funnel hook: record a witness for the accepted token's route
// on every accept (boot/router/restore/hydrate). Never throws, never drives
// typing here (avoids double-typing on normal navigation).
function pass6938NoteWebTypingWitnessForAcceptedToken(token, reason) {
    try {
        const surface = pass6938CurrentBrowserSurface();
        const witness = buildBrowserTypingWitnessForRoute({ route: token.route, surface, token, source: surface === 'xr-browser-web' ? 'xr-browser-semantic-token' : 'web-route-transition' });
        webTypingTitleAuthority.setRouteWitness(witness, `accept:${reason}`);
    }
    catch { /* witness recording is best-effort */ }
}
try {
    window.__JAMOS_WEB_TYPING_TITLE_REPORT__ = () => webTypingTitleAuthority.getReport();
}
catch { }
function pass6933NormalizeRoute(value) {
    const raw = String(value ?? '').replace(/^#\/?/, '').replace(/^\/?/, '').trim().toLowerCase();
    const key = raw === '' ? 'home' : raw.split(/[?#]/)[0];
    return (SECTIONS?.[key] ? key : 'home');
}
function pass6933GetAuthoritativeRoute() {
    const restoreToken = jamOSRouteAuthority.activeXRRestoreToken;
    if (restoreToken?.exitRouteToken?.route)
        return restoreToken.exitRouteToken.route;
    const accepted = jamOSRouteAuthority.acceptedToken;
    if (accepted?.route)
        return accepted.route;
    const current = jamOSRouteAuthority.currentToken;
    if (current?.route)
        return current.route;
    const strict = pass6937StrictNormalizeRoute(route) ?? pass6937StrictNormalizeRoute(router?.route) ?? pass6937StrictNormalizeRoute(window.location.hash);
    if (strict)
        return strict;
    throw new Error('[Pass69.37][RouteToken] No accepted semantic route token; refusing silent Home fallback.');
}
function pass6933GetCardsForRouteStrict(r, reason) {
    const spec = SECTIONS?.[r];
    if (spec && Array.isArray(spec.items))
        return spec.items;
    if (reason === 'initial-boot') {
        pass6933RouteAuthorityReport.homeFallbackUsedDuringXRExit = false;
        return (SECTIONS?.home?.items ?? []);
    }
    if (reason === 'xr-exit')
        pass6933RouteAuthorityReport.homeFallbackUsedDuringXRExit = true;
    throw new Error(`[Pass69.33][RouteHydration] Missing strict section items for route=${String(r)} reason=${reason}; refusing Home fallback.`);
}
function pass6933VerifyBrowserPresentationMatchesRoute(r, reason) {
    const expected = String(r || 'home');
    let firstCardSection = null;
    try {
        const item = rail?.items?.[0] ?? rail?.getItem?.(0) ?? null;
        firstCardSection = item?.section ? String(item.section) : (item?.payload?.route ? String(item.payload.route) : null);
    }
    catch { }
    pass6933RouteAuthorityReport.authoritativeRoute = expected;
    pass6933RouteAuthorityReport.browserPresentationRoute = expected;
    pass6933RouteAuthorityReport.webCardRailRoute = expected;
    pass6933RouteAuthorityReport.webCardRailFirstCardSection = firstCardSection;
    pass6933RouteAuthorityReport.immersiveRoute = String(route || expected);
    pass6933RouteAuthorityReport.lastHydrationReason = reason;
    pass6933RouteAuthorityReport.lastHydrationAt = (() => { try {
        return performance.now();
    }
    catch {
        return Date.now();
    } })();
    pass6933RouteAuthorityReport.browserReleasedAfterHydration = true;
    pass6933RouteAuthorityReport.verificationError = null;
    if (firstCardSection && firstCardSection !== expected) {
        const message = `[Pass69.33][RouteHydration] Browser CardRail first card route mismatch expected=${expected} actual=${firstCardSection} reason=${reason}`;
        pass6933RouteAuthorityReport.verificationError = message;
        try {
            console.warn(message);
        }
        catch { }
    }
}
function pass6933ForceHydrateBrowserPresentationForRouteWithoutTokenLoop(r, reason) {
    const targetRoute = pass6933NormalizeRoute(r);
    pass6933RouteAuthorityReport.browserReleasedAfterHydration = false;
    pass6933RouteAuthorityReport.homeFallbackUsedDuringXRExit = false;
    pass6933RouteAuthorityReport.verificationError = null;
    // Strict read first: this intentionally throws during XR-exit if the route
    // cannot be hydrated, instead of silently showing Home cards in About/etc.
    void pass6933GetCardsForRouteStrict(targetRoute, reason);
    pass682SetBrowserRoutePresentationQuarantine(false, `pass69.33:${reason}:release-quarantine-for-hydration`);
    buildRailForRoute(targetRoute);
    try {
        applyBackdropStyle();
    }
    catch { }
    try {
        updateBackgroundVisuals();
    }
    catch { }
    try {
        setBrowserSceneBackgroundForRoute(String(targetRoute || 'home'));
    }
    catch { }
    try {
        badgeDock.animateToRoute(targetRoute, false);
    }
    catch { }
    try {
        commitDomTypingTitleForBrowserRoute(targetRoute, `pass69.33:${reason}:title-hydrate`);
    }
    catch { }
    pass682RecordBrowserRouteCommit(targetRoute, `pass69.33:${reason}:strict-browser-hydration`);
    pass6933VerifyBrowserPresentationMatchesRoute(targetRoute, reason);
}
function pass6933ForceHydrateBrowserPresentationForRoute(r, reason) {
    const normalized = pass6937StrictNormalizeRoute(r) ?? (reason === 'initial-boot' ? 'home' : null);
    if (!normalized)
        throw new Error(`[Pass69.37][RouteToken] Invalid route for hydration reason=${reason}`);
    const token = commitSemanticRouteToken(buildSemanticRouteToken({ route: normalized, surface: getJamOSInputSurfaceKind(), source: reason === 'xr-exit' ? 'restore-transaction' : 'browser-router', reason }), reason);
    if (reason === 'xr-exit') {
        runBrowserRestoreTransaction({ restoreToken: jamOSRouteAuthority.activeXRRestoreToken, routeToken: token, reason });
        return;
    }
    pass6933ForceHydrateBrowserPresentationForRouteWithoutTokenLoop(normalized, reason);
    emitTypingDiagnosticForToken(token, { phase: `hydrate-${reason}`, reason });
    try {
        verifyBrowserCardRailMatchesToken(token);
    }
    catch (err) {
        pass6933RouteAuthorityReport.verificationError = err instanceof Error ? err.message : String(err);
    }
    try {
        verifyTypingDiagnosticMatchesToken(token);
    }
    catch (err) {
        pass6933RouteAuthorityReport.verificationError = err instanceof Error ? err.message : String(err);
    }
    acceptSemanticRouteToken(token, reason);
    releaseBrowserInputAfterTokenAccepted(token, reason);
}
try {
    window.__JAMOS_XR_ROUTE_AUTHORITY_REPORT__ = () => ({ ...pass6933RouteAuthorityReport, pass6937: getXRBrowserWebAuthorityReport() });
}
catch { }
function replayBrowserRoutePresentationAfterImmersiveExit(targetMode, reason = 'pass68.3-browser-replay-after-exit') {
    if (targetMode !== 'xr-browser-web' && targetMode !== 'web')
        return;
    pass682BrowserRestoreReplayActive = true;
    domTypingTitleXRState.restoreReplayActive = true;
    try {
        const activeRestoreToken = jamOSRouteAuthority.activeXRRestoreToken;
        if (activeRestoreToken && !activeRestoreToken.consumed) {
            runBrowserRestoreTransaction({ restoreToken: activeRestoreToken, routeToken: activeRestoreToken.exitRouteToken, reason });
            activeRestoreToken.consumed = true;
            activeRestoreToken.accepted = browserRestoreTransactionState.phase === 'complete';
            activeRestoreToken.consumedAt = performance.now();
            jamOSRouteAuthority.activeXRRestoreToken = null;
        }
        else {
            const targetRoute = pass6933GetAuthoritativeRoute();
            pass6933ForceHydrateBrowserPresentationForRoute(targetRoute, 'xr-exit');
        }
    }
    catch (err) {
        pass6933RouteAuthorityReport.verificationError = err instanceof Error ? err.message : String(err);
        try {
            console.error('[Pass69.33][RouteHydration] failed', err);
        }
        catch { }
    }
    finally {
        pass682BrowserRestoreReplayActive = false;
        domTypingTitleXRState.restoreReplayActive = false;
    }
}
function isImmersiveWorldEnvironmentMode(mode) {
    return mode === 'xr-vr' || mode === 'xr-ar';
}
function isBrowserWorldEnvironmentOwned() {
    return jamosWorldEnvironmentOwner === 'browser-web';
}
function setWorldEnvironmentOwnerDataset(owner) {
    try {
        document.documentElement.dataset.jamosWorldEnvironmentOwner = owner;
    }
    catch { }
    try {
        document.body.dataset.jamosWorldEnvironmentOwner = owner;
    }
    catch { }
}
function setBrowserSceneBackgroundForRoute(r) {
    if (!isBrowserWorldEnvironmentOwned())
        return;
    try {
        scene.background = r === 'skills' ? null : new THREE.Color(sceneParams.bgColor);
    }
    catch { }
}
function syncXRWorldEnvironmentOwnership(mode = String(xrModeGate?.getMode?.() ?? 'web')) {
    const immersive = isImmersiveWorldEnvironmentMode(mode);
    const nextOwner = immersive
        ? (mode === 'xr-ar' ? 'immersive-ar' : 'immersive-vr')
        : 'browser-web';
    if (immersive) {
        if (!browserWorldEnvironmentSnapshot) {
            const fogSnapshot = scene.fog instanceof THREE.FogExp2 ? scene.fog : null;
            browserWorldEnvironmentSnapshot = {
                gridVisible: grid.visible,
                background: scene.background,
                fog: scene.fog,
                fogDensity: fogSnapshot ? fogSnapshot.density : null,
                fogColor: fogSnapshot ? fogSnapshot.color.clone() : null,
            };
        }
        jamosWorldEnvironmentOwner = nextOwner;
        setWorldEnvironmentOwnerDataset(nextOwner);
        // The browser/XR-browser-web floor is a presenter. Immersive AR/VR has its
        // own XRBackgroundManager floor, so the web floor must not remain live or
        // continue scrolling in the XR render loop.
        grid.visible = false;
        // Scene background/fog styling belongs to the browser-world atmosphere.
        // The visible background is nulled for AR passthrough/VR native sky ownership,
        // and fog density is muted without removing the FogExp2 object so legacy
        // scene-control code cannot crash while the immersive session is active.
        // scene.environment is intentionally left intact because it is lighting data,
        // not a visible presenter.
        scene.background = null;
        if (scene.fog instanceof THREE.FogExp2)
            scene.fog.density = 0;
        return;
    }
    jamosWorldEnvironmentOwner = 'browser-web';
    setWorldEnvironmentOwnerDataset('browser-web');
    const snapshot = browserWorldEnvironmentSnapshot;
    browserWorldEnvironmentSnapshot = null;
    if (snapshot) {
        grid.visible = snapshot.gridVisible;
        scene.background = snapshot.background;
        scene.fog = snapshot.fog;
        if (scene.fog instanceof THREE.FogExp2) {
            if (typeof snapshot.fogDensity === 'number')
                scene.fog.density = snapshot.fogDensity;
            if (snapshot.fogColor)
                scene.fog.color.copy(snapshot.fogColor);
        }
    }
    else {
        grid.visible = true;
    }
    // Re-derive the browser background from the current route after restoration.
    // This covers edge cases where route changes happened while immersive XR was
    // active and route handlers correctly skipped browser atmosphere writes.
    try {
        setBrowserSceneBackgroundForRoute(String(route || 'home'));
    }
    catch { }
}
let pass691ImmersiveOwnershipBarrierActive = false;
let pass691LastBarrierReason = 'never';
let pass691LastBarrierEnforcedAt = 0;
let pass691LastHeavyDomSuppressionAt = 0;
let pass691LastLeakWarningAt = 0;
let pass691LastBarrierStatus = null;
function pass691IsImmersiveModeName(mode) {
    return mode === 'xr-vr' || mode === 'xr-ar';
}
function pass691GetMode() {
    try {
        return String(xrModeGate?.getMode?.() ?? pass682CurrentMode?.() ?? 'web');
    }
    catch {
        return 'web';
    }
}
function pass691RendererIsPresenting() {
    try {
        return !!renderer?.xr?.isPresenting;
    }
    catch {
        return false;
    }
}
function pass691ShouldKeepBarrierActive() {
    const mode = pass691GetMode();
    if (pass691IsImmersiveModeName(mode))
        return true;
    if (pass691RendererIsPresenting())
        return true;
    try {
        if (isXRSessionActiveSafe())
            return true;
    }
    catch { }
    try {
        if (xrSessionPhase === 'entry' || xrSessionPhase === 'immersed')
            return true;
    }
    catch { }
    try {
        if (xrExitRecoveryPending && immersiveBrowserOwnersSuspended)
            return true;
    }
    catch { }
    try {
        if (document.body.dataset.jamosDomOwner === 'immersive')
            return true;
    }
    catch { }
    try {
        if (document.body.dataset.jamosOwnershipTransition === 'immersive-owned')
            return true;
    }
    catch { }
    try {
        if (document.body.dataset.jamosOwnershipTransition === 'exiting-immersive' && immersiveBrowserOwnersSuspended)
            return true;
    }
    catch { }
    return pass691ImmersiveOwnershipBarrierActive && immersiveBrowserOwnersSuspended;
}
function pass691SetBarrierDatasets(active, reason) {
    try {
        document.documentElement.dataset.jamosImmersiveOwnershipBarrier = active ? 'active' : 'released';
    }
    catch { }
    try {
        document.body.dataset.jamosImmersiveOwnershipBarrier = active ? 'active' : 'released';
    }
    catch { }
    try {
        document.body.dataset.jamosImmersiveOwnershipBarrierReason = reason;
    }
    catch { }
    try {
        window.__JAMOS_IMMERSIVE_OWNERSHIP_BARRIER_ACTIVE__ = active;
    }
    catch { }
}
function pass691SuppressBrowserOwnedSceneRoots(reason) {
    void reason;
    try {
        if (rail?.object3d)
            rail.object3d.visible = false;
    }
    catch { }
    try {
        rail?.setXRInputLock?.(true);
    }
    catch { }
    try {
        rail?.endDrag?.();
    }
    catch { }
    try {
        rail?.clearHover?.();
    }
    catch { }
    try {
        dragging = false;
        momentumVelocity = 0;
        scrollState.isTouching = false;
    }
    catch { }
    try {
        backdrop.visible = false;
    }
    catch { }
    try {
        grid.visible = false;
    }
    catch { }
    try {
        timelineUI?.setVisible?.(false);
    }
    catch { }
    try {
        if (timeline3D?.group)
            timeline3D.group.visible = false;
    }
    catch { }
}
function pass691SuppressBrowserOwnedInput(reason) {
    try {
        syncJamOSInputOwnership('legacy-direct-xr-web-input-write');
    }
    catch { }
    try {
        clearXRWebControllerInputState();
    }
    catch { }
    try {
        clearXRWebDomPointerFallbackState();
    }
    catch { }
    try {
        hardClearXRBrowserWebCursorBridgeState('pass69.1-barrier:' + reason);
    }
    catch { }
    try {
        resetXRWebControllerNavTiming();
    }
    catch { }
    try {
        resetBrowserShellInputStateForModeBoundary();
    }
    catch { }
    try {
        xrWebAdapter?.disable?.();
    }
    catch { }
    try {
        inputShield?.disableShield?.();
    }
    catch { }
    try {
        if (cursorSystem)
            cursorSystem.isGhostDriving = false;
    }
    catch { }
    try {
        cursorSystem?.setVisible?.(false);
    }
    catch { }
    try {
        mouseWaterRippleEffect?.setInteractionEnabled?.(false);
    }
    catch { }
    try {
        mouseWaterRippleEffect?.setVisible?.(false);
    }
    catch { }
    try {
        mouseWaterRippleEffect?.clearMagnifierLens?.();
    }
    catch { }
    try {
        magnifyingGlassCursor?.setActive?.(false);
    }
    catch { }
}
function pass691SuppressDomProjection(reason, heavy = false) {
    try {
        pass682SetBrowserRoutePresentationQuarantine(true, reason + ':route-presentation');
    }
    catch { }
    try {
        pass682SetDomTypewriterQuarantine(true, reason + ':typewriter');
    }
    catch { }
    try {
        syncImmersiveDomShellOwnership(pass691GetMode());
    }
    catch { }
    try {
        startXRDomQuarantine();
    }
    catch { }
    if (heavy) {
        try {
            applyPass48OwnershipForCurrentMode(reason + ':dom-ownership');
        }
        catch { }
        try {
            suspendDOMPresentationOwnership(pass691GetMode(), reason + ':dom-computation');
        }
        catch { }
        try {
            jamOSDomOwnershipReclaimer.reclaimForImmersive(pass691GetMode());
        }
        catch { }
    }
}
function pass691BuildOwnershipBarrierReport(reason = pass691LastBarrierReason) {
    const mode = pass691GetMode();
    const now = (() => { try {
        return performance.now();
    }
    catch {
        return Date.now();
    } })();
    const cursorEl = (() => { try {
        return document.getElementById('custom-cursor') || document.getElementById('cursor-canvas');
    }
    catch {
        return null;
    } })();
    const report = {
        active: pass691ShouldKeepBarrierActive(),
        reason,
        mode,
        phase: (() => { try {
            return String(xrSessionPhase);
        }
        catch {
            return 'unknown';
        } })(),
        xrSessionActive: (() => { try {
            return !!isXRSessionActiveSafe();
        }
        catch {
            return null;
        } })(),
        rendererPresenting: (() => { try {
            return !!renderer?.xr?.isPresenting;
        }
        catch {
            return null;
        } })(),
        webLoopRunning: (() => { try {
            return !!webLoopRunning;
        }
        catch {
            return null;
        } })(),
        webLoopRafScheduled: (() => { try {
            return !!_webLoopRaf;
        }
        catch {
            return null;
        } })(),
        webLoopSuspendedForImmersive: (() => { try {
            return !!webLoopSuspendedForImmersive;
        }
        catch {
            return null;
        } })(),
        browserRouteQuarantined: !!pass682BrowserRoutePresentationQuarantined,
        domTypewriterQuarantined: !!pass682DomTypewriterQuarantined,
        domCardRailVisible: (() => { try {
            return !!rail?.object3d?.visible;
        }
        catch {
            return null;
        } })(),
        domCardRailInputLocked: (() => { try {
            return !!rail?.xrInputLocked;
        }
        catch {
            return null;
        } })(),
        webGridVisible: (() => { try {
            return !!grid?.visible;
        }
        catch {
            return null;
        } })(),
        browserBackdropVisible: (() => { try {
            return !!backdrop?.visible;
        }
        catch {
            return null;
        } })(),
        xrWebAdapterEnabled: (() => { try {
            return !!xrWebAdapter?.isEnabled?.();
        }
        catch {
            return null;
        } })(),
        xrWebControllerInputEnabled: (() => { try {
            return !!xrWebControllerInputRuntime?.enabled;
        }
        catch {
            return null;
        } })(),
        cursorVisible: (() => { try {
            return !!cursorParams?.visible && !!cursorSystem?.visible;
        }
        catch {
            return null;
        } })(),
        cursorPointerEvents: (() => { try {
            return cursorEl ? getComputedStyle(cursorEl).pointerEvents : null;
        }
        catch {
            return null;
        } })(),
        shellState: (() => { try {
            return document.body.dataset.jamosBrowserShell ?? null;
        }
        catch {
            return null;
        } })(),
        domOwner: (() => { try {
            return document.body.dataset.jamosDomOwner ?? null;
        }
        catch {
            return null;
        } })(),
        interactionRootCount: (() => { try {
            return getXRImmersiveInteractionRoots().length;
        }
        catch {
            return null;
        } })(),
        timestamp: now,
    };
    pass691LastBarrierStatus = report;
    return report;
}
function pass691DetectAndReportOwnershipLeak(reason) {
    const report = pass691BuildOwnershipBarrierReport(reason);
    if (!report.active)
        return;
    const leak = !!report.domCardRailVisible
        || !!report.webGridVisible
        || !!report.browserBackdropVisible
        || !!report.xrWebAdapterEnabled
        || !!report.xrWebControllerInputEnabled;
    if (!leak)
        return;
    const now = report.timestamp;
    if (now - pass691LastLeakWarningAt < 1200)
        return;
    pass691LastLeakWarningAt = now;
    try {
        reportXRDeveloperIncident({
            severity: 'warning',
            category: 'runtime',
            message: 'Pass 69.1 immersive ownership barrier corrected browser-owned leak',
            phase: report.phase,
            raw: report,
        });
    }
    catch { }
}
function pass691EnforceImmersiveOwnershipBarrier(reason = 'unspecified', options = {}) {
    if (!pass691ShouldKeepBarrierActive())
        return false;
    const now = (() => { try {
        return performance.now();
    }
    catch {
        return Date.now();
    } })();
    // PASS69.461: expected external-browser handoffs get a deliberately light
    // ownership reassert after visibility resume. Generic/session recovery keeps
    // the historical age-based heavy fallback unchanged.
    const forceLightweight = options.forceLightweight === true;
    const heavy = forceLightweight ? false : (!!options.heavy || now - pass691LastHeavyDomSuppressionAt > 650);
    pass691ImmersiveOwnershipBarrierActive = true;
    pass691LastBarrierReason = reason;
    pass691LastBarrierEnforcedAt = now;
    if (heavy)
        pass691LastHeavyDomSuppressionAt = now;
    pass691SetBarrierDatasets(true, reason);
    try {
        suspendWebLoopForImmersive('pass69.1-barrier:' + reason);
    }
    catch { }
    try {
        syncXRWorldEnvironmentOwnership(pass691GetMode());
    }
    catch { }
    try {
        cleanupStaleXRAccessibilityInterpreterRoot('pass69.1-barrier:' + reason);
    }
    catch { }
    try {
        syncXRAccessibilityOwnership('pass69.1-barrier:' + reason);
    }
    catch { }
    pass691SuppressBrowserOwnedSceneRoots(reason);
    pass691SuppressBrowserOwnedInput(reason);
    pass691SuppressDomProjection('pass69.1-barrier:' + reason, heavy);
    // Keep the DOM/browser video modal closed while immersive owns presentation.
    // Do not close the XR-native spatial video modal here: users must be able to
    // open project video surfaces in AR/VR after the barrier is active.
    try {
        videoModalSystem?.forceCloseImmediate?.('pass69.1-barrier:' + reason + ':dom-video-modal');
    }
    catch { }
    try {
        document.body.classList.remove('modal-active');
    }
    catch { }
    try {
        window.__JAMOS_VIDEO_MODAL_OPEN__ = false;
    }
    catch { }
    if (heavy) {
        try {
            forceSpatialCardRailOwnedByImmersive(pass691GetMode(), { recenter: false });
        }
        catch { }
    }
    else {
        try {
            syncXRImmersiveRailPresenterVisibility('pass69.1-barrier:' + reason);
        }
        catch { }
    }
    try {
        pass691DetectAndReportOwnershipLeak(reason);
    }
    catch { }
    return true;
}
function pass691EnterImmersiveOwnershipBarrier(mode, reason = 'immersive-entry') {
    pass691ImmersiveOwnershipBarrierActive = true;
    pass691LastHeavyDomSuppressionAt = 0;
    try {
        document.body.dataset.jamosDomOwner = 'immersive';
    }
    catch { }
    try {
        document.body.dataset.jamosOwnershipTransition = 'immersive-owned';
    }
    catch { }
    pass691SetBarrierDatasets(true, reason);
    try {
        cleanupStaleXRAccessibilityInterpreterRoot('pass69.1-enter:' + reason);
    }
    catch { }
    try {
        syncXRAccessibilityOwnership('pass69.1-enter:' + reason);
    }
    catch { }
    pass691EnforceImmersiveOwnershipBarrier(reason + ':' + mode, { heavy: true });
}
function pass691ReleaseImmersiveOwnershipBarrier(targetMode, reason = 'browser-restore') {
    if (isXRSessionActiveSafe() || pass691IsImmersiveModeName(pass691GetMode()) || pass691RendererIsPresenting()) {
        try {
            reportXRDeveloperIncident({
                severity: 'warning',
                category: 'xr-session',
                message: 'Blocked Pass 69.1 ownership barrier release while immersive XR is still active',
                phase: getXRSessionPhase(),
                raw: { targetMode, reason, report: pass691BuildOwnershipBarrierReport(reason) },
            });
        }
        catch { }
        return;
    }
    pass691ImmersiveOwnershipBarrierActive = false;
    pass691SetBarrierDatasets(false, reason);
    try {
        stopXRDomQuarantine();
    }
    catch { }
    try {
        syncImmersiveDomShellOwnership(targetMode);
    }
    catch { }
    try {
        syncXRWorldEnvironmentOwnership(targetMode);
    }
    catch { }
    try {
        if (rail?.object3d)
            rail.object3d.visible = true;
    }
    catch { }
    try {
        rail?.setXRInputLock?.(false);
    }
    catch { }
    try {
        syncJamOSInputOwnership('legacy-direct-xr-web-input-write');
    }
    catch { }
    try {
        pass691ApplyBrowserCursorDefaultPolicy('barrier-release:' + targetMode);
    }
    catch { }
    pass691BuildOwnershipBarrierReport(reason);
}
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Pass 69.2 â€” XRAccessibilityInterpreter removal + native XR accessibility
// ownership. The removed interpreter projected DOM/manual-hover rectangles as
// camera-attached XR planes. Native XR presenters now own accessibility state.
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function disposeObjectTreeBestEffort(root) {
    try {
        root.traverse((node) => {
            const mesh = node;
            try {
                mesh.geometry?.dispose?.();
            }
            catch { }
            const material = mesh.material;
            if (Array.isArray(material)) {
                for (const mat of material) {
                    try {
                        mat?.map?.dispose?.();
                    }
                    catch { }
                    try {
                        mat?.dispose?.();
                    }
                    catch { }
                }
            }
            else if (material) {
                try {
                    material?.map?.dispose?.();
                }
                catch { }
                try {
                    material?.dispose?.();
                }
                catch { }
            }
        });
    }
    catch { }
}
function cleanupStaleXRAccessibilityInterpreterRoot(reason = 'pass69.2-cleanup') {
    let removed = 0;
    try {
        const stale = [...(camera?.children ?? [])].filter((child) => child?.name === 'XRAccessibilityInterpreter');
        for (const child of stale) {
            try {
                camera.remove(child);
            }
            catch { }
            try {
                disposeObjectTreeBestEffort(child);
            }
            catch { }
            removed++;
        }
        if (removed > 0) {
            try {
                console.warn('[JamOS XR Accessibility] removed stale XRAccessibilityInterpreter camera child', { reason, removed });
            }
            catch { }
        }
    }
    catch { }
    return removed;
}
function getNativeXRAccessibilityEnabled() {
    const mode = pass691GetMode();
    if (pass691IsImmersiveModeName(mode)) {
        return sharedXRAccessibilitySessionAuthority.isActive();
    }
    try {
        if (accessibilityManager?.getBaselineSettings?.().enabled === true)
            return true;
    }
    catch { }
    try {
        if (a11yState?.modeEnabled === true)
            return true;
    }
    catch { }
    return false;
}
function syncXRAccessibilityOwnership(reason = 'unspecified') {
    const mode = pass691GetMode();
    const immersive = pass691IsImmersiveModeName(mode);
    const active = getNativeXRAccessibilityEnabled();
    try {
        document.body.dataset.jamosXRAccessibilityOwner = immersive ? 'xr-native' : 'dom-web';
    }
    catch { }
    try {
        document.body.dataset.jamosXRAccessibilityActive = immersive && active ? 'true' : 'false';
    }
    catch { }
    try {
        document.body.dataset.jamosXRAccessibilityReason = reason;
    }
    catch { }
    // Always remove the removed legacy interpreter if an old session/build left one behind.
    try {
        cleanupStaleXRAccessibilityInterpreterRoot('sync:' + reason);
    }
    catch { }
    if (!immersive)
        return;
    // Native XR presenters are the only XR accessibility owner. OFF means inactive;
    // it does not give DOM accessibility permission to project into XR.
    try {
        immersiveCardRailXR?.setAccessibilityFramesEnabled?.(active);
    }
    catch { }
    try {
        spatialCardRailXR?.setAccessibilityMode?.(active, reason);
    }
    catch { }
    try {
        xrControlsMediaRuntime?.setAccessibilityActive?.(active);
    }
    catch { }
    try {
        xrPanelsStorageRuntime?.setAccessibilityMode?.(active, reason);
    }
    catch { }
    try {
        xrGuidanceRuntime?.setAccessibilityMode?.(active, reason);
    }
    catch { }
    try {
        syncXRTopUtilityControlVisualStates(`accessibility-ownership:${reason}`);
    }
    catch { }
    try {
        window.__JAMOS_XR_ACCESSIBILITY_NATIVE_OWNER__ = true;
    }
    catch { }
    try {
        window.__JAMOS_XR_ACCESSIBILITY_ACTIVE__ = active;
    }
    catch { }
}
function buildXRAccessibilityStatusReport(reason = 'window-report') {
    const mode = pass691GetMode();
    const immersive = pass691IsImmersiveModeName(mode);
    const cameraChildren = (() => { try {
        return (camera?.children ?? []).map((child) => child?.name || child?.type || '(unnamed)');
    }
    catch {
        return [];
    } })();
    const buttonStatus = (() => { try {
        return xrControlsMediaRuntime?.getAccessibilityButtonStatus?.() ?? null;
    }
    catch {
        return null;
    } })();
    const accessibilityActive = getNativeXRAccessibilityEnabled();
    return {
        reason,
        mode,
        immersive,
        accessibilityEnabled: accessibilityActive,
        xrAccessibilityOwnedByNativePresenters: immersive,
        interpreterPresent: false,
        interpreterCameraAttached: cameraChildren.includes('XRAccessibilityInterpreter'),
        cameraChildren,
        immersiveCardRailAccessibilitySynced: (() => { try {
            return immersiveCardRailXR?.isAccessibilityFramesEnabled?.() ?? null;
        }
        catch {
            return null;
        } })(),
        spatialRailAccessibilitySynced: (() => { try {
            return spatialCardRailXR?.isAccessibilityModeEnabled?.() ?? null;
        }
        catch {
            return null;
        } })(),
        ttsAccessibilityEnabled: (() => { try {
            return !!accessibilityManager?.getBaselineSettings?.().speechEnabled;
        }
        catch {
            return null;
        } })(),
        accessibilityButtonState: buttonStatus,
        accessibilityButtonAssetLoaded: (() => { try {
            return !!buttonStatus?.activeTexture;
        }
        catch {
            return null;
        } })(),
        xrSettingsAccessibilityState: (() => { try {
            return { modeEnabled: getNativeXRAccessibilityEnabled(), session: sharedXRAccessibilitySessionAuthority.getState(), authoredPresenter: xrSettingsAccessibilityPresenter?.getReport?.() ?? null };
        }
        catch {
            return null;
        } })(),
        ownershipBarrierActive: (() => { try {
            return pass691ShouldKeepBarrierActive();
        }
        catch {
            return null;
        } })(),
        timestamp: (() => { try {
            return Date.now();
        }
        catch {
            return 0;
        } })(),
    };
}
function pass691ReconcileImmersiveBarrierOnWake(reason = 'presenter-wake') {
    if (!pass691ShouldKeepBarrierActive())
        return;
    pass691EnforceImmersiveOwnershipBarrier(reason, { heavy: false });
}
function pass691ShouldDefaultBrowserCursorVisible() {
    if (pass691IsImmersiveModeName(pass691GetMode()))
        return false;
    const info = xrRuntimeEnvironmentInfo;
    if (pass691GetMode() === 'xr-browser-web')
        return true;
    if (isMobile)
        return true;
    if (info?.isMobile || info?.isXRBrowserWeb || info?.isHMDBrowser)
        return true;
    return false;
}
function pass691ApplyBrowserCursorDefaultPolicy(reason = 'pass69.1-cursor-default') {
    if (!pass691ShouldDefaultBrowserCursorVisible())
        return;
    try {
        cursorParams.visible = true;
    }
    catch { }
    try {
        cursorSystem?.setVisible?.(true);
    }
    catch { }
    try {
        document.body.dataset.jamosCursorDefaultPolicy = 'mobile-xr-browser-on';
    }
    catch { }
    try {
        document.body.dataset.jamosCursorDefaultPolicyReason = reason;
    }
    catch { }
}
function restoreXRBrowserWebEnvironmentAfterImmersiveExit(source = 'pass68-xr-browser-web-environment-restore') {
    // Pass 68: transactional browser restore now includes the visual/world
    // presenter boundary.  Pass 67.1 already restored logical ownership, but
    // immersive scene visuals could still leave SectionVisuals/SkillsBackdrop/
    // FlyingBadge/box-art atmosphere in AR/VR-style world ownership after the
    // user returned to xr-browser-web.  Keep this idempotent and call it from
    // the existing restore transaction only; it is not a second restore owner.
    const mode = String(xrModeGate?.getMode?.() ?? 'web');
    if (mode !== 'xr-browser-web' && mode !== 'web')
        return;
    pass68LastXRBrowserEnvironmentRestoreAt = performance.now();
    jamosWorldEnvironmentOwner = 'browser-web';
    setWorldEnvironmentOwnerDataset('browser-web');
    try {
        grid.visible = true;
    }
    catch { }
    try {
        setBrowserSceneBackgroundForRoute(String(route || 'home'));
    }
    catch { }
    // Release immersive-only background/backdrop influence.  The browser mode
    // can still derive its own route box art later through applyBackdropStyle(),
    // but the far XR horizon should not remain the active visual owner.
    try {
        xrBackdropRuntime.visible = false;
    }
    catch { }
    try {
        setXRBoxArtRuntime(null, 'pass68-browser-restore', 0);
    }
    catch { }
    const browserVisualMode = 'desktop';
    // Pass 69.15: this runs on EXIT back to the browser surface (web authority),
    // not during XR. Re-binding the web-owned section/skills instances here is
    // correct â€” they are reclaimed by the web surface. During XR the manager is
    // fed XR-owned counterparts (or the safe null path) only; see tickXR.
    try {
        xrSceneVisualsManager.updateSystems({ sectionVisuals, skillsBackdrop });
    }
    catch { }
    try {
        sectionVisuals?.setMode?.(browserVisualMode);
        sectionVisuals?.setLayerMode?.('background');
        sectionVisuals?.setRoute?.(String(route || 'home'));
        sectionVisuals?.setXRStage?.({ depth: 2.8, height: 0, followStrength: 1 });
        sectionVisuals?.setEnabled?.(String(route || 'home') !== 'skills');
    }
    catch { }
    try {
        skillsBackdrop?.setMode?.(browserVisualMode);
        skillsBackdrop?.setLayerMode?.('background');
        skillsBackdrop?.setXRStage?.({ depth: 2.8, height: 0, followStrength: 1 });
        skillsBackdrop?.setEnabled?.(String(route || 'home') === 'skills');
    }
    catch { }
    try {
        flyingBadgesXR?.releaseOwnershipToBrowser?.();
    }
    catch { }
    try {
        flyingBadgesXR?.stopOrSuspend?.();
    }
    catch { }
    try {
        if (flyingBadgesXR?.root)
            flyingBadgesXR.root.visible = false;
    }
    catch { }
    try {
        flyingBadges?.acceptOwnershipForBrowserXR?.();
    }
    catch { }
    try {
        flyingBadges?.setSuspended?.(false);
    }
    catch { }
    try {
        flyingBadges?.setRuntimeMode?.('dom');
    }
    catch { }
    try {
        if (rail?.object3d)
            rail.object3d.visible = true;
    }
    catch { }
    try {
        rail?.setRuntimeMode?.(mode);
    }
    catch { }
    try {
        document.body.dataset.jamosPass68EnvironmentRestore = source;
    }
    catch { }
}
/* #endregion */
/* #region Lights */
scene.add(new THREE.HemisphereLight(0xffffff, 0x1a2433, 0.85));
const sun = new THREE.DirectionalLight(0xffffff, 0.45);
sun.position.set(6, 8, -3);
environmentGroup.add(sun);
/* #endregion */
/* #region Visual Systems Containers */
let skillsBackdrop = null;
let sectionVisuals = null;
const xrSceneVisualsManager = new XRSceneVisualsManager({
    sectionVisuals: null,
    skillsBackdrop: null,
    resolveWorldPosition: (x, y, z, out) => transformXRFrontStageLocalToWorld(x, y, z, out),
    getStageQuaternion: () => {
        try {
            return ensureXRFrontStageRoot().quaternion;
        }
        catch {
            return null;
        }
    },
});
// â˜… PERF: reused scratch state for the per-XR-frame xrSceneVisualsManager.update().
// update() reads every field synchronously into locals and never retains the object
// (verified), so repopulating one shared object each frame is behaviour-identical and
// avoids allocating a 13-field literal on every non-home immersive frame.
const _xrSceneVisualsStateScratch = {
    dt: 0,
    mode: "vr",
    route: "home",
    layout: "rail",
    activeCardIndex: 0,
    activeCardLabel: null,
    activeCardId: null,
    contentDepth: 0,
    backdropDepth: 0,
    backdropY: 0,
    enabled: true,
};
// â˜… PERF: reused scratch for the per-immersive-frame runtime.setMediaState() literal.
// setMediaState copies fields via {...state} (and early-returns on an unchanged key),
// so it never retains the passed object â€” repopulating one shared object is identical.
const _xrMediaStateScratch = {
    title: "",
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    currentIndex: -1,
};
// PASS69.123 â€” bounded cadence remains only while a presenter explicitly owns
// real animation/progress work. Static presenter configuration is event-woken.
const PASS69_90_MEDIA_PLAYING_MS = 125;
try {
    window.__JAMOS_XR_PASS69_90_ZENITH_HOTPATH_REPORT__ = () => ({
        policy: 'PASS69.509 event-sourced presenter wake registry plus typed resource admission authority.',
        wakeRegistry: sharedXRPresenterWakeRegistry.getDiagnostics(),
        resourceAdmission: xrResourceAdmissionAuthority.getDiagnostics(),
    });
}
catch { }
// â˜… PERF: reused scratch for the XR flying-badge stage literal (only when badges visible).
// FlyingBadgeXRSystem.setXRStage copies the fields into this.stage synchronously and does
// not retain the object, so repopulating one shared object is behaviour-identical.
const _xrBadgeStageScratch = { depth: 0, height: 0, scale: 1.0 };
let videoModalSystem = null;
let reverseDockElevator = null;
let immersiveCardRailXR = null;
let spatialCardRailXR = null;
let pendingImmersiveRailSnapshot = null;
let immersiveRailHydratedSignature = '';
let immersiveRailPreparedSpatialHandoffSignature = '';
let spatialCardRailKeyboardXR = null;
let spatialCardRailVoiceInput = null;
const spatialCardRailSearchTransaction = new SpatialCardRailSearchTransaction();
let spatialCardRailVoiceAudioIsolationToken = null;
let spatialCardRailMiniSpotlight = null;
let spatialCardRailReturnBeacon = null;
const spatialCardRailReturnBeaconDockWorldPosition = new THREE.Vector3();
function shouldWakeSpatialAlternateRail(reason = 'unspecified') {
    void reason;
    // PASS69.432: construction follows the configured presenter choice, not the
    // effective Grid fallback. This breaks the capability bootstrap cycle: a
    // user may request Spatial while Grid is active, construct Spatial Grid, and
    // only then let the effective-owner router promote it above the preserved
    // ImmersiveCardRailXR fail-safe.
    return getConfiguredXRRailPresenterOwner() === 'spatial-alternate';
}
let immersiveHolographicSyntaxSpotlight = null;
let xrImmersiveRailPresenterOwner = 'immersive-default';
const modeLayoutControlsAnchor = new THREE.Group();
modeLayoutControlsAnchor.name = 'ModeLayoutControlsAnchor';
modeLayoutControlsAnchor.userData.jamosXRPlacementAuthority = 'center-rail-static-control-band';
try {
    xrFrontStageRoot.add(modeLayoutControlsAnchor);
}
catch { }
let spatialProjectVideoModalSystem = null;
let spatialProjectVideoTextures = new Map();
let spatialProjectVideoElements = new Map();
// PASS69.395 â€” the legacy standalone jamOSFolderSpatial/jamosDockSpatial globals
// were retired when Projects folder/dock ownership moved inside ImmersiveCardRailXR.
// Keep all cross-system lookups pointed at the live presenter-owned authored roots;
// never resurrect compatibility globals because undeclared optional-chaining still
// throws a ReferenceError before any guarded lifecycle code can run.
function getCurrentXRProjectFolderRoot() {
    return immersiveCardRailXR?.projectFolderPresenter?.folderRoot ?? null;
}
function getCurrentXRProjectDockRoot() {
    return immersiveCardRailXR?.projectDockPresenter?.dockRoot ?? null;
}
// Pass 69.38.41 â€” XR Projects video virtualization.
// Non-spotlit cards use static first-frame PNG posters.  Only the committed
// spotlit Projects card is allowed to own a live HTMLVideoElement/VideoTexture.
let xrProjectActiveVideoPoolKey = null;
let xrProjectActiveVideoIndex = null;
let xrProjectActiveVideoTexture = null;
let xrProjectVideoPoolLastReason = 'init';
let xrProjectVideoPoolActivationCount = 0;
let xrProjectActivePlaybackOwner = null;
let xrProjectPlaybackState = 'poster';
let xrProjectPlaybackLastReason = 'init';
let xrSpatialProjectVideoMusicSuspended = false;
let xrProjectVideoMusicHandoffState = 'idle';
function enterXRProjectVideoMusicHandoff(reason) {
    switch (xrProjectVideoMusicHandoffState) {
        case 'suspended-resume':
        case 'suspended-remain-paused':
            return;
        case 'idle': {
            const nextState = music.getIsPlaying()
                ? 'suspended-resume'
                : 'suspended-remain-paused';
            xrProjectVideoMusicHandoffState = nextState;
            try {
                music.pauseForOwner('immersive');
            }
            catch { }
            try {
                window.__JAMOS_XR_PROJECT_VIDEO_MUSIC_HANDOFF__ = { state: nextState, reason, at: performance.now() };
            }
            catch { }
            return;
        }
    }
}
function exitXRProjectVideoMusicHandoff(reason) {
    const previous = xrProjectVideoMusicHandoffState;
    xrProjectVideoMusicHandoffState = 'idle';
    switch (previous) {
        case 'suspended-resume':
            try {
                music.resumeForOwner('immersive');
            }
            catch { }
            break;
        case 'suspended-remain-paused':
        case 'idle':
            break;
    }
    try {
        window.__JAMOS_XR_PROJECT_VIDEO_MUSIC_HANDOFF__ = { state: 'idle', previous, reason, at: performance.now() };
    }
    catch { }
}
function acquireXRSpatialProjectVideoMusic(reason = 'spatial-project-video-playing') {
    if (xrSpatialProjectVideoMusicSuspended)
        return;
    xrSpatialProjectVideoMusicSuspended = true;
    try {
        music.pauseForOwner('immersive');
    }
    catch { }
    try {
        window.__JAMOS_XR_SPATIAL_VIDEO_AUDIO__ = { state: 'playing', reason, at: performance.now() };
    }
    catch { }
}
function releaseXRSpatialProjectVideoMusic(reason = 'spatial-project-video-stopped') {
    if (!xrSpatialProjectVideoMusicSuspended)
        return;
    xrSpatialProjectVideoMusicSuspended = false;
    try {
        music.resumeForOwner('immersive');
    }
    catch { }
    try {
        window.__JAMOS_XR_SPATIAL_VIDEO_AUDIO__ = { state: 'stopped', reason, at: performance.now() };
    }
    catch { }
}
let activeProjectsVideoSurfaceOwner = 'none';
let projectsVideoSurfaceOwnerLastReason = 'init';
function suspendWebProjectsVideoOwner(reason = 'suspend-web-projects-video-owner') {
    try {
        videoModalSystem?.releaseOwnershipForImmersive?.(reason);
    }
    catch { }
    try {
        if (videoModalSystem?.isOpen)
            videoModalSystem.forceCloseImmediate?.(`${reason}:dom-video-modal`);
    }
    catch { }
    try {
        document.body.classList.remove('modal-active');
    }
    catch { }
    try {
        window.__JAMOS_VIDEO_MODAL_OPEN__ = false;
    }
    catch { }
    try {
        const videos = Array.from(document.querySelectorAll('video'));
        for (const video of videos) {
            const semantic = String(video.dataset?.jamosSemanticMediaId ?? video.dataset?.jamosRealVideoSrc ?? video.currentSrc ?? video.src ?? '');
            if (!/projects?:|project|videos?\//i.test(semantic))
                continue;
            try {
                if (!video.paused)
                    video.pause();
            }
            catch { }
            try {
                video.dataset.jamosProjectsVideoPlaybackOwnerSuspended = reason;
            }
            catch { }
        }
    }
    catch { }
}
function suspendXRProjectsVideoOwner(reason = 'suspend-xr-projects-video-owner') {
    try {
        immersiveCardRailXR?.releaseProjectVideoPlayback?.(`${reason}:native-project-video-authority`);
    }
    catch { }
    try {
        stopXRProjectSpotlitVideoPlayback(`${reason}:spatial-alternate-video`);
    }
    catch { }
    try {
        releaseInactiveXRProjectVideoPool(null, `${reason}:release-inactive-xr-pool`);
    }
    catch { }
    try {
        spatialProjectVideoElements.forEach((video) => { try {
            if (!video.paused)
                video.pause();
        }
        catch { } ; try {
            video.dataset.jamosXRProjectsVideoOwnerSuspended = reason;
        }
        catch { } });
    }
    catch { }
    try {
        spatialProjectVideoModalSystem?.forceCloseImmediate?.(`${reason}:xr-video-modal`);
    }
    catch { }
}
function claimProjectsVideoSurfaceOwner(owner, reason = 'claim-projects-video-owner') {
    if (activeProjectsVideoSurfaceOwner === owner) {
        projectsVideoSurfaceOwnerLastReason = reason;
        return;
    }
    const previous = activeProjectsVideoSurfaceOwner;
    if (previous === 'web-projects-route')
        suspendWebProjectsVideoOwner(`${reason}:release-web-owner`);
    if (previous === 'xr-projects-section' || previous === 'xr-projects-subsection')
        suspendXRProjectsVideoOwner(`${reason}:release-xr-owner`);
    activeProjectsVideoSurfaceOwner = owner;
    projectsVideoSurfaceOwnerLastReason = reason;
    if (owner === 'web-projects-route')
        suspendXRProjectsVideoOwner(`${reason}:web-claim-suspends-xr`);
    if (owner === 'xr-projects-section' || owner === 'xr-projects-subsection')
        suspendWebProjectsVideoOwner(`${reason}:xr-claim-suspends-web`);
    try {
        window.__JAMOS_PROJECTS_VIDEO_SURFACE_OWNER__ = { owner, previous, reason, at: Date.now() };
        document.body.dataset.jamosProjectsVideoSurfaceOwner = owner;
        document.body.dataset.jamosProjectsVideoSurfaceOwnerReason = reason;
    }
    catch { }
}
function releaseProjectsVideoSurfaceOwner(owner, reason = 'release-projects-video-owner') {
    if (activeProjectsVideoSurfaceOwner !== owner)
        return;
    if (owner === 'web-projects-route')
        suspendWebProjectsVideoOwner(reason);
    if (owner === 'xr-projects-section' || owner === 'xr-projects-subsection')
        suspendXRProjectsVideoOwner(reason);
    activeProjectsVideoSurfaceOwner = 'none';
    projectsVideoSurfaceOwnerLastReason = reason;
    try {
        window.__JAMOS_PROJECTS_VIDEO_SURFACE_OWNER__ = { owner: 'none', previous: owner, reason, at: Date.now() };
        document.body.dataset.jamosProjectsVideoSurfaceOwner = 'none';
        document.body.dataset.jamosProjectsVideoSurfaceOwnerReason = reason;
    }
    catch { }
}
// PASS69.130: More-card subsection icons are owned exclusively by the
// immersive XR rail.  The former main.ts GLB loader, target group, and card
// attachment authority were removed so there is no parallel icon runtime.
const xrProjectPosterTextureLoader = new THREE.TextureLoader();
// Pass 46: card-local generated project poster textures keep every Projects card
// visibly complete even before the HTMLVideoElement has decoded a frame. The
// actual XR video modal still uses VideoTexture; these posters are for the
// ImmersiveCardRailXR card media surfaces.
let spatialProjectPosterTextures = new Map();
let spatialProjectSectionAttached = false;
function forceCloseVideoSurfacesImmediate(reason = 'pass69-force-close-video-surfaces') {
    try {
        videoModalSystem?.forceCloseImmediate?.(reason + ':dom-video-modal');
    }
    catch { }
    try {
        spatialProjectVideoModalSystem?.forceCloseImmediate?.(reason + ':spatial-video-modal');
    }
    catch { }
    try {
        document.body.classList.remove('modal-active');
    }
    catch { }
    try {
        window.__JAMOS_VIDEO_MODAL_OPEN__ = false;
    }
    catch { }
}
// -- GLOBAL DEBUG CONTROLLERS --
// These hold the references to the UI panels so we can toggle/move them
let skillsDebugCtrl = null;
let sectionVisualsDebugCtrl = null;
let timeline3D = null;
let arcSpine3D = null;

// PASS69.412 â€” one Arc lifecycle, two presentation modes. Advanced is the
// intended visual treatment; Basic is the known-good PASS69.410 fail-open state.
const PASS69412_ABOUT_ARC_PRESENTATION_MODE = Object.freeze({
    BASIC: 'basic',
    ADVANCED: 'advanced',
});
const PASS69412_ABOUT_ARC_DEFAULT_PRESENTATION_MODE = PASS69412_ABOUT_ARC_PRESENTATION_MODE.ADVANCED;
const PASS69412_ADVANCED_ENTRY_WATCHDOG_MS = 2450;
const PASS69412_ADVANCED_EXIT_WATCHDOG_MS = 1250;
let pass69412AdvancedEntryWatchdogToken = 0;
let pass69412AdvancedExitWatchdogToken = 0;

// PASS69.399/PASS69.412 â€” complete the historical Arc integration around the
// known-good PASS69.179/69.410 singleton lifecycle. About entry still commits
// directly with show(true) + update(1/60); PASS69.412 Advanced presentation may
// decorate that already-live Arc afterward but never sits between construction and visibility.
function constructArcSpineForXRAboutDirect(reason = 'fallback') {
    if (arcSpine3D)
        return arcSpine3D;
    try {
        // PASS69.401 â€” this fallback lives at module scope. `warmAboutEntryOnly`
        // is intentionally boot-scoped and cannot be referenced here. The known-good
        // PASS69.179 fallback used the module-level timeline-data transform directly.
        const t3dData = get3DTimelineData();
        const xrAboutTimelineConfig = syncXRAboutTimelineAnchorPose(getXRAboutTimelineConfig());
        arcSpine3D = new ArcSpineSpatial3D({
            scene: xrScene,
            data: t3dData,
            railPoseRef: railPose,
            anchorPoseRef: xrAboutTimelineAnchorPose,
            scale: xrAboutTimelineConfig.scale,
            worldOffset: xrAboutTimelineConfig.worldOffset,
            spacing: xrAboutTimelineConfig.spacing,
            yearGap: xrAboutTimelineConfig.yearGap,
            connectorHeight: xrAboutTimelineConfig.connectorHeight,
            arcRadius: xrAboutTimelineConfig.arcRadius,
            followRailYaw: true,
            anchorYawOffset: xrAboutTimelineConfig.anchorYawOffset,
            emitLegacyTimelineFakeHover: true,
            emitLegacyTimelineSelect: true,
        });
        try {
            arcSpine3D.group.userData.constructedBy = `PASS69.179-historical-direct:${reason}`;
            arcSpine3D.group.userData.jamosXRAboutArcSpineLifecycleAuthority = 'PASS69.179-direct-show-update';
        }
        catch { }
        applyXRAboutTimelinePlacement(arcSpine3D);
        arcSpine3D.hide(true);
    }
    catch (error) {
        try {
            reportXRDeveloperIncident({
                severity: 'error',
                category: 'graphics',
                message: 'Historical ArcSpine construction failed',
                error,
                phase: getXRSessionPhase(),
                raw: { pass: '69.399', source: '69.179', reason },
            });
        }
        catch { }
        return arcSpine3D;
    }
    return arcSpine3D;
}

function ensureArcSpineForXRAbout() {
    if (arcSpine3D)
        return arcSpine3D;
    return route === 'about'
        ? constructArcSpineForXRAboutDirect('about-direct-existence-guarantee')
        : arcSpine3D;
}

// PASS69.509 â€” ArcSpine hidden texture prewarm now uses the shared typed
// resource-admission authority. Arc lifecycle/visibility remains owned by the
// historical PASS69.179 singleton path; admission only meters GPU work.
let arcSpineGPUWarmupSpine = null;
let arcSpineGPUWarmupRevision = 0;
let arcSpineGPUWarmupBatchId = null;
function queueArcSpineGPUTextureWarmup(spine, reason) {
    if (!spine || arcSpineGPUWarmupSpine === spine)
        return;
    try {
        const textures = spine.collectGPUWarmupTextures?.() ?? [];
        if (!textures.length)
            return;
        arcSpineGPUWarmupSpine = spine;
        const batchId = `arcspine-gpu-warmup:${++arcSpineGPUWarmupRevision}`;
        arcSpineGPUWarmupBatchId = batchId;
        xrResourceAdmissionAuthority.submitGPUWarmup({
            batchId,
            lane: XR_RESOURCE_ADMISSION_LANE.DORMANT_PREWARM,
            textures,
            compileTargets: [],
            reason: `arcspine-hidden-texture-prewarm:${reason}`,
            metadata: { owner: 'ArcSpineSpatial3D', reason },
            onSettled: (status) => {
                try {
                    spine.group.userData.jamosXRPass69509ArcSpineResourceAdmission = {
                        batchId,
                        state: status?.state ?? 'settled',
                        textures: status?.stages?.['texture-upload']?.total ?? textures.length,
                        reason,
                    };
                }
                catch { }
            },
        });
        try {
            spine.group.userData.jamosXRPass69122ArcSpineGPUWarmup = {
                queued: textures.length,
                reason,
                batchId,
                lane: XR_RESOURCE_ADMISSION_LANE.DORMANT_PREWARM,
                policy: 'pass69.509-shared-resource-admission',
            };
        }
        catch { }
    }
    catch { }
}
function pumpXRResourceAdmissionAuthority() {
    return xrResourceAdmissionAuthority.pump({ renderer, camera: xrReferenceCamera, scene: xrScene });
}
function prewarmArcSpineForXRAboutFromHomeFocus(reason) {
    try {
        if (arcSpine3D) {
            queueArcSpineGPUTextureWarmup(arcSpine3D, reason);
            return;
        }
        const spine = constructArcSpineForXRAboutDirect(reason);
        if (spine) {
            spine.hide(true);
            try {
                spine.group.userData.jamosXRPass69122ArcSpinePrewarm = reason;
            }
            catch { }
            queueArcSpineGPUTextureWarmup(spine, reason);
        }
    }
    catch { }
}

let lastXRSessionVisibilityState = 'visible';

// PASS69.429 â€” front-stage continuity is a finite event-driven lifecycle authority.
// It owns only stage/Spatial stationary anchor repair. It does not own routing,
// card index, Arc Track motion, search, keyboard state, or Return Beacon behavior.
let xrFrontStageContinuityState = createXRFrontStageContinuityState();
let pass69429ActiveManagerSessionRevision = 0;
const pass69429FrontStageContinuityDiagnostics = {
    state: xrFrontStageContinuityState,
    lastOutcome: null,
    lastEffect: null,
    lastReferenceSpaceReset: null,
    activeManagerSessionRevision: 0,
};
function isCurrentXRManagerSessionDetail(detail) {
    const received = Number(detail?.sessionRevision ?? 0);
    return received <= 0 || received === pass69429ActiveManagerSessionRevision;
}
function getSpatialCardRailPoseStateForContinuity() {
    try {
        return spatialCardRailXR?.getPoseState?.() ?? 'stationary';
    }
    catch {
        return 'stationary';
    }
}
function snapshotXRReferenceSpaceResetForContinuity(event, referenceSpace, detail) {
    const transform = detail?.transform ?? event?.transform ?? null;
    const position = transform?.position;
    const orientation = transform?.orientation;
    const snapshot = Object.freeze({
        managerSessionRevision: Number(detail?.sessionRevision ?? 0),
        referenceSpaceRevision: Number(detail?.referenceSpaceRevision ?? 0),
        resetRevision: Number(detail?.resetRevision ?? 0),
        referenceSpaceType: String(detail?.referenceSpaceType ?? 'unknown'),
        hasTransform: !!transform,
        transformPosition: position ? Object.freeze({ x: Number(position.x ?? 0), y: Number(position.y ?? 0), z: Number(position.z ?? 0) }) : null,
        transformOrientation: orientation ? Object.freeze({ x: Number(orientation.x ?? 0), y: Number(orientation.y ?? 0), z: Number(orientation.z ?? 0), w: Number(orientation.w ?? 1) }) : null,
        event,
        referenceSpace,
        transform,
    });
    pass69429FrontStageContinuityDiagnostics.lastReferenceSpaceReset = snapshot;
    return snapshot;
}
function executeXRFrontStageContinuityEffect(effect) {
    pass69429FrontStageContinuityDiagnostics.lastEffect = effect;
    switch (effect?.kind) {
        case XR_FRONT_STAGE_CONTINUITY_EFFECT.VALIDATE_STATIONARY_SPATIAL_ANCHOR:
            return validateOrRestoreStationarySpatialCardRailAnchor(effect.reason);
        case XR_FRONT_STAGE_CONTINUITY_EFFECT.RESTORE_STATIONARY_SPATIAL_ANCHOR:
            return restoreStationarySpatialCardRailToFrontStageAnchor(effect.reason, true);
        case XR_FRONT_STAGE_CONTINUITY_EFFECT.PRESERVE_NONSTATIONARY_SPATIAL_POSE:
            return Object.freeze({ kind: 'preserved-nonstationary-spatial-pose', reason: effect.reason });
        default:
            return Object.freeze({ kind: 'no-continuity-effect', reason: String(effect?.reason ?? 'unknown') });
    }
}
function dispatchXRFrontStageContinuity(event) {
    const outcome = reduceXRFrontStageContinuity(xrFrontStageContinuityState, event);
    pass69429FrontStageContinuityDiagnostics.lastOutcome = outcome;
    if (!outcome.accepted)
        return outcome;
    xrFrontStageContinuityState = outcome.nextState;
    pass69429FrontStageContinuityDiagnostics.state = xrFrontStageContinuityState;
    for (const effect of outcome.effects)
        executeXRFrontStageContinuityEffect(effect);
    return outcome;
}

// PASS69.389 â€” XR session visibility is a fault-isolated lifecycle transaction.
// A transient failure in one visibility-resume participant must never abort the
// remaining presenter wake/reconciliation work or bubble back through
// JamOSXRAdapter. Diagnostics preserve the exact failing stage + Error stack.
let pass69389XRSessionVisibilityRevision = 0;
const pass69389PresenterReconcileDiagnostics = {
    revision: 0,
    lastSource: null,
    lastReason: null,
    lastFailure: null,
    recentFailures: [],
};
const pass69389XRSessionVisibilityDiagnostics = {
    revision: 0,
    previousState: 'visible',
    state: 'visible',
    hidden: false,
    startedAt: 0,
    completedAt: 0,
    status: 'idle',
    stages: [],
    failures: [],
};
function pass69389NowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function pass69389ErrorSnapshot(error) {
    if (error instanceof Error) {
        return {
            name: error.name || 'Error',
            message: error.message || 'Unknown error',
            stack: typeof error.stack === 'string' ? error.stack : null,
            cause: error.cause instanceof Error
                ? { name: error.cause.name || 'Error', message: error.cause.message || 'Unknown error', stack: typeof error.cause.stack === 'string' ? error.cause.stack : null }
                : (error.cause == null ? null : String(error.cause)),
        };
    }
    return { name: typeof error, message: String(error ?? 'unknown error'), stack: null, cause: null };
}
function pass69389RecordPresenterReconcileFailure(stage, error, source, reason) {
    const failure = {
        at: pass69389NowMs(),
        stage: String(stage || 'unknown-stage'),
        source: String(source || 'unknown-source'),
        reason: String(reason || 'unknown-reason'),
        error: pass69389ErrorSnapshot(error),
    };
    pass69389PresenterReconcileDiagnostics.revision += 1;
    pass69389PresenterReconcileDiagnostics.lastSource = failure.source;
    pass69389PresenterReconcileDiagnostics.lastReason = failure.reason;
    pass69389PresenterReconcileDiagnostics.lastFailure = failure;
    pass69389PresenterReconcileDiagnostics.recentFailures.push(failure);
    if (pass69389PresenterReconcileDiagnostics.recentFailures.length > 16)
        pass69389PresenterReconcileDiagnostics.recentFailures.splice(0, pass69389PresenterReconcileDiagnostics.recentFailures.length - 16);
    return failure;
}
function pass69389SafeBoolean(stage, resolver, fallback, source, reason) {
    try {
        return !!resolver();
    }
    catch (error) {
        pass69389RecordPresenterReconcileFailure(stage, error, source, reason);
        return !!fallback;
    }
}
function pass69389ApplyPresenterActivity(request, source, reason) {
    try {
        sharedXRPresenterWakeRegistry.setActivity(request);
        return true;
    }
    catch (error) {
        pass69389RecordPresenterReconcileFailure(`set-activity:${request?.presenter ?? 'unknown'}`, error, source, reason);
        return false;
    }
}
function pass69389BeginXRSessionVisibilityTransaction(previousState, state, hidden) {
    const tx = {
        revision: ++pass69389XRSessionVisibilityRevision,
        previousState: String(previousState ?? 'visible'),
        state: String(state ?? 'visible'),
        hidden: !!hidden,
        startedAt: pass69389NowMs(),
        completedAt: 0,
        status: 'running',
        stages: [],
        failures: [],
    };
    Object.assign(pass69389XRSessionVisibilityDiagnostics, tx);
    return tx;
}
function pass69389RunXRSessionVisibilityStage(tx, stage, operation, fallbackValue = undefined) {
    const stageName = String(stage || 'unknown-stage');
    const startedAt = pass69389NowMs();
    try {
        const value = operation();
        tx.stages.push({ stage: stageName, ok: true, startedAt, completedAt: pass69389NowMs() });
        return value;
    }
    catch (error) {
        const failure = { stage: stageName, at: pass69389NowMs(), error: pass69389ErrorSnapshot(error) };
        tx.failures.push(failure);
        tx.stages.push({ stage: stageName, ok: false, startedAt, completedAt: failure.at, error: failure.error });
        return fallbackValue;
    }
}
function pass69389FinalizeXRSessionVisibilityTransaction(tx) {
    tx.completedAt = pass69389NowMs();
    tx.status = tx.failures.length ? 'completed-with-isolated-failures' : 'completed';
    Object.assign(pass69389XRSessionVisibilityDiagnostics, {
        revision: tx.revision,
        previousState: tx.previousState,
        state: tx.state,
        hidden: tx.hidden,
        startedAt: tx.startedAt,
        completedAt: tx.completedAt,
        status: tx.status,
        stages: tx.stages.slice(),
        failures: tx.failures.slice(),
    });
    try {
        document.body.dataset.jamosXRSessionVisibilityState = tx.state;
        document.body.dataset.jamosXRSessionVisibilityTransaction = tx.status;
        document.body.dataset.jamosXRSessionVisibilityFailureCount = String(tx.failures.length);
    }
    catch { }
    if (tx.failures.length) {
        try {
            reportXRDeveloperIncident({
                severity: 'warning',
                category: 'xr-session',
                message: `XR session visibility recovered from ${tx.failures.length} isolated stage failure${tx.failures.length === 1 ? '' : 's'}`,
                phase: getXRSessionPhase(),
                raw: {
                    revision: tx.revision,
                    previousState: tx.previousState,
                    state: tx.state,
                    failures: tx.failures,
                },
            });
        }
        catch { }
    }
}
function getPass69389XRSessionVisibilityReport() {
    return {
        pass: '69.389',
        visibility: {
            ...pass69389XRSessionVisibilityDiagnostics,
            stages: pass69389XRSessionVisibilityDiagnostics.stages.slice(),
            failures: pass69389XRSessionVisibilityDiagnostics.failures.slice(),
        },
        presenterReconciliation: {
            ...pass69389PresenterReconcileDiagnostics,
            recentFailures: pass69389PresenterReconcileDiagnostics.recentFailures.slice(),
        },
    };
}
try {
    window.__JAMOS_XR_SESSION_VISIBILITY_REPORT__ = getPass69389XRSessionVisibilityReport;
}
catch { }

let lastArcSpineXRDiagnosticsLogAt = 0;
let lastArcSpineXRDiagnosticsKey = '';
function isXRSessionInterruptedVisibilityState(state) {
    return state === 'hidden' || state === 'hidden-blurred';
}
function isXRSessionFocusBlurredVisibilityState(state) {
    return state === 'visible-blurred';
}
function isXRSessionFullyVisibleState(state) {
    return String(state ?? 'visible') === 'visible';
}
function getArcSpineXRRenderProfileMode() {
    const mode = (() => {
        try {
            return String(xrModeGate.getMode());
        }
        catch {
            return 'immersive';
        }
    })();
    if (mode === 'xr-ar')
        return 'ar';
    if (mode === 'xr-vr')
        return 'vr';
    return 'immersive';
}
function isHistoricalArcAboutXRActive() {
    if (route !== 'about')
        return false;
    // PASS69.399 compatibility seam: the historical PASS69.179 Arc is still
    // activated by the About route itself, but current Jam OS has more than one
    // immersive lifecycle signal. A live WebXR session is authoritative even if
    // ModeGate is between lifecycle commits for this frame.
    try {
        if (renderer.xr.isPresenting || renderer.xr.getSession())
            return true;
    }
    catch { }
    try {
        if (xrModeGate.isXR())
            return true;
    }
    catch { }
    return xrSessionPhase === 'entry' || xrSessionPhase === 'immersed';
}
function shouldRefreshXRAboutArcSpine() {
    return isHistoricalArcAboutXRActive();
}
function logArcSpineXRRenderHealth(reason, spine) {
    if (!spine)
        return;
    try {
        const now = performance.now();
        const diagnostics = spine.collectXRRenderDiagnostics?.();
        const mode = (() => {
            try {
                return String(xrModeGate.getMode());
            }
            catch {
                return 'unknown';
            }
        })();
        const key = `${reason}:${mode}:${lastXRSessionVisibilityState}:${diagnostics?.texturesRefreshed ?? -1}:${diagnostics?.renderableMeshes ?? -1}`;
        if (key !== lastArcSpineXRDiagnosticsKey || now - lastArcSpineXRDiagnosticsLogAt > 1000) {
            lastArcSpineXRDiagnosticsKey = key;
            lastArcSpineXRDiagnosticsLogAt = now;
        }
    }
    catch { }
}

let pass49ArcSpineFadeOutToken = 0;
let pass49ArcSpineFadeOutActive = false;
let pass68LastArcSpineForceHiddenAt = 0;
function isXRAboutArcExitActive() {
    return pass49ArcSpineFadeOutActive;
}
function pass68ForceFinalizeArcSpineHidden(reason, token) {
    if (!arcSpine3D)
        return;
    if (pass49IsImmersiveRuntimeMode() && String(route || '') === 'about')
        return;
    if (typeof token === 'number' && token !== pass49ArcSpineFadeOutToken)
        return;
    try {
        arcSpine3D.enabled = false;
        arcSpine3D.hide(true);
        arcSpine3D.group.visible = false;
    }
    catch { }
    pass49ArcSpineFadeOutActive = false;
    pass68LastArcSpineForceHiddenAt = performance.now();
    try {
        pass49ClearRouteExclusiveInputTargets('arc-spine-force-finalize:' + reason);
    }
    catch { }
}
function pass49AnimateArcSpineBasicCollapseAndHide(reason) {
    if (!arcSpine3D)
        return;
    const group = arcSpine3D.group;
    if (!group?.visible) {
        pass68ForceFinalizeArcSpineHidden(reason + ':already-hidden');
        return;
    }
    const token = ++pass49ArcSpineFadeOutToken;
    pass49ArcSpineFadeOutActive = true;
    const dur = 520;
    const t0 = performance.now();
    arcSpine3D.enabled = false;
    try {
        pass49ClearRouteExclusiveInputTargets('arc-spine-exit:' + reason);
    }
    catch { }
    const startScale = group.scale.x || 1;
    const baseOpacity = 1;
    setXRBakedUIRootOpacity(group, baseOpacity);
    const tick = () => {
        if (token !== pass49ArcSpineFadeOutToken) {
            setXRBakedUIRootOpacity(group, baseOpacity);
            group.scale.setScalar(startScale);
            pass49ArcSpineFadeOutActive = false;
            return;
        }
        const t = Math.min(1, (performance.now() - t0) / dur);
        const scanlinePulse = 0.92 + 0.08 * Math.sin(t * Math.PI * 12);
        const e = 1 - Math.pow(1 - t, 3);
        group.scale.setScalar(startScale * (1 + 0.075 * e));
        setXRBakedUIRootOpacity(group, baseOpacity * Math.max(0, (1 - e) * scanlinePulse));
        if (t < 1) {
            requestAnimationFrame(tick);
            return;
        }
        setXRBakedUIRootOpacity(group, baseOpacity);
        group.scale.setScalar(startScale);
        arcSpine3D?.hide(true);
        pass49ArcSpineFadeOutActive = false;
        pass68ForceFinalizeArcSpineHidden(reason + ':complete', token);
    };
    requestAnimationFrame(tick);
    window.setTimeout(() => pass68ForceFinalizeArcSpineHidden(reason + ':safety-timeout', token), dur + 220);
}
function pass69412ApplyArcBasicFallback(spine, reason) {
    try {
        spine?.applyBasicVisibleState?.(`PASS69.412:${reason}`);
        if (spine?.group?.userData) {
            spine.group.userData.jamosXRAboutArcPresentationFallback = {
                reason,
                at: performance.now(),
            };
        }
        return true;
    }
    catch {
        // The 69.410 lifecycle is still the outer authority. If even the optional
        // presentation helper fails, do not hide/reconstruct the Arc here.
        return false;
    }
}
function pass69412BeginAdvancedArcEntry(spine, reason) {
    if (PASS69412_ABOUT_ARC_DEFAULT_PRESENTATION_MODE !== PASS69412_ABOUT_ARC_PRESENTATION_MODE.ADVANCED) {
        pass69412ApplyArcBasicFallback(spine, `${reason}:basic-mode-selected`);
        return false;
    }
    let started = false;
    try {
        started = spine?.beginAdvancedEntry?.(reason) === true;
    }
    catch {
        started = false;
    }
    if (!started) {
        pass69412ApplyArcBasicFallback(spine, `${reason}:advanced-entry-start-failed`);
        return false;
    }
    sharedXRPresenterWakeRegistry.wakeFrameWork(
        'about-arc-presenter',
        'arcspine-finite-transition',
        'presenter-state',
        `PASS69.412:${reason}:advanced-entry`,
    );
    const watchdogToken = ++pass69412AdvancedEntryWatchdogToken;
    window.setTimeout(() => {
        if (watchdogToken !== pass69412AdvancedEntryWatchdogToken)
            return;
        if (String(route || '') !== 'about' || !pass49IsImmersiveRuntimeMode())
            return;
        const needsFallback = (() => {
            try { return spine?.needsBasicEntryFallback?.() === true; }
            catch { return true; }
        })();
        if (!needsFallback)
            return;
        pass69412ApplyArcBasicFallback(spine, `${reason}:advanced-entry-watchdog`);
        sharedXRPresenterWakeRegistry.wakeOnce(
            'about-arc-presenter',
            'presenter-state',
            `PASS69.412:${reason}:basic-fallback-visible`,
        );
    }, PASS69412_ADVANCED_ENTRY_WATCHDOG_MS);
    return true;
}
function pass69412FinalizeAdvancedArcExit(reason, token) {
    if (!arcSpine3D)
        return;
    if (token !== pass49ArcSpineFadeOutToken)
        return;
    // The established 69.410 hidden-state finalizer calls hide(true). PASS69.412
    // makes hide(true) canonicalize full-line/Basic state only after input is disabled,
    // so no transient fallback state can become interactive during route exit.
    pass68ForceFinalizeArcSpineHidden(`${reason}:advanced-exit-complete`, token);
}
function pass69412BeginAdvancedArcExit(reason) {
    if (!arcSpine3D?.group?.visible)
        return false;
    if (PASS69412_ABOUT_ARC_DEFAULT_PRESENTATION_MODE !== PASS69412_ABOUT_ARC_PRESENTATION_MODE.ADVANCED)
        return false;
    if (arcSpine3D.isAdvancedExitActive?.() || arcSpine3D.isAdvancedExitReadyToHide?.())
        return true;
    const token = ++pass49ArcSpineFadeOutToken;
    pass49ArcSpineFadeOutActive = true;
    try {
        pass49ClearRouteExclusiveInputTargets('arc-spine-advanced-exit:' + reason);
    }
    catch { }
    let started = false;
    try {
        started = arcSpine3D.beginAdvancedExit?.(reason) === true;
    }
    catch {
        started = false;
    }
    if (!started) {
        pass49ArcSpineFadeOutActive = false;
        pass69412ApplyArcBasicFallback(arcSpine3D, `${reason}:advanced-exit-start-failed`);
        return false;
    }
    sharedXRPresenterWakeRegistry.wakeFrameWork(
        'about-arc-presenter',
        'arcspine-finite-transition',
        'presenter-state',
        `PASS69.412:${reason}:advanced-exit`,
    );
    const watchdogToken = ++pass69412AdvancedExitWatchdogToken;
    window.setTimeout(() => {
        if (watchdogToken !== pass69412AdvancedExitWatchdogToken)
            return;
        if (token !== pass49ArcSpineFadeOutToken || !pass49ArcSpineFadeOutActive)
            return;
        if (String(route || '') === 'about')
            return;
        try {
            if (arcSpine3D?.isAdvancedExitReadyToHide?.()) {
                arcSpine3D.consumeAdvancedExitReadyToHide?.();
                pass69412FinalizeAdvancedArcExit(`${reason}:watchdog-ready`, token);
                return;
            }
        }
        catch { }
        // Advanced visual work stalled: restore canonical full Arc first, then use
        // the untouched PASS69.410 Basic exit rather than leaving a partial line.
        try { arcSpine3D?.cancelAdvancedExit?.(`${reason}:watchdog-stall`); } catch { }
        pass49ArcSpineFadeOutActive = false;
        pass49AnimateArcSpineBasicCollapseAndHide(`${reason}:advanced-exit-watchdog-fallback`);
    }, PASS69412_ADVANCED_EXIT_WATCHDOG_MS);
    return true;
}
function pass49AnimateArcSpineCollapseAndHide(reason) {
    // Route cleanup can report the same leave more than once. Never stack Basic
    // and Advanced exits on the singleton; the first active exit owns completion.
    if (pass49ArcSpineFadeOutActive)
        return;
    if (pass69412BeginAdvancedArcExit(reason))
        return;
    pass49AnimateArcSpineBasicCollapseAndHide(reason);
}
function pass49CancelArcSpineFadeOut() {
    pass49ArcSpineFadeOutToken++;
    pass49ArcSpineFadeOutActive = false;
    pass69412AdvancedExitWatchdogToken++;
    try { arcSpine3D?.cancelAdvancedExit?.('route-reentry-cancel'); } catch { }
}

function refreshXRAboutArcSpine(reason) {
    if (!shouldRefreshXRAboutArcSpine())
        return arcSpine3D;
    try {
        pass49CancelArcSpineFadeOut();
        const spine = ensureArcSpineForXRAbout();
        if (!spine)
            return null;
        try {
            if (spine.group && spine.group.parent !== xrScene)
                xrScene.add(spine.group);
        }
        catch { }
        try {
            spine.group.userData.jamosXRAboutArcSpineLifecycleAuthority = 'PASS69.179-about-route-only-transactional-refresh';
        }
        catch { }
        applyXRAboutTimelinePlacement(spine);
        try {
            if (timeline3D)
                timeline3D.group.visible = false;
        }
        catch { }
        try {
            timelineUI?.setVisible?.(false);
        }
        catch { }
        try {
            accessibilityManager?.setDomPresenterSuppressed?.(true);
        }
        catch { }
        spine.setLayoutMode?.(layout === 'grid' ? 'line' : 'arc');
        spine.applyXRRenderProfile?.(getArcSpineXRRenderProfileMode());
        spine.forceXRTextureRefresh?.(reason);
        queueArcSpineGPUTextureWarmup(spine, `${reason}:about-activation-warmup`);
        // PASS69.179 contract: route re-entry clears any stale route-cleanup
        // interaction-disable markers before the same singleton is shown again.
        try {
            spine.group.traverse((obj) => {
                try { delete obj.userData.xrRaycastDisabled; } catch { }
                try { delete obj.userData.jamosInputDisabled; } catch { }
            });
        }
        catch { }
        // PASS69.448 â€” prepare the existing cards for the effective rail presenter
        // before the singleton is revealed. Hidden/prewarmed Arc instances change
        // side immediately, so entering About never spawns a wrong-side frame.
        try {
            spine.setCardSidePresentationMode?.(
                resolveXRAboutArcCardSidePresentationMode(),
                { animate: false, reason: `PASS69.448:${reason}:about-entry` },
            );
        }
        catch { }
        // PASS69.410 lifecycle authority stays first and unconditional. The Arc is
        // committed as a complete, working singleton BEFORE Advanced presentation
        // is even attempted. Advanced may fail only into Basic, never into invisible.
        spine.show(true);
        spine.update(1 / 60);
        pass69412BeginAdvancedArcEntry(spine, reason);
        sharedXRPresenterWakeRegistry.wakeOnce('about-arc-presenter', 'presenter-state', `PASS69.179:${reason}:shown`);
        logArcSpineXRRenderHealth(reason, spine);
        try {
            jamOSPresenterOwnership.updatePresenter('xr-arc-spine', {
                visible: true,
                inputActive: true,
                transitionState: 'active',
            }, reason);
            jamOSPresenterOwnership.updatePresenter('dom-timeline-overlay', { visible: false, inputActive: false }, `${reason}:immersive`);
        }
        catch { }
        return spine;
    }
    catch (error) {
        try {
            reportXRDeveloperIncident({
                severity: 'error',
                category: 'graphics',
                message: 'Historical ArcSpine direct About activation failed',
                error,
                phase: getXRSessionPhase(),
                raw: { pass: '69.399', source: '69.179', reason },
            });
        }
        catch { }
        return arcSpine3D;
    }
}
function suspendXRAboutArcSpineForSessionEnd(reason = 'xr-session-end') {
    const spine = arcSpine3D;
    if (!spine)
        return;
    try {
        spine.hide(true);
    }
    catch { }
    try {
        sharedXRPresenterWakeRegistry.sleep('about-arc-presenter', 'presenter-state', `PASS69.179:${reason}`);
    }
    catch { }
}
let xrAboutLayoutMode = "arc";
let xrMediaTransportSnapshot = null;
let xrMediaTransportSnapshotVersion = 0;
let xrMediaTransportSnapshotCapturedFrom = null;
let xrMediaTransportSnapshotAppliedVersion = -1;
let xrMediaTransportSnapshotAppliedTo = null;
let timelineDebug = null;
let debugDockController = null;
let ensureAllDebugPanelsForDock = null;
let debugDockEnsureNesting = 0;
let cursorSystem = null;
let magnifyingGlassCursor = null;
let magnifierModulePromise = null;
let magnifierGeneration = 0;
let magnifierCreationInFlight = false;
let mouseWaterRippleEffect = null;
let magnifierServiceWorkerRegistered = false;
let __pendingMagnifierHoverX = Number.NaN;
let __pendingMagnifierHoverY = Number.NaN;
let magnifierHoverInspectRaf = 0;
let __lastMagnifierInspectX = Number.NaN;
let __lastMagnifierInspectY = Number.NaN;
let __lastMagnifierInspectAt = -Infinity;
const MAGNIFIER_INSPECT_MIN_MS = 50;
const MAGNIFIER_INSPECT_MOVE_PX = 8;
let flyingBadges = null; // web/browser-shell badges
let flyingBadgesXR = null; // legacy immersive XR atlas badges â€” disabled by Pass 69.19
let xrJamosBadgePresenter = null;
let xrBadgeScaleAnimationController = null;
let welcomeCursorBootHoldActive = false;
let welcomeCursorRevealRequested = false;
let magnifyingGlassPostBootReady = false;
const MAGNIFIER_WINDOW_SELECTOR = [
    '.settings-overlay',
    '.settings-panel',
    '.settings-body',
    '#help-overlay',
    '#playlist-root',
    '#player-root',
    '#system-overview-modal-root',
    '#system-overview-screen',
    '#system-overview-backdrop',
    '[role="dialog"]',
    '.modal',
    '.overlay',
    '.panel'
].join(',');
const MAGNIFIER_TEXT_SELECTOR = [
    '.setting-row',
    '.setting-label',
    '.setting-desc',
    '.settings-close-btn',
    '.settings-header h2',
    '.settings-body button',
    '#help-overlay button',
    '#help-overlay h1',
    '#help-overlay h2',
    '#help-overlay h3',
    '#help-overlay p',
    '#playlist-root button',
    '#player-root button',
    '#playlist-root .pl-row',
    '#player-root .player-btn',
    '.hud button',
    'button[aria-label*="Accessibility"]',
    'button[aria-label*="Instructions"]',
    'button[aria-label*="Operations"]',
    '#system-overview-screen .so-title',
    '#system-overview-screen .so-close',
    '#system-overview-screen .so-pane-label',
    '#system-overview-screen .so-perf-title'
].join(',');
let magnifierDomAnnotateRaf = 0;
let magnifierDomAnnotationObserverInstalled = false;
let magnifierDomAnnotationObserver = null;
const syncMagnifierDomAnnotations = (root = document) => {
    const queryAll = (selector) => {
        try {
            return Array.from(root.querySelectorAll(selector));
        }
        catch {
            return [];
        }
    };
    for (const el of queryAll(MAGNIFIER_WINDOW_SELECTOR)) {
        if (!el.dataset.magWindow)
            el.dataset.magWindow = 'true';
    }
    for (const el of queryAll(MAGNIFIER_TEXT_SELECTOR)) {
        if (!el.dataset.magExclude && !el.dataset.magText)
            el.dataset.magText = 'true';
    }
};
const scheduleMagnifierDomAnnotations = () => {
    if (!shouldAllowMagnifierRuntime())
        return;
    if (!magnifyingGlassCursor && !cursorParams.magnifierEnabled && !cursorParams.magnifierReadingModeEnabled)
        return;
    if (magnifierDomAnnotateRaf)
        return;
    magnifierDomAnnotateRaf = requestAnimationFrame(() => {
        magnifierDomAnnotateRaf = 0;
        if (!shouldAllowMagnifierRuntime())
            return;
        syncMagnifierDomAnnotations();
    });
};
const teardownMagnifierDomAnnotationObserver = () => {
    magnifierDomAnnotationObserverInstalled = false;
    try {
        magnifierDomAnnotationObserver?.disconnect();
    }
    catch { }
    magnifierDomAnnotationObserver = null;
    if (magnifierDomAnnotateRaf) {
        cancelAnimationFrame(magnifierDomAnnotateRaf);
        magnifierDomAnnotateRaf = 0;
    }
};
const ensureMagnifierDomAnnotationObserver = () => {
    if (!shouldAllowMagnifierRuntime())
        return;
    if (magnifierDomAnnotationObserverInstalled)
        return;
    magnifierDomAnnotationObserverInstalled = true;
    try {
        magnifierDomAnnotationObserver = new MutationObserver(() => scheduleMagnifierDomAnnotations());
        magnifierDomAnnotationObserver.observe(document.documentElement, { childList: true, subtree: true });
    }
    catch {
        magnifierDomAnnotationObserverInstalled = false;
        magnifierDomAnnotationObserver = null;
    }
    scheduleMagnifierDomAnnotations();
};
let mainLoopStarted = false;
let sectionTutorials = null;
let tutorialTtsTransportUnregister = null;
let tutorialRuntimeExplicitlySelected = false;
let tutorialInputTakeoverActive = false;
let tutorialRuntimeBootPromise = null;
let operatingInstructionsController = null;
const xrModeGate = new ModeGate();
const xrCore = new JamOSCore();
const xrSystemGates = new XRSystemGateRegistry();
let xrWebAdapter = null;
let xrAdapter = null;
let xrLayoutRuntime = null;
let xrDeveloperPanelRuntime = null;
let xrRuntimeEnvironmentInfo = null;
let xrSessionPhase = 'unknown';
let xrIncidentCaptureInstalled = false;
const JAMOS_INPUT_OWNER_TIMELINE = [];
function recordJamOSInputOwnerTimeline(reason) {
    try {
        const entry = {
            at: (() => { try {
                return performance.now();
            }
            catch {
                return Date.now();
            } })(),
            reason,
            mode: (() => { try {
                return String(xrModeGate.getMode());
            }
            catch {
                return 'unknown';
            } })(),
            route: String(route ?? 'unknown'),
            tutorialExplicitlySelected: !!tutorialRuntimeExplicitlySelected,
            tutorialInputTakeoverActive: !!tutorialInputTakeoverActive,
            tutorialRuntimeExists: !!sectionTutorials,
            tutorialRunning: (() => { try {
                return !!sectionTutorials?.isRunning?.();
            }
            catch {
                return false;
            } })(),
            autonomousActive: (() => { try {
                return isAutonomousAgentRuntimeActiveForInput();
            }
            catch {
                return false;
            } })(),
            environmentalPromptVisible: (() => { try {
                return isXRBrowserWebExperiencePromptVisible();
            }
            catch {
                return false;
            } })(),
            xrBrowserModalActive: (() => { try {
                return !!xrBrowserWebModalRuntime.active;
            }
            catch {
                return false;
            } })(),
            systemOverviewDomExists: !!document.getElementById('system-overview-screen'),
            systemOverviewDomVisible: (() => {
                try {
                    const el = document.getElementById('system-overview-screen');
                    if (!el)
                        return false;
                    const cs = getComputedStyle(el);
                    return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity || '1') > 0.01;
                }
                catch {
                    return false;
                }
            })(),
            railInputLocked: (() => { try {
                return !!rail?.isInputLocked?.();
            }
            catch {
                return false;
            } })(),
            railXRInputLocked: (() => { try {
                return !!rail?.xrInputLocked;
            }
            catch {
                return false;
            } })(),
            htmlClasses: (() => { try {
                return String(document.documentElement.className || '');
            }
            catch {
                return '';
            } })(),
            bodyClasses: (() => { try {
                return String(document.body.className || '');
            }
            catch {
                return '';
            } })(),
        };
        JAMOS_INPUT_OWNER_TIMELINE.push(entry);
        if (JAMOS_INPUT_OWNER_TIMELINE.length > 200) {
            JAMOS_INPUT_OWNER_TIMELINE.splice(0, JAMOS_INPUT_OWNER_TIMELINE.length - 200);
        }
    }
    catch { }
}
try {
    window.__JAMOS_INPUT_OWNER_TIMELINE__ = JAMOS_INPUT_OWNER_TIMELINE;
    window.__JAMOS_RECORD_INPUT_OWNER_TIMELINE__ = recordJamOSInputOwnerTimeline;
    window.__JAMOS_REPORT_INPUT_OWNERSHIP__ = () => ({
        latest: JAMOS_INPUT_OWNER_TIMELINE[JAMOS_INPUT_OWNER_TIMELINE.length - 1] ?? null,
        timeline: JAMOS_INPUT_OWNER_TIMELINE.slice(-80),
    });
}
catch { }
let xrImmersiveRestoreMode = 'web';
let xrImmersiveOverlayKind = 'none';
let xrAudiblePanelKind = null;
function emitXRCommittedSoundReaction(type, source, transactionId = '') {
    publishJamOSXRSemanticSoundEvent(type, source, transactionId);
}
function commitXRAudiblePanelOpened(kind, reason) {
    if (xrAudiblePanelKind === kind)
        return;
    if (xrAudiblePanelKind) {
        emitXRCommittedSoundReaction('panel-closed-committed', `${xrAudiblePanelKind}:${reason}:replaced`, `xr-panel-close:${xrAudiblePanelKind}:${reason}`);
    }
    xrAudiblePanelKind = kind;
    emitXRCommittedSoundReaction('panel-opened-committed', `${kind}:${reason}`, `xr-panel-open:${kind}:${reason}`);
}
function commitXRAudiblePanelClosed(kind, reason) {
    if (xrAudiblePanelKind !== kind)
        return;
    xrAudiblePanelKind = null;
    emitXRCommittedSoundReaction('panel-closed-committed', `${kind}:${reason}`, `xr-panel-close:${kind}:${reason}`);
}
const xrSectionBoundaryRuntime = {
    activeKey: 'home',
    previousKey: null,
    revision: 0,
    lastReason: 'boot',
    overlayOwner: 'none',
};
function normalizeXRSectionBoundaryKey(value) {
    const key = String(value ?? 'home').trim().toLowerCase().replace(/^#?\/?/, '').replace(/\\/g, '/');
    if (!key || key === 'root' || key === 'main')
        return 'home';
    if (key.startsWith('projects/'))
        return `projects-subsection-${key.split('/')[1] || 'unknown'}`;
    if (key === 'system' || key === 'system-overview' || key === 'accessibility' || key === 'xr-settings')
        return 'settings';
    return key;
}
function isXRAuthoredOverlayVisualOwnerKind(kind) {
    const key = String(kind ?? 'none');
    return key === 'os-settings' || key === 'accessibility-settings' || key === 'system-overview' || key === 'contact-web-snapshot';
}
function getXRActiveSectionBoundaryKey() { return xrSectionBoundaryRuntime.activeKey || 'home'; }
function setXRActiveSectionResourceBoundary(nextRaw, reason = 'section-boundary') {
    const next = normalizeXRSectionBoundaryKey(nextRaw);
    if (xrSectionBoundaryRuntime.activeKey === next && !String(reason).includes('force'))
        return;
    const prev = xrSectionBoundaryRuntime.activeKey;
    xrSectionBoundaryRuntime.previousKey = prev;
    xrSectionBoundaryRuntime.activeKey = next;
    xrSectionBoundaryRuntime.revision++;
    xrSectionBoundaryRuntime.lastReason = reason;
    try {
        document.body.dataset.jamosXRActiveSectionBoundary = next;
        document.body.dataset.jamosXRSectionBoundaryRevision = String(xrSectionBoundaryRuntime.revision);
    }
    catch { }
    if (next === 'settings') {
        try {
            syncXRSecretDeveloperAccessSettingsSectionScope(`${reason}:section-boundary-enter`);
        }
        catch { }
    }
    try {
        immersiveCardRailXR?.setInteractionSuspended?.('inactive-section-boundary', false, reason + ':active-boundary');
    }
    catch { }
    if (prev && prev !== next) {
        // PASS69.285: section transitions are a hard lifetime boundary for spotlight
        // chrome and scale state.  Clear the settled publication immediately so a
        // previous section's index cannot fall back onto a Home/project-preview card,
        // detach the control from its previous card, and begin the next section at
        // the authored default scale.  The new section republishes only after its own
        // spotlight has settled.
        try {
            sharedXRSectionSpotlightStateAuthority.clear(`${reason}:section-boundary-clear:${prev}->${next}`);
        }
        catch { }
        try {
            xrAuthoredWindowControlPresenter?.setVisible(false, `${reason}:section-boundary-hide`);
        }
        catch { }
        try {
            xrAuthoredWindowControlPresenter?.clearAuthoredAnchor(`${reason}:section-boundary-detach`);
        }
        catch { }
        try {
            immersiveCardRailXR?.setSpotlightScaleMode?.('default', `${reason}:section-boundary-default:${prev}->${next}`);
        }
        catch { }
        if (prev === 'settings') {
            xrSystemOverviewRequestGeneration += 1;
            xrSettingsAccessibilityRequestGeneration += 1;
            try {
                xrSystemOverviewPresenter?.invalidateForSectionChange?.(xrSectionBoundaryRuntime.revision);
            }
            catch { }
            try {
                xrSettingsAccessibilityPresenter?.invalidateForSectionChange?.(xrSectionBoundaryRuntime.revision);
            }
            catch { }
            if (xrImmersiveOverlayKind === 'system-overview' || xrImmersiveOverlayKind === 'os-settings' || xrImmersiveOverlayKind === 'accessibility-settings') {
                xrImmersiveOverlayKind = 'none';
                xrSectionBoundaryRuntime.overlayOwner = 'none';
                try {
                    document.body.dataset.jamosXRFrontStageOverlayKind = 'none';
                }
                catch { }
                try {
                    syncXROverlayModalInteractionState(reason + ':settings-section-overlay-close');
                }
                catch { }
            }
        }
        if (prev === 'contact') {
            xrContactLinkHintHoverSignature = '';
            try {
                xrContactLinkHintPresenter?.hideImmediate?.(`${reason}:contact-section-boundary-exit`);
            }
            catch { }
            try {
                xrExternalHandoffController?.cancel?.(`${reason}:contact-section-boundary-exit`);
            }
            catch { }
            if (xrImmersiveOverlayKind === 'contact-web-snapshot') {
                try {
                    resetXRImmersiveOverlayState(`${reason}:contact-section-boundary-exit`);
                }
                catch { }
            }
        }
        if (prev === 'home') {
            try {
                immersiveCardRailXR?.resetHomeProjectsPreview?.(reason + ':home-boundary-suspend');
            }
            catch { }
        }
        if (prev === 'projects' || prev.startsWith('projects-subsection')) {
            try {
                syncXRProjectMoreCardSubsectionIcons(reason + ':suspend-projects-boundary');
            }
            catch { }
            try {
                stopXRProjectSpotlitVideoPlayback(reason + ':suspend-projects-boundary');
            }
            catch { }
            try {
                releaseInactiveXRProjectVideoPool(null, reason + ':suspend-projects-boundary');
            }
            catch { }
        }
    }
}
function getXRSectionBoundaryReport(reason = 'manual') {
    return { ...xrSectionBoundaryRuntime, reason, route, overlayKind: String(xrImmersiveOverlayKind), immersive: (() => { try {
            return isImmersiveXRMode();
        }
        catch {
            return false;
        } })() };
}
try {
    window.__JAMOS_XR_SECTION_BOUNDARY_REPORT__ = getXRSectionBoundaryReport;
}
catch { }
const XR_FORBIDDEN_SELECTORS = [
    '.settings-overlay',
    '.settings-panel',
    '.settings-mag-shield',
    '#help-overlay',
    '#system-overview-modal-root',
    '#system-overview-screen',
    '#system-overview-backdrop',
    '.overlay',
    '.a11y-highlight',
    '.a11y-modal-overlay',
    '.a11y-modal-content',
    '.a11y-close-btn',
    '.a11y-dom-highlight',
];
let xrDomQuarantineObserver = null;
let xrHybridWatchdogInstalled = false;
function getCurrentMagnifierModeState() {
    const mode = (() => {
        try {
            return String(xrModeGate.getMode());
        }
        catch {
            return 'web';
        }
    })();
    const xrActive = (() => {
        try {
            return !!xrModeGate.isXR();
        }
        catch {
            return false;
        }
    })();
    return { mode, xrActive };
}
function isMagnifierExperimentalFeatureUnlocked() {
    try {
        return localStorage.getItem('jamos.experimental.unlocked') === '1';
    }
    catch {
        return false;
    }
}
function shouldAllowWebCursorDomEffects() {
    return shouldAllowStandardWebCursorDomEffectsForMode(getCurrentMagnifierModeState());
}
function shouldAllowMagnifierRuntime() {
    // Pass 69.38.36 â€” the experimental magnifier/snapshot pipeline is forbidden
    // on the Meta Quest browser surface. It can own cursor visuals, snapshots,
    // service-worker/CORS plumbing, and surface transforms in ways that corrupt
    // XR-browser-web CardRail coordinate mapping. Desktop web may still use it
    // only when explicitly unlocked.
    try {
        if (isXRBrowserWebSurfacePolicyActive())
            return false;
    }
    catch { }
    return shouldAllowExperimentalMagnifierRuntimeForMode({
        ...getCurrentMagnifierModeState(),
        experimentalUnlocked: isMagnifierExperimentalFeatureUnlocked(),
        cursorVisible: !!cursorParams.visible,
        magnifierEnabled: !!cursorParams.magnifierEnabled,
        readingModeEnabled: !!cursorParams.magnifierReadingModeEnabled,
    });
}
function shouldAllowMagnifierReadingMode() {
    return shouldAllowMagnifierReadingModeForMode({
        ...getCurrentMagnifierModeState(),
        experimentalUnlocked: isMagnifierExperimentalFeatureUnlocked(),
        cursorVisible: !!cursorParams.visible,
        magnifierEnabled: !!cursorParams.magnifierEnabled,
        readingModeEnabled: !!cursorParams.magnifierReadingModeEnabled,
    });
}
async function unregisterMagnifierServiceWorker() {
    if (!("serviceWorker" in navigator)) {
        magnifierServiceWorkerRegistered = false;
        return;
    }
    try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations
            .filter((registration) => {
            const scriptUrl = String(registration.active?.scriptURL || registration.waiting?.scriptURL || registration.installing?.scriptURL || '');
            return /magnifier/i.test(scriptUrl);
        })
            .map((registration) => registration.unregister()));
    }
    catch { }
    magnifierServiceWorkerRegistered = false;
}
if (!ENABLE_EXPERIMENTAL_MAGNIFIER) {
    void unregisterMagnifierServiceWorker();
}
function getDesiredPreserveDrawingBufferState() {
    // Preserve drawing buffers remain disabled in this XR-safe build.
    return false;
}
function syncPreserveDrawingBufferPreferenceForNextBoot(reloadIfNeeded = false) {
    const desired = getDesiredPreserveDrawingBufferState();
    writePreserveDrawingBufferBootPreference(desired);
    if (!reloadIfNeeded)
        return;
    if (desired === SHOULD_BOOT_WITH_PRESERVE_DRAWING_BUFFER)
        return;
    try {
        window.location.reload();
    }
    catch { }
}
function suspendWebCursorDomEffectsForXR() {
    if (shouldAllowWebCursorDomEffects())
        return;
    try {
        cursorSystem?.setVisible?.(false);
    }
    catch { }
    try {
        mouseWaterRippleEffect?.setEnabled?.(false);
    }
    catch { }
    try {
        mouseWaterRippleEffect?.setVisible?.(false);
    }
    catch { }
    try {
        mouseWaterRippleEffect?.setInteractionEnabled?.(false);
    }
    catch { }
    try {
        mouseWaterRippleEffect?.clearMagnifierLens?.();
    }
    catch { }
}
function suspendExperimentalMagnifier(reason) {
    void reason;
    magnifierGeneration++;
    teardownMagnifierDomAnnotationObserver();
    if (magnifierHoverInspectRaf) {
        cancelAnimationFrame(magnifierHoverInspectRaf);
        magnifierHoverInspectRaf = 0;
    }
    __pendingMagnifierHoverX = Number.NaN;
    __pendingMagnifierHoverY = Number.NaN;
    __lastMagnifierInspectX = Number.NaN;
    __lastMagnifierInspectY = Number.NaN;
    __lastMagnifierInspectAt = -Infinity;
    try {
        magnifyingGlassCursor?.setActive?.(false);
    }
    catch { }
    try {
        magnifyingGlassCursor?.setRuntimeSuspended?.(true);
    }
    catch { }
    try {
        cursorSystem?.setExternalCursorVisualOwnerActive?.(false);
    }
    catch { }
    try {
        cursorSystem?.setTrailOriginOverride?.(null, null);
    }
    catch { }
    suspendWebCursorDomEffectsForXR();
    void unregisterMagnifierServiceWorker();
}
function syncMagnifierRuntimeIsolation(forcePosition = false) {
    if (!shouldAllowMagnifierRuntime()) {
        suspendExperimentalMagnifier('runtime-blocked');
        if (shouldAllowWebCursorDomEffects())
            syncMouseWaterRippleEffect(forcePosition);
        return;
    }
    if (magnifyingGlassCursor) {
        try {
            magnifyingGlassCursor.setRuntimeSuspended?.(false);
        }
        catch { }
    }
    if (cursorParams.magnifierEnabled || cursorParams.magnifierReadingModeEnabled || !!magnifyingGlassCursor) {
        ensureMagnifierDomAnnotationObserver();
    }
    syncMagnifyingGlassOwnership(forcePosition);
}
function isDomUiAllowed() {
    return !xrModeGate.isXR();
}
const JAMOS_DOM_ONLY_SELECTOR = '[data-jamos-dom-only="true"]';
let __immersiveDomShellLastMode = '';
let __immersiveDomNodesCache = null;
let __immersiveDomDebugNodesCache = null;
let __immersiveGuiHostCache;
function getImmersiveDomNodes() {
    if (__immersiveDomNodesCache)
        return __immersiveDomNodesCache;
    try {
        __immersiveDomNodesCache = Array.from(document.querySelectorAll(JAMOS_DOM_ONLY_SELECTOR));
    }
    catch {
        __immersiveDomNodesCache = [];
    }
    return __immersiveDomNodesCache;
}
function getImmersiveDomDebugNodes() {
    if (__immersiveDomDebugNodesCache)
        return __immersiveDomDebugNodesCache;
    try {
        __immersiveDomDebugNodesCache = Array.from(document.querySelectorAll('.dev-hub-container, #cursor-debug-panel, .t3d-debug-container'));
    }
    catch {
        __immersiveDomDebugNodesCache = [];
    }
    return __immersiveDomDebugNodesCache;
}
function invalidateImmersiveDomCaches() {
    __immersiveDomNodesCache = null;
    __immersiveDomDebugNodesCache = null;
    __immersiveGuiHostCache = undefined;
}
const BROWSER_SHELL_DETACH_SELECTORS = [
    '#cursor-canvas',
    '#custom-cursor',
    '#ui-root',
    '.title',
    '#playlist-ui-root',
    '#media-player-root',
    '#timeline-ui',
    '#system-overview-modal-root',
    '#system-overview-screen',
    '#system-overview-backdrop',
    '.settings-overlay',
    '.overlay',
    '.jamos-tutorial-root',
    '#ops-banner',
    '#help-overlay',
    '#tts-orb-overlay-host',
    '#tts-orb-overlay-canvas',
    '.agent-panel',
    '.agent-tooltip',
    '.agent-dock',
    '[data-jamos-agent-presenter]',
    '[data-jamos-guidance-presenter]',
    '.a11y-highlight',
    '.a11y-modal-overlay',
    '.a11y-modal-content',
    '.a11y-close-btn',
    '.dev-hub-container',
    '#cursor-debug-panel',
    '.t3d-debug-container',
    '.cardrail-css-glass-wrapper-root'
];
const __browserShellDetachRecords = new Map();
let __browserShellDetachObserver = null;
function isBrowserShellDetached() {
    return __browserShellDetachRecords.size > 0;
}
function getDetachedBrowserShellNodeById(id) {
    for (const node of __browserShellDetachRecords.keys()) {
        if (node.id === id)
            return node;
    }
    return null;
}
function getBrowserShellDetachableNodes() {
    const out = [];
    const seen = new Set();
    for (const selector of BROWSER_SHELL_DETACH_SELECTORS) {
        let nodes = [];
        try {
            nodes = Array.from(document.querySelectorAll(selector));
        }
        catch { }
        for (const node of nodes) {
            if (!node.isConnected || seen.has(node))
                continue;
            seen.add(node);
            out.push(node);
        }
    }
    return out;
}
function detachBrowserShellNode(node) {
    if (__browserShellDetachRecords.has(node))
        return;
    const parent = node.parentNode;
    if (!parent)
        return;
    const anchor = document.createComment(`jamos-browser-shell-anchor:${node.id || node.className || node.tagName.toLowerCase()}`);
    try {
        parent.replaceChild(anchor, node);
    }
    catch {
        return;
    }
    try {
        node.setAttribute('data-jamos-browser-shell-detached', 'true');
    }
    catch { }
    __browserShellDetachRecords.set(node, { node, anchor });
}
function remountBrowserShellNode(record) {
    const { node, anchor } = record;
    const parent = anchor.parentNode;
    try {
        node.removeAttribute('data-jamos-browser-shell-detached');
    }
    catch { }
    if (!parent) {
        try {
            document.body.appendChild(node);
        }
        catch { }
        return;
    }
    try {
        parent.replaceChild(node, anchor);
    }
    catch {
        try {
            document.body.appendChild(node);
        }
        catch { }
    }
}
function disconnectBrowserShellDetachObserver() {
    try {
        __browserShellDetachObserver?.disconnect();
    }
    catch { }
    __browserShellDetachObserver = null;
}
function ensureBrowserShellDetachObserver() {
    if (__browserShellDetachObserver || typeof MutationObserver === 'undefined')
        return;
    __browserShellDetachObserver = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            for (const added of Array.from(mutation.addedNodes)) {
                if (!(added instanceof HTMLElement))
                    continue;
                for (const selector of BROWSER_SHELL_DETACH_SELECTORS) {
                    try {
                        if (added.matches?.(selector))
                            detachBrowserShellNode(added);
                        const descendants = Array.from(added.querySelectorAll?.(selector) ?? []);
                        for (const el of descendants)
                            detachBrowserShellNode(el);
                    }
                    catch { }
                }
            }
        }
    });
    try {
        __browserShellDetachObserver.observe(document.body, { childList: true, subtree: true });
    }
    catch {
        disconnectBrowserShellDetachObserver();
    }
}
function syncBrowserShellMountState(immersive) {
    if (immersive) {
        for (const node of getBrowserShellDetachableNodes())
            detachBrowserShellNode(node);
        ensureBrowserShellDetachObserver();
        return;
    }
    disconnectBrowserShellDetachObserver();
    const records = Array.from(__browserShellDetachRecords.values());
    __browserShellDetachRecords.clear();
    for (const record of records)
        remountBrowserShellNode(record);
    invalidateImmersiveDomCaches();
}
function syncImmersiveDomShellOwnership(mode = String(xrModeGate?.getMode?.() ?? 'web')) {
    if (__immersiveDomShellLastMode === mode)
        return;
    __immersiveDomShellLastMode = mode;
    const immersive = mode === 'xr-vr' || mode === 'xr-ar';
    syncBrowserShellMountState(immersive);
    const browserDebugSuppressed = immersive || mode === 'xr-browser-web';
    const shellState = immersive ? 'suppressed' : 'active';
    try {
        document.documentElement.dataset.jamosBrowserShell = shellState;
    }
    catch { }
    try {
        document.body.dataset.jamosBrowserShell = shellState;
    }
    catch { }
    try {
        document.documentElement.setAttribute('data-immersive-suspended', immersive ? 'true' : 'false');
    }
    catch { }
    try {
        document.body.setAttribute('data-immersive-suspended', immersive ? 'true' : 'false');
    }
    catch { }
    try {
        document.body.dataset.jamosDomOwner = immersive ? 'immersive' : (mode === 'xr-browser-web' ? 'xr-browser-web' : 'web');
    }
    catch { }
    try {
        const nodes = getImmersiveDomNodes();
        for (const el of nodes) {
            if (immersive) {
                el.setAttribute('data-jamos-dom-suspended', 'true');
                el.setAttribute('aria-hidden', 'true');
                try {
                    el.inert = true;
                }
                catch { }
            }
            else {
                el.removeAttribute('data-jamos-dom-suspended');
                el.removeAttribute('aria-hidden');
                try {
                    el.inert = false;
                }
                catch { }
            }
        }
    }
    catch { }
    try {
        const guiHost = __immersiveGuiHostCache ?? document.getElementById('gui-host');
        __immersiveGuiHostCache = guiHost ?? null;
        if (guiHost) {
            guiHost.style.display = browserDebugSuppressed ? 'none' : '';
            guiHost.setAttribute('aria-hidden', browserDebugSuppressed ? 'true' : 'false');
            try {
                guiHost.inert = browserDebugSuppressed;
            }
            catch { }
        }
        const debugDocks = getImmersiveDomDebugNodes();
        for (const dock of debugDocks) {
            dock.style.display = browserDebugSuppressed ? 'none' : '';
            dock.setAttribute('aria-hidden', browserDebugSuppressed ? 'true' : 'false');
            try {
                dock.inert = browserDebugSuppressed;
            }
            catch { }
        }
    }
    catch { }
    try {
        window.dispatchEvent(new CustomEvent('jamos:browser-shell-state', { detail: { immersive, shellState, mode } }));
    }
    catch { }
}
function forceSyncImmersiveDomShellOwnership(mode, reason = 'force-sync') {
    // XR Transition Authority: exit finalization must be able to repair the
    // real DOM shell even when the cached last-mode value already says the
    // target mode. This prevents a restored Three.js scene with still-detached
    // DOM buttons/player/title after headset/browser sessionend races.
    void reason;
    try {
        __immersiveDomShellLastMode = '';
    }
    catch { }
    syncImmersiveDomShellOwnership(mode);
}
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Pass 48: DOM/XR ownership and interference enforcement.
//
// We register every known DOM presenter element exactly once with the
// ownership registry, then call applyPass48OwnershipForCurrentMode() at every
// mode/route change. The registry hides + non-interactive-ifies any DOM
// presenter that is not allowed in the current runtime mode, and restores
// them on the way back. This makes the symptom "About ArcSpine doesn't
// appear until the XR browser/web layer is opened" impossible: the immersive
// path no longer depends on any DOM mount, and the DOM timeline overlay is
// physically suspended in xr-vr / xr-ar.
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function pass48GetCurrentMode() {
    try {
        const m = String(xrModeGate.getMode());
        if (m === 'xr-vr' || m === 'xr-ar' || m === 'xr-browser-web' || m === 'web')
            return m;
    }
    catch { }
    return 'web';
}
let pass48PresentersBootstrapped = false;
let pass48LastAppliedMode = null;
let pass48LastAppliedRoute = null;
/**
 * One-shot bootstrap. Registers known DOM presenters with the registry.
 * Idempotent â€” registry overwrites prior entries, but elements only get
 * looked up the first time we encounter them.
 */
function pass48BootstrapPresentersIfNeeded() {
    if (pass48PresentersBootstrapped)
        return;
    // â”€â”€ DOM PRESENTERS (suspended in xr-vr / xr-ar) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    const tryDomBySelector = (name, selector) => {
        let el = null;
        try {
            el = document.querySelector(selector);
        }
        catch { }
        if (el)
            jamOSPresenterOwnership.registerDOMSuspendable(name, el);
    };
    tryDomBySelector('dom-typewriter-title', '.title');
    tryDomBySelector('dom-back-btn', '#back-btn');
    tryDomBySelector('dom-layout-toggle', '#layout-toggle');
    tryDomBySelector('dom-a11y-btn', '#a11y-btn');
    tryDomBySelector('dom-ops-btn', '#ops-btn');
    tryDomBySelector('dom-media-player', '#jamos-media-player');
    tryDomBySelector('dom-playlist-ui', '#playlist-ui-root');
    tryDomBySelector('dom-tts-orb-overlay', '#tts-orb-overlay-host');
    tryDomBySelector('dom-help-overlay', '#help-overlay');
    tryDomBySelector('dom-ops-banner', '#ops-banner');
    tryDomBySelector('dom-section-tutorial', '.jamos-section-tutorial-root');
    tryDomBySelector('dom-section-tutorial', '.jamos-tutorial-root');
    tryDomBySelector('dom-autonomous-agent', '[data-jamos-agent-presenter]');
    tryDomBySelector('dom-agent-presenter', '#jamos-auto-wrapper');
    tryDomBySelector('dom-guidance-presenter', '[data-jamos-guidance-presenter]');
    tryDomBySelector('dom-operating-instructions', '.jamos-operating-instructions-overlay');
    tryDomBySelector('dom-operating-instructions', '[data-jamos-operating-instructions]');
    tryDomBySelector('dom-system-overview-overlay', '.system-overview-overlay');
    tryDomBySelector('dom-system-overview-overlay', '#system-overview-modal-root');
    tryDomBySelector('dom-storage-visuals', '[data-jamos-css2d-storage]');
    tryDomBySelector('dom-main-code-storage', '[data-jamos-main-code-storage]');
    tryDomBySelector('dom-card-stack-storage', '[data-jamos-card-stack-storage]');
    tryDomBySelector('dom-video-modal-system', '[data-jamos-video-modal]');
    tryDomBySelector('dom-video-modal-controls', '[data-jamos-video-modal-controls]');
    tryDomBySelector('dom-settings-overlay', '.settings-overlay');
    tryDomBySelector('dom-accessibility-overlay', '.accessibility-overlay');
    // â”€â”€ PRESENTER REGISTRATIONS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // These declare ownership facts. Visibility is updated as routes change.
    jamOSPresenterOwnership.registerPresenter({
        id: 'dom-typewriter-title',
        section: 'global',
        modeOwner: 'web',
        description: 'Browser-only typing title DOM presenter; suspended immediately during xr-vr/xr-ar.',
        visible: false,
        inputActive: false,
        lastActivatedReason: '',
        lastSuspendedReason: 'pass69.8-bootstrap',
        presenterKind: 'persistent-shell',
        transitionState: 'inactive',
    });
    jamOSPresenterOwnership.registerPresenter({
        id: 'dom-cardrail',
        section: 'home',
        modeOwner: 'web',
        description: 'DOM CardRail (web-mode only)',
        visible: false,
        inputActive: false,
        lastActivatedReason: '',
        lastSuspendedReason: 'pass48-bootstrap',
    });
    jamOSPresenterOwnership.registerPresenter({
        id: 'xr-immersive-card-rail',
        section: 'home',
        modeOwner: 'xr-vr',
        description: 'ImmersiveCardRailXR (XR-native)',
        visible: false,
        inputActive: false,
        lastActivatedReason: '',
        lastSuspendedReason: 'pass48-bootstrap',
    });
    jamOSPresenterOwnership.registerPresenter({
        id: 'dom-timeline-overlay',
        section: 'about',
        modeOwner: 'web',
        description: 'About TimelineOverlay (DOM)',
        visible: false,
        inputActive: false,
        lastActivatedReason: '',
        lastSuspendedReason: 'pass48-bootstrap',
    });
    jamOSPresenterOwnership.registerPresenter({
        id: 'dom-timeline3d',
        section: 'about',
        modeOwner: 'shared-semantic',
        description: 'About Timeline3D (semantic data + non-rendered group)',
        visible: false,
        inputActive: false,
        lastActivatedReason: '',
        lastSuspendedReason: 'pass48-bootstrap',
    });
    jamOSPresenterOwnership.registerPresenter({
        id: 'xr-arc-spine',
        section: 'about',
        modeOwner: 'xr-vr',
        description: 'ArcSpineSpatial3D (XR-native About presenter)',
        visible: false,
        inputActive: false,
        lastActivatedReason: '',
        lastSuspendedReason: 'pass48-bootstrap',
        presenterKind: 'section-exclusive',
        transitionState: 'inactive',
        exclusiveRoutes: ['about'],
    });
    // Pass 49: make shell ownership explicit. These are not route content;
    // they are persistent shell lanes whose authority changes by runtime mode.
    jamOSPresenterOwnership.registerPresenter({
        id: 'shell:web',
        section: 'global',
        modeOwner: 'web',
        description: 'DOM shell owner for desktop/mobile web',
        visible: false,
        inputActive: false,
        lastActivatedReason: '',
        lastSuspendedReason: 'pass49-bootstrap',
        presenterKind: 'persistent-shell',
        transitionState: 'inactive',
    });
    jamOSPresenterOwnership.registerPresenter({
        id: 'shell:xr-browser-web',
        section: 'global',
        modeOwner: 'xr-browser-web',
        description: 'DOM shell owner for headset/browser-web flat mode',
        visible: false,
        inputActive: false,
        lastActivatedReason: '',
        lastSuspendedReason: 'pass49-bootstrap',
        presenterKind: 'persistent-shell',
        transitionState: 'inactive',
    });
    jamOSPresenterOwnership.registerPresenter({
        id: 'shell:xr-immersive',
        section: 'global',
        modeOwner: 'xr-vr',
        description: 'XR-native shell owner for immersive VR/AR',
        visible: false,
        inputActive: false,
        lastActivatedReason: '',
        lastSuspendedReason: 'pass49-bootstrap',
        presenterKind: 'persistent-shell',
        transitionState: 'inactive',
    });
    for (const id of ['xr-project-folder', 'xr-project-dock', 'xr-project-video-modal']) {
        jamOSPresenterOwnership.registerPresenter({
            id,
            section: 'projects',
            modeOwner: 'xr-vr',
            description: 'Projects-only XR-native presenter: ' + id,
            visible: false,
            inputActive: false,
            lastActivatedReason: '',
            lastSuspendedReason: 'pass49-bootstrap',
            presenterKind: 'section-exclusive',
            transitionState: 'inactive',
            exclusiveRoutes: ['projects'],
        });
    }
    pass48PresentersBootstrapped = true;
}
/**
 * Public entry point: call after every mode change, route change, or session
 * lifecycle event that could invalidate ownership. Idempotent.
 */
function applyPass48OwnershipForCurrentMode(reason) {
    pass48BootstrapPresentersIfNeeded();
    const mode = pass48GetCurrentMode();
    const r = String(route ?? 'home');
    // Always apply on a real change. If nothing changed, only re-run when the
    // caller asked us to (e.g. on session resume), to avoid log spam.
    if (mode === pass48LastAppliedMode && r === pass48LastAppliedRoute && reason === 'tick')
        return;
    pass48LastAppliedMode = mode;
    pass48LastAppliedRoute = r;
    // Re-scan for late-mounted DOM elements that we did not catch at boot.
    pass48ReindexDomPresenters();
    jamOSPresenterOwnership.applyDOMOwnershipForRuntimeMode(mode, r, reason);
    try {
        pass49SetShellOwnershipForMode(reason);
    }
    catch { }
    // Update DOM presenter visibility records (they are bookkeeping only;
    // the actual hide/show is done by suspendDOMPresenter inside the registry).
    const isImmersive = mode === 'xr-vr' || mode === 'xr-ar';
    const isAbout = r === 'about';
    jamOSPresenterOwnership.updatePresenter('dom-timeline-overlay', {
        visible: !isImmersive && isAbout,
        inputActive: !isImmersive && isAbout,
    }, isImmersive ? 'pass48-immersive-suspended' : 'pass48-mode-' + mode);
    jamOSPresenterOwnership.updatePresenter('dom-cardrail', {
        visible: mode === 'web',
        inputActive: mode === 'web',
    }, isImmersive ? 'pass48-immersive-suspended' : 'pass48-mode-' + mode);
    jamOSPresenterOwnership.updatePresenter('dom-typewriter-title', {
        visible: !isImmersive,
        inputActive: false,
        transitionState: isImmersive ? 'suspended' : 'active',
    }, isImmersive ? 'pass69.8-title-suspended-for-immersive' : 'pass69.8-title-browser-owned');
    // Run duplicate-presenter diagnostics once per apply.
    jamOSPresenterOwnership.runDuplicatePresenterDiagnostics(reason);
}
/**
 * Re-scan the DOM for known suspendable elements that may have mounted late
 * (overlays, modals, panels). Safe to call repeatedly.
 */
function pass48ReindexDomPresenters() {
    const tryRegister = (name, selector) => {
        let nodes = [];
        try {
            nodes = Array.from(document.querySelectorAll(selector));
        }
        catch { }
        for (const el of nodes)
            jamOSPresenterOwnership.registerDOMSuspendable(name, el);
    };
    // â”€â”€ Pass 49 expansion: cover EVERY DOM presenter selector, not just the
    // overlay subset. The MP3 player, playlist UI, a11y/ops/layout/back
    // buttons frequently mount lazily (after the audio system or accessibility
    // manager spins up), and Pass 48's narrower reindex meant those late
    // mounts were never registered, never suspended in immersive, and bled
    // through when the user pulled up the in-headset browser/web overlay.
    tryRegister('dom-typewriter-title', '.title');
    tryRegister('dom-back-btn', '#back-btn');
    tryRegister('dom-layout-toggle', '#layout-toggle');
    tryRegister('dom-a11y-btn', '#a11y-btn');
    tryRegister('dom-ops-btn', '#ops-btn');
    tryRegister('dom-media-player', '#jamos-media-player');
    tryRegister('dom-media-player', '#media-player-root');
    tryRegister('dom-media-player', '#player-root');
    tryRegister('dom-playlist-ui', '#playlist-ui-root');
    tryRegister('dom-playlist-ui', '#playlist-root');
    tryRegister('dom-tts-orb-overlay', '#tts-orb-overlay-host');
    tryRegister('dom-tts-orb-overlay', '#tts-orb-overlay-canvas');
    tryRegister('dom-help-overlay', '#help-overlay');
    tryRegister('dom-ops-banner', '#ops-banner');
    tryRegister('dom-section-tutorial', '.jamos-section-tutorial-root');
    tryRegister('dom-section-tutorial', '.jamos-tutorial-root');
    tryRegister('dom-operating-instructions', '.jamos-operating-instructions-overlay');
    tryRegister('dom-system-overview-overlay', '.system-overview-overlay');
    tryRegister('dom-system-overview-overlay', '#system-overview-modal-root');
    tryRegister('dom-system-overview-overlay', '#system-overview-screen');
    tryRegister('dom-system-overview-overlay', '#system-overview-backdrop');
    tryRegister('dom-settings-overlay', '.settings-overlay');
    tryRegister('dom-settings-overlay', '#settings-panel');
    tryRegister('dom-settings-overlay', '#settings-root');
    tryRegister('dom-accessibility-overlay', '.accessibility-overlay');
    tryRegister('dom-accessibility-overlay', '#accessibility-panel');
    tryRegister('dom-accessibility-overlay', '#accessibility-root');
    tryRegister('dom-system-performance-monitor', '.system-performance-monitor');
    tryRegister('dom-css2d-renderer', '.css2d-renderer');
    tryRegister('dom-css2d-renderer', '.css2d-label');
    tryRegister('dom-css2d-renderer', '[data-jamos-css2d-storage]');
    tryRegister('dom-storage-visuals', '[data-jamos-css2d-storage]');
    tryRegister('dom-storage-visuals', '[data-jamos-storage-visual]');
    tryRegister('dom-main-code-storage', '[data-jamos-main-code-storage]');
    tryRegister('dom-card-stack-storage', '[data-jamos-card-stack-storage]');
    tryRegister('dom-autonomous-agent', '[data-jamos-agent-presenter]');
    tryRegister('dom-agent-presenter', '#jamos-auto-wrapper');
    tryRegister('dom-agent-presenter', '.jamos-auto-wrapper');
    tryRegister('dom-guidance-presenter', '[data-jamos-guidance-presenter]');
    tryRegister('dom-video-modal-system', '[data-jamos-video-modal]');
    tryRegister('dom-video-modal-controls', '[data-jamos-video-modal-controls]');
    tryRegister('dom-tts-orb-overlay', '[data-jamos-agent-presenter]');
    tryRegister('dom-tts-orb-overlay', '[data-jamos-guidance-presenter]');
}
/**
 * Pass 49: install a MutationObserver on document.body so DOM presenters
 * that mount AFTER session entry (lazy MP3 player, late playlist UI, late
 * accessibility overlay, etc.) are immediately registered and suspended
 * if the current mode requires it. Without this, a presenter element that
 * appears mid-session in xr-vr/xr-ar would never be suspended and would
 * leak through if the user temporarily brings up the headset's browser
 * layer â€” which is exactly the user's reported symptom.
 */
let pass48MutationObserverInstalled = false;
let pass48MutationObserverPending = false;
function ensurePass48MutationObserverInstalled() {
    if (pass48MutationObserverInstalled)
        return;
    if (typeof MutationObserver === 'undefined')
        return;
    if (typeof document === 'undefined' || !document.body)
        return;
    pass48MutationObserverInstalled = true;
    const obs = new MutationObserver(() => {
        if (pass48MutationObserverPending)
            return;
        pass48MutationObserverPending = true;
        // Coalesce to next animation frame so heavy DOM mounting bursts don't
        // re-run reindex+suspend per node.
        const schedule = (typeof requestAnimationFrame === 'function')
            ? requestAnimationFrame
            : ((cb) => setTimeout(cb, 16));
        schedule(() => {
            pass48MutationObserverPending = false;
            try {
                applyPass48OwnershipForCurrentMode('mutation-observer');
            }
            catch { }
        });
    });
    try {
        obs.observe(document.body, { childList: true, subtree: true });
    }
    catch { }
}
/**
 * Pass 48 helper: returns true iff the DOM TimelineOverlay is allowed to be
 * visible in the current runtime mode. Call sites that previously did
 * `timelineUI.setVisible(r === 'about')` must now AND this guard in.
 */
function pass48IsDomTimelineOverlayAllowed() {
    const mode = pass48GetCurrentMode();
    return mode === 'web' || mode === 'xr-browser-web';
}
/**
 * Pass 48 helper: returns true iff visible DOM CardRail is allowed in the
 * current runtime mode. Used to guard rail.object3d.visible on the DOM rail.
 */
function pass48IsDomCardRailAllowed() {
    const mode = pass48GetCurrentMode();
    return mode === 'web';
}
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Pass 49: Section exclusivity. When the route changes in immersive XR,
// section-specific XR-native presenters must collapse + disappear so the
// next section is not contaminated by leftover content. Specifically:
//
//   - Leaving About:    ArcSpineSpatial3D retires its dedicated interaction,
//                       restacks from the current rendered pose, quickly
//                       undraws the procedural line, then hides.
//   - Leaving Projects: the ImmersiveCardRailXR-owned project folder/dock retire,
//                       spatialProjectVideoModalSystem closes. None of
//                       these may remain visible after navigating away.
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
let pass49ShellRenderRefreshSerial = 0;
let pass49LastShellRenderDiagnosticKey = '';
function pass49IsImmersiveRuntimeMode(mode = pass48GetCurrentMode()) {
    return mode === 'xr-vr' || mode === 'xr-ar';
}
function pass49GetObject3DRoot(candidate) {
    try {
        if (!candidate)
            return null;
        if (candidate instanceof THREE.Object3D)
            return candidate;
        if (candidate.root instanceof THREE.Object3D)
            return candidate.root;
        if (candidate.group instanceof THREE.Object3D)
            return candidate.group;
        if (candidate.object3d instanceof THREE.Object3D)
            return candidate.object3d;
        if (candidate.object3D instanceof THREE.Object3D)
            return candidate.object3D;
    }
    catch { }
    return null;
}
function pass49CollectXRShellAndRouteRoots() {
    const roots = [];
    const seen = new Set();
    const push = (candidate) => {
        const root = pass49GetObject3DRoot(candidate);
        if (!root || seen.has(root.uuid))
            return;
        seen.add(root.uuid);
        roots.push(root);
    };
    push(xrControlsMediaRuntime);
    push(xrPanelsStorageRuntime);
    push(xrGuidanceRuntime);
    push(immersiveCardRailXR);
    push(spatialCardRailXR);
    push(spatialCardRailMiniSpotlight);
    push(spatialCardRailReturnBeacon);
    push(immersiveHolographicSyntaxSpotlight);
    push(getCurrentXRProjectDockRoot());
    push(getCurrentXRProjectFolderRoot());
    push(arcSpine3D?.group);
    push(flyingBadgesXR?.root);
    push(xrSceneVisualsManager?.root);
    return roots;
}
function pass49IsFlatXRUiObject(object, material) {
    const objectName = String(object?.name ?? '').toLowerCase();
    const materialName = String(material?.name ?? '').toLowerCase();
    const kind = String(object?.userData?.kind ?? '').toLowerCase();
    return !!(material?.map ||
        objectName.includes('texture') ||
        objectName.includes('button') ||
        objectName.includes('panel') ||
        objectName.includes('badge') ||
        objectName.includes('text') ||
        objectName.includes('card') ||
        objectName.includes('folder') ||
        objectName.includes('dock') ||
        materialName.includes('ui') ||
        kind.includes('button') ||
        kind.includes('dock') ||
        kind.includes('folder') ||
        kind.includes('panel'));
}
function applyXRShellRenderProfile(reason = 'manual') {
    // PASS69.152: material/profile ownership is centralized. Route and resume
    // events may request diagnostics, but they must never traverse or mutate UI
    // materials, textures, depth state, transparency, or renderer exposure.
    try {
        jamOSPresenterOwnership.logPass49?.('UnlitUIProfile', {
            action: 'central-authority-diagnostics-only',
            reason,
            diagnostics: getXRBakedUILuminanceDiagnostics(),
        });
    }
    catch { }
}
function refreshXRShellTextures(reason = 'manual') {
    applyXRShellRenderProfile('texture-refresh:' + reason);
    try {
        arcSpine3D?.forceXRTextureRefresh?.(reason);
    }
    catch { }
    try {
        immersiveCardRailXR?.refreshTextures?.(reason);
    }
    catch { }
    try {
        spatialCardRailXR?.refreshTextures?.(reason);
    }
    catch { }
}
function collectXRShellRenderDiagnostics(reason = 'manual') {
    const roots = pass49CollectXRShellAndRouteRoots();
    const diagnostics = {
        reason,
        mode: pass48GetCurrentMode(),
        route: String(route ?? 'home'),
        rootCount: roots.length,
        roots: roots.map((root) => ({ name: root.name || root.uuid, visible: root.visible, children: root.children.length, renderOrder: root.renderOrder })),
        arcSpine: (() => { try {
            return arcSpine3D?.collectXRRenderDiagnostics?.() ?? null;
        }
        catch {
            return null;
        } })(),
        dom: (() => { try {
            return jamOSPresenterOwnership.getDOMDiagnostics?.() ?? null;
        }
        catch {
            return null;
        } })(),
    };
    const key = JSON.stringify({ reason, mode: diagnostics.mode, route: diagnostics.route, roots: diagnostics.rootCount });
    if (key !== pass49LastShellRenderDiagnosticKey) {
        pass49LastShellRenderDiagnosticKey = key;
        try {
            jamOSPresenterOwnership.logPass49?.('DarkUIRefresh', { action: 'collectXRShellRenderDiagnostics', ...diagnostics });
        }
        catch { }
    }
    return diagnostics;
}
function pass49SetShellOwnershipForMode(reason) {
    const mode = pass48GetCurrentMode();
    const immersive = pass49IsImmersiveRuntimeMode(mode);
    const isBrowserXR = mode === 'xr-browser-web';
    const records = [
        { id: 'shell:web', active: mode === 'web' },
        { id: 'shell:xr-browser-web', active: isBrowserXR },
        { id: 'shell:xr-immersive', active: immersive },
    ];
    for (const rec of records) {
        try {
            jamOSPresenterOwnership.updatePresenter(rec.id, {
                visible: rec.active,
                inputActive: rec.active,
                transitionState: rec.active ? 'active' : 'suspended',
            }, reason);
        }
        catch { }
    }
    try {
        jamOSPresenterOwnership.logPass49?.('ShellOwnership', {
            reason,
            mode,
            activeShell: immersive ? 'shell:xr-immersive' : isBrowserXR ? 'shell:xr-browser-web' : 'shell:web',
            domShellAuthoritative: !immersive,
            xrShellAuthoritative: immersive,
        });
    }
    catch { }
}
function pass49ClearRouteExclusiveInputTargets(reason) {
    try {
        xrAdapter?.bridge?.getArbiter?.()?.reset?.();
    }
    catch { }
    try {
        xrAdapter?.input?.clearNativeCursorState?.();
    }
    catch { }
    try {
        xrAdapter?.input?.clearActiveSemanticTarget?.();
    }
    catch { }
    try {
        resetXRImmersiveControllerNavTiming();
    }
    catch { }
    try {
        resetXRImmersiveGrabNavRuntime(true);
    }
    catch { }
    try {
        spatialCardRailMiniSpotlight?.setActive?.(false, true);
    }
    catch { }
    try {
        spatialCardRailReturnBeacon?.setActive?.(false, true);
    }
    catch { }
    try {
        immersiveHolographicSyntaxSpotlight?.hide?.('route-exclusive-input-clear');
    }
    catch { }
    try {
        jamOSPresenterOwnership.logPass49?.('RouteCleanup', { action: 'clear-route-exclusive-input', reason });
    }
    catch { }
}
function closeProjectExclusivePresenters(reason) {
    try {
        pass49ClearRouteExclusiveInputTargets('projects-exclusive:' + reason);
    }
    catch { }
    try {
        spatialProjectVideoModalSystem?.forceCloseImmediate?.('project-exclusive-cleanup:' + reason);
    }
    catch { }
    try {
        stopXRProjectSpotlitVideoPlayback(`project-exclusive-cleanup:${reason}`);
    }
    catch { }
    try {
        releaseInactiveXRProjectVideoPool(null, `project-exclusive-cleanup:${reason}`);
    }
    catch { }
    try {
        spatialCardRailXR?.clearHover?.();
    }
    catch { }
    try {
        immersiveCardRailXR?.clearHover?.();
    }
    catch { }
    try {
        jamOSPresenterOwnership.updatePresenter('xr-project-dock', { visible: false, inputActive: false, transitionState: 'inactive' }, reason);
        jamOSPresenterOwnership.updatePresenter('xr-project-folder', { visible: false, inputActive: false, transitionState: 'inactive' }, reason);
        jamOSPresenterOwnership.updatePresenter('xr-project-video-modal', { visible: false, inputActive: false, transitionState: 'inactive' }, reason);
    }
    catch { }
}
function pass49HideProjectsExclusivePresenters(reason) {
    closeProjectExclusivePresenters(reason);
}
function pass49ShowProjectsExclusivePresenters(reason) {
    try {
        setXRActiveSectionResourceBoundary('projects', 'show-project-exclusive:' + reason);
    }
    catch { }
    try {
        syncXRProjectsActiveCompositionForCurrentState('show-project-exclusive:' + reason);
    }
    catch { }
    try {
        jamOSPresenterOwnership.updatePresenter('xr-project-dock', { visible: true, inputActive: true, transitionState: 'active' }, reason);
        jamOSPresenterOwnership.updatePresenter('xr-project-folder', { visible: true, inputActive: false, transitionState: 'active' }, reason);
        jamOSPresenterOwnership.updatePresenter('xr-project-video-modal', { visible: false, inputActive: false, transitionState: 'inactive' }, reason);
    }
    catch { }
}
function beforeXRRouteChange(prevRoute, nextRoute, reason = 'route-change') {
    if (!pass49IsImmersiveRuntimeMode())
        return;
    const prev = String(prevRoute || 'home');
    const next = String(nextRoute || 'home');
    try {
        setXRActiveSectionResourceBoundary(next, reason + ':before-route-change');
    }
    catch { }
    if (prev === next)
        return;
    try {
        resetXRImmersiveOverlayState();
    }
    catch { }
    try {
        pass49ClearRouteExclusiveInputTargets(`${reason}:${prev}->${next}`);
    }
    catch { }
    try {
        jamOSPresenterOwnership.logPass49?.('PresenterExit', { reason, prevRoute: prev, nextRoute: next });
    }
    catch { }
    if (prev === 'about' && next !== 'about') {
        try {
            pass49AnimateArcSpineCollapseAndHide(`${reason}:${prev}->${next}`);
        }
        catch { }
    }
    if (prev === 'projects' && next !== 'projects') {
        try {
            closeProjectExclusivePresenters(`${reason}:${prev}->${next}`);
        }
        catch { }
    }
    if (prev === 'skills' && next !== 'skills') {
        try {
            skillsBackdrop?.setMode?.('vr');
        }
        catch { }
    }
}
function afterXRRouteChange(prevRoute, nextRoute, reason = 'route-change') {
    const mode = pass48GetCurrentMode();
    const immersive = pass49IsImmersiveRuntimeMode(mode);
    const prev = String(prevRoute || 'home');
    const next = String(nextRoute || 'home');
    try {
        pass49SetShellOwnershipForMode(`${reason}:${prev}->${next}`);
    }
    catch { }
    if (!immersive)
        return;
    try {
        ensureSpatialProjectSectionChain();
    }
    catch { }
    try {
        syncSpatialProjectSectionForCurrentRoute(next);
    }
    catch { }
    if (['home', 'about', 'projects', 'skills', 'contact', 'settings'].includes(next)) {
        try {
            syncXRBackButtonAvailability(`${reason}:after-route-back-lifecycle`);
        }
        catch { }
        try {
            pass681ScheduleImmersiveSectionRouteEntryReassert(next, `${reason}:pass68.1-after-route`);
        }
        catch { }
    }
    else {
        try {
            timeline3D && (timeline3D.group.visible = false);
        }
        catch { }
        try {
            timelineUI?.setVisible?.(false);
        }
        catch { }
        try {
            jamOSPresenterOwnership.updatePresenter('xr-arc-spine', { visible: !!arcSpine3D?.group?.visible, inputActive: false, transitionState: isXRAboutArcExitActive() ? 'exiting' : 'inactive' }, `${reason}:not-about`);
        }
        catch { }
    }
    if (next === 'about') {
        try {
            pass49CancelArcSpineFadeOut();
            refreshXRAboutArcSpine(`${reason}:enter-about`);
        }
        catch { }
        try {
            jamOSPresenterOwnership.updatePresenter('xr-arc-spine', { visible: true, inputActive: true, transitionState: 'active' }, `${reason}:enter-about`);
        }
        catch { }
    }
    else {
        try {
            if (timeline3D) timeline3D.group.visible = false;
        }
        catch { }
        try { timelineUI?.setVisible?.(false); } catch { }
        try {
            jamOSPresenterOwnership.updatePresenter('xr-arc-spine', { visible: false, inputActive: false, transitionState: pass49ArcSpineFadeOutActive ? 'exiting' : 'inactive' }, `${reason}:not-about`);
        }
        catch { }
    }
    if (next === 'projects') {
        try {
            pass49ShowProjectsExclusivePresenters(`${reason}:enter-projects`);
        }
        catch { }
    }
    else {
        try {
            closeProjectExclusivePresenters(`${reason}:not-projects`);
        }
        catch { }
    }
    try {
        applyXRShellRenderProfile(`${reason}:after-route`);
    }
    catch { }
    try {
        refreshXRShellTextures(`${reason}:after-route`);
    }
    catch { }
    try {
        collectXRShellRenderDiagnostics(`${reason}:after-route`);
    }
    catch { }
    try {
        jamOSPresenterOwnership.runDuplicatePresenterDiagnostics(`${reason}:after-route`);
    }
    catch { }
}
function pass49OnXRVisibilityOrOverlayResume(reason) {
    if (!pass49IsImmersiveRuntimeMode())
        return;
    try {
        applyPass48OwnershipForCurrentMode(reason);
    }
    catch { }
    try {
        pass49SetShellOwnershipForMode(reason);
    }
    catch { }
    try {
        applyXRShellRenderProfile(reason);
    }
    catch { }
    try {
        refreshXRShellTextures(reason);
    }
    catch { }
    try {
        collectXRShellRenderDiagnostics(reason);
    }
    catch { }
}
// PASS69.416 â€” System Overview overlay boundaries do not require global
// texture refreshes or shell-wide render diagnostics. Those operations are useful
// for route/session restoration, but synchronously refreshing Arc + both rails and
// collecting central-unlit diagnostics while a 39-batch System Overview hierarchy
// is appearing/disappearing creates avoidable CPU pressure. Keep ownership commits
// identical and let the existing presenter wake/reconciliation immediately below
// this call restore active input/presenter state.
function pass69416OnXRSystemOverviewOverlayBoundary(reason) {
    if (!pass49IsImmersiveRuntimeMode())
        return;
    // Overlay open/close does not change route or runtime mode, so reindexing every
    // DOM presenter and running duplicate-presenter diagnostics here is redundant.
    // The modal arbitration + presenter wake/reconciliation surrounding this helper
    // already own overlay-specific input/visibility. Reassert only the shell owner.
    try {
        pass49SetShellOwnershipForMode(reason);
    }
    catch { }
    try {
        document.body.dataset.jamosXRSystemOverviewBoundaryResume = `pass69.416-lightweight:${reason}`;
    }
    catch { }
}
// PASS69.461 â€” Contact Web Snapshot overlay boundaries are local front-stage
// presentation changes. They do not warrant shell-wide texture refreshes or
// diagnostics; preserve the same lightweight ownership discipline used by the
// hardened System Overview boundary.
function pass69461OnXRContactWebSnapshotOverlayBoundary(reason) {
    if (!pass49IsImmersiveRuntimeMode())
        return;
    try {
        pass49SetShellOwnershipForMode(reason);
    }
    catch { }
    try {
        syncXRImmersiveRailPresenterVisibility(`pass69.461:${reason}:rail-visibility`);
    }
    catch { }
    try {
        document.body.dataset.jamosXRContactWebSnapshotBoundaryResume = `pass69.461-lightweight:${reason}`;
    }
    catch { }
}
function pass69461ValidateExpectedExternalHandoffResume(reason = 'expected-external-handoff-resume') {
    const failures = [];
    try {
        if (!isImmersiveXRMode())
            failures.push('immersive-mode-inactive');
    }
    catch {
        failures.push('immersive-mode-check-failed');
    }
    try {
        if (renderer?.xr?.isPresenting !== true)
            failures.push('three-webxr-not-presenting');
    }
    catch {
        failures.push('three-webxr-presenting-check-failed');
    }
    try {
        if (!renderer?.domElement?.isConnected)
            failures.push('renderer-canvas-detached');
    }
    catch {
        failures.push('renderer-canvas-check-failed');
    }
    try {
        if (!isXRFrontStageRootCanonicalForContinuity())
            failures.push('front-stage-root-noncanonical');
    }
    catch {
        failures.push('front-stage-root-check-failed');
    }
    try {
        if (xrFrontStageRoot.parent !== xrScene)
            failures.push('front-stage-root-parent-mismatch');
    }
    catch {
        failures.push('front-stage-parent-check-failed');
    }
    const healthy = failures.length === 0;
    const report = {
        healthy,
        failures,
        reason,
        route: String(route || 'home'),
        railOwner: (() => { try { return getXRActiveRailPresenterOwner(); } catch { return 'unknown'; } })(),
        xrPresenting: (() => { try { return renderer?.xr?.isPresenting === true; } catch { return false; } })(),
        frontStageCanonical: (() => { try { return isXRFrontStageRootCanonicalForContinuity(); } catch { return false; } })(),
        at: (() => { try { return performance.now(); } catch { return Date.now(); } })(),
    };
    try {
        window.__JAMOS_XR_EXTERNAL_HANDOFF_RESUME_VALIDATION__ = report;
        document.body.dataset.jamosXRExternalHandoffResumeValidation = healthy ? 'healthy-lightweight' : `dirty-heavy:${failures.join(',')}`;
    }
    catch { }
    return report;
}
function resetXRImmersiveOverlayState(reason = 'overlay-close') {
    const previousKind = xrImmersiveOverlayKind;
    const wasOpen = previousKind !== 'none';
    if (previousKind === 'system-overview') {
        xrSystemOverviewRequestGeneration += 1;
        try {
            xrSystemOverviewPresenter?.requestClose?.(reason);
        }
        catch { }
        commitXRAudiblePanelClosed('system-overview', reason);
        try {
            pass65UpdatePresenterDiagnosticsForDomain('system-overview', 'xr', reason + ':closed');
        }
        catch { }
    }
    if (previousKind === 'os-settings' || previousKind === 'accessibility-settings') {
        xrSettingsAccessibilityRequestGeneration += 1;
        try {
            xrSettingsAccessibilityPresenter?.requestClose?.(reason);
        }
        catch { }
        commitXRAudiblePanelClosed(previousKind, reason);
        try {
            pass65UpdatePresenterDiagnosticsForDomain(previousKind === 'accessibility-settings' ? 'accessibility' : 'settings', 'xr', reason + ':closed');
        }
        catch { }
    }
    if (previousKind === 'operating-instructions') {
        try {
            xrOperatingInstructionsAuthoredPanelPresenter?.requestClose(`${reason}:authored-operating-instructions-close`);
        }
        catch { }
        commitXRAudiblePanelClosed('operating-instructions', reason);
    }
    if (previousKind === 'contact-web-snapshot') {
        xrContactWebSnapshotRequestGeneration += 1;
        xrContactLinkHintHoverSignature = '';
        try {
            xrContactLinkHintPresenter?.requestLeave?.(`${reason}:contact-web-snapshot-close`);
        }
        catch { }
        try {
            void xrContactWebSnapshotPresenter?.requestClose?.(`${reason}:contact-web-snapshot-close`);
        }
        catch { }
        commitXRAudiblePanelClosed('contact-web-snapshot', reason);
    }
    if (previousKind === 'agent-tts-deactivate')
        commitXRAudiblePanelClosed('agent-tts-deactivate', reason);
    xrImmersiveOverlayKind = sharedXRExperienceModeSessionAuthority.isPresenting()
        ? 'experience-mode'
        : 'none';
    syncXREnvironmentalPanelInteractionArbitration(`overlay-reset:${reason}`);
    try {
        syncXROverlayModalInteractionState(`overlay-reset:${reason}`);
    }
    catch { }
    syncXRTopUtilityControlVisualStates(`overlay-reset:${reason}`);
    try {
        document.body.dataset.jamosXRFrontStageOverlayKind = String(xrImmersiveOverlayKind);
    }
    catch { }
    if (wasOpen) {
        try {
            if (previousKind === 'system-overview')
                pass69416OnXRSystemOverviewOverlayBoundary(`system-overview-close:${reason}`);
            else if (previousKind === 'contact-web-snapshot')
                pass69461OnXRContactWebSnapshotOverlayBoundary(`contact-web-snapshot-close:${reason}`);
            else
                pass49OnXRVisibilityOrOverlayResume(reason);
        }
        catch { }
        pass69123WakeXRPresenters(['controls-media-presenter', 'panels-storage-presenter', 'authored-overlay-presenter-sync', 'guidance-presenter', 'ownership-readmodel-presenter'], 'overlay-state', reason);
        pass69123ReconcilePresenterActivities('overlay-state', reason);
    }
}
function openXRImmersiveOverlay(kind) {
    if (kind === 'system-overview') {
        try {
            document.body.dataset.jamosXRSystemOverviewGenericOpenRejected = 'committed-settings-card-semantic-activation-required';
        }
        catch { }
        return;
    }
    if (kind === 'os-settings' || kind === 'accessibility-settings') {
        void requestOpenXRSettingsAccessibilityPanel(kind === 'accessibility-settings' ? 'accessibility' : 'settings', 'explicit-overlay-command', kind === 'accessibility-settings' ? 1 : 0);
        return;
    }
    if (kind === 'experience-mode') {
        const transition = sharedXRExperienceModeSessionAuthority.requestFocus('explicit-overlay-command');
        if (transition.state.kind === 'presented') {
            xrImmersiveOverlayKind = 'experience-mode';
            syncXREnvironmentalPanelInteractionArbitration('explicit-environmental-panel-focus');
            try {
                syncXROverlayModalInteractionState('explicit-environmental-panel-focus');
            }
            catch { }
            syncXRTopUtilityControlVisualStates('explicit-environmental-panel-focus');
        }
        else {
            try {
                document.body.dataset.jamosXREnvironmentalPanelOpenRequest = `focus-queued:${transition.state.kind}`;
            }
            catch { }
        }
        return;
    }
    xrImmersiveOverlayKind = kind;
    syncXREnvironmentalPanelInteractionArbitration(`overlay-open:${String(kind)}`);
    try {
        syncXROverlayModalInteractionState(`overlay-open:${String(kind)}`);
    }
    catch { }
    syncXRTopUtilityControlVisualStates(`overlay-open:${String(kind)}`);
    if (kind === 'operating-instructions')
        syncXROperatingInstructionsAuthoredPanel(`overlay-open:${String(kind)}`);
    try {
        document.body.dataset.jamosXRFrontStageOverlayKind = String(kind);
        document.body.dataset.jamosXRFrontStagePanelsAreCards = 'false';
    }
    catch { }
    recordJamOSInputOwnerTimeline('open-xr-immersive-overlay:' + String(kind));
    try {
        pass49OnXRVisibilityOrOverlayResume('overlay-open-' + String(kind));
    }
    catch { }
    pass69123WakeXRPresenters(['controls-media-presenter', 'panels-storage-presenter', 'authored-overlay-presenter-sync', 'guidance-presenter', 'ownership-readmodel-presenter'], 'overlay-state', `overlay-open:${String(kind)}`);
    pass69123ReconcilePresenterActivities('overlay-state', `overlay-open:${String(kind)}`);
}
function toggleXRImmersiveOperatingInstructionsOverlay() {
    const closing = xrImmersiveOverlayKind === 'operating-instructions';
    xrImmersiveOverlayKind = closing
        ? (sharedXRExperienceModeSessionAuthority.isPresenting() ? 'experience-mode' : 'none')
        : 'operating-instructions';
    syncXREnvironmentalPanelInteractionArbitration(`operating-instructions-toggle:${String(xrImmersiveOverlayKind)}`);
    try {
        syncXROverlayModalInteractionState(`operating-instructions-toggle:${String(xrImmersiveOverlayKind)}`);
    }
    catch { }
    syncXRTopUtilityControlVisualStates(`operating-instructions-toggle:${String(xrImmersiveOverlayKind)}`);
    syncXROperatingInstructionsAuthoredPanel(`operating-instructions-toggle:${String(xrImmersiveOverlayKind)}`);
    try {
        document.body.dataset.jamosXRFrontStageOverlayKind = String(xrImmersiveOverlayKind);
    }
    catch { }
    try {
        pass49OnXRVisibilityOrOverlayResume('overlay-toggle-operating-instructions-' + String(xrImmersiveOverlayKind));
    }
    catch { }
    pass69123WakeXRPresenters(['controls-media-presenter', 'panels-storage-presenter', 'authored-overlay-presenter-sync', 'guidance-presenter', 'ownership-readmodel-presenter'], 'overlay-state', `overlay-toggle-operating-instructions:${String(xrImmersiveOverlayKind)}`);
    pass69123ReconcilePresenterActivities('overlay-state', `overlay-toggle-operating-instructions:${String(xrImmersiveOverlayKind)}`);
}
function restoreNonImmersiveModeSafe(preferred) {
    try {
        resetXRImmersiveOverlayState();
    }
    catch { }
    // XR Transition Authority: restore directly to the captured browser source.
    // Do not bounce xr-browser-web through desktop/mobile web first; that double
    // mode transition is what can leave DOM shell presenters cached as restored
    // while their real nodes remain detached/inert.
    if (preferred === 'xr-browser-web') {
        if (hasExplicitXRBrowserHmdRuntimeEvidence()) {
            try {
                setXRBrowserWebUiActive();
            }
            catch { }
            return;
        }
        try {
            ensureDesktopWebXrInactive();
        }
        catch { }
        return;
    }
    try {
        ensureDesktopWebXrInactive();
    }
    catch { }
}
function removeForbiddenXRDomNow() {
    invalidateImmersiveDomCaches();
    for (const selector of XR_FORBIDDEN_SELECTORS) {
        let nodes = [];
        try {
            nodes = Array.from(document.querySelectorAll(selector));
        }
        catch { }
        for (const el of nodes) {
            try {
                el.remove();
            }
            catch { }
        }
    }
    try {
        const html = document.documentElement;
        html.classList.remove('a11y-large-text', 'a11y-extra-contrast', 'a11y-reduce-transparency', 'a11y-no-blur', 'accessibility-mode');
        html.style.removeProperty('--a11y-highlight-border');
        document.body.classList.remove('a11y-active');
    }
    catch { }
    try {
        window.__A11Y_HOVER_SPEECH__ = false;
    }
    catch { }
}
function startXRDomQuarantine() {
    stopXRDomQuarantine();
    removeForbiddenXRDomNow();
    try {
        xrDomQuarantineObserver = new MutationObserver((mutations) => {
            if (!xrModeGate.isXR())
                return;
            let foundForbidden = false;
            for (const mutation of mutations) {
                for (const node of Array.from(mutation.addedNodes)) {
                    if (!(node instanceof HTMLElement))
                        continue;
                    if (XR_FORBIDDEN_SELECTORS.some((selector) => {
                        try {
                            return node.matches?.(selector) || !!node.querySelector?.(selector);
                        }
                        catch {
                            return false;
                        }
                    })) {
                        foundForbidden = true;
                        break;
                    }
                }
                if (foundForbidden)
                    break;
            }
            if (foundForbidden)
                removeForbiddenXRDomNow();
        });
        xrDomQuarantineObserver.observe(document.body, { childList: true, subtree: true });
    }
    catch {
        xrDomQuarantineObserver = null;
    }
}
function stopXRDomQuarantine() {
    try {
        xrDomQuarantineObserver?.disconnect();
    }
    catch { }
    xrDomQuarantineObserver = null;
}
function isPotentiallyStuckHybridXRState() {
    let session = null;
    try {
        session = renderer.xr?.getSession?.() ?? null;
    }
    catch { }
    const mode = (() => { try {
        return String(xrModeGate.getMode());
    }
    catch {
        return 'web';
    } })();
    const gateXR = (() => { try {
        return !!xrModeGate.isXR();
    }
    catch {
        return false;
    } })();
    const domXR = (() => {
        try {
            return document.body.classList.contains('jamos-xr-active')
                || document.body.dataset.jamosOwnershipTransition === 'immersive-owned'
                || document.body.dataset.jamosDomOwner === 'immersive';
        }
        catch {
            return false;
        }
    })();
    return !session && (gateXR || mode === 'xr-vr' || mode === 'xr-ar' || domXR || xrSessionPhase === 'immersed');
}
function enforceNoHybridXRState() {
    if (!isPotentiallyStuckHybridXRState())
        return;
    // Pass 67.1: the watchdog is a detector/scheduler, not a second normal
    // browser-restore owner. It routes stuck hybrid state through the same
    // delayed recovery transaction used by JamOSXRAdapter.onEnd().
    try {
        recoverBrowserOwnersAfterImmersiveExit('hybrid-watchdog');
    }
    catch { }
}
function installXRHybridStateWatchdog() {
    if (xrHybridWatchdogInstalled)
        return;
    xrHybridWatchdogInstalled = true;
    const run = () => { try {
        enforceNoHybridXRState();
    }
    catch { } };
    try {
        document.addEventListener('visibilitychange', run, { passive: true });
    }
    catch { }
    try {
        window.addEventListener('focus', run, { passive: true });
    }
    catch { }
    try {
        window.addEventListener('pageshow', run, { passive: true });
    }
    catch { }
    try {
        window.addEventListener('jamos:xr-mode-change', run);
    }
    catch { }
    try {
        window.addEventListener('jamos:xr-session-phase-change', run);
    }
    catch { }
    try {
        window.addEventListener('jamos:xr-ownership-transition', run);
    }
    catch { }
}
installXRHybridStateWatchdog();
function getXRImmersiveOperatingInstructionsBody() {
    const routeLabel = String(route || 'home').toUpperCase();
    const layoutLabel = String(layout || 'rail').toUpperCase();
    const lines = [
        `ROUTE ${routeLabel} â€¢ LAYOUT ${layoutLabel}`,
        'Use XR rays to hover and select cards, controls, and media surfaces.',
        route === 'projects'
            ? 'Projects: open the folder with the folder button, then target sub-items or video surfaces directly.'
            : 'Select cards to focus section content without waking any DOM overlays.',
        route === 'settings'
            ? 'Settings: choose the OS Settings or Accessibility card to open the immersive panel.'
            : 'Use Settings / A11y to jump to the settings route while staying in immersive XR.',
        'Back returns home. Layout toggles between Grid and Rail. DOM help overlays stay blocked during immersive XR.',
    ];
    return lines.join('\n');
}
function getXRImmersiveOSSettingsBody() {
    return [
        `BLOOM ${bloom.enabled ? 'ON' : 'OFF'} â€¢ EXPOSURE ${Number(renderer.toneMappingExposure ?? 0).toFixed(2)}`,
        `LIQUID MASK ${railOpts.liquidMask ? 'ON' : 'OFF'} â€¢ CLOUDS ${cloudParams.enabled ? 'ON' : 'OFF'}`,
        `CURSOR ${cursorParams.visible ? 'ON' : 'OFF'} â€¢ RETRO SKIN ${cursorParams.skinEnabled ? 'ON' : 'OFF'}`,
        `WATER RIPPLE ${cursorParams.mouseRippleEnabled ? 'ON' : 'OFF'} â€¢ DOM UI ${isDomUiAllowed() ? 'ALLOWED' : 'BLOCKED'}`,
        'Browser-only settings overlays remain blocked while immersive XR is active.',
    ].join('\n');
}
function getXRImmersiveAccessibilityBody() {
    return [
        `ACCESSIBILITY MODE ${getNativeXRAccessibilityEnabled() ? 'ON' : 'OFF'} â€¢ UI SCALE ${Number(a11yState.base.uiScale ?? 1).toFixed(2)}`,
        `HIGH CONTRAST ${a11yState.expanded.highContrast ? 'ON' : 'OFF'} â€¢ LARGE TEXT ${a11yState.expanded.extraLargeText ? 'ON' : 'OFF'}`,
        `REDUCE FLASHING ${a11yState.expanded.reduceFlashing ? 'ON' : 'OFF'} â€¢ REDUCE PARTICLES ${a11yState.expanded.reduceParticles ? 'ON' : 'OFF'}`,
        `HOVER FOG ${a11yState.expanded.disableHoverFog ? 'OFF' : 'ON'} â€¢ BLOOM ${a11yState.expanded.disableBloom ? 'OFF' : 'ON'}`,
        'These controls stay immersive-side and do not reopen DOM overlays.',
    ].join('\n');
}
const XR_BACKDROP_RUNTIME_DEFAULTS = {
    visible: true,
    followStage: true,
    opacityMultiplier: 1.0,
};
const xrBackdropRuntime = { ...XR_BACKDROP_RUNTIME_DEFAULTS };
const xrBoxArtRuntime = {
    texture: null,
    route: "",
    label: "",
    opacity: 0,
    visible: false,
};
function setXRBoxArtRuntime(texture, label, opacity = 0) {
    xrBoxArtRuntime.texture = texture ?? null;
    xrBoxArtRuntime.route = String(route || "home");
    xrBoxArtRuntime.label = String(label || "");
    xrBoxArtRuntime.opacity = THREE.MathUtils.clamp(Number(opacity) || 0, 0, 1);
    xrBoxArtRuntime.visible = !!texture && xrBoxArtRuntime.opacity > 0.001;
}
function clearXRBoxArtRuntime(reason = 'clear-xr-box-art-runtime') {
    xrBoxArtRuntime.texture = null;
    xrBoxArtRuntime.route = String(route || "home");
    xrBoxArtRuntime.label = "";
    xrBoxArtRuntime.opacity = 0;
    xrBoxArtRuntime.visible = false;
    try {
        window.__JAMOS_XR_BOX_ART_RUNTIME_CLEAR_REASON__ = reason;
    }
    catch { }
}
const xrImmersiveControlDomSelectors = ["#layout-toggle", "#back-btn", "#a11y-btn", "#ops-btn", "#media-player-root", "#jamos-media-player", "#playlist-ui-root", "#playlist-root", "#player-root", "#ops-banner", "#help-overlay", "#tts-orb-overlay-host", "#tts-orb-overlay-canvas", ".jamos-tutorial-root", ".agent-panel", ".agent-tooltip", ".agent-dock", "[data-jamos-agent-presenter]", "[data-jamos-guidance-presenter]"];
const xrImmersiveControlDomDisplay = new Map();
const xrImmersivePausedDomMedia = new Map();
const xrSpatialPlaylistEvents = new XRSpatialPlaylistEventChannel();
let xrControlsMediaRuntime = null;
let xrSpatialPlaylistUIRuntime = null;
let xrMP3PlaylistElevationController = null;
let xrSectionIdentityTransformController = null;
let xrFrontStageAscensionAuthority = null;
let xrProjectsFrontStageAscensionController = null;
let xrStageFloorPresenter = null;
let xrSettingsAccessibilityPresenter = null;
let xrSettingsAccessibilityRequestGeneration = 0;
let xrSystemOverviewPresenter = null;
let xrSystemOverviewRequestGeneration = 0;
let xrOperatingInstructionsAuthoredPanelPresenter = null;
let xrContactWebSnapshotPresenter = null;
let xrContactWebSnapshotRequestGeneration = 0;
let xrContactLinkHintPresenter = null;
let xrContactLinkHintHoverSignature = '';
let xrContactLinkHintHoverReconcileQueued = false;
let xrExternalHandoffController = null;
let xrImmersiveSessionRevision = 0;
let xrAuthoredStaticControlsPresenter = null;
let xrSpatialBottomControlProjection = null;
let xrModeControlsSpotlightPoseSource = null;
let unsubscribeXRModeControlsSpotlightPoseSource = () => undefined;
let xrAuthoredWindowControlPresenter = null;
let xrIndexedBoxArtPresenter = null;
let xrPanelsStorageRuntime = null;
let xrSectionalDirective3DTextSystem = null;
let xrEnvironmentalModePanel = null;
let xrEnvironmentalModePanelSpawnCount = 0;
let xrEnvironmentalModePanelSessionStartedAt = 0;
let xrEnvironmentalModePanelSpawnedAt = 0;
let xrGuidanceRuntime = null;
const xrImmersivePanelDomSelectors = [
    ".settings-overlay",
    ".accessibility-overlay",
    "#settings-panel",
    "#settings-root",
    "#accessibility-panel",
    "#accessibility-root",
    "#system-overview-modal-root",
    "#system-overview-screen",
    "#system-overview-backdrop",
    ".system-overview-overlay",
    ".system-performance-monitor",
    ".css2d-renderer",
    ".css2d-label",
    ".dom-stack-storage",
    ".main-code-storage-donut",
    ".card-stack-storage",
    "[data-jamos-web-panel-owner]",
    "[data-jamos-css2d-storage]",
    "[data-jamos-system-overview]",
];
const xrImmersivePanelDomDisplay = new Map();
function suppressWebPanelDomForImmersive() {
    for (const selector of xrImmersivePanelDomSelectors) {
        const nodes = Array.from(document.querySelectorAll(selector));
        for (const el of nodes) {
            if (!xrImmersivePanelDomDisplay.has(el))
                xrImmersivePanelDomDisplay.set(el, el.style.display || "");
            if (!el.__jamosPass4PreviousPointerEvents)
                el.__jamosPass4PreviousPointerEvents = el.style.pointerEvents || "";
            if (!el.__jamosPass4PreviousInert)
                el.__jamosPass4PreviousInert = el.inert === true ? "true" : "false";
            el.style.display = "none";
            el.style.pointerEvents = "none";
            el.setAttribute("aria-hidden", "true");
            try {
                el.inert = true;
            }
            catch { }
            el.dataset.jamosImmersiveWebPanelSuppressed = "true";
        }
    }
}
function restoreWebPanelDomFromImmersive() {
    for (const [el, display] of xrImmersivePanelDomDisplay.entries()) {
        if (!el?.isConnected)
            continue;
        el.style.display = display;
        el.style.pointerEvents = String(el.__jamosPass4PreviousPointerEvents ?? "");
        el.removeAttribute("aria-hidden");
        try {
            el.inert = String(el.__jamosPass4PreviousInert ?? "false") === "true";
        }
        catch { }
        delete el.__jamosPass4PreviousPointerEvents;
        delete el.__jamosPass4PreviousInert;
        delete el.dataset.jamosImmersiveWebPanelSuppressed;
    }
    xrImmersivePanelDomDisplay.clear();
}
function suppressWebControlMediaDomForImmersive() {
    for (const selector of xrImmersiveControlDomSelectors) {
        const nodes = Array.from(document.querySelectorAll(selector));
        for (const el of nodes) {
            if (!el)
                continue;
            if (!xrImmersiveControlDomDisplay.has(el))
                xrImmersiveControlDomDisplay.set(el, el.style.display || '');
            if (!el.__jamosPass3PreviousPointerEvents)
                el.__jamosPass3PreviousPointerEvents = el.style.pointerEvents || '';
            if (!el.__jamosPass3PreviousInert)
                el.__jamosPass3PreviousInert = el.inert === true ? 'true' : 'false';
            el.style.display = 'none';
            el.style.pointerEvents = 'none';
            el.setAttribute('aria-hidden', 'true');
            try {
                el.inert = true;
            }
            catch { }
            el.dataset.jamosImmersiveWebControlSuppressed = 'true';
        }
    }
}
function restoreWebControlMediaDomFromImmersive() {
    for (const [el, display] of xrImmersiveControlDomDisplay.entries()) {
        if (!el?.isConnected)
            continue;
        el.style.display = display;
        el.style.pointerEvents = String(el.__jamosPass3PreviousPointerEvents ?? '');
        el.removeAttribute('aria-hidden');
        try {
            el.inert = String(el.__jamosPass3PreviousInert ?? 'false') === 'true';
        }
        catch { }
        delete el.__jamosPass3PreviousPointerEvents;
        delete el.__jamosPass3PreviousInert;
        delete el.dataset.jamosImmersiveWebControlSuppressed;
    }
    xrImmersiveControlDomDisplay.clear();
}
function pauseDomMediaElementsForImmersiveAudioOwnership(reason = 'immersive-entry') {
    const nodes = Array.from(document.querySelectorAll('audio,video'));
    for (const el of nodes) {
        if (!el || xrImmersivePausedDomMedia.has(el))
            continue;
        const wasPaused = !!el.paused;
        xrImmersivePausedDomMedia.set(el, {
            currentTime: Number.isFinite(el.currentTime) ? el.currentTime : 0,
            wasPaused,
            muted: !!el.muted,
            volume: Number.isFinite(el.volume) ? el.volume : 1,
        });
        try {
            el.pause();
        }
        catch { }
        try {
            el.dataset.jamosImmersiveAudioPaused = reason;
        }
        catch { }
    }
    try {
        console.info('[Pass56][AudioOwnership][PauseDomMedia]', { reason, count: xrImmersivePausedDomMedia.size });
    }
    catch { }
}
function restoreDomMediaElementsAfterImmersiveAudioOwnership(reason = 'immersive-exit') {
    for (const [el, state] of xrImmersivePausedDomMedia.entries()) {
        if (!el?.isConnected)
            continue;
        try {
            el.muted = state.muted;
        }
        catch { }
        try {
            el.volume = state.volume;
        }
        catch { }
        try {
            if (Number.isFinite(state.currentTime))
                el.currentTime = state.currentTime;
        }
        catch { }
        try {
            delete el.dataset.jamosImmersiveAudioPaused;
        }
        catch { }
        // Do not auto-play DOM media on return. Browser/xr-browser-web media
        // ownership is restored through MusicManager's transport snapshot so
        // there is never a second web media element racing the XR audio owner.
    }
    try {
        console.info('[Pass56][AudioOwnership][RestoreDomMedia]', { reason, count: xrImmersivePausedDomMedia.size });
    }
    catch { }
    xrImmersivePausedDomMedia.clear();
}
let xrProjectsSubsectionActiveKey = null;
const XR_PROJECTS_SUBSECTION_LABELS = Object.freeze({
    '3d-modeling': '3D Modeling',
    curriculum: 'Curriculum',
    unity: 'Unity',
    ux: 'UX',
});
const XR_PROJECTS_SUBSECTION_PROXY_VIDEO_URL = '/videos/jamos_proxy_project_video.mp4';
const XR_PROJECTS_SUBSECTION_PROXY_POSTER_URL = '/assets/xr/projects/posters/jamos_proxy_project_video_first_frame.png';
const XR_PROJECTS_SUBSECTION_PROXY_CARD_COUNT = 4;
function normalizeXRProjectsSubsectionKey(value) {
    const key = String(value ?? '').trim().toLowerCase().replace(/^projects\//, '').replace(/^projects-subsection-/, '');
    if (key === 'unity' || key === 'ux' || key === 'curriculum')
        return key;
    if (key === '3d' || key === '3d-modeling' || key === '3d_modeling' || key === 'modeling')
        return '3d-modeling';
    return null;
}
function buildXRProjectsSubsectionImmersiveItems(key) {
    const label = XR_PROJECTS_SUBSECTION_LABELS[key];
    const routeKey = `projects-subsection-${key}`;
    return Array.from({ length: XR_PROJECTS_SUBSECTION_PROXY_CARD_COUNT }, (_, index) => {
        const proxyNumber = index + 1;
        const projectId = `xr-projects-subsection-${key}-base-index-${index}-${key}-proxy-${index + 1}-card`;
        const description = `Proxy placeholder for a future ${label} project. Replace this card's media and copy when the real project is added.`;
        return {
            id: projectId,
            label: `${label} Proxy ${proxyNumber}`,
            sub: `Placeholder project ${proxyNumber} of ${XR_PROJECTS_SUBSECTION_PROXY_CARD_COUNT}`,
            desc: description,
            section: 'projects',
            mediaUrl: XR_PROJECTS_SUBSECTION_PROXY_POSTER_URL,
            mediaAspect: 16 / 9,
            video: {
                src: XR_PROJECTS_SUBSECTION_PROXY_VIDEO_URL,
                posterUrl: XR_PROJECTS_SUBSECTION_PROXY_POSTER_URL,
                aspect: 16 / 9,
                loop: true,
                muted: true,
                autoplay: false,
            },
            actions: [],
            payload: {
                route: routeKey,
                targetRoute: 'projects',
                index,
                projectIndex: index,
                projectId,
                kind: 'project-subsection',
                subsectionKey: key,
                proxy: true,
                proxyIndex: proxyNumber,
                supportsProjectVideo: true,
                supportsProjectFolder: true,
                videoSrc: XR_PROJECTS_SUBSECTION_PROXY_VIDEO_URL,
                posterSrc: XR_PROJECTS_SUBSECTION_PROXY_POSTER_URL,
                blackBoxText: description,
                folderCopy: {
                    header: [`${label} Proxy ${proxyNumber}`, 'Placeholder Project'],
                    body: [
                        `This ${label} subsection slot is ready for a future project.`,
                        'The shared proxy video remains active until a real project video is copied into this subsection.',
                        'Replace the media, title, summary, and folder details when the project is available.',
                    ],
                    footerLink: 'Project slot available',
                },
            },
        };
    });
}
const PASS69_88_TOP_LEVEL_XR_SECTIONS = new Set(['about', 'projects', 'skills', 'contact', 'settings']);
let pass6988InstalledBackSectionId = null;
let pass6988LastRouteReassertSignature = '';
let pass6988LastRouteReassertAt = 0;
let pass6988LastSpatialSectionSyncSignature = '';
let pass6988LastSpatialSectionSyncAt = 0;
let pass6988LastHomeSectionCommitSignature = '';
const pass6988NavigationAuthorityReport = {
    sectionOwnedPersistence: 'section-owned-card-setups-no-cross-section-card-reuse',
    homeCommitPolicy: 'home-hover-and-spotlight-never-load-section-selected-settled-card-commits',
    backButtonPolicy: 'home-has-no-back-non-home-section-entry-installs-section-scoped-mesh-proxy-clone',
    lastBackLifecycle: 'never',
    lastBackSection: null,
    lastRouteReassertSkipped: null,
    lastSpatialSyncSkipped: null,
    lastHomeCommitSignature: null,
};
// PASS69.98: Projects entry is now neighborhood-first/progressive.  Do not hold
// Home â†’ Projects hostage for the full old settle window before arming the
// spotlit card path; the rail itself continues streaming deferred authored
// roots after interaction becomes safe.
const PASS69_92_PROJECTS_ENTRY_MIN_SETTLE_MS = 120;
const PASS69_92_PROJECTS_ENTRY_MAX_FORCE_INTERACTIVE_MS = 650;
let pass6992ProjectsEntryPhase = 'inactive';
let pass6992ProjectsEntryStartedAt = 0;
let pass6992ProjectsEntryLastPhaseAt = 0;
let pass6992ProjectsEntryLastReason = 'not-started';
let pass6992ProjectsEntryInteractiveAt = 0;
let pass6992ProjectsEntryLastSyncReason = 'never';
let pass6992ProjectsEntryCardArrayReuseCount = 0;
let pass6992ProjectsEntrySubsectionIconDeferredCount = 0;
let pass6992ProjectsEntryRaycastDeferredCount = 0;
let pass6992ProjectsEntryFolderDeferredCount = 0;
let pass6992ProjectsEntryLastMoreCardIconReason = 'never';
let pass6992ProjectsEntryLastFolderGateReason = 'never';
let pass6992ProjectsEntryLastHomePreviewReason = 'never';
const pass6992ProjectsEntryReport = {
    pass: '69.98',
    authority: 'XR Projects predictable entry sequencing, raycast budgeting, and progressive authored-card binding optimization',
    sequence: [
        'route commit',
        'activate Projects section-owned card setup',
        'unstack/settle rail-grid transforms',
        'mark Projects interactive',
        'arm only the Projects spotlit/neighbor raycast target budget first',
        'wake only the spotlit/neighbor authored card roots first',
        'stream remaining Projects authored card roots incrementally after settle',
        'wake only spotlit media/doc/folder/dock authority',
        'defer subsection assets until More card intent',
        'defer hidden scaled folder until explicit folder interaction',
    ],
};
function pass6992NowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function pass6992IsProjectsRoute(value = route) {
    return String(value || '').toLowerCase().startsWith('projects');
}
function pass6992BeginProjectsEntry(reason = 'projects-entry') {
    const now = pass6992NowMs();
    pass6992ProjectsEntryPhase = 'route-committed';
    pass6992ProjectsEntryStartedAt = now;
    pass6992ProjectsEntryLastPhaseAt = now;
    pass6992ProjectsEntryInteractiveAt = 0;
    pass6992ProjectsEntryLastReason = reason;
    pass6992ProjectsEntryLastSyncReason = reason;
    try {
        document.body.dataset.jamosXRProjectsEntryPhase = pass6992ProjectsEntryPhase;
    }
    catch { }
    try {
        document.body.dataset.jamosXRProjectsEntryReason = reason;
    }
    catch { }
}
function pass6992SetProjectsEntryPhase(phase, reason = 'phase') {
    if (pass6992ProjectsEntryPhase === phase)
        return;
    pass6992ProjectsEntryPhase = phase;
    pass6992ProjectsEntryLastPhaseAt = pass6992NowMs();
    pass6992ProjectsEntryLastReason = reason;
    if (phase === 'interactive')
        pass6992ProjectsEntryInteractiveAt = pass6992ProjectsEntryLastPhaseAt;
    try {
        document.body.dataset.jamosXRProjectsEntryPhase = phase;
    }
    catch { }
    try {
        document.body.dataset.jamosXRProjectsEntryReason = reason;
    }
    catch { }
}
function pass6992IsProjectsInteractive() {
    if (!pass6992IsProjectsRoute(route))
        return false;
    return pass6992ProjectsEntryPhase === 'interactive';
}
function pass6992HasProjectsEntryPresenterWork() {
    // PASS69.115: Projects entry readiness is a staged presenter sequence, not a
    // side effect that can be starved by the PASS69.114 rail sleep gate. Keep the
    // rail presenter awake only while Projects has not yet reached its interactive
    // state, so dock/folder/video hit targets get armed deterministically.
    return pass6992IsProjectsRoute(route) && pass6992ProjectsEntryPhase !== 'interactive';
}
function pass6992SetProjectPresenterReadiness(ready, reason = 'projects-entry-readiness') {
    try {
        document.body.dataset.jamosXRProjectsInteractionReady = ready ? 'true' : 'false';
    }
    catch { }
    try {
        document.body.dataset.jamosXRProjectsInteractionReadyReason = reason;
    }
    catch { }
}
function pass6992UpdateProjectsEntryPhase(reason = 'update') {
    if (!pass6992IsProjectsRoute(route)) {
        if (pass6992ProjectsEntryPhase !== 'inactive') {
            pass6992SetProjectsEntryPhase('inactive', `${reason}:not-projects`);
            pass6992SetProjectPresenterReadiness(false, `${reason}:not-projects`);
        }
        return;
    }
    const now = pass6992NowMs();
    if (pass6992ProjectsEntryPhase === 'inactive')
        pass6992BeginProjectsEntry(`${reason}:implicit-projects-route`);
    if (pass6992ProjectsEntryPhase === 'route-committed')
        pass6992SetProjectsEntryPhase('cards-positioning', `${reason}:cards-positioning`);
    if (pass6992ProjectsEntryPhase === 'cards-positioning' && now - pass6992ProjectsEntryStartedAt >= 64) {
        pass6992SetProjectsEntryPhase('layout-settling', `${reason}:layout-settling`);
    }
    if (pass6992ProjectsEntryPhase === 'layout-settling') {
        const railSettled = (() => { try {
            return !!immersiveCardRailXR?.isSettledForInteraction?.();
        }
        catch {
            return false;
        } })();
        const elapsed = now - pass6992ProjectsEntryStartedAt;
        if ((railSettled && elapsed >= PASS69_92_PROJECTS_ENTRY_MIN_SETTLE_MS) || elapsed >= PASS69_92_PROJECTS_ENTRY_MAX_FORCE_INTERACTIVE_MS) {
            pass6992SetProjectsEntryPhase('interactive', `${reason}:${railSettled ? 'rail-settled' : 'force-after-budget'}`);
       ×Í¸ç­Ê×¬¢h­µçXÚÈBˆBˆ[ÙHYˆ
ˆOOH	Ü›Ú™XÝÉÈ	‰ˆ
Ù]Ý\œ™[”›Ú™XÝ›Û\”›ÛÝ

HÜ]X[›Ú™XÝšY[Ó[Ù[Þ\Ý[HÙ]Ý\œ™[”›Ú™XÝØÚÔ›ÛÝ

JJHÂˆžHÂˆ\ÜÍRYT›Ú™XÝÑ^Û\Ú]™T™\Ù[\œÊ	Ü›Ý]K[X]™K\›Ú™XÝËIÈ
ÈÝš[™ÊŠJNÂˆBˆØ]ÚÈBˆBˆËÈ\ÜÈMÎˆ[Z][\‹Ñ^]ÐÛX\”Ý[PØ\™ËÐÛX\”›Ú™XÝ›Û\œÂˆËÈXYÛ›ÜÝXÜÈÛˆ]™\žHXÝX[›Ý]H›Ý[™\žHÛÈ›Ý]KY^Û\Ú]š]BˆËÈ™YÜ™\ÜÚ[ÛœÈ\™H[[YYX][Hš\ÚX›H[ˆHÛÛœÛÛKˆ\ÙH\™BˆËÈ]™[Yš]™[ˆ
Û™HÙÈ\ˆ›Ý[™\žJK›Ý\‹Yœ˜[YKÛÈ^BˆËÈ›ÙXÙH›È[[YH›Ú\ÙK‚ˆYˆ
ˆOOH™]”›Ý]JHÂˆžHÂˆÛÛœÛÛKš[™›Ê	ÖÔ\ÜÍM×VÔ›Ý]SY™XÞXÛWVÑ^]IËÈœ›ÛNˆÝš[™Ê™]”›Ý]HÏÈ	Û[	ÊKÎˆÝš[™ÊˆÏÈ	Û[	ÊHJNÂˆÛÛœÛÛKš[™›Ê	ÖÔ\ÜÍM×VÔ›Ý]SY™XÞXÛWVÑ[\—IËÈœ›ÛNˆÝš[™Ê™]”›Ý]HÏÈ	Û[	ÊKÎˆÝš[™ÊˆÏÈ	Û[	ÊHJNÂˆYˆ
™]”›Ý]HOOH	Ü›Ú™XÝÉÈ	‰ˆˆOOH	Ü›Ú™XÝÉÊHÂˆÛÛœÛÛKš[™›Ê	ÖÔ\ÜÍM×VÔ›Ý]SY™XÞXÛWVÐÛX\”›Ú™XÝ›Û\œ×IËÈ™X\ÛÛŽˆ	Ü›Ý]KY^]\›Ú™XÝËIÈ
ÈÝš[™ÊŠHJNÂˆBˆYˆ
™]”›Ý]H	‰ˆ™]”›Ý]HOOHŠHÂˆÛÛœÛÛKš[™›Ê	ÖÔ\ÜÍM×VÔ›Ý]SY™XÞXÛWVÐÛX\”Ý[PØ\™×IËÂˆœ›ÛNˆÝš[™Ê™]”›Ý]JKˆÎˆÝš[™ÊŠKˆ[[Y\œÚ]™NˆH^“[ÙQØ]Kš\ÖËŠ
KˆJNÂˆBˆBˆØ]ÚÈBˆBˆËÈ\ÜÈLŽˆÚÚ[È^Û\Ú]š]KˆH‹[˜]]™HÚÚ[È˜XÚÙ›Ü˜XÚÜÂˆËÈHÙ[XÝYÚÝ™\™YÚÚ[ˆÚ[ˆX]š[™ÈHÚÚ[È›Ý]HBˆËÈÙ[XÝ[ÛˆÝ]H]\Ý™HÛX\™YÛÈ]Ù\Û‰Ý›YY[ÈBˆËÈ™^ÙXÝ[Û‹ˆ
ÚÚ[Ð˜XÚÙ›ÜœÙ][˜X›Y
˜[ÙJH\È[™XYBˆËÈØ[Yœ›ÛHHÙXÝ[Û‹]š\ÝX[È›Ý]HØ]H[Ù]Ú\™NÈ\ÂˆËÈ^XÚ]ÛX\ˆ\ÈHÞ[[Y]šXÈÛÝ[\œ\›ÜˆÙ[XÝ[Û‚ˆËÈÝ]KX]Ú[™ÈHØ\™˜Z[ÙXˆ™Z]š[Ü‹ŠBˆYˆ
ˆOOH	ÜÚÚ[ÉÈ	‰ˆÚÚ[Ð˜XÚÙ›Ü
HÂˆžHÂˆÚÚ[Ð˜XÚÙ›ÜœÙ]ÚÚ[Ý™\ËŠ[
NÂˆBˆØ]ÚÈBˆžHÂˆÚÚ[Ð˜XÚÙ›ÜœÙ]ÚÚ[Ù[XÝYËŠ[
NÂˆBˆØ]ÚÈBˆžHÂˆÛÛœÛÛKš[™›Ê	ÖÔ\ÜÍL—VÔÚÚ[ÐÛX[\IËÈ™X\ÛÛŽˆ	Ü›Ý]K[X]™K\ÚÚ[ËIÈ
ÈÝš[™ÊŠHJNÂˆBˆØ]ÚÈBˆBˆžHÂˆY\–”›Ý]PÚ[™ÙJÝš[™Ê™]”›Ý]HÏÈ	ÉÊKÝš[™ÊˆÏÈ	ÉÊK	Ü›Ý]KXÚ[™ÙKXY\‰ÊNÂˆBˆØ]ÚÈBˆYˆ
\ÜÍŽ’[[Y\œÚ]™T›Ý]T™\Ù[][ÛŠHÂˆ\ÜÍŽLLŒÕØZÙT›Ý]S^[Ý]Ý]J	Ü›Ý]KXÛÛ[Z]	Ë›Ý]N‰ÔÝš[™Ê™]”›Ý]HÏÈ	Û›Û™IÊ_KO‰ÔÝš[™ÊˆÏÈ	ÚÛYIÊ_X
NÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊ›Ý]N‰ÔÝš[™Ê™]”›Ý]HÏÈ	Û›Û™IÊ_KO‰ÔÝš[™ÊˆÏÈ	ÚÛYIÊ_X
NÂˆžHÂˆ\ÜÍŽ”™XÛÜ™œ›ÝÜÙ\”›Ý]TÚÚ\Y
‹	Ü›Ý]\‹[Û‹XÚ[™ÙKXœ›ÝÜÙ\‹\ÜÝ\›Ý]K\ÚYKYY™™XÝË\ÚÚ\Y	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ™\]Y\Ý\ÜÍŽLŒN[[Y\œÚ]™S˜]šYØ][ÛÛÛ[Z]
‹	Ü›Ý]\‹[Û‹XÚ[™ÙK\ÜÝ\›Ý]K\™X\ÜÙ\	ÊNÂˆBˆØ]ÚÈBˆËÈTÔÍŽKŒŒNˆÛYHÜÝXÛÛ[Z]™\Ù[][Ûˆ\È[›ÚÙYžHBˆËÈ]ÛZXÈ˜]šYØ][Ûˆ˜[œØXÝ[ÛˆY\ˆHÛYH˜Z[ÛÛ[Z]™]™\‚ˆËÈ™Y›Ü™H›Ý]\‹›Û”]Ú[™ÙH\È›Ú[™YHØ[YH\Ý[˜][Û‹‚ˆØ]™SØØ[

NÂˆBˆ[ÙHÂˆ\P˜XÚÙ›ÜÝ[J
NÂˆØ]™SØØ[

NÂˆ]\ÚXË›Û”›Ý]JŠNÂˆÛÛœÝ\HÚ[™ÝË›YYXT^Y\ŽÂˆYˆ
\	‰ˆ\[Ùˆ\œÙ]›Ý]HOOH	Ù[˜Ý[Û‰ÊBˆ\œÙ]›Ý]JŠNÂˆËÈ8¦!H’Vˆ™[[Ý™Y\XØ]H[Y[[™URKœÙ]š\ÚX›J\ÐX›Ý]
HØ[\™K‚ˆËÈZ[˜Z[›Ü”›Ý]JŠH[™XYHØ[È[Y[[™URKœÙ]š\ÚX›JˆOOH˜X›Ý]ŠBˆËÈ[™H™Y[™[ÙXÛÛ™Ø[Ø\È™\Ù][™ÈHŒK\Ý][Ûˆ[›ÂˆËÈ[š[X][Ûˆ
™KXÛÛ\Ú[™È[ˆ™K\ØÚY[[™ÈH[™›Û[Y[Ý]
K‚ˆ˜YÙQØÚË˜[š[X]UÔ›Ý]J›Ý]K˜[ÙJNÂˆ\]P˜XÚÙÜ›Ý[™š\ÝX[Ê
NÂˆ[œÝ\™TÙXÝ[Û•š\ÝX[Ñ›Ü”›Ý]JŠNÂˆÙ]œ›ÝÜÙ\”ØÙ[™P˜XÚÙÜ›Ý[™›Ü”›Ý]JÝš[™ÊŠJNÂˆØÝ[Y[˜›ÙKœÝ[K˜˜XÚÙÜ›Ý[™ÛÛÜˆH	ÉÎÂˆBˆJNÂˆ›Ý]\‹›Û”]Ú[™ÙOËŠ
Ü]‹\˜[\ÊHOˆÂˆYˆ
\ÜÍŽ’\Ò[[Y\œÚ]™T[[YS[ÙJ
JHÂˆÛÛœÝ\ØÜš\ÜˆH\ØÜšX™V”ÙXÝ[Û”›Ý]JÝš[™ÊÜ]ŠK‹\˜[\ÊNÂˆÛÛœÝÝXœÙXÝ[Û’Ù^HHˆOOH	Ü›Ú™XÝÉÂˆÈ›Ü›X[^™V”›Ú™XÝÔÝXœÙXÝ[Û’Ù^J\˜[\ÏËœÝX™\ŠBˆˆ[ÂˆžHÂˆÙ]”›Ú™XÝÔÝXœÙXÝ[ÛXÝ]™JÝXœÙXÝ[Û’Ù^K›Ý]\‹\]XÚ[™ÙN‰ÔÝš[™ÊÜ]Š_X
NÂˆBˆØ]ÚÈBˆžHÂˆ™\]Y\Ý\ÜÍŽLŒN[[Y\œÚ]™S˜]šYØ][ÛÛÛ[Z]
‹	Ü›Ý]\‹\]XÚ[™ÙKZ[[Y\œÚ]™K\›Ý]K\™\Ù[][Û‰Ë\ØÜš\ÜŠNÂˆBˆØ]ÚÈBˆžHÂˆ\ÜÍŽ”™XÛÜ™œ›ÝÜÙ\”›Ý]TÚÚ\Y
‹	Ü›Ý]\‹\]XÚ[™ÙKXœ›ÝÜÙ\‹\ÚYKYY™™XÝË\ÚÚ\Y	ÊNÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆÜ]OOHœÙ][™ÜÈˆ	‰ˆ×Ú\ÔÙ][™ÜÔ[™[Ü[“›ÝÊ
H	‰ˆÙ][™ÜÕRK˜ÛÜÙJœ™\XÙHŠNÂˆYˆ
ˆOOHœÙ][™ÜÈŠBˆ[œÝ\™TÞ\Ý[SÝ™\šY]ÓÝ™\›^J
NÂˆˆOOHœ›Ú™XÝÈˆ	‰ˆ™\Ù[œ›ÝÜÙ\”›Ú™XÝÔ]
\˜[\ÏËœÝX™\ŠNÂˆ™\]Y\ÝÙX”™\Ù[][ÛŠ
NÂˆžHÂˆ›\ÚÙX”ÙX\˜Ú[™[™Ô™\ÝÜ™JÜ]
NÂˆYˆ
™\ÛÛ™UÙX”ÙX\˜ÚXÝ]™T›Ý]J
HOOHŠBˆÙX”ÙX\˜ÚØ\™˜Z[Ë››ÝYžT›Ý]T™XYOËŠŠNÂˆ×ÜÞ[˜Ó[Øš[TÞ\Ý[SÝ™\šY]ÓÝ™\›^UZJ
NÂˆBˆØ]ÚÈBˆ™\]Y\Ý[š[X][Û‘œ˜[YJ

HOˆÈžHÂˆ×ÜÞ[˜Ó[Øš[TÞ\Ý[SÝ™\šY]ÓÝ™\›^UZJ
NÂˆBˆØ]ÚÈHJNÂˆJNÂˆ›Ý]HOOHœ›Ú™XÝÈˆ	‰ˆ™\Ù[œ›ÝÜÙ\”›Ú™XÝÔ]
›Ý]\‹œ\˜[\ÏËœÝX™\ŠNÂˆ\]P˜XÚÕš\ÚXš[]J
NÂˆXØÙ\ÜÚXš[]SX[˜YÙ\‹š[š]

NÂˆXØÙ\ÜÚXš[]SX[˜YÙ\‹˜]XÚ
ØÝ[Y[˜›ÙJNÂˆžHÂˆXØÙ\ÜÚXš[]SX[˜YÙ\‹œÙ]ÛT™\Ù[\”Ý\™\ÜÙY
“[ÙQØ]Kš\ÖŠ
JNÂˆBˆØ]ÚÈBˆÜÝ[žT›Ý]R[™\œÐ›Ý[™HYNÂˆBˆÛÛœÝ\HÚ[™ÝË›YYXT^Y\ŽÂˆYˆ
\	‰ˆ\[Ùˆ\œÙ]›Ý]HOOH	Ù[˜Ý[Û‰ÊBˆ\œÙ]›Ý]J›Ý]JNÂˆYˆ
Y›Z[™Ð˜YÙ\È	‰ˆ˜YÙR[YÊHÂˆYˆ
Y›Z[™Ð˜YÙ\ÊHÂˆ›Z[™Ð˜YÙ\ÈH™]È›Z[™Ð˜YÙTÞ\Ý[J˜YÙR[YÊNÂˆBˆËÈ\ÜÈŽKŒNNˆˆ›ÈÛ™Ù\ˆ\Ù\È]\ËÑÒQˆ˜YÙH\XÛ\ËˆBˆËÈ[[Y\œÚ]™H˜YÙHY[]H\ÈHÓˆ™\Ù[\‹ˆÙY\Hœ›ÝÜÙ\‚ˆËÈ›Z[™Ð˜YÙTÞ\Ý[HÙX‹[ÝÛ™YÛ›NÈÈ›ÝÜ™X]H›Z[™Ð˜YÙV”Þ\Ý[K‚ˆžHÂˆYˆ
›Z[™Ð˜YÙ\ÊBˆ[š\›Û›Y[Ü›Ý\˜Y
›Z[™Ð˜YÙ\Ëœ›ÛÝ
NÂˆBˆØ]ÚÈBˆYˆ
“[ÙQØ]Kš\ÖŠ
JHÂˆžHÂˆ›Z[™Ð˜YÙ\ÏËœ™[X\ÙSÝÛ™\œÚ\›Ü’[[Y\œÚ]™OËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆ›Z[™Ð˜YÙ\ÖË˜XØÙ\ÝÛ™\œÚ\›Ü’[[Y\œÚ]™OËŠÝš[™Ê“[ÙQØ]K™Ù][ÙJ
JJNÂˆBˆØ]ÚÈBˆBˆ[ÙHÂˆžHÂˆ›Z[™Ð˜YÙ\ÏËœÙ][[YS[ÙJ	ÙÛIÊNÂˆBˆØ]ÚÈBˆžHÂˆ›Z[™Ð˜YÙ\ÖËœ™[X\ÙSÝÛ™\œÚ\Ðœ›ÝÜÙ\ËŠ
NÂˆBˆØ]ÚÈBˆBˆBˆÛÛœÝÙÙÛPˆHÚ[™ÝËÙÙÛPŽÂˆYˆ
ÙÙÛPŠHÂˆÛÛœÝÝ\œ™[^[Ý]H^[Ý]ÂˆÛÛœÝX™[H
Ý\œ™[^[Ý]OOH™ÜšYŠHÈ”ÝÚ]ÚÈ˜Z[ˆˆ”ÝÚ]ÚÈÜšYŽÂˆÙÙÛP‹^ÛÛ[HX™[ÂˆÙÙÛP‹œÙ]]šX]J˜\šXK[X™[‹X™[
NÂˆÙÙÛP‹›Û˜ÛXÚÈH
JHOˆÂˆKœ™]™[Y˜][

NÂˆKœÝÜ›ÜYØ][ÛŠ
NÂˆÙžœ^TÙ[XÝ

NÂˆÙ]^[Ý]

^[Ý]OOH™ÜšYŠHÈœ˜Z[ˆˆ™ÜšYŠNÂˆNÂˆÙÙÛP‹œ™[[Ý™P]šX]J™\ØX›YŠNÂˆBˆØÝ[Y[™ØÝ[Y[[[Y[™]\Ù]š˜[[ÜÑ[žRYHœ™XYHŽÂˆžHÂˆÚ[™ÝË™\Ü]Ú]™[
™]ÈÝ\ÝÛQ]™[
š˜[[ÜÎ›XZ[‹\ØÙ[™K\™XYHŠJNÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝË™\Ü]Ú]™[
™]ÈÝ\ÝÛQ]™[
š˜[[ÜÎœÙXÝ[Û‹Y[\ˆ‹È]Z[ˆÈÙXÝ[ÛŽˆÝš[™Ê›Ý]HÏÈˆŠKYˆÝš[™Ê›Ý]HÏÈˆŠHHJJNÂˆBˆØ]ÚÈBˆËÈ\ÜÈˆš\œÝ][YH›ÛÝÝ˜\ÙˆH™\Ù[\ˆÝÛ™\œÚ\™YÚ\ÝžK‚ˆËÈ\È™YÚ\Ý\œÈÛ›ÝÛˆÓH™\Ù[\ˆ[[Y[È
˜XÚËX‹^[Ý]]ÙÙÛKˆËÈLL^KX‹ÜËX‹YYXK\^Y\‹^[\Ý]ZK]ÜšX[›ÛÝ]ËŠBˆËÈ[™\Y\ÈHÛÜœ™XÝÓK\Ý\Ü[œÚ[ÛˆÝ]H›ÜˆHÝ\œ™[[ÙK‚ˆžHÂˆ\T\ÜÍÝÛ™\œÚ\›ÜÝ\œ™[[ÙJ	ÛXZ[‹\ØÙ[™K\™XYIÊNÂˆBˆØ]ÚÈBˆËÈ\ÜÈNˆ[œÝ[]]][Û“ØœÙ\™\ˆÛÈ[˜[ZXØ[K[[Ý[YÓBˆËÈ™\Ù[\œÈÙ]Ø]YÚ[™Ý\Ü[™YÚ]Ý]™\]Z\š[™È[ˆ^XÚ]ˆËÈ™KX\HØ[ˆ\ÈÛÜÙ\ÈH“TÈ^Y\ˆÈ^[\ÝRHÈLL^BˆËÈÈÜÈ]Ûˆ›YYÈ›ÝYÚÚ[ˆHXYÙ]œ›ÝÜÙ\ˆ^Y\ˆ\ÂˆËÈ[Y\ˆÛK‚ˆžHÂˆ[œÝ\™T\ÜÍ]]][Û“ØœÙ\™\’[œÝ[Y

NÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝË—×ÒSSÔ×ÔTÔÍWÖ—ÔÒSÔ‘Q”‘TÒ×ÈH
™X\ÛÛˆH	ÛX[X[	ÊHOˆÂˆYˆ
XØ[”[“]]][™ÑXYÐÛÛ[X[™
	Ù›Ü˜ÙTÚ[™Yœ™\Ú	ÊJBˆ™]\›ˆ˜[ÙNÂˆ\ÜÍSÛ–•š\ÚXš[]SÜ“Ý™\›^T™\Ý[YJÝš[™Ê™X\ÛÛŠJNÂˆ™]\›ˆYNÂˆNÂˆÚ[™ÝË—×ÒSSÔ×ÔTÔÍWÖ—ÔÒSÑPQÓ“ÔÕPÔ××ÈH
™X\ÛÛˆH	ÛX[X[	ÊHOˆÛÛXÝ”Ú[™[™\‘XYÛ›ÜÝXÜÊÝš[™Ê™X\ÛÛŠJNÂˆÚ[™ÝË—×ÒSSÔ×ÔTÔÍWÐÓÔÑWÔ“Ò‘PÕÑVÓTÒU‘W×ÈH
™X\ÛÛˆH	ÛX[X[	ÊHOˆÂˆYˆ
XØ[”[“]]][™ÑXYÐÛÛ[X[™
	ØÛÜÙT›Ú™XÝ^Û\Ú]™IÊJBˆ™]\›ˆ˜[ÙNÂˆÛÜÙT›Ú™XÝ^Û\Ú]™T™\Ù[\œÊÝš[™Ê™X\ÛÛŠJNÂˆ™]\›ˆYNÂˆNÂˆBˆØ]ÚÈBˆ[œÝ\™SXZ[“ÛÜÝ\Y

NÂˆYˆ
\Ñ]™[Ü\‘XYÑØÚÕš\ÚX›J
JHÂˆ™\]Y\Ý[š[X][Û‘œ˜[YJ

HOˆÞ[˜ÑXYÑØÚÓ^[Ý]
YJJNÂˆBˆYˆ
\ÜÝ[žUš\ÚXš[]U˜[œÜÜ›Ý[™
HÂˆØÝ[Y[˜Y]™[\Ý[™\Šš\ÚXš[]XÚ[™ÙH‹

HOˆÂˆÞ[˜ÕÐ[™]\ÚXÕš\ÚXš[]U˜[œÜÜ
HYØÝ[Y[šY[‹›XZ[‹]š\ÚXš[]HŠNÂˆYˆ
YØÝ[Y[šY[ŠHÂˆžHÂˆ\ÜÍSÛ–•š\ÚXš[]SÜ“Ý™\›^T™\Ý[YJ	ÙØÝ[Y[]š\ÚXš[]K\™\Ý[YIÊNÂˆBˆØ]ÚÈBˆBˆJNÂˆÚ[™ÝË˜Y]™[\Ý[™\ŠœYÙZYH‹

HOˆÂˆÞ[˜ÕÐ[™]\ÚXÕš\ÚXš[]U˜[œÜÜ
YK›XZ[‹\YÙZYHŠNÂˆJNÂˆÚ[™ÝË˜Y]™[\Ý[™\ŠœYÙ\ÚÝÈ‹

HOˆÂˆÞ[˜ÕÐ[™]\ÚXÕš\ÚXš[]U˜[œÜÜ
˜[ÙK›XZ[‹\YÙ\ÚÝÈŠNÂˆJNÂˆÜÝ[žUš\ÚXš[]U˜[œÜÜ›Ý[™HYNÂˆBˆNÂˆÛÛœÝ[š]X[Ù[ÛÛYPÝ\œÛÜ›ÛÝÛH


HOˆÂˆYˆ
\ÚÝ[›ÛÝ
Bˆ™]\›ˆ˜[ÙNÂˆÛÛœÝ™XYRÙ^HHš˜[[Ü×Ü™XYWÜÙ\ÜÚ[Û—ÝŒHŽÂˆÛÛœÝÙ\ÜÚ[Û”™XYHH


HOˆÈžHÂˆ™]\›ˆÙ\ÜÚ[Û”ÝÜ˜YÙK™Ù]][J™XYRÙ^JHOOHŒHŽÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
NÂˆÛÛœÝ[™XYT™XYHHQU—Ñ“ÔÑWÔ‘P“ÓÕ	‰ˆ
™]ÈT“ÙX\˜Ú\˜[\ÊÚ[™ÝË›ØØ][Û‹œÙX\˜Ú
Kš\Êœ™XYHŠHÙ\ÜÚ[Û”™XYJNÂˆ™]\›ˆX[™XYT™XYNÂˆJJ
NÂˆÙ[ÛÛYPÝ\œÛÜ›ÛÝÛXÝ]™HH[š]X[Ù[ÛÛYPÝ\œÛÜ›ÛÝÛÂˆXYÛšYžZ[™ÑÛ\ÜÔÜÝ›ÛÝ™XYHHZ[š]X[Ù[ÛÛYPÝ\œÛÜ›ÛÝÛÂˆYˆ
[š]X[Ù[ÛÛYPÝ\œÛÜ›ÛÝÛ
BˆÙ[ÛÛYPÝ\œÛÜ”™]™X[™\]Y\ÝYH˜[ÙNÂˆÝ\œÛÜ”Þ\Ý[HH™]È˜[SÔÐÝ\œÛÜŠÂˆ›ÛÝˆÂˆY™\”ÚÚ[”™[ØYˆÙ[ÛÛYPÝ\œÛÜ›ÛÝÛXÝ]™KˆÝ\š\ÚX›NˆÝ\œÛÜ”\˜[\Ëš\ÚX›H	‰ˆ]Ù[ÛÛYPÝ\œÛÜ›ÛÝÛXÝ]™KˆÝ\[\˜XÝ]™Nˆ]Ù[ÛÛYPÝ\œÛÜ›ÛÝÛXÝ]™KˆKˆÚÚ[ŽˆÂˆ[˜X›YˆÝ\œÛÜ”\˜[\ËœÚÚ[‘[˜X›Y	‰ˆJÝ\œÛÜ”\˜[\Ë›XYÛšYšY\‘[˜X›Y	‰ˆØ[•\ÙSXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜŠ
JKˆ\ÜÙ]ÎˆÝ\œÛÜ”\˜[\Ë˜\ÜÙ]ËˆÚ^™\ÎˆÂˆ\œ›ÝÎˆÝ\œÛÜ”\˜[\ËœÚ^™P\œ›ÝËˆ[™ˆÝ\œÛÜ”\˜[\ËœÚ^™R[™ˆÜ˜XŽˆÝ\œÛÜ”\˜[\ËœÚ^™QÜ˜X‚ˆBˆBˆJNÂˆËÈÈ›ÝZ[HXYÛšYžZ[™ËYÛ\ÜÈÝ\œÛÜˆ\š[™ÈH›ÛÝÝÙ[ÛÛYHÙ\]Y[˜ÙK‚ˆËÈ]\ÈÜ™X]Y^š[HÛ›HY\ˆHÙ[ÛÛYHÝ\œÛÜˆ™]™X[]\ÈÛÛ\]Y‚ˆYˆ
Ù[ÛÛYPÝ\œÛÜ”™]™X[™\]Y\ÝY
Bˆ™]™X[Ù[ÛÛYPÝ\œÛÜY\”Ù\]Y[˜ÙJ
NÂˆ[ÙBˆ\UÙ[ÛÛYPÝ\œÛÜ›ÛÝÝ]J
NÂˆÞ[˜ÓXYÛšYžZ[™ÑÛ\ÜÓÝÛ™\œÚ\
YJNÂˆÛÛœÝ^[\Ý˜XÚÜÈH›Ü›X[^™S]\ÚXÕ˜XÚÐØ][ÙÊ\œ˜^Kš\Ð\œ˜^J]]Õ˜XÚÜÊHÈ]]Õ˜XÚÜÈˆ×JK›X\

[™^
HOˆ
Âˆ]NˆÝš[™Ê]HÏÈ•PÒÈŠKˆÜ˜ÎˆÝš[™ÊœÜ˜ÈÏÈˆŠKˆÛÛ™ÒYˆ™\ÛÛ™S]\ÚXÕ˜XÚÔÛÛ™ÒY
[™^
KˆJJK™š[\ŠOˆH]œÜ˜ÊNÂˆÙžœÙ][˜X›Y
]Y[Ô\˜[\Ë™[˜X›Y
NÂˆÙžœÙ]›Û[YJ]Y[Ô\˜[\Ë›Û[YJNÂˆ]\ÚXËœÙ]ÛÝ\˜Ù\ÊSPÒ×ÓUTÒPÊNÂˆ]\ÚXËœÙ]ÛÝ\˜Ù\ÊY˜][ÏË˜]Y[ÏË›]\ÚXÊNÂˆËÈ™Y™\ˆHÙ[™\˜]Y]]È^[\Ý›ÜˆHTÈ^Y\ˆ
È^[\ÝRK‚ˆYˆ
^[\Ý˜XÚÜË›[™Ýˆ
HÂˆ]\ÚXËœÙ]ÛÝ\˜Ù\ÊÈ^[\Ýˆ^[\Ý˜XÚÜÈJNÂˆBˆ]\ÚXË˜\U›Û[YJ
NÂˆËÈ8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ ˆËÈ“ÓÕÑTUQSÑHÑÒPÂˆËÈ8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ ˆYˆ
ÚÝ[›ÛÝ
HÂˆÛÛœÝÑTÔÒSÓ—Ô‘PQWÒÑVHHš˜[[Ü×Ü™XYWÜÙ\ÜÚ[Û—ÝŒHŽÂˆÛÛœÝÙ\ÜÚ[Û”™XYHH


HOˆÈžHÂˆ™]\›ˆÙ\ÜÚ[Û”ÝÜ˜YÙK™Ù]][JÑTÔÒSÓ—Ô‘PQWÒÑVJHOOHŒHŽÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
NÂˆÛÛœÝ\Ô™XYHHQU—Ñ“ÔÑWÔ‘P“ÓÕ	‰ˆ
™]ÈT“ÙX\˜Ú\˜[\ÊÚ[™ÝË›ØØ][Û‹œÙX\˜Ú
Kš\Êœ™XYHŠHÙ\ÜÚ[Û”™XYJNÂˆYˆ
Z\Ô™XYJHÂˆÙ]Ù[ÛÛYPÝ\œÛÜ›ÛÝÛ
YJNÂˆËÈÙY\HTÈ^Y\ˆ\™\]\ÙYÛˆHÙ[ÛÛYHØÜ™Y[ˆ[[ˆËÈH™X[›ÛÝÙ\]Y[˜ÙH\Èš[š\ÚY‚ˆ]\ÚXË˜\›P›ÛÝ™\Ý[YQØ]J
NÂˆËÈKˆšYÈ˜[™Èˆ[˜Ý[Û‚ˆÛÛœÝÝ\]™\ž][™ÈH

HOˆÂˆžHÂˆÙ\ÜÚ[Û”ÝÜ˜YÙKœÙ]][JÑTÔÒSÓ—Ô‘PQWÒÑVKŒHŠNÂˆBˆØ]ÚÈBˆYˆ
\[ÙˆÚ[™ÝË˜›ÛÝš\ÈOOH	Ý[™Yš[™Y	ÊBˆÚ[™ÝË˜›ÛÝš\ËœÝ\

NÂˆžHÂˆ]\ÚXË››ÝU\Ù\]Y[ÑÙ\Ý\™J	Ø›ÛÝ\Ý\	ÊNÂˆBˆØ]ÚÈBˆ]\ÚXËœ^P›ÛÝÙ\]Y[˜ÙJ
NÂˆØ\›TÜÝ[žP\ÜÙ]Ê
Bˆ[Š

HOˆÂˆXÝ]˜]TÜÝ[žPÛÜ™J
NÂˆ™]™X[^Y\[™^[\Ý

NÂˆ[›ØÚÓXYÛšYžZ[™ÑÛ\ÜÔÜÝ›ÛÝ

NÂˆJBˆ˜Ø]Ú

\œŠHOˆÂˆÛÛœÛÛK™\œ›ÜŠ–ÜÜÝY[žWHØ\›KØXÝ]˜]H˜Z[Y\š[™È›ÛÝ‹\œŠNÂˆJNÂˆNÂˆËÈ‹ˆÙÚ[ˆØÜ™Y[‚ˆYˆ
\[ÙˆÚ[™ÝË˜›ÛÝš\ÈOOH	Ý[™Yš[™Y	ÊHÂˆÚ[™ÝË˜›ÛÝš\ËœÚÝÒ[\˜XÝ[Û”›Û\
Ý\]™\ž][™ÊNÂˆBˆ[ÙHÂˆÙ]Ù[ÛÛYPÝ\œÛÜ›ÛÝÛ
˜[ÙJNÂˆÝ\]™\ž][™Ê
NÂˆBˆBˆ[ÙHÂˆÙ]Ù[ÛÛYPÝ\œÛÜ›ÛÝÛ
˜[ÙJNÂˆËÈËˆ™Yœ™\ÚÛˆÛYBˆ]\ÚXË˜ÛX\›ÛÝ™\Ý[YQØ]J
NÂˆÙ][Y[Ý]


HOˆÂˆžHÂˆÙ\ÜÚ[Û”ÝÜ˜YÙKœÙ]][JÑTÔÒSÓ—Ô‘PQWÒÑVKŒHŠNÂˆBˆØ]ÚÈBˆYˆ
Ú[™ÝË˜›ÛÝš\ÊBˆÚ[™ÝË˜›ÛÝš\Ë™˜YSÝ]

NÂˆ]\ÚXËœ™\Ý[YP™Ê
NÂˆØ\›TÜÝ[žP\ÜÙ]Ê
Bˆ[Š

HOˆÂˆXÝ]˜]TÜÝ[žPÛÜ™J
NÂˆ™]™X[^Y\[™^[\Ý

NÂˆ[›ØÚÓXYÛšYžZ[™ÑÛ\ÜÔÜÝ›ÛÝ

NÂˆJBˆ˜Ø]Ú

\œŠHOˆÂˆÛÛœÛÛK™\œ›ÜŠ–ÜÜÝY[žWH™Yœ™\ÚZÛYHXÝ]˜][Ûˆ˜Z[Y‹\œŠNÂˆJNÂˆKL
NÂˆBˆBˆ[ÙHÂˆËÈˆ™Yœ™\ÚÛˆ[›™\ˆYÙ\È
X›Ý]›Ú™XÝË]ËŠBˆ]\ÚXË˜ÛX\›ÛÝ™\Ý[YQØ]J
NÂˆYˆ
Ú[™ÝË˜›ÛÝš\ÊBˆÚ[™ÝË˜›ÛÝš\Ë™˜YSÝ]

NÂˆ]\ÚXË›Û”›Ý]J›Ý]\‹œ›Ý]JNÂˆØ\›TÜÝ[žP\ÜÙ]Ê
Bˆ[Š

HOˆÂˆXÝ]˜]TÜÝ[žPÛÜ™J
NÂˆ™]™X[^Y\[™^[\Ý

NÂˆ[›ØÚÓXYÛšYžZ[™ÑÛ\ÜÔÜÝ›ÛÝ

NÂˆJBˆ˜Ø]Ú

\œŠHOˆÂˆÛÛœÛÛK™\œ›ÜŠ–ÜÜÝY[žWH[›™\‹\›Ý]HXÝ]˜][Ûˆ˜Z[Y‹\œŠNÂˆJNÂˆBˆYˆ
ÚÝ[›ÛÝ
HÂˆÛÛœÝ™]Õ\›H™]ÈT“
Ú[™ÝË›ØØ][Û‹š™YŠNÂˆ™]Õ\›œÙX\˜Ú\˜[\ËœÙ]
œ™XYH‹ŒHŠNÂˆÚ[™ÝËš\ÝÜžKœ™\XÙTÝ]JßKˆ‹™]Õ\›
NÂˆBˆJJ
K˜Ø]Ú

\œŠHOˆÂˆÛÛœÛÛK™\œ›ÜŠ“ÓÕÔ’UPÐSRST‘Nˆ‹\œŠNÂˆÛÛœÝÝ\Z[ˆHØÝ[Y[™Ù][[Y[žRY
˜›XÚËXÝ\Z[ˆŠNÂˆYˆ
Ý\Z[ŠBˆÝ\Z[‹œÝ[K™\Ü^HH	Û›Û™IÎÂˆJNÂŸJJ
NÂ‹ÊˆÙ[™™YÚ[Ûˆ
‹Â‹ÊˆÙ[™™YÚ[Ûˆ›ÛÝ
‹Â‹ÊˆÜ™YÚ[ÛˆXÚÈ
\ÚÝÜÓ[Øš[HÛÜ
H
‹Â˜ÛÛœÝ\H™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ\ˆH™]È‘QK•™XÝÜŒÊ
NÈËÈ^˜H™]\ÙH™XÂ˜ÛÛœÝ\ÈH™]È‘QK•™XÝÜŒÊ
NÈËÈÜ˜ˆ[˜ÚÜˆØÜ˜]Ú˜ÛÛœÝ\™ÈH™]È‘QK•™XÝÜŒÊ
NÈËÈ›Ú™XÝYÜ˜ˆØÜ˜]Ú˜ÛÛœÝ\ØØ[HH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ\]X]H™]È‘QK”]X]\›š[ÛŠ
NÂ™[˜Ý[Ûˆ×ÙÙ]ÛÛÜ™[˜]Ü“Ü˜•\™Ù]

HÂˆYˆ
W×Ý\™Ù]ÛÛÜ™[˜]ÜŠBˆ™]\›ˆ[ÂˆžHÂˆ™]\›ˆ×Ý\™Ù]ÛÛÜ™[˜]Ü‹™Ù]™\ÛÛ™YÜ˜•\™Ù]

NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆBŸB‹ËÈ8¦!HT‘ŽˆÚ\ÝYØÜ˜]Ú™XÝÜœÈ›Üˆ×ÙÙ]Ü\˜][™Ò[œÝXÝ[ÛœÒXY\“Ü˜•\™Ù]8 $È™\›È\‹Yœ˜[YH[ØÂ˜ÛÛœÝÛÜÓÜ˜•ÛÜ›H™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝÛÜÓÜ˜‘\ˆH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝÛÜÓÜ˜”ÜÈH™]È‘QK•™XÝÜŒÊ
NÂ‹ËÈ8¦!HT‘ŽˆØXÚHÓHÛÚÝ\È›ÜˆÜ\˜][™È[œÝXÝ[ÛœÈÝ™\›^H
Ø[Y]™\žHœ˜[YJB›]ÛÜÓÝ™\›^Q[Â›]ÛÜÒXY\‘[Â›]ÛÜÓÝ™\›^QÛPØXÚUXÚÈHÂ™[˜Ý[Ûˆ×ÙÙ]Ü\˜][™Ò[œÝXÝ[ÛœÒXY\“Ü˜•\™Ù]

HÂˆžHÂˆËÈ8¦!HT‘Žˆ™K\™\ÛÛ™HÓH™YœÈÛ›H]™\žHŒÌˆœ˜[Y\È8 $È[[Y[È\™HÝX›BˆYˆ

ÛÜÓÝ™\›^QÛPØXÚUXÚÊÊÈ	ˆÌJHOOHÛÜÓÝ™\›^Q[OOH[™Yš[™Y
HÂˆÛÜÓÝ™\›^Q[HØÝ[Y[™Ù][[Y[žRY
š˜[[ÜË[Ü\˜][™ËZ[œÝXÝ[ÛœÈŠNÂˆÛÜÒXY\‘[BˆØÝ[Y[™Ù][[Y[žRY
š˜[[ÜË[Ü\˜][™ËZ[œÝXÝ[ÛœËZXY\ˆŠHˆØÝ[Y[™Ù][[Y[žRY
š˜[[ÜË[Ü\˜][™ËZ[œÝXÝ[ÛœË]]HŠNÂˆBˆYˆ
WÛÜÓÝ™\›^Q[
Bˆ™]\›ˆ[ÂˆËÈ8¦!HT‘Žˆ˜\Ý\][›[™HÝ[HÚXÚÈ™Y›Ü™H^[œÚ]™HÙ]ÛÛ\]YÝ[BˆÛÛœÝÜÈHÛÜÓÝ™\›^Q[œÝ[NÂˆYˆ
ÜË™\Ü^HOOH››Û™HˆÜËš\ÚXš[]HOOHšY[ˆŠBˆ™]\›ˆ[ÂˆÛÛœÝ[›[™SÜHÜË›ÜXÚ]NÂˆYˆ
[›[™SÜOOHˆˆ	‰ˆ[X™\Š[›[™SÜ
HHŒJBˆ™]\›ˆ[ÂˆYˆ
[›[™SÜOOHˆŠHÂˆÛÛœÝÜÈHÚ[™ÝË™Ù]ÛÛ\]YÝ[JÛÜÓÝ™\›^Q[
NÂˆYˆ
ÜË™\Ü^HOOH››Û™HˆÜËš\ÚXš[]HOOHšY[ˆˆ[X™\ŠÜË›ÜXÚ]HŒŠHHŒJBˆ™]\›ˆ[ÂˆBˆYˆ
WÛÜÒXY\‘[
Bˆ™]\›ˆ[ÂˆÛÛœÝ™XÝHÛÜÒXY\‘[™Ù]›Ý[™[™ÐÛY[™XÝ

NÂˆYˆ
J™XÝÚYˆ	‰ˆ™XÝšZYÚˆ
JBˆ™]\›ˆ[ÂˆÛÛœÝžH

™XÝ›Y
È™XÝÚY
ˆJHÈX]›X^
KÚ[™ÝËš[›™\•ÚY
JH
ˆˆHNÂˆÛÛœÝžHHJ

™XÝÜ
ÈX]›Z[Š™XÝšZYÚ
ˆK
JHÈX]›X^
KÚ[™ÝËš[›™\’ZYÚ
JH
ˆˆHJNÂˆËÈ8¦!HT‘Žˆ™]\ÙHÚ\ÝYØÜ˜]Ú™XÝÜœÈ[œÝXYÙˆ[ØØ][™È™]ÈÛ™\ÈXXÚœ˜[YBˆÛÜÓÜ˜•ÛÜ›œÙ]
žžKŒ
K[œ›Ú™XÝ
Ø[Y\˜JNÂˆÛÜÓÜ˜‘\‹˜ÛÜJÛÜÓÜ˜•ÛÜ›
KœÝXŠØ[Y\˜KœÜÚ][ÛŠK››Ü›X[^™J
NÂˆÛÛœÝ\ÝH\Ó[Øš[HÈKŒˆKŒMŽÂˆÛÜÓÜ˜”ÜË˜ÛÜJØ[Y\˜KœÜÚ][ÛŠK˜YØØ[Y™XÝÜŠÛÜÓÜ˜‘\‹\Ý
NÂˆ™]\›ˆÈÜÎˆÛÜÓÜ˜”ÜË˜Y]\Ó][ˆ\Ó[Øš[HÈŽHˆŽM‹™\Ù]ˆœ[™[ZXY\ˆˆNÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆBŸB‹ËÈ8¦!HT‘ŽˆÚ\ÝYØÜ˜]Ú™XÝÜˆ›Üˆ×Ü™\ÛÛ™SÜ˜[˜ÚÜ‘œ›ÛPÛÛÜ™[˜]Ü•\™Ù]˜ÛÛœÝØÛÛÜ™Ü˜”ØÜ˜]ÚH™]È‘QK•™XÝÜŒÊ
NÂ™[˜Ý[Ûˆ×Ü™\ÛÛ™SÜ˜[˜ÚÜ‘œ›ÛPÛÛÜ™[˜]Ü•\™Ù]
\™Ù]
HÂˆYˆ
]\™Ù]
Bˆ™]\›ˆ[ÂˆËÈ[Y[[™Hš\œÝ
Ù[X[XÈOˆ[\ˆ›ÝšY\œÊBˆYˆ
[Y[[™LÑ	‰ˆ
\™Ù]šÚ[™OOH[Y[[™KY[žHˆ\™Ù]šÚ[™OOH[Y[[™K^YX\‹\[ŠJHÂˆžHÂˆYˆ
\™Ù]šÚ[™OOH[Y[[™KY[žHˆ	‰ˆ[X™\‹š\Ñš[š]J\™Ù]™[žR[™^
JHÂˆÛÛœÝHH[Y[[™LÑ™Ù][žSÜ˜[˜ÚÜËŠ\™Ù]™[žR[™^Ø[Y\˜JNÂˆÛÛœÝHOËœÜÚ][ÛˆÏÈOËÛÜ›ÏÈNÂˆYˆ
	‰ˆ[X™\‹š\Ñš[š]Jž
H	‰ˆ[X™\‹š\Ñš[š]JžJH	‰ˆ[X™\‹š\Ñš[š]JžŠJHÂˆËÈ8¦!HT‘Žˆ™]\ÙHØÜ˜]Ú™XÝÜ‚ˆØÛÛÜ™Ü˜”ØÜ˜]ÚœÙ]
žžKžŠNÂˆ™]\›ˆÈÜÎˆØÛÛÜ™Ü˜”ØÜ˜]Ú˜Y]\Ó][ˆ[X™\‹š\Ñš[š]JOËœØØ[S][\Y\ŠHÈKœØØ[S][\Y\ˆˆKŒ™\Ù]ˆ[Y[[™KY[žHˆNÂˆBˆBˆYˆ
\™Ù]šÚ[™OOH[Y[[™K^YX\‹\[ˆ	‰ˆ\™Ù]žYX\ˆOH[
HÂˆÛÛœÝHH[Y[[™LÑ™Ù]YX\“Ü˜[˜ÚÜËŠ\™Ù]žYX\‹Ø[Y\˜JNÂˆÛÛœÝHOËœÜÚ][ÛˆÏÈOËÛÜ›ÏÈNÂˆYˆ
	‰ˆ[X™\‹š\Ñš[š]Jž
H	‰ˆ[X™\‹š\Ñš[š]JžJH	‰ˆ[X™\‹š\Ñš[š]JžŠJHÂˆØÛÛÜ™Ü˜”ØÜ˜]ÚœÙ]
žžKžŠNÂˆ™]\›ˆÈÜÎˆØÛÛÜ™Ü˜”ØÜ˜]Ú˜Y]\Ó][ˆ[X™\‹š\Ñš[š]JOËœØØ[S][\Y\ŠHÈKœØØ[S][\Y\ˆˆŽK™\Ù]ˆ[Y[[™K^YX\ˆˆNÂˆBˆBˆBˆØ]ÚÈBˆBˆËÈ^XÚ]Ø\™\™Ù]œ›ÛHX[X[ØYÙ[ÕÈÙ[X[XÈ\™Ù][™ÂˆYˆ
˜Z[	‰ˆ\™Ù]šÚ[™OOH˜Ø\™ˆ	‰ˆ[X™\‹š\Ñš[š]J\™Ù]˜Ø\™[™^
JHÂˆžHÂˆËÈ™Y™\ˆØ\™˜Z[	ÜÈYXØ]YÜ˜ˆ[˜ÚÜˆ[\ˆ
ÙY\È˜Z[X›Ý™HÈÜšY™[ÝÈÚ]ÛÜœ™XÝÚ^š[™ÊK‚ˆYˆ
\[Ùˆ˜Z[™Ù]Ü˜[˜ÚÜ‘›Ü’[™^OOH™[˜Ý[ÛˆŠHÂˆËÈ8¦!HT‘Žˆ™]\ÙHØÜ˜]Ú™XÝÜˆ[œÝXYÙˆ™]È‘QK•™XÝÜŒÊ
Bˆ˜Z[™Ù]Ü˜[˜ÚÜ‘›Ü’[™^
\™Ù]˜Ø\™[™^Ø[Y\˜KØÛÛÜ™Ü˜”ØÜ˜]ÚÈ[ÙNˆ˜]]ÈˆJNÂˆ™]\›ˆÈÜÎˆØÛÛÜ™Ü˜”ØÜ˜]Ú˜Y]\Ó][ˆKŒ™\Ù]ˆ^[Ý]OOH™ÜšYˆÈ™ÜšYˆˆœ˜Z[ˆNÂˆBˆËÈ˜[˜XÚÎˆ\š]™Hœ›ÛH[™Hœ˜[YH\Ú[™È[‹ZZYÚÛÈHÜ˜ˆÛX\œÈHØ\™‚ˆÛÛœÝœ˜[YHH˜Z[™Ù]Ø\™[™Qœ˜[YQ›Ü’[™^ËŠ\™Ù]˜Ø\™[™^Ø[Y\˜JNÂˆYˆ
œ˜[YOË˜Ù[\ˆ	‰ˆœ˜[YOË\	‰ˆœ˜[YOË››Ü›X[	‰ˆ[X™\‹š\Ñš[š]Jœ˜[YOËš
JHÂˆÛÛœÝÚYÛˆH
\Ó[Øš[H^[Ý]OOH™ÜšYŠHÈHˆLNÈËÈ[Øš[H[Ø^\ÈX›Ý™HØ\™È\ÚÝÜÜšY™[ÝÂˆÛÛœÝHX]›X^
ŒK[X™\Šœ˜[YKš
JNÂˆÛÛœÝ[’H
ˆNÂˆÛÛœÝYH‘QK“X]][Ë˜Û[\

ˆŒNŒLŒÍ
NÂˆÛÛœÝ”YH‘QK“X]][Ë˜Û[\

ˆŒ‹Œ‹ŒLŠNÂˆËÈ8¦!HT‘Žˆ™]\ÙHØÜ˜]Ú™XÝÜ‚ˆØÛÛÜ™Ü˜”ØÜ˜]ÚœÙ]
œ˜[YK˜Ù[\‹žœ˜[YK˜Ù[\‹žKœ˜[YK˜Ù[\‹žŠBˆ˜YØØ[Y™XÝÜŠœ˜[YK\ÚYÛˆ
ˆ
[’
ÈY
JBˆ˜YØØ[Y™XÝÜŠœ˜[YK››Ü›X[”Y
NÂˆ™]\›ˆÈÜÎˆØÛÛÜ™Ü˜”ØÜ˜]Ú˜Y]\Ó][ˆKŒ™\Ù]ˆ^[Ý]OOH™ÜšYˆÈ™ÜšYˆˆœ˜Z[ˆNÂˆBˆÛÛœÝHœ˜[YOË˜Ù[\ŽÂˆYˆ
	‰ˆ[X™\‹š\Ñš[š]Jž
H	‰ˆ[X™\‹š\Ñš[š]JžJH	‰ˆ[X™\‹š\Ñš[š]JžŠJHÂˆØÛÛÜ™Ü˜”ØÜ˜]ÚœÙ]
žžKžŠNÂˆ™]\›ˆÈÜÎˆØÛÛÜ™Ü˜”ØÜ˜]Ú˜Y]\Ó][ˆKŒ™\Ù]ˆ^[Ý]OOH™ÜšYˆÈ™ÜšYˆˆœ˜Z[ˆNÂˆBˆBˆØ]ÚÈBˆBˆ™]\›ˆ[ÂŸB™[˜Ý[Ûˆ×Ü™\ÛÛ™V™[š]Ü˜•\™Ù]
[™^
HÂˆYˆ
\˜Z[\˜Z[Ëš\Ö™[š]^[™YËŠ
JBˆ™]\›ˆ[ÂˆžHÂˆÛÛœÝœ˜[YHH
\[Ùˆ˜Z[™Ù]Ø\™[™Qœ˜[YQ›Ü’[™^OOH™[˜Ý[ÛˆŠBˆÈ˜Z[™Ù]Ø\™[™Qœ˜[YQ›Ü’[™^
[™^Ø[Y\˜JBˆˆ[ÂˆYˆ
Yœ˜[YHYœ˜[YK˜Ù[\ˆYœ˜[YK\Yœ˜[YK››Ü›X[S[X™\‹š\Ñš[š]Jœ˜[YKš
JBˆ™]\›ˆ[ÂˆÛÛœÝÝ\ÝÛS][HX]›X^
KŒ[X™\Š˜Z[Ë™Ù]™[š]Ý\ÝÛTØØ[S][ËŠ
HÏÈKŒ
JNÂˆÛÛœÝY˜][][HX]›X^
ŒK[X™\Š˜Z[Ë™Ù]™[š]Y˜][ØØ[S][ËŠ
HÏÈKŒ
JNÂˆÛÛœÝ™\Ú^™T˜][ÈH‘QK“X]][Ë˜Û[\

Ý\ÝÛS][HKŒ
HÈŒJNÂˆÛÛœÝš]˜][ÈH‘QK“X]][Ë˜Û[\
Y˜][][È‹ŒKJNÂˆÛÛœÝ[’HX]›X^
ŒKœ˜[YKš
ˆJNÂˆËÈ™[š][ÙH™YYÈHÜ˜ˆÙX]YYÚ\ˆÈHØ\™[ˆH›Ü›X[˜Z[[˜ÚÜ‹‚ˆÛÛœÝYÙTYH‘QK“X]][Ë›\œ
‘QK“X]][Ë˜Û[\
œ˜[YKš
ˆŒŒ‹ŒŒŒŠK‘QK“X]][Ë˜Û[\
œ˜[YKš
ˆŒLŒŒN
K™\Ú^™T˜][ÊNÂˆÛÛœÝ›Ü›X[YH‘QK“X]][Ë›\œ
‘QK“X]][Ë˜Û[\
œ˜[YKš
ˆŒÌŒNŒ
K‘QK“X]][Ë˜Û[\
œ˜[YKš
ˆŒM‹ŒLŒŒŠK™\Ú^™T˜][ÊNÂˆ\Ë˜ÛÜJœ˜[YK˜Ù[\ŠBˆ˜YØØ[Y™XÝÜŠœ˜[YK\[’
ÈYÙTY
Bˆ˜YØØ[Y™XÝÜŠœ˜[YK››Ü›X[›Ü›X[Y
NÂˆËÈÚ[ˆHX^[Z^™YØ\™\›ØXÚ\ÈHÜÙˆHYÙKX\ÙHHÜ˜ˆÝÛØ\™ˆËÈÛÈ]Ý^\ÈØÚÙY\ÝX›Ý™HHØ\™[œÝXYÙˆ›YY[™ÈÙ™‹\ØÜ™Y[‹‚ˆ\™Ë˜ÛÜJ\ÊKœ›Ú™XÝ
Ø[Y\˜JNÂˆÛÛœÝÜÛÙ[Z]HÍÂˆYˆ
[X™\‹š\Ñš[š]J\™ËžJH	‰ˆ\™ËžHˆÜÛÙ[Z]
HÂˆÛÛœÝÝ™\™›ÝÕH‘QK“X]][Ë˜Û[\

\™ËžHHÜÛÙ[Z]
HÈŒJNÂˆ\Ë˜YØØ[Y™XÝÜŠœ˜[YK\Yœ˜[YKš
ˆ‘QK“X]][Ë›\œ
ŒKŒNÝ™\™›ÝÕ
JNÂˆBˆÛÛœÝ˜Y]\Ó][H‘QK“X]][Ë˜Û[\
‘QK“X]][Ë›\œ
‹M‹š]˜][ÊHH
™\Ú^™T˜][È
ˆŒL
K‹ŠNÂˆÛÛœÝÝ™\›^T\ÚH‘QK“X]][Ë˜Û[\
‘QK“X]][Ë›\œ
ŒM‹ŒL™\Ú^™T˜][ÊKŒŒŒ
NÂˆ™]\›ˆÂˆËÈ8¦!HT‘Žˆ™]\›ˆÚ\ÝYØÜ˜]Ú™XÈ\™XÝH
Ø[\ˆ™XYÈ™Y›Ü™H™^XÚÈÝ™\Üš]\ÊBˆÜÎˆ\Ëˆ˜Y]\Ó][ˆ™\Ù]ˆž™[š]XØ\™‹ˆÝ™\›^T\ÚˆNÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆBŸB™[˜Ý[Ûˆ™[™\•ÓÜ˜“Ý™\›^J
HÂˆÛÛœÝ[[Y\œÚ]™HHH^“[ÙQØ]OËš\Ò[[Y\œÚ]™VËŠ
NÂˆÛÛœÝ•Ú[”Ý\™\ÜÈHHJ“[ÙQØ]OËš\ÖËŠ
H	‰ˆ×ÝÓÜ˜’[[Y\œÚ]™UÚ[]XÚY
NÂˆÛÛœÝÚÝ[™[™\ˆHZ[[Y\œÚ]™H	‰ˆ^•Ú[”Ý\™\ÜÈ	‰ˆ
Ñ[™\™ÞKš\ÐXÝ]™J
HHJÓÜ˜Ë›Øš™XÝÙËš\ÚX›JHHW×ÙÙ]Ü\˜][™Ò[œÝXÝ[ÛœÒXY\“Ü˜•\™Ù]

JNÂˆYˆ
\ÚÝ[™[™\ŠHÂˆYˆ
×ÛÜ˜“Ý™\›^UØ\ÐXÝ]™JHÂˆžHÂˆÜ˜“Ý™\›^RÜÝœÝ[K™\Ü^HH	Û›Û™IÎÂˆBˆØ]ÚÈBˆžHÂˆÜ˜”™[™\™\‹˜ÛX\Š
NÂˆBˆØ]ÚÈBˆ×ÛÜ˜“Ý™\›^UØ\ÐXÝ]™HH˜[ÙNÂˆBˆ™]\›ŽÂˆBˆžHÂˆ×ÛÜ˜“Ý™\›^UØ\ÐXÝ]™HHYNÂˆÜ˜“Ý™\›^RÜÝœÝ[K™\Ü^HH	Ø›ØÚÉÎÂˆÞ[˜ÕÓÜ˜“Ý™\›^PØ[˜\Ð›Ý[™Ê˜[ÙJNÂˆÜ˜”™[™\™\‹˜ÛX\Š
NÂˆÜ˜”™[™\™\‹œ™[™\ŠÜ˜”ØÙ[™KØ[Y\˜JNÂˆBˆØ]ÚÈBŸB‹ËÈ8¦!HT‘Žˆ[\ˆÈ\HÓÜ˜ˆš\ÝX[Ý]H\Ú[™ÈØXÚYY]Ù™YœÈ
[[Z[˜]\ÈÈ\[ÙˆÚXÚÜÈ\ˆØ[Ú]JB™[˜Ý[ÛˆØ\SÜ˜•š\ÝX[Ý]J™\Ù]ØØ[S][Ý™\›^T\Ú
HÂˆYˆ
ÝÓÜ˜”Ù]™\Ù]	‰ˆ™\Ù]
HÂˆžHÂˆÝÓÜ˜”Ù]™\Ù]
™\Ù]
NÂˆBˆØ]ÚÈBˆBˆYˆ
ÝÓÜ˜”Ù]ØØ[S][
HÂˆžHÂˆÝÓÜ˜”Ù]ØØ[S][
ØØ[S][
NÂˆBˆØ]ÚÈBˆBˆYˆ
ÝÓÜ˜”Ù]Ý™\›^T\Ú
HÂˆžHÂˆÝÓÜ˜”Ù]Ý™\›^T\Ú
Ý™\›^T\Ú
NÂˆBˆØ]ÚÈBˆBŸB™[˜Ý[Ûˆ\]UÓÜ˜Š
HÂˆÑ[™\™ÞK\]J
NÂˆÛÛœÝ×Ú[œÝXÝ[ÛœÒXY\•\™Ù]H×ÙÙ]Ü\˜][™Ò[œÝXÝ[ÛœÒXY\“Ü˜•\™Ù]

NÂˆYˆ
×Ú[œÝXÝ[ÛœÒXY\•\™Ù]	‰ˆ
Ñ[™\™ÞKš\ÐXÝ]™J
HHJÓÜ˜Ë›Øš™XÝÙËš\ÚX›JJJHÂˆžHÂˆÓÜ˜‹œÙ]\™Ù]ÛÜ›ÜÚ][ÛŠ×Ú[œÝXÝ[ÛœÒXY\•\™Ù]œÜÊNÂˆØ\SÜ˜•š\ÝX[Ý]J×Ú[œÝXÝ[ÛœÒXY\•\™Ù]œ™\Ù][X™\Š×Ú[œÝXÝ[ÛœÒXY\•\™Ù]œ˜Y]\Ó][
KŒŠNÂˆBˆØ]ÚÈBˆÓÜ˜‹œÙ]XÝ]™JÑ[™\™ÞKš\ÐXÝ]™J
JNÂˆÓÜ˜‹\]JØ[Y\˜KÑ[™\™ÞK˜˜[™ÊNÂˆ™]\›ŽÂˆBˆYˆ
\˜Z[
HÂˆÓÜ˜‹œÙ]XÝ]™J˜[ÙJNÂˆÓÜ˜‹\]JØ[Y\˜KÑ[™\™ÞK˜˜[™ÊNÂˆ™]\›ŽÂˆBˆ]×Ý\ÙY^XÚ]\™Ù]H˜[ÙNÂˆžHÂˆÛÛœÝ^XÚ]\™Ù]H×Ü™\ÛÛ™SÜ˜[˜ÚÜ‘œ›ÛPÛÛÜ™[˜]Ü•\™Ù]
×ÙÙ]ÛÛÜ™[˜]Ü“Ü˜•\™Ù]

JNÂˆYˆ
^XÚ]\™Ù]ËœÜÊHÂˆÓÜ˜‹œÙ]\™Ù]ÛÜ›ÜÚ][ÛŠ^XÚ]\™Ù]œÜÊNÂˆØ\SÜ˜•š\ÝX[Ý]J^XÚ]\™Ù]œ™\Ù][X™\‹š\Ñš[š]J^XÚ]\™Ù]œ˜Y]\Ó][
HÈ[X™\Š^XÚ]\™Ù]œ˜Y]\Ó][
HˆKŒŒŠNÂˆ×Ý\ÙY^XÚ]\™Ù]HYNÂˆBˆBˆØ]ÚÈBˆËÈXÚÈHÜÝYÚ[™^Ø\™˜Z[\ÈÝ\œ™[HÜÚ[™ËÚYÚYÚ[™Ë‚ˆËÈ
[ˆÜšY[ÙK˜Z[š[™^\È[[[Û˜[HXÛÝ\YÛÈÙH]\Ý›Ý\ÙH]ŠBˆÛÛœÝYH
\[Ùˆ˜Z[™Ù]ÜÝYÚ[™^OOH™[˜Ý[ÛˆŠBˆÈ˜Z[™Ù]ÜÝYÚ[™^

Bˆˆ


HOˆÂˆÛÛœÝ˜]Ò[™^H˜Z[š[™^Âˆ™]\›ˆ[X™\‹š\Ñš[š]J˜]Ò[™^
HÈX]›X^
X]œ›Ý[™
˜]Ò[™^
JHˆÂˆJJ
NÂˆYˆ
W×Ý\ÙY^XÚ]\™Ù]
HÂˆžHÂˆÛÛœÝ™[š]\™Ù]H×Ü™\ÛÛ™V™[š]Ü˜•\™Ù]
Y
NÂˆYˆ
™[š]\™Ù]ËœÜÊHÂˆÓÜ˜‹œÙ]\™Ù]ÛÜ›ÜÚ][ÛŠ™[š]\™Ù]œÜÊNÂˆØ\SÜ˜•š\ÝX[Ý]J™[š]\™Ù]œ™\Ù][X™\Š™[š]\™Ù]œ˜Y]\Ó][
K[X™\Š™[š]\™Ù]›Ý™\›^T\Ú
JNÂˆBˆ[ÙHYˆ
\[Ùˆ˜Z[™Ù]Ü˜[˜ÚÜ‘›Ü’[™^OOH™[˜Ý[ÛˆŠHÂˆËÈ™\Ý]ˆØ\™˜Z[ÛÛ\]\ÈHÝX›H[˜ÚÜˆ]ÛX\œÈHØ\™Ý\™˜XÙK‚ˆ˜Z[™Ù]Ü˜[˜ÚÜ‘›Ü’[™^
YØ[Y\˜K\‹È[ÙNˆ
\Ó[Øš[HÈ›Ý™\ˆˆˆ

^[Ý]OOH™ÜšYŠHÈ[™\ˆˆˆ›Ý™\ˆŠJHJNÂˆÓÜ˜‹œÙ]\™Ù]ÛÜ›ÜÚ][ÛŠ\ŠNÂˆØ\SÜ˜•š\ÝX[Ý]J^[Ý]OOH™ÜšYˆÈ™ÜšYˆˆœ˜Z[‹KŒŒŠNÂˆBˆ[ÙHÂˆËÈ˜[˜XÚÎˆÛÛ\]Hœ›ÛHHØ\™[™Hœ˜[YH\Ú[™È[‹ZZYÚ‚ˆÛÛœÝ[™HH
\[Ùˆ˜Z[™Ù]Ø\™[™Qœ˜[YQ›Ü’[™^OOH™[˜Ý[ÛˆŠBˆÈ˜Z[™Ù]Ø\™[™Qœ˜[YQ›Ü’[™^
YØ[Y\˜JBˆˆ[ÂˆYˆ
[™H	‰ˆ[™K˜Ù[\ˆ	‰ˆ[™K››Ü›X[	‰ˆ[™K\	‰ˆ[X™\‹š\Ñš[š]J[™Kš
JHÂˆÛÛœÝÚYÛˆH
\Ó[Øš[H^[Ý]OOH™ÜšYŠHÈHˆLNÈËÈ[Øš[H[Ø^\ÈX›Ý™HØ\™È\ÚÝÜÜšY™[ÝÂˆÛÛœÝHX]›X^
ŒK[X™\Š[™Kš
JNÂˆÛÛœÝ[’H
ˆNÂˆÛÛœÝYH‘QK“X]][Ë˜Û[\

ˆŒNŒLŒÍ
NÂˆÛÛœÝØ\H‘QK“X]][Ë˜Û[\

ˆŒ‹Œ‹ŒLŠNÂˆ\‹˜ÛÜJ[™K˜Ù[\ŠBˆ˜YØØ[Y™XÝÜŠ[™K\ÚYÛˆ
ˆ
[’
ÈY
JBˆ˜YØØ[Y™XÝÜŠ[™K››Ü›X[Ø\
NÂˆÓÜ˜‹œÙ]\™Ù]ÛÜ›ÜÚ][ÛŠ\ŠNÂˆØ\SÜ˜•š\ÝX[Ý]J^[Ý]OOH™ÜšYˆÈ™ÜšYˆˆœ˜Z[‹KŒŒŠNÂˆBˆ[ÙHYˆ
^[Ý]OOH™ÜšYˆ	‰ˆ\[Ùˆ˜Z[™Ù][™\[˜ÚÜ‘›Ü’[™^OOH™[˜Ý[ÛˆŠHÂˆËÈÜšY[Û›HØY™]H]‚ˆ˜Z[™Ù][™\[˜ÚÜ‘›Ü’[™^
Y\‹ŒJNÂˆÓÜ˜‹œÙ]\™Ù]ÛÜ›ÜÚ][ÛŠ\ŠNÂˆØ\SÜ˜•š\ÝX[Ý]J™ÜšY‹KŒŒŠNÂˆBˆBˆBˆØ]ÚÈBˆBˆÓÜ˜‹œÙ]XÝ]™JÑ[™\™ÞKš\ÐXÝ]™J
JNÂˆÓÜ˜‹\]JØ[Y\˜KÑ[™\™ÞK˜˜[™ÊNÂŸB™[˜Ý[ÛˆÞ[˜Ö™[š]›Ü™YÜ›Ý[™™[™\”]

HÂˆÞ[˜Ö™[š]Ý™\›^PØ[˜\Ð›Ý[™Ê
NÂˆÛÛœÝ™^[™^H˜Z[	‰‚ˆ]šY[Ó[Ù[Þ\Ý[OËš\ÓÜ[ˆ	‰‚ˆ\[Ùˆ˜Z[™Ù]›Ü™YÜ›Ý[™Ý™\›^PØ\™[™^OOH™[˜Ý[Ûˆ‚ˆÈ[X™\Š˜Z[™Ù]›Ü™YÜ›Ý[™Ý™\›^PØ\™[™^

JBˆˆ
˜Z[	‰‚ˆ]šY[Ó[Ù[Þ\Ý[OËš\ÓÜ[ˆ	‰‚ˆ\[Ùˆ˜Z[™Ù]™[š]^[™Y[™^OOH™[˜Ý[Ûˆ‚ˆÈ[X™\Š˜Z[™Ù]™[š]^[™Y[™^

JBˆˆLJNÂˆÛÛœÝ˜[Y™^H[X™\‹š\Ñš[š]J™^[™^
H	‰ˆ™^[™^HÈ
™^[™^
HˆLNÂˆYˆ
×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^OOH˜[Y™^
HÂˆYˆ
˜Z[	‰ˆ×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^H
HÂˆžHÂˆ˜Z[œ™\ÝÜ™PØ\™Y˜][^Y\ËŠ×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^
NÂˆBˆØ]ÚÈBˆBˆ×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^H˜[Y™^ÂˆYˆ
˜Z[	‰ˆ×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^H
HÂˆžHÂˆ˜Z[œÙ]Ø\™^Û\Ú]™S^Y\ËŠ×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^‘S’UÑ“Ô‘QÔ“ÕS‘ÓVQTŠNÂˆBˆØ]ÚÈBˆBˆBˆÛÛœÝÜ˜Z]›Ü™YÜ›Ý[™H˜Z[Ë™Ù]Ü˜Z]›Ùš[OËŠ
HOH[	‰ˆ˜[Y™^HÂˆÛÛœÝ›ÛÝHØÝ[Y[™ØÝ[Y[[[Y[Âˆ›ÛÝš\Ð]šX]J™]KZ˜[[ÜË\Ü˜Z]XØ\™Y›Ü™YÜ›Ý[™ŠHOOHÜ˜Z]›Ü™YÜ›Ý[™ˆ	‰ˆ›ÛÝÙÙÛP]šX]J™]KZ˜[[ÜË\Ü˜Z]XØ\™Y›Ü™YÜ›Ý[™‹Ü˜Z]›Ü™YÜ›Ý[™
NÂˆ™[š]Ý™\›^RÜÝœÝ[K™\Ü^HH×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^HÈ˜›ØÚÈˆˆ››Û™HŽÂˆÛÛœÝ[Øš[Q^[™YÝ™\›^HH×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^H	‰ˆ×Ú\Ó[Øš[UšY]ÜÜ›Ü“Ý™\›^UZJ
NÂˆ™[š]Ý™\›^RÜÝœÝ[Kž’[™^H
×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^H	‰ˆ
^[Ý]OOH™ÜšYˆ[Øš[Q^[™YÝ™\›^JJHÈŒLMHˆˆŽLHŽÂŸB™[˜Ý[Ûˆ×ØØ[”™[™\•ÙXÛÛ\ÜÙ\“›ÝÊ™X\ÛÛŠHÂˆžHÂˆYˆ
™[™\™\ËžËš\Ô™\Ù[[™ÊBˆ™]\›ˆ˜[ÙNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
“[ÙQØ]OËš\Ò[[Y\œÚ]™VËŠ
JBˆ™]\›ˆ˜[ÙNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
Ù]˜[SÔÐXÝ]™T™[™\]]Üš]J
HOOH	ÝÙX‰ÊBˆ™]\›ˆ˜[ÙNÂˆBˆØ]ÚÈBˆžHÂˆÛÛœÝ\ÙHHÙ]”Ù\ÜÚ[Û”\ÙJ
NÂˆYˆ
\ÙHOOH	Ù[žIÈ\ÙHOOH	Ú[[Y\œÙY	È\ÙHOOH	Ù^]	ÊBˆ™]\›ˆ˜[ÙNÂˆBˆØ]ÚÈBˆ™]\›ˆYNÂŸB™[˜Ý[Ûˆ×ÜÝ\™\ÜÖ™[š]›Ü™YÜ›Ý[™™[™\‘›Ü–Š™X\ÛÛŠHÂˆYˆ
×Þ™[š]Ý™\›^UØ\ÐXÝ]™JHÂˆžHÂˆ™[š]Ý™\›^RÜÝœÝ[K™\Ü^HH	Û›Û™IÎÂˆBˆØ]ÚÈBˆžHÂˆ™[š]Ý™\›^T™[™\™\‹˜ÛX\Š
NÂˆBˆØ]ÚÈBˆ×Þ™[š]Ý™\›^UØ\ÐXÝ]™HH˜[ÙNÂˆBŸB™[˜Ý[Ûˆ™[™\“XZ[[™™[š]›Ü™YÜ›Ý[™

HÂˆËÈ\ÜÈŽKŒLŽˆ\™™[™\‹X]]Üš]HÝX\™ˆHÙXˆÛÛ\ÜÙ\ˆ]\Ý™]™\‚ˆËÈ™[™\ˆ\š[™È[[Y\œÚ]™K‹Y[žKÜˆ‹Y^]Ú[™ÝÜËˆ\ÜÈŽKŒLHÙ\\˜]YˆËÈÙX”ØÙ[™KÞ”ØÙ[™K]\Èœ˜[˜ÚÛÝ[Ý[˜]ÈHÙXˆÚ[YˆØ[YˆËÈžHHÝ[Hœ›ÝÜÙ\ˆXÚÈÚ[H[[Y\œÚ]™Kˆ]\È™XÚ\Ù[HHœ›Þ™[‹]ÙX‚ˆËÈXZØYÙHÛ\ÜÈ\È\ÜÈÛÜÙ\Ë‚ˆYˆ
W×ØØ[”™[™\•ÙXÛÛ\ÜÙ\“›ÝÊ	Ü™[™\‹[XZ[‹X[™^™[š]Y›Ü™YÜ›Ý[™	ÊJHÂˆ×ÜÝ\™\ÜÖ™[š]›Ü™YÜ›Ý[™™[™\‘›Ü–Š	Ü™[™\‹[XZ[‹X[™^™[š]Y›Ü™YÜ›Ý[™	ÊNÂˆ™]\›ŽÂˆBˆÞ[˜Ö™[š]›Ü™YÜ›Ý[™™[™\”]

NÂˆÛÛœÝ™]“X\ÚÈHØ[Y\˜K›^Y\œË›X\ÚÎÂˆØ[Y\˜K›^Y\œË™\ØX›P[

NÂˆØ[Y\˜K›^Y\œË™[˜X›J
NÂˆÛÛ\ÜÙ\‹œ™[™\Š
NÂˆYˆ
×Þ™[š]›Ü™YÜ›Ý[™Ø\™[™^H	‰ˆ™[š]Ý™\›^RÜÝœÝ[K™\Ü^HOOH››Û™HŠHÂˆÛÛœÝ™]™ÈHØÙ[™K˜˜XÚÙÜ›Ý[™ÂˆÛÛœÝ™]‘›ÙÈHØÙ[™K™›ÙÎÂˆØÙ[™K˜˜XÚÙÜ›Ý[™H[ÂˆØÙ[™K™›ÙÈH[Âˆ™[š]Ý™\›^T™[™\™\‹˜ÛX\Š
NÂˆØ[Y\˜K›^Y\œË™\ØX›P[

NÂˆØ[Y\˜K›^Y\œË™[˜X›J‘S’UÑ“Ô‘QÔ“ÕS‘ÓVQTŠNÂˆ™[š]Ý™\›^T™[™\™\‹œ™[™\ŠØÙ[™KØ[Y\˜JNÂˆØÙ[™K˜˜XÚÙÜ›Ý[™H™]™ÎÂˆØÙ[™K™›ÙÈH™]‘›ÙÎÂˆ×Þ™[š]Ý™\›^UØ\ÐXÝ]™HHYNÂˆBˆ[ÙHYˆ
×Þ™[š]Ý™\›^UØ\ÐXÝ]™JHÂˆ™[š]Ý™\›^T™[™\™\‹˜ÛX\Š
NÂˆ×Þ™[š]Ý™\›^UØ\ÐXÝ]™HH˜[ÙNÂˆBˆØ[Y\˜K›^Y\œË›X\ÚÈH™]“X\ÚÎÂŸB‹ËÈ8¦!HT‘ŽˆÚ\ÝYÛÛœÝ[8 $È]›ÚYÈ\‹Yœ˜[YH\œ˜^H[ØØ][Ûˆ[œÚYHXÚÊ
K‚˜ÛÛœÝØLL^PÛX\”ÛÝÈHÂˆœš[X\žH‹˜Ø\™‹™ØÈ‹™›Û\•Ú[™ÝÈ‹™›Û\’][H‹ˆ™ØÚÒÝ™\ˆ‹™ØÚÑ›Û\ˆ‹™ØÚÓÜ[ˆ‹œ^[\ÝÝ™\ˆ‹—NÂ‹ËÈ8¦!HT‘Žˆ™KX[ØØ]H™]\ØX›HÝ\ÝÛQ]™[Øš™XÝÈ›ÜˆLL^HÛX\ˆ
]›ÚYÈH™]ÈÝ\ÝÛQ]™[

H\ˆœ˜[YJB˜ÛÛœÝØLL^PÛX\‘]™[ÈHØLL^PÛX\”ÛÝË›X\
ÛÝOˆ™]ÈÝ\ÝÛQ]™[
˜LL^N›X[X[ZÝ™\ˆ‹Âˆ]Z[ˆÈXÝ[ÛŽˆ›X]™H‹ÛÝYˆˆˆKŸJJNÂ™[˜Ý[ÛˆXÚÊ
HÂˆËÈH™\Ú^™HØ[ˆ™XXÚH™[™\ˆÜÝ™Y›Ü™H™\Ú^™SØœÙ\™\‹ˆÛ™H[™^[œÚ]™BˆËÈ›ÞÛÛ\\š\ÛÛˆÛˆ[™[ÙXˆÛÜÙ\È]Ü™\š[™ÈØ\È›È™]ÈÛØÚË‚ˆÛÛœÝ]™UšY]ÜÜHšY]ÜÜÛÛÜ™[˜]ÜË™Ù[ÛY]žNÂˆÛÛœÝØ[˜\ÈH™[™\™\‹™ÛQ[[Y[Âˆ]™UšY]ÜÜË˜[ÝÔÜ˜Z]	‰ˆZ\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
Bˆ	‰ˆØ[˜\Ë˜ÛY[ÚYˆ	‰ˆØ[˜\Ë˜ÛY[ZYÚˆˆ	‰ˆ

Ø[˜\Ë˜ÛY[ÚYOOH]™UšY]ÜÜÚYØ[˜\Ë˜ÛY[ZYÚOOH]™UšY]ÜÜšZYÚ
BˆÈšY]ÜÜÛÛÜ™[˜]Ü‹››ÝYžJœ™[™\‹X›ÞŠBˆˆ
X]˜XœÊØ[Y\˜K˜\ÜXÝH]™UšY]ÜÜÚYÈ]™UšY]ÜÜšZYÚ
HˆYKNˆ™[™\™\‹™Ù]Ú^™JšY]ÜÜ™[™\™\”Ú^™JKžOOH]™UšY]ÜÜÚYˆšY]ÜÜ™[™\™\”Ú^™KžHOOH]™UšY]ÜÜšZYÚ
Bˆ	‰ˆšY]ÜÜÛÛÜ™[˜]Ü‹››ÝYžJœ™[™\‹YÙ[ÛY]žKYšYŠJNÂˆËÈ\ÚÝÜÓ[Øš[HÛÜˆÛÛœÝ›ÝÈH\™›Ü›X[˜ÙK››ÝÊ
NÂˆ\ÜÍŽ\ÝÙX“ÛÜ[Y\Ý[\\ÈH›ÝÎÂˆ\ÜÍŽÙX“ÛÜœ˜[YPÛÝ[
ÊÎÂˆÛÛœÝHX]›Z[ŠŒK
›ÝÈH\Ý
HÈL
NÂˆ\ÝH›ÝÎÂˆËÈ8¦!H’Vˆ]]ËXÛX\ˆÝ[H]ÜšX[ÚÜÝYš]™HØÚË‚ˆËÈYˆH]ÜšX[ØÚÙY[œ]]™]™\ˆÛX[™Y\
˜]šYØ][Û‹\œ›Ü‹]ËŠKˆËÈ›Ü˜ÙK\™[X\ÙHY\ˆHX^[][H\˜][ÛˆÛÈH\Ù\ˆ\È™]™\ˆ\›X[™[HÝXÚË‚ˆYˆ
Ú[™ÝË—×ÐUU×ÕUÔ’PSÐPÕU‘W×È	‰ˆ×Ý]ÜšX[ØÚÔÝ\\Èˆ
HÂˆYˆ

›ÝÈH×Ý]ÜšX[ØÚÔÝ\\ÊHˆ×ÕUÔ’PSÓÐÒ×ÓPVÓTÊHÂˆžHÂˆÚ[™ÝË—×ÐUU×ÕUÔ’PSÐPÕU‘W×ÈH˜[ÙNÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝË—×ÒSSÔ×ÕUÔ’PSÔ•S•SQWÐPÕU‘W×ÈH˜[ÙNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
Ý\œÛÜ”Þ\Ý[JBˆÝ\œÛÜ”Þ\Ý[Kš\ÑÚÜÝš]š[™ÈH˜[ÙNÂˆBˆØ]ÚÈBˆžHÂˆØÜX“YØXÞQ^\šY[˜ÙSØÚÐÛ\ÜÙ\Ê
NÂˆBˆØ]ÚÈBˆ×Ý]ÜšX[ØÚÔÝ\\ÈHÂˆÛÛœÛÛKØ\›Š–ÛXZ[—HÝ[H]ÜšX[ØÚÈ]]ËXÛX\™YY\ˆ[Y[Ý]ŠNÂˆBˆBˆËÈ8¦!H’V
Ø\™˜Z[[œ]œ™Y^™HY\ˆH^\šY[˜ÙK[[ÙHÚÛÜÙ\ŠN‚ˆËÈH[š\›Û›Y[[[ÙHÚ[™ÝÈ
]ÜšX[È]]Û›Û[Ý\ÈÈÙ™ŠH[™HÞ\Ý[\ÂˆËÈ]Ø]\È
]ÜšX[Ù\]Y[˜ÙKYÙ[[œ]ÚY[
HØ[ˆÙ]˜Z[—Ú[œ]ØÚÙY‚ˆËÈ]™\žHÝÛ™\ˆ\È
œÝ\ÜÙY
ˆÈÛX\ˆ]Ú[ˆ›Ù™ˆˆ\ÈÚÜÙ[‹]Yˆ[žBˆËÈÚ[™ÛHÛX\ˆ]\ÈZ\ÜÙYžH[ˆÜ™\š[™ËÙY\˜XÙKHØ\™˜Z[Ý^\ÂˆËÈ[œ][ØÚÙYÚ[HÓH]ÛœÈ
\ÈÈÜšYÈ˜Z[ÙÙÛJHÙY\ÛÜšÚ[™È[™ˆËÈHÝ\œÛÜˆÝ[[Ý™\È8 %^XÝHH™\ÜYÞ[\ÛKˆ\È\ÈHÙ[‹BˆËÈX[[™È[˜\šX[[ˆHÜ\š]ÙˆHÝ[K]]ÜšX[[ØÚÈÛX\ˆX›Ý™N‚ˆËÈÚ[ˆHœ›ÝÜÙ\ˆÚ[ÝÛœÈ[œ][ˆRS^[Ý][™“ÈYÚ][X]HØÚÂˆËÈÝÛ™\ˆ\ÈXÝ]™KH˜Z[]\Ý›Ý™H[œ][ØÚÙYˆ]Ø[››Ý\Ý\˜ˆBˆËÈYÙ[H[›š[™È]ÜšX[HšY[È[Ù[ÜˆÜšYÛ[Øš[KÞ™[š]ØÚÜÂˆËÈ™XØ]\ÙH]™\žHÛ™HÙˆÜÙHÝÛ™\œÈ\ÈÚXÚÙYš\œÝ‚ˆžHÂˆYˆ
^[Ý]OOHœ˜Z[ˆ	‰‚ˆÚÝ[[ÝÐœ›ÝÜÙ\”Ú[[œ]

H	‰‚ˆZ\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
H	‰‚ˆZ\Ð]]Û›Û[Ý\ÐYÙ[[[YPXÝ]™Q›Ü’[œ]

H	‰‚ˆZ\Õ]ÜšX[[[YPXÝ]™Q›Ü’[œ]

H	‰‚ˆJšY[Ó[Ù[Þ\Ý[H	‰ˆšY[Ó[Ù[Þ\Ý[Kš\ÓÜ[ŠH	‰‚ˆW×ÜÚÝ[ØÚÔ˜Z[[œ]›ÝÊ
H	‰‚ˆ˜Z[	‰ˆ˜Z[š\Ò[œ]ØÚÙYËŠ
HOOHYJHÂˆžHÂˆ˜Z[œÙ][œ]ØÚÙY
˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ˜Z[œÙ]’[œ]ØÚÏËŠ˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ[œ]ÚY[Ë™\ØX›TÚY[ËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆÛÛœÛÛKØ\›Š–ÛXZ[—HÛX\™YÝ[HØ\™˜Z[[œ]ØÚÈ
›ÈXÝ]™HØÚÈÝÛ™\ˆ[ˆ˜Z[^[Ý]
HŠNÂˆBˆØ]ÚÈBˆBˆBˆØ]ÚÈBˆËÈTÔÈŽKŒÈ8 %‹Xœ›ÝÜÙ\‹]ÙXˆÛYH[œ]™[X\ÙH[˜\šX[‚ˆËÈÚX\›ÝY™XÛÛ˜Ú[X][Ûˆ›ÜˆHÛYK[Û›H^\šY[˜ÙH›Û\ÝÛ™\œÚ\ˆËÈ]ˆ\ÈÙ\È›ÝÜ™X]HH™]È[œ]Þ\Ý[NÈ]Û›H™[X\Ù\ÈÝ[H[Ù[ÂˆËÈ]ÜšX[ÚÜÝÝÛ™\œÚ\[™™K\ÙYYÈH^\Ý[™È‹Xœ›ÝÜÙ\‹]ÙXˆØ\™˜Z[ˆËÈ[œ]]Y\ˆH›Û\\È›ÈÛ™Ù\ˆš\ÚX›HÜ[‹‚ˆžHÂˆXÚÖœ›ÝÜÙ\•ÙX’ÛYR[œ][˜\šX[
›ÝÊNÂˆBˆØ]ÚÈBˆËÈ]]Û›Û[Ý\ÈYÙ[Ý™\ˆ[Z[™È
ÈÝ\ˆ^XÝ][Û‚ˆ]]ÐYÙ[Ë\]J›ÝÊNÂˆžHÂˆØØ[›š[™ÔÚY[Ë\]J›ÝÊNÂˆBˆØ]ÚÈBˆYˆ
\Ðœ›ÝÜÙ\•ÛÜ›[š\›Û›Y[ÝÛ™Y

JHÂˆÜšYœÜÚ][Û‹žˆH
ÜšYœÜÚ][Û‹žˆH
ˆŠH	HNÂˆYˆ
“[ÙQØ]Kš\ÖŠ
JHÂˆÛÛœÝ›ÛÜ–HH[X™\ŠÚ[™ÝË—×ÒSSÔ×Ö—ÔÒT‘QÑ“ÓÔ—ÖW×ÈÏÈÜšYœÜÚ][Û‹žJNÂˆYˆ
[X™\‹š\Ñš[š]J›ÛÜ–JJBˆÜšYœÜÚ][Û‹žHH›ÛÜ–NÂˆBˆBˆËÈ›ÛÝ[Y\‚ˆÛÛœÝ\Ð›ÛÝš[š\ÚYHÚ[™ÝËš˜[P›ÛÝš[š\ÚYOOHYNÂˆYˆ
›ÛÝ[œÝXÝ[Û”Ý]Kš\ÐXÝ]™H	‰ˆ[]\ÚXËš\Ð›ÛÝ[™È	‰ˆ\Ð›ÛÝš[š\ÚY
HÂˆ›ÛÝ[œÝXÝ[Û”Ý]K™[\ÙY
ÏHÂˆYˆ
›ÛÝ[œÝXÝ[Û”Ý]K™[\ÙYH›ÛÝ[œÝXÝ[Û”Ý]K™[^JHÂˆYˆ
“[ÙQØ]Kš\ÖŠ
JHÂˆÜ[–’[[Y\œÚ]™SÝ™\›^J	ÛÜ\˜][™ËZ[œÝXÝ[ÛœÉÊNÂˆBˆ[ÙHÂˆÚÝÒ[œÝXÝ[ÛœÊYJNÂˆYˆ
Ü[’[[Ù[
BˆÜ[’[[Ù[

NÂˆBˆžHÂˆØØ[ÝÜ˜YÙKœÙ]][Jš˜[Kš[œÙY[ˆ‹ŒHŠNÂˆBˆØ]ÚÈBˆ›ÛÝ[œÝXÝ[Û”Ý]Kš\ÐXÝ]™HH˜[ÙNÂˆ›ÛÝ[œÝXÝ[Û”Ý]K™[\ÙYHÂˆBˆBˆËÈU’TÂˆYˆ
]š\ÑØ]]Ø^H	‰ˆ]š\ÑØ]]Ø^K˜XÝ]™JHÂˆÑ[™\™ÞK\]J
NÂˆÓÜ˜‹œÙ]XÝ]™J˜[ÙJNÂˆÓÜ˜‹\]JØ[Y\˜KÑ[™\™ÞK˜˜[™ÊNÂˆÞ[˜Ó[Øš[SÜ˜“Ý™\›^P[™˜YÙTÝ]J
NÂˆ]š\ÑØ]]Ø^K\]J
NÂˆ™[™\“XZ[[™™[š]›Ü™YÜ›Ý[™

NÂˆ]š\ÑØ]]Ø^Kœ™[™\Š™[™\™\ŠNÂˆ™[™\•ÓÜ˜“Ý™\›^J
NÂˆËÈ8¦!HPQÓ’Q’QTˆÖSËQ’Vˆ[ÛÈÞ[˜È[ˆ]š\È]ˆYˆ
ÚÝ[[ÝÓXYÛšYšY\”[[YJ
H	‰ˆÚÝ[XYÛšYžZ[™ÑÛ\ÜÓÝÛÝ\œÛÜŠ
H	‰ˆXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜËš\ÐXÝ]™J
JHÂˆXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜ‹œÞ[˜ÐÛÛ\ÜÚ]P[™™[™\“[œÊ
NÂˆBˆ™]\›ŽÂˆBˆ”ØY™J

HOˆ•ÙXY\\Ë\]J›ÝÊK[™Yš[™Y	Þ‹]ÙX‹Z[œ]	ÊNÂˆ[™›Ü˜ÙS›ÒXœšY”Ý]J
NÂˆËÈ˜Z[ÙÚXÂˆYˆ
˜Z[
HÂˆYˆ
^[Ý]OOH™ÜšYŠHÂˆËÈYˆHÝ\œ™[ÙXÝ[ÛˆÝØ\ËÝ\]\È]ÈØ\™\ÝÚ[HÙH\™H[ˆÜšY[ÙBˆËÈ
ÛÛ[[Ûˆ[ˆ›Ú™XÝÈÈ“[Ü™HˆÝX™\™XÝÜšY\ÊK™XÛÛ\]H›Ý[™ÈÛÈHš[˜[ˆËÈ\X[›ÝÈ™[XZ[œÈ™XXÚX›K‚ˆYˆ
˜Z[›[™ÝOOH\ÝÜšY][PÛÝ[
HÂˆ\ÝÜšY][PÛÝ[H˜Z[›[™ÝÂˆ\Ù\Ðœ›ÝÜÙ\•™\XØ[^[Ý]

HÈ™\]Y\ÝÙX”™\Ù[][ÛŠ
HˆÛÛ\]T›ÝÐ›Ý[™Ê
NÂˆBˆØÜ›ÛÝ]K˜Ý\œ™[ÛÜ›HH‘QK“X]][Ë™[\
ØÜ›ÛÝ]K˜Ý\œ™[ÛÜ›KØÜ›ÛÝ]K\™Ù]ÛÜ›K“Õ×ÔÐÔ“ÓœÛ[ÛÝ[X™K
NÂˆYˆ
X]˜XœÊØÜ›ÛÝ]K˜Ý\œ™[ÛÜ›HHØÜ›ÛÝ]K\™Ù]ÛÜ›JH“Õ×ÔÐÔ“ÓœÛ˜\\Ú[ÛŠHÂˆØÜ›ÛÝ]K˜Ý\œ™[ÛÜ›HHØÜ›ÛÝ]K\™Ù]ÛÜ›NÂˆBˆ˜Z[›Øš™XÝÙœÜÚ][Û‹žHHØÜ›ÛÝ]K˜Ý\œ™[ÛÜ›NÂˆËÈÙY\Ø\™˜Z[ÜšYÝ[[™ËØ[š[X][Ûˆ[YÛ™YÚ]HXÝ]™H›ÝÂˆžHÂˆ˜Z[œÙ]ÜšY›ØÝ\Ô›ÝÏËŠØÜ›ÛÝ]K\™Ù]›ÝÊNÂˆBˆØ]ÚÈBˆ˜Z[œÙ]ÜšYÙ™œÙ]JÙ]ÜšYÙ™œÙ]›Ü”Ý]J
JNÂˆYˆ
™]™\œÙQØÚÑ[]˜]ÜŠBˆ™]™\œÙQØÚÑ[]˜]Ü‹\]J›Ý]JNÂˆ˜Z[\]J›Ý]KÝ™\™Y[™^ÏÈ[™Yš[™Y
NÂˆËÈÝXœÙXÝ[ÛˆXÛÛˆÝ™\ˆš\ÝX[È
È\]Üš]\ˆ
ÈLLVH[šYšYYYÚYÚˆžHÂˆ˜Z[XÚÓ[Ü™SY[R[\˜XÝ[ÛËŠØ[Y\˜JNÂˆBˆØ]ÚÈBˆËÈY\]™HØ\Ý™]ÚˆËÈH[Øš[HÜšY[ÙNˆYXØ]YÝ\YYØ\ÙÚXÈ›ÜˆSÙXÝ[ÛœË‚ˆËÈH\ÚÝÜÛ\™ÙK\ØÜ™Y[ˆX›Ý]ˆÙY\È]ÈÜšYÚ[˜[\ÛÛ]YÛX\˜[˜ÙHÙÚXË‚ˆÛÛœÝ[Øš[QÜšYÝ™]ÚXÝ]™HH×Ý\ÙS[Øš[QÜšYÝ\YØ\

H	‰‚ˆØÜ›ÛÝ]K\™Ù]›ÝÈˆ	‰‚ˆX]˜XœÊØÜ›ÛÝ]K›[Øš[QÜšYØ\Ý™]Ú
HˆŒNÂˆÛÛœÝ\ÚÝÜX›Ý]Ý™]ÚXÝ]™HHZ\Ò[™[Ü˜Z]^[Ý]

H	‰ˆW×Ý\ÙS[Øš[QÜšYÝ\YØ\

H	‰‚ˆ›Ý]HOOH˜X›Ý]ˆ	‰‚ˆØÜ›ÛÝ]K\™Ù]›ÝÈˆ	‰‚ˆX]˜XœÊØÜ›ÛÝ]K˜X›Ý]Ø\Ý™]Ú
HˆŒNÂˆYˆ
[Øš[QÜšYÝ™]ÚXÝ]™H\ÚÝÜX›Ý]Ý™]ÚXÝ]™JHÂˆÛÛœÝÛÛÈH˜Z[ÜË™ÜšYÛÛÎÂˆÛÛœÝ][PÛÝ[H˜Z[›[™ÝÂˆÛÛœÝÝ[™\™›ÝÒZYÚHÙ]ÜšY›ÝÒZYÚ

NÂˆÛÛœÝÝ™]Ú[[Ý[H[Øš[QÜšYÝ™]ÚXÝ]™BˆÈ
ØÜ›ÛÝ]K›[Øš[QÜšYØ\Ý™]Ú
Bˆˆ
ØÜ›ÛÝ]K˜X›Ý]Ø\Ý™]Ú
NÂˆ›Üˆ
]HHÈH][PÛÝ[ÈJÊÊHÂˆÛÛœÝ›ÝÒ[™^HX]™›ÛÜŠHÈÛÛÊNÂˆYˆ
›ÝÒ[™^ØÜ›ÛÝ]K\™Ù]›ÝÊHÂˆÛÛœÝ][QÜ›Ý\H˜Z[›Øš™XÝÙ˜Ú[™[–ÚWNÂˆYˆ
][QÜ›Ý\
Bˆ][QÜ›Ý\œÜÚ][Û‹žHHJ›ÝÒ[™^
ˆÝ[™\™›ÝÒZYÚ
H
ÈÝ™]Ú[[Ý[ÂˆBˆ[ÙHYˆ
›ÝÒ[™^HØÜ›ÛÝ]K\™Ù]›ÝÊBˆœ™XZÎÂˆBˆBˆBˆ[ÙHÂˆYˆ
Y˜YÙÚ[™È	‰ˆX]˜XœÊ[ÛY[[U™[ØÚ]JHˆŒJHÂˆ˜Z[œÙ]˜YÓÙ™œÙ]
[ÛY[[U™[ØÚ]JNÂˆ[ÛY[[U™[ØÚ]H
HQ×Ñ”’PÕSÓŽÂˆBˆYˆ
™]™\œÙQØÚÑ[]˜]ÜŠBˆ™]™\œÙQØÚÑ[]˜]Ü‹\]J›Ý]JNÂˆ˜Z[\]J›Ý]KÝ™\™Y[™^ÏÈ[™Yš[™Y
NÂˆØÜ›ÛÝ]K˜Ý\œ™[ÛÜ›HH˜Z[›Øš™XÝÙœÜÚ][Û‹žNÂˆBˆ[™[™ÕÙXØ\™Ø[\H	‰ˆØ[\TÙ]YÙXØ\™
›ÝÊNÂˆËÈ8¦!HT‘ŽˆÚ\ÝYœ›ÛH›ÝÜšYÜ˜Z[œ˜[˜Ú\È8 $ÈØ[YÛ˜ÙH[œÝXYÙˆ\XØ]YˆžHÂˆ[œÝ\™TÞ\Ý[SÝ™\šY]ÓÝ™\›^J
OË\]J
NÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ð˜YÙUÚ]Þ\Ý[SÝ™\šY]ÓÝ™\›^J
NÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ö™[š]^[™]ÛœÕÚ]Þ\Ý[SÝ™\šY]ÓÝ™\›^J
NÂˆBˆØ]ÚÈBˆžHÂˆ×ÜÞ[˜Ó[Øš[TÞ\Ý[SÝ™\šY]ÓÝ™\›^UZJ
NÂˆBˆØ]ÚÈBˆÛÛœÝ×Ø[žTÙ][™ÜÓÝ™\›^SÜ[“›ÝÈH×Ú\Ð[žTÙ][™ÜÓÝ™\›^SÜ[“›ÝÊ
NÂˆYˆ
×Û\Ý[žTÙ][™ÜÓÝ™\›^SÜ[ˆ	‰ˆW×Ø[žTÙ][™ÜÓÝ™\›^SÜ[“›ÝÊHÂˆžHÂˆ×Ü™\ÝÜ™V™[š]Y\”Ù][™ÜÓÝ™\›^PÛÜÙJ
NÂˆBˆØ]ÚÈBˆBˆ×Û\Ý[žTÙ][™ÜÓÝ™\›^SÜ[ˆH×Ø[žTÙ][™ÜÓÝ™\›^SÜ[“›ÝÎÂˆBˆYˆ
šY[Ó[Ù[Þ\Ý[JBˆšY[Ó[Ù[Þ\Ý[K\]J
NÂˆYˆ
ÚÚ[Ð˜XÚÙ›Ü
BˆÚÚ[Ð˜XÚÙ›Ü\]J
NÂˆYˆ
ÙXÝ[Û•š\ÝX[ÊBˆÙXÝ[Û•š\ÝX[Ë\]J
NÂˆ×ÜÞ[˜Õ[Y[[™Uš\ÚXš[]T™[XX›J
NÂˆÞ[˜ÐX›Ý]™[š]ÛÛ\ÜÚ][™Ê
NÂˆYˆ
[Y[[™LÑ
HÂˆÛÛœÝÚÝ[XÝ]˜]U[Y[[™LÑH×ÜÚÝ[XÝ]˜]PX›Ý][Y[[™LÑ

NÂˆÛÛœÝÚÝ[™[™\•[Y[[™LÑHÚÝ[XÝ]˜]U[Y[[™LÑ	‰ˆ×ÜÚÝ[™[™\X›Ý][Y[[™LÑš\ÝX[

NÂˆYˆ
ÚÝ[XÝ]˜]U[Y[[™LÑ
HÂˆ[Y[[™LÑ™Ü›Ý\š\ÚX›HHÚÝ[™[™\•[Y[[™LÑÂˆYˆ
[Y[[™LÑ™[˜X›YOOH˜[ÙJBˆ[Y[[™LÑ\]J
NÂˆBˆ[ÙHÂˆ[Y[[™LÑ™Ü›Ý\š\ÚX›HH˜[ÙNÂˆBˆBˆÛÛœÝÝ\œ™[Ý™\ˆH˜YÙÚ[™È\˜Z[ÈLHˆÝ™\™Y[™^ÏÈLNÂˆËÈ8¦!HT‘ŽˆØXÚHX]œ›Ý[™
˜Z[š[™^
H8 $È\ÙYðåÈ[ˆXÚÈ
X\ÚÈØ\™ÜšYÜÝ˜Z[ÜÝ
BˆÛÛœÝÜ›Ý[™Y˜Z[[™^H˜Z[ÈX]œ›Ý[™
˜Z[š[™^
HˆÂˆYˆ
Ý\œÛÜ”Þ\Ý[JHÂˆÛÛœÝ\ÒÝ™\š[™ÈHÝ\œ™[Ý™\ˆOOHLH˜YÙÚ[™ÎÂˆÝ\œÛÜ”Þ\Ý[KœÙ]Ý™\”Ý]J\ÒÝ™\š[™ÊNÂˆÝ\œÛÜ”Þ\Ý[KœÙ]Ü˜X”Ý]J˜YÙÚ[™ÊNÂˆBˆËÈX\ÚÈØ\™ÙÚXÈ
\ÚÝÜ
BˆYˆ
X\ÚÐØ\™	‰ˆ˜Z[	‰ˆX\ÚÐØ\™š\ÚX›JHÂˆÛÛœÝ\™Ù][™^H^[Ý]OOH™ÜšYˆ	‰ˆÝ\œ™[Ý™\ˆOOHLHÈÝ\œ™[Ý™\ˆˆÜ›Ý[™Y˜Z[[™^ÂˆÛÛœÝ\™Ù]Ü›Ý\H˜Z[›Øš™XÝÙ˜Ú[™[–Ý\™Ù][™^NÂˆYˆ
\™Ù]Ü›Ý\
HÂˆ\™Ù]Ü›Ý\\]UÛÜ›X]š^
YK˜[ÙJNÂˆ\™Ù]Ü›Ý\™Ù]ÛÜ›ÜÚ][ÛŠ\
NÂˆX\ÚÐØ\™œÜÚ][Û‹˜ÛÜJ\
NÂˆ\™Ù]Ü›Ý\™Ù]ÛÜ›]X]\›š[ÛŠ\]X]
NÂˆX\ÚÐØ\™œ]X]\›š[Û‹˜ÛÜJ\]X]
NÂˆ\™Ù]Ü›Ý\™Ù]ÛÜ›ØØ[J\ØØ[JNÂˆX\ÚÐØ\™œØØ[KœÙ]
˜Z[ÜË˜Ø\™ÚY
ˆKŒH
ˆ\ØØ[Kž˜Z[ÜË˜Ø\™ZYÚ
ˆ\ØØ[KžKJNÂˆBˆ[ÙHÂˆ˜Z[™Ù]Ø\™ÛÜ›ÜÚ][ÛŠ\™Ù][™^\
NÂˆX\ÚÐØ\™œÜÚ][Û‹˜ÛÜJ\
NÂˆÛÛœÝ^[Ý]ØØ[S][H^[Ý]OOH™ÜšYˆÈ˜Z[ÜË™ÜšYØØ[HˆKŒÂˆÛÛœÝX›Ý]˜XÝÜˆH˜Z[Ë™Ù]X›Ý]ÙX”™\Ù[][Û‘˜XÝÜËŠ
HÏÈNÂˆX\ÚÐØ\™œØØ[KœÙ]
˜Z[ÜË˜Ø\™ÚY
ˆ˜Z[ÜËœØØ[H
ˆ^[Ý]ØØ[S][
ˆX›Ý]˜XÝÜˆ
ˆKŒK˜Z[ÜË˜Ø\™ZYÚ
ˆ˜Z[ÜËœØØ[H
ˆ^[Ý]ØØ[S][
ˆX›Ý]˜XÝÜ‹JNÂˆBˆX\ÚÐØ\™˜[œÛ]VŠLŒJNÂˆX\ÚÐØ\™\]J
NÂˆBˆYˆ
\˜Z[
HÂˆžHÂˆ×ÜÞ[˜Ó[Øš[TÞ\Ý[SÝ™\šY]ÓÝ™\›^UZJ
NÂˆBˆØ]ÚÈBˆ\]UÓÜ˜Š
NÂˆÞ[˜Ó[Øš[SÜ˜“Ý™\›^P[™˜YÙTÝ]J
NÂˆ›Þ[ÛÝYÏË\]J
NÂˆ™[™\“XZ[[™™[š]›Ü™YÜ›Ý[™

NÂˆ™[™\•ÓÜ˜“Ý™\›^J
NÂˆËÈ8¦!HPQÓ’Q’QTˆÖSËQ’Vˆ[ÛÈÞ[˜È[ˆ›Ë\˜Z[X\›H]ˆYˆ
ÚÝ[[ÝÓXYÛšYšY\”[[YJ
H	‰ˆÚÝ[XYÛšYžZ[™ÑÛ\ÜÓÝÛÝ\œÛÜŠ
H	‰ˆXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜËš\ÐXÝ]™J
JHÂˆXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜ‹œÞ[˜ÐÛÛ\ÜÚ]P[™™[™\“[œÊ
NÂˆBˆ™]\›ŽÂˆBˆ\]T™YXÝ]™TÙXÝ[Û•Ø\›J
NÂˆÛÛœÝY™™XÝ]™RÝ™\’[™^H“[ÙQØ]Kš\ÖŠ
BˆÈX]œ›Ý[™
˜Z[š[™^
BˆˆÝ™\™Y[™^ÂˆËÈ˜YÙHÙÚXÂˆÛÛœÝ\ÒÛYTÙ][™ÜÒÝ™\ˆH\ÒÛYJ›Ý]JH	‰ˆY™™XÝ]™RÝ™\’[™^OOHÂˆYˆ
“[ÙQØ]Kš\ÖŠ
JHÂˆYˆ
›Z[™Ð˜YÙ\ÖŠHÂˆYˆ
\ÒÛYTÙ][™ÜÒÝ™\ŠBˆ›Z[™Ð˜YÙ\Ö‹œÝ\
YJNÂˆ[ÙBˆ›Z[™Ð˜YÙ\Ö‹œÝÜ

NÂˆžHÂˆ›Z[™Ð˜YÙ\Ö‹\]J
NÂˆBˆØ]ÚÈBˆBˆžHÂˆ›Z[™Ð˜YÙ\ÏËœÝÜ

NÂˆBˆØ]ÚÈBˆBˆ[ÙHYˆ
›Z[™Ð˜YÙ\ÊHÂˆYˆ
\ÒÛYTÙ][™ÜÒÝ™\ŠBˆ›Z[™Ð˜YÙ\ËœÝ\
YJNÂˆ[ÙBˆ›Z[™Ð˜YÙ\ËœÝÜ

NÂˆžHÂˆ›Z[™Ð˜YÙ\Ë\]J
NÂˆBˆØ]ÚÈBˆžHÂˆ›Z[™Ð˜YÙ\ÖËœÝÜ

NÂˆBˆØ]ÚÈBˆBˆËÈÙXÝ[Ûˆš\ÝX[ÈšYÙÙ\‚ˆYˆ
ÙXÝ[Û•š\ÝX[ÊHÂˆYˆ
Y™™XÝ]™RÝ™\’[™^OH[
HÂˆYˆ
\ÒÛYJ›Ý]JJHÂˆÛÛœÝ\™Ù]HÓQWÓS’ÔÖÙY™™XÝ]™RÝ™\’[™^NÂˆYˆ
\™Ù]
BˆÙXÝ[Û•š\ÝX[ËœÙ]›Ý]J\™Ù]
NÂˆBˆ[ÙHYˆ
›Ý]HOOHœÚÚ[ÈŠBˆÙXÝ[Û•š\ÝX[ËœÙ][˜X›Y
˜[ÙJNÂˆ[ÙBˆÙXÝ[Û•š\ÝX[ËœÙ]›Ý]J›Ý]JNÂˆBˆ[ÙHÂˆYˆ
›Ý]HOOHœÚÚ[ÈŠBˆÙXÝ[Û•š\ÝX[ËœÙ]›Ý]J›Ý]JNÂˆBˆBˆËÈ8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ ˆËÈ8¦!HPÐÑTÔÒP’SUHÕ‘Tˆ”’QÑH
ÓH[ˆXZ[‹ÑØØ[˜\È[ˆØ\™˜Z[
BˆËÈ8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ ˆËÈHÓKÕRH[[Y[È
›Û‹XØ\™
H\™H[™YšXHXØÙ\ÜÚXš[]SX[˜YÙ\‹š[™RÝ™\Š
BˆËÈœ›ÛHÓH[Ý\ÙKÚÙ^X›Ø\™]™[È[ˆXZ[‹Ë‚ˆËÈHØ\™Ñ›Û\œËÑØÚÈ
Ñ
È›Ú™XÝYØ[˜\Ù\ÊH\™H[™YžHØ\™˜Z[XXÚœ˜[YK‚ˆÛÛœÝYÙ[XÝ]™HH\Ð]]Û›Û[Ý\ÐYÙ[[[YPXÝ]™Q›Ü’[œ]

NÂˆËÈ[œÝ\™H›Ú™XÝ[Ûˆ[\œÈ[Ø^\È]™HH˜[YØ[Y\˜H
]™[ˆ\š[™ÈYÙ[[ÙJK‚ˆÚ[™ÝË—×ÒSSÔ×ÐÐSQTW×ÈHØ[Y\˜NÂˆYˆ
Y˜YÙÚ[™È	‰ˆXYÙ[XÝ]™H	‰ˆÜÚ[\”˜^XØ\Ý[YÚX›JHÂˆËÈ8¦!HT‘ŽˆØ[Y\˜H™Yˆ[™XYHÙ][˜ÛÛ™][Û˜[HX›Ý™NÈ›È\XØ]H™YYY‚ˆ˜^XØ\Ý\‹˜Ø[Y\˜HHØ[Y\˜NÂˆËÈ\]HH˜^XØ\Ý\ˆÚ]H]\ÝÚ[\ˆ‘Ë‚ˆ˜^XØ\Ý\‹œÙ]œ›ÛPØ[Y\˜J™ËØ[Y\˜JNÂˆËÈ[Y[[™HLLVHÝ™\ˆ
X›Ý]›Ý]JHÚÝ[ÛÜšÈ]™[ˆYˆØ\™˜Z[\Û‰ÝXÝ]™K‚ˆžHÂˆYˆ
›Ý]HOOH˜X›Ý]ŠBˆ[Y[[™LÑ\]PLL^RÝ™\ËŠ˜^XØ\Ý\ŠNÂˆBˆØ]ÚÈBˆYˆ
˜Z[
HÂˆËÈÙY\ØÚÈÝ™\ˆÝ]Hœ™\Ú
ÛÛ\[XÛÛˆÝ™\‹]ËŠK‚ˆ˜Z[œXÚÑØÚÏËŠ˜^XØ\Ý\ŠNÂˆËÈ[YØ]H[ÑØØ[˜\ÈXØÙ\ÜÚXš[]HÝ™\ˆÙÚXÈÈØ\™˜Z[
Ø\™Ë›Û\œËØÚËÝXœÙXÝ[ÛˆXÛÛœÊK‚ˆ˜Z[\]PLL^RÝ™\ËŠ˜^XØ\Ý\ŠNÂˆBˆBˆ[ÙHYˆ
XYÙ[XÝ]™JHÂˆËÈ8¦!HT‘ŽˆØLL^PÛX\”ÛÝÈÚ\ÝYÝ]ÚYHXÚÊ
H8 $È›È\‹Yœ˜[YH\œ˜^H[ØØ][Û‹‚ˆËÈ8¦!HT‘Žˆ™KX[ØØ]YÝ\ÝÛQ]™[Øš™XÝÈ™]\ÙY
›È\‹Yœ˜[YHÐÈ™\ÜÝ\™JK‚ˆ›Üˆ
]ÜÚHHÈÜÚHØLL^PÛX\‘]™[Ë›[™ÝÈÜÚJÊÊHÂˆÚ[™ÝË™\Ü]Ú]™[
ØLL^PÛX\‘]™[Ö×ÜÚWJNÂˆBˆBˆ[ÙHÂˆËÈYÙ[[ÙNˆÙY\[Y[[™HÝ][™HÛ[\Y\š[™ÈX›Ý][Y[[™HÝ\‹‚ˆžHÂˆ×ØYÙ[[Y[[™RÝ™\‘›ÛÝÕXÚÊ›Ý]JNÂˆBˆØ]ÚÈBˆBˆYˆ
Ý\œÛÜ”Þ\Ý[JHÂˆÛÛœÝØÚÓZ[šS[œÑ[YÚX›HH
Y˜YÙÚ[™È	‰‚ˆXYÙ[XÝ]™H	‰‚ˆÜÚ[\”˜^XØ\Ý[YÚX›H	‰‚ˆ›Ý]HOOHœ›Ú™XÝÈˆ	‰‚ˆH\˜Z[	‰‚ˆJ
XYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜËš\ÐXÝ]™OËŠ
HÏÈ˜[ÙJH	‰ˆÚÝ[XYÛšYžZ[™ÑÛ\ÜÓÝÛÝ\œÛÜŠ
JJNÂˆ]ØÚÐÝ\œÛÜ’[H[Âˆ]ØÚÓ[œÔØ[\T™XÝH[ÂˆÛÛœÝ[Øš[QØÚÔ™\ÜÒÝ™\‘[YÚX›HH[Øš[QØÚÔ™\ÜÒÝ™\”Ý]K˜XÝ]™H	‰‚ˆ[Øš[QØÚÔ™\ÜÒÝ™\”Ý]K›Ý™\‘ØÚÈ	‰‚ˆ[Øš[QØÚÔ™\ÜÒÝ™\”Ý]KœÚ[\’YOOH[	‰‚ˆXYÙ[XÝ]™H	‰‚ˆ›Ý]HOOHœ›Ú™XÝÈˆ	‰‚ˆH\˜Z[	‰‚ˆJ
XYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜËš\ÐXÝ]™OËŠ
HÏÈ˜[ÙJH	‰ˆÚÝ[XYÛšYžZ[™ÑÛ\ÜÓÝÛÝ\œÛÜŠ
JNÂˆYˆ
[Øš[QØÚÔ™\ÜÒÝ™\‘[YÚX›JHÂˆØÚÐÝ\œÛÜ’[HÂˆÝ™\‘ØÚÎˆH[[Øš[QØÚÔ™\ÜÒÝ™\”Ý]K›Ý™\‘ØÚËˆÝ™\’XÛÛŽˆH[[Øš[QØÚÔ™\ÜÒÝ™\”Ý]K›Ý™\’XÛÛ‹ˆÝ™\’Ú[™ˆ[Øš[QØÚÔ™\ÜÒÝ™\”Ý]KšÝ™\’Ú[™OOH	Ù›Û\‰ÂˆÈ	Ù›Û\‰Âˆˆ
[Øš[QØÚÔ™\ÜÒÝ™\”Ý]K›Ý™\’XÛÛˆÈ	ÚXÛÛ‰Èˆ	Û›Û™IÊKˆØ\™[™^ˆ[X™\‹š\Ñš[š]J[Øš[QØÚÔ™\ÜÒÝ™\”Ý]K˜Ø\™[™^
HÈ[Øš[QØÚÔ™\ÜÒÝ™\”Ý]K˜Ø\™[™^ˆLKˆNÂˆØÚÓ[œÔØ[\T™XÝH[Øš[QØÚÔ™\ÜÒÝ™\”Ý]KœØ[\T™XÝÂˆBˆ[ÙHYˆ
ØÚÓZ[šS[œÑ[YÚX›H	‰ˆ˜Z[
HÂˆÛÛœÝ™\ÛÛ™YØÚÐœšYÙHH™\ÛÛ™QØÚÐÝ\œÛÜœšYÙTÝ]J˜Z[Ø[Y\˜JNÂˆYˆ
™\ÛÛ™YØÚÐœšYÙJHÂˆØÚÐÝ\œÛÜ’[HÂˆÝ™\‘ØÚÎˆ™\ÛÛ™YØÚÐœšYÙK›Ý™\‘ØÚËˆÝ™\’XÛÛŽˆ™\ÛÛ™YØÚÐœšYÙK›Ý™\’XÛÛ‹ˆÝ™\’Ú[™ˆ™\ÛÛ™YØÚÐœšYÙKšÝ™\’Ú[™OOH	Ù›Û\‰ÂˆÈ	Ù›Û\‰Âˆˆ
™\ÛÛ™YØÚÐœšYÙK›Ý™\’XÛÛˆÈ	ÚXÛÛ‰Èˆ	Û›Û™IÊKˆØ\™[™^ˆ™\ÛÛ™YØÚÐœšYÙK˜Ø\™[™^ˆNÂˆØÚÓ[œÔØ[\T™XÝH™\ÛÛ™YØÚÐœšYÙKœØ[\T™XÝÂˆBˆBˆÝ\œÛÜ”Þ\Ý[KœÙ]Ù[X[XÑØÚÒÝ™\”Ý]JÂˆ\ÑØÚÐ˜XÚÙÜ›Ý[™Ý™\XÝ]™NˆHYØÚÐÝ\œÛÜ’[Ë›Ý™\‘ØÚËˆ\ÑØÚÒXÛÛ’Ý™\XÝ]™NˆHYØÚÐÝ\œÛÜ’[Ë›Ý™\’XÛÛ‹ˆÝ™\’Ú[™ˆØÚÐÝ\œÛÜ’[ËšÝ™\’Ú[™OOH	Ù›Û\‰ÈÈ	Ù›Û\‰Èˆ	ÚXÛÛ‰ËˆJNÂˆÝ\œÛÜ”Þ\Ý[KœÙ]ØÚÓ[œÔØ[\T™XÝËŠØÚÓ[œÔØ[\T™XÝ
NÂˆBˆËÈ8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ ˆËÈ8¦!H’VQˆÜÝYÚ	ˆ˜XÚÙ›ÜÙÚXÂˆËÈ8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ ˆÛÛœÝ•š\ÝX[[™^H“[ÙQØ]Kš\ÖŠ
BˆÈÜ›Ý[™Y˜Z[[™^ˆˆ[ÂˆÛÛœÝY™™XÝ]™TÜÝ[™^H•š\ÝX[[™^ÏÈÝ™\™Y[™^ÏÈÜ›Ý[™Y˜Z[[™^Âˆ\]U˜XÚÙYÜÝYÚš\ÝX[ÊY™™XÝ]™TÜÝ[™^
NÂˆÛÛœÝš\ÝX[›ØÝ\Ò[™^H“[ÙQØ]Kš\ÖŠ
HÈÜ›Ý[™Y˜Z[[™^ˆÝ™\™Y[™^ÂˆÛÛœÝÝ™\š[™ÈHš\ÝX[›ØÝ\Ò[™^OH[ÂˆYˆ
Ý™\š[™ÊHÂˆÛÛœÝÜXÈHÑPÕSÓ”ÖÜ›Ý]WNÂˆÛÛœÝ][HHÜXÏËš][\ÏË–Ýš\ÝX[›ØÝ\Ò[™^ÏÈNÂˆÙ]˜XÚÙ›Ü›Ü“X™[
][OË›X™[
NÂˆYˆ
›Ý]HOOHœÚÚ[Èˆ	‰ˆÚÚ[Ð˜XÚÙ›Ü
HÂˆÚÚ[Ð˜XÚÙ›ÜœÙ]ÚÚ[Ý™\Š›Ü›X[^™RÙ^J][OËšY][OË›X™[ˆŠJNÂˆBˆBˆ[ÙHÂˆ˜XÚÙ›Ü\™Ù]ÜXÚ]HHÂˆYˆ
›Ý]HOOHœÚÚ[Èˆ	‰ˆÚÚ[Ð˜XÚÙ›Ü
BˆÚÚ[Ð˜XÚÙ›ÜœÙ]ÚÚ[Ý™\Š[
NÂˆBˆËÈ8¦!HT‘ŽˆØXÚY˜XÚÙ›ÜX]™Yˆ
›È\‹Yœ˜[YHØ\Ý
Bˆ˜XÚÙ›ÜX]™Y‹›ÜXÚ]HH‘QK“X]][Ë™[\
˜XÚÙ›ÜX]™Y‹›ÜXÚ]K˜XÚÙ›Ü\™Ù]ÜXÚ]K
NÂˆËÈ8¦!HT‘ŽˆØXÚY›ÙÔ™Yˆ
›È\‹Yœ˜[YHØ\Ý
ÈØØ[˜\ŠBˆYˆ
›ÙÔ™YŠHÂˆ›ÙÔ™Y‹™[œÚ]HH‘QK“X]][Ë™[\
›ÙÔ™Y‹™[œÚ]KÝ™\š[™ÈÈØÙ[™T\˜[\ËšÝ™\‘›ÙÑ[œÚ]HˆØÙ[™T\˜[\Ë™›ÙÑ[œÚ]KËŒ
NÂˆBˆ\]UÓÜ˜Š
NÂˆÞ[˜Ó[Øš[SÜ˜“Ý™\›^P[™˜YÙTÝ]J
NÂˆYˆ
ÚÝ[[ÝÓXYÛšYšY\”[[YJ
H	‰ˆÚÝ[XYÛšYžZ[™ÑÛ\ÜÓÝÛÝ\œÛÜŠ
H	‰ˆXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜËš\ÐXÝ]™J
H	‰ˆÝ\œÛÜ”Þ\Ý[JHÂˆÛÛœÝÝ\œÛÜ”ÜÈHÝ\œÛÜ”Þ\Ý[K™Ù]Ý\œÛÜ”ÜÚ][ÛŠ
NÂˆXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜ‹œÙ]Ý\œÛÜ”ÜÚ][ÛŠÝ\œÛÜ”ÜËžÝ\œÛÜ”ÜËžJNÂˆYˆ
ÚÝ[™Yœ™\ÚXYÛšYšY\’Ý™\’[œÜXÝ[ÛŠÝ\œÛÜ”ÜËžÝ\œÛÜ”ÜËžJJHÂˆXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜ‹\]RÝ™\’[œÜXÝ[Û‘œ›ÛTÚ[ËŠÝ\œÛÜ”ÜËžÝ\œÛÜ”ÜËžKÚÝ[[ÝÓXYÛšYšY\”™XY[™Ó[ÙJ
JNÂˆBˆÛÛœÝ[˜Ý[ÛˆHXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜ‹™Ù][™Tš[R[˜Ý[ÛËŠ
NÂˆÝ\œÛÜ”Þ\Ý[KœÙ]˜Z[ÜšYÚ[“Ý™\œšYOËŠ[˜Ý[ÛËžÏÈ[[˜Ý[ÛËžHÏÈ[
NÂˆÞ[˜Ó[Ý\ÙUØ]\”š\QY™™XÝ
˜[ÙJNÂˆBˆ[ÙHYˆ
Ý\œÛÜ”Þ\Ý[JHÂˆÝ\œÛÜ”Þ\Ý[KœÙ]˜Z[ÜšYÚ[“Ý™\œšYOËŠ[[
NÂˆÞ[˜Ó[Ý\ÙUØ]\”š\QY™™XÝ
˜[ÙJNÂˆBˆ›Þ[ÛÝYÏË\]J
NÂˆ™[™\“XZ[[™™[š]›Ü™YÜ›Ý[™

NÂˆ™[™\•ÓÜ˜“Ý™\›^J
NÂˆËÈ8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ ˆËÈ8¦!HPQÓ’Q’QTˆÖSËQ’VˆÛÛ\ÜÚ]H
È[œÈ™[™\ˆ[ˆHÐSQHœ˜[YH\ÂˆËÈHÑ™[™\™\œËˆ\ÈUTÕ\[ˆY\ˆ™[™\“XZ[[™™[š]›Ü™YÜ›Ý[™

BˆËÈ[™™[™\•ÓÜ˜“Ý™\›^J
HÛÈ[ÙX‘ÓØ[˜\Ù\È]™H˜[Y^[ËˆËÈ]‘Q“Ô‘HHœ›ÝÜÙ\‰ÜÈÛÛ\ÜÚ]Üˆ™\Ù[ÈHœ˜[YH
ÚXÚX^BˆËÈÛX\ˆ™\Ù\™Q˜]Ú[™ÐY™™\ˆØ[˜\Ù\ÈÜˆÝØ\Y™™\œÊK‚ˆËÂˆËÈ\È[[Z[˜]\ÈH[™[Y[[˜XÙHÛÛ™][ÛˆÚ\™HHXYÛšYšY\‰ÜÂˆËÈÝÛˆQˆÛÜÛÝ[™XYHÑØ[˜\Ù\ÈÛ™Hœ˜[YH]K‚ˆËÈ8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ ˆYˆ
ÚÝ[[ÝÓXYÛšYšY\”[[YJ
H	‰ˆÚÝ[XYÛšYžZ[™ÑÛ\ÜÓÝÛÝ\œÛÜŠ
H	‰ˆXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜËš\ÐXÝ]™J
JHÂˆXYÛšYžZ[™ÑÛ\ÜÐÝ\œÛÜ‹œÞ[˜ÐÛÛ\ÜÚ]P[™™[™\“[œÊ
NÂˆBŸB™[˜Ý[Ûˆ×Ü™YÚ\Ý\–‘ÛT›ÛÝÊ
HÂˆËÈœ›ÝÜÙ\‹\Ú[[™XYËYØÚÈÝÛ™\œÚ\\™H[™YÙ[˜[HžBˆËÈÞ[˜Ò[[Y\œÚ]™QÛTÚ[ÝÛ™\œÚ\

KˆÈ›ÝÝX›K\Ý\Ü[™[H\™K‚ˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹\^[\Ý\›ÛÝ	Ë	ÈÜ^[\Ý]ZK\›ÛÝ	ÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹[YYXK\^Y\‹\›ÛÝ	Ë	ÈÛYYXK\^Y\‹\›ÛÝ	ÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹][Y[[™K]ZIË	ÈÝ[Y[[™K]ZIÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹\Ù][™ÜË[Ý™\›^IË	ËœÙ][™ÜË[Ý™\›^IÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹\Þ\Ý[K[Ý™\šY]Ë[[Ù[\›ÛÝ	Ë	ÈÜÞ\Ý[K[Ý™\šY]Ë[[Ù[\›ÛÝ	ÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹\Þ\Ý[K[Ý™\šY]Ë\ØÜ™Y[‰Ë	ÈÜÞ\Ý[K[Ý™\šY]Ë\ØÜ™Y[‰ÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹\Þ\Ý[K[Ý™\šY]ËX˜XÚÙ›Ü	Ë	ÈÜÞ\Ý[K[Ý™\šY]ËX˜XÚÙ›Ü	ÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹YÙ[™\šXË[Ý™\›^\ÉË	Ë›Ý™\›^IÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹]]ÜšX[\›ÛÝ	Ë	Ëš˜[[ÜË]]ÜšX[\›ÛÝ	ÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹XLL^KZYÚYÚÉË	Ë˜LL^KZYÚYÚ	ÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹XLL^K[[Ù[[Ý™\›^IË	Ë˜LL^K[[Ù[[Ý™\›^IÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹XLL^K[[Ù[XÛÛ[	Ë	Ë˜LL^K[[Ù[XÛÛ[	ÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹XLL^KXÛÜÙKX‰Ë	Ë˜LL^KXÛÜÙKX‰ÊNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\‘ÛT]Y\žJ	Þ‹XØ\™˜Z[XÜÜËYÛ\ÜÉË	Ë˜Ø\™˜Z[XÜÜËYÛ\ÜË]Ü˜\\‹\›ÛÝ	ÊNÂŸB™[˜Ý[Ûˆ×Ü™YÚ\Ý\–ÛÛ™›XÝÞ\Ý[\Ê
HÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹\Þ\Ý[K[Ý™\šY]ËXÛÛ›Û\‰Ë

HOˆÂˆËÈ\ÜÈˆš^ˆ™[X\ÙH˜]\ˆ[ˆ\Ý›ÞKˆHˆÛÛ™›XÝØ]Hš\™\ÂˆËÈÚ[ˆ[ˆ‹[˜]]™HÞ\Ý[HÝ™\šY]È[™[ZÙ\ÈÝÛ™\œÚ\ˆ™[X\Ú[™ÈBˆËÈœ›ÝÜÙ\ˆ™\Ù[\ˆ]\Ù\È]ÈQ‹Û\Ý[™\œÈÚ]Ý]\Ý›ÞZ[™ÈH[œÝ[˜ÙKˆËÈÛÈHÞ[[Y]šXÈ™\Ý[YH]ÛˆÛÛ™›XÝ™\ÛÛ][ÛˆØ[ˆ™\ÝÜ™H]‚ˆžHÂˆÞ\Ý[SÝ™\šY]ÓÝ™\›^OËœ™[X\ÙPœ›ÝÜÙ\”™\Ù[\‘›Ü’[[Y\œÚ]™OËŠ	Þ‹XÛÛ™›XÝYØ]IÊNÂˆBˆØ]ÚÈBˆK

HOˆÈJNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹^™[š]Y^[™\œÉË

HOˆÂˆžHÂˆ[Øš[V™[š]^[™\ËœÙ][˜X›Y
˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ\ÚÝÜ™[š]^[™\ËœÙ][˜X›Y
˜[ÙJNÂˆBˆØ]ÚÈBˆK

HOˆÂˆžHÂˆ[Øš[V™[š]^[™\ËœÙ]˜Z[
˜Z[
NÂˆ[Øš[V™[š]^[™\ËœÙ]Ø[Y\˜JØ[Y\˜JNÂˆ[Øš[V™[š]^[™\ËœÙ][˜X›Y
Z\ÒÛYJ›Ý]JJNÂˆ[Øš[V™[š]^[™\Ë\]S›ÝÏËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆ\ÚÝÜ™[š]^[™\ËœÙ]˜Z[
˜Z[
NÂˆ\ÚÝÜ™[š]^[™\ËœÙ]Ø[Y\˜JØ[Y\˜JNÂˆ\ÚÝÜ™[š]^[™\ËœÙ][˜X›Y
Z\ÒÛYJ›Ý]JJNÂˆ\ÚÝÜ™[š]^[™\Ë\]S›ÝÏËŠ
NÂˆBˆØ]ÚÈBˆJNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹\š\K[Ý™\›^IË

HOˆÂˆžHÂˆ[Ý\ÙUØ]\”š\QY™™XÝËœÙ][˜X›Y
˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ[Ý\ÙUØ]\”š\QY™™XÝËœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆK

HOˆÂˆžHÂˆÞ[˜Ó[Ý\ÙUØ]\”š\QY™™XÝ
YJNÂˆBˆØ]ÚÈBˆËÈ™\ÝÜ™H[™YžHÞ[˜Ó[Ý\ÙUØ]\”š\QY™™XÝ

BˆJNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹]ÙX‹\Ú[\‹\Þ\Ý[\ÉË

HOˆÂˆžHÂˆÝ\œÛÜ”Þ\Ý[OËœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜ÓXYÛšYšY\”[[YR\ÛÛ][ÛŠYJNÂˆBˆØ]ÚÈBˆžHÂˆ×ØÛX\’[\˜XÝ]™RÝ™\”Ý]JÈÛX\YÙ[Ý™\ŽˆYHJNÂˆBˆØ]ÚÈBˆK

HOˆÂˆžHÂˆÝ\œÛÜ”Þ\Ý[OËœÙ]š\ÚX›JÚÝ[[ÝÕÙXÝ\œÛÜ‘ÛQY™™XÝÊ
H	‰ˆHXÝ\œÛÜ”\˜[\Ëš\ÚX›JNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜ÓXYÛšYšY\”[[YR\ÛÛ][ÛŠYJNÂˆBˆØ]ÚÈBˆJNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹[Ü\˜][™ËZ[œÝXÝ[ÛœËXÛÛ›Û\‰Ë

HOˆÈžHÂˆÜ\˜][™Ò[œÝXÝ[ÛœÐÛÛ›Û\Ë˜ÛÜÙOËŠ
NÂˆBˆØ]ÚÈHK

HOˆÈJNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹XØ\™˜Z[\[[YK[[ÙIË

HOˆÈžHÂˆ˜Z[ËœÙ][[YS[ÙOËŠ“[ÙQØ]K™Ù][ÙJ
JNÂˆBˆØ]ÚÈHK

HOˆÈžHÂˆ˜Z[ËœÙ][[YS[ÙOËŠ	ÝÙX‰ÊNÂˆBˆØ]ÚÈHJNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹YÛK[YYXK\Ý]IË

HOˆÂˆžHÂˆ
×Ü^[\ÝRT™YˆÏÈÚ[™ÝËœ^[\ÝRJOËœÙ]^[™YËŠ˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[™Ù][[Y[žRY
	Ü^[\Ý]ZK\›ÛÝ	ÊOËœÙ]]šX]J	Ø\šXKZY[‰Ë	ÝYIÊNÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[™Ù][[Y[žRY
	ÛYYXK\^Y\‹\›ÛÝ	ÊOËœÙ]]šX]J	Ø\šXKZY[‰Ë	ÝYIÊNÂˆBˆØ]ÚÈBˆK

HOˆÂˆžHÂˆØÝ[Y[™Ù][[Y[žRY
	Ü^[\Ý]ZK\›ÛÝ	ÊOËœ™[[Ý™P]šX]J	Ø\šXKZY[‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[™Ù][[Y[žRY
	ÛYYXK\^Y\‹\›ÛÝ	ÊOËœ™[[Ý™P]šX]J	Ø\šXKZY[‰ÊNÂˆBˆØ]ÚÈBˆJNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹][Y[[™KYÛKXÛÛ›Û\‰Ë

HOˆÂˆžHÂˆÚ[™ÝË—×ÒSSÔ×Ö—ÕSQSS‘WÕ’TÒP“WÐ‘Q“Ô‘W×ÈHH][Y[[™URKš\Õš\ÚX›J
NÂˆBˆØ]ÚÂˆžHÂˆÚ[™ÝË—×ÒSSÔ×Ö—ÕSQSS‘WÕ’TÒP“WÐ‘Q“Ô‘W×ÈH[ÂˆBˆØ]ÚÈBˆBˆžHÂˆ[Y[[™URKœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆK

HOˆÂˆÛÛœÝ™\ÝÜ™Uš\ÚX›HH


HOˆÂˆžHÂˆÛÛœÝš[ÜˆHÚ[™ÝË—×ÒSSÔ×Ö—ÕSQSS‘WÕ’TÒP“WÐ‘Q“Ô‘W×ÎÂˆ™]\›ˆ›Ý]HOOH	ØX›Ý]	È	‰ˆ
\[Ùˆš[ÜˆOOH	Ø›ÛÛX[‰ÈÈš[ÜˆˆYJNÂˆBˆØ]ÚÂˆ™]\›ˆ›Ý]HOOH	ØX›Ý]	ÎÂˆBˆJJ
NÂˆžHÂˆ[Y[[™URKœÙ]š\ÚX›J™\ÝÜ™Uš\ÚX›JNÂˆBˆØ]ÚÈBˆžHÂˆ[]HÚ[™ÝË—×ÒSSÔ×Ö—ÕSQSS‘WÕ’TÒP“WÐ‘Q“Ô‘W×ÎÂˆBˆØ]ÚÈBˆJNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹]Ë[Ü˜‹\™[™\‹[[ÙIË

HOˆÂˆžHÂˆÙ]ÓÜ˜’[[Y\œÚ]™UÚ[‘[˜X›Y
˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆÜ˜“Ý™\›^RÜÝ™]\Ù]ž•Ú[“[ÙHH	Ø›ØÚÙY\\ÜÍIÎÂˆBˆØ]ÚÈBˆžHÂˆÜ˜“Ý™\›^RÜÝœÝ[K™\Ü^HH	Û›Û™IÎÂˆBˆØ]ÚÈBˆK

HOˆÂˆžHÂˆÙ]ÓÜ˜’[[Y\œÚ]™UÚ[‘[˜X›Y
˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ™\ÝÜ™UÓÜ˜œ›ÝÜÙ\“Ý™\›^TÛ˜\ÚÝ
’[[Y\œÚ]™T™\ÝÜ™S[ÙK	Þ‹\Þ\Ý[KYØ]K\™\ÝÜ™IÊNÂˆBˆØ]ÚÈBˆJNÂˆ”Þ\Ý[QØ]\Ëœ™YÚ\Ý\Ø[˜XÚÊ	Þ‹\Ú\™YYXYËYØÚË]ÙX‹[Û›IË

HOˆÂˆžHÂˆXYÑØÚÐÛÛ›Û\ËœÙ]XÝ]™J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆÝZKšYJ
NÂˆBˆØ]ÚÈBˆžHÂˆÝ\œÛÜ”Þ\Ý[OËœÙ]XYÕš\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆÚÚ[ÑXYÐÝ›ËœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆÙXÝ[Û•š\ÝX[ÑXYÐÝ›ËœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ[Y[[™QXYÏËœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆK

HOˆÂˆžHÂˆÞ[˜ÑXYÑØÚÓ^[Ý]
˜[ÙJNÂˆBˆØ]ÚÈBˆJNÂŸB™[˜Ý[ÛˆÙ]”ÝYÙTÛ˜\ÚÝ

HÂˆYˆ
×Þ”ÝYÙTÛ˜\ÚÝØXÚU™\œÚ[ÛˆOOH×Þ”ÝYÙS^[Ý]™\œÚ[ÛŠHÂˆØš™XÝ˜\ÜÚYÛŠ×Þ”ÝYÙTÛ˜\ÚÝØXÚK”ÝYÙU[š[™ÊNÂˆ×Þ”ÝYÙTÛ˜\ÚÝØXÚU™\œÚ[ÛˆH×Þ”ÝYÙS^[Ý]™\œÚ[ÛŽÂˆBˆ™]\›ˆ×Þ”ÝYÙTÛ˜\ÚÝØXÚNÂŸB™[˜Ý[ÛˆY\Ý”ÝYÙJ™^
HÂˆÛÛœÝ™]š[Ý\ÑÜšY[ÙVSÙ™œÙ]H[X™\Š”ÝYÙU[š[™Ë™ÜšY[ÙVSÙ™œÙ]
NÂˆYˆ
\[Ùˆ™^˜ÛÛ[\OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë˜ÛÛ[\HX]›X^
Ž™^˜ÛÛ[\
NÂˆYˆ
\[Ùˆ™^˜ÛÛ[[™RZYÚOOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë˜ÛÛ[[™RZYÚH‘QK“X]][Ë˜Û[\
™^˜ÛÛ[[™RZYÚŒ‹Ë
NÂˆYˆ
\[Ùˆ™^™ÜšY›ÝÖ™\›ÑÙ[™\˜[OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë™ÜšY›ÝÖ™\›ÑÙ[™\˜[H‘QK“X]][Ë˜Û[\
™^™ÜšY›ÝÖ™\›ÑÙ[™\˜[LKKKJNÂˆYˆ
\[Ùˆ™^™ÜšY›ÝÖ™\›ÐX›Ý]OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë™ÜšY›ÝÖ™\›ÐX›Ý]H‘QK“X]][Ë˜Û[\
™^™ÜšY›ÝÖ™\›ÐX›Ý]LKKKJNÂˆYˆ
\[Ùˆ™^œÜÝYÚSÙ™œÙ]OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™ËœÜÝYÚSÙ™œÙ]H‘QK“X]][Ë˜Û[\
™^œÜÝYÚSÙ™œÙ]L
NÂˆYˆ
\[Ùˆ™^][]SYOOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë][]SYH‘QK“X]][Ë˜Û[\
™^][]SYLKKŒŠNÂˆYˆ
\[Ùˆ™^][]Q›ÜØ\™OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë][]Q›ÜØ\™H‘QK“X]][Ë˜Û[\
™^][]Q›ÜØ\™Œ‹KŽ
NÂˆYˆ
\[Ùˆ™^][]RZYÚOOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë][]RZYÚH‘QK“X]][Ë˜Û[\
™^][]RZYÚLK‹KŽ
NÂˆYˆ
\[Ùˆ™^˜˜XÚÙ›ÜHOOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë˜˜XÚÙ›ÜHH‘QK“X]][Ë˜Û[\
™^˜˜XÚÙ›ÜKKŒ
NÂˆYˆ
\[Ùˆ™^˜˜XÚÙ›Ü\OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë˜˜XÚÙ›Ü\H‘QK“X]][Ë˜Û[\
™^˜˜XÚÙ›Ü\ŒMŒ
NÂˆYˆ
\[Ùˆ™^˜X›Ý][Y[[™VSÙ™œÙ]OOH	Û[X™\‰È	‰ˆ[X™\‹š\Ñš[š]J™^˜X›Ý][Y[[™VSÙ™œÙ]
JBˆ”ÝYÙU[š[™Ë˜X›Ý][Y[[™VSÙ™œÙ]H‘QK“X]][Ë˜Û[\
™^˜X›Ý][Y[[™VSÙ™œÙ]LŒ‹‹ŒŠNÂˆYˆ
\[Ùˆ™^š[[Y\œÚ]™T˜Z[SÙ™œÙ]OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ëš[[Y\œÚ]™T˜Z[SÙ™œÙ]H‘QK“X]][Ë˜Û[\
[X™\Š™^š[[Y\œÚ]™T˜Z[SÙ™œÙ]
KLKŒ‹KŒŠNÂˆYˆ
\[Ùˆ™^™ÜšY[ÙVSÙ™œÙ]OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë™ÜšY[ÙVSÙ™œÙ]H‘QK“X]][Ë˜Û[\
[X™\Š™^™ÜšY[ÙVSÙ™œÙ]
KLKŒ‹KŒŠNÂˆYˆ
\[Ùˆ™^›[ÙPÛÛ›ÛÖSÙ™œÙ]OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë›[ÙPÛÛ›ÛÖSÙ™œÙ]H‘QK“X]][Ë˜Û[\
[X™\Š™^›[ÙPÛÛ›ÛÖSÙ™œÙ]
KLKŒ‹KŒŠNÂˆYˆ
\[Ùˆ™^›YYXPÚ›ÛYVSÙ™œÙ]OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ë›YYXPÚ›ÛYVSÙ™œÙ]H‘QK“X]][Ë˜Û[\
[X™\Š™^›YYXPÚ›ÛYVSÙ™œÙ]
KLKŒ‹KŒŠNÂˆYˆ
\[Ùˆ™^œ^[\Ý›ÙVSÙ™œÙ]OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™Ëœ^[\Ý›ÙVSÙ™œÙ]H‘QK“X]][Ë˜Û[\
[X™\Š™^œ^[\Ý›ÙVSÙ™œÙ]
KLŽ
NÂˆYˆ
\[Ùˆ™^œÙXÝ[Û’Y[]VSÙ™œÙ]OOH	Û[X™\‰ÊBˆ”ÝYÙU[š[™ËœÙXÝ[Û’Y[]VSÙ™œÙ]H‘QK“X]][Ë˜Û[\
[X™\Š™^œÙXÝ[Û’Y[]VSÙ™œÙ]
KLKŒ‹KŒŠNÂˆžHÂˆYˆ
\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
JHÂˆYˆ
\[Ùˆ™^›YYXPÚ›ÛYVSÙ™œÙ]OOH	Û[X™\‰ÊBˆ[œÝ\™V“TÔ^[\Ý[]˜][ÛÛÛ›Û\Š
KœÙ]]™[Ü\–SÙ™œÙ]Y]\œÊ”ÝYÙU[š[™Ë›YYXPÚ›ÛYVSÙ™œÙ]	Þ‹\ÝYÙK][š[™Î›YYXKXÚ›ÛYIÊNÂˆYˆ
\[Ùˆ™^œ^[\Ý›ÙVSÙ™œÙ]OOH	Û[X™\‰ÊBˆ[œÝ\™V”Ü]X[^[\ÝRT[[YJ
KœÙ]]™[Ü\›ÙVSÙ™œÙ]Y]\œÊ”ÝYÙU[š[™Ëœ^[\Ý›ÙVSÙ™œÙ]	Þ‹\ÝYÙK][š[™Îœ^[\ÝX›ÙIÊNÂˆYˆ
\[Ùˆ™^œÙXÝ[Û’Y[]VSÙ™œÙ]OOH	Û[X™\‰ÊBˆ[œÝ\™V”ÙXÝ[Û’Y[]U˜[œÙ›Ü›PÛÛ›Û\Š
KœÙ]]™[Ü\–SÙ™œÙ]Y]\œÊ”ÝYÙU[š[™ËœÙXÝ[Û’Y[]VSÙ™œÙ]	Þ‹\ÝYÙK][š[™ÎœÙXÝ[Û‹ZY[]IÊNÂˆBˆBˆØ]ÚÈBˆX\šÖ”ÝYÙS^[Ý]\J
NÂˆžHÂˆ\T˜Z[[˜ÚÜœÑ›Ü”Ý]J
NÂˆBˆØ]ÚÈBˆYˆ
\[Ùˆ™^™ÜšY[ÙVSÙ™œÙ]OOH	Û[X™\‰È	‰ˆ\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
JHÂˆÛÛœÝ[HH[X™\Š”ÝYÙU[š[™Ë™ÜšY[ÙVSÙ™œÙ]
HH™]š[Ý\ÑÜšY[ÙVSÙ™œÙ]ÂˆYˆ
X]˜XœÊ[JHˆYKMŠHÂˆžHÂˆÛÛœÝ\™Ù]HÙ]XÝ]™V‘]™[Ü\Ø\™ÛÛ›Û\™Ù]

NÂˆÛÛœÝÝ\œ™[H[X™\Š\™Ù]Ë™Ù]ÜšYÙ™œÙ]OËŠ
JNÂˆYˆ
[X™\‹š\Ñš[š]JÝ\œ™[
JBˆ\™Ù]ËœÙ]ÜšYÙ™œÙ]OËŠÝ\œ™[
È[K	Þ‹\ÝYÙKYÜšY[[ÙK^K[]™KZ[[Y\œÚ]™KYÜšY	ÊNÂˆBˆØ]ÚÈBˆBˆBˆžHÂˆYˆ
\Ò[[Y\œÚ]™T›Ú™XÝ[ÙJ
JHÂˆ™\]Y\Ý‘œ›ÛÝYÙT™XÙ[\ŠK˜[ÙK	ÜÝYÙKXY\Ý	ÊNÂˆ™XÙ[\”Ü]X[Ø\™˜Z[Ö‘œ›ÛÝYÙJ	ÜÝYÙKXY\Ý	ËÈ™XÙ[\”Ü]X[œ›ÛPØ[Y\˜Nˆ˜[ÙHJNÂˆBˆBˆØ]ÚÈBˆÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÂˆ\ÜÍŽLLŒÕØZÙT›Ý]S^[Ý]Ý]J	ÜÝYÙK\Ý]IË	ÜÝYÙKXY\Ý	ÊNÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊ	ÜÝYÙKXY\Ý	ÊNÂŸB™[˜Ý[Ûˆ™\Ù]”ÝYÙJ
HÂˆØš™XÝ˜\ÜÚYÛŠ”ÝYÙU[š[™Ë—ÔÕQÑWÑQUSÊNÂˆØš™XÝ˜\ÜÚYÛŠ˜XÚÙ›Ü[[YK—ÐPÒÑ“ÔÔ•S•SQWÑQUSÊNÂˆžHÂˆ“TÔ^[\Ý[]˜][ÛÛÛ›Û\ËœÙ]]™[Ü\–SÙ™œÙ]Y]\œÊ	Þ‹\ÝYÙK\™\Ù]›YYXKXÚ›ÛYIÊNÂˆBˆØ]ÚÈBˆžHÂˆ”Ü]X[^[\ÝRT[[YOËœÙ]]™[Ü\›ÙVSÙ™œÙ]Y]\œÊ	Þ‹\ÝYÙK\™\Ù]œ^[\ÝX›ÙIÊNÂˆBˆØ]ÚÈBˆžHÂˆ”ÙXÝ[Û’Y[]U˜[œÙ›Ü›PÛÛ›Û\ËœÙ]]™[Ü\–SÙ™œÙ]Y]\œÊ	Þ‹\ÝYÙK\™\Ù]œÙXÝ[Û‹ZY[]IÊNÂˆBˆØ]ÚÈBˆX\šÖ”ÝYÙS^[Ý]\J
NÂˆžHÂˆ\T˜Z[[˜ÚÜœÑ›Ü”Ý]J
NÂˆBˆØ]ÚÈBˆžHÂˆYˆ
\Ò[[Y\œÚ]™T›Ú™XÝ[ÙJ
JHÂˆ™\]Y\Ý‘œ›ÛÝYÙT™XÙ[\ŠK˜[ÙK	ÜÝYÙK\™\Ù]	ÊNÂˆ™XÙ[\”Ü]X[Ø\™˜Z[Ö‘œ›ÛÝYÙJ	ÜÝYÙK\™\Ù]	ËÈ™XÙ[\”Ü]X[œ›ÛPØ[Y\˜Nˆ˜[ÙHJNÂˆBˆBˆØ]ÚÈBˆÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÂˆ\ÜÍŽLLŒÕØZÙT›Ý]S^[Ý]Ý]J	ÜÝYÙK\Ý]IË	ÜÝYÙK\™\Ù]	ÊNÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊ	ÜÝYÙK\™\Ù]	ÊNÂŸB˜ÛÛœÝ×Þ•Ú[›Ý[™ÈH™]È‘QK›ÞÊ
NÂ˜ÛÛœÝ×Þ•Ú[Ù[\ˆH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ•Ú[”Ú^™HH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ•Ú[‘›ÜØ\™H™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ•Ú[Ø[Y\˜TÜÈH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ•Ú[”šYÚH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ•Ú[•\^\ÈH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ•Ú[Ø\™ÜÈH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ•Ú[Ø\™]X]H™]È‘QK”]X]\›š[ÛŠ
NÂ˜ÛÛœÝ×Þ•Ú[Ø\™ØØ[HH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ•Ú[”ØÜ˜]ÚHH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ•Ú[”ØÜ˜]ÚˆH™]È‘QK•™XÝÜŒÊ
NÂ™[˜Ý[Ûˆ›Ü›X]•Ú[•[YJÝ[ÙXÛÛ™ÊHÂˆYˆ
S[X™\‹š\Ñš[š]JÝ[ÙXÛÛ™ÊHÝ[ÙXÛÛ™È
Bˆ™]\›ˆ	ÌŒ	ÎÂˆÛÛœÝÚÛHHX]›X^
X]œ›Ý[™
Ý[ÙXÛÛ™ÊJNÂˆÛÛœÝZ[]\ÈHX]™›ÛÜŠÚÛHÈŒ
NÂˆÛÛœÝÙXÛÛ™ÈHÚÛH	HŒÂˆ™]\›ˆ	ÛZ[]\ßN‰ÔÝš[™ÊÙXÛÛ™ÊKœYÝ\
‹	Ì	Ê_XÂŸB™[˜Ý[ÛˆÙ]”^[\ÝÚ[”›ÝÜÊ
HÂˆÛÛœÝ^[\Ý›ÛÝHØÝ[Y[™Ù][[Y[žRY
	Ü^[\Ý]ZK\›ÛÝ	ÊNÂˆ[œÝ\™V”^[\Ý›ÝÜÓØœÙ\™\Š^[\Ý›ÛÝ
NÂˆYˆ
\^[\Ý›ÛÝ
HÂˆ×Þ”^[\Ý›ÝÜÐØXÚK›[™ÝHÂˆ×Þ”^[\Ý›ÝÜÐØXÚP]H\™›Ü›X[˜ÙK››ÝÊ
NÂˆ™]\›ˆ×Þ”^[\Ý›ÝÜÐØXÚNÂˆBˆÛÛœÝ›ÝÈH\™›Ü›X[˜ÙK››ÝÊ
NÂˆYˆ
W×Þ”^[\Ý›ÝÜÑ\H	‰ˆ
›ÝÈH×Þ”^[\Ý›ÝÜÐØXÚP]
HMŒ
Bˆ™]\›ˆ×Þ”^[\Ý›ÝÜÐØXÚNÂˆÛÛœÝ›ÝÜÈH\œ˜^K™œ›ÛJ^[\Ý›ÛÝœ]Y\žTÙ[XÝÜ[
	Ëœ\›ÝÉÊJNÂˆ×Þ”^[\Ý›ÝÜÐØXÚHH›ÝÜÂˆ›X\

›ÝÊHOˆÝš[™Ê›ÝË™Ù]]šX]J	Ø\šXK[X™[	ÊH›ÝË^ÛÛ[	ÉÊKœ™\XÙJ×ÊËÙË	È	ÊKš[J
JBˆ™š[\Š›ÛÛX[ŠBˆœÛXÙJŠNÂˆ×Þ”^[\Ý›ÝÜÑ\HH˜[ÙNÂˆ×Þ”^[\Ý›ÝÜÐØXÚP]H›ÝÎÂˆ™]\›ˆ×Þ”^[\Ý›ÝÜÐØXÚNÂŸB˜ÛÛœÝ×Þ”ÝX›TÚ[ÛÚÓX]š^H™]È‘QK“X]š^

NÂ˜ÛÛœÝ×Þ”ÝX›TÚ[]X]H™]È‘QK”]X]\›š[ÛŠ
NÂ˜ÛÛœÝ×Þ”ÝX›TÚ[ÛÚÕ\™Ù]H™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ”ÝX›TÚ[Ù[\ˆH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ”ÝX›TÚ[›ÛÝ\ˆH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ×Þ”ÝX›TÚ[˜XÚ[™Ó›ÙHH™]È‘QK“Øš™XÝÑ

NÂ˜ÛÛœÝ×Þ”ÝX›TÚ[\H™]È‘QK•™XÝÜŒÊK
NÂ˜ÛÛœÝ×Þ”ÝX›TÚ[ÛÜ›]X]H™]È‘QK”]X]\›š[ÛŠ
NÂ™[˜Ý[ÛˆÙ]”ÝX›TÚ[ÛÛ™šYÊ
HÂˆYˆ
×Þ”ÝX›TÚ[ÛÛ™šYÐØXÚH	‰ˆ×Þ”ÝX›TÚ[ÛÛ™šYÐØXÚU™\œÚ[ÛˆOOH×Þ”ÝYÙS^[Ý]™\œÚ[ÛŠBˆ™]\›ˆ×Þ”ÝX›TÚ[ÛÛ™šYÐØXÚNÂˆÛÛœÝ˜[™ÈHÙ]˜[™^[Ý]

NÂˆÛÛœÝÚ[\H˜[™Ë›YYXVŽÂˆ×Þ”ÝX›TÚ[ÛÛ™šYÐØXÚHHÂˆÚ[\ˆÜ][]VNˆ˜[™Ë][]P]Û–KˆÜ][]VŽˆ˜[™Ë][]P]Û–‹ˆ][]TÚYVˆKŒÍKˆÜÙ[\–Žˆ˜[™Ë›YYXV‹ˆYYXVŽˆ˜[™Ë›YYXV‹ˆÙ[\”ÝXÚÖNˆ˜[™Ëœ^[\ÝKˆ^[\ÝNˆ˜[™Ëœ^[\ÝKˆ^[\ÝŽˆ˜[™Ëœ^[\Ý‹ˆ]VNˆ˜[™Ë]VKˆ]VŽˆ˜[™Ë]V‹ˆ˜YÙVNˆ˜[™Ë˜˜YÙVKˆ˜YÙVŽˆ˜[™Ë˜˜YÙV‹ˆšYÚ[™[ˆ˜[™ËœÚYT[™[ˆšYÚ[™[š[X\žVNˆ˜[™Ë›YYXVHHŒ‹ˆšYÚ[™[ÙXÛÛ™\žVNˆ˜[™Ëœ^[\ÝHHŒ‹ˆšYÚ[™[Ý™\›^VNˆ˜[™Ë›Ý™\›^VKˆšYÚ[™[Žˆ˜[™ËœÚYT[™[‹ˆ›ÝÛT›ÝÖNˆ˜[™Ë˜›ÝÛVKˆ›ÝÛT›ÝÖŽˆ˜[™Ë˜›ÝÛV‹ˆ›ÝÛTÚYVˆL‹ˆ›ÝÛQ˜\”ÚYVˆŽˆYYXPÛÛ›ÛNˆ˜[™Ë›YYXPÛÛ›ÛKˆYYXPÛÛ›ÛÜ™XYˆŒ‹ˆYYXPÛÛ›ÛŽˆ˜[™Ë›YYXPÛÛ›Û‹ˆÝ™\›^PÙ[\–Nˆ˜[™Ë›Ý™\›^VKˆÝ™\›^PÙ[\–Žˆ˜[™Ë›Ý™\›^V‹ˆÜÝYÚ]Û–Nˆ˜[™Ë˜›ÝÛVKˆÜÝYÚ]Û–Žˆ˜[™Ë˜›ÝÛV‹ˆÜÝYÚ˜XÚÖˆLŒÍ‹ˆÜÝYÚ^[Ý]ˆŒNˆNÂˆ×Þ”ÝX›TÚ[ÛÛ™šYÐØXÚU™\œÚ[ÛˆH×Þ”ÝYÙS^[Ý]™\œÚ[ÛŽÂˆ™]\›ˆ×Þ”ÝX›TÚ[ÛÛ™šYÐØXÚNÂŸB™[˜Ý[ÛˆÙ]”ÝX›TÚ[]X]\›š[ÛŠ
HÂˆËÈÙY\H[[Y\œÚ]™HÚ[ÛÜ›X[˜ÚÜ™Y[™ÝYÙK\ÝX›K‚ˆËÈÙH[[[Û˜[HÈ“ÕÜšY[\ÙHQÚ[œÈÝØ\™HXYÙ]XXÚœ˜[YK‚ˆ™]\›ˆ×Þ”ÝX›TÚ[]X]ØXÚNÂŸB™[˜Ý[ÛˆXZÙV•ÛÜ›Ú[
KŠHÂˆÛÛœÝÛÜ›H˜[œÙ›Ü›V‘œ›ÛÝYÙSØØ[ÕÛÜ›
K‹×Þ‘œ›ÛÝYÙUÛÜ›ØÜ˜]Ú
NÂˆ™]\›ˆÈˆÛÜ›žNˆÛÜ›žKŽˆÛÜ›žˆNÂŸB™[˜Ý[ÛˆÙ]”ÝX›TÚ[›ÛÝ\”Ú[
Ý]
HÂˆÛÛœÝÛÛ™šYÈHÙ]”ÝX›TÚ[ÛÛ™šYÊ
NÂˆ™]\›ˆ˜[œÙ›Ü›V‘œ›ÛÝYÙSØØ[ÕÛÜ›
ÛÛ™šYË˜›ÝÛT›ÝÖKÛÛ™šYË˜›ÝÛT›ÝÖ‹Ý]
NÂŸB˜ÛÛœÝ—Ô“ÕUWÑTÔVWÐSPTÑTÈHÂˆÛYNˆ	ÖˆÛYIËˆ	Ú[[Y\œÚ]™KZÛYIÎˆ	ÖˆÛYIËˆX›Ý]ˆ	ÐX›Ý]YIËˆ	Þ‹XX›Ý]	Îˆ	ÐX›Ý]YIËˆ›Ú™XÝÎˆ	Ô›Ú™XÝÉËˆ	Þ‹\›Ú™XÝÉÎˆ	Ô›Ú™XÝÉËˆÚÚ[Îˆ	ÔÚÚ[ÉËˆ	Þ‹\ÚÚ[ÉÎˆ	ÔÚÚ[ÉËˆÛÛXÝˆ	ÐÛÛXÝ	Ëˆ	Þ‹XÛÛXÝ	Îˆ	ÐÛÛXÝ	ËˆÙ][™ÜÎˆ	ÖˆÙ][™ÜÉËˆ	Ú[[Y\œÚ]™K\Ù][™ÜÉÎˆ	ÖˆÙ][™ÜÉËŸNÂ™[˜Ý[Ûˆ›Ü›X[^™V”›Ý]RY
˜[YJHÂˆÛÛœÝÙ^HHÝš[™Ê˜[YH	ÚÛYIÊKš[J
KÓÝÙ\Ø\ÙJ
NÂˆYˆ
ZÙ^HÙ^HOOH	ÚÛYIÊBˆ™]\›ˆ	Ú[[Y\œÚ]™KZÛYIÎÂˆYˆ
Ù^HOOH	ÜÙ][™ÜÉÊBˆ™]\›ˆ	Ú[[Y\œÚ]™K\Ù][™ÜÉÎÂˆYˆ
Ù^HOOH	ØX›Ý]	ÊBˆ™]\›ˆ	Þ‹XX›Ý]	ÎÂˆYˆ
Ù^HOOH	Ü›Ú™XÝÉÊBˆ™]\›ˆ	Þ‹\›Ú™XÝÉÎÂˆYˆ
Ù^HOOH	ÜÚÚ[ÉÊBˆ™]\›ˆ	Þ‹\ÚÚ[ÉÎÂˆYˆ
Ù^HOOH	ØÛÛXÝ	ÊBˆ™]\›ˆ	Þ‹XÛÛXÝ	ÎÂˆ™]\›ˆÙ^NÂŸB™[˜Ý[ÛˆÙ]‘\Ü^T›Ý]U]J›Ý]U˜[YHH›Ý]JHÂˆÛÛœÝYH›Ü›X[^™V”›Ý]RY
›Ý]U˜[YJNÂˆ™]\›ˆ—Ô“ÕUWÑTÔVWÐSPTÑTÖÚYHÏÈYœ™\XÙJ×ž–ËW×KÚK	ÉÊKœ™\XÙJÖËW×JËÙË	È	ÊKœ™\XÙJ×—ËÙË
JHOˆKÕ\\Ø\ÙJ
JNÂŸB™[˜Ý[ÛˆÙ]”›Ý]TÚ[]J
HÂˆ™]\›ˆÙ]‘\Ü^T›Ý]U]J›Ý]JNÂŸB‹ËÈTÔÍŽKŒLNˆÙ[™\˜]Y[š[X]Yˆ\[™È]HÞ\Ý[H™[[Ý™Y‚›]×Þ”Ü]X[Ú[”Û˜\ÚÝØXÚRÙ^HH	ÉÎÂ›]×Þ”Ü]X[Ú[”Û˜\ÚÝØXÚHH[Â™[˜Ý[ÛˆÙ]”Ü]X[Ú[”Û˜\ÚÝ

HÂˆÛÛœÝÙÙÛSX™[H^[Ý]OOH	ÙÜšY	ÈÈ	ÔÝÚ]ÚÈ˜Z[	Èˆ	ÔÝÚ]ÚÈÜšY	ÎÂˆYˆ
\˜Z[
HÂˆ™]\›ˆÂˆš\ÚX›Nˆ˜[ÙKˆ^[Ý]ÙÙÛNˆÈš\ÚX›Nˆ˜[ÙKX™[ˆÙÙÛSX™[Kˆ˜YÙNˆÈš\ÚX›Nˆ˜[ÙK[XYÙTÜ˜Îˆ—ÑÒQ—ÐQÑWÕT“Kˆ[™[Îˆ×Kˆ]ÛœÎˆ×KˆNÂˆBˆÛÛœÝ˜Z[œšYÙHHÙ]”˜Z[œšYÙJ
NÂˆÛÛœÝØY™R[™^HX]›X^
X]œ›Ý[™
˜Z[\™Ù][™^ÏÈ˜Z[œšYÙOËš[™^ÏÈ˜Z[š[™^ÏÈ
JNÂˆÛÛœÝÚ[ÛÛ™šYÈHÙ]”ÝX›TÚ[ÛÛ™šYÊ
NÂˆÛÛœÝÚ[]X]HÙ]”ÝX›TÚ[]X]\›š[ÛŠ
NÂˆÛÛœÝØ\™Ý[[X\žHH


HOˆÂˆžHÂˆ™]\›ˆ˜Z[œšYÙOË™Ù]Ø\™Ý[[X\žOËŠØY™R[™^
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆBˆJJ
NÂˆÛÛœÝXÝ]™SX™[HÝš[™ÊØ\™Ý[[X\žOË›X™[ÏÈ	ÉÊKš[J
HÙ]”›Ý]TÚ[]J
NÂˆÛÛœÝXÝ]™TÝXˆHÝš[™ÊØ\™Ý[[X\žOËœÝXˆÏÈ	ÉÊKš[J
NÂˆÛÛœÝXÝ]™Q\ØÈHÝš[™ÊØ\™Ý[[X\žOË™\ØÈÏÈ	ÉÊKœ™\XÙJ×ÊËÙË	È	ÊKš[J
NÂˆÛÛœÝXÝ]™TÙXÝ[ÛˆHÝš[™ÊØ\™Ý[[X\žOËœÙXÝ[ÛˆÏÈ›Ý]HÏÈ	ÉÊKš[J
NÂˆÛÛœÝ^[\Ý›ÝÜÈHÙ]”^[\ÝÚ[”›ÝÜÊ
NÂˆÛÛœÝYYXTÝ]HHÙ]“YYXTÝ]J
NÂˆÛÛœÝ˜YÙTÜ˜ÈH—ÑÒQ—ÐQÑWÕT“ÂˆÛÛœÝÛ˜\ÚÝÙ^HHÂˆ×Þ”ÝYÙS^[Ý]™\œÚ[Û‹›Ý]K^[Ý]ØY™R[™^ˆXÝ]™SX™[XÝ]™TÝX‹XÝ]™Q\ØËXÝ]™TÙXÝ[Û‹ˆYYXTÝ]K˜XÚÕ]KYYXTÝ]Kš\Ô^Z[™ÈÈHˆYYXTÝ]K˜Ý\œ™[[™^ˆX]œ›Ý[™
[X™\ŠYYXTÝ]K˜Ý\œ™[[YHÏÈ
JKX]œ›Ý[™
[X™\ŠYYXTÝ]K™\˜][ÛˆÏÈ
JKˆX]œ›Ý[™
[X™\ŠYYXTÝ]K›Û[YHÏÈ
H
ˆL
K^[\Ý›ÝÜËš›Ú[Š	ð©‰ÊK˜YÙTÜ˜ÂˆKš›Ú[Š	ß	ÊNÂˆYˆ
×Þ”Ü]X[Ú[”Û˜\ÚÝØXÚH	‰ˆ×Þ”Ü]X[Ú[”Û˜\ÚÝØXÚRÙ^HOOHÛ˜\ÚÝÙ^JHÂˆ™]\›ˆ×Þ”Ü]X[Ú[”Û˜\ÚÝØXÚNÂˆBˆÛÛœÝ[™[ÈH×NÂˆÛÛœÝ]ÛœÈH×NÂˆ[™[Ëœ\Ú
ÂˆYˆ	Þ‹[YYXK\^Y\‰Ëˆš\ÚX›NˆYKˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYËÜ][]VKÚ[ÛÛ™šYË›YYXVŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆÎˆZYÚˆŒNˆ]Nˆ	ÐUQSÉËˆ›ÙNˆÂˆÝš[™ÊYYXTÝ]K˜XÚÕ]HÏÈ	Ó›È˜XÚÈÙ[XÝY	ÊKˆÕUH	ÛYYXTÝ]Kš\Ô^Z[™ÈÈ	ÔVRS‘ÉÈˆ	ÔUTÑQ	ßH8 (ˆPÒÈ	Ê[X™\ŠYYXTÝ]K˜Ý\œ™[[™^ÏÈ
H
ÈJ_XˆSQH	Ù›Ü›X]•Ú[•[YJ[X™\ŠYYXTÝ]K˜Ý\œ™[[YHÏÈ
J_HÈ	Ù›Ü›X]•Ú[•[YJ[X™\ŠYYXTÝ]K™\˜][ÛˆÏÈ
J_Xˆ“ÓSQH	ÓX]œ›Ý[™
‘QK“X]][Ë˜Û[\
[X™\ŠYYXTÝ]K›Û[YHÏÈJKJH
ˆL
_IXˆKš›Ú[Š	×‰ÊKˆ[™[ÛÛÜŽˆMŒØMØËˆÜXÚ]NˆŽMÍKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆ[™[Ëœ\Ú
ÂˆYˆ	Þ‹\^[\Ý	Ëˆš\ÚX›NˆYKˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYËœ^[\ÝKÚ[ÛÛ™šYËœ^[\ÝŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆÎˆZYÚˆŒM‹ˆ]Nˆ	Ô^[\Ý	Ëˆ›ÙNˆ^[\Ý›ÝÜË›[™ÝÈ^[\Ý›ÝÜË›X\

›ÝËY
HOˆ	ÚY
È_Kˆ	Ü›ÝßX
Kš›Ú[Š	×‰ÊHˆ	Ô^[\Ý[˜]˜Z[X›H[ˆ\È›Ý]K‰Ëˆ[™[ÛÛÜŽˆL™KˆÜXÚ]NˆŽMËˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆËÈTÔÍŽKŒLNˆYØXÞHÙ[™\˜]Y[š[X]Yˆ]KÜÙXÝ[Ûˆ[™[È™[[Ý™Y‚ˆËÈÝ]XËØ]]Ü™Y^Ý\™˜XÙ\È™[XZ[ˆ[ÝXÚY‚ˆ[™[Ëœ\Ú
ÂˆYˆ	Þ‹Y]Z[XÛÛ\[š[Û‰Ëˆš\ÚX›Nˆ˜[ÙKˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYËœšYÚ[™[Ú[ÛÛ™šYËœšYÚ[™[š[X\žVKÚ[ÛÛ™šYËœšYÚ[™[ŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆ^[Ý]OOH	ÙÜšY	ÈÈŽLˆˆŽˆZYÚˆ^[Ý]OOH	ÙÜšY	ÈÈÌˆˆ‹ˆ]NˆXÝ]™TÝXˆÈ	ØXÝ]™SX™[H8 (ˆ	ØXÝ]™TÝXŸXˆXÝ]™SX™[ˆ›ÙNˆØXÝ]™TÙXÝ[ÛˆÈÑPÕSÓˆ	ØXÝ]™TÙXÝ[Û‹Õ\\Ø\ÙJ
_Xˆ	ÉËXÝ]™Q\ØÈ	ÐÛÛ\[š[Ûˆ]Z[È™[XZ[ˆ[›™YÈHÝX›HˆÚ[[ˆ[[Y\œÚ]™H[ÙK‰×K™š[\Š›ÛÛX[ŠKš›Ú[Š	×‰ÊKˆ[™[ÛÛÜŽˆMÌÌNËˆÜXÚ]NˆŽMÍKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆYˆ
˜[ÙH	‰ˆ›Ý]HOOH	ÜÙ][™ÜÉÊHÂˆËÈTÔÈŽKŒÎžˆÙ[™\˜]YÚ[Ù][™ÜÈÝ\™˜XÙ\È™]\™Y[ˆ[[Y\œÚ]™H‹‚ˆËÈ]]Ü™YØÜ›Û\™XYHÓœÈÝÛˆÙ][™ÜËÐXØÙ\ÜÚXš[]H™\Ù[][Û‹‚ˆÛÛœÝÙ][™ÜÔ[™[]HH’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ÛÜË\Ù][™ÜÉÂˆÈ	ÔÑUS‘ÔÈ8 (ˆÔÉÂˆˆ’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ØXØÙ\ÜÚXš[]K\Ù][™ÜÉÂˆÈ	ÔÑUS‘ÔÈ8 (ˆPÐÑTÔÒP’SUIÂˆˆ	ÔÑUS‘ÔÉÎÂˆÛÛœÝÙ][™ÜÔ[™[›ÙHH’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ÛÜË\Ù][™ÜÉÂˆÈÙ]’[[Y\œÚ]™SÔÔÙ][™ÜÐ›ÙJ
Bˆˆ’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ØXØÙ\ÜÚXš[]K\Ù][™ÜÉÂˆÈÙ]’[[Y\œÚ]™PXØÙ\ÜÚXš[]P›ÙJ
BˆˆÂˆ	ÔÙ[XÝHÔÈÙ][™ÜÈÜˆXØÙ\ÜÚXš[]HØ\™ÈÜ[ˆH[[Y\œÚ]™HÛÛ\[š[Ûˆ[™[‰Ëˆ	Õ\ÙHˆ[™[ÈÝ^Hš^Y[ˆHÚ[Ú[HÓHÙ][™ÜÈÝ™\›^\È™[XZ[ˆ›ØÚÙY‰ËˆKš›Ú[Š	×‰ÊNÂˆ[™[Ëœ\Ú
ÂˆYˆ	Þ‹\Ù][™ÜË\Ý\™˜XÙIËˆš\ÚX›NˆYKˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYË›Ý™\›^PÙ[\–KÚ[ÛÛ™šYË›Ý™\›^PÙ[\–ŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŽ‹ˆZYÚˆKŒŒ‹ˆ]NˆÙ][™ÜÔ[™[]Kˆ›ÙNˆÙ][™ÜÔ[™[›ÙKˆ[™[ÛÛÜŽˆ’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ÛÜË\Ù][™ÜÉÈÈYŒØÌˆŒMÌˆÜXÚ]NˆŽNKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆBˆYˆ
˜[ÙH	‰ˆ’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ÛÜ\˜][™ËZ[œÝXÝ[ÛœÉÊHÂˆËÈTÔÈŽKŒÎžˆÙ[™\˜]YÜ\˜][™ËZ[œÝXÝ[ÛœÈÚ[Ý\™˜XÙH™]\™Y‚ˆËÈH]]Ü™YÜ\˜][™ËZ[œÝXÝ[ÛœÈ™\Ù[\ˆ^Û\Ú]™[HÝÛœÈ\Èœ›Û\ÝYÙH[™[‚ˆ[™[Ëœ\Ú
ÂˆYˆ	Þ‹[Ü\˜][™ËZ[œÝXÝ[ÛœË\Ý\™˜XÙIËˆš\ÚX›NˆYKˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYË›Ý™\›^PÙ[\–KÚ[ÛÛ™šYË›Ý™\›^PÙ[\–ŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŽMˆZYÚˆKŒˆ]Nˆ	ÓÔTUS‘ÈS”Õ•PÕSÓ”ÉËˆ›ÙNˆÙ]’[[Y\œÚ]™SÜ\˜][™Ò[œÝXÝ[ÛœÐ›ÙJ
Kˆ[™[ÛÛÜŽˆNØM˜KˆÜXÚ]NˆŽNKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆBˆ]ÛœËœ\Ú
ÂˆYˆ	Þ‹XLL^KX]Û‰Ëˆš\ÚX›NˆYKˆX™[ˆÙ]˜]]™VXØÙ\ÜÚXš[]Q[˜X›Y

HÈ	ÐXØÙ\ÜÚXš[]HÛ‰Èˆ	ÐXØÙ\ÜÚXš[]HÙ™‰ËˆXÝ[ÛŽˆ	ÝÙÙÛPLL^IËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
\Ú[ÛÛ™šYË][]TÚYVÚ[ÛÛ™šYËÜ][]VKÚ[ÛÛ™šYËÜ][]VŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŒÎˆZYÚˆŒLKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆ]ÛœËœ\Ú
ÂˆYˆ	Þ‹[ÜËX]Û‰Ëˆš\ÚX›NˆYKˆX™[ˆ’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ÛÜ\˜][™ËZ[œÝXÝ[ÛœÉÈÈ	ÐÛÜÙH[œÝXÝ[ÛœÉÈˆ	ÓÜ\˜][™È[œÝXÝ[ÛœÉËˆXÝ[ÛŽˆ	ÝÙÙÛSÜ\˜][™Ò[œÝXÝ[ÛœÉËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYË][]TÚYVÚ[ÛÛ™šYËÜ][]VKÚ[ÛÛ™šYËÜ][]VŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆˆZYÚˆŒLKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆËÈTÔÍŽKÎˆ˜XÚÈ[™ÜšYÔ˜Z[›ÝÛH˜]šYØ][Ûˆ\™H›ÈÛ™Ù\ˆ[Z]Y\ÂˆËÈÙ[™\˜]YÜ]X[RQš[Z]]™H]ÛœËˆZ\ˆXÝ[ÛœÈ›ÝÈ]™HÛˆBˆËÈ]]Ü™Y›ÝÛKXÛÛ›Ûš[Z]]™H›ÞHY\Ú\È[‚ˆËÈ”Ý]XÐÛÛ›ÛÝ\™˜XÙT™\Ù[\‹ÜÚ][Û™Yœ›ÛHHXÝX[Y\ÚÛÛ›ÛË‚ˆ]ÛœËœ\Ú
ÂˆYˆ	Þ‹\Ù][™ÜËX]Û‰Ëˆš\ÚX›Nˆ˜[ÙKˆX™[ˆ	ÔÙ][™ÜÈÈLL^IËˆXÝ[ÛŽˆ	ÛÜ[”Ù][™ÜÐXØÙ\ÜÚXš[]IËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYË˜›ÝÛTÚYVÚ[ÛÛ™šYË˜›ÝÛT›ÝÖKÚ[ÛÛ™šYË˜›ÝÛT›ÝÖŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŒÍ‹ˆZYÚˆŒLKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆ]ÛœËœ\Ú
ÂˆYˆ	Þ‹[YYXK\™]‰Ëˆš\ÚX›NˆYKˆX™[ˆ	Ô™]‰ËˆXÝ[ÛŽˆ	ÛYYXT™]‰ËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
\Ú[ÛÛ™šYË›YYXPÛÛ›ÛÜ™XYÚ[ÛÛ™šYË›YYXPÛÛ›ÛKÚ[ÛÛ™šYË›YYXPÛÛ›ÛŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŒNˆZYÚˆŒKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆ]ÛœËœ\Ú
ÂˆYˆ	Þ‹[YYXK\^IËˆš\ÚX›NˆYKˆX™[ˆYYXTÝ]Kš\Ô^Z[™ÈÈ	Ô]\ÙIÈˆ	Ô^IËˆXÝ[ÛŽˆ	ÛYYXUÙÙÛT^IËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYË›YYXPÛÛ›ÛKÚ[ÛÛ™šYË›YYXPÛÛ›ÛŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŒŒˆZYÚˆŒKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆ]ÛœËœ\Ú
ÂˆYˆ	Þ‹[YYXK[™^	Ëˆš\ÚX›NˆYKˆX™[ˆ	Ó™^	ËˆXÝ[ÛŽˆ	ÛYYXS™^	ËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYË›YYXPÛÛ›ÛÜ™XYÚ[ÛÛ™šYË›YYXPÛÛ›ÛKÚ[ÛÛ™šYË›YYXPÛÛ›ÛŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŒNˆZYÚˆŒKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆYˆ
›Ý]HOOH	ÜÙ][™ÜÉÊHÂˆÛÛœÝÙ][™ÜÐ˜\ÙVHLŒNÂˆÛÛœÝÙ][™ÜÐ˜\ÙVHHÚ[ÛÛ™šYË›Ý™\›^PÙ[\–H
ÈŒŒŽÂˆÛÛœÝÙ][™ÜÐ]ÛœÈHÂˆÉÞ‹\Ù][™ÜË[[ÙIËÙ]˜]]™VXØÙ\ÜÚXš[]Q[˜X›Y

HÈ	Ó[ÙHÛ‰Èˆ	Ó[ÙHÙ™‰Ë	ÝÙÙÛPLL^I×KˆÉÞ‹\Ù][™ÜËXÛÛ˜\Ý	ËLL^TÝ]K™^[™YšYÚÛÛ˜\ÝÈ	ÐÛÛ˜\ÝÛ‰Èˆ	ÐÛÛ˜\ÝÙ™‰Ë	ÝÙÙÛPLL^RYÚÛÛ˜\Ý	×KˆÉÞ‹\Ù][™ÜËY›\Ú	ËLL^TÝ]K™^[™Yœ™YXÙQ›\Ú[™ÈÈ	Ñ›\Ú™YXÙY	Èˆ	Ô™YXÙH›\Ú[™ÉË	ÝÙÙÛPLL^T™YXÙQ›\Ú[™É×KˆÉÞ‹\Ù][™ÜË\\XÛ\ÉËLL^TÝ]K™^[™Yœ™YXÙT\XÛ\ÈÈ	Ô\XÛ\È™YXÙY	Èˆ	Ô™YXÙH\XÛ\ÉË	ÝÙÙÛPLL^T\XÛ\É×KˆÉÞ‹\Ù][™ÜËY›ÙÉËLL^TÝ]K™^[™Y™\ØX›RÝ™\‘›ÙÈÈ	ÒÝ™\ˆ›ÙÈÙ™‰Èˆ	ÒÝ™\ˆ›ÙÈÛ‰Ë	ÝÙÙÛPLL^RÝ™\‘›ÙÉ×KˆÉÞ‹\Ù][™ÜË]^	ËLL^TÝ]K™^[™Y™^˜S\™ÙU^È	Ó\™ÙH^Û‰Èˆ	Ó\™ÙH^Ù™‰Ë	ÝÙÙÛPLL^S\™ÙU^	×KˆNÂˆÛÛœÝÚÝÐLL^P]ÛœÈH’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ØXØÙ\ÜÚXš[]K\Ù][™ÜÉÎÂˆÙ][™ÜÐ]ÛœË™›Ü‘XXÚ

ÚYX™[XÝ[Û—KY
HOˆÂˆÛÛœÝ›ÝÈHX]™›ÛÜŠYÈŠNÂˆÛÛœÝÛÛHY	HŽÂˆ]ÛœËœ\Ú
ÂˆYˆš\ÚX›NˆÚÝÐLL^P]ÛœËˆX™[ˆXÝ[Û‹ˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ù][™ÜÐ˜\ÙV
È
ÛÛ
ˆŒÍŠKÙ][™ÜÐ˜\ÙVHH
›ÝÈ
ˆŒN
KÚ[ÛÛ™šYË›Ý™\›^PÙ[\–ˆ
ÈŒ
Kˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŒÌˆZYÚˆŒKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆJNÂˆ]ÛœËœ\Ú
ÂˆYˆ	Þ‹\Ù][™ÜËXÛÜÙK\[™[	Ëˆš\ÚX›Nˆ’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ÛÜË\Ù][™ÜÉÈ’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ØXØÙ\ÜÚXš[]K\Ù][™ÜÉËˆX™[ˆ	ÐÛÜÙH[™[	ËˆXÝ[ÛŽˆ	ØÛÜÙV’[[Y\œÚ]™SÝ™\›^IËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYË›Ý™\›^PÙ[\–HH‹Ú[ÛÛ™šYË›Ý™\›^PÙ[\–ˆ
ÈŒ
Kˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŒÌ‹ˆZYÚˆŒKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆBˆYˆ
YÙ[ZTÝ]K˜XÝ]™JHÂˆ[™[Ëœ\Ú
ÂˆYˆ	Þ‹XYÙ[\Ý]\ÉËˆš\ÚX›NˆYKˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYË˜›ÝÛT›ÝÖH
ÈŒÚ[ÛÛ™šYË˜›ÝÛT›ÝÖˆ
ÈŒÊKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŽL‹ˆZYÚˆŒ‹ˆ]NˆYÙ[ZTÝ]K˜›ØÚÙYÈ	ÐUUÓ“ÓSÕTÈSÑH8 (ˆÈ“ÐÒÑQ	Èˆ
YÙ[ZTÝ]K™[Ý\ˆÈ	ÐUUÓ“ÓSÕTÈSÑH8 (ˆ•SÕT‰Èˆ	ÐUUÓ“ÓSÕTÈSÑIÊKˆ›ÙNˆÝš[™ÊYÙ[ZTÝ]KœÝ]\Õ^	ÐUUÓ“ÓSÕTÈSÑHPÕU‘IÊKˆ[™[ÛÛÜŽˆYÙ[ZTÝ]K˜›ØÚÙYÈ˜LÌÌŒˆMLØMÌ‹ˆÜXÚ]NˆŽNˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆ]ÛœËœ\Ú
ÂˆYˆ	Þ‹XYÙ[[]]IËˆš\ÚX›NˆYKˆX™[ˆÝš[™ÊYÙ[ZTÝ]K›]]SX™[
YÙ[ZTÝ]K›]]YÈ	ÐQÑS•ÎˆÑ‘‰Èˆ	ÐQÑS•ÎˆÓ‰ÊJKˆXÝ[ÛŽˆ	ØYÙ[ÙÙÛS]]IËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
LŒÚ[ÛÛ™šYË˜›ÝÛT›ÝÖH
ÈŒÚ[ÛÛ™šYË˜›ÝÛT›ÝÖˆ
ÈŒ
Kˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŒÍˆZYÚˆŒKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆ]ÛœËœ\Ú
ÂˆYˆ	Þ‹XYÙ[\ÝÜ	Ëˆš\ÚX›NˆYKˆX™[ˆ	ÑXXÝ]˜]HYÙ[	ËˆXÝ[ÛŽˆ	ØYÙ[ÝÜ	ËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
ŒÚ[ÛÛ™šYË˜›ÝÛT›ÝÖH
ÈŒÚ[ÛÛ™šYË˜›ÝÛT›ÝÖˆ
ÈŒ
Kˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆŒÍˆZYÚˆŒKˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆJNÂˆBˆ×Þ”Ü]X[Ú[”Û˜\ÚÝØXÚRÙ^HHÛ˜\ÚÝÙ^NÂˆ×Þ”Ü]X[Ú[”Û˜\ÚÝØXÚHHÂˆš\ÚX›NˆYKˆ˜YÙNˆÂˆš\ÚX›NˆYKˆ[XYÙTÜ˜Îˆ˜YÙTÜ˜ËˆÜÚ][ÛŽˆXZÙV•ÛÜ›Ú[
Ú[ÛÛ™šYË˜˜YÙVKÚ[ÛÛ™šYË˜˜YÙVŠKˆ]X]\›š[ÛŽˆÚ[]X]ˆÚYˆ^[Ý]OOH	ÙÜšY	ÈÈKŒˆŽNˆÜXÚ]NˆŽNˆš[›Ø\™ÐØ[Y\˜Nˆ˜[ÙKˆKˆ^[Ý]ÙÙÛNˆÂˆš\ÚX›Nˆ˜[ÙKˆX™[ˆÙÙÛSX™[ˆKˆ[™[Ëˆ]ÛœËˆNÂˆ™]\›ˆ×Þ”Ü]X[Ú[”Û˜\ÚÝØXÚNÂŸB™[˜Ý[Ûˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
X™[Øš™XÝ
HÂˆYˆ
[Øš™XÝ
Bˆ™]\›ˆÈX™[Z\ÜÚ[™ÎˆYHNÂˆÛÛœÝÜH™]È‘QK•™XÝÜŒÊ
NÂˆÛÛœÝÜHH™]È‘QK”]X]\›š[ÛŠ
NÂˆÛÛœÝÜÈH™]È‘QK•™XÝÜŒÊ
NÂˆÛÛœÝÜH™]È‘QK•™XÝÜŒÊ
NÂˆÛÛœÝÙˆH™]È‘QK•™XÝÜŒÊ
NÂˆØš™XÝ\]SX]š^ÛÜ›
YJNÂˆØš™XÝ™Ù]ÛÜ›ÜÚ][ÛŠÜ
NÂˆØš™XÝ™Ù]ÛÜ›]X]\›š[ÛŠÜJNÂˆØš™XÝ™Ù]ÛÜ›ØØ[JÜÊNÂˆ”™Y™\™[˜ÙPØ[Y\˜K\]SX]š^ÛÜ›
YJNÂˆ”™Y™\™[˜ÙPØ[Y\˜K™Ù]ÛÜ›ÜÚ][ÛŠÜ
NÂˆ”™Y™\™[˜ÙPØ[Y\˜K™Ù]ÛÜ›\™XÝ[ÛŠÙŠK››Ü›X[^™J
NÂˆÛÛœÝÓØš™XÝHÜ˜ÛÛ™J
KœÝXŠÜ
NÂˆÛÛœÝ\Ý[˜ÙQœ›ÛPØ[Y\˜HHÓØš™XÝ›[™Ý

NÂˆÛÛœÝ›ÜØ\™ÝH\Ý[˜ÙQœ›ÛPØ[Y\˜HˆYKMˆÈÓØš™XÝ››Ü›X[^™J
K™Ý
ÙŠHˆÂˆÛÛœÝ^XÝY\™[HX™[OOH	Ö‘œ›ÛÝYÙT›ÛÝ	ÈÈ[™Yš[™Yˆ
X™[š[˜ÛY\Ê	ÔÜ]X[Ø\™˜Z[‰ÊHX™[š[˜ÛY\Ê	Ò[[Y\œÚ]™PØ\™˜Z[ˆ›ÛÝ	ÊHÈ[™Yš[™Yˆ	Ö‘œ›ÛÝYÙT›ÛÝ	ÊNÂˆÛÛœÝ\™[HØš™XÝœ\™[Ë›˜[YH	Ê›Û™JIÎÂˆÛÛœÝØ\›š[™ÜÈH×NÂˆYˆ
Ü›[™Ý

HŒN	‰ˆX™[OOH	Ö‘œ›ÛÝYÙT›ÛÝ	ÊBˆØ\›š[™ÜËœ\Ú
	Ó‘PT—ÕÓÔ“ÓÔ’QÒS—ÐÒPÒ×ÐSÒÔ’S‘ÉÊNÂˆYˆ
›ÜØ\™ÝHŒH	‰ˆX™[OOH	Ö‘œ›ÛÝYÙT›ÛÝ	ÊBˆØ\›š[™ÜËœ\Ú
	Ð‘RS‘ÓÔ—Ó“ÕÒS—Ñ”“Ó•ÓÑ—ÐÐSQTIÊNÂˆYˆ
^XÝY\™[	‰ˆ\™[OOH^XÝY\™[	‰ˆJX™[OOH	Ö‘œ›ÛÝYÙT›ÛÝ	È	‰ˆ\™[OOH	Ê[›˜[YY
IÊJBˆØ\›š[™ÜËœ\Ú
S‘VPÕQÔT‘S•ÑVPÕQÉÙ^XÝY\™[X
NÂˆ™]\›ˆÈX™[˜[YNˆØš™XÝ›˜[YH	Ê[›˜[YY
IË\™[^XÝY\™[š\ÚX›NˆØš™XÝš\ÚX›KˆØØ[ÜÚ][ÛŽˆÈˆ[X™\ŠØš™XÝœÜÚ][Û‹žÑš^Y
ÊJKNˆ[X™\ŠØš™XÝœÜÚ][Û‹žKÑš^Y
ÊJKŽˆ[X™\ŠØš™XÝœÜÚ][Û‹ž‹Ñš^Y
ÊJHKˆÛÜ›ÜÚ][ÛŽˆÈˆ[X™\ŠÜžÑš^Y
ÊJKNˆ[X™\ŠÜžKÑš^Y
ÊJKŽˆ[X™\ŠÜž‹Ñš^Y
ÊJHKˆ]X]\›š[ÛŽˆÈˆ[X™\ŠÜKžÑš^Y

JKNˆ[X™\ŠÜKžKÑš^Y

JKŽˆ[X™\ŠÜKž‹Ñš^Y

JKÎˆ[X™\ŠÜKËÑš^Y

JHKˆØØ[NˆÈˆ[X™\ŠÜËžÑš^Y
ÊJKNˆ[X™\ŠÜËžKÑš^Y
ÊJKŽˆ[X™\ŠÜËž‹Ñš^Y
ÊJHKˆ\Ý[˜ÙQœ›ÛPØ[Y\˜Nˆ[X™\Š\Ý[˜ÙQœ›ÛPØ[Y\˜KÑš^Y
ÊJK›ÜØ\™Ýˆ[X™\Š›ÜØ\™ÝÑš^Y
ÊJKØ\›š[™ÜÈNÂŸB™[˜Ý[Ûˆ[œÝ[“^[Ý]]Y]

HÂˆžHÂˆÚ[™ÝË—×ÒSSÔ×Ö—ÓVSÕUÐUQU×ÈH

HOˆÂˆYˆ
XØ[”[“]]][™ÑXYÐÛÛ[X[™
	Û^[Ý]]Y]	ÊJHÂˆ™]\›ˆÂˆ›ØÚÙYˆYKˆ™X\ÛÛŽˆ	Öˆ˜[œÚ][ÛˆÜˆ[[Y\œÚ]™HÝÛ™\œÚ\›ØÚÜÈ]]][™È^[Ý]]Y]	ËˆØY™]NˆÙ]XYÐÛÛ[X[™ØY™]T™\Ü

Kˆ˜[œÙ™\œ˜Z[ŽˆÙ]˜[œÙ™\œ˜Z[”™\Ü

KˆNÂˆBˆÞ[˜Ö‘œ›ÛÝYÙP[˜ÚÜœÊ
NÂˆÛÛœÝÜ]X[Ý]\ˆHÜ]X[Ø\™˜Z[ŽÂˆÛÛœÝÜ]X[˜Z[›ÛÝHÜ]X[Ø\™˜Z[Ëœ˜Z[›ÛÝÏÈ[ÂˆÛÛœÝ›ÝÜÈHÂˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ö‘œ›ÛÝYÙT›ÛÝ	Ë‘œ›ÛÝYÙT›ÛÝ
K\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ð]Y[Ô^Y\[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	Ð]Y[Ô^Y\[˜ÚÜ‰ÊJKˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ô^[\Ý[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	Ô^[\Ý[˜ÚÜ‰ÊJK\ØÜšX™V“Øš™XÝ›Ü]Y]
	ÐXØÙ\ÜÚXš[]P]Û[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	ÐXØÙ\ÜÚXš[]P]Û[˜ÚÜ‰ÊJKˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
	ÓÜ\˜][™Ò[œÝXÝ[ÛœÐ]Û[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	ÓÜ\˜][™Ò[œÝXÝ[ÛœÐ]Û[˜ÚÜ‰ÊJKˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ð[š[X]YÚY˜YÙP[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	Ð[š[X]YÚY˜YÙP[˜ÚÜ‰ÊJKˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ò[[Y\œÚ]™PØ\™˜Z[[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	Ò[[Y\œÚ]™PØ\™˜Z[[˜ÚÜ‰ÊJK\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ò[[Y\œÚ]™PØ\™˜Z[ˆ›ÛÝ	Ë[[Y\œÚ]™PØ\™˜Z[ŠKˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
	ÔÜ]X[Ø\™˜Z[ˆÝ]\ˆÜ›Ý\	ËÜ]X[Ý]\ŠK\ØÜšX™V“Øš™XÝ›Ü]Y]
	ÔÜ]X[Ø\™˜Z[ˆ˜Z[›ÛÝ	ËÜ]X[˜Z[›ÛÝ
Kˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
	ÔÜÝYÚ[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	ÔÜÝYÚ[˜ÚÜ‰ÊJK\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ð›ÝÛS˜]šYØ][Û[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	Ð›ÝÛS˜]šYØ][Û[˜ÚÜ‰ÊJKˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ñ›Û\”ØÜ™Y[[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	Ñ›Û\”ØÜ™Y[[˜ÚÜ‰ÊJK\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ô›Ú™XÝØÜ™Y[[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	Ô›Ú™XÝØÜ™Y[[˜ÚÜ‰ÊJKˆ\ØÜšX™V“Øš™XÝ›Ü]Y]
	ÔÙXÝ[Û•š\ÝX[Ð[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	ÔÙXÝ[Û•š\ÝX[Ð[˜ÚÜ‰ÊJK\ØÜšX™V“Øš™XÝ›Ü]Y]
	Ð˜XÚÙÜ›Ý[™Üš^›Û[˜ÚÜ‰ËÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	Ð˜XÚÙÜ›Ý[™Üš^›Û[˜ÚÜ‰ÊJKˆNÂˆÛÛœÝÝ™\›\ÈH×NÂˆ›Üˆ
]HHÈH›ÝÜË›[™ÝÈJÊÊBˆ›Üˆ
]ˆHH
ÈNÈˆ›ÝÜË›[™ÝÈŠÊÊHÂˆÛÛœÝHH›ÝÜÖÚWNÂˆÛÛœÝˆH›ÝÜÖÚ—NÂˆYˆ
XKÛÜ›ÜÚ][ÛˆX‹ÛÜ›ÜÚ][ÛˆKš\ÚX›HOOH˜[ÙH‹š\ÚX›HOOH˜[ÙJBˆÛÛ[YNÂˆYˆ
K›X™[OOH	Ö‘œ›ÛÝYÙT›ÛÝ	È‹›X™[OOH	Ö‘œ›ÛÝYÙT›ÛÝ	ÊBˆÛÛ[YNÂˆÛÛœÝHKÛÜ›ÜÚ][Û‹žH‹ÛÜ›ÜÚ][Û‹žHHKÛÜ›ÜÚ][Û‹žHH‹ÛÜ›ÜÚ][Û‹žKˆHKÛÜ›ÜÚ][Û‹žˆH‹ÛÜ›ÜÚ][Û‹žŽÂˆYˆ
X]œÜ\

ˆ
ÈH
ˆH
Èˆ
ˆŠHŒMŠBˆÝ™\›\Ëœ\Ú
	ØK›X™[OO‰Ø‹›X™[X
NÂˆBˆËÈKKKH\ÜÈŽH^[™Y˜[Y][ÛˆKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKBˆÛÛœÝ\ÜÌŽHHÈØ\›š[™ÜÎˆ×K[™›ÎˆßHNÂˆËÈ›ÛÜˆ	ˆT‹Õ”ˆ\š]BˆÛÛœÝÚ\™Y›ÛÜ–HH—ÔÒT‘QÑ“ÓÔ—ÖNÂˆÛÛœÝ“[ÙHH“[ÙQØ]K™Ù][ÙJ
NÂˆÛÛœÝ\ÐTˆH“[ÙHOOH	Þ‹X\‰ÎÂˆÛÛœÝ\Õ”ˆH“[ÙHOOH	Þ‹]œ‰ÎÂˆ\ÜÌŽKš[™›Ëž“[ÙHH“[ÙNÂˆ\ÜÌŽKš[™›ËœÚ\™Y›ÛÜ–HHÚ\™Y›ÛÜ–NÂˆ\ÜÌŽKš[™›Ë\Ú[™ÔÚ\™Y›ÛÜˆHYNÂˆYˆ
\ÐTˆ\Õ”ŠHÂˆžHÂˆÛÛœÝÙ\ÜÚ[ÛˆH™[™\™\‹žË™Ù]Ù\ÜÚ[ÛËŠ
HÏÈ[ÂˆÛÛœÝ™Y™\™[˜ÙTÜXÙU\HHÙ\ÜÚ[ÛË—×Ú˜[[ÜÔ™Y™\™[˜ÙTÜXÙU\HÏÈ	Ê[šÛ›ÝÛŠIÎÂˆ\ÜÌŽKš[™›Ëœ™Y™\™[˜ÙTÜXÙU\HH™Y™\™[˜ÙTÜXÙU\NÂˆËÈØØ[Y›ÛÜˆYX[œÈOL\ÈHXÝX[›ÛÜˆ
ÛÜœ™XÝ
BˆËÈØØ[YX[œÈOL\È]XYÙ]Ý\
ŒK›HX›Ý™H›ÛÜŽÈT‹Y[]˜][ÛˆYÊBˆYˆ
™Y™\™[˜ÙTÜXÙU\H	‰ˆ™Y™\™[˜ÙTÜXÙU\HOOH	ÛØØ[Y›ÛÜ‰È	‰ˆ™Y™\™[˜ÙTÜXÙU\HOOH	Ø›Ý[™YY›ÛÜ‰ÊHÂˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
‘Q‘T‘SÑWÔÔPÑWÓ“ÕÑ“ÓÔ—ÐTÑQ‰Ü™Y™\™[˜ÙTÜXÙU\_X
NÂˆBˆBˆØ]ÚÈBˆBˆËÈÜÝYÚ›ÛÜˆÜ›Ý[™[™ÂˆÛÛœÝÜÝYÚ[˜ÚÜˆHÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	ÔÜÝYÚ[˜ÚÜ‰ÊNÂˆÛÛœÝÜÝYÚÛÜ›HÜÝYÚ[˜ÚÜ‹™Ù]ÛÜ›ÜÚ][ÛŠ™]È‘QK•™XÝÜŒÊ
JNÂˆ\ÜÌŽKš[™›ËœÜÝYÚÛÜ›HH[X™\ŠÜÝYÚÛÜ›žKÑš^Y
ÊJNÂˆYˆ
X]˜XœÊÜÝYÚÛÜ›žHH
Ú\™Y›ÛÜ–H
ÈŒMJJHˆŒL
HÂˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
ÔÕQÒÓ“ÕÑÔ“ÕS‘QÕ×Ñ“ÓÔ—ÝÛÜ›ÞOIÜÜÝYÚÛÜ›žKÑš^Y
Ê_WÙ^XÝY8¢b	ÊÚ\™Y›ÛÜ–H
ÈŒMJKÑš^Y
Ê_X
NÂˆBˆÛÛœÝ˜Z[[˜ÚÜˆHÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	Ò[[Y\œÚ]™PØ\™˜Z[[˜ÚÜ‰ÊNÂˆÛÛœÝ˜Z[[˜ÚÜ•ÛÜ›H˜Z[[˜ÚÜ‹™Ù]ÛÜ›ÜÚ][ÛŠ™]È‘QK•™XÝÜŒÊ
JNÂˆYˆ
ÜÝYÚÛÜ›žHˆ˜Z[[˜ÚÜ•ÛÜ›žHHŒÌ
HÂˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
	ÔÔÕQÒÑ“ÐUS‘×ÐUÔRSÒRQÒÓ“ÕÑ“ÓÔ‰ÊNÂˆBˆËÈ[[Y\œÚ]™PØ\™˜Z[ˆØØ[H
\™Ù]ŒKx $ÌKÍ[HÚYHXÝ]™HØ\™
Bˆ]˜Z[ØØ[R[™›ÈHÈ]˜Z[X›Nˆ˜[ÙHNÂˆžHÂˆÛÛœÝ˜Z[™YˆH[[Y\œÚ]™PØ\™˜Z[ŽÂˆYˆ
˜Z[™YŠHÂˆÛÛœÝÝ[HH˜Z[™Y‹œÝ[HÏÈßNÂˆÛÛœÝ•[š]ØØ[HH[X™\ŠÝ[Kž•[š]ØØ[HÏÈŒN
NÂˆÛÛœÝØ\™ÚYH[X™\ŠÝ[K˜Ø\™ÚYÏÈËŠNÂˆÛÛœÝØ\™ZYÚH[X™\ŠÝ[K˜Ø\™ZYÚÏÈ‹Œ
NÂˆÛÛœÝœ˜[YTØØ[VH[X™\ŠÝ[K™œ˜[YTØØ[VÏÈKLŠNÂˆÛÛœÝœ˜[YTØØ[VHH[X™\ŠÝ[K™œ˜[YTØØ[VHÏÈKŒÊNÂˆÛÛœÝXÝ]™PØ\™ÚYHHØ\™ÚY
ˆ•[š]ØØ[H
ˆœ˜[YTØØ[VÂˆÛÛœÝXÝ]™PØ\™ZYÚHHØ\™ZYÚ
ˆ•[š]ØØ[H
ˆœ˜[YTØØ[VNÂˆ˜Z[ØØ[R[™›ÈHÂˆ]˜Z[X›NˆYKˆ•[š]ØØ[KˆXÝ]™PØ\™ÚYNˆ[X™\ŠXÝ]™PØ\™ÚYKÑš^Y
ÊJKˆXÝ]™PØ\™ZYÚNˆ[X™\ŠXÝ]™PØ\™ZYÚKÑš^Y
ÊJKˆ\™Ù]ÚY˜[™ÙNˆ	ÌKx $ÌKÍHIËˆ\™Ù]ZYÚ˜[™ÙNˆ	ÌŽx $ÌKŒHIËˆNÂˆYˆ
XÝ]™PØ\™ÚYHKXÝ]™PØ\™ZYÚHŽ
HÂˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
SSQT”ÒU‘WÔRSÐ‘SÕ×ÕT‘ÑUÔÐÐSWÝÏIØXÝ]™PØ\™ÚYKÑš^Y
Š_WÚIØXÝ]™PØ\™ZYÚKÑš^Y
Š_X
NÂˆBˆYˆ
XÝ]™PØ\™ÚYHˆKŽMHXÝ]™PØ\™ZYÚHˆKŒŒ
HÂˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
SSQT”ÒU‘WÔRSÐP“Õ‘WÕT‘ÑUÔÐÐSWÝÏIØXÝ]™PØ\™ÚYKÑš^Y
Š_WÚIØXÝ]™PØ\™ZYÚKÑš^Y
Š_X
NÂˆBˆBˆ[ÙHÂˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
	ÒSSQT”ÒU‘WÔRSÓ“ÕÒS”ÕS•PUQ	ÊNÂˆBˆBˆØ]Ú
JHÂˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
RSÔÐÐSWÐÒPÒ×ÑRSQ‰ÙOË›Y\ÜØYÙHÏÈ	Ù\œ‰ßX
NÂˆBˆ\ÜÌŽKš[™›Ëš[[Y\œÚ]™T˜Z[H˜Z[ØØ[R[™›ÎÂˆËÈ\XØ]H›ÝÛK\›ÝÈ]XÝ[Ûˆ
˜XÚËÔÝÚ]Ú]ÛœÈÚÝ[\X\ˆÓÑJBˆ]\XØ]S[ÙUÙÙÛPÛÝ[HÂˆ]\XØ]P˜XÚÐÛÝ[HÂˆ]YØXÞP›YTš[Z]]™S˜]ÛÝ[HÂˆžHÂˆÛÛœÝ[ÙUÙÙÛRYÈH™]ÈÙ]

NÂˆÛÛœÝ˜XÚÒYÈH™]ÈÙ]

NÂˆ”ØÙ[™K˜]™\œÙJ
ØšŠHOˆÂˆYˆ
[Øš‹š\ÚX›JBˆ™]\›ŽÂˆÛÛœÝ˜[YHHÝš[™ÊØš‹›˜[YHÏÈ	ÉÊKÓÝÙ\Ø\ÙJ
NÂˆÛÛœÝYHØš‹\Ù\‘]HÏÈßNÂˆÛÛœÝ›ÛHHÝš[™ÊYœ›ÛHÏÈ	ÉÊKÓÝÙ\Ø\ÙJ
NÂˆÛÛœÝ]Û’YHÝš[™ÊYž]Û’YÏÈ˜[YJKÓÝÙ\Ø\ÙJ
NÂˆYˆ
›ÛHOOH	Û^[Ý]	È˜[YKš[˜ÛY\Ê	Þ‹[˜]‹[^[Ý]	ÊJBˆ[ÙUÙÙÛRYË˜Y
]Û’Y˜[YJNÂˆYˆ
›ÛHOOH	Ø˜XÚÉÈ˜[YHOOH	Þ‹[˜]‹X˜XÚÉÊBˆ˜XÚÒYË˜Y
]Û’Y˜[YJNÂˆÛÛœÝX]\šX[HØš‹›X]\šX[ÂˆÛÛœÝX]ÛÛÜˆHX]\šX[Ë˜ÛÛÜË™Ù]^ËŠ
NÂˆÛÛœÝ\ÓYØXÞS˜[YHH˜[YHOOH	Þ‹[˜]‹X˜XÚÉÈ˜[YHOOH	Þ‹[˜]‹[^[Ý]	È˜[YKš[˜ÛY\Ê	Þ‹[˜]‹X˜XÚÎš\ÝX[	ÊH˜[YKš[˜ÛY\Ê	Þ‹[˜]‹[^[Ý]š\ÝX[	ÊNÂˆÛÛœÝ\ÓYØXÞP›YHHX]ÛÛÜˆOOHYY	‰ˆ
›ÛHOOH	Ø˜XÚÉÈ›ÛHOOH	Û^[Ý]	È˜[YKš[˜ÛY\Ê	Þ‹[˜]‰ÊJNÂˆYˆ
\ÓYØXÞS˜[YH\ÓYØXÞP›YJBˆYØXÞP›YTš[Z]]™S˜]ÛÝ[
ÊÎÂˆJNÂˆ\XØ]S[ÙUÙÙÛPÛÝ[H[ÙUÙÙÛRYËœÚ^™NÂˆ\XØ]P˜XÚÐÛÝ[H˜XÚÒYËœÚ^™NÂˆBˆØ]ÚÈBˆ\ÜÌŽKš[™›Ë›[ÙUÙÙÛUš\ÚX›PÛÝ[H\XØ]S[ÙUÙÙÛPÛÝ[Âˆ\ÜÌŽKš[™›Ë˜˜XÚÐ]Û•š\ÚX›PÛÝ[H\XØ]P˜XÚÐÛÝ[Âˆ\ÜÌŽKš[™›Ë›YØXÞP›YTš[Z]]™S˜]ÛÝ[HYØXÞP›YTš[Z]]™S˜]ÛÝ[ÂˆYˆ
\XØ]S[ÙUÙÙÛPÛÝ[ˆJBˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
TPÐUWÓSÑWÕÑÑÓWÐÓÕS•ÉÙ\XØ]S[ÙUÙÙÛPÛÝ[X
NÂˆYˆ
\XØ]P˜XÚÐÛÝ[ˆJBˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
TPÐUWÐPÒ×Ð•UÓ—ÐÓÕS•ÉÙ\XØ]P˜XÚÐÛÝ[X
NÂˆYˆ
YØXÞP›YTš[Z]]™S˜]ÛÝ[ˆ
Bˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
QÐPÖWÐ“QWÔ’SRUU‘WÓU—Õ’TÒP“WÉÛYØXÞP›YTš[Z]]™S˜]ÛÝ[X
NÂˆËÈ™Z[™XØ[Y\˜HÈÜšYÚ[ˆÚXÚÜÈ[™XYH[ˆ\ØÜšX™V“Øš™XÝ›Ü]Y]Ø\›š[™ÜËˆËÈ]X˜›HHÜ[]™[Ý[[X\žH›Üˆ[[Y\œÚ]™PØ\™˜Z[ˆÜXÚYšXØ[K‚ˆÛÛœÝ˜Z[›ÝÈH›ÝÜË™š[™

ŠHOˆ‹›X™[OOH	Ò[[Y\œÚ]™PØ\™˜Z[ˆ›ÛÝ	ÊNÂˆYˆ
˜Z[›ÝÏËØ\›š[™ÜÏË›[™Ý
Bˆ\ÜÌŽKØ\›š[™ÜËœ\Ú
SSQT”ÒU‘WÔRSÔPÑSQS•‰Ü˜Z[›ÝËØ\›š[™ÜËš›Ú[Š	ß	Ê_X
NÂˆËÈ\ÜÈÌ^[™YšY[]HÈ˜YÙHÈ›Ú™XÝÈÜÝYÚ]Y][™ÂˆÛÛœÝ\ÜÌÌH\ÜÌŽNÂˆ\ÜÌÌš[™›Ëœ\ÜÈHÌÂˆžHÂˆÛÛœÝ˜YÙT›ÛÝH’˜[[ÜÐ˜YÙT™\Ù[\Ëœ›ÛÝÏÈ[ÂˆÛÛœÝ˜YÙU\Ù\ˆH
˜YÙT›ÛÝË\Ù\‘]HÏÈßJNÂˆÛÛœÝ˜YÙTÛÝ\˜ÙHHÝš[™Ê˜YÙU\Ù\‹š˜[[ÜÐ˜YÙP\ÜÙ]ÏÈ—ÑÓ—ÐQÑWÕT“
NÂˆÛÛœÝ˜YÙT[[YHHÝš[™Ê˜YÙU\Ù\‹š˜[[ÜÐ˜YÙT[[YHÏÈ	Þ‹YÛ‹[Û›IÊNÂˆ\ÜÌÌš[™›Ë˜˜YÙHHÈ˜YÙTÛÝ\˜ÙK˜YÙT[[YKÛ“Û›Nˆ˜YÙT[[YHOOH	Þ‹YÛ‹[Û›IÈNÂˆYˆ
˜YÙT[[YHOOH	Þ‹YÛ‹[Û›IÊBˆ\ÜÌÌØ\›š[™ÜËœ\Ú
—ÐQÑWÔ•S•SQWÓ“ÕÑÓ—ÓÓ“N‰Ø˜YÙT[[Y_X
NÂˆYˆ
K×™ÛŠÎ‰ÏÈ×JKÚK\Ý
˜YÙTÛÝ\˜ÙJJBˆ\ÜÌÌØ\›š[™ÜËœ\Ú
—ÐQÑWÔÓÕTÑWÓ“ÕÑÓŽ‰Ø˜YÙTÛÝ\˜Ù_X
NÂˆBˆØ]Ú
JHÂˆ\ÜÌÌØ\›š[™ÜËœ\Ú
QÑWÐUQUÑRSQ‰ÙOË›Y\ÜØYÙHÏÈ	Ù\œ‰ßX
NÂˆBˆžHÂˆÛÛœÝ˜Z[™YˆH[[Y\œÚ]™PØ\™˜Z[ŽÂˆÛÛœÝXÝ]™PØ\™[™^H[X™\Š˜Z[™YË™Ù]XÝ]™PØ\™[™^ËŠ
HÏÈ˜Z[™YË™Ù]›ØÝ\ÙY[™^ËŠ
HÏÈ
NÂˆÛÛœÝÝ™\™YØ\™[™^H˜Z[™YË™Ù]Ý™\™YØ\™[™^ËŠ
HÏÈ[ÂˆÛÛœÝXÝ]™TÙXÝ[ÛˆHÝš[™Ê˜Z[™YË™Ù]Ý\œ™[ÙXÝ[ÛËŠ
HÏÈ›Ý]JNÂˆÛÛœÝXÝ]™S^[Ý][ÙHHÝš[™Ê˜Z[™YË™Ù]^[Ý]ËŠ
HÏÈ^[Ý]
NÂˆÛÛœÝXÝ]™TÜÈH˜Z[™YË™Ù]ÜÝYÚ\™Ù]ÛÜ›ÜÚ][ÛËŠ™]È‘QK•™XÝÜŒÊ
JHÏÈ[Âˆ\ÜÌÌš[™›Ë˜XÝ]™S^[Ý][ÙHHXÝ]™S^[Ý][ÙNÂˆ\ÜÌÌš[™›Ë˜XÝ]™PØ\™[™^HXÝ]™PØ\™[™^Âˆ\ÜÌÌš[™›ËšÝ™\™YØ\™[™^HÝ™\™YØ\™[™^Âˆ\ÜÌÌš[™›Ë˜XÝ]™TÙXÝ[ÛˆHXÝ]™TÙXÝ[ÛŽÂˆYˆ
XÝ]™TÜÊBˆ\ÜÌÌš[™›Ë˜XÝ]™PØ\™ÛÜ›ÜÚ][ÛˆHÈˆ[X™\ŠXÝ]™TÜËžÑš^Y
ÊJKNˆ[X™\ŠXÝ]™TÜËžKÑš^Y
ÊJKŽˆ[X™\ŠXÝ]™TÜËž‹Ñš^Y
ÊJHNÂˆÛÛœÝÜÝYÚ\™Ù]ÛÜ›HÙ]‘œ›ÛÝYÙP[˜ÚÜŠ	ÔÜÝYÚ[˜ÚÜ‰ÊK™Ù]ÛÜ›ÜÚ][ÛŠ™]È‘QK•™XÝÜŒÊ
JNÂˆ\ÜÌÌš[™›ËœÜÝYÚ\™Ù]ÛÜ›ÜÚ][ÛˆHÈˆ[X™\ŠÜÝYÚ\™Ù]ÛÜ›žÑš^Y
ÊJKNˆ[X™\ŠÜÝYÚ\™Ù]ÛÜ›žKÑš^Y
ÊJKŽˆ[X™\ŠÜÝYÚ\™Ù]ÛÜ›ž‹Ñš^Y
ÊJHNÂˆ\ÜÌÌš[™›ËœÜÝYÚ›ÛÜ–U˜[Y][ÛˆH[X™\Š
ÜÝYÚ\™Ù]ÛÜ›žHH
—ÔÒT‘QÑ“ÓÔ—ÖH
ÈŒMJJKÑš^Y
ÊJNÂˆYˆ
XÝ]™TÜÊHÂˆÛÛœÝÜÝYÚˆH™]È‘QK•™XÝÜŒŠÜÝYÚ\™Ù]ÛÜ›žÜÝYÚ\™Ù]ÛÜ›žŠNÂˆÛÛœÝXÝ]™VˆH™]È‘QK•™XÝÜŒŠXÝ]™TÜËžXÝ]™TÜËžŠNÂˆYˆ
ÜÝYÚ‹™\Ý[˜ÙUÊXÝ]™VŠHˆKŒMJBˆ\ÜÌÌØ\›š[™ÜËœ\Ú
ÔÕQÒÕT‘ÑUÓ“ÕÓPUÒS‘×ÐPÕU‘WÐÐT‘‰ÜÜÝYÚ‹™\Ý[˜ÙUÊXÝ]™VŠKÑš^Y
Ê_X
NÂˆBˆ\ÜÌÌš[™›Ë›^[Ý]ÙÙÛTÝ]HH˜Z[™YË™Ù]^[Ý]ÙÙÛTÝ]OËŠ
HÏÈÈ^[Ý][ÙNˆXÝ]™S^[Ý][ÙKÙÙÛSX™[ˆ^[Ý]OOH	ÙÜšY	ÈÈ	ÔÝÚ]ÚÈ˜Z[	Èˆ	ÔÝÚ]ÚÈÜšY	ÈNÂˆBˆØ]Ú
JHÂˆ\ÜÌÌØ\›š[™ÜËœ\Ú
SSQT”ÒU‘WÔRSÔÑSPS•P×ÐUQUÑRSQ‰ÙOË›Y\ÜØYÙHÏÈ	Ù\œ‰ßX
NÂˆBˆžHÂˆÛÛœÝXÝ]™R[™^HX]›X^
[X™\Š[[Y\œÚ]™PØ\™˜Z[Ë™Ù]XÝ]™PØ\™[™^ËŠ
HÏÈ
JNÂˆÛÛœÝXÝ]™PØ\™Ü›Ý\HÙ]XÝ]™R[[Y\œÚ]™T˜Z[Ø\™Ü›Ý\
XÝ]™R[™^
NÂˆÛÛœÝœ˜[YT[™HH[[Y\œÚ]™PØ\™˜Z[Ë˜Ø\™ÏË–ØXÝ]™R[™^OË™œ˜[YT[™HÏÈ[ÂˆÛÛœÝYYXT[™HH[[Y\œÚ]™PØ\™˜Z[Ë˜Ø\™ÏË–ØXÝ]™R[™^OË›YYXT[™HÏÈ[ÂˆÛÛœÝÛ\ÜÔ[™HH[[Y\œÚ]™PØ\™˜Z[Ë˜Ø\™ÏË–ØXÝ]™R[™^OË™Û\ÜÔ[™HÏÈ[ÂˆÛÛœÝ›Ú™XÝØ\™”Ý\™˜XÙ\ÈHÂˆœ˜[YNˆHYœ˜[YT[™KˆÛ\ÜÎˆHYÛ\ÜÔ[™KˆYYXNˆH[YYXT[™Kˆ›Û\”Ý\™˜XÙNˆHYÙ]Ý\œ™[”›Ú™XÝ›Û\”›ÛÝ

KˆšY[ÔÝ\™˜XÙNˆH\Ü]X[›Ú™XÝšY[Ó[Ù[Þ\Ý[KˆNÂˆ\ÜÌÌš[™›Ëœ›Ú™XÝØ\™”Ý\™˜XÙ\ÈH›Ú™XÝØ\™”Ý\™˜XÙ\ÎÂˆÛÛœÝZ\ÜÚ[™Ô›Ú™XÝHØš™XÝ™[šY\Ê›Ú™XÝØ\™”Ý\™˜XÙ\ÊK™š[\Š
Ë™\Ù[JHOˆ\™\Ù[
K›X\

Ú×JHOˆÊNÂˆYˆ
›Ý]HOOH	Ü›Ú™XÝÉÈ	‰ˆZ\ÜÚ[™Ô›Ú™XÝ›[™Ý
Bˆ\ÜÌÌØ\›š[™ÜËœ\Ú
“Ò‘PÕÐÐT‘ÓRTÔÒS‘×Ö—ÔÕT‘PÑTÎ‰ÛZ\ÜÚ[™Ô›Ú™XÝš›Ú[Š	Ë	Ê_X
NÂˆÛÛœÝ›Û\”ÜÈHÙ]Ý\œ™[”›Ú™XÝ›Û\”›ÛÝ

OË™Ù]ÛÜ›ÜÚ][ÛËŠ™]È‘QK•™XÝÜŒÊ
JHÏÈ[ÂˆYˆ
›Û\”ÜÊHÂˆ\ÜÌÌš[™›Ëœ›Ú™XÝ›Û\”ØÜ™Y[[˜ÚÜ”ÜÚ][ÛˆHÈˆ[X™\Š›Û\”ÜËžÑš^Y
ÊJKNˆ[X™\Š›Û\”ÜËžKÑš^Y
ÊJKŽˆ[X™\Š›Û\”ÜËž‹Ñš^Y
ÊJHNÂˆYˆ
›Û\”ÜË›[™Ý

HŒJBˆ\ÜÌÌØ\›š[™ÜËœ\Ú
	Ô“Ò‘PÕÔÐÔ‘QS—ÔÔUÓ‘QÐUÓÔ’QÒS‰ÊNÂˆBˆYˆ
Û\ÜÔ[™H	‰ˆœ˜[YT[™H	‰ˆ[X™\ŠÛ\ÜÔ[™Kœ™[™\“Ü™\ˆÏÈ
HH[X™\Šœ˜[YT[™Kœ™[™\“Ü™\ˆÏÈ
JBˆ\ÜÌÌØ\›š[™ÜËœ\Ú
	ÐÐT‘ÕÔTT—ÒS—Ñ”“Ó•ÓÑ—ÐÓÓ•S•	ÊNÂˆ]˜Z[ÝÛ™\ÛÝ[HÂˆYˆ
[[Y\œÚ]™PØ\™˜Z[Ëš\ÚX›JBˆ˜Z[ÝÛ™\ÛÝ[
ÊÎÂˆYˆ
Ü]X[Ø\™˜Z[Ëš\ÚX›JBˆ˜Z[ÝÛ™\ÛÝ[
ÊÎÂˆ\ÜÌÌš[™›Ë™\XØ]PØ\™˜Z[ÝÛ™\œÈH˜Z[ÝÛ™\ÛÝ[ÂˆYˆ
˜Z[ÝÛ™\ÛÝ[ˆJBˆ\ÜÌÌØ\›š[™ÜËœ\Ú
USTWÔRSÓÕÓ‘T”×Õ’TÒP“N‰Ü˜Z[ÝÛ™\ÛÝ[X
NÂˆÛÛœÝ\XØ]T›Ú™XÝØÜ™Y[“ÝÛ™\œÈHÈHYÙ]Ý\œ™[”›Ú™XÝ›Û\”›ÛÝ

OËš\ÚX›KH\Ü]X[›Ú™XÝšY[Ó[Ù[Þ\Ý[OËš\ÓÜ[—K™š[\Š›ÛÛX[ŠK›[™ÝÂˆ\ÜÌÌš[™›Ë™\XØ]T›Ú™XÝØÜ™Y[“ÝÛ™\œÈH\XØ]T›Ú™XÝØÜ™Y[“ÝÛ™\œÎÂˆYˆ
\XØ]T›Ú™XÝØÜ™Y[“ÝÛ™\œÈˆH	‰ˆ›Ý]HOOH	Ü›Ú™XÝÉÊBˆ\ÜÌÌØ\›š[™ÜËœ\Ú
TPÐUWÔ“Ò‘PÕÔÐÔ‘QS—ÓÕÓ‘T”Î‰Ù\XØ]T›Ú™XÝØÜ™Y[“ÝÛ™\œßX
NÂˆ\ÜÌÌš[™›Ë˜XÝ]™PØ\™ÛÜ›\™Ù]HXÝ]™PØ\™Ü›Ý\Ë™Ù]ÛÜ›ÜÚ][ÛËŠ™]È‘QK•™XÝÜŒÊ
JHÏÈ[ÂˆBˆØ]Ú
JHÂˆ\ÜÌÌØ\›š[™ÜËœ\Ú
“Ò‘PÕÐUQUÑRSQ‰ÙOË›Y\ÜØYÙHÏÈ	Ù\œ‰ßX
NÂˆBˆYˆ
\ÜÌŽKØ\›š[™ÜË›[™Ý
BˆÛÛœÛÛKØ\›Š	ÖÒ˜[SÔÈ—H\ÜÈÌ]Y]Ø\›š[™ÜÉË\ÜÌŽKØ\›š[™ÜË\ÜÌŽKš[™›ÊNÂˆ[ÙBˆÛÛœÛÛK›ÙÊ	ÖÒ˜[SÔÈ—H\ÜÈŽH]Y]ÛX[ˆ8§$ÉË\ÜÌŽKš[™›ÊNÂˆYˆ
Ý™\›\Ë›[™Ý
BˆÛÛœÛÛKØ\›Š	ÖÒ˜[SÔÈ—Hœ›Û\ÝYÙHÝ™\›\ÚXÚÉËÝ™\›\ÊNÂˆ›Üˆ
ÛÛœÝ›ÝÈÙˆ›ÝÜÊBˆYˆ
›ÝËØ\›š[™ÜÏË›[™Ý
BˆÛÛœÛÛKØ\›Š	ÖÒ˜[SÔÈ—Hœ›Û\ÝYÙH˜[Y][ÛˆØ\›š[™ÉË›ÝË›X™[›ÝËØ\›š[™ÜÊNÂˆÛÛœÛÛKX›J›ÝÜË›X\

ŠHOˆ
ÈX™[ˆ‹›X™[˜[YNˆ‹›˜[YK\™[ˆ‹œ\™[^XÝY\™[ˆ‹™^XÝY\™[	ÉËš\ÚX›Nˆ‹š\ÚX›K\Ý[˜ÙNˆ‹™\Ý[˜ÙQœ›ÛPØ[Y\˜K›ÜØ\™Ýˆ‹™›ÜØ\™Ýˆ‹›ØØ[ÜÚ][ÛËžNˆ‹›ØØ[ÜÚ][ÛËžKŽˆ‹›ØØ[ÜÚ][ÛËž‹Þˆ‹ÛÜ›ÜÚ][ÛËžÞNˆ‹ÛÜ›ÜÚ][ÛËžKÞŽˆ‹ÛÜ›ÜÚ][ÛËž‹Þˆ‹œØØ[OËžÞNˆ‹œØØ[OËžKÞŽˆ‹œØØ[OËž‹Ø\›š[™ÜÎˆ
‹Ø\›š[™ÜÈ×JKš›Ú[Š	Ë	ÊHJJJNÂˆ™]\›ˆÈ›ÝÜËÝ™\›\Ë\ÜÌŽK\ÜÌÌˆ\ÜÌŽHNÂˆNÂˆBˆØ]ÚÈBŸBš[œÝ[“^[Ý]]Y]

NÂ™[˜Ý[ÛˆÙ]˜XÚÙ›ÜÝ]J
HÂˆËÈTÔÍŽKŒLN8 %[[Y\œÚ]™Hˆ]\Ý›Ý˜]ÈHœ›ÝÜÙ\‹ÝÙXˆ›ÞX\^\™BˆËÈØ\œšY\‹ˆ]Ø\œšY\ˆ\ÈHœ›ÝÜÙ\ˆ™\Ù[][Ûˆ\Y˜XÝ[™Ø\ÈHÛÝ\˜ÙBˆËÈÙˆH›]ÝÙXˆ›ÞX\[™H\X\š[™ÈÙÙ]\ˆÚ][™š\ÝX[H[ˆœ›ÛˆËÈÙ‹H]]Ü™YÑˆ[™^Y›ÞX\Ó‹ˆˆ˜[˜XÚÈÛXÞH™[Û™ÜÈÂˆËÈ’[™^Y›Þ\™\Ù[\ˆÙ[XÝ[Û‹›ÝÈÝ[Hœ›ÝÜÙ\ˆ˜XÚÙ›ÜÝ]K‚ˆYˆ
\Ò[[Y\œÚ]™V“[ÙJ
JHÂˆ×Þ˜XÚÙ›ÜÝ]PØXÚK^\™HH[Âˆ×Þ˜XÚÙ›ÜÝ]PØXÚKš\ÚX›HH˜[ÙNÂˆ×Þ˜XÚÙ›ÜÝ]PØXÚK›ÜXÚ]HHÂˆ×Þ˜XÚÙ›ÜÝ]PØXÚKžHH”ÝYÙU[š[™Ë˜˜XÚÙ›ÜNÂˆ×Þ˜XÚÙ›ÜÝ]PØXÚK™\H”ÝYÙU[š[™Ë˜˜XÚÙ›Ü\Âˆ™]\›ˆ×Þ˜XÚÙ›ÜÝ]PØXÚNÂˆBˆ×Þ˜XÚÙ›ÜÝ]PØXÚK^\™HH›Þ\[[YK^\™NÂˆ×Þ˜XÚÙ›ÜÝ]PØXÚKš\ÚX›HH˜XÚÙ›Ü[[YKš\ÚX›H	‰ˆHX˜XÚÙ›Ü\˜[\Ë™[˜X›Y	‰ˆ›Þ\[[YKš\ÚX›H	‰ˆH^›Þ\[[YK^\™NÂˆ×Þ˜XÚÙ›ÜÝ]PØXÚK›ÜXÚ]HH‘QK“X]][Ë˜Û[\
›Þ\[[YK›ÜXÚ]H
ˆ˜XÚÙ›Ü[[YK›ÜXÚ]S][\Y\‹JNÂˆ×Þ˜XÚÙ›ÜÝ]PØXÚKžHH”ÝYÙU[š[™Ë˜˜XÚÙ›ÜNÂˆ×Þ˜XÚÙ›ÜÝ]PØXÚK™\H”ÝYÙU[š[™Ë˜˜XÚÙ›Ü\Âˆ™]\›ˆ×Þ˜XÚÙ›ÜÝ]PØXÚNÂŸB™[˜Ý[ÛˆÙ]“YYXTÝ]J
HÂˆ×Þ“YYXTÝ]PØXÚK˜XÚÕ]HH]\ÚXË™Ù]Ý\œ™[˜XÚÕ]J
NÂˆ×Þ“YYXTÝ]PØXÚKš\Ô^Z[™ÈH]\ÚXË™Ù]\Ô^Z[™Ê
NÂˆ×Þ“YYXTÝ]PØXÚK˜Ý\œ™[[™^H]\ÚXË™Ù]Ý\œ™[[™^

NÂˆ×Þ“YYXTÝ]PØXÚK˜Ý\œ™[[YHH]\ÚXË™Ù]Ý\œ™[[YJ
NÂˆ×Þ“YYXTÝ]PØXÚK™\˜][ÛˆH]\ÚXË™Ù]\˜][ÛŠ
NÂˆ×Þ“YYXTÝ]PØXÚK›Û[YHH]\ÚXË™Ù]›Û[YTÛ˜\ÚÝ

NÂˆ™]\›ˆ×Þ“YYXTÝ]PØXÚNÂŸB™[˜Ý[Ûˆ\Ö“[Ü™S][˜Ú\Ø\™
][JHÂˆÛÛœÝ[žHH][NÂˆÛÛœÝX™[HÝš[™Ê[žOË›X™[ÏÈ	ÉÊKš[J
KÓÝÙ\Ø\ÙJ
NÂˆ™]\›ˆ›Ý]HOOH	Ü›Ú™XÝÉÈ	‰ˆ
HY[žOË›[Ü™SY[HX™[œÝ\ÕÚ]
	Û[Ü™IÊJNÂŸB™[˜Ý[Ûˆ\TÜ]X[Ý™\”\š]J˜Z[œšYÙK][ÝÓÝ]ÚYR[[Y\œÚ]™HH˜[ÙJHÂˆYˆ
\˜Z[œšYÙJBˆ™]\›ŽÂˆYˆ
Z]
HÂˆžHÂˆ˜Z[œšYÙK˜ÛX\–’Ý™\ËŠ
NÂˆBˆØ]ÚÈBˆÝ™\™Y[™^H[ÂˆÝ™\™YÝX’XÛÛˆH[ÂˆžHÂˆ×Ø\S[Ü™SY[RÝ™\”Ý]J[LJNÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆYˆ
^“[ÙQØ]Kš\ÖŠ
H	‰ˆX[ÝÓÝ]ÚYR[[Y\œÚ]™JBˆ™]\›ŽÂˆÛÛœÝØ\™[™^H\[Ùˆ]˜Ø\™[™^OOH	Û[X™\‰ÈÈX]œ›Ý[™
]˜Ø\™[™^
HˆLNÂˆžHÂˆ˜Z[œšYÙKœÙ]’Ý™\ËŠ]
NÂˆBˆØ]ÚÈBˆÝ™\™Y[™^HØ\™[™^HÈØ\™[™^ˆ[ÂˆYˆ
]šÚ[™OOH	ÜÝX›Y[IÊHÂˆÛÛœÝÙ^HHÝš[™Ê]šYÏÈ	ÉÊKš[J
NÂˆÛÛœÝX™[HÝš[™Ê]›X™[ÏÈÙ^JKš[J
NÂˆÝ™\™YÝX’XÛÛˆHÙ^H	‰ˆØ\™[™^HÈÈÙ^KX™[ˆX™[Ù^KØ\™[™^Hˆ[ÂˆžHÂˆ×Ø\S[Ü™SY[RÝ™\”Ý]JÙ^H[Ø\™[™^
NÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆÝ™\™YÝX’XÛÛˆH[ÂˆžHÂˆ×Ø\S[Ü™SY[RÝ™\”Ý]J[LJNÂˆBˆØ]ÚÈBŸB™[˜Ý[Ûˆ\V’Ý™\”\š]J˜Z[œšYÙK]
HÂˆ\TÜ]X[Ý™\”\š]J˜Z[œšYÙK]˜[ÙJNÂŸB™[˜Ý[ÛˆXZÙV•ÙX’Ý™\’Ù^J]
HÂˆYˆ
Z]
Bˆ™]\›ˆ[ÂˆÛÛœÝÚ[™HÝš[™Ê]šÚ[™ÏÈ	Ý[šÛ›ÝÛ‰ÊNÂˆÛÛœÝYH[X™\‹š\Ñš[š]J[X™\Š]˜Ø\™[™^
JHÈX]œ›Ý[™
[X™\Š]˜Ø\™[™^
JHˆLNÂˆÛÛœÝYHÝš[™Ê]šYÏÈ]šÙ^HÏÈ	ÉÊNÂˆ™]\›ˆ	ÚÚ[™N‰ÚYN‰ÚYXÂŸB™[˜Ý[Ûˆ\Ö•ÙX’Ý™\ÛÛ[Z]™XYJ]›ÝË›Ü˜ÙHH˜[ÙJHÂˆÛÛœÝÙ^HHXZÙV•ÙX’Ý™\’Ù^J]
NÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\Ý˜]ÒÙ^HHÙ^NÂˆYˆ
ZÙ^JHÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK˜Ø[™Y]RÙ^HH[Âˆ•ÙX’Ý™\”ÝXš[^™\”[[YK˜Ø[™Y]TÚ[˜ÙS\ÈHÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK˜ÛÛ[Z]YÙ^HH[Âˆ™]\›ˆYNÂˆBˆYˆ
›Ü˜ÙHÙ^HOOH•ÙX’Ý™\”ÝXš[^™\”[[YK˜ÛÛ[Z]YÙ^JBˆ™]\›ˆYNÂˆYˆ
Ù^HOOH•ÙX’Ý™\”ÝXš[^™\”[[YK˜Ø[™Y]RÙ^JHÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK˜Ø[™Y]RÙ^HHÙ^NÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK˜Ø[™Y]TÚ[˜ÙS\ÈH›ÝÎÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\Ý™Z™XÝ™X\ÛÛˆH	Û™]ËXØ[™Y]K]ØZ][™ËY›Ü‹YÙ[	ÎÂˆ™]\›ˆ˜[ÙNÂˆBˆÛÛœÝÙ[H›ÝÈH•ÙX’Ý™\”ÝXš[^™\”[[YK˜Ø[™Y]TÚ[˜ÙS\ÎÂˆYˆ
Ù[—ÕÑP—ÒÕ‘T—ÑÑSÓTÊHÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\Ý™Z™XÝ™X\ÛÛˆHÙ[IÓX]œ›Ý[™
Ù[
_[\ØÂˆ™]\›ˆ˜[ÙNÂˆBˆ•ÙX’Ý™\”ÝXš[^™\”[[YK˜ÛÛ[Z]YÙ^HHÙ^NÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛ[Z]™X\ÛÛˆH	ÜÝX›KYÙ[	ÎÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛ[Z]]\ÈH›ÝÎÂˆ™]\›ˆYNÂŸB™[˜Ý[ÛˆÛX\–•ÙX’Ý™\”ÝXš[^™\”Ý]J™X\ÛÛˆH	ØÛX\‰ÊHÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK˜Ø[™Y]RÙ^HH[Âˆ•ÙX’Ý™\”ÝXš[^™\”[[YK˜Ø[™Y]TÚ[˜ÙS\ÈHÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK˜ÛÛ[Z]YÙ^HH[Âˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\Ý˜]ÒÙ^HH[Âˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\Ý™Z™XÝ™X\ÛÛˆH™X\ÛÛŽÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛÙÝ™\ˆH[Âˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛÙÝ™\]\ÈHÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛÙÝ™\”ÛÝ\˜ÙHH[Âˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝY™™\™YÝ™\”™X\ÛÛˆH™X\ÛÛŽÂŸB™[˜Ý[ÛˆÛÛ™V•ÙX’Ý™\”Ù[X[XÊÝ™\ŠHÂˆYˆ
ZÝ™\ŠBˆ™]\›ˆ[Âˆ™]\›ˆÂˆÚ[™ˆÝ™\‹šÚ[™ˆØ\™[™^ˆ[X™\‹š\Ñš[š]JÝ™\‹˜Ø\™[™^
HÈX]›X^
X]œ›Ý[™
Ý™\‹˜Ø\™[™^
JHˆLKˆÙ^NˆÝ™\‹šÙ^HÏÈ[ˆX™[ˆÝ™\‹›X™[ÏÈÝ™\‹šÙ^HÏÈ[ˆÚ[ˆÝ™\‹œÚ[Ë˜ÛÛ™OËŠ
HÏÈ[ˆ\™Ù]ˆÝ™\‹\™Ù]ÏÈ[ˆNÂŸB™[˜Ý[Ûˆ™\ÛÛ™V•ÙXY™™\™YÝ™\Š˜]ÒÝ™\‹›ÝËÛÝ\˜ÙHH	Ý[šÛ›ÝÛ‰ÊHÂˆÛÛœÝÙ^HHXZÙV•ÙX’Ý™\’Ù^JÝ™\”Ù[X[XÕÔ˜Z[]
˜]ÒÝ™\ŠJNÂˆYˆ
Ù^JHÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛÙÝ™\ˆHÛÛ™V•ÙX’Ý™\”Ù[X[XÊ˜]ÒÝ™\ŠNÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛÙÝ™\]\ÈH›ÝÎÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛÙÝ™\”ÛÝ\˜ÙHHÛÝ\˜ÙNÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝY™™\™YÝ™\”™X\ÛÛˆH	Ü˜]ËZ]‰È
ÈÛÝ\˜ÙNÂˆ™]\›ˆ˜]ÒÝ™\ŽÂˆBˆÛÛœÝYÙHH›ÝÈH
•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛÙÝ™\]\È
NÂˆYˆ
•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛÙÝ™\ˆ	‰ˆYÙHH	‰ˆYÙHH—ÕÑP—ÒÕ‘T—Ô‘UT“—Ð•Q‘‘T—ÓTÊHÂˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝY™™\™YÝ™\”™X\ÛÛˆHY™™\™YIÓX]œ›Ý[™
YÙJ_[\Î‰ÜÛÝ\˜Ù_XÂˆ™]\›ˆÛÛ™V•ÙX’Ý™\”Ù[X[XÊ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝÛÛÙÝ™\ŠNÂˆBˆ•ÙX’Ý™\”ÝXš[^™\”[[YK›\ÝY™™\™YÝ™\”™X\ÛÛˆH	Ù[\N‰È
ÈÛÝ\˜ÙNÂˆ™]\›ˆ[ÂŸB™[˜Ý[Ûˆ™\ÛÛ™V•ÙXÛÛ[Z]YØ\™[™^

HÂˆYˆ
\˜Z[
Bˆ™]\›ˆLNÂˆÛÛœÝX^[™^HX]›X^
˜Z[›[™ÝHJNÂˆÛÛœÝØ[™Y]\ÈHÂˆ˜Z[Ë\™Ù][™^ˆ˜Z[Ë™Ù]›ØÝ\ÙY[™^ËŠ
Kˆ˜Z[Ë™Ù]XÝ]™R[™^ËŠ
Kˆ˜Z[Ëš[™^ˆNÂˆ›Üˆ
ÛÛœÝØ[™Y]HÙˆØ[™Y]\ÊHÂˆÛÛœÝ˜[YHH[X™\ŠØ[™Y]JNÂˆYˆ
[X™\‹š\Ñš[š]J˜[YJJBˆ™]\›ˆ‘QK“X]][Ë˜Û[\
X]œ›Ý[™
˜[YJKX^[™^
NÂˆBˆ™]\›ˆÂŸB™[˜Ý[ÛˆšYÙÙ\–•ÙXÛÛ[Z]YÛÝÙ[XÝ[ÛŠ˜Z[œšYÙKÝ™\‹ÛÝ\˜ÙRÚ[™H	ØÛÛ›Û\‰ÊHÂˆYˆ
\˜Z[œšYÙJBˆ™]\›ŽÂˆËÈ[Ü™K[Y[KØÚË[™šY[ÈY™›Ü™[˜Ù\È™[XZ[ˆÙ[X[XÈÝ™\ˆÛÛ›ÛËˆØ\™ˆËÈ›ÙHXÝ]˜][Û‹ÝÙ]™\‹Ý^\È›Ý[™ÈHÛÛ[Z]Y›Þ\ÝXÚËÜ˜Z[ÛÝÛÂˆËÈ‹Xœ›ÝÜÙ\‹]ÙXˆÝ™\ˆ™]™\ˆ™XÛÛY\ÈHÙXÛÛ™Ù[XÝ[Ûˆ]]Üš]K‚ˆYˆ
Ý™\ËšÚ[™OOH	ÜÝX›Y[IÈÝ™\ËšÚ[™OOH	ÙØÚÉÈÝ™\ËšÚ[™OOH	ÝšY[ÉÊHÂˆšYÙÙ\–•ÙX’Ý™\”Ù[XÝ[ÛŠ˜Z[œšYÙKÝ™\ŠNÂˆ™]\›ŽÂˆBˆÛÛœÝÛÛ[Z]YH™\ÛÛ™V•ÙXÛÛ[Z]YØ\™[™^

NÂˆYˆ
ÛÛ[Z]Y
Bˆ™]\›ŽÂˆ™XÛÜ™œ›ÝÜÙ\•ÙX”Ù[X[XÐXÝ[ÛŠÛÛ[Z]YXØ\™‰ØÛÛ[Z]YX
NÂˆXÝ]˜]VØ\™›Ý]PXÝ[ÛŠ˜Z[œšYÙKÛÛ[Z]YÛÝ\˜ÙRÚ[™
NÂŸB™[˜Ý[Ûˆ\V•ÙX’Ý™\”\š]J˜Z[œšYÙK]›Ü˜ÙHH˜[ÙJHÂˆÛÛœÝ›ÝÈH


HOˆÈžHÂˆ™]\›ˆ\™›Ü›X[˜ÙK››ÝÊ
NÂˆBˆØ]ÚÂˆ™]\›ˆ]K››ÝÊ
NÂˆHJJ
NÂˆYˆ
Z\Ö•ÙX’Ý™\ÛÛ[Z]™XYJ]›ÝË›Ü˜ÙJJBˆ™]\›ŽÂˆ\TÜ]X[Ý™\”\š]J˜Z[œšYÙK]YJNÂŸB™[˜Ý[ÛˆXZÙV’Ý™\’[™\Š˜Z[œšYÙK]
HÂˆ™]\›ˆ
Ý™\™Y
HOˆÂˆ\V’Ý™\”\š]J˜Z[œšYÙKÝ™\™YÈ]ˆ[
NÂˆNÂŸB™[˜Ý[ÛˆXÝ]˜]VØ\™›Ý]PXÝ[ÛŠ˜Z[œšYÙKØ\™[™^ÛÝ\˜ÙRÚ[™H	ØÛÛ›Û\‰ÊHÂˆYˆ
S[X™\‹š\Ò[YÙ\ŠØ\™[™^
HØ\™[™^
Bˆ™]\›ŽÂˆÛÛœÝ™\]Y\ÝY[™^HØ\™[™^ÂˆÛÛœÝXÝ]™R[™^H


HOˆÂˆžHÂˆÛÛœÝ˜[YHH˜Z[œšYÙK™Ù]›ØÝ\ÙY[™^ËŠ
HÏÈ˜Z[œšYÙK™Ù]XÝ]™R[™^ËŠ
NÂˆ™]\›ˆ[X™\‹š\Ò[YÙ\Š˜[YJHÈ˜[YHˆLNÂˆBˆØ]ÚÂˆ™]\›ˆLNÂˆBˆJJ
NÂˆËÈTÔÍŽKÍNˆˆšYÙÙ\ˆÙ[XÝ[Ûˆ\ÈÜÝ][Û›KˆÝ™\ˆX^H[Ý™KÚ[™^BˆËÈ˜Z[]\™\™\ÜÈÙ[XÝ[Ûˆ]\ÝXÝ]˜]HH[™XYH[™^YØ\™[™ˆËÈ]\Ý›Ý™XÛÛYHHÙXÛÛ™˜]šYØ][Ûˆ]›Üˆ›Û‹\ÜÝ]Ø\™Ë‚ˆYˆ
™\]Y\ÝY[™^OOHXÝ]™R[™^
HÂˆžHÂˆ˜Z[œšYÙK\Ù\‘]HHÈ‹‹Š˜Z[œšYÙK\Ù\‘]HÏÈßJK˜[[ÜÖ”ÜÝ]Û›TÙ[XÝ[Û”™Z™XÝYˆÈ™\]Y\ÝY[™^XÝ]™R[™^ÛÝ\˜ÙRÚ[™HNÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆÛÛœÝ[™^HXÝ]™R[™^ÂˆÛÛœÝ][HH˜Z[œšYÙK™Ù]][OËŠ[™^
NÂˆYˆ
\Ö“[Ü™S][˜Ú\Ø\™
][JJHÂˆ™XÛÜ™”Ù[X[XÐXÝ[ÛŠØ\™‰Ú[™^X	ØØ\™	ËÛÝ\˜ÙRÚ[™	Ú˜[[ÜÎž‹\˜Z[\Ù[XÝ	ÊNÂˆ[Z]ÛÛ[Z]YÛÝ[™™XXÝ[ÛŠ	ØÛÛ›ÛXÛÛ[Z]Y	Ë‹XØ\™[[Ü™K[][˜Ú\Ž‰Ü›Ý]_N‰Ú[™^N‰ÜÛÝ\˜ÙRÚ[™X‹XÛÛ›Û˜Ø\™[[Ü™N‰Ü›Ý]_N‰Ú[™^X
NÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
[™^
NÂˆ™]\›ŽÂˆBˆ™XÛÜ™”Ù[X[XÐXÝ[ÛŠØ\™‰Ú[™^X	ØØ\™	ËÛÝ\˜ÙRÚ[™	Ú˜[[ÜÎž‹\˜Z[\Ù[XÝ	ÊNÂˆÛÛœÝ[™[Ü[š[™ÐØ\™H›Ý]HOOH	ÜÙ][™ÜÉÈ	‰ˆ
[™^OOH[™^OOHH[™^OOHŠNÂˆYˆ
\[™[Ü[š[™ÐØ\™
HÂˆ[Z]ÛÛ[Z]YÛÝ[™™XXÝ[ÛŠ	ØÛÛ›ÛXÛÛ[Z]Y	Ë‹XØ\™\Ù[XÝ‰Ü›Ý]_N‰Ú[™^N‰ÜÛÝ\˜ÙRÚ[™X‹XÛÛ›Û˜Ø\™‰Ü›Ý]_N‰Ú[™^X
NÂˆBˆ[™PØ\™ÛXÚÊ[™^
NÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
[™^
NÂˆYˆ
^“[ÙQØ]Kš\ÖŠ
H	‰ˆ›Ý]HOOH	ÜÙ][™ÜÉÈ	‰ˆ[™^OOHŠHÂˆžHÂˆ×ÜÞ[˜Ó[Øš[TÞ\Ý[SÝ™\šY]ÓÝ™\›^UZJ
NÂˆBˆØ]ÚÈBˆžHÂˆ×ÜÞ[˜Ó[Øš[SÝ™\›^T˜Z[[œ]ØÚÊ
NÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ö™[š]^[™]ÛœÕÚ]Þ\Ý[SÝ™\šY]ÓÝ™\›^J
NÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™TÞ\Ý[SÝ™\šY]ÓÝ™\›^J
OË\]J
NÂˆBˆØ]ÚÈBˆBŸB™[˜Ý[ÛˆXÝ]˜]V‘ØÚÔ›Ý]PXÝ[ÛŠ˜Z[œšYÙKØ\™[™^ÛÝ\˜ÙRÚ[™H	ØÛÛ›Û\‰ÊHÂˆÛÛœÝ[™^HX]›X^
X]œ›Ý[™
Ø\™[™^
JNÂˆ™XÛÜ™”Ù[X[XÐXÝ[ÛŠØÚÎ‰Ú[™^X	ÙØÚÉËÛÝ\˜ÙRÚ[™	Ú˜[[ÜÎž‹YØÚË\Ù[XÝ	ÊNÂˆ”ØY™J

HOˆ˜Z[œšYÙKÙÙÛQØÑ›Û\ËŠ[™^
K[™Yš[™Y	Þ‹]ÙÙÛKY›Û\‰ÊNÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
[™^
NÂŸB™[˜Ý[ÛˆXÝ]˜]V•šY[Ô›Ý]PXÝ[ÛŠØ\™[™^ÛÝ\˜ÙRÚ[™H	ØÛÛ›Û\‰ÊHÂˆÛÛœÝ[™^HX]›X^
X]œ›Ý[™
Ø\™[™^
JNÂˆÛÛœÝÝX\™Y][HHÙ]›Ý]R][Q›Ü•šY[ÑÝX\™
[™^
NÂˆYˆ
XØ[”›Ú™XÝšY[ÓX^[Z^™J›Ý]KÝX\™Y][JJHÂˆ™XÛÜ™”Ù[X[XÐXÝ[ÛŠšY[Î‰Ú[™^X	ÝšY[ÉËÛÝ\˜ÙRÚ[™	Ú˜[[ÜÎž‹]šY[Ë\Ù[XÝX›ØÚÙY[˜]šYØ][Û‹\™]šY]ÉÊNÂˆžHÂˆ[™PØ\™ÛXÚÊ[™^
NÂˆBˆØ]ÚÈBˆÛÜ™KœÙ]XÝ]™PØ\™[™^
[™^
NÂˆžHÂˆÚ[™ÝË—×ÒSSÔ×ÒÓQWÔ“Ò‘PÕ×Ô‘U’QU×ÐPÕSÓ—Ô‘TÔ•×ÈH

HOˆ
È›Ý]NˆÝš[™Ê›Ý]H	ÚÛYIÊK[™^[ÝÙYÓX^[Z^™Nˆ˜[ÙK™X\ÛÛŽˆ	Þ‹ZÛYK\›Ú™XÝË\™]šY]Ë[˜]šYØ][Û‹[Û›IÈJNÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆ™XÛÜ™”Ù[X[XÐXÝ[ÛŠšY[Î‰Ú[™^X	ÝšY[ÉËÛÝ\˜ÙRÚ[™	Ú˜[[ÜÎž‹]šY[Ë\Ù[XÝ	ÊNÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
[™^
NÂˆÜ[”›Ú™XÝšY[ÕÚ]™[š][™Ù™Š[™^
NÂˆ[Z]ÛÛ[Z]YÛÝ[™™XXÝ[ÛŠ	ØÛÛ›ÛXÛÛ[Z]Y	Ë‹\›Ú™XÝ]šY[Ë[Ü[Ž‰Ú[™^N‰ÜÛÝ\˜ÙRÚ[™X‹XÛÛ›Ûœ›Ú™XÝ]šY[Ë[Ü[Ž‰Ú[™^X
NÂŸB™[˜Ý[ÛˆXÝ]˜]V“[Ü™SY[T›Ý]PXÝ[ÛŠ˜Z[œšYÙK]ÛÝ\˜ÙRÚ[™H	ØÛÛ›Û\‰ÊHÂˆÛÛœÝÙ^HHÝš[™Ê]šÙ^HÏÈ	ÉÊKš[J
NÂˆYˆ
ZÙ^JBˆ™]\›ŽÂˆ™XÛÜ™”Ù[X[XÐXÝ[ÛŠÝX›Y[N‰ÓX]›X^
LKX]œ›Ý[™
]˜Ø\™[™^ÏÈLJJ_N‰ÚÙ^_X	ÜÝX›Y[IËÛÝ\˜ÙRÚ[™	Ú˜[[ÜÎž‹[[Ü™K[Y[K\Ù[XÝ	ÊNÂˆ[Z]ÛÛ[Z]YÛÝ[™™XXÝ[ÛŠ	Ù›Û\‹[Ü[‹XÛÛ[Z]Y	Ë‹\›Ú™XÝ\ÝX™\™XÝÜžN‰ÚÙ^_N‰ÜÛÝ\˜ÙRÚ[™X‹\›Ú™XÝ\ÝX™\™XÝÜžK[Ü[Ž‰ÚÙ^_X
NÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
X]›X^
X]œ›Ý[™
]˜Ø\™[™^ÏÈLJJJNÂˆ”ØY™J

HOˆÂˆÚ[™ÝË™\Ü]Ú]™[
™]ÈÝ\ÝÛQ]™[
	Ú˜[[ÜÎ›[Ü™K[Y[K\Ù[XÝ	ËÂˆ]Z[ˆÂˆÙ^KˆX™[ˆÝš[™Ê]›X™[ÏÈÙ^JKˆØ\™[™^ˆX]›X^
LKX]œ›Ý[™
]˜Ø\™[™^ÏÈLJJKˆÛÝ\˜ÙNˆ	Þ‰Ëˆ›Ý]KˆÎˆ]K››ÝÊ
KˆKˆJJNÂˆK[™Yš[™Y	Þ‹[[Ü™K[Y[KY\Ü]Ú	ÊNÂˆ”ØY™J

HOˆ˜Z[œšYÙK™[\”›Ú™XÝÔÝX™\™XÝÜžOËŠÙ^JK[™Yš[™Y	Þ‹Y[\‹\›Ú™XÝ\ÝX™\‰ÊNÂˆ”ØY™J

HOˆ›Ý]\‹™ÛÔ]ËŠ›Ú™XÝËÉÚÙ^_X
K[™Yš[™Y	Þ‹\›Ý]K\›Ú™XÝ\ÝX™\‰ÊNÂŸB‹ËÈTÔÍŽKŒÎMÈ8 %\˜È[\˜XÝ[Ûˆ\È™\ÝÜ™YÈTÔÍŽKŒMÎH™YÚ\Ý\™Y’[\˜XÝ[Û•\™Ù]Ë‚™[˜Ý[ÛˆØÛÜ™V”Ù[X[XÒ]Ø[™Y]J[žJHÂˆÛÛœÝÚ[\’Ú[™HÝš[™Ê[žOËœÚ[\’Ú[™ÏÈ	ØÛÛ›Û\‰ÊNÂˆÛÛœÝÛÛ™šY[˜ÙHH[X™\Š[žOË˜ÛÛ™šY[˜ÙHÏÈ
NÂˆÛÛœÝ\Ý[˜ÙHH[X™\Š[žOË™\Ý[˜ÙHÏÈ[X™\‹”ÔÒUU‘WÒS‘’S’UJNÂˆÛÛœÝÚ[\šX\ÈHÚ[\’Ú[™OOH	ÚXY	ÈÈHˆŽÂˆ™]\›ˆ
[žKš\Ý™\ÜÙYÈŒŒˆ
Bˆ
È
[žKš\Ô™\ÜÙYÈLLˆ
Bˆ
ÈX]œ›Ý[™
ÛÛ™šY[˜ÙH
ˆ
Bˆ
ÈÚ[\šX\ÂˆH
[X™\‹š\Ñš[š]J\Ý[˜ÙJHÈX]›Z[ŠX]œ›Ý[™
\Ý[˜ÙH
ˆLŠJHˆ
NÂŸB˜ÛÛœÝ”Ù[X[XÑ\Ý[˜ÙTØÜ˜]ÚÜšYÚ[ˆH™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ”Ù[X[XÑ\Ý[˜ÙTØÜ˜]ÚÚ[H™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ”Ù[X[XÑ\Ý[˜ÙTØÜ˜]Ú›Ü›X[H™]È‘QK•™XÝÜŒÊ
NÂ˜ÛÛœÝ”Ù[X[XÑ\Ý[˜ÙTØÜ˜]Ú[™HH™]È‘QK”[™J
NÂ™[˜Ý[Ûˆ™\ÛÛ™V”Ù[X[XÒ]\Ý[˜ÙJÚ[\‹Ø\™[™^
HÂˆYˆ
\˜Z[Ø\™[™^
Bˆ™]\›ˆÂˆÛÛœÝ˜^HHÚ[\‹œ˜^XØ\Ý\‹œ˜^NÂˆ”Ù[X[XÑ\Ý[˜ÙTØÜ˜]ÚÜšYÚ[‹˜ÛÜJ˜^K›ÜšYÚ[ŠNÂˆžHÂˆÛÛœÝ[™Qœ˜[YHH˜Z[™Ù]Ø\™[™Qœ˜[YQ›Ü’[™^ËŠØ\™[™^Ø[Y\˜JNÂˆYˆ
[™Qœ˜[YOË˜Ù[\ˆ	‰ˆ[™Qœ˜[YOË››Ü›X[
HÂˆ”Ù[X[XÑ\Ý[˜ÙTØÜ˜]Ú›Ü›X[˜ÛÜJ[™Qœ˜[YK››Ü›X[
K››Ü›X[^™J
NÂˆ”Ù[X[XÑ\Ý[˜ÙTØÜ˜]Ú[™KœÙ]œ›ÛS›Ü›X[[™ÛÜ[˜\”Ú[
”Ù[X[XÑ\Ý[˜ÙTØÜ˜]Ú›Ü›X[[™Qœ˜[YK˜Ù[\ŠNÂˆÛÛœÝ]H˜^Kš[\œÙXÝ[™J”Ù[X[XÑ\Ý[˜ÙTØÜ˜]Ú[™K”Ù[X[XÑ\Ý[˜ÙTØÜ˜]ÚÚ[
NÂˆYˆ
]
HÂˆÛÛœÝ\Ý[˜ÙHH”Ù[X[XÑ\Ý[˜ÙTØÜ˜]ÚÜšYÚ[‹™\Ý[˜ÙUÊ]
NÂˆYˆ
[X™\‹š\Ñš[š]J\Ý[˜ÙJH	‰ˆ\Ý[˜ÙHˆŒJBˆ™]\›ˆ\Ý[˜ÙNÂˆBˆÛÛœÝÙ[\‘\Ý[˜ÙHH”Ù[X[XÑ\Ý[˜ÙTØÜ˜]ÚÜšYÚ[‹™\Ý[˜ÙUÊ[™Qœ˜[YK˜Ù[\ŠNÂˆYˆ
[X™\‹š\Ñš[š]JÙ[\‘\Ý[˜ÙJH	‰ˆÙ[\‘\Ý[˜ÙHˆŒJBˆ™]\›ˆÙ[\‘\Ý[˜ÙNÂˆBˆBˆØ]ÚÈBˆžHÂˆ˜Z[™Ù][™\[˜ÚÜ‘›Ü’[™^ËŠØ\™[™^”Ù[X[XÑ\Ý[˜ÙTØÜ˜]ÚÚ[“[ÙQØ]Kš\ÖŠ
HÈ”ÝYÙU[š[™ËœÜÝYÚSÙ™œÙ]ˆ
^[Ý]OOH	ÙÜšY	ÈÈŒˆˆŒ
JNÂˆÛÛœÝ˜[˜XÚÑ\Ý[˜ÙHH”Ù[X[XÑ\Ý[˜ÙTØÜ˜]ÚÜšYÚ[‹™\Ý[˜ÙUÊ”Ù[X[XÑ\Ý[˜ÙTØÜ˜]ÚÚ[
NÂˆYˆ
[X™\‹š\Ñš[š]J˜[˜XÚÑ\Ý[˜ÙJH	‰ˆ˜[˜XÚÑ\Ý[˜ÙHˆŒJBˆ™]\›ˆ˜[˜XÚÑ\Ý[˜ÙNÂˆBˆØ]ÚÈBˆ™]\›ˆÂŸB™[˜Ý[ÛˆÙ]”Ù[X[XÒ]Ê’[œ]
HÂˆÛÛœÝ˜Z[œšYÙHHÙ]”˜Z[œšYÙJ
NÂˆÛÛœÝÝ]\ÈH’[œ]™Ù]Ú[\”Ý]\Ê
K™š[\Š
[žJHOˆ[žK˜ÛÛ›™XÝY
NÂˆYˆ
\Ý]\Ë›[™Ý
HÂˆ\V’Ý™\”\š]J˜Z[œšYÙK[
NÂˆ\]V”Ù[X[XÒÝ™\”Ý]J[
NÂˆ™]\›ˆ×NÂˆBˆÛÛœÝ]ÈH×NÂˆ›Üˆ
ÛÛœÝÚ[\ˆÙˆÝ]\ÊHÂˆYˆ
\˜Z[œšYÙJBˆÛÛ[YNÂˆÛÛœÝ[Ü™SY[R]H”ØY™J

HOˆ˜Z[œšYÙKœXÚÓ[Ü™SY[RÝ™\ËŠÚ[\‹œ˜^XØ\Ý\‹ÈYÛ›Ü™V™[š]ÝÛ™\œÚ\ØÚÎˆYHJHÏÈ[[	ÜXÚË[Y[IÊNÂˆYˆ
[Ü™SY[R]
HÂˆ]Ëœ\Ú
Âˆ\™Ù]ˆÂˆYˆÝX›Y[N‰Û[Ü™SY[R]˜Ø\™[™^N‰Û[Ü™SY[R]šÙ^_XˆÚ[™ˆ	ÜÝX›Y[IËˆÝ™\•š\ÝX[ˆÂˆ›ÛÝˆ˜Z[œšYÙK™Ù][Ü™SY[RÝ™\•š\ÝX[›ÛÝËŠ[Ü™SY[R]šÙ^K[Ü™SY[R]˜Ø\™[™^
HÏÈ[ˆ›Ùš[Nˆ	ÜÙ[XÝ[Û‹ZXÛÛ‰Ëˆ[ÙTØÛÜNˆ	Ú[[Y\œÚ]™KXØ\™\˜Z[	ËˆKˆÝ™\•\™Ù]ˆÂˆYˆÝX›Y[N‰Û[Ü™SY[R]˜Ø\™[™^N‰Û[Ü™SY[R]šÙ^_Xˆ\Nˆ	ÜÝX›Y[IËˆÛÝ\˜ÙNˆ	Þ‰Ëˆ^[ØYˆÈÙ^Nˆ[Ü™SY[R]šÙ^KX™[ˆ[Ü™SY[R]›X™[Ø\™[™^ˆ[Ü™SY[R]˜Ø\™[™^›Ý]KÚ[\’Ú[™ˆÚ[\‹šÚ[™KˆKˆXÝ]˜]Nˆ

HOˆXÝ]˜]V“[Ü™SY[T›Ý]PXÝ[ÛŠ˜Z[œšYÙK[Ü™SY[R]Ú[\‹šÚ[™
KˆÛ’Ý™\Ú[™ÙNˆXZÙV’Ý™\’[™\Š˜Z[œšYÙKÈÚ[™ˆ	ÜÝX›Y[IËØ\™[™^ˆ[Ü™SY[R]˜Ø\™[™^Yˆ[Ü™SY[R]šÙ^KX™[ˆ[Ü™SY[R]›X™[JKˆXÝ]˜]Q]™[ˆ	Ú˜[[ÜÎž‹[[Ü™K[Y[K\Ù[XÝ	ËˆXÝ]˜]Q]Z[ˆÈÙ^Nˆ[Ü™SY[R]šÙ^KX™[ˆ[Ü™SY[R]›X™[Ø\™[™^ˆ[Ü™SY[R]˜Ø\™[™^›Ý]KÚ[\’Ú[™ˆÚ[\‹šÚ[™KˆKˆ\Ô™\ÜÙYˆÚ[\‹š\Ô™\ÜÙYˆ\Ý™\ÜÙYˆÚ[\‹š\Ý™\ÜÙYˆÛÛ›Û\’[™^ˆÚ[\‹š[™^ˆ‹‹žÈÚ[\’YˆÚ[\‹šYÚ[\’Ú[™ˆÚ[\‹šÚ[™[™Y™\ÜÎˆÚ[\‹š[™Y™\ÜËÛÛ™šY[˜ÙNˆX]›X^
Ú[\‹˜ÛÛ™šY[˜ÙKKŒŠK\Ý[˜ÙNˆ™\ÛÛ™V”Ù[X[XÒ]\Ý[˜ÙJÚ[\‹X]›X^
X]œ›Ý[™
[Ü™SY[R]˜Ø\™[™^
JJHKˆJNÂˆÛÛ[YNÂˆBˆÛÛœÝXÚÙYØÚÒ[™^H”ØY™J

HOˆ˜Z[œšYÙKœXÚÑØÚÏËŠÚ[\‹œ˜^XØ\Ý\‹ÈYÛ›Ü™V™[š]ÝÛ™\œÚ\ØÚÎˆYK\ÜÚ]™NˆYHJHÏÈ[[	ÜXÚËYØÚÉÊNÂˆYˆ
XÚÙYØÚÒ[™^OH[
HÂˆ]Ëœ\Ú
Âˆ\™Ù]ˆÂˆYˆØÚÎ‰ÜXÚÙYØÚÒ[™^XˆÚ[™ˆ	ÙØÚÉËˆÝ™\•š\ÝX[ˆÂˆ›ÛÝˆ˜Z[œšYÙK™Ù]ØÚÒÝ™\•š\ÝX[›ÛÝËŠXÚÙYØÚÒ[™^
HÏÈ[ˆ›Ùš[Nˆ	ÜÙ[XÝ[Û‹ZXÛÛ‰Ëˆ[ÙTØÛÜNˆ	Ú[[Y\œÚ]™KXØ\™\˜Z[	ËˆKˆÝ™\•\™Ù]ˆÈYˆØÚÎ‰ÜXÚÙYØÚÒ[™^X\Nˆ	ÙØÚÉËÛÝ\˜ÙNˆ	Þ‰Ë^[ØYˆÈ[™^ˆXÚÙYØÚÒ[™^›Ý]KÚ[\’Ú[™ˆÚ[\‹šÚ[™HKˆXÝ]˜]Nˆ

HOˆXÝ]˜]V‘ØÚÔ›Ý]PXÝ[ÛŠ˜Z[œšYÙKXÚÙYØÚÒ[™^Ú[\‹šÚ[™
KˆÛ’Ý™\Ú[™ÙNˆXZÙV’Ý™\’[™\Š˜Z[œšYÙKÈÚ[™ˆ	ÙØÚÉËØ\™[™^ˆXÚÙYØÚÒ[™^JKˆXÝ]˜]Q]™[ˆ	Ú˜[[ÜÎž‹YØÚË\Ù[XÝ	ËˆXÝ]˜]Q]Z[ˆÈ[™^ˆXÚÙYØÚÒ[™^Ú[™ˆ	ÙØÚÉË›Ý]KÚ[\’Ú[™ˆÚ[\‹šÚ[™KˆKˆ\Ô™\ÜÙYˆÚ[\‹š\Ô™\ÜÙYˆ\Ý™\ÜÙYˆÚ[\‹š\Ý™\ÜÙYˆÛÛ›Û\’[™^ˆÚ[\‹š[™^ˆ‹‹žÈÚ[\’YˆÚ[\‹šYÚ[\’Ú[™ˆÚ[\‹šÚ[™[™Y™\ÜÎˆÚ[\‹š[™Y™\ÜËÛÛ™šY[˜ÙNˆÚ[\‹˜ÛÛ™šY[˜ÙK\Ý[˜ÙNˆ™\ÛÛ™V”Ù[X[XÒ]\Ý[˜ÙJÚ[\‹X]›X^
X]œ›Ý[™
XÚÙYØÚÒ[™^
JJHKˆJNÂˆÛÛ[YNÂˆBˆÛÛœÝXÚÙYšY[Ò[™^H›Ý]HOOH	Ü›Ú™XÝÉÂˆÈ”ØY™J

HOˆ˜Z[œšYÙKœXÚÕšY[ÔÝ\™˜XÙOËŠÚ[\‹œ˜^XØ\Ý\ŠHÏÈ[[	ÜXÚË]šY[ÉÊBˆˆ[ÂˆYˆ
XÚÙYšY[Ò[™^OH[
HÂˆ]Ëœ\Ú
Âˆ\™Ù]ˆÂˆYˆšY[Î‰ÜXÚÙYšY[Ò[™^XˆÚ[™ˆ	ÝšY[ÉËˆÝ™\•\™Ù]ˆÈYˆšY[Î‰ÜXÚÙYšY[Ò[™^X\Nˆ	ÝšY[ÉËÛÝ\˜ÙNˆ	Þ‰Ë^[ØYˆÈ[™^ˆXÚÙYšY[Ò[™^›Ý]KÚ[\’Ú[™ˆÚ[\‹šÚ[™HKˆXÝ]˜]Nˆ

HOˆXÝ]˜]V•šY[Ô›Ý]PXÝ[ÛŠXÚÙYšY[Ò[™^Ú[\‹šÚ[™
KˆÛ’Ý™\Ú[™ÙNˆXZÙV’Ý™\’[™\Š˜Z[œšYÙKÈÚ[™ˆ	ÝšY[ÉËØ\™[™^ˆXÚÙYšY[Ò[™^JKˆXÝ]˜]Q]™[ˆ	Ú˜[[ÜÎž‹]šY[Ë\Ù[XÝ	ËˆXÝ]˜]Q]Z[ˆÈ[™^ˆXÚÙYšY[Ò[™^Ú[™ˆ	ÝšY[ÉË›Ý]KÚ[\’Ú[™ˆÚ[\‹šÚ[™KˆKˆ\Ô™\ÜÙYˆÚ[\‹š\Ô™\ÜÙYˆ\Ý™\ÜÙYˆÚ[\‹š\Ý™\ÜÙYˆÛÛ›Û\’[™^ˆÚ[\‹š[™^ˆ‹‹žÈÚ[\’YˆÚ[\‹šYÚ[\’Ú[™ˆÚ[\‹šÚ[™[™Y™\ÜÎˆÚ[\‹š[™Y™\ÜËÛÛ™šY[˜ÙNˆX]›X^
Ú[\‹˜ÛÛ™šY[˜ÙKKŒJK\Ý[˜ÙNˆ™\ÛÛ™V”Ù[X[XÒ]\Ý[˜ÙJÚ[\‹X]›X^
X]œ›Ý[™
XÚÙYšY[Ò[™^
JJHKˆJNÂˆÛÛ[YNÂˆBˆÛÛœÝXÚÙYØ\™[™^H”ØY™J

HOˆ˜Z[œšYÙKœXÚÐØ\™[™[ËŠÚ[\‹œ˜^XØ\Ý\‹ÈYÛ›Ü™V™[š]ÝÛ™\œÚ\ØÚÎˆYHJHÏÈ[[	ÜXÚËXØ\™\[™[\Ù[X[XË[Û›IÊNÂˆYˆ
XÚÙYØ\™[™^OH[
BˆÛÛ[YNÂˆ]Ëœ\Ú
Âˆ\™Ù]ˆÂˆYˆØ\™‰ÜXÚÙYØ\™[™^XˆÚ[™ˆ	ØØ\™	ËˆÝ™\•š\ÝX[ˆÂˆ›ÛÝˆ˜Z[œšYÙK™Ù]Ø\™Ý™\•š\ÝX[›ÛÝËŠXÚÙYØ\™[™^
HÏÈ[ˆ›Ùš[Nˆ	ÜÙ[XÝ[Û‹YÛ‰Ëˆ™\Ù\™U^ÛÜ™PÛÛÜŽˆYKˆ^Ú[][\Y\Žˆˆ›Ý[™Y[™[ˆ˜Z[œšYÙK™Ù]Ø\™Ý™\”›Ý[™Y[™[ËŠXÚÙYØ\™[™^
HÏÈ[ˆÝ\™˜XÙPÛÛÝ\œÓÛ›NˆYKˆ[ÙTØÛÜNˆ	Ú[[Y\œÚ]™KXØ\™\˜Z[	ËˆKˆÝ™\•\™Ù]ˆÈYˆØ\™‰ÜXÚÙYØ\™[™^X\Nˆ	ØØ\™	ËÛÝ\˜ÙNˆ	Þ‰Ë^[ØYˆÈ[™^ˆXÚÙYØ\™[™^›Ý]KÚ[\’Ú[™ˆÚ[\‹šÚ[™HKˆXÝ]˜]Nˆ

HOˆXÝ]˜]VØ\™›Ý]PXÝ[ÛŠ˜Z[œšYÙKXÚÙYØ\™[™^Ú[\‹šÚ[™
KˆÛ’Ý™\Ú[™ÙNˆXZÙV’Ý™\’[™\Š˜Z[œšYÙKÈÚ[™ˆ	ØØ\™	ËØ\™[™^ˆXÚÙYØ\™[™^JKˆXÝ]˜]Q]™[ˆ	Ú˜[[ÜÎž‹\˜Z[\Ù[XÝ	ËˆXÝ]˜]Q]Z[ˆÈ[™^ˆXÚÙYØ\™[™^Ú[™ˆ	ØØ\™	Ë›Ý]KÚ[\’Ú[™ˆÚ[\‹šÚ[™KˆKˆ\Ô™\ÜÙYˆÚ[\‹š\Ô™\ÜÙYˆ\Ý™\ÜÙYˆÚ[\‹š\Ý™\ÜÙYˆÛÛ›Û\’[™^ˆÚ[\‹š[™^ˆ‹‹žÈÚ[\’YˆÚ[\‹šYÚ[\’Ú[™ˆÚ[\‹šÚ[™[™Y™\ÜÎˆÚ[\‹š[™Y™\ÜËÛÛ™šY[˜ÙNˆÚ[\‹˜ÛÛ™šY[˜ÙK\Ý[˜ÙNˆ™\ÛÛ™V”Ù[X[XÒ]\Ý[˜ÙJÚ[\‹X]›X^
X]œ›Ý[™
XÚÙYØ\™[™^
JJHKˆJNÂˆBˆËÈ™\Ù\™HÛ™HÙ[X[XÈ]\ˆ[œ]ÛÝ\˜ÙH[™\™Ù]ˆHÙ[X[XÂˆËÈœšYÙH\ÈÛÝ\˜ÙKZÙ^YYÈÛÛ\Ú[™ÈÛÛ›Û\œÈÛÈÛ™H\™Ù]˜XœšXØ]\ÂˆËÈÝ™\‹[X]™H]™[È[™œ™XZÜÈÚ\™Yš\ÝX[ÝÛ™\œÚ\‚ˆÛÛœÝ™\ÝžTÛÝ\˜ÙU\™Ù]H™]ÈX\

NÂˆ›Üˆ
ÛÛœÝ]Ùˆ]ÊHÂˆÛÛœÝ\™Ù]Ù^HHÝš[™Ê]Ë\™Ù]ËšYÏÈ	ÉÊKš[J
NÂˆÛÛœÝÛÝ\˜ÙRÙ^HHÝš[™Ê]ËœÚ[\’YÏÈ	Ú]ËœÚ[\’Ú[™ÏÈ	Ý[šÛ›ÝÛ‰ßN‰Ú]˜ÛÛ›Û\’[™^ÏÈ	Û›Û™IßX
Kš[J
NÂˆYˆ
]\™Ù]Ù^H\ÛÝ\˜ÙRÙ^JBˆÛÛ[YNÂˆÛÛœÝÙ^HH	ÜÛÝ\˜ÙRÙ^__	Ý\™Ù]Ù^_XÂˆÛÛœÝ^\Ý[™ÈH™\ÝžTÛÝ\˜ÙU\™Ù]™Ù]
Ù^JNÂˆYˆ
Y^\Ý[™ÈØÛÜ™V”Ù[X[XÒ]Ø[™Y]J]
HˆØÛÜ™V”Ù[X[XÒ]Ø[™Y]J^\Ý[™ÊJHÂˆ™\ÝžTÛÝ\˜ÙU\™Ù]œÙ]
Ù^K]
NÂˆBˆBˆÛÛœÝ™\ÛÛ™Y]ÈH\œ˜^K™œ›ÛJ™\ÝžTÛÝ\˜ÙU\™Ù]˜[Y\Ê
JNÂˆ™\ÛÛ™Y]ËœÛÜ

KŠHOˆØÛÜ™V”Ù[X[XÒ]Ø[™Y]JŠHHØÛÜ™V”Ù[X[XÒ]Ø[™Y]JJJNÂˆÛÛœÝÙ[X[XÒÝ™\ˆH™\ÛÛ™Y]ÖÌHÏÈ[Âˆ\]V”Ù[X[XÒÝ™\”Ý]JÙ[X[XÒÝ™\ŠNÂˆ™]\›ˆ™\ÛÛ™Y]ÎÂŸB™[˜Ý[ÛˆÙ]ÜšY›ØÝ\ÙY[™^

HÂˆÛÛœÝ˜Z[[™^H˜Z[ÈX]œ›Ý[™
˜Z[Ë\™Ù][™^ÏÈ˜Z[š[™^ÏÈ
HˆÂˆÛÛœÝ˜\ÙHH\[ÙˆÝ™\™Y[™^OOH	Û[X™\‰ÈÈÝ™\™Y[™^ˆ˜Z[[™^Âˆ™]\›ˆ‘QK“X]][Ë˜Û[\
˜\ÙKX]›X^

˜Z[Ë›[™ÝÏÈJHHJJNÂŸB™[˜Ý[Ûˆ[Ý™QÜšYÜÝYÚžJ[JHÂˆYˆ
\˜Z[^[Ý]OOH	ÙÜšY	ÊBˆ™]\›ŽÂˆÛÛœÝÛÛÈHX]›X^
K˜Z[ÜË™ÜšYÛÛÈ
NÂˆÛÛœÝÝ\œ™[HÙ]ÜšY›ØÝ\ÙY[™^

NÂˆÛÛœÝ›ÝÈHX]™›ÛÜŠÝ\œ™[ÈÛÛÊNÂˆÛÛœÝ™^HÝ\œ™[
È[NÂˆYˆ
™^™^H˜Z[›[™Ý
Bˆ™]\›ŽÂˆYˆ
X]™›ÛÜŠ™^ÈÛÛÊHOOH›ÝÊBˆ™]\›ŽÂˆÝ™\™Y[™^H™^ÂˆžHÂˆ˜Z[œÙ][™^
™^
NÂˆBˆØ]ÚÈBˆžHÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
™^
NÂˆBˆØ]ÚÈBŸB™[˜Ý[ÛˆÝ\ÜšY›ÝÕÚ]›ØÝ\Ê[JHÂˆYˆ
\˜Z[^[Ý]OOH	ÙÜšY	ÊBˆ™]\›ŽÂˆÛÛœÝÛÛÈHX]›X^
K˜Z[ÜË™ÜšYÛÛÈ
NÂˆÛÛœÝÝ\œ™[HÙ]ÜšY›ØÝ\ÙY[™^

NÂˆÛÛœÝÛÛ[[ˆHÝ\œ™[	HÛÛÎÂˆÝ\›ÝÊ[JNÂˆÛÛœÝ\™Ù][™^H‘QK“X]][Ë˜Û[\

ØÜ›ÛÝ]K\™Ù]›ÝÈ
ˆÛÛÊH
ÈÛÛ[[‹X]›X^
˜Z[›[™ÝHJJNÂˆÝ™\™Y[™^H\™Ù][™^ÂˆžHÂˆ˜Z[œÙ][™^
\™Ù][™^
NÂˆBˆØ]ÚÈBˆžHÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
\™Ù][™^
NÂˆBˆØ]ÚÈBŸB™[˜Ý[ÛˆØ[”Ý\’[[Y\œÚ]™QÜ˜X“˜]šYØ][ÛŠ˜Z[œšYÙKÛÛ›Û\ŠHÂˆYˆ
\˜Z[œšYÙHXÛÛ›Û\Ë˜ÛÛ›™XÝY
Bˆ™]\›ˆ˜[ÙNÂˆÛÛœÝ˜^XØ\Ý\ˆHÛÛ›Û\‹œ˜^XØ\Ý\ŽÂˆÛÛœÝ[Ü™SY[R]H”ØY™J

HOˆ˜Z[œšYÙKœXÚÓ[Ü™SY[RÝ™\ËŠ˜^XØ\Ý\‹ÈYÛ›Ü™V™[š]ÝÛ™\œÚ\ØÚÎˆYHJHÏÈ[[	Þ‹YÜ˜X‹\XÚË[Y[IÊNÂˆYˆ
[Ü™SY[R]
Bˆ™]\›ˆYNÂˆÛÛœÝØÚÒ]H”ØY™J

HOˆ˜Z[œšYÙKœXÚÑØÚÏËŠ˜^XØ\Ý\‹ÈYÛ›Ü™V™[š]ÝÛ™\œÚ\ØÚÎˆYK\ÜÚ]™NˆYHJHÏÈ[[	Þ‹YÜ˜X‹\XÚËYØÚÉÊNÂˆYˆ
ØÚÒ]OH[
Bˆ™]\›ˆYNÂˆÛÛœÝšY[Ò]H›Ý]HOOH	Ü›Ú™XÝÉÂˆÈ”ØY™J

HOˆ˜Z[œšYÙKœXÚÕšY[ÔÝ\™˜XÙOËŠ˜^XØ\Ý\ŠHÏÈ[[	Þ‹YÜ˜X‹\XÚË]šY[ÉÊBˆˆ[ÂˆYˆ
šY[Ò]OH[
Bˆ™]\›ˆYNÂˆÛÛœÝØ\™]H”ØY™J

HOˆ˜Z[œšYÙKœXÚÐØ\™[™[ËŠ˜^XØ\Ý\‹ÈYÛ›Ü™V™[š]ÝÛ™\œÚ\ØÚÎˆYHJHÏÈ[[	Þ‹YÜ˜X‹\XÚËXØ\™\[™[\Ù[X[XË[Û›IÊNÂˆ™]\›ˆØ\™]OH[ÂŸB™[˜Ý[ÛˆØ[”Ý\’[[Y\œÚ]™QÜšYÙ\Ý\™S˜]šYØ][ÛŠÛÛ›Û\ŠHÂˆ™]\›ˆHXÛÛ›Û\Ë˜ÛÛ›™XÝY	‰ˆ^[Ý]OOH	ÙÜšY	ÎÂŸB™[˜Ý[ÛˆÙ]’[[Y\œÚ]™PÛÛ›Û\”˜Z[ØØ[ÜÙJÛÛ›Û\ŠHÂˆYˆ
XÛÛ›Û\Ë˜ÛÛ›™XÝY\˜Z[Ë›Øš™XÝÙ
Bˆ™]\›ˆ[ÂˆÛÛœÝÛÜ›ÜÈH™]È‘QK•™XÝÜŒÊ
NÂˆÛÛ›Û\‹™Ü›Ý\™Ù]ÛÜ›ÜÚ][ÛŠÛÜ›ÜÊNÂˆÛÛœÝØØ[ÜÈH˜Z[›Øš™XÝÙÛÜ›ÓØØ[
ÛÜ›ÜË˜ÛÛ™J
JNÂˆYˆ
S[X™\‹š\Ñš[š]JØØ[ÜËž
HS[X™\‹š\Ñš[š]JØØ[ÜËžJJBˆ™]\›ˆ[Âˆ™]\›ˆÈˆØØ[ÜËžNˆØØ[ÜËžHNÂŸB™[˜Ý[ÛˆÙ]’[[Y\œÚ]™PÛÛ›Û\”˜Z[ØØ[
ÛÛ›Û\ŠHÂˆÛÛœÝÜÙHHÙ]’[[Y\œÚ]™PÛÛ›Û\”˜Z[ØØ[ÜÙJÛÛ›Û\ŠNÂˆ™]\›ˆÜÙHÈÜÙKžˆ[ÂŸB™[˜Ý[Ûˆ\V’[[Y\œÚ]™QÜšYÙ\Ý\™S˜]šYØ][Û”Ý\
[V[VJHÂˆYˆ
\˜Z[^[Ý]OOH	ÙÜšY	ÊBˆ™]\›ŽÂˆÛÛœÝ[Ý™Y™Y›Ü™HH’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[Ý™YÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[V
ÏH[VÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VH
ÏH[VNÂˆÚ[H
’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VH—ÒSSQT”ÒU‘WÑÔ’QÑÑTÕT‘WÔÕTÖ
HÂˆ[Ý™QÜšYÜÝYÚžJJNÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VOH—ÒSSQT”ÒU‘WÑÔ’QÑÑTÕT‘WÔÕTÖÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[Ý™YHYNÂˆBˆÚ[H
’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VHV—ÒSSQT”ÒU‘WÑÔ’QÑÑTÕT‘WÔÕTÖ
HÂˆ[Ý™QÜšYÜÝYÚžJLJNÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[V
ÏH—ÒSSQT”ÒU‘WÑÔ’QÑÑTÕT‘WÔÕTÖÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[Ý™YHYNÂˆBˆÚ[H
’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VHH—ÒSSQT”ÒU‘WÑÔ’QÑÑTÕT‘WÔÕTÖJHÂˆÝ\ÜšY›ÝÕÚ]›ØÝ\ÊLJNÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VHOH—ÒSSQT”ÒU‘WÑÔ’QÑÑTÕT‘WÔÕTÖNÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[Ý™YHYNÂˆBˆÚ[H
’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VHHV—ÒSSQT”ÒU‘WÑÔ’QÑÑTÕT‘WÔÕTÖJHÂˆÝ\ÜšY›ÝÕÚ]›ØÝ\ÊJNÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VH
ÏH—ÒSSQT”ÒU‘WÑÔ’QÑÑTÕT‘WÔÕTÖNÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[Ý™YHYNÂˆBˆYˆ
[[Ý™Y™Y›Ü™H	‰ˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[Ý™Y
HÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊ	ØÛÛ›Û\‹YÜšYYÜ˜X‹\Ý\	ÊNÂˆBŸB™[˜Ý[Ûˆ\]V’[[Y\œÚ]™QÜ˜X“˜]šYØ][ÛŠ’[œ]
HÂˆYˆ
\Ò[[Y\œÚ]™T›Ú™XÝ[ÙJ
JHÂˆ™\Ù]’[[Y\œÚ]™QÜ˜X“˜]”[[YJYJNÂˆ™]\›ŽÂˆBˆYˆ
^“[ÙQØ]Kš\ÖŠ
H\˜Z[×ÜÚÝ[ØÚÔ˜Z[[œ]›ÝÊ
HšY[Ó[Ù[Þ\Ý[OËš\ÓÜ[ŠHÂˆ™\Ù]’[[Y\œÚ]™QÜ˜X“˜]”[[YJYJNÂˆ™]\›ŽÂˆBˆÛÛœÝ˜Z[œšYÙHHÙ]”˜Z[œšYÙJ
NÂˆÛÛœÝÝ]\ÈH’[œ]™Ù]ÛÛ›Û\”Ý]\Ê
K™š[\Š
[žJHOˆ[žK˜ÛÛ›™XÝY
NÂˆÛÛœÝÜšY[ÙHH^[Ý]OOH	ÙÜšY	ÎÂˆYˆ
’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XÝ]™PÛÛ›Û\’[™^OH[
HÂˆÛÛœÝÝ\\ˆHÝ]\Ë™š[™

[žJHOˆ[žKœÜ]YY^™R\Ý™\ÜÙY	‰ˆ
ÜšY[ÙBˆÈØ[”Ý\’[[Y\œÚ]™QÜšYÙ\Ý\™S˜]šYØ][ÛŠ[žJBˆˆØ[”Ý\’[[Y\œÚ]™QÜ˜X“˜]šYØ][ÛŠ˜Z[œšYÙK[žJJJNÂˆYˆ
Ý\\ŠHÂˆÛÛœÝÝ\ÜÙHHÙ]’[[Y\œÚ]™PÛÛ›Û\”˜Z[ØØ[ÜÙJÝ\\ŠNÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XÝ]™PÛÛ›Û\’[™^HÝ\\‹š[™^Âˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[ÙHHÜšY[ÙHÈ	ÙÜšYYÙ\Ý\™IÈˆ	Ü˜Z[Y˜YÉÎÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›\Ý˜Z[ØØ[HÝ\ÜÙOËžÏÈÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›\Ý˜Z[ØØ[HHÝ\ÜÙOËžHÏÈÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VHÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XØÝ[VHHÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[Ý™YH˜[ÙNÂˆ[ÛY[[U™[ØÚ]HHÂˆYˆ
YÜšY[ÙJHÂˆ˜YÙÚ[™ÈHYNÂˆžHÂˆ˜Z[˜™YÚ[‘˜YÊ
NÂˆBˆØ]ÚÈBˆBˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊÛÛ›Û\‹YÜ˜X‹\Ý\‰ÙÜšY[ÙHÈ	ÙÜšYYÙ\Ý\™IÈˆ	Ü˜Z[Y˜YÉßX
NÂˆBˆBˆYˆ
’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XÝ]™PÛÛ›Û\’[™^OH[
Bˆ™]\›ŽÂˆÛÛœÝÛÛ›Û\ˆHÝ]\Ë™š[™

[žJHOˆ[žKš[™^OOH’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XÝ]™PÛÛ›Û\’[™^
HÏÈ[ÂˆYˆ
XÛÛ›Û\Ë˜ÛÛ›™XÝYXÛÛ›Û\‹œÜ]YY^™T™\ÜÙY
HÂˆ™\Ù]’[[Y\œÚ]™QÜ˜X“˜]”[[YJ˜[ÙJNÂˆ™]\›ŽÂˆBˆÛÛœÝØØ[ÜÙHHÙ]’[[Y\œÚ]™PÛÛ›Û\”˜Z[ØØ[ÜÙJÛÛ›Û\ŠNÂˆYˆ
[ØØ[ÜÙJBˆ™]\›ŽÂˆYˆ
’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[ÙHOOH	ÙÜšYYÙ\Ý\™IÊHÂˆÛÛœÝ[VHØØ[ÜÙKžH’[[Y\œÚ]™QÜ˜X“˜]”[[YK›\Ý˜Z[ØØ[ÂˆÛÛœÝ[VHHØØ[ÜÙKžHH’[[Y\œÚ]™QÜ˜X“˜]”[[YK›\Ý˜Z[ØØ[NÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›\Ý˜Z[ØØ[HØØ[ÜÙKžÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›\Ý˜Z[ØØ[HHØØ[ÜÙKžNÂˆ\V’[[Y\œÚ]™QÜšYÙ\Ý\™S˜]šYØ][Û”Ý\
[V[VJNÂˆ™]\›ŽÂˆBˆÛÛœÝ[VHØØ[ÜÙKžH’[[Y\œÚ]™QÜ˜X“˜]”[[YK›\Ý˜Z[ØØ[Âˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›\Ý˜Z[ØØ[HØØ[ÜÙKžÂˆÛÛœÝ[Ý™[Y[HY[V
ˆKŒMNÂˆYˆ
X]˜XœÊ[Ý™[Y[
HHŒ
Bˆ™]\›ŽÂˆ’[[Y\œÚ]™QÜ˜X“˜]”[[YK›[Ý™YHYNÂˆ˜YÙÚ[™ÈHYNÂˆžHÂˆ˜Z[œÙ]˜YÓÙ™œÙ]
[Ý™[Y[
NÂˆBˆØ]ÚÈBˆ[ÛY[[U™[ØÚ]HH[Ý™[Y[ÂˆËÈTÔÍŽKŒLH
ËLŠNˆ˜Z[œ˜[YK]ÛÜšÈÝÛ™\œÚ\Ø\ÈXÜ]Z\™YÛ˜ÙH]Ü˜X‚ˆËÈÝ\È[Ý™[Y[[\È]]]H˜YÈÝ]HÛ›H[™X›\Ú›Ý[™Ë‚ŸB™[˜Ý[Ûˆ\]V’[[Y\œÚ]™U[XœÝXÚÓ˜]šYØ][ÛŠ›ÝË’[œ]
HÂˆËÈ\ÜÈYÈˆš^ˆ›Ý]H[XœÝXÚÈÝ\ÈÈHXÝ]™HÑ˜Z[™\Ù[\‚ˆËÈÚ[™]™\ˆÛ™H\ÈXÝ]™H[™š\ÚX›H8 %›ÝÛ›H[ˆ[[[Y\œÚ]™H‹]œ‹Þ‹X\‹‚ˆËÈ™]š[Ý\ÛHHØ]HØ\È\Ò[[Y\œÚ]™T›Ú™XÝ[ÙJ
H	‰ˆÙ]XÝ]™R[[Y\œÚ]™T˜Z[™\Ù[\Š
XˆËÈÚXÚ^ÛYY‹Xœ›ÝÜÙ\‹]ÙXˆ[ÙKˆ›Þ\ÝXÚÈÝ\È[ˆ™[›ÝYÚÈBˆËÈYØXÞH˜Z[›™^

KÜ™]Š
Xœ˜[˜Ú™[ÝÈ]\™Ù]ÈH‘ÓHØ\™˜Z[ˆËÈÛÈHš\ÚX›HÑØ\™˜Z[™]™\ˆ™XÙZ]™Y˜]šYØ][Ûˆ[œ]œ›ÛHHÛÛ›Û\‹‚ˆËÂˆËÈ\ÜÈM\ˆ
[[Y\œÚ]™K\™\Ù[\ˆ]\ÈH]]Üš]]]™Hš]™\ŠN‚ˆËÈH\Èœ˜[˜Úš\™\È[ˆ‹]œ‹Þ‹X\ˆÚ[™]™\ˆHXÝ]™H˜Z[™\Ù[\‚ˆËÈ
[[Y\œÚ]™HY˜][ÜˆÜ]X[[\›˜]JH\Èš\ÚX›K‚ˆËÈH]\Ü]Ú\È[ˆ^XÚ]ˆÜÝYÚÛÛ[X[™›ÝYÚH[[]]X›H]\È]]Üš]BˆËÈ™\Ù[\ˆÛ›H8 %ÓH˜Z[›™^

KËœ™]Š
KËœÙ][™^

H\™H‘U‘TˆØ[YˆËÈ\™Kˆ‹]œ‹Þ‹X\ˆ›Þ\ÝXÚÈ˜]šYØ][Ûˆš]™\ÈH‹[˜]]™H˜Z[ˆËÈ\™XÝK‚ˆËÈHHÓHØ\™˜Z[\È]\ÙY[ˆ‹]œ‹Þ‹X\ˆ
\ÜÈLˆÛK\]\ÙHÝX\™ÊKˆËÈÛÈ]™[ˆÙ[X[XÈÝ]H\È™XYœ›ÛHHXÝ]™H™\Ù[\‹‚ˆÛÛœÝ^[\ÝÛÛ›Û\œÈH
’[œ]™Ù]ÛÛ›Û\”Ý]\ÏËŠ
HÏÈ×JBˆ™š[\Š
ÛÛ›Û\ŠHOˆHXÛÛ›Û\Ë˜ÛÛ›™XÝY
NÂˆËÈTÔÍŽKŒÎMH8 %Ú[ˆH˜^H\ÈÝ™\ˆHˆ\œ›ÜˆÛÛœÛÛH
Üˆ][™[\ÂˆËÈ™Z[™ÈÜš\Z[
K™\XØ[[XœÝXÚÈ[œ]™[Û™ÜÈÈHÛÛœÛÛHØÜ›Û‚ˆËÈÈ›Ý]HØ[YH\ÚXØ[^\È[ÛÈ[Ý™HHØ\™˜Z[ÙÜšY™Z[™]‚ˆYˆ
Y\\Ëš\Ñ\œ›ÜÛÛœÛÛQ\™XÝ[Û˜[[œ]ÝÛ™YËŠ
JHÂˆ™[X\ÙV’[[Y\œÚ]™R›Þ\ÝXÚÓX\ÙJ	Þ‹Y\œ›Ü‹XÛÛœÛÛK\ØÜ›Û[ÝÛœËY\™XÝ[Û˜[Z[œ]	ÊNÂˆ™]\›ŽÂˆBˆÛÛœÝÛÛXÝÙX”Û˜\ÚÝØÜ›ÛÛZ[HHÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ë˜ÛZ[Q\™XÝ[Û˜[[œ]ËŠ^[\ÝÛÛ›Û\œË›ÝÊBˆÏÈÈÚ[™ˆ	Ü\ÜÙY	Ë™X\ÛÛŽˆ	ØÛÛXÝ]ÙX‹\Û˜\ÚÝ\[[YK][˜]˜Z[X›IÈNÂˆYˆ
ÛÛXÝÙX”Û˜\ÚÝØÜ›ÛÛZ[KšÚ[™OOH	Ü\ÜÙY	ÊHÂˆ™[X\ÙV’[[Y\œÚ]™R›Þ\ÝXÚÓX\ÙJÛÛXÝ]ÙX‹\Û˜\ÚÝ\ØÜ›ÛXÛZ[N‰ØÛÛXÝÙX”Û˜\ÚÝØÜ›ÛÛZ[KšÚ[™N‰ØÛÛXÝÙX”Û˜\ÚÝØÜ›ÛÛZ[Kœ™X\ÛÛˆÏÈ	ÛÝÛ™Y	ßX
NÂˆ™]\›ŽÂˆBˆÛÛœÝÜ\˜][™Ò[œÝXÝ[ÛœÔØÜ›ÛÛZ[HH“Ü\˜][™Ò[œÝXÝ[ÛœÐ]]Ü™Y[™[™\Ù[\Ë˜ÛZ[Q\™XÝ[Û˜[[œ]ËŠ^[\ÝÛÛ›Û\œË›ÝÊBˆÏÈÈÚ[™ˆ	Ü\ÜÙY	Ë™X\ÛÛŽˆ	ÛÜ\˜][™ËZ[œÝXÝ[ÛœË\[[YK][˜]˜Z[X›IÈNÂˆYˆ
Ü\˜][™Ò[œÝXÝ[ÛœÔØÜ›ÛÛZ[KšÚ[™OOH	Ü\ÜÙY	ÊHÂˆ™[X\ÙV’[[Y\œÚ]™R›Þ\ÝXÚÓX\ÙJÜ\˜][™ËZ[œÝXÝ[ÛœË\›ÝË\ØÜ›ÛXÛZ[N‰ÛÜ\˜][™Ò[œÝXÝ[ÛœÔØÜ›ÛÛZ[KšÚ[™N‰ÛÜ\˜][™Ò[œÝXÝ[ÛœÔØÜ›ÛÛZ[Kœ™X\ÛÛˆÏÈ	ÛÝÛ™Y	ßX
NÂˆ™]\›ŽÂˆBˆÛÛœÝ^[\ÝØÜ›ÛÛZ[HH”Ü]X[^[\ÝRT[[YOË˜ÛZ[Q\™XÝ[Û˜[[œ]ËŠ^[\ÝÛÛ›Û\œË›ÝÊHÏÈÈÚ[™ˆ	Ü\ÜÙY	Ë™X\ÛÛŽˆ	Ü^[\Ý\[[YK][˜]˜Z[X›IÈNÂˆYˆ
^[\ÝØÜ›ÛÛZ[KšÚ[™OOH	Ü\ÜÙY	ÊHÂˆ™[X\ÙV’[[Y\œÚ]™R›Þ\ÝXÚÓX\ÙJ‹\Ü]X[\^[\ÝY\™XÝ[Û˜[XÛZ[N‰Ü^[\ÝØÜ›ÛÛZ[KšÚ[™N‰Ü^[\ÝØÜ›ÛÛZ[Kœ™X\ÛÛˆÏÈ	ÛÝÛ™Y	ßX
NÂˆ™]\›ŽÂˆBˆÛÛœÝÙ][™ÜÔØÜ›ÛÛZ[HH”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\Ë˜ÛZ[Q\™XÝ[Û˜[[œ]ËŠ^[\ÝÛÛ›Û\œË›ÝÊHÏÈÈÚ[™ˆ	Ü\ÜÙY	ÈNÂˆÛÛœÝÙ][™ÜÔØÜ›ÛÛZ[R[™\œÈHÂˆ\ÜÙYˆ

HOˆ˜[ÙKˆÛÛœÝ[YYˆ

HOˆYKˆ	ÜØÜ›Û\™\]Y\ÝY	Îˆ

HOˆYKˆ	ÜØÜ›Û\]Y]YY	Îˆ

HOˆYKˆNÂˆÛÛœÝÙ][™ÜÔØÜ›ÛÝÛœÑ\™XÝ[Û˜[[œ]H
Ù][™ÜÔØÜ›ÛÛZ[R[™\œÖÜÙ][™ÜÔØÜ›ÛÛZ[KšÚ[™HÏÈ


HOˆYJJJ
NÂˆYˆ
Ù][™ÜÔØÜ›ÛÝÛœÑ\™XÝ[Û˜[[œ]
HÂˆ™[X\ÙV’[[Y\œÚ]™R›Þ\ÝXÚÓX\ÙJÙ][™ÜËXXØÙ\ÜÚXš[]K\›ÝË\ØÜ›ÛXÛZ[N‰ÜÙ][™ÜÔØÜ›ÛÛZ[KšÚ[™N‰ÜÙ][™ÜÔØÜ›ÛÛZ[Kœ™X\ÛÛˆÏÈ	ÛÝÛ™Y	ßX
NÂˆ™]\›ŽÂˆBˆÛÛœÝXÝ]™T˜Z[™\Ù[\ˆHÙ]XÝ]™R[[Y\œÚ]™T˜Z[™\Ù[\Š
NÂˆÛÛœÝ˜Z[™\Ù[\•š\ÚX›HHHJXÝ]™T˜Z[™\Ù[\ˆ	‰ˆXÝ]™T˜Z[™\Ù[\‹š\ÚX›HOOH˜[ÙJNÂˆÛÛœÝ[[Y\œÚ]™SÝÛ™\œÚ\H\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
NÂˆÛÛœÝœ›ÝÜÙ\•ÙX“ÝÛ™\œÚ\H\Öœ›ÝÜÙ\•ÙX“ÝÛ™\œÚ\XÝ]™J
NÂˆÛÛœÝ™\]Y\ÝY^[Ý]HXÝ]™T˜Z[™\Ù[\Ë™Ù]™\]Y\ÝY^[Ý]ËŠ
HÏÈ^[Ý]ÂˆÛÛœÝXÝ]™V‘ÜšY[ÙHH™\]Y\ÝY^[Ý]OOH	ÙÜšY	ÎÂˆÛÛœÝ[[Y\œÚ]™R›Þ\ÝXÚÑXY›Û™HHXÝ]™V‘ÜšY[ÙBˆÈ—ÒSSQT”ÒU‘WÐÐT‘ÔRSÑÔ’QÔÕPÒ×ÑS‘ÐQÑWÕ‘TÒÓˆˆ—ÒSSQT”ÒU‘WÔÕPÒ×ÑPQ“Ó‘NÂˆYˆ
[[Y\œÚ]™SÝÛ™\œÚ\	‰ˆ˜Z[™\Ù[\•š\ÚX›JHÂˆÛÛœÝÛÛ›™XÝYÛÛ›Û\œÈH
’[œ]™Ù]ÛÛ›Û\”Ý]\ÏËŠ
HÏÈ×JBˆ™š[\Š
ÛÛ›Û\ŠHOˆHXÛÛ›Û\Ë˜ÛÛ›™XÝY
NÂˆÛÛœÝÛÛ›™XÝYÛÝ\˜ÙRYÈH™]ÈÙ]
ÛÛ›™XÝYÛÛ›Û\œË›X\

ÛÛ›Û\ŠHOˆ™\ÛÛ™V’[[Y\œÚ]™R›Þ\ÝXÚÔÛÝ\˜ÙRY
ÛÛ›Û\ŠJJNÂˆ›Üˆ
ÛÛœÝÛÝ\˜ÙRYÙˆ\œ˜^K™œ›ÛJ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YKœÛÝ\˜ÙTÝ]\ËšÙ^\Ê
JJHÂˆYˆ
XÛÛ›™XÝYÛÝ\˜ÙRYËš\ÊÛÝ\˜ÙRY
JBˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YKœÛÝ\˜ÙTÝ]\Ë™[]JÛÝ\˜ÙRY
NÂˆBˆ]ÛÛ›Û\ˆH[Âˆ]\™XÝ[ÛˆH[Âˆ]ÛÛ[Z[™ÑÜšYX\ÙHH˜[ÙNÂˆÛÛœÝX\ÙTÛÝ\˜ÙRYH’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›X\ÙTÛÝ\˜ÙRYÂˆYˆ
X\ÙTÛÝ\˜ÙRY
HÂˆÛÛœÝÝÛ™\ˆHÛÛ›™XÝYÛÛ›Û\œË™š[™

ÛÛ›Û\ŠHOˆ™\ÛÛ™V’[[Y\œÚ]™R›Þ\ÝXÚÔÛÝ\˜ÙRY
ÛÛ›Û\ŠHOOHX\ÙTÛÝ\˜ÙRY
HÏÈ[ÂˆÛÛœÝÝÛ™\”Ý]HH’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YKœÛÝ\˜ÙTÝ]\Ë™Ù]
X\ÙTÛÝ\˜ÙRY
HÏÈ[ÂˆÛÛœÝÝÛ™\‘\™XÝ[ÛˆHÝÛ™\ˆ	‰ˆ[ÝÛ™\‹œÜ]YY^™T™\ÜÙYˆÈ™\ÛÛ™V’[[Y\œÚ]™R›Þ\ÝXÚÑ\™XÝ[ÛŠÝÛ™\‹XÝ]™V‘ÜšY[ÙHÈ—ÒSSQT”ÒU‘WÐÐT‘ÔRSÑÔ’QÔÕPÒ×Ô‘SPTÑWÕ‘TÒÓˆ[[Y\œÚ]™R›Þ\ÝXÚÑXY›Û™KXÝ]™V‘ÜšY[ÙKÝÛ™\”Ý]OË›\Ý^\ÈÏÈ[
Bˆˆ[ÂˆYˆ
[ÝÛ™\ˆÝÛ™\‹œÜ]YY^™T™\ÜÙYÝÛ™\‘\™XÝ[ÛˆOH[
HÂˆ™[X\ÙV’[[Y\œÚ]™R›Þ\ÝXÚÓX\ÙJ	Ú›Þ\ÝXÚË[™]]˜[\™]\›‰ÊNÂˆBˆ[ÙHYˆ
XÝ]™V‘ÜšY[ÙJHÂˆÛÛœÝÙ[X[XÒ[™^Ù]YH


HOˆÂˆžHÂˆ™]\›ˆ[X™\ŠXÝ]™T˜Z[™\Ù[\Ë™Ù]\Ý[˜][Û’[™^ËŠ
JHOOH[X™\ŠXÝ]™T˜Z[™\Ù[\Ë™Ù]›ØÝ\ÙY[™^ËŠ
JNÂˆBˆØ]ÚÂˆ™]\›ˆYNÂˆBˆJJ
NÂˆÛÛœÝ\™XÝ[ÛÚ[™ÙYHÝÛ™\”Ý]OË›\Ý\™XÝ[ÛˆOOHÝÛ™\‘\™XÝ[ÛŽÂˆÛÛœÝ™\X]™XYHH\™XÝ[ÛÚ[™ÙYˆ
Ù[X[XÒ[™^Ù]Y	‰ˆ›ÝÈH[X™\ŠÝÛ™\”Ý]OË›\ÝXØÙ\Y]\ÈÏÈ
HH—ÒSSQT”ÒU‘WÐÐT‘ÔRSÑÔ’QÔ‘TPUÓTÊNÂˆYˆ
\™\X]™XYJBˆ™]\›ŽÂˆÛÛ›Û\ˆHÝÛ™\ŽÂˆ\™XÝ[ÛˆHÝÛ™\‘\™XÝ[ÛŽÂˆÛÛ[Z[™ÑÜšYX\ÙHHYNÂˆBˆ[ÙHÂˆËÈ˜Z[ÙY\ÈHÜšYÚ[˜[Û™K\Ý\\\‹[™]]˜[ÛÛ˜XÝˆÜšY[ÙH
[[Y\œÚ]™HÜˆÜ]X[
HØZ[œÈ[X™\˜]H[\ÝXÚÈ›ÝÈ™\X]ÎÂˆËÈ˜Z[ÙY\ÈHÛ™K\Ý\\\‹[™]]˜[ÛÛ˜XÝ‚ˆ™]\›ŽÂˆBˆBˆYˆ
XÛÛ›Û\ŠHÂˆÛÛœÝØ[™Y]\ÈHÛÛ›™XÝYÛÛ›Û\œÂˆ™š[\Š
Ø[™Y]JHOˆXØ[™Y]KœÜ]YY^™T™\ÜÙYˆ	‰ˆ™\ÛÛ™V’[[Y\œÚ]™R›Þ\ÝXÚÑ\™XÝ[ÛŠØ[™Y]K[[Y\œÚ]™R›Þ\ÝXÚÑXY›Û™KXÝ]™V‘ÜšY[ÙJHOH[
BˆœÛÜ

KŠHOˆÂˆÛÛœÝXYÛš]YQ[HHÙ]’[[Y\œÚ]™R›Þ\ÝXÚÓXYÛš]YJ‹XÝ]™V‘ÜšY[ÙJBˆHÙ]’[[Y\œÚ]™R›Þ\ÝXÚÓXYÛš]YJKXÝ]™V‘ÜšY[ÙJNÂˆYˆ
X]˜XœÊXYÛš]YQ[JHˆYKMŠBˆ™]\›ˆXYÛš]YQ[NÂˆ™]\›ˆ
[X™\ŠOËš[™^
H
HH
[X™\ŠËš[™^
H
NÂˆJNÂˆÛÛ›Û\ˆHØ[™Y]\ÖÌHÏÈ[ÂˆYˆ
XÛÛ›Û\ŠBˆ™]\›ŽÂˆ\™XÝ[ÛˆH™\ÛÛ™V’[[Y\œÚ]™R›Þ\ÝXÚÑ\™XÝ[ÛŠÛÛ›Û\‹[[Y\œÚ]™R›Þ\ÝXÚÑXY›Û™KXÝ]™V‘ÜšY[ÙJNÂˆBˆÛÛœÝÛÝ\˜ÙRYH™\ÛÛ™V’[[Y\œÚ]™R›Þ\ÝXÚÔÛÝ\˜ÙRY
ÛÛ›Û\ŠNÂˆYˆ
Y\™XÝ[ÛŠBˆ™]\›ŽÂˆÛÛœÝÛÝ\˜ÙTÝ]HH’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YKœÛÝ\˜ÙTÝ]\Ë™Ù]
ÛÝ\˜ÙRY
HÏÈÂˆÛÝ\˜ÙRYˆÛÛ›Û\’[™^ˆ[X™\‹š\Ò[YÙ\ŠÛÛ›Û\‹š[™^
HÈÛÛ›Û\‹š[™^ˆ[ˆ[™Y™\ÜÎˆÛÛ›Û\‹š[™Y™\ÜÈOOH	ÛY	ÈÛÛ›Û\‹š[™Y™\ÜÈOOH	ÜšYÚ	ÈÈÛÛ›Û\‹š[™Y™\ÜÈˆ	Û›Û™IËˆ™]]˜[ˆYKˆ\Ý\™XÝ[ÛŽˆ[ˆ\Ý^\Îˆ[ˆ\ÝXØÙ\Y]\Îˆˆ\Ý][\]\ÎˆˆNÂˆYˆ
\ÛÝ\˜ÙTÝ]K›™]]˜[	‰ˆXÛÛ[Z[™ÑÜšYX\ÙJBˆ™]\›ŽÂˆYˆ
XÝ]™V‘ÜšY[ÙBˆ	‰ˆ›ÝÈH[X™\ŠÛÝ\˜ÙTÝ]K›\Ý][\]\ÈÏÈ
H—ÒSSQT”ÒU‘WÐÐT‘ÔRSÑÔ’QÔ‘TPUÓTÂˆ	‰ˆ
XÛÛ[Z[™ÑÜšYX\ÙHÛÝ\˜ÙTÝ]K›\Ý\™XÝ[ÛˆOOH\™XÝ[ÛŠJBˆ™]\›ŽÂˆÛÝ\˜ÙTÝ]K›\Ý][\]\ÈH›ÝÎÂˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YKœÛÝ\˜ÙTÝ]\ËœÙ]
ÛÝ\˜ÙRYÛÝ\˜ÙTÝ]JNÂˆÛÛœÝÛÛ[Z]XØÙ\Y›Þ\ÝXÚÓÝÛ™\œÚ\H

HOˆÂˆÛÝ\˜ÙTÝ]K›™]]˜[H˜[ÙNÂˆÛÝ\˜ÙTÝ]K›\Ý\™XÝ[ÛˆH\™XÝ[ÛŽÂˆÛÝ\˜ÙTÝ]K›\Ý^\ÈH\™XÝ[ÛˆOOH	ÛY	È\™XÝ[ÛˆOOH	ÜšYÚ	ÈÈ	ÚÜš^›Û[	Èˆ	Ý™\XØ[	ÎÂˆÛÝ\˜ÙTÝ]K›\ÝXØÙ\Y]\ÈH›ÝÎÂˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YKœÛÝ\˜ÙTÝ]\ËœÙ]
ÛÝ\˜ÙRYÛÝ\˜ÙTÝ]JNÂˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›X\ÙTÛÝ\˜ÙRYHÛÝ\˜ÙRYÂˆNÂˆÛÛœÝ™\XØ[\™XÝ[ÛˆH\™XÝ[ÛˆOOH	ÙÝÛ‰ÈÈHˆ\™XÝ[ÛˆOOH	Ý\	ÈÈLHˆÂˆÛÛœÝ›Û\›ÙTYÙPÛZ[YYH™\XØ[\™XÝ[Û‚ˆÈHXXÝ]™T˜Z[™\Ù[\Ëœ™\]Y\ÝÜ[”›Ú™XÝÑ›Û\›ÙTYÙTÝ\ËŠ™\XØ[\™XÝ[ÛŠBˆˆ˜[ÙNÂˆYˆ
›Û\›ÙTYÙPÛZ[YY
HÂˆÛÛ[Z]XØÙ\Y›Þ\ÝXÚÓÝÛ™\œÚ\

NÂˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›\Ý™\XØ[Ý\\ÈH›ÝÎÂˆYˆ
XÝ]™V‘ÜšY[ÙJHÂˆžHÂˆXÝ]™T˜Z[™\Ù[\ËœÙ]ÜšYÝ™\“˜]šYØ][Û”Ý\™\ÜÙYËŠYK›Ú™XÝËY›Û\‹X›ÙK\YÙN‰ÜÛÝ\˜ÙRYN‰Ù\™XÝ[ÛŸX
NÂˆBˆØ]ÚÈBˆBˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊ›Ú™XÝËY›Û\‹X›ÙK\YÙN‰ÜÛÝ\˜ÙRYN‰Ù\™XÝ[ÛŸX
NÂˆ™]\›ŽÂˆBˆÛÛœÝÛÛ^HÂˆÛÝ\˜ÙRYˆÛÛ›Û\’[™^ˆÛÝ\˜ÙTÝ]K˜ÛÛ›Û\’[™^ˆ[™Y™\ÜÎˆÛÝ\˜ÙTÝ]Kš[™Y™\ÜËˆNÂˆYˆ
™\]Y\ÝY^[Ý]OOH	ÙÜšY	ÊHÂˆYˆ
\™XÝ[ÛˆOOH	ÛY	È\™XÝ[ÛˆOOH	ÜšYÚ	ÊBˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›\ÝÜš^›Û[Ý\\ÈH›ÝÎÂˆ[ÙBˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›\Ý™\XØ[Ý\\ÈH›ÝÎÂˆÛÛœÝÝ]ÛÛYHHXÝ]™T˜Z[™\Ù[\Ëœ™\]Y\ÝÜšY\™XÝ[ÛËŠ\™XÝ[Û‹ÛÛ^
HÏÈ[ÂˆÛÛœÝÜšYÛÛ[X[™XØÙ\YHÝ]ÛÛYOËšÚ[™OOH	ØXØÙ\Y	ÂˆÝ]ÛÛYOËšÚ[™OOH	ØXØÙ\YYÜšY]šY]ÜÜ\Ý\	ÂˆÝ]ÛÛYOËšÚ[™OOH	ÙY™\œ™Y\›Ú™XÝËXÛÜÙIÎÂˆYˆ
ÜšYÛÛ[X[™XØÙ\Y
HÂˆËÈTÔÍŽKŒÍˆH›Þ\ÝXÚÈX\ÙH^\ÝÈÛ›HY\ˆHÜšYXØÙ\ÈBˆËÈÙ[X[XÈÜˆšY]ÜÜÛÛ[X[™ˆ™Z™XÝY›Ý[™\žKÝ˜[œÚ][Ûˆ][\ÂˆËÈ™[XZ[ˆØœÙ\˜][ÛœÈ[™Ø[››ÝÝ\™\ÜÈÝ™\ˆÝÛ™\œÚ\‚ˆÛÛ[Z]XØÙ\Y›Þ\ÝXÚÓÝÛ™\œÚ\

NÂˆžHÂˆXÝ]™T˜Z[™\Ù[\ËœÙ]ÜšYÝ™\“˜]šYØ][Û”Ý\™\ÜÙYËŠYKÜšYXÛÛ[X[™XXØÙ\Y‰ÜÛÝ\˜ÙRYN‰Ù\™XÝ[ÛŸN‰ÛÝ]ÛÛYOËšÚ[™X
NÂˆBˆØ]ÚÈBˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊÜšYY\™XÝ[ÛŽ‰ÜÛÝ\˜ÙRYN‰Ù\™XÝ[ÛŸX
NÂˆBˆ[ÙHÂˆËÈ›ÈXØÙ\YÛÛ[X[™YX[œÈ›È™]ÈX\ÙH[™›ÈÝ™\ˆÝ\™\ÜÚ[Û‹‚ˆžHÂˆXÝ]™T˜Z[™\Ù[\Ë\Ù\‘]H	‰ˆ
XÝ]™T˜Z[™\Ù[\‹\Ù\‘]Kš˜[[ÜÖ‘ÜšYÛÛ[X[™›ÝXØÙ\YÝ™\”™\Ù\™YHÂˆÛÝ\˜ÙRYˆ\™XÝ[Û‹ˆÝ]ÛÛYNˆÝ]ÛÛYOËšÚ[™ÏÈ	Ý[˜]˜Z[X›IËˆ]ˆ›ÝËˆJNÂˆBˆØ]ÚÈBˆBˆ™]\›ŽÂˆBˆËÈ˜Z[™[XZ[œÈ[˜Ú[™ÙYˆÛ›HÜš^›Û[[œ]™\]Y\ÝÈH™^ˆËÈÙ\]Y[X[[Y\šXÈØ\™ˆ\ÙÝÛˆ\È›È[™[Y˜Z[YX[š[™Ë‚ˆYˆ
\™XÝ[ÛˆOOH	ÛY	È\™XÝ[ÛˆOOH	ÜšYÚ	ÊHÂˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›\ÝÜš^›Û[Ý\\ÈH›ÝÎÂˆYˆ
XÝ]™T˜Z[™\Ù[\ˆOOHÜ]X[Ø\™˜Z[ŠHÂˆÛÛœÝÝ]ÛÛYHHÜ]X[Ø\™˜Z[Ëœ™\]Y\Ý˜Z[\™XÝ[ÛËŠ\™XÝ[Û‹ÛÛ^
HÏÈ[ÂˆYˆ
Ý]ÛÛYOËšÚ[™OOH	ØXØÙ\Y	ÊHÂˆÛÛ[Z]XØÙ\Y›Þ\ÝXÚÓÝÛ™\œÚ\

NÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊÜ]X[\˜Z[Y\™XÝ[ÛŽ‰ÜÛÝ\˜ÙRYN‰Ù\™XÝ[ÛŸN‰ÛÝ]ÛÛYK™\Ý[˜][Û’[™^X
NÂˆBˆ™]\›ŽÂˆBˆÛÛ[Z]XØÙ\Y›Þ\ÝXÚÓÝÛ™\œÚ\

NÂˆÛÛœÝÙ]YHÙ]XÝ]™R[[Y\œÚ]™T˜Z[[™^

NÂˆYˆ
Ù]Y
Bˆ™]\›ŽÂˆÛÛœÝÝ\œ™[H


HOˆÂˆžHÂˆ™]\›ˆ[[Y\œÚ]™PØ\™˜Z[Ë™Ù]\Ý[˜][Û’[™^ËŠ
HÏÈÙ]YÂˆBˆØ]ÚÂˆ™]\›ˆÙ]YÂˆBˆJJ
NÂˆÛÛœÝX^[™^HX]›X^
[X™\ŠXÝ]™T˜Z[™\Ù[\Ë™Ù]Ø\™ÛÝ[ËŠ
HÏÈXÝ]™T˜Z[™\Ù[\Ë™Ù][™ÝËŠ
HÏÈXÝ]™T˜Z[™\Ù[\Ëš][\ÏË›[™ÝÏÈ
HHJNÂˆ™\]Y\ÝXÝ]™R[[Y\œÚ]™T˜Z[[™^
Û[\”ÙXÝ[Û’[™^Ý\
Ý\œ™[\™XÝ[ÛˆOOH	ÜšYÚ	ÈÈHˆLKX^[™^
K	Ú›Þ\ÝXÚËZÜš^›Û[	ÊNÂˆBˆ™]\›ŽÂˆBˆËÈ\ÜÈNHœ›ÝÜÙ\‹\™\Ù[\ˆ]‚ˆËÈH\Èœ˜[˜Ú\È›ÝÈ^XÚ]H‹Xœ›ÝÜÙ\‹]ÙXˆÛ›KˆÓKÐØ\™˜Z[™[XZ[œÂˆËÈHYÚ][X]H›]œ›ÝÜÙ\ˆ™\Ù[\ˆ\™KÛÈ˜Z[›™^

KËœ™]Š
H[™ˆËÈHÜšY›ØÝ\È[\œÈ\™HÛÜœ™XÝ‚ˆËÈH[ˆ‹]œ‹Þ‹X\‹ÙH™]\›ˆ[œÝXYÙˆ˜[[™È›ÝYÚÈÓHØ\™˜Z[ÂˆËÈ[[Y\œÚ]™H[Ù\È]\Ý™Hš]™[ˆÛ›HžHHXÝ]™H‹[˜]]™H˜Z[™\Ù[\‹‚ˆYˆ
[[Y\œÚ]™SÝÛ™\œÚ\
Bˆ™]\›ŽÂˆYˆ
^œ›ÝÜÙ\•ÙX“ÝÛ™\œÚ\\˜Z[
Bˆ™]\›ŽÂˆÛÛœÝÛÛ›Û\ˆH’[œ]™Ù]˜]šYØ][ÛÛÛ›Û\Š
NÂˆYˆ
XÛÛ›Û\Ë˜ÛÛ›™XÝY
Bˆ™]\›ŽÂˆYˆ
ÛÛ›Û\‹œÜ]YY^™T™\ÜÙY
Bˆ™]\›ŽÂˆÛÛœÝ˜]Ð^\ÖH™\ÛÛ™V”ÝXÚÔÝ\^\ÊÛÛ›Û\‹[XœÝXÚÖ—ÒSSQT”ÒU‘WÔÕPÒ×ÑPQ“Ó‘JNÂˆÛÛœÝ˜]Ð^\ÖHH™\ÛÛ™V”ÝXÚÔÝ\^\ÊÛÛ›Û\‹[XœÝXÚÖK—ÒSSQT”ÒU‘WÔÕPÒ×ÑPQ“Ó‘JNÂˆÛÛœÝ^\ÖH\]V‘\ØÜ™]TÝXÚÓ]Ú
˜]Ð^\Ö	ÚÜš^›Û[	ÊNÂˆÛÛœÝ^\ÖHH\]V‘\ØÜ™]TÝXÚÓ]Ú
˜]Ð^\ÖK	Ý™\XØ[	ÊNÂˆYˆ
^[Ý]OOH	ÙÜšY	ÊHÂˆYˆ
^\Ö
HÂˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›\ÝÜš^›Û[Ý\\ÈH›ÝÎÂˆ[Ý™QÜšYÜÝYÚžJ^\Ö
NÂˆBˆYˆ
^\ÖJHÂˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›\Ý™\XØ[Ý\\ÈH›ÝÎÂˆÝ\ÜšY›ÝÕÚ]›ØÝ\Ê^\ÖHˆÈHˆLJNÂˆBˆ™]\›ŽÂˆBˆYˆ
^\Ö
HÂˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›\ÝÜš^›Û[Ý\\ÈH›ÝÎÂˆYˆ
^\Öˆ
HÂˆ˜Z[›™^

NÂˆ^T˜Z[ÝÚ\JJNÂˆBˆ[ÙHÂˆ˜Z[œ™]Š
NÂˆ^T˜Z[ÝÚ\JLJNÂˆBˆBŸB™[˜Ý[ÛˆÙ]•ÙX”Ú[\˜\ÙV
[™
HÂˆ™]\›ˆ[™OOH	ÛY	ÈÈLŒNˆŒNÂŸB™[˜Ý[Ûˆ™\ÛÛ™V•ÙXÝ\œÛÜ’[\œÙXÝ[ÛŠ˜Z[œšYÙK˜^XØ\Ý\ŠHÂˆÛÛœÝ›ÛÝH˜Z[œšYÙOË›Øš™XÝÙÏÈ˜Z[œšYÙOËœ›ÛÝÏÈ[ÂˆYˆ
\›ÛÝËš\ÓØš™XÝÑ
Bˆ™]\›ˆ[ÂˆÛÛœÝ]ÈH˜^XØ\Ý\‹š[\œÙXÝØš™XÝ
›ÛÝYJNÂˆ™]\›ˆ]ÖÌHÏÈ[ÂŸB™[˜Ý[ÛˆÝX›Z]œ›ÝÜÙ\Ý\œÛÜ’[œ]œ›ÛRÝ™\Š˜Z[œšYÙK˜^XØ\Ý\‹Ý™\‹\ÙK[™H[
HÂˆYˆ
^Y\\ˆ\ÚÝ[[ÝÖœ›ÝÜÙ\ÛÛ›Û\’[œ]

JBˆ™]\›ŽÂˆ\ÜÍŽ\Ýœ›ÝÜÙ\’[œ][Y\Ý[\\ÈH\™›Ü›X[˜ÙK››ÝÊ
NÂˆÛÛœÝ[\œÙXÝ[ÛˆHÝ™\ËœÚ[È[ˆ™\ÛÛ™V•ÙXÝ\œÛÜ’[\œÙXÝ[ÛŠ˜Z[œšYÙK˜^XØ\Ý\ŠNÂˆÛÛœÝ˜[˜XÚÔÚ[H\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YKš\ÐXÝ]™TÚ[ˆÈ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[YÚ[˜ÛÛ™J
Bˆˆ˜^XØ\Ý\‹œ˜^K›ÜšYÚ[‹˜ÛÛ™J
K˜Y
˜^XØ\Ý\‹œ˜^K™\™XÝ[Û‹˜ÛÛ™J
K›][\TØØ[\Š‹Œ
JNÂˆÛÛœÝÚ[HÝ™\ËœÚ[Ë˜ÛÛ™OËŠ
HÏÈ[\œÙXÝ[ÛËœÚ[Ë˜ÛÛ™OËŠ
HÏÈ˜[˜XÚÔÚ[ÂˆÛÛœÝ\™Ù]HÝ™\Ë\™Ù]ÏÈ[\œÙXÝ[ÛË›Øš™XÝÏÈ[ÂˆÛÛœÝ›Ü›X[H\™Ù]Ý™\‚ˆÈ˜^XØ\Ý\‹œ˜^K™\™XÝ[Û‹˜ÛÛ™J
K›][\TØØ[\ŠLJK››Ü›X[^™J
Bˆˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y›Ü›X[˜ÛÛ™J
NÂˆÛÛœÝÛÝ\˜ÙRYH[™È	Þ‹Xœ›ÝÜÙ\‹]ÙX‹IÈ
È[™ˆ	Þ‹Xœ›ÝÜÙ\‹]ÙX‹\Ú[\‰ÎÂˆÛÛœÝ\ÐÛX\”\ÙHHÝš[™Ê\ÙJHOOH	ÚÝ™\‹Y[™	ÈÝš[™Ê\ÙJHOOH	ØÛX\‰ÎÂˆËÈ\ÜÈŽˆ[ˆ‹Xœ›ÝÜÙ\‹]ÙX‹Ý™\‹Y[™]\Ý›Ý\˜\ÙHHš\ÚX›HÝ\œÛÜ‹‚ˆËÈHœ›ÝÜÙ\‹[[ÙHÝ\œÛÜˆÝ^\È[˜ÚÜ™YÈH\Ý˜[YÜ›Ú™XÝYÚ[ÛÂˆËÈØ\™˜Z[Ø[ˆ™XXÜ]Z\™H˜^XØ\ÝÚ›Þ\ÝXÚÈ›ØÝ\ÈY\ˆH^\šY[˜ÙH[Ù[‚ˆYˆ
Ý™\ˆ[\œÙXÝ[ÛˆZ\ÐÛX\”\ÙH\\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YKš\ÐXÝ]™TÚ[
HÂˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[YÚ[˜ÛÜJÚ[
NÂˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y›Ü›X[˜ÛÜJ›Ü›X[
NÂˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y\™Ù]˜[YHH\™Ù]Ë›˜[YHÈÝš[™Ê\™Ù]›˜[YJHˆ[Âˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[YÛÝ\˜ÙRYHÛÝ\˜ÙRYÂˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y\ÙHHÝš[™Ê\ÙJNÂˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y[Y\Ý[\\ÈH\ÜÍŽ\Ýœ›ÝÜÙ\’[œ][Y\Ý[\\ÎÂˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YKš\ÐXÝ]™TÚ[HYNÂˆBˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YKœ™\]Y\ÝYš\ÚX›HHYNÂˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK˜XÝX[Uš\ÚX›HHYNÂˆžHÂˆY\\‹œÝX›Z]œ›ÝÜÙ\Ý\œÛÜ’[œ]ËŠÂˆ\ÙNˆ\ÐÛX\”\ÙH	‰ˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YKš\ÐXÝ]™TÚ[È	ÚÝ™\‹[[Ý™IÈˆ\ÙKˆ]ˆÂˆ\Ò]ˆHZÝ™\‹ˆÚ[ˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YKš\ÐXÝ]™TÚ[È\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[YÚ[˜ÛÛ™J
HˆÚ[ˆ›Ü›X[ˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YKš\ÐXÝ]™TÚ[È\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y›Ü›X[˜ÛÛ™J
Hˆ›Ü›X[ˆ\™Ù]ˆÛÝ\˜ÙRÚ[™ˆ	ØÛÛ›Û\‹\˜^IËˆ[™Y™\ÜÎˆ[™ÏÈ	Û›Û™IËˆKˆÛÝ\˜ÙRYˆÝ™[™ÝˆÝ™\ˆÈHˆŒŽˆJNÂˆBˆØ]ÚÈBŸB™[˜Ý[Ûˆ\]V•ÙXÛÛ›Û\”Ú[\ŠÝ]K˜Z[œšYÙK›ÝËÙ[X[XÒ]\Ý[™Ñ[˜X›YHYJHÂˆÛÛœÝÚ[\ˆH•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖÜÝ]Kš[™NÂˆÛÛœÝšX\ÖH‘QK“X]][Ë˜Û[\
Ý]K˜^\Ö
ˆŒLŒŒ
NÂˆÛÛœÝšX\ÖHH‘QK“X]][Ë˜Û[\
\Ý]K˜^\ÖH
ˆŒ‹LŒ‹ŒŠNÂˆÚ[\‹›™ËœÙ]
‘QK“X]][Ë˜Û[\
Ù]•ÙX”Ú[\˜\ÙV
Ý]Kš[™
H
ÈšX\ÖLKJK‘QK“X]][Ë˜Û[\
šX\ÖKLŒÌ‹ŒÌŠJNÂˆÚ[\‹œ˜^XØ\Ý\‹œÙ]œ›ÛPØ[Y\˜JÚ[\‹›™ËØ[Y\˜JNÂˆËÈTÔÍŽKLNˆÚ[HH[™XYKX]]Üš]]]™H›Þ\ÝXÚÈX\ÙHÝÛœÈ˜]šYØ][Û‹ˆËÈÝ™\ˆÙ[X[XÜÈ\™H[[[Û˜[HÜ›X[ˆÙY\ÜÙKÓ‘ÈÝ\œ™[›ÜˆBˆËÈ^\Ý[™ÈÛÛ›Û\ˆÝ™\›^K]È›Ý[ˆHÙ[X[XÈ˜^XØ\ÝÚÜÙH™\Ý[ˆËÈÛÝ[[[YYX][H™H\ØØ\™YˆH™\Ù\™YÝ\œÛÜˆ™[XZ[œÈ]]È\ÝˆËÈ˜[YÚ[[[™]]˜[™]\›ˆ™KX\›\ÈH^\Ý[™ÈÝ™\ˆÝXš[^™\‹‚ˆYˆ
\Ù[X[XÒ]\Ý[™Ñ[˜X›Y
HÂˆÚ[\‹šÝ™\ˆH[ÂˆYˆ
Ý]K˜ÛÛ›™XÝY	‰ˆ
Ý]KšYÙÙ\‹š\Ý™\ÜÙYÝ]KšYÙÙ\‹œ™\ÜÙYˆÝ]K™Üš\š\Ý™\ÜÙYÝ]K™Üš\œ™\ÜÙYˆX]˜XœÊÝ]K˜^\Ö
HˆŒMHX]˜XœÊÝ]K˜^\ÖJHˆŒMJJHÂˆÚ[\‹›\Ý[\˜XÝ[Û“\ÈH›ÝÎÂˆBˆ™]\›ˆ[ÂˆBˆÛÛœÝ˜]ÒÝ™\ˆHÝ]K˜ÛÛ›™XÝYÈÙ]•ÙX’Ý™\”Ù[X[XÊ˜Z[œšYÙKÚ[\‹œ˜^XØ\Ý\ŠHˆ[ÂˆÚ[\‹šÝ™\ˆHÝ]K˜ÛÛ›™XÝYÈ™\ÛÛ™V•ÙXY™™\™YÝ™\Š˜]ÒÝ™\‹›ÝËÝ]Kš[™
Hˆ[ÂˆÝX›Z]œ›ÝÜÙ\Ý\œÛÜ’[œ]œ›ÛRÝ™\Š˜Z[œšYÙKÚ[\‹œ˜^XØ\Ý\‹Ú[\‹šÝ™\‹Ú[\‹šÝ™\ˆÈ	ÚÝ™\‹[[Ý™IÈˆ	ÚÝ™\‹Y[™	ËÝ]Kš[™
NÂˆYˆ
Ý]K˜ÛÛ›™XÝY	‰ˆ
Ý]KšYÙÙ\‹š\Ý™\ÜÙYÝ]KšYÙÙ\‹œ™\ÜÙYˆÝ]K™Üš\š\Ý™\ÜÙYÝ]K™Üš\œ™\ÜÙYˆX]˜XœÊÝ]K˜^\Ö
HˆŒMHX]˜XœÊÝ]K˜^\ÖJHˆŒMHˆH\Ú[\‹šÝ™\ŠJHÂˆÚ[\‹›\Ý[\˜XÝ[Û“\ÈH›ÝÎÂˆBˆ™]\›ˆÚ[\‹šÝ™\ŽÂŸB™[˜Ý[Ûˆ™\ÛÛ™V•ÙX”š[X\žRÝ™\’[™
Ý]\ÊHÂˆÛÛœÝXÝ]™HHÝ]\Ë™š[™

Ý]JHOˆÝ]K˜ÛÛ›™XÝY	‰ˆ
Ý]KšYÙÙ\‹š\Ý™\ÜÙYÝ]KšYÙÙ\‹œ™\ÜÙYˆÝ]K™Üš\š\Ý™\ÜÙYÝ]K™Üš\œ™\ÜÙYˆX]˜XœÊÝ]K˜^\Ö
HˆŒMHX]˜XœÊÝ]K˜^\ÖJHˆŒMJJNÂˆYˆ
XÝ]™H	‰ˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖØXÝ]™Kš[™KšÝ™\ŠBˆ™]\›ˆXÝ]™Kš[™ÂˆÛÛœÝÝ™\™YHÝ]\Âˆ™š[\Š
Ý]JHOˆÝ]K˜ÛÛ›™XÝY	‰ˆH^•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖÜÝ]Kš[™KšÝ™\ŠBˆœÛÜ

KŠHOˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖØ‹š[™K›\Ý[\˜XÝ[Û“\ÈH•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖØKš[™K›\Ý[\˜XÝ[Û“\ÊVÌNÂˆYˆ
Ý™\™Y
Bˆ™]\›ˆÝ™\™Yš[™Âˆ™]\›ˆÝ]\Ë™š[™

Ý]JHOˆÝ]K˜ÛÛ›™XÝY
OËš[™ÏÈ[ÂŸB™[˜Ý[Ûˆ™\ÛÛ™V•ÙX“˜]šYØ][ÛÛÛ›Û\ŠÝ]\ÊHÂˆÛÛœÝÛÛ›™XÝYHÝ]\Ë™š[\Š
Ý]JHOˆÝ]K˜ÛÛ›™XÝY
NÂˆYˆ
XÛÛ›™XÝY›[™Ý
HÂˆ•ÙXÛÛ›Û\’[œ][[YK›˜]’[™H[Âˆ™]\›ˆ[ÂˆBˆÛÛœÝ^\Ý[™ÈH•ÙXÛÛ›Û\’[œ][[YK›˜]’[™ˆÈÛÛ›™XÝY™š[™

Ý]JHOˆÝ]Kš[™OOH•ÙXÛÛ›Û\’[œ][[YK›˜]’[™
Bˆˆ[ÂˆÛÛœÝ^\Ý[™ÓXYÛš]YHH^\Ý[™ÈÈX]›X^
X]˜XœÊ^\Ý[™Ë˜^\Ö
KX]˜XœÊ^\Ý[™Ë˜^\ÖJJHˆÂˆYˆ
^\Ý[™È	‰ˆ^\Ý[™ÓXYÛš]YHˆŒM
Bˆ™]\›ˆ^\Ý[™ÎÂˆÛÛœÝÝ›Û™Ù\ÝHÛÛ›™XÝYˆœÛXÙJ
BˆœÛÜ

KŠHOˆX]›X^
X]˜XœÊ‹˜^\Ö
KX]˜XœÊ‹˜^\ÖJJHHX]›X^
X]˜XœÊK˜^\Ö
KX]˜XœÊK˜^\ÖJJJVÌHÏÈ[Âˆ•ÙXÛÛ›Û\’[œ][[YK›˜]’[™HÝ›Û™Ù\ÝËš[™ÏÈ[Âˆ™]\›ˆÝ›Û™Ù\ÝÂŸB™[˜Ý[Ûˆ™\ÛÛ™V•ÙX“˜]šYØ][Û’[[
ÛÛ›Û\‹^[Ý][ÙJHÂˆYˆ
^[Ý][ÙHOOH	Ü˜Z[	ÊHÂˆÛÛœÝ˜Z[Ý\H™\ÛÛ™Vœ›ÝÜÙ\•ÙX”˜Z[Ý\
ÛÛ›Û\‹˜^\ÖÛÛ›Û\‹˜^\ÖKÂˆXY›Û™Nˆ—ÕÑP—ÔRSÔÕPÒ×ÑPQ“Ó‘KˆÛZ[˜[˜ÙT˜][Îˆ—ÕÑP—ÔRSÐVT×ÑÓRSSÑKˆJNÂˆ™]\›ˆÂˆ^\Öˆ˜Z[Ý\œÝ\ˆ^\ÖNˆˆÜš^›Û[ÛÛÛÝÛ“\ÎˆÙ]•ÙX”ÝXÚÔÝ\ÛÛÛÝÛ“\Ê˜Z[Ý\œÛÝ\˜ÙU˜[YJKˆ™\XØ[ÛÛÛÝÛ“\Îˆ—ÕÑP—ÔÕPÒ×Ô‘TPUÔÓÕ×ÓTËˆ˜Z[ÛÝ\˜ÙP^\Îˆ˜Z[Ý\œÛÝ\˜ÙP^\Ëˆ˜Z[ÛÝ\˜ÙU˜[YNˆ˜Z[Ý\œÛÝ\˜ÙU˜[YKˆNÂˆBˆ]^\ÖH™\ÛÛ™V”ÝXÚÔÝ\^\ÊÛÛ›Û\‹˜^\Ö—ÕÑP—ÑÔ’QÔÕPÒ×ÑPQ“Ó‘JNÂˆ]^\ÖHH™\ÛÛ™V”ÝXÚÔÝ\^\ÊÛÛ›Û\‹˜^\ÖK—ÕÑP—ÑÔ’QÔÕPÒ×ÑPQ“Ó‘JNÂˆÛÛœÝXYÖHX]˜XœÊÛÛ›Û\‹˜^\Ö
NÂˆÛÛœÝXYÖHHX]˜XœÊÛÛ›Û\‹˜^\ÖJNÂˆYˆ
^\Ö	‰ˆ^\ÖJHÂˆYˆ
XYÖHHXYÖ
ˆ—ÕÑP—ÓU—ÐVT×ÑÓRSSÑJBˆ^\ÖHÂˆ[ÙHYˆ
XYÖHXYÖH
ˆ—ÕÑP—ÓU—ÐVT×ÑÓRSSÑJBˆ^\ÖHHÂˆ[ÙHYˆ
XYÖHHXYÖ
Bˆ^\ÖHÂˆ[ÙBˆ^\ÖHHÂˆBˆ™]\›ˆÂˆ^\Öˆ^\ÖKˆÜš^›Û[ÛÛÛÝÛ“\ÎˆÙ]•ÙX”ÝXÚÔÝ\ÛÛÛÝÛ“\ÊÛÛ›Û\‹˜^\Ö
Kˆ™\XØ[ÛÛÛÝÛ“\ÎˆÙ]•ÙX”ÝXÚÔÝ\ÛÛÛÝÛ“\ÊÛÛ›Û\‹˜^\ÖJKˆ˜Z[ÛÝ\˜ÙP^\Îˆ	Û›Û™IËˆ˜Z[ÛÝ\˜ÙU˜[YNˆˆNÂŸB™[˜Ý[ÛˆÙ]•ÙX”˜Z[›ØÝ\Ò[™^

HÂˆYˆ
\˜Z[
Bˆ™]\›ˆÂˆÛÛœÝX^[™^HX]›X^
˜Z[›[™ÝHJNÂˆÛÛœÝ˜]Õ\™Ù]H[X™\Š˜Z[Ë\™Ù][™^
NÂˆÛÛœÝ˜]Ò[™^H[X™\Š˜Z[Ëš[™^
NÂˆÛÛœÝ˜]ÒÝ™\™YH[X™\ŠÝ™\™Y[™^
NÂˆÛÛœÝ›ØÝ\ÈH[X™\‹š\Ñš[š]J˜]Õ\™Ù]
BˆÈ˜]Õ\™Ù]ˆˆ
[X™\‹š\Ñš[š]J˜]Ò[™^
HÈ˜]Ò[™^ˆ
[X™\‹š\Ñš[š]J˜]ÒÝ™\™Y
HÈ˜]ÒÝ™\™Yˆ
JNÂˆ™]\›ˆ‘QK“X]][Ë˜Û[\
X]œ›Ý[™
›ØÝ\ÊKX^[™^
NÂŸB™[˜Ý[ÛˆÙ]•ÙX”˜Z[›ØÝ\Ò[™^
[™^
HÂˆYˆ
\˜Z[
Bˆ™]\›ŽÂˆÛÛœÝ\™Ù][™^H‘QK“X]][Ë˜Û[\
X]œ›Ý[™
[™^
KX]›X^
˜Z[›[™ÝHJJNÂˆÝ™\™Y[™^H\™Ù][™^ÂˆžHÂˆ˜Z[œÙ][™^
\™Ù][™^
NÂˆBˆØ]ÚÈBˆžHÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
\™Ù][™^
NÂˆBˆØ]ÚÈBŸB™[˜Ý[Ûˆ[Ý™V•ÙX‘ÜšY›ØÝ\ÐžPÛÛ[[Š[JHÂˆYˆ
\˜Z[^[Ý]OOH	ÙÜšY	ÊBˆ™]\›ŽÂˆÛÛœÝÛÛÈHX]›X^
K˜Z[ÜË™ÜšYÛÛÈ
NÂˆÛÛœÝÝ\œ™[HÙ]•ÙX”˜Z[›ØÝ\Ò[™^

NÂˆÛÛœÝ›ÝÈHX]™›ÛÜŠÝ\œ™[ÈÛÛÊNÂˆÛÛœÝ™^HÝ\œ™[
È[NÂˆYˆ
™^™^H˜Z[›[™Ý
Bˆ™]\›ŽÂˆYˆ
X]™›ÛÜŠ™^ÈÛÛÊHOOH›ÝÊBˆ™]\›ŽÂˆÙ]•ÙX”˜Z[›ØÝ\Ò[™^
™^
NÂŸB™[˜Ý[ÛˆÙ]•ÙX‘ÜšY›ÝÒ[™›Ê›ÝËÛÛÊHÂˆÛÛœÝØY™PÛÛÈHX]›X^
KÛÛÈ
NÂˆÛÛœÝ[™ÝHX]›X^
˜Z[Ë›[™ÝÏÈ
NÂˆÛÛœÝÝ\HX]›X^
›ÝÈ
ˆØY™PÛÛÊNÂˆÛÛœÝÛÝ[HX]›X^
X]›Z[ŠØY™PÛÛË[™ÝHÝ\
JNÂˆÛÛœÝš\ÝX[Ù™œÙ]H
ØY™PÛÛÈHÛÝ[
H
ˆNÂˆ™]\›ˆÈÝ\ÛÝ[š\ÝX[Ù™œÙ]NÂŸB™[˜Ý[ÛˆÙ]•ÙX‘ÜšYš\ÝX[ÛÛ[[Š[™^ÛÛÊHÂˆÛÛœÝØY™PÛÛÈHX]›X^
KÛÛÈ
NÂˆÛÛœÝ›ÝÈHX]™›ÛÜŠX]›X^
[™^
HÈØY™PÛÛÊNÂˆÛÛœÝ›ÝÒ[™›ÈHÙ]•ÙX‘ÜšY›ÝÒ[™›Ê›ÝËØY™PÛÛÊNÂˆÛÛœÝØØ[ÛÛ[[ˆHX]›X^
[™^H›ÝÒ[™›ËœÝ\
NÂˆ™]\›ˆ›ÝÒ[™›Ëš\ÝX[Ù™œÙ]
ÈØØ[ÛÛ[[ŽÂŸB™[˜Ý[Ûˆ[Ý™V•ÙX‘ÜšY›ØÝ\ÐžT›ÝÊ[JHÂˆYˆ
\˜Z[^[Ý]OOH	ÙÜšY	ÊBˆ™]\›ŽÂˆÛÛœÝÛÛÈHX]›X^
K˜Z[ÜË™ÜšYÛÛÈ
NÂˆÛÛœÝÝ\œ™[HÙ]•ÙX”˜Z[›ØÝ\Ò[™^

NÂˆÛÛœÝÝ\œ™[›ÝÈHX]™›ÛÜŠÝ\œ™[ÈÛÛÊNÂˆÛÛœÝÝ\œ™[š\ÝX[ÛÛ[[ˆHÙ]•ÙX‘ÜšYš\ÝX[ÛÛ[[ŠÝ\œ™[ÛÛÊNÂˆÛÛœÝX^›ÝÑœ›ÛR][\ÈHX]›X^
X]˜ÙZ[
˜Z[›[™ÝÈÛÛÊHHJNÂˆÛÛœÝX^›ÝÈHX]›X^
X]›Z[Š[X™\ŠØÜ›ÛÝ]K›X^›ÝÈÏÈX^›ÝÑœ›ÛR][\ÊKX^›ÝÑœ›ÛR][\ÊJNÂˆÛÛœÝ™^›ÝÈH‘QK“X]][Ë˜Û[\
Ý\œ™[›ÝÈ
È[KX^›ÝÊNÂˆYˆ
™^›ÝÈOOHÝ\œ™[›ÝÊBˆ™]\›ŽÂˆÛÛœÝ™^›ÝÒ[™›ÈHÙ]•ÙX‘ÜšY›ÝÒ[™›Ê™^›ÝËÛÛÊNÂˆYˆ
[™^›ÝÒ[™›Ë˜ÛÝ[
Bˆ™]\›ŽÂˆ]™\Ý[™^H™^›ÝÒ[™›ËœÝ\Âˆ]™\Ý\Ý[˜ÙHH[X™\‹”ÔÒUU‘WÒS‘’S’UNÂˆ›Üˆ
]HHÈH™^›ÝÒ[™›Ë˜ÛÝ[ÈH
ÏHJHÂˆÛÛœÝØ[™Y]R[™^H™^›ÝÒ[™›ËœÝ\
ÈNÂˆÛÛœÝØ[™Y]Uš\ÝX[ÛÛ[[ˆH™^›ÝÒ[™›Ëš\ÝX[Ù™œÙ]
ÈNÂˆÛÛœÝ\Ý[˜ÙHHX]˜XœÊØ[™Y]Uš\ÝX[ÛÛ[[ˆHÝ\œ™[š\ÝX[ÛÛ[[ŠNÂˆYˆ
\Ý[˜ÙH™\Ý\Ý[˜ÙJHÂˆ™\Ý\Ý[˜ÙHH\Ý[˜ÙNÂˆ™\Ý[™^HØ[™Y]R[™^ÂˆBˆBˆØÜ›ÛÝ]K\™Ù]›ÝÈH™^›ÝÎÂˆØÜ›ÛÝ]K›\ÝØÜ›Û[YHH\™›Ü›X[˜ÙK››ÝÊ
NÂˆžHÂˆ\]UÛÜ›\™Ù]

NÂˆBˆØ]ÚÈBˆÙ]•ÙX”˜Z[›ØÝ\Ò[™^
‘QK“X]][Ë˜Û[\
™\Ý[™^X]›X^
˜Z[›[™ÝHJJJNÂˆžHÂˆÙžœ^TÙ[XÝ

NÂˆBˆØ]ÚÈBŸB™[˜Ý[Ûˆ\Vœ›ÝÜÙ\•ÙX•[XœÝXÚÓ˜]šYØ][ÛŠ^\Ö^\ÖJHÂˆËÈ‹Xœ›ÝÜÙ\‹]ÙXˆÙY\ÈHÙXˆ˜Z[\È™\Ù[][Û‹Ú[œ]ÝÛ™\‹‚ˆËÈ[XœÝXÚÈ˜]šYØ][Ûˆš]™\ÈØ\™˜Z[\™XÝNÈ]™]™\ˆXÝ]˜]\ÈÜ]X[Ø\™˜Z[‹‚ˆËÈÚ[H[ˆ‹Xœ›ÝÜÙ\‹]ÙXˆ[Ù[\ÈÜ[‹H[Ù[ÝÛœÈHÛÛ›Û\ˆ˜]šYØ][Ûˆ]‚ˆYˆ
œ›ÝÜÙ\•ÙX“[Ù[[[YK˜XÝ]™JBˆ™]\›ŽÂˆYˆ
\˜Z[
Bˆ™]\›ŽÂˆYˆ
^[Ý]OOH	ÙÜšY	ÊHÂˆYˆ
^\Ö
Bˆ[Ý™V•ÙX‘ÜšY›ØÝ\ÐžPÛÛ[[Š^\Ö
NÂˆYˆ
^\ÖJBˆ[Ý™V•ÙX‘ÜšY›ØÝ\ÐžT›ÝÊ^\ÖHˆÈHˆLJNÂˆ™]\›ŽÂˆBˆYˆ
X^\Ö
Bˆ™]\›ŽÂˆÛÛœÝÝ\œ™[HÙ]•ÙX”˜Z[›ØÝ\Ò[™^

NÂˆÛÛœÝ™^H‘QK“X]][Ë˜Û[\
Ý\œ™[
È^\ÖX]›X^
˜Z[›[™ÝHJJNÂˆYˆ
™^OOHÝ\œ™[
Bˆ™]\›ŽÂˆÙ]•ÙX”˜Z[›ØÝ\Ò[™^
™^
NÂˆ^T˜Z[ÝÚ\J^\ÖˆÈHˆLJNÂˆžHÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
™^
NÂˆBˆØ]ÚÈBˆžHÂˆÛÛœÝ^\ÈH•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙP^\ÎÂˆÛÛœÝ˜]ÈH•ÙXÛÛ›Û\’[œ][[YK›\Ý˜Z[^\ÎÂˆ•ÙXÛÛ›Û\’[œ][[YK›\Ý˜]šYØ][Û’[[H˜Z[‰ØÝ\œ™[KO‰Û™^N˜^\ÏIØ^\ßNœ˜]ÏJ	Ü˜]ËžÑš^Y
Ê_K	Ü˜]ËžKÑš^Y
Ê_JXÂˆBˆØ]ÚÈBŸB™[˜Ý[ÛˆÙ]•ÙXÛÛ›Û\’Ý™\Š[™
HÂˆ™]\›ˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖÚ[™KšÝ™\ŽÂŸB™[˜Ý[ÛˆÙ]•ÙX’Ý™\”Ù[X[XÊ˜Z[œšYÙK˜^XØ\Ý\ŠHÂˆYˆ
\˜Z[œšYÙJBˆ™]\›ˆ[ÂˆÛÛœÝ[\œÙXÝ[ÛˆH™\ÛÛ™V•ÙXÝ\œÛÜ’[\œÙXÝ[ÛŠ˜Z[œšYÙK˜^XØ\Ý\ŠNÂˆÛÛœÝÚ[H[\œÙXÝ[ÛËœÚ[Ë˜ÛÛ™OËŠ
NÂˆÛÛœÝ\™Ù]H[\œÙXÝ[ÛË›Øš™XÝÏÈ[ÂˆÛÛœÝ[Ü™SY[R]H”ØY™J

HOˆ˜Z[œšYÙKœXÚÓ[Ü™SY[RÝ™\ËŠ˜^XØ\Ý\‹ÈYÛ›Ü™V™[š]ÝÛ™\œÚ\ØÚÎˆYHJHÏÈ[[	Þ‹]ÙX‹\XÚË[Y[IÊNÂˆYˆ
[Ü™SY[R]
Bˆ™]\›ˆÈÚ[™ˆ	ÜÝX›Y[IËØ\™[™^ˆX]›X^
X]œ›Ý[™
[Ü™SY[R]˜Ø\™[™^
JKÙ^NˆÝš[™Ê[Ü™SY[R]šÙ^HÏÈ	ÉÊKX™[ˆÝš[™Ê[Ü™SY[R]›X™[ÏÈ[Ü™SY[R]šÙ^HÏÈ	ÉÊKÚ[\™Ù]NÂˆÛÛœÝØÚÒ]H”ØY™J

HOˆ˜Z[œšYÙKœXÚÑØÚÏËŠ˜^XØ\Ý\‹ÈYÛ›Ü™V™[š]ÝÛ™\œÚ\ØÚÎˆYK\ÜÚ]™NˆYHJHÏÈ[[	Þ‹]ÙX‹\XÚËYØÚÉÊNÂˆYˆ
ØÚÒ]OH[
Bˆ™]\›ˆÈÚ[™ˆ	ÙØÚÉËØ\™[™^ˆX]›X^
X]œ›Ý[™
ØÚÒ]
JKÚ[\™Ù]NÂˆÛÛœÝšY[Ò]H›Ý]HOOH	Ü›Ú™XÝÉÈÈ”ØY™J

HOˆ˜Z[œšYÙKœXÚÕšY[ÔÝ\™˜XÙOËŠ˜^XØ\Ý\ŠHÏÈ[[	Þ‹]ÙX‹\XÚË]šY[ÉÊHˆ[ÂˆYˆ
šY[Ò]OH[
Bˆ™]\›ˆÈÚ[™ˆ	ÝšY[ÉËØ\™[™^ˆX]›X^
X]œ›Ý[™
šY[Ò]
JKÚ[\™Ù]NÂˆÛÛœÝØ\™]H”ØY™J

HOˆ˜Z[œšYÙKœXÚÐØ\™[™[ËŠ˜^XØ\Ý\‹ÈYÛ›Ü™V™[š]ÝÛ™\œÚ\ØÚÎˆYHJHÏÈ[[	Þ‹]ÙX‹\XÚËXØ\™\[™[\Ù[X[XË[Û›IÊNÂˆYˆ
Ø\™]OH[
Bˆ™]\›ˆÈÚ[™ˆ	ØØ\™	ËØ\™[™^ˆX]›X^
X]œ›Ý[™
Ø\™]
JKÚ[\™Ù]NÂˆ™]\›ˆ[ÂŸB™[˜Ý[ÛˆÝ™\”Ù[X[XÕÔ˜Z[]
Ý™\ŠHÂˆYˆ
ZÝ™\ŠBˆ™]\›ˆ[ÂˆYˆ
Ý™\‹šÚ[™OOH	ÜÝX›Y[IÊBˆ™]\›ˆÈÚ[™ˆ	ÜÝX›Y[IËØ\™[™^ˆÝ™\‹˜Ø\™[™^YˆÝ™\‹šÙ^HÏÈ	ÉËX™[ˆÝ™\‹›X™[ÏÈÝ™\‹šÙ^HÏÈ	ÉÈNÂˆ™]\›ˆÈÚ[™ˆÝ™\‹šÚ[™Ø\™[™^ˆÝ™\‹˜Ø\™[™^NÂŸB™[˜Ý[Ûˆ™XÛÜ™œ›ÝÜÙ\•ÙX”Ù[X[XÐXÝ[ÛŠXÝ[ÛŠHÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÙ[X[XÐXÝ[ÛˆHXÝ[ÛŽÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÙ[X[XÐXÝ[Û]H


HOˆÈžHÂˆ™]\›ˆ\™›Ü›X[˜ÙK››ÝÊ
NÂˆBˆØ]ÚÂˆ™]\›ˆ]K››ÝÊ
NÂˆHJJ
NÂˆYˆ
œ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÚ[\•˜XÙJHÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÚ[\•˜XÙKœÙ[X[XÐXÝ[Û‘\Ü]ÚYHXÝ[ÛŽÂˆBŸB™[˜Ý[ÛˆšYÙÙ\–•ÙX’Ý™\”Ù[XÝ[ÛŠ˜Z[œšYÙKÝ™\ŠHÂˆYˆ
\˜Z[œšYÙHZÝ™\ŠBˆ™]\›ŽÂˆYˆ
Ý™\‹šÚ[™OOH	ÜÝX›Y[IÊHÂˆ™XÛÜ™œ›ÝÜÙ\•ÙX”Ù[X[XÐXÝ[ÛŠÝX›Y[N‰ÚÝ™\‹šÙ^HÏÈ	ÉßX
NÂˆXÝ]˜]V“[Ü™SY[T›Ý]PXÝ[ÛŠ˜Z[œšYÙKÈÙ^NˆÝš[™ÊÝ™\‹šÙ^HÏÈ	ÉÊKX™[ˆÝš[™ÊÝ™\‹›X™[ÏÈÝ™\‹šÙ^HÏÈ	ÉÊKØ\™[™^ˆÝ™\‹˜Ø\™[™^K	ØÛÛ›Û\‰ÊNÂˆ™]\›ŽÂˆBˆYˆ
Ý™\‹šÚ[™OOH	ÙØÚÉÊHÂˆ™XÛÜ™œ›ÝÜÙ\•ÙX”Ù[X[XÐXÝ[ÛŠØÚÎ‰ÚÝ™\‹˜Ø\™[™^X
NÂˆXÝ]˜]V‘ØÚÔ›Ý]PXÝ[ÛŠ˜Z[œšYÙKÝ™\‹˜Ø\™[™^	ØÛÛ›Û\‰ÊNÂˆ™]\›ŽÂˆBˆYˆ
Ý™\‹šÚ[™OOH	ÝšY[ÉÊHÂˆ™XÛÜ™œ›ÝÜÙ\•ÙX”Ù[X[XÐXÝ[ÛŠšY[Î‰ÚÝ™\‹˜Ø\™[™^X
NÂˆXÝ]˜]V•šY[Ô›Ý]PXÝ[ÛŠÝ™\‹˜Ø\™[™^	ØÛÛ›Û\‰ÊNÂˆ™]\›ŽÂˆBˆ™XÛÜ™œ›ÝÜÙ\•ÙX”Ù[X[XÐXÝ[ÛŠØ\™‰ÚÝ™\‹˜Ø\™[™^X
NÂˆXÝ]˜]VØ\™›Ý]PXÝ[ÛŠ˜Z[œšYÙKÝ™\‹˜Ø\™[™^	ØÛÛ›Û\‰ÊNÂŸB‹ËÈOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOB‹ËÈ‹Xœ›ÝÜÙ\‹]ÙXˆÓHÚ[\ˆ˜[˜XÚÂ‹ËÈKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKB‹ËÈ]Y\Ý	ÜÈ›]
›Û‹Z[[Y\œÚ]™JHœ›ÝÜÙ\ˆ\ÝX[H^ÜÙ\ÈÛÛ›Û\ˆ˜^KÜÙ[XÝ\Â‹ËÈœ›ÝÜÙ\ˆÚ[\‹ØÛXÚÈ]™[Ëˆ\ÈÓHÚ[\ˆ]\ÈHš[X\žB‹ËÈ‹Xœ›ÝÜÙ\‹]ÙXˆ]Y\Ý˜^KÜÙ[XÝ][™Ù\È›Ý™\]Z\™HÙ[™\šXÈ›Y]ÛÝ‹ËÈØ[Y\YÝ\ÜˆYˆÝšXÝ]Y\ÝÒQ›Þ\ÝXÚÈ^\È\™H[ÛÈ^ÜÙYžHB‹ËÈœ›ÝÜÙ\ˆÝ\™˜XÙKH^\Ý[™ÈÛÛ›Û\ˆ[[YHX^H\ÙH[H›Üˆ[XœÝXÚÂ‹ËÈ˜]šYØ][Û‹]Ú[\‹ØÛXÚÈ™[XZ[œÈ˜[YÚ]Ý]^\Ë‚‹ËÈ
[[YHÝ]H\ÈXÛ\™YX\›Y\ˆ™X\ˆ•ÙXÛÛ›Û\’[œ][[YKŠB‹ËÈOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOB™[˜Ý[Ûˆ™XÛÜ™œ›ÝÜÙ\”Ú[\•˜XÙJ]™[[YÚX›KÚ][”™[™\™\‹™Z™XÝY™X\ÛÛˆH[
HÂˆYˆ
Z\Öœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÑ[˜X›Y

JBˆ™]\›ŽÂˆÛÛœÝ\™Ù]H]™[\™Ù]ÂˆÛÛœÝ˜XÙHHÂˆ\Nˆ]™[\Kˆ›Ý]NˆÝš[™Ê›Ý]H	ÚÛYIÊKˆ[ÙNˆ


HOˆÈžHÂˆ™]\›ˆÝš[™Ê“[ÙQØ]K™Ù][ÙJ
JNÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
Kˆ\™Ù]YÎˆ\™Ù]ËYÓ˜[YHÏÈ[ˆ\™Ù]Yˆ\™Ù]ËšYÏÈ[ˆ\™Ù]Û\ÜÎˆ\[Ùˆ\™Ù]Ë˜Û\ÜÓ˜[YHOOH	ÜÝš[™ÉÈÈ\™Ù]˜Û\ÜÓ˜[YHˆ[ˆ[YÚX›KˆÚ][”™[™\™\‹ˆØ]P[ÝÙYˆ


HOˆÈžHÂˆ™]\›ˆÚÝ[[ÝÖœ›ÝÜÙ\ÛÛ›Û\’[œ]

NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
KˆY\\]XÚYˆH^•ÙX‘ÛTÚ[\”[[YKš[œÝ[YˆÙ[X[XÒÝ™\‘›Ý[™ˆH^•ÙX‘ÛTÚ[\”[[YKšÝ™\‹ˆÙ[X[XÐXÝ[Û‘\Ü]ÚYˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÙ[X[XÐXÝ[Û‹ˆÚ[\•\NˆÝš[™Ê]™[ËœÚ[\•\HÏÈ	ÉÊH[ˆ™Z™XÝY™X\ÛÛ‹ˆY]T]Y\Ý]šY[˜ÙNˆ


HOˆÈžHÂˆ™]\›ˆ\Ñ^XÚ]œ›ÝÜÙ\’Y[[YQ]šY[˜ÙJ
NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
Kˆ[Y\Ý[\ˆ


HOˆÈžHÂˆ™]\›ˆ\™›Ü›X[˜ÙK››ÝÊ
NÂˆBˆØ]ÚÂˆ™]\›ˆ]K››ÝÊ
NÂˆHJJ
KˆNÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÚ[\•˜XÙHH˜XÙNÂŸB™[˜Ý[ÛˆÚÝ[^ÛYVœ›ÝÜÙ\•ÙX”Ú[\•\™Ù]
\™Ù]
HÂˆYˆ
]\™Ù]
Bˆ™]\›ˆ˜[ÙNÂˆžHÂˆÛÛœÝ[H\™Ù]ÂˆËÈ™X[ÓHÛÛ›ÛËÛ[Ù[È]\ÝÙY\ÝÛ™\œÚ\ˆ›ÙKÚ[ÜÚ[™]\™Ù]È\™BˆËÈ[ÝÙY™XØ]\ÙH]Y\Ýœ›ÝÜÙ\ˆÛÛ[[Û›H[Z]ÈÛÛ›Û\ˆ˜^\È›ÝYÚ[K‚ˆYˆ
[OOHØÝ[Y[˜›ÙH[OOHØÝ[Y[™ØÝ[Y[[[Y[[OOH™[™\™\Ë™ÛQ[[Y[
Bˆ™]\›ˆ˜[ÙNÂˆYˆ
[˜ÛÜÙ\ÝËŠ	ÖÙ]KZ˜[[ÜË^‹Xœ›ÝÜÙ\‹[[Ù[H™^\šY[˜ÙK[[ÙH—IÊJBˆ™]\›ˆYNÂˆYˆ
ZUØ[Ñ]™[
[
JBˆ™]\›ˆYNÂˆÛÛœÝ[\˜XÝ]™HH[˜ÛÜÙ\ÝËŠ	Ø]Û‹K[œ]^\™XKÙ[XÝÜ›ÛOH˜]Ûˆ—KÜ›ÛOH™X[ÙÈ—KÙ]KZ˜[[ÜË]ZOHŒH—IÊNÂˆYˆ
Z[\˜XÝ]™JBˆ™]\›ˆ˜[ÙNÂˆÛÛœÝÜÈHÙ]ÛÛ\]YÝ[J[\˜XÝ]™JNÂˆYˆ
ÜË™\Ü^HOOH	Û›Û™IÈÜËš\ÚXš[]HOOH	ÚY[‰ÈÜËœÚ[\‘]™[ÈOOH	Û›Û™IÊBˆ™]\›ˆ˜[ÙNÂˆYˆ
[X™\ŠÜË›ÜXÚ]H	ÌIÊHHŒJBˆ™]\›ˆ˜[ÙNÂˆ™]\›ˆYNÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆBŸB™[˜Ý[Ûˆ\Ö•ÙX‘ÛTÚ[\‘[YÚX›Q]™[
]™[Ý\™˜XÙTÚ[
HÂˆYˆ
Z\Öœ›ÝÜÙ\•ÙX”[[YS[ÙJ
HÙ]˜[SÔÐXÝ]™TÝ\™˜XÙS[ÙJ
HOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÊHÂˆ™XÛÜ™œ›ÝÜÙ\”Ú[\•˜XÙJ]™[˜[ÙK˜[ÙK	ÜÝ\™˜XÙK[[ÙK[›Ý^‹Xœ›ÝÜÙ\‹]ÙX‰ÊNÂˆ™]\›ˆ˜[ÙNÂˆBˆYˆ
\™[™\™\Ë™ÛQ[[Y[
HÂˆ™XÛÜ™œ›ÝÜÙ\”Ú[\•˜XÙJ]™[˜[ÙK˜[ÙK	Ü™[™\™\‹[Z\ÜÚ[™ÉÊNÂˆ™]\›ˆ˜[ÙNÂˆBˆÛÛœÝ\™Ù]H]™[\™Ù]ÂˆYˆ
]\™Ù]
HÂˆ™XÛÜ™œ›ÝÜÙ\”Ú[\•˜XÙJ]™[˜[ÙK˜[ÙK	Ý\™Ù][Z\ÜÚ[™ÉÊNÂˆ™]\›ˆ˜[ÙNÂˆBˆYˆ
Z\Öœ›ÝÜÙ\•ÙXÛÛ›Û\”Ú[\•\J]™[
JHÂˆžHÂˆ]™[œ™]™[Y˜][

NÂˆBˆØ]ÚÈBˆÛX\–•ÙX‘ÛTÚ[\‘˜[˜XÚÔÝ]J
NÂˆ™XÛÜ™œ›ÝÜÙ\”Ú[\•˜XÙJ]™[˜[ÙK˜[ÙK	Û›Û‹\]Y\ÝXœ›ÝÜÙ\‹XÛÛ›Û\‹\Ú[\‹\™Z™XÝY	ÊNÂˆ™]\›ˆ˜[ÙNÂˆBˆÛÛœÝÚ][”™[™\™\ˆHH\Ý\™˜XÙTÚ[Ëš[œÚYT™[™\™\ŽÂˆYˆ
ÚÝ[^ÛYVœ›ÝÜÙ\•ÙX”Ú[\•\™Ù]
\™Ù]
JHÂˆÛX\–•ÙX‘ÛTÚ[\‘˜[˜XÚÔÝ]J
NÂˆ™XÛÜ™œ›ÝÜÙ\”Ú[\•˜XÙJ]™[˜[ÙKÚ][”™[™\™\‹	Ü™X[YÛK]ZK[Ü‹[[Ù[]\™Ù]	ÊNÂˆ™]\›ˆ˜[ÙNÂˆBˆÛÛœÝ[YÚX›HHH\Ý\™˜XÙTÚ[	‰ˆÚ][”™[™\™\ŽÂˆËÈ\ÜÈŽKŒÎŒÍŽˆÛÛÜ™[˜]KZ[‹XØ[˜\ÈYZ\ÜÚ[Û‹ˆÈ›Ý™\]Z\™H\™Ù]OOBˆËÈ™[™\™\‹™ÛQ[[Y[™XØ]\ÙHY]H]Y\Ýœ›ÝÜÙ\ˆX^H™]\™Ù]ÛÛ›Û\ˆ˜^\ÂˆËÈÈ›ÙKÚ[Ý˜[œÜ\™[Ú[›Ù\ÈÚ[HH˜^HÚ[\ÈÝ[ÛˆØ[˜\Ë‚ˆ™XÛÜ™œ›ÝÜÙ\”Ú[\•˜XÙJ]™[[YÚX›KÚ][”™[™\™\‹[YÚX›HÈ[ˆ	ÛÝ]ÚYK\™[™\™\‹XØ[˜\ËXÛÛÜ™[˜]\ÉÊNÂˆ™]\›ˆ[YÚX›NÂŸB™[˜Ý[ÛˆÝ[[X\š^™Vœ›ÝÜÙ\‘[[Y[
[
HÂˆYˆ
Y[
Bˆ™]\›ˆ	Û[	ÎÂˆÛÛœÝYÈHÝš[™Ê[YÓ˜[YHÏÈ[››ÙS˜[YHÏÈ	Ù[[Y[	ÊKÓÝÙ\Ø\ÙJ
NÂˆÛÛœÝYHÝš[™Ê[šYÏÈ	ÉÊKš[J
NÂˆÛÛœÝÛ\ÜÈH\[Ùˆ[˜Û\ÜÓ˜[YHOOH	ÜÝš[™ÉÂˆÈÝš[™Ê[˜Û\ÜÓ˜[YJKš[J
Kœ™\XÙJ×ÊËÙË	Ë‰ÊBˆˆ	ÉÎÂˆ™]\›ˆ	ÝYßIÚYÈ	ÈÉÈ
ÈYˆ	ÉßIÚÛ\ÜÈÈ	Ë‰È
ÈÛ\ÜËœÛXÙJ
Hˆ	ÉßXÂŸB˜ÛÛœÝ•ÙX‘ÛTÚ[\”Ý\™˜XÙTÚ[ØÜ˜]ÚHÂˆÛY[ˆˆÛY[Nˆˆ™[™\™\”™XÝˆ[ˆØØ[ˆˆØØ[Nˆˆ™Öˆˆ™ÖNˆˆ[œÚYT™[™\™\Žˆ˜[ÙKˆ\™Ù][[Y[ˆ[ŸNÂ™[˜Ý[Ûˆ™\ÛÛ™Vœ›ÝÜÙ\•ÙX”Ý\™˜XÙTÚ[
]™[
HÂˆYˆ
\™[™\™\Ë™ÛQ[[Y[
Bˆ™]\›ˆ[ÂˆÛÛœÝ™XÝHÙ]™[™\™\”™XÝ

NÂˆÛÛœÝÚYH[X™\Š™XÝÚY
HÂˆÛÛœÝZYÚH[X™\Š™XÝšZYÚ
HÂˆYˆ
ÚYHZYÚH
Bˆ™]\›ˆ[ÂˆÛÛœÝÛY[H[X™\Š]™[˜ÛY[
NÂˆÛÛœÝÛY[HH[X™\Š]™[˜ÛY[JNÂˆYˆ
S[X™\‹š\Ñš[š]JÛY[
HS[X™\‹š\Ñš[š]JÛY[JJBˆ™]\›ˆ[ÂˆÛÛœÝ[œÚYT™[™\™\ˆHÛY[H™XÝ›Y	‰ˆÛY[H™XÝœšYÚ	‰‚ˆÛY[HH™XÝÜ	‰ˆÛY[HH™XÝ˜›ÝÛNÂˆYˆ
Z[œÚYT™[™\™\ŠBˆ™]\›ˆ[ÂˆÛÛœÝÚ[H•ÙX‘ÛTÚ[\”Ý\™˜XÙTÚ[ØÜ˜]ÚÂˆÚ[˜ÛY[HÛY[ÂˆÚ[˜ÛY[HHÛY[NÂˆÚ[œ™[™\™\”™XÝH™XÝÂˆÚ[›ØØ[HÛY[H™XÝ›YÂˆÚ[›ØØ[HHÛY[HH™XÝÜÂˆÚ[›™ÖH
Ú[›ØØ[ÈÚY
H
ˆˆHNÂˆÚ[›™ÖHHJ
Ú[›ØØ[HÈZYÚ
H
ˆˆHJNÂˆÚ[š[œÚYT™[™\™\ˆHYNÂˆÚ[\™Ù][[Y[H]™[\™Ù][œÝ[˜Ù[Ùˆ[[Y[È]™[\™Ù]ˆ[Âˆ™]\›ˆÚ[ÂŸB™[˜Ý[ÛˆØ\\™Vœ›ÝÜÙ\•ÙX”Ú[\‘XYÛ›ÜÝXÜÊ]™[Ý\™˜XÙTÚ[
HÂˆYˆ
Z\Öœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÑ[˜X›Y

JBˆ™]\›ŽÂˆÛÛœÝÚYH[X™\ŠÝ\™˜XÙTÚ[œ™[™\™\”™XÝËÚY
HNÂˆÛÛœÝZYÚH[X™\ŠÝ\™˜XÙTÚ[œ™[™\™\”™XÝËšZYÚ
HNÂˆÛÛœÝÚ[•ÈHÚ[™ÝËš[›™\•ÚYØÝ[Y[™ØÝ[Y[[[Y[˜ÛY[ÚYÚYÂˆÛÛœÝÚ[’HÚ[™ÝËš[›™\’ZYÚØÝ[Y[™ØÝ[Y[[[Y[˜ÛY[ZYÚZYÚÂˆ]ÝXÚÈH×NÂˆžHÂˆÝXÚÈHØÝ[Y[™[[Y[Ñœ›ÛTÚ[
Ý\™˜XÙTÚ[˜ÛY[Ý\™˜XÙTÚ[˜ÛY[JKœÛXÙJ
K›X\

[
HOˆÝ[[X\š^™Vœ›ÝÜÙ\‘[[Y[
[
JNÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝË—×ÒSSÔ×Ö—Ð”“ÕÔÑT—ÕÑP—ÓTÕÔÒS•T—ÕPÑW×ÈHÂˆ\Nˆ]™[\Kˆ›Ý]NˆÝš[™Ê›Ý]H	ÚÛYIÊKˆ[ÙNˆ


HOˆÈžHÂˆ™]\›ˆÝš[™Ê“[ÙQØ]K™Ù][ÙJ
JNÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
KˆÛY[ˆÝ\™˜XÙTÚ[˜ÛY[ˆÛY[NˆÝ\™˜XÙTÚ[˜ÛY[Kˆ™[™\™\”™XÝˆÂˆYˆÝ\™˜XÙTÚ[œ™[™\™\”™XÝ›YˆÜˆÝ\™˜XÙTÚ[œ™[™\™\”™XÝÜˆÚYˆÝ\™˜XÙTÚ[œ™[™\™\”™XÝÚYˆZYÚˆÝ\™˜XÙTÚ[œ™[™\™\”™XÝšZYÚˆšYÚˆÝ\™˜XÙTÚ[œ™[™\™\”™XÝœšYÚˆ›ÝÛNˆÝ\™˜XÙTÚ[œ™[™\™\”™XÝ˜›ÝÛKˆKˆØØ[ˆÝ\™˜XÙTÚ[›ØØ[ˆØØ[NˆÝ\™˜XÙTÚ[›ØØ[Kˆ™ÖˆÝ\™˜XÙTÚ[›™Öˆ™ÖNˆÝ\™˜XÙTÚ[›™ÖKˆÛÚ[™ÝÓ™Öˆ
Ý\™˜XÙTÚ[˜ÛY[ÈÚ[•ÊH
ˆˆHKˆÛÚ[™ÝÓ™ÖNˆJ
Ý\™˜XÙTÚ[˜ÛY[HÈÚ[’
H
ˆˆHJKˆ\™Ù]ˆÝ[[X\š^™Vœ›ÝÜÙ\‘[[Y[
Ý\™˜XÙTÚ[\™Ù][[Y[
Kˆ[[Y[ÝXÚÎˆÝXÚËˆ[Y\Ý[\ˆ


HOˆÈžHÂˆ™]\›ˆ\™›Ü›X[˜ÙK››ÝÊ
NÂˆBˆØ]ÚÂˆ™]\›ˆ]K››ÝÊ
NÂˆHJJ
KˆNÂˆBˆØ]ÚÈBŸB™[˜Ý[Ûˆ\]V•ÙX‘ÛTÚ[\“‘Ê]™[Ý\™˜XÙTÚ[
HÂˆYˆ
\Ý\™˜XÙTÚ[
Bˆ™]\›ˆ˜[ÙNÂˆ•ÙX‘ÛTÚ[\”[[YK›™ËœÙ]
Ý\™˜XÙTÚ[›™ÖÝ\™˜XÙTÚ[›™ÖJNÂˆØ\\™Vœ›ÝÜÙ\•ÙX”Ú[\‘XYÛ›ÜÝXÜÊ]™[Ý\™˜XÙTÚ[
NÂˆ™]\›ˆYNÂŸB˜ÛÛœÝ•ÙX‘ÛTÚ[\”›ØÙ\ÜÙY]™[ÈH™]ÈÙXZÔÙ]

NÂ™[˜Ý[ÛˆÛZ[V•ÙX‘ÛTÚ[\‘]™[
]™[
HÂˆYˆ
Y]™[
\[Ùˆ]™[OOH	ÛØš™XÝ	È	‰ˆ\[Ùˆ]™[OOH	Ù[˜Ý[Û‰ÊJBˆ™]\›ˆYNÂˆYˆ
•ÙX‘ÛTÚ[\”›ØÙ\ÜÙY]™[Ëš\Ê]™[
JBˆ™]\›ˆ˜[ÙNÂˆ•ÙX‘ÛTÚ[\”›ØÙ\ÜÙY]™[Ë˜Y
]™[
NÂˆ™]\›ˆYNÂŸB™[˜Ý[Ûˆ[œÝ[•ÙX‘ÛTÚ[\‘˜[˜XÚÊ
HÂˆYˆ
Z\Öœ›ÝÜÙ\•ÙX”[[YS[ÙJ
HÙ]˜[SÔÐXÝ]™TÝ\™˜XÙS[ÙJ
HOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÊBˆ™]\›ŽÂˆYˆ
•ÙX‘ÛTÚ[\”[[YKš[œÝ[Y
Bˆ™]\›ŽÂˆ•ÙX‘ÛTÚ[\”[[YKš[œÝ[YHYNÂˆÛÛœÝÛ”Ú[\“[Ý™HH
]™[
HOˆÂˆYˆ
XÛZ[V•ÙX‘ÛTÚ[\‘]™[
]™[
JBˆ™]\›ŽÂˆYˆ
^•ÙXÛÛ›Û\’[œ][[YK™[˜X›Y
Bˆ™]\›ŽÂˆYˆ
\ÚÝ[[ÝÖœ›ÝÜÙ\ÛÛ›Û\’[œ]

JBˆ™]\›ŽÂˆÛÛœÝÝ\™˜XÙTÚ[H™\ÛÛ™Vœ›ÝÜÙ\•ÙX”Ý\™˜XÙTÚ[
]™[
NÂˆYˆ
Z\Ö•ÙX‘ÛTÚ[\‘[YÚX›Q]™[
]™[Ý\™˜XÙTÚ[
JBˆ™]\›ŽÂˆYˆ
]\]V•ÙX‘ÛTÚ[\“‘Ê]™[Ý\™˜XÙTÚ[
JBˆ™]\›ŽÂˆ•ÙX‘ÛTÚ[\”[[YK˜XÝ]™HHYNÂˆ•ÙX‘ÛTÚ[\”[[YK›\Ý[\˜XÝ[Û“\ÈH\™›Ü›X[˜ÙK››ÝÊ
NÂˆNÂˆÛÛœÝÛ”Ú[\‘ÝÛˆH
]™[
HOˆÂˆYˆ
XÛZ[V•ÙX‘ÛTÚ[\‘]™[
]™[
JBˆ™]\›ŽÂˆYˆ
^•ÙXÛÛ›Û\’[œ][[YK™[˜X›Y
Bˆ™]\›ŽÂˆYˆ
\ÚÝ[[ÝÖœ›ÝÜÙ\ÛÛ›Û\’[œ]

JBˆ™]\›ŽÂˆÛÛœÝÝ\™˜XÙTÚ[H™\ÛÛ™Vœ›ÝÜÙ\•ÙX”Ý\™˜XÙTÚ[
]™[
NÂˆYˆ
Z\Ö•ÙX‘ÛTÚ[\‘[YÚX›Q]™[
]™[Ý\™˜XÙTÚ[
JBˆ™]\›ŽÂˆYˆ
]\]V•ÙX‘ÛTÚ[\“‘Ê]™[Ý\™˜XÙTÚ[
JBˆ™]\›ŽÂˆ•ÙX‘ÛTÚ[\”[[YK˜XÝ]™HHYNÂˆ•ÙX‘ÛTÚ[\”[[YKœ™\ÜÙYHYNÂˆ•ÙX‘ÛTÚ[\”[[YKš\Ý™\ÜÙYHYNÂˆ•ÙX‘ÛTÚ[\”[[YK›\Ý[\˜XÝ[Û“\ÈH\™›Ü›X[˜ÙK››ÝÊ
NÂˆNÂˆÛÛœÝÛ”Ú[\•\H
]™[
HOˆÂˆYˆ
XÛZ[V•ÙX‘ÛTÚ[\‘]™[
]™[
JBˆ™]\›ŽÂˆËÈÈ›ÝÛX\ˆ\Ý™\ÜÙY\™Kˆ˜\Ý]Y\Ý˜^HÛXÚÜÈØ[ˆÛÛ\]H™]ÙY[‚ˆËÈ[š[X][Ûˆœ˜[Y\ÎÈÛ•ÙX‘ÛTÚ[\‘˜[˜XÚÈ\ÈHÛÛœÝ[Y\ˆ]ÛX\œÂˆËÈHš\Ú[™ÈYÙHY\ˆ]\ÈXÝX[HÝX›Z]YÝ™\‹ÜÙ[XÝ‚ˆ•ÙX‘ÛTÚ[\”[[YKœ™\ÜÙYH˜[ÙNÂˆNÂˆÛÛœÝÛ”Ú[\Ø[˜Ù[H
]™[
HOˆÂˆYˆ
XÛZ[V•ÙX‘ÛTÚ[\‘]™[
]™[
JBˆ™]\›ŽÂˆ•ÙX‘ÛTÚ[\”[[YKœ™\ÜÙYH˜[ÙNÂˆ•ÙX‘ÛTÚ[\”[[YKš\Ý™\ÜÙYH˜[ÙNÂˆ•ÙX‘ÛTÚ[\”[[YK˜XÝ]™HH˜[ÙNÂˆNÂˆËÈ\ÜÈŽKŒÎŒÍŽˆ[œÝ[›Ý™[™\™\ˆ[™ØÝ[Y[XØ\\™H\Ý[™\œÈ›Ü‚ˆËÈ‹Xœ›ÝÜÙ\‹]ÙX‹ˆH[YÚXš[]HØ]H\ÈÛÛÜ™[˜]KZ[‹XØ[˜\È
È™X[ÓHRBˆËÈ^Û\Ú[Û‹ÛÈØÝ[Y[Ø\\™H›ÈÛ™Ù\ˆÜ™X]\ÈÚÜÝ›Û™\Ë]]Ù\ÂˆËÈ™XÛÝ™\ˆ]Y\Ýœ›ÝÜÙ\ˆ]™[È™]\™Ù]YÈ›ÙKÚ[Ý˜[œÜ\™[Ú[›Ù\Ë‚ˆžHÂˆ™[™\™\‹™ÛQ[[Y[˜Y]™[\Ý[™\Š	ÜÚ[\›[Ý™IËÛ”Ú[\“[Ý™KÈ\ÜÚ]™NˆYHJNÂˆ™[™\™\‹™ÛQ[[Y[˜Y]™[\Ý[™\Š	ÜÚ[\™ÝÛ‰ËÛ”Ú[\‘ÝÛ‹È\ÜÚ]™NˆYHJNÂˆ™[™\™\‹™ÛQ[[Y[˜Y]™[\Ý[™\Š	ÜÚ[\\	ËÛ”Ú[\•\È\ÜÚ]™NˆYHJNÂˆ™[™\™\‹™ÛQ[[Y[˜Y]™[\Ý[™\Š	ÜÚ[\˜Ø[˜Ù[	ËÛ”Ú[\Ø[˜Ù[È\ÜÚ]™NˆYHJNÂˆØÝ[Y[˜Y]™[\Ý[™\Š	ÜÚ[\›[Ý™IËÛ”Ú[\“[Ý™KÈ\ÜÚ]™NˆYKØ\\™NˆYHJNÂˆØÝ[Y[˜Y]™[\Ý[™\Š	ÜÚ[\™ÝÛ‰ËÛ”Ú[\‘ÝÛ‹È\ÜÚ]™NˆYKØ\\™NˆYHJNÂˆØÝ[Y[˜Y]™[\Ý[™\Š	ÜÚ[\\	ËÛ”Ú[\•\È\ÜÚ]™NˆYKØ\\™NˆYHJNÂˆØÝ[Y[˜Y]™[\Ý[™\Š	ÜÚ[\˜Ø[˜Ù[	ËÛ”Ú[\Ø[˜Ù[È\ÜÚ]™NˆYKØ\\™NˆYHJNÂˆBˆØ]ÚÈBŸB™[˜Ý[ÛˆÛX\–•ÙX‘ÛTÚ[\‘˜[˜XÚÔÝ]J
HÂˆ•ÙX‘ÛTÚ[\”[[YK˜XÝ]™HH˜[ÙNÂˆ•ÙX‘ÛTÚ[\”[[YKœ™\ÜÙYH˜[ÙNÂˆ•ÙX‘ÛTÚ[\”[[YKš\Ý™\ÜÙYH˜[ÙNÂˆ•ÙX‘ÛTÚ[\”[[YKšÝ™\ˆH[ÂŸB‹ÊŠ‚ˆ
ˆ[ˆHÓK\Ú[\‹Yš]™[ˆÝ™\‹ÜÙ[XÝ˜[˜XÚËˆ™]\›œÈYHYˆBˆ
ˆ]Y\Ýœ›ÝÜÙ\ˆÚ[\‹Ü˜^H][™Y\ÈÛÞXÛNÈ˜[ÙHY‚ˆ
ˆH˜[˜XÚÈ\È›Ý[™ÈÈÈ
›È™XÙ[Ú[\ˆXÝ]š]JK‚ˆ
‹Â™[˜Ý[ÛˆÛ•ÙX‘ÛTÚ[\‘˜[˜XÚÊ›ÝÊHÂˆYˆ
Z\Öœ›ÝÜÙ\•ÙX”[[YS[ÙJ
HÙ]˜[SÔÐXÝ]™TÝ\™˜XÙS[ÙJ
HOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÊHÂˆÛX\–•ÙX‘ÛTÚ[\‘˜[˜XÚÔÝ]J
NÂˆ™]\›ˆ˜[ÙNÂˆBˆ[œÝ[•ÙX‘ÛTÚ[\‘˜[˜XÚÊ
NÂˆYˆ
œ›ÝÜÙ\•ÙX“[Ù[[[YK˜XÝ]™JHÂˆÛX\–•ÙX‘ÛTÚ[\‘˜[˜XÚÔÝ]J
NÂˆ™]\›ˆ˜[ÙNÂˆBˆYˆ
^•ÙX‘ÛTÚ[\”[[YK˜XÝ]™JBˆ™]\›ˆ˜[ÙNÂˆËÈXØ^HXÝ]š]HYˆ›È™XÙ[Ú[\ˆ[\˜XÝ[Û‚ˆÛÛœÝYS\ÈH›ÝÈH•ÙX‘ÛTÚ[\”[[YK›\Ý[\˜XÝ[Û“\ÎÂˆYˆ
YS\ÈˆL
HÂˆÛX\–•ÙX‘ÛTÚ[\‘˜[˜XÚÔÝ]J
NÂˆ\V•ÙX’Ý™\”\š]JÙ]”˜Z[œšYÙJ
K[
NÂˆ™]\›ˆ˜[ÙNÂˆBˆÛÛœÝ˜Z[œšYÙHHÙ]”˜Z[œšYÙJ
NÂˆ•ÙX‘ÛTÚ[\”[[YKœ˜^XØ\Ý\‹œÙ]œ›ÛPØ[Y\˜J•ÙX‘ÛTÚ[\”[[YK›™ËØ[Y\˜JNÂˆÛÛœÝ˜]ÒÝ™\ˆH˜Z[œšYÙHÈÙ]•ÙX’Ý™\”Ù[X[XÊ˜Z[œšYÙK•ÙX‘ÛTÚ[\”[[YKœ˜^XØ\Ý\ŠHˆ[ÂˆÛÛœÝÝ™\ˆH™\ÛÛ™V•ÙXY™™\™YÝ™\Š˜]ÒÝ™\‹›ÝË	ÙÛK\Ú[\‰ÊNÂˆ•ÙX‘ÛTÚ[\”[[YKšÝ™\ˆHÝ™\ŽÂˆËÈZ\œ›ÜˆHÝ™\ˆ[ÈH[[YHÛÈH™\ÝÙˆHÞ\Ý[HÙY\ÈBˆËÈÛÛœÚ\Ý[Ý™\ˆÝ]H™YØ\™\ÜÈÙˆÚXÚ[œ]]›ÙXÙY]‚ˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\ˆHÝ™\ŽÂˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\’[™H[ÈËÈÓHÚ[\ˆ\È›È[™Y™\ÜÂˆ\V•ÙX’Ý™\”\š]J˜Z[œšYÙKÝ™\”Ù[X[XÕÔ˜Z[]
Ý™\ŠK—ÕÑP—ÒÕ‘T—Ñ“ÔÑWÕ’TÕPSÔT’UWÑ“Ô—ÐÓÓ•“ÓT—ÔVJNÂˆÝX›Z]œ›ÝÜÙ\Ý\œÛÜ’[œ]œ›ÛRÝ™\Š˜Z[œšYÙK•ÙX‘ÛTÚ[\”[[YKœ˜^XØ\Ý\‹Ý™\‹Ý™\ˆÈ
•ÙX‘ÛTÚ[\”[[YKœ™\ÜÙYÈ	Ü™\ÜË[[Ý™IÈˆ	ÚÝ™\‹[[Ý™IÊHˆ	ÚÝ™\‹Y[™	Ë[
NÂˆYˆ
ZÝ™\ŠHÂˆ•ÙX‘ÛTÚ[\”[[YKš\Ý™\ÜÙYH˜[ÙNÂˆ•ÙX‘ÛTÚ[\”[[YKšÝ™\ˆH[ÂˆËÈ\ÜÈŽKŒÎŒNˆ›ÈÙ[X[XÈ]YX[œÈ›ÈØ\™˜Z[ÝÛ™\œÚ\ˆÈ›Ý][‚ˆËÈ[\HÜØ›ÝÛKØØ[˜\È™YÚ[ÛˆÝÛˆHÝ\œÛÜˆÜˆÞ[\Ú^™HH˜Z[XÝ[Û‹‚ˆ™]\›ˆ˜[ÙNÂˆBˆËÈYÙK]šYÙÙ\™YÙ[XÝÛˆÚ[\‹YÝÛˆÚ]HÝ\œ™[Ý™\ˆ\™Ù]‚ˆYˆ
•ÙX‘ÛTÚ[\”[[YKš\Ý™\ÜÙY
HÂˆ•ÙX‘ÛTÚ[\”[[YKš\Ý™\ÜÙYH˜[ÙNÂˆYˆ
Ý™\ŠHÂˆÝX›Z]œ›ÝÜÙ\Ý\œÛÜ’[œ]œ›ÛRÝ™\Š˜Z[œšYÙK•ÙX‘ÛTÚ[\”[[YKœ˜^XØ\Ý\‹Ý™\‹	Ü™\ÜË\Ý\	Ë[
NÂˆšYÙÙ\–•ÙXÛÛ[Z]YÛÝÙ[XÝ[ÛŠ˜Z[œšYÙKÝ™\‹	ØÛÛ›Û\‹XÛÛ[Z]Y\ÛÝ	ÊNÂˆÝX›Z]œ›ÝÜÙ\Ý\œÛÜ’[œ]œ›ÛRÝ™\Š˜Z[œšYÙK•ÙX‘ÛTÚ[\”[[YKœ˜^XØ\Ý\‹Ý™\‹	Ü™\ÜËY[™	Ë[
NÂˆBˆBˆ™]\›ˆYNÂŸB™[˜Ý[ÛˆXÜ]Z\™Vœ›ÝÜÙ\•ÙX’›Þ\ÝXÚÓX\ÙJÛÛ›Û\‹[[›ÝÊHÂˆÛÛœÝ\™XÝ[ÛˆH[[˜^\Ö[[˜^\ÖNÂˆYˆ
Y\™XÝ[ÛŠBˆ™]\›ŽÂˆÛÛœÝš\œÝXÜ]Z\™HH^•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙPXÝ]™NÂˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙPXÝ]™HHYNÂˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙR[™HÛÛ›Û\‹š[™Âˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙP^\ÈH^[Ý]OOH	ÙÜšY	ÂˆÈ
[[˜^\ÖÈ	Þ	Èˆ	ÞIÊBˆˆ[[œ˜Z[ÛÝ\˜ÙP^\ÎÂˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙQ\™XÝ[ÛˆH\™XÝ[ÛŽÂˆ•ÙXÛÛ›Û\’[œ][[YK›\Ý˜Z[^\ÈHÈˆÛÛ›Û\‹˜^\ÖNˆÛÛ›Û\‹˜^\ÖHNÂˆYˆ
š\œÝXÜ]Z\™JHÂˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙTÝ\Y]\ÈH›ÝÎÂˆÛX\–•ÙX’Ý™\”ÝXš[^™\”Ý]J	Ú›Þ\ÝXÚË[X\ÙKXXÜ]Z\™Y	ÊNÂˆÛX\–œ›ÝÜÙ\•ÙX”˜Z[Ý™\”Ý]JÈ™\Ù\™PÝ\œÛÜŽˆYHJNÂˆBˆ[ÙHÂˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\ˆH[Âˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\’[™H[Âˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œË›YšÝ™\ˆH[Âˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œËœšYÚšÝ™\ˆH[Âˆ•ÙX‘ÛTÚ[\”[[YKšÝ™\ˆH[ÂˆÝ™\™Y[™^H[ÂˆBŸB™[˜Ý[Ûˆ™[X\ÙVœ›ÝÜÙ\•ÙX’›Þ\ÝXÚÓX\ÙJ™X\ÛÛˆH	Û™]]˜[\™]\›‰ÊHÂˆYˆ
^•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙPXÝ]™JBˆ™]\›ŽÂˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙPXÝ]™HH˜[ÙNÂˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙR[™H[Âˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙP^\ÈH	Û›Û™IÎÂˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙQ\™XÝ[ÛˆHÂˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙTÝ\Y]\ÈHÂˆ•ÙXÛÛ›Û\’[œ][[YK›\Ý˜]šYØ][Û’[[H›Þ\ÝXÚË\™[X\ÙN‰Ü™X\ÛÛŸXÂˆËÈH˜^H]Ý^YY\šÙYÛˆHÛØ\™]\ÝX\›ˆHœ™\ÚÙ[Y\ˆBˆËÈÝXÚÈ™]\›œÈÈ™]]˜[ÈÝ\Ú\ÙHÝ™\ˆØ[ˆ[[YYX][H[Hš\ÝX[ˆËÈÜÝYÚ˜XÚÈœ›ÛHH›Þ\ÝXÚË\Ù[XÝYØ\™‚ˆÛX\–•ÙX’Ý™\”ÝXš[^™\”Ý]J›Þ\ÝXÚË\™[X\ÙN‰Ü™X\ÛÛŸX
NÂŸB™[˜Ý[Ûˆ\™V•ÙXÛÛ›Û\”Ý]\Ó™]]˜[
Ý]\ÊHÂˆ›Üˆ
ÛÛœÝÝ]HÙˆÝ]\ÊHÂˆYˆ
\Ý]K˜ÛÛ›™XÝY
BˆÛÛ[YNÂˆYˆ
X]˜XœÊÝ]K˜^\Ö
Hˆ—ÕÑP—Ó‘UUSÔ‘SPTÑWÑPQ“Ó‘JBˆ™]\›ˆ˜[ÙNÂˆYˆ
X]˜XœÊÝ]K˜^\ÖJHˆ—ÕÑP—Ó‘UUSÔ‘SPTÑWÑPQ“Ó‘JBˆ™]\›ˆ˜[ÙNÂˆYˆ
Ý]KšYÙÙ\‹œ™\ÜÙYÝ]K™Üš\œ™\ÜÙYÝ]K[XœÝXÚÔ™\ÜËœ™\ÜÙYÝ]K˜]^œ™\ÜÙY
Bˆ™]\›ˆ˜[ÙNÂˆBˆ™]\›ˆYNÂŸB™[˜Ý[ÛˆÚÝ[Ý\™\ÜÖœ›ÝÜÙ\•ÙX”˜Z[˜]šYØ][ÛŠÝ]\Ë›ÝÊHÂˆÛÛœÝÝ\™\ÜÕ[[H•ÙXÛÛ›Û\’[œ][[YKœ˜Z[˜]šYØ][Û”Ý\™\ÜÙY[[\ÈÂˆÛÛœÝ™\]Z\™S™]]˜[[[H•ÙXÛÛ›Û\’[œ][[YKœ™\]Z\™S™]]˜[[[\ÈÂˆYˆ
›ÝÈÝ\™\ÜÕ[[
Bˆ™]\›ˆYNÂˆYˆ
™\]Z\™S™]]˜[[[ˆ
HÂˆYˆ
\™V•ÙXÛÛ›Û\”Ý]\Ó™]]˜[
Ý]\ÊJHÂˆ•ÙXÛÛ›Û\’[œ][[YKœ™\]Z\™S™]]˜[[[\ÈHÂˆ•ÙXÛÛ›Û\’[œ][[YK›\Ý™]]˜[™[X\ÙP]\ÈH›ÝÎÂˆ™]\›ˆ˜[ÙNÂˆBˆYˆ
›ÝÈ™\]Z\™S™]]˜[[[
Bˆ™]\›ˆYNÂˆËÈ˜Z[[Ü[ˆY\ˆHØY™]HÚ[™ÝÈÛÈH›Ú\ÞHÛÛ›Û\ˆØ[››Ý\›X[™[BˆËÈØÚÈH˜Z[]ÙY\HÛÝÙ\ˆÛÛÛÝÛ‹ÙXY›Û™H˜]šYØ][ÛˆÛXÞK‚ˆ•ÙXÛÛ›Û\’[œ][[YKœ™\]Z\™S™]]˜[[[\ÈHÂˆBˆ™]\›ˆ˜[ÙNÂŸB™[˜Ý[ÛˆÛ•ÙXÛÛ›Û\’[œ]
›ÝÊHÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YKœÛXÚÐÛÝ[
ÊÎÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÛ]H›ÝÎÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÛ[ÙHH


HOˆÈžHÂˆ™]\›ˆÝš[™Ê“[ÙQØ]K™Ù][ÙJ
JNÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
NÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÛ›ØÚÙY™X\ÛÛˆH	ÜÛY[\™Y	ÎÂˆYˆ
Z\Öœ›ÝÜÙ\•ÙX”[[YS[ÙJ
HÙ]˜[SÔÐXÝ]™TÝ\™˜XÙS[ÙJ
HOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÊHÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÛ›ØÚÙY™X\ÛÛˆH	ÜÝ\™˜XÙK[[ÙK[›Ý^‹Xœ›ÝÜÙ\‹]ÙX‰ÎÂˆYˆ
•ÙXÛÛ›Û\’[œ][[YK™[˜X›Y
Bˆ•ÙXÛÛ›Û\’[œ][[YK™[˜X›YH˜[ÙNÂˆÛX\–•ÙXÛÛ›Û\’[œ]Ý]J
NÂˆÛX\–•ÙX‘ÛTÚ[\‘˜[˜XÚÔÝ]J
NÂˆYVœ›ÝÜÙ\•ÙX‘X[ÛÛ›Û\Ý\œÛÜ“Ý™\›^J	ÜÝ\™˜XÙK[[ÙK[›Ý^‹Xœ›ÝÜÙ\‹]ÙX‰ÊNÂˆ™]\›ŽÂˆBˆžHÂˆ™XÛÛ˜Ú[Vœ›ÝÜÙ\•ÙX‘^\šY[˜ÙS[Ù[[[YJ	ÜÛ\™K\Þ[˜ÉÊNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ò˜[SÔÒ[œ]ÝÛ™\œÚ\
	Þ‹Xœ›ÝÜÙ\‹]ÙX‹Z[œ]\Û	ÊNÂˆBˆØ]ÚÈBˆÛÛœÝ[Ù[XÝ]™HH\Öœ›ÝÜÙ\•ÙX‘^\šY[˜ÙS[Ù[Y™™XÝ]™[PXÝ]™J
NÂˆYˆ
[Ù[XÝ]™H	‰ˆ^œ›ÝÜÙ\•ÙX“[Ù[[[YK˜XÝ]™H	‰ˆ\Öœ›ÝÜÙ\•ÙX‘^\šY[˜ÙT›Û\š\ÚX›J
JHÂˆœ›ÝÜÙ\•ÙX“[Ù[[[YK˜XÝ]™HHYNÂˆœ›ÝÜÙ\•ÙX“[Ù[[[YKšÚ[™H	Ù^\šY[˜ÙK[[ÙIÎÂˆœ›ÝÜÙ\•ÙX“[Ù[[[YK›\ÝÙ[XÝ[Û”Ý\\ÈHÂˆžHÂˆÞ[˜Öœ›ÝÜÙ\•ÙX“[Ù[Ù[XÝ[ÛŠ
NÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ò˜[SÔÒ[œ]ÝÛ™\œÚ\
	Þ‹Xœ›ÝÜÙ\‹]ÙX‹Z[œ]\Û™ÛK\›Û\Y]XÝY	ÊNÂˆBˆØ]ÚÈBˆBˆËÈ8¥ 8¥ \ÜÈÎˆ]XÝ[Ù[Z\ÝXÛÜÙY˜[œÚ][Û‹ˆÙ]œ›ÝÜÙ\•ÙX“[Ù[[[YBˆËÈ[™XYHÚ\\È\‹XÛÛ›Û\ˆÝ]HÚ[ˆ][œË]ÙH™KXÚXÚÈ\™H[ˆØ\ÙBˆËÈHÛÜÙH\[™YZYYœ˜[YHœ›ÛH[ˆ^\›˜[\Ý[™\ˆ
[Ù[ÛXÚÈ[™\‚ˆËÈš\™\ÈÞ[˜Ú›Û›Ý\ÛJKˆÛˆH™\žHš\œÝÜÝ[[Ù[ÛÚÚ\YÙK]šYÙÙ\™YˆËÈXÝ[ÛœÈ
\Ý™\ÜÙYÚ\Ý™[X\ÙY
HÛÈH\ÛZ\ÜØ[™\ÜÈÙ\Û‰Ý›YY[ÂˆËÈH˜Z[‚ˆÛÛœÝÛÛœÝ[YS[Ù[ÛÜÙQYÙ\ÈHœ›ÝÜÙ\•ÙX“[Ù[[[YK—Ü[™[™ÔÜÝÛÜÙQœ˜[YHOOHYNÂˆYˆ
[Ù[XÝ]™JHÂˆœ›ÝÜÙ\•ÙX“[Ù[[[YK—Ü[™[™ÔÜÝÛÜÙQœ˜[YHHYNÂˆBˆ[ÙHYˆ
ÛÛœÝ[YS[Ù[ÛÜÙQYÙ\ÊHÂˆœ›ÝÜÙ\•ÙX“[Ù[[[YK—Ü[™[™ÔÜÝÛÜÙQœ˜[YHH˜[ÙNÂˆBˆYˆ
^•ÙXÛÛ›Û\’[œ][[YK™[˜X›Y\ÚÝ[[ÝÖœ›ÝÜÙ\ÛÛ›Û\’[œ]

HšY[Ó[Ù[Þ\Ý[OËš\ÓÜ[ˆ
[[Ù[XÝ]™H	‰ˆ
\˜Z[×ÜÚÝ[ØÚÔ˜Z[[œ]›ÝÊ
JJJHÂˆÛÛœÝ›ØÚÙY™X\ÛÛˆH^•ÙXÛÛ›Û\’[œ][[YK™[˜X›YˆÈ	Þ‹Xœ›ÝÜÙ\‹]ÙX‹\[[YKY\ØX›Y	Âˆˆ\ÚÝ[[ÝÖœ›ÝÜÙ\ÛÛ›Û\’[œ]

BˆÈ	ÛÝÛ™\œÚ\YØ]KX›ØÚÙY	ÂˆˆšY[Ó[Ù[Þ\Ý[OËš\ÓÜ[‚ˆÈ	ÝšY[Ë[[Ù[[Ü[‰Âˆˆ\˜Z[ˆÈ	Ü˜Z[[Z\ÜÚ[™ÉÂˆˆ×ÜÚÝ[ØÚÔ˜Z[[œ]›ÝÊ
BˆÈ	ØØ\™˜Z[Z[\˜XÝ[Û‹[ØÚÉÂˆˆ	Ý[šÛ›ÝÛ‹X›ØÚÉÎÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÛ›ØÚÙY™X\ÛÛˆH›ØÚÙY™X\ÛÛŽÂˆYˆ
^•ÙXÛÛ›Û\’[œ][[YK™[˜X›Y\ÚÝ[[ÝÖœ›ÝÜÙ\ÛÛ›Û\’[œ]

JBˆÛX\–•ÙXÛÛ›Û\’[œ]Ý]J
NÂˆYVœ›ÝÜÙ\•ÙX‘X[ÛÛ›Û\Ý\œÛÜ“Ý™\›^J	Ú[œ]Y\ØX›Y[Ü‹X›ØÚÙY‰È
È›ØÚÙY™X\ÛÛŠNÂˆ™]\›ŽÂˆBˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝÛ›ØÚÙY™X\ÛÛˆH[Ù[XÝ]™HÈ	Û[Ù[Z[œ]XXÝ]™IÈˆ	Ü˜Z[Z[œ]XXÝ]™IÎÂˆÛÛœÝÛTÚ[\”™R[™YH˜[ÙNÂˆÛÛœÝ]Y\ÝÝ\™˜XÙTYÈH™XYœ›ÝÜÙ\•ÙX”]Y\ÝÛÛ›Û\”Ý\™˜XÙTYÊ
NÂˆÛÛœÝÛÛœÝ[YYH™]ÈÙ]

NÂˆÛÛœÝYYHš[™œ›ÝÜÙ\•ÙX”]Y\ÝÛÛ›Û\”Y
	ÛY	Ë]Y\ÝÝ\™˜XÙTYËÛÛœÝ[YY
NÂˆÛÛœÝšYÚYHš[™œ›ÝÜÙ\•ÙX”]Y\ÝÛÛ›Û\”Y
	ÜšYÚ	Ë]Y\ÝÝ\™˜XÙTYËÛÛœÝ[YY
NÂˆÛÛœÝZ\œÈHÂˆÞ•ÙXÛÛ›Û\’[œ][[YK˜ÛÛ›Û\œË›YYYKˆÞ•ÙXÛÛ›Û\’[œ][[YK˜ÛÛ›Û\œËœšYÚšYÚYKˆNÂˆÛÛœÝ\ÈHX]›X^

ˆL
NÂˆ›Üˆ
ÛÛœÝÜÝ]KØ[Y\YHÙˆZ\œÊHÂˆYˆ
YØ[Y\Y
HÂˆ™\Ù]•ÙXÛÛ›Û\”Ý]JÝ]JNÂˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖÜÝ]Kš[™KšÝ™\ˆH[ÂˆÛÛ[YNÂˆBˆÝ]K˜ÛÛ›™XÝYHYNÂˆÛÛœÝ[X^\ÈH™\ÛÛ™V•ÙX^\ÊØ[Y\Y˜^\ÊNÂˆÛÛœÝ[X]Û’[™^H™\ÛÛ™V•ÙX•[XœÝXÚÐ]Û’[™^
Ø[Y\Y˜]ÛœËØ[Y\Y˜^\ÊNÂˆÛÛœÝÜ]YY^™R[™XÙ\ÈH[X]Û’[™^OOHˆÈÌWHˆÌK—NÂˆÝ]K˜^\ÖH[X^\ËžÂˆÝ]K˜^\ÖHH[X^\ËžNÂˆ\]V•ÙX]Û”Ý]JÝ]KšYÙÙ\‹™XY•ÙX]Û”™\ÜÙY
Ø[Y\Y˜]ÛœËÌJK™XY•ÙX]Û•˜[YJØ[Y\Y˜]ÛœËÌJK\ÊNÂˆ\]V•ÙX]Û”Ý]JÝ]K™Üš\™XY•ÙX]Û”™\ÜÙY
Ø[Y\Y˜]ÛœËÜ]YY^™R[™XÙ\ÊK™XY•ÙX]Û•˜[YJØ[Y\Y˜]ÛœËÜ]YY^™R[™XÙ\ÊK\ÊNÂˆ\]V•ÙX]Û”Ý]JÝ]K[XœÝXÚÔ™\ÜË™XY•ÙX]Û”™\ÜÙY
Ø[Y\Y˜]ÛœËÝ[X]Û’[™^JK™XY•ÙX]Û•˜[YJØ[Y\Y˜]ÛœËÝ[X]Û’[™^JK\ÊNÂˆ\]V•ÙX]Û”Ý]JÝ]K˜]^™XY•ÙX]Û”™\ÜÙY
Ø[Y\Y˜]ÛœËÍWJK™XY•ÙX]Û•˜[YJØ[Y\Y˜]ÛœËÍWJK\ÊNÂˆËÈ8¥ 8¥ \ÜÈÎˆÛˆHÜÝ[[Ù[XÛÜÙHœ˜[YK™]]˜[^™H[žHš\Ý™\ÜÙY‚ˆËÈYÙHœ›ÛHH]Ûˆ]Ø\ÈS‘PQH™\ÜÙYÚ[ˆH[Ù[ÛÜÙY‚ˆËÈ\ÈÝX\˜[Y\ÈH\ÛZ\ÜØ[šYÙÙ\‹ÙÜš\™\ÜÈ™]™\ˆ›ÙXÙ\ÈBˆËÈÜ\š[Ý\È˜Z[ÛXÚÈÜˆÜš\YÜ˜XˆÛˆHš\œÝ›Û‹[[Ù[œ˜[YK‚ˆYˆ
ÛÛœÝ[YS[Ù[ÛÜÙQYÙ\ÊHÂˆÝ]KšYÙÙ\‹š\Ý™\ÜÙYH˜[ÙNÂˆÝ]KšYÙÙ\‹š\Ý™[X\ÙYH˜[ÙNÂˆÝ]K™Üš\š\Ý™\ÜÙYH˜[ÙNÂˆÝ]K™Üš\š\Ý™[X\ÙYH˜[ÙNÂˆÝ]K[XœÝXÚÔ™\ÜËš\Ý™\ÜÙYH˜[ÙNÂˆÝ]K[XœÝXÚÔ™\ÜËš\Ý™[X\ÙYH˜[ÙNÂˆÝ]K˜]^š\Ý™\ÜÙYH˜[ÙNÂˆÝ]K˜]^š\Ý™[X\ÙYH˜[ÙNÂˆBˆBˆÛÛœÝÝ]\ÈHZ\œË›X\

ÜÝ]WJHOˆÝ]JNÂˆ\]Vœ›ÝÜÙ\•ÙX‘X[ÛÛ›Û\Ý\œÛÜ“Ý™\›^JÝ]\Ë	ØÛÛ›Û\œË\™XY	ÊNÂˆYˆ
[Ù[XÝ]™JHÂˆÛœ›ÝÜÙ\•ÙX“[Ù[[œ]
Ý]\Ë›ÝÊNÂˆÛX\–œ›ÝÜÙ\•ÙX”˜Z[Ý™\”Ý]JÈ™\Ù\™PÝ\œÛÜŽˆYHJNÂˆ™]\›ŽÂˆBˆYˆ
ÚÝ[Ý\™\ÜÖœ›ÝÜÙ\•ÙX”˜Z[˜]šYØ][ÛŠÝ]\Ë›ÝÊJHÂˆÛX\–œ›ÝÜÙ\•ÙX”˜Z[Ý™\”Ý]JÈ™\Ù\™PÝ\œÛÜŽˆYHJNÂˆ™]\›ŽÂˆBˆYˆ
\Ý]\ËœÛÛYJ
Ý]JHOˆÝ]K˜ÛÛ›™XÝY
JHÂˆ™\Ù]•ÙXÛÛ›Û\“˜]•[Z[™Ê
NÂˆËÈ™Y›Ü™HÛX\š[™ÈÛÛ›Û\ˆÝ]KÚ]™HHÓHÚ[\ˆ˜[˜XÚÈHÚ[˜ÙBˆËÈÈš]™HÝ™\‹ÜÙ[XÝˆ\È[™\È]Y\Ý	ÜÈ›]œ›ÝÜÙ\ˆØ\ÙHÚ\™HBˆËÈÛÛ›Û\œÈ\™H^ÜÙY\ÈÚ[\ˆ]™[È˜]\ˆ[ˆØ[Y\YË‚ˆÛÛœÝ˜[˜XÚÒ[™YHÛ•ÙX‘ÛTÚ[\‘˜[˜XÚÊ›ÝÊNÂˆYˆ
Y˜[˜XÚÒ[™Y
BˆÛX\–•ÙXÛÛ›Û\’[œ]Ý]J
NÂˆYVœ›ÝÜÙ\•ÙX‘X[ÛÛ›Û\Ý\œÛÜ“Ý™\›^J˜[˜XÚÒ[™YÈ	ÙÛK\˜^KY˜[˜XÚË[›ËYX[YØ[Y\YÉÈˆ	Û›Ë\]Y\ÝXÛÛ›Û\‹\YÉÊNÂˆ™]\›ŽÂˆBˆÛÛœÝ˜Z[œšYÙHHÙ]”˜Z[œšYÙJ
NÂˆÛÛœÝ˜]ÛÛ›Û\ˆH™\ÛÛ™V•ÙX“˜]šYØ][ÛÛÛ›Û\ŠÝ]\ÊNÂˆÛÛœÝ˜]’[[H˜]ÛÛ›Û\‚ˆÈ™\ÛÛ™V•ÙX“˜]šYØ][Û’[[
˜]ÛÛ›Û\‹^[Ý]OOH	ÙÜšY	ÈÈ	ÙÜšY	Èˆ	Ü˜Z[	ÊBˆˆ[ÂˆÛÛœÝ\Ò›Þ\ÝXÚÓ˜]šYØ][Û’[[HH[˜]’[[	‰ˆ
H[˜]’[[˜^\Ö
^[Ý]OOH	ÙÜšY	È	‰ˆH[˜]’[[˜^\ÖJJNÂˆYˆ
˜]ÛÛ›Û\ˆ	‰ˆ˜]’[[	‰ˆ\Ò›Þ\ÝXÚÓ˜]šYØ][Û’[[
HÂˆXÜ]Z\™Vœ›ÝÜÙ\•ÙX’›Þ\ÝXÚÓX\ÙJ˜]ÛÛ›Û\‹˜]’[[›ÝÊNÂˆBˆ[ÙHYˆ
•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙPXÝ]™H	‰ˆ\™V•ÙXÛÛ›Û\”Ý]\Ó™]]˜[
Ý]\ÊJHÂˆ™[X\ÙVœ›ÝÜÙ\•ÙX’›Þ\ÝXÚÓX\ÙJ	Û™]]˜[\™]\›‰ÊNÂˆBˆÛÛœÝ›Þ\ÝXÚÓX\ÙPXÝ]™HH•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙPXÝ]™NÂˆÛÛœÝÛTÚ[\’[™YH›Þ\ÝXÚÓX\ÙPXÝ]™BˆÈ˜[ÙBˆˆ
ÛTÚ[\”™R[™YÛ•ÙX‘ÛTÚ[\‘˜[˜XÚÊ›ÝÊJNÂˆYˆ
YÛTÚ[\’[™Y
HÂˆ›Üˆ
ÛÛœÝÝ]HÙˆÝ]\ÊBˆ\]V•ÙXÛÛ›Û\”Ú[\ŠÝ]K˜Z[œšYÙK›ÝËZ›Þ\ÝXÚÓX\ÙPXÝ]™JNÂˆ\]Vœ›ÝÜÙ\•ÙX‘X[ÛÛ›Û\Ý\œÛÜ“Ý™\›^JÝ]\Ë	ØÛÛ›Û\‹\˜^KY[™Ú[ÉÊNÂˆYˆ
›Þ\ÝXÚÓX\ÙPXÝ]™JHÂˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\’[™H[Âˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\ˆH[Âˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œË›YšÝ™\ˆH[Âˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œËœšYÚšÝ™\ˆH[ÂˆÝ™\™Y[™^H[ÂˆBˆ[ÙHÂˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\’[™H™\ÛÛ™V•ÙX”š[X\žRÝ™\’[™
Ý]\ÊNÂˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\ˆH•ÙXÛÛ›Û\’[œ][[YKšÝ™\’[™ˆÈÙ]•ÙXÛÛ›Û\’Ý™\Š•ÙXÛÛ›Û\’[œ][[YKšÝ™\’[™
Bˆˆ[Âˆ\V•ÙX’Ý™\”\š]J˜Z[œšYÙKÝ™\”Ù[X[XÕÔ˜Z[]
•ÙXÛÛ›Û\’[œ][[YKšÝ™\ŠK—ÕÑP—ÒÕ‘T—Ñ“ÔÑWÕ’TÕPSÔT’UWÑ“Ô—ÐÓÓ•“ÓT—ÔVJNÂˆBˆBˆ]ÝÚ\R[™H[Âˆ›Üˆ
ÛÛœÝÝ]HÙˆÝ]\ÊHÂˆYˆ
\Ý]K˜ÛÛ›™XÝY
BˆÛÛ[YNÂˆÛÛœÝÝ™\ˆH›Þ\ÝXÚÓX\ÙPXÝ]™BˆÈ[ˆˆ
ÛTÚ[\’[™YÈ•ÙX‘ÛTÚ[\”[[YKšÝ™\ˆˆÙ]•ÙXÛÛ›Û\’Ý™\ŠÝ]Kš[™
JNÂˆËÈ8¥ 8¥ \ÜÈÎˆÔ’T\È]ÈÝÛˆ˜^XØ\Ý˜]šYØ][ÛˆY]Ù\Ý[˜Ýœ›ÛHšYÙÙ\‹‚ˆËÈÜš\ÛXÚÙYÛˆHÝ™\™YØ\™8¡¤ˆ›ØÝ\È]Ø\™
Ù][™^
HÒUÕUXÝ]˜][™ÂˆËÈ]È›Ý]KˆÛÜšÜÈ[ˆ›Ý˜Z[[™ÜšY^[Ý]Ëˆ\ÈÚ]™\ÈH\Ù\ˆBˆËÈ›˜]šYØ]HÈˆ]ÛˆÙ\\˜]Hœ›ÛHšYÙÙ\‰ÜÈ˜ÛXÚËØXÝ]˜]H‹‚ˆYˆ
Ý]K™Üš\š\Ý™\ÜÙY	‰ˆÝ™\ˆ	‰ˆÝ™\‹šÚ[™OOH	ØØ\™	ÊHÂˆžHÂˆYˆ
˜Z[
HÂˆÛÛœÝ\™Ù][™^H‘QK“X]][Ë˜Û[\
X]œ›Ý[™
Ý™\‹˜Ø\™[™^
KX]›X^
˜Z[›[™ÝHJJNÂˆYˆ
^[Ý]OOH	ÙÜšY	ÊHÂˆÛÛœÝÛÛÈHX]›X^
K˜Z[ÜË™ÜšYÛÛÈ
NÂˆÛÛœÝ\™Ù]›ÝÈHX]™›ÛÜŠ\™Ù][™^ÈÛÛÊNÂˆØÜ›ÛÝ]K\™Ù]›ÝÈH\™Ù]›ÝÎÂˆØÜ›ÛÝ]K›\ÝØÜ›Û[YHH\™›Ü›X[˜ÙK››ÝÊ
NÂˆžHÂˆ\]UÛÜ›\™Ù]

NÂˆBˆØ]ÚÈBˆBˆÙ]•ÙX”˜Z[›ØÝ\Ò[™^
\™Ù][™^
NÂˆžHÂˆÙžœ^TÙ[XÝ

NÂˆBˆØ]ÚÈBˆBˆBˆØ]ÚÈBˆžHÂˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖÜÝ]Kš[™K›\Ý[\˜XÝ[Û“\ÈH›ÝÎÂˆBˆØ]ÚÈBˆBˆËÈ^\Ý[™È˜Z[Y˜YÈ
Ü]YY^™KX[™\ÝXÚÊH™\Ù\™Y›Üˆ›Û‹YÜšY^[Ý]Ë‚ˆËÈÜš\Z\Ý™\ÜÙYY›ØÝ\ÈX›Ý™H[œÈ‘Q“Ô‘H\ÎÈH˜YÈ[ÙH[ˆÛÛ[Y\ÂˆËÈÛ[ÛÝØÜ›Û[™ÈYˆH\Ù\ˆÙY\ÈÜš\™\ÜÙY[™\Ú\ÈHÝXÚË‚ˆYˆ
^[Ý]OOH	ÙÜšY	È	‰ˆ^•ÙXÛÛ›Û\’[œ][[YK™Ü˜XXÝ]™R[™	‰ˆÝ]K™Üš\š\Ý™\ÜÙY	‰ˆÝ™\ŠHÂˆ•ÙXÛÛ›Û\’[œ][[YK™Ü˜XXÝ]™R[™HÝ]Kš[™Âˆ•ÙXÛÛ›Û\’[œ][[YK™Ü˜X“[Ý™YH˜[ÙNÂˆ˜YÙÚ[™ÈHYNÂˆ[ÛY[[U™[ØÚ]HHÂˆžHÂˆ˜Z[˜™YÚ[‘˜YÊ
NÂˆBˆØ]ÚÈBˆBˆYˆ
•ÙXÛÛ›Û\’[œ][[YK™Ü˜XXÝ]™R[™OOHÝ]Kš[™	‰ˆÝ]K™Üš\œ™\ÜÙY
HÂˆÛÛœÝ[Ý™[Y[H\Ý]K˜^\Ö
ˆŒMNÂˆYˆ
X]˜XœÊ[Ý™[Y[
HˆŒJHÂˆ•ÙXÛÛ›Û\’[œ][[YK™Ü˜X“[Ý™YHYNÂˆžHÂˆ˜Z[œÙ]˜YÓÙ™œÙ]
[Ý™[Y[
NÂˆBˆØ]ÚÈBˆ[ÛY[[U™[ØÚ]HH[Ý™[Y[ÂˆBˆBˆÛÛœÝšYÙÙ\”ÝÚ\PXÝ]™HHÝ]KšYÙÙ\‹œ™\ÜÙYˆ	‰ˆ
Ý]KšYÙÙ\‹šÛ\ÈH—ÕÑP—Õ’QÑÑT—ÔÕÒTWÒÓÓTÈÝ]KšYÙÙ\‹˜[YHH—ÕÑP—Õ’QÑÑT—ÔÕÒTWÕSQJBˆ	‰ˆÝ]KšYÙÙ\‹˜[YH—ÕÑP—Õ’QÑÑT—ÐÓPÒ×ÕSQNÂˆYˆ
šYÙÙ\”ÝÚ\PXÝ]™JBˆÝÚ\R[™HÝ]Kš[™ÂˆÛÛœÝšYÙÙ\ÛXÚÔ™\ÜÙYHÝ]KšYÙÙ\‹š\Ý™\ÜÙY	‰ˆÝ]KšYÙÙ\‹œ™\ÜÙY	‰ˆ]šYÙÙ\”ÝÚ\PXÝ]™NÂˆYˆ
šYÙÙ\ÛXÚÔ™\ÜÙY
HÂˆÛÛœÝ˜^XØ\Ý\ˆHÛTÚ[\’[™YÈ•ÙX‘ÛTÚ[\”[[YKœ˜^XØ\Ý\ˆˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖÜÝ]Kš[™Kœ˜^XØ\Ý\ŽÂˆÝX›Z]œ›ÝÜÙ\Ý\œÛÜ’[œ]œ›ÛRÝ™\Š˜Z[œšYÙK˜^XØ\Ý\‹Ý™\‹	Ü™\ÜË\Ý\	ËÝ]Kš[™
NÂˆ\V•ÙX’Ý™\”\š]J˜Z[œšYÙKÝ™\”Ù[X[XÕÔ˜Z[]
Ý™\ŠKYJNÂˆšYÙÙ\–•ÙXÛÛ[Z]YÛÝÙ[XÝ[ÛŠ˜Z[œšYÙKÝ™\‹	ØÛÛ›Û\‹XÛÛ[Z]Y\ÛÝ	ÊNÂˆÝX›Z]œ›ÝÜÙ\Ý\œÛÜ’[œ]œ›ÛRÝ™\Š˜Z[œšYÙK˜^XØ\Ý\‹Ý™\‹	Ü™\ÜËY[™	ËÝ]Kš[™
NÂˆžHÂˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖÜÝ]Kš[™K›\Ý[\˜XÝ[Û“\ÈH›ÝÎÂˆBˆØ]ÚÈBˆBˆËÈ8¥ 8¥ \ÜÈÎˆ’QÑÑTˆ[
ÈZ[YY]HY™™\™[Ø\™8¡¤ˆ˜YË]›ÝYÚXØ\™ÂˆËÈ˜]šYØ][Û‹ˆ™Z]™\ÈZÙHH[Ý\ÙH˜YÎˆÚ[HšYÙÙ\ˆ\È[[™HÝ™\‚ˆËÈ[Ý™\ÈÈH™]ÈØ\™[™^H˜Z[›ØÝ\È›ÛÝÜÈHÚ[\‹ˆ\È\ÂˆËÈ\Ý[˜Ýœ›ÛHšYÙÙ\”ÝÚ\PXÝ]™H
ÚXÚ\ÈH\X[\[ÝÚ\HÙ\Ý\™JBˆËÈ[™œ›ÛHHÛXÚË]ËXXÝ]˜]H]X›Ý™K‚ˆYˆ
šYÙÙ\”ÝÚ\PXÝ]™H	‰ˆÝ]KšYÙÙ\‹œ™\ÜÙY	‰ˆ\Ý]KšYÙÙ\‹š\Ý™\ÜÙY	‰ˆÝ™\ˆ	‰ˆÝ™\‹šÚ[™OOH	ØØ\™	ÊHÂˆžHÂˆYˆ
˜Z[
HÂˆÛÛœÝÝ\œ™[›ØÝ\ÈHÙ]•ÙX”˜Z[›ØÝ\Ò[™^

NÂˆÛÛœÝ\™Ù]H‘QK“X]][Ë˜Û[\
X]œ›Ý[™
Ý™\‹˜Ø\™[™^
KX]›X^
˜Z[›[™ÝHJJNÂˆYˆ
\™Ù]OOHÝ\œ™[›ØÝ\ÊHÂˆYˆ
^[Ý]OOH	ÙÜšY	ÊHÂˆÛÛœÝÛÛÈHX]›X^
K˜Z[ÜË™ÜšYÛÛÈ
NÂˆÛÛœÝ\™Ù]›ÝÈHX]™›ÛÜŠ\™Ù]ÈÛÛÊNÂˆØÜ›ÛÝ]K\™Ù]›ÝÈH\™Ù]›ÝÎÂˆØÜ›ÛÝ]K›\ÝØÜ›Û[YHH\™›Ü›X[˜ÙK››ÝÊ
NÂˆžHÂˆ\]UÛÜ›\™Ù]

NÂˆBˆØ]ÚÈBˆBˆÙ]•ÙX”˜Z[›ØÝ\Ò[™^
\™Ù]
NÂˆBˆBˆBˆØ]ÚÈBˆžHÂˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œÖÜÝ]Kš[™K›\Ý[\˜XÝ[Û“\ÈH›ÝÎÂˆBˆØ]ÚÈBˆBˆBˆ•ÙXÛÛ›Û\’[œ][[YKœÝÚ\PXÝ]™R[™HÝÚ\R[™ÂˆYˆ
˜]ÛÛ›Û\ˆ	‰ˆ˜]’[[
HÂˆYˆ
˜]’[[˜^\Ö	‰ˆ
›ÝÈH•ÙXÛÛ›Û\’[œ][[YK›\ÝÜš^›Û[Ý\\ÊHH˜]’[[šÜš^›Û[ÛÛÛÝÛ“\ÊHÂˆ•ÙXÛÛ›Û\’[œ][[YK›\ÝÜš^›Û[Ý\\ÈH›ÝÎÂˆYˆ
^[Ý]OOH	Ü˜Z[	ÊHÂˆ•ÙXÛÛ›Û\’[œ][[YK›\Ý˜]šYØ][Û’[[H˜Z[X^\Î‰Û˜]’[[œ˜Z[ÛÝ\˜ÙP^\ßN‰Û˜]’[[œ˜Z[ÛÝ\˜ÙU˜[YKÑš^Y
Ê_XÂˆBˆ\Vœ›ÝÜÙ\•ÙX•[XœÝXÚÓ˜]šYØ][ÛŠ˜]’[[˜^\Ö
NÂˆBˆYˆ
^[Ý]OOH	ÙÜšY	È	‰ˆ˜]’[[˜^\ÖH	‰ˆ
›ÝÈH•ÙXÛÛ›Û\’[œ][[YK›\Ý™\XØ[Ý\\ÊHH˜]’[[™\XØ[ÛÛÛÝÛ“\ÊHÂˆ•ÙXÛÛ›Û\’[œ][[YK›\Ý™\XØ[Ý\\ÈH›ÝÎÂˆ\Vœ›ÝÜÙ\•ÙX•[XœÝXÚÓ˜]šYØ][ÛŠ˜]’[[˜^\ÖJNÂˆBˆBˆYˆ
•ÙXÛÛ›Û\’[œ][[YK™Ü˜XXÝ]™R[™	‰ˆ\Ý]\Ë™š[™

Ý]JHOˆÝ]Kš[™OOH•ÙXÛÛ›Û\’[œ][[YK™Ü˜XXÝ]™R[™
OË™Üš\œ™\ÜÙY
HÂˆÛX\–•ÙXÛÛ›Û\’[œ]Ý]J˜[ÙJNÂˆBŸB™[˜Ý[ÛˆÛœ›ÝÜÙ\•ÙX“[Ù[[œ]
Ý]\Ë›ÝÊHÂˆYˆ
Z\Öœ›ÝÜÙ\•ÙX“[Ù[XÝ]™J	Ù^\šY[˜ÙK[[ÙIÊJBˆ™]\›ŽÂˆÛX\–•ÙX‘ÛTÚ[\‘˜[˜XÚÔÝ]J
NÂˆÛÛœÝÛÛ›™XÝYHÝ]\Ë™š[\Š
Ý]JHOˆÝ]K˜ÛÛ›™XÝY
NÂˆYˆ
XÛÛ›™XÝY›[™Ý
HÂˆ™\Ù]•ÙXÛÛ›Û\“˜]•[Z[™Ê
NÂˆÞ[˜Öœ›ÝÜÙ\•ÙX“[Ù[Ù[XÝ[ÛŠ
NÂˆ™]\›ŽÂˆBˆÛÛœÝ˜]ÛÛ›Û\ˆH™\ÛÛ™V•ÙX“˜]šYØ][ÛÛÛ›Û\ŠÛÛ›™XÝY
NÂˆYˆ
˜]ÛÛ›Û\ŠHÂˆ]^\ÈH™\ÛÛ™V”ÝXÚÔÝ\^\Ê˜]ÛÛ›Û\‹˜^\ÖK—ÕÑP—ÑÔ’QÔÕPÒ×ÑPQ“Ó‘JNÂˆ]^\ÔÛÝ\˜ÙU˜[YHH˜]ÛÛ›Û\‹˜^\ÖNÂˆYˆ
X^\ÊHÂˆ^\ÈH™\ÛÛ™V”ÝXÚÔÝ\^\Ê˜]ÛÛ›Û\‹˜^\Ö—ÕÑP—ÑÔ’QÔÕPÒ×ÑPQ“Ó‘JNÂˆ^\ÔÛÝ\˜ÙU˜[YHH˜]ÛÛ›Û\‹˜^\ÖÂˆBˆYˆ
^\È	‰ˆ
›ÝÈHœ›ÝÜÙ\•ÙX“[Ù[[[YK›\ÝÙ[XÝ[Û”Ý\\ÊHHÙ]•ÙX“[Ù[ÝXÚÔÝ\ÛÛÛÝÛ“\Ê^\ÔÛÝ\˜ÙU˜[YJJHÂˆœ›ÝÜÙ\•ÙX“[Ù[[[YK›\ÝÙ[XÝ[Û”Ý\\ÈH›ÝÎÂˆ[Ý™Vœ›ÝÜÙ\•ÙX“[Ù[Ù[XÝ[ÛŠ^\ÈˆÈHˆLJNÂˆBˆBˆ›Üˆ
ÛÛœÝÝ]HÙˆÛÛ›™XÝY
HÂˆYˆ
Ý]KšYÙÙ\‹š\Ý™\ÜÙYÝ]K[XœÝXÚÔ™\ÜËš\Ý™\ÜÙYÝ]K˜]^š\Ý™\ÜÙY
HÂˆXÝ]˜]Vœ›ÝÜÙ\•ÙX“[Ù[Ù[XÝ[ÛŠ
NÂˆ™]\›ŽÂˆBˆBŸB™[˜Ý[ÛˆÛX\–•ÙXÛÛ›Û\’[œ]Ý]JÛX\’Ý™\ˆHYJHÂˆ™\Ù]•ÙXÛÛ›Û\“˜]•[Z[™Ê
NÂˆYˆ
ÛX\’Ý™\ŠBˆYVœ›ÝÜÙ\•ÙX‘X[ÛÛ›Û\Ý\œÛÜ“Ý™\›^J	ØÛÛ›Û\‹\Ý]KXÛX\™Y	ÊNÂˆYˆ
•ÙXÛÛ›Û\’[œ][[YK™Ü˜XXÝ]™R[™
HÂˆžHÂˆYˆ
^[Ý]OOH	ÙÜšY	ÊBˆ˜Z[Ë™[™˜YÊ
NÂˆBˆØ]ÚÈBˆBˆ•ÙXÛÛ›Û\’[œ][[YK™Ü˜XXÝ]™R[™H[Âˆ•ÙXÛÛ›Û\’[œ][[YK™Ü˜X“[Ý™YH˜[ÙNÂˆ•ÙXÛÛ›Û\’[œ][[YKœÝÚ\PXÝ]™R[™H[Âˆ•ÙXÛÛ›Û\’[œ][[YK›˜]’[™H[Âˆ˜YÙÚ[™ÈH˜[ÙNÂˆ[ÛY[[U™[ØÚ]HHÂˆYˆ
ÛX\’Ý™\ŠHÂˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\ˆH[Âˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\’[™H[Âˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œË›YšÝ™\ˆH[Âˆ•ÙXÛÛ›Û\’[œ][[YKœÚ[\œËœšYÚšÝ™\ˆH[Âˆ•ÙX‘ÛTÚ[\”[[YKšÝ™\ˆH[Âˆ\V•ÙX’Ý™\”\š]JÙ]”˜Z[œšYÙJ
K[
NÂˆÛX\–œ›ÝÜÙ\•ÙXÝ\œÛÜœšYÙTÝ]J
NÂˆBŸB™[˜Ý[ÛˆÙ]•ÙXÛÛ›Û\’[œ][˜X›Y
[˜X›Y
HÂˆËÈš]˜]H\™XÝÜˆÜˆÈ›ÝØ[\Èœ›ÛHY™XÞXÛHÛX[\ÛÙKˆBˆËÈ˜[SÔÒ[œ]ÝÛ™\œÚ\\™XÝÜˆ\ÈHÛÛH]]Üš]H]XÚY\ÈÚ]\ˆBˆËÈ‹Xœ›ÝÜÙ\‹]ÙXˆÝ\™˜XÙHœšYÙH\È[˜X›Yˆ\ÜÈŽKŒÎYÈH\™Ý\™˜XÙBˆËÈ›ÛÙŽˆ\ÚÝÜÛ[Øš[HÙXˆØ[ˆ™]™\ˆXØÙ\\ÈœšYÙH]™[ˆYˆHÝ[H[ÙBˆËÈ›YÈ™\]Y\ÝY]‚ˆÛÛœÝ™\]Y\ÝYHHY[˜X›YÂˆÛÛœÝ[ÝÙYH™\]Y\ÝY	‰ˆ\Öœ›ÝÜÙ\•ÙX”[[YS[ÙJ
H	‰ˆ\Ñ^XÚ]œ›ÝÜÙ\’Y[[YQ]šY[˜ÙJ
H	‰ˆÙ]˜[SÔÐXÝ]™TÝ\™˜XÙS[ÙJ
HOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÎÂˆÛÛœÝ™^[˜X›YH[ÝÙYÂˆÛÛœÝÚ[™ÙYH•ÙXÛÛ›Û\’[œ][[YK™[˜X›YOOH™^[˜X›YÂˆ•ÙXÛÛ›Û\’[œ][[YK™[˜X›YH™^[˜X›YÂˆ™\Ù]•ÙXÛÛ›Û\“˜]•[Z[™Ê
NÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖœ›ÝÜÙ\•ÙX”Ý\™˜XÙR[œ]™\]Y\ÝYH™\]Y\ÝYÈ	ÝYIÈˆ	Ù˜[ÙIÎÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖœ›ÝÜÙ\•ÙX”Ý\™˜XÙR[œ]YZ]YH[ÝÙYÈ	ÝYIÈˆ	Ù˜[ÙIÎÂˆBˆØ]ÚÈBˆYˆ
™\]Y\ÝY	‰ˆX[ÝÙY
HÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖœ›ÝÜÙ\•ÙX”Ý\™˜XÙR[œ]™Z™XÝ™X\ÛÛˆHÙ]˜[SÔÐXÝ]™TÝ\™˜XÙS[ÙJ
H
È	Î››Ý^‹Xœ›ÝÜÙ\‹]ÙX‹XÛÛ›Û\‹[[™IÎÂˆBˆØ]ÚÈBˆBˆYˆ
™^[˜X›Y
HÂˆ[œÝ[•ÙX‘ÛTÚ[\‘˜[˜XÚÊ
NÂˆYˆ
Ú[™ÙY
HÂˆÝ\™\ÜÖœ›ÝÜÙ\•ÙX”˜Z[˜]šYØ][ÛŠ—ÕÑP—ÑSP“WÔRSÔÕT‘TÔ×ÓTË	Ú[œ]Y\™XÝÜ‹Y[˜X›Y	ÊNÂˆÙYYœ›ÝÜÙ\•ÙXÝ\œÛÜœšYÙJ	Ú[œ]Y\™XÝÜ‹Y[˜X›Y	ÊNÂˆBˆBˆ[ÙHÂˆÛX\–•ÙXÛÛ›Û\’[œ]Ý]J
NÂˆÛX\–•ÙX‘ÛTÚ[\‘˜[˜XÚÔÝ]J
NÂˆ\™ÛX\–œ›ÝÜÙ\•ÙXÝ\œÛÜœšYÙTÝ]J™\]Y\ÝYÈ	Ú[œ]Y\™XÝÜ‹\™Z™XÝYXžK\Ý\™˜XÙK[[ÙIÈˆ	Ú[œ]Y\™XÝÜ‹Y\ØX›Y	ÊNÂˆBŸB™[˜Ý[Ûˆ[œÝ\™R˜[SÔÒ[œ]ÝÛ™\œÚ\\™XÝÜ’[œÝ[Y

HÂˆYˆ
˜[[ÜÒ[œ]ÝÛ™\œÚ\\™XÝÜŠBˆ™]\›ŽÂˆ˜[[ÜÒ[œ]ÝÛ™\œÚ\\™XÝÜˆH™]È˜[SÔÒ[œ]ÝÛ™\œÚ\\™XÝÜŠÂˆÙ][ÙNˆ

HOˆÂˆžHÂˆ™]\›ˆ“[ÙQØ]K™Ù][ÙJ
NÂˆBˆØ]ÚÂˆ™]\›ˆ	ÝÙX‰ÎÂˆBˆKˆ\Ô™[™\™\–”™\Ù[[™Îˆ

HOˆÂˆžHÂˆ™]\›ˆH\™[™\™\ËžËš\Ô™\Ù[[™ÎÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆBˆKˆÙ]›ØÚÙ\œÎˆ

HOˆ
Âˆ^\šY[˜ÙT›Û\š\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆZ\Ñ^\šY[˜ÙPÚÛÜÙ\‘›Ü˜ÙYÙ™‘›Ü’[œ]

H	‰ˆ\Öœ›ÝÜÙ\•ÙX‘^\šY[˜ÙS[Ù[Y™™XÝ]™[PXÝ]™J
NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
KˆšY[Ó[Ù[Ü[Žˆ


HOˆÈžHÂˆ™]\›ˆH]šY[Ó[Ù[Þ\Ý[OËš\ÓÜ[ŽÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
Kˆ]ÜšX[XÝ]™Nˆ


HOˆÈžHÂˆ™]\›ˆHZ\Õ]ÜšX[[[YPXÝ]™Q›Ü’[œ]

NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
Kˆ]]Û›Û[Ý\ÐYÙ[XÝ]™Nˆ


HOˆÈžHÂˆ™]\›ˆ˜[ÙNÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
Kˆ™\ÝÜ™RY˜][ÛXÝ]™Nˆ


HOˆÈžHÂˆ™]\›ˆH^‘^]™XÛÝ™\žT[™[™ÈH\\ÜÍŽœ›ÝÜÙ\”™\ÝÜ™T™\^PXÝ]™NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
Kˆ[œ]ÚY[XÝ]™Nˆ


HOˆÈžHÂˆ™]\›ˆHZ\Ò[œ]ÚY[XÝ]™Q›Ü’[œ]

NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
KˆÙX\˜ÚØ\™˜Z[Ü[Žˆ


HOˆÈžHÂˆ™]\›ˆH]ÙX”ÙX\˜Ú[™[™Ô™\ÝÜ™H
ÙX”ÙX\˜ÚØ\™˜Z[ÈÙX”ÙX\˜ÚØ\™˜Z[™Ù]Y™XÞXÛTÝ]OËŠ
HOOH	ØÛÜÙY	Èˆ˜[ÙJNÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
KˆJKˆÙ]œ›ÝÜÙ\Ø\™˜Z[[˜X›Yˆ
[˜X›Y™X\ÛÛŠHOˆÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÐœ›ÝÜÙ\Ø\™˜Z[[œ][˜X›YH[˜X›YÈ	ÝYIÈˆ	Ù˜[ÙIÎÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÐœ›ÝÜÙ\Ø\™˜Z[[œ]™X\ÛÛˆH™X\ÛÛŽÂˆBˆØ]ÚÈBˆYˆ
[˜X›Y
HÂˆžHÂˆ˜Z[ËœÙ]’[œ]ØÚÏËŠ˜[ÙJNÂˆBˆØ]ÚÈBˆBˆKˆÙ]œ›ÝÜÙ\•ÙX”Ý\™˜XÙQ[˜X›Yˆ
[˜X›Y™X\ÛÛŠHOˆÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖœ›ÝÜÙ\•ÙX”Ý\™˜XÙR[œ][˜X›YH[˜X›YÈ	ÝYIÈˆ	Ù˜[ÙIÎÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖœ›ÝÜÙ\•ÙX”Ý\™˜XÙR[œ]™X\ÛÛˆH™X\ÛÛŽÂˆBˆØ]ÚÈBˆÙ]•ÙXÛÛ›Û\’[œ][˜X›Y
HY[˜X›Y
NÂˆKˆÙ]’[[Y\œÚ]™R[œ][˜X›Yˆ
[˜X›Y™X\ÛÛŠHOˆÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ’[[Y\œÚ]™R[œ][˜X›YH[˜X›YÈ	ÝYIÈˆ	Ù˜[ÙIÎÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ’[[Y\œÚ]™R[œ]™X\ÛÛˆH™X\ÛÛŽÂˆBˆØ]ÚÈBˆKˆÙ]œ›ÝÜÙ\”˜Z[XÝ[ÛœÐ[ÝÙYˆ
[ÝÙY™X\ÛÛŠHOˆÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÐœ›ÝÜÙ\”˜Z[XÝ[ÛœÐ[ÝÙYH[ÝÙYÈ	ÝYIÈˆ	Ù˜[ÙIÎÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÐœ›ÝÜÙ\”˜Z[XÝ[ÛœÔ™X\ÛÛˆH™X\ÛÛŽÂˆBˆØ]ÚÈBˆËÈ[ˆ‹Xœ›ÝÜÙ\‹]ÙX‹[Ù[Ü›Û\Ø][™È]\Ý›Ý\œÚ\Ý[HØÚÈBˆËÈØ\™˜Z[ˆHÛÛ›Û\ˆœšYÙHÝ\™\ÜÙ\È˜Z[XÝ[ÛœÈÚ[HH[Ù[ˆËÈ\ÈXÝ]™H[™ÛÛœÝ[Y\ÈHÛÜÙHYÙNÈ\›X[™[˜Z[ØÚÜÈ\™H™\Ù\™YˆËÈ›Üˆ™X[[[Y\œÚ]™HÝÛ™\œÚ\Üˆ^XÚ]]ÜšX[ØYÙ[ÝÛ™\œÚ\‚ˆÛÛœÝ[Ù[Û›P›ØÚÈH\Öœ›ÝÜÙ\•ÙX”[[YS[ÙJ
H	‰ˆ\Öœ›ÝÜÙ\•ÙX‘^\šY[˜ÙS[Ù[Y™™XÝ]™[PXÝ]™J
NÂˆYˆ
[[Ù[Û›P›ØÚÊHÂˆžHÂˆ˜Z[ËœÙ][œ]ØÚÙYËŠX[ÝÙY
NÂˆBˆØ]ÚÈBˆBˆžHÂˆ˜Z[ËœÙ]’[œ]ØÚÏËŠX[ÝÙY	‰ˆ\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
JNÂˆBˆØ]ÚÈBˆKˆÙ]œ›ÝÜÙ\•ÙX”˜Z[XÝ[ÛœÐ[ÝÙYˆ
[ÝÙY™X\ÛÛŠHOˆÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖœ›ÝÜÙ\•ÙX”˜Z[XÝ[ÛœÐ[ÝÙYH[ÝÙYÈ	ÝYIÈˆ	Ù˜[ÙIÎÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖœ›ÝÜÙ\•ÙX”˜Z[XÝ[ÛœÔ™X\ÛÛˆH™X\ÛÛŽÂˆBˆØ]ÚÈBˆKˆÙ]œ›ÝÜÙ\•ÙX“[Ù[XÝ[ÛœÐ[ÝÙYˆ
[ÝÙY™X\ÛÛŠHOˆÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖœ›ÝÜÙ\•ÙX“[Ù[XÝ[ÛœÐ[ÝÙYH[ÝÙYÈ	ÝYIÈˆ	Ù˜[ÙIÎÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖœ›ÝÜÙ\•ÙX“[Ù[XÝ[ÛœÔ™X\ÛÛˆH™X\ÛÛŽÂˆBˆØ]ÚÈBˆKˆÛ’[˜\šX[š[Û][ÛŽˆ
Y\ÜØYÙKÛ˜\ÚÝ
HOˆÂˆžHÂˆÛÛœÛÛK™\œ›ÜŠY\ÜØYÙKÛ˜\ÚÝ
NÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÒ[œ]ÝÛ™\œÚ\[˜\šX[š[Û][ÛˆHY\ÜØYÙNÂˆBˆØ]ÚÈBˆKˆJNÂˆžHÂˆÚ[™ÝË—×ÒSSÔ×ÒS”UÓÕÓ‘T”ÒTÔ‘TÔ•×ÈH

HOˆ˜[[ÜÒ[œ]ÝÛ™\œÚ\\™XÝÜË™Ù]™\ÜËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆÞ[˜Ò˜[SÔÒ[œ]ÝÛ™\œÚ\
	Ù\™XÝÜ‹Z[œÝ[Y	ÊNÂŸB™[˜Ý[ÛˆÙ]\ÜÍŽXYÛ›ÜÝXÜÊ
HÂˆÛÛœÝ›ÝÈH


HOˆÈžHÂˆ™]\›ˆ\™›Ü›X[˜ÙK››ÝÊ
NÂˆBˆØ]ÚÂˆ™]\›ˆÂˆHJJ
NÂˆÛÛœÝ[ÙHH


HOˆÈžHÂˆ™]\›ˆÝš[™Ê“[ÙQØ]K™Ù][ÙJ
JNÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
NÂˆÛÛœÝ˜Z[œšYÙHH


HOˆÈžHÂˆ™]\›ˆÙ]”˜Z[œšYÙJ
NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
NÂˆÛÛœÝ˜Z[Øš™XÝH


HOˆÈžHÂˆ™]\›ˆ˜Z[œšYÙOË›Øš™XÝÙÏÈ˜Z[œšYÙOËœ›ÛÝÏÈ˜Z[Ë›Øš™XÝÙÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
NÂˆÛÛœÝÝ\œÛÜ’YS\ÈH\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y[Y\Ý[\\Èˆ	‰ˆ›ÝÈˆˆÈX]›X^
X]œ›Ý[™
›ÝÈH\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y[Y\Ý[\\ÊJBˆˆ[Âˆ™]\›ˆÂˆ[ÙKˆœ™Y^™T›Ø™NˆÂˆÙX“ÛÜ˜Y”ØÚY[YˆHWÝÙX“ÛÜ˜Y‹ˆÙX“ÛÜ[›š[™ËˆÙX“ÛÜÝ\Ü[™Y›Ü’[[Y\œÚ]™KˆØ[”[•ÙX“ÛÜˆ


HOˆÈžHÂˆ™]\›ˆØ[”[•ÙX“ÛÜ
	ÙXYÛ›ÜÝXÜÉÊNÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÙX“ÛÜœ˜[YPÛÝ[ˆ\ÜÍŽÙX“ÛÜœ˜[YPÛÝ[ˆ\ÝÙX“ÛÜ[Y\Ý[\\Îˆ\ÜÍŽ\ÝÙX“ÛÜ[Y\Ý[\\È[ˆÙX“ÛÜYÙS\Îˆ\ÜÍŽ\ÝÙX“ÛÜ[Y\Ý[\\Èˆ	‰ˆ›ÝÈˆÈX]›X^
X]œ›Ý[™
›ÝÈH\ÜÍŽ\ÝÙX“ÛÜ[Y\Ý[\\ÊJHˆ[ˆ•ÙXY\\‘[˜X›Yˆ


HOˆÈžHÂˆ™]\›ˆH^•ÙXY\\Ëš\Ñ[˜X›YËŠ
NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ\Ýœ›ÝÜÙ\’[œ][Y\Ý[\\Îˆ\ÜÍŽ\Ýœ›ÝÜÙ\’[œ][Y\Ý[\\È[ˆœ›ÝÜÙ\’[œ]YÙS\Îˆ\ÜÍŽ\Ýœ›ÝÜÙ\’[œ][Y\Ý[\\Èˆ	‰ˆ›ÝÈˆÈX]›X^
X]œ›Ý[™
›ÝÈH\ÜÍŽ\Ýœ›ÝÜÙ\’[œ][Y\Ý[\\ÊJHˆ[ˆXÝ]™V”Ù\ÜÚ[ÛŽˆ


HOˆÈžHÂˆ™]\›ˆ\Ö”Ù\ÜÚ[ÛXÝ]™TØY™J
NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ‘^]™XÛÝ™\žT[™[™Ëˆ[[Y\œÚ]™Pœ›ÝÜÙ\“ÝÛ™\œÔÝ\Ü[™YˆÛT]X\˜[[™PXÝ]™NˆH^‘ÛT]X\˜[[™SØœÙ\™\‹ˆKˆ[š\›Û›Y[ˆÂˆÝÛ™\Žˆ˜[[ÜÕÛÜ›[š\›Û›Y[ÝÛ™\‹ˆ]\Ù][ˆ


HOˆÈžHÂˆ™]\›ˆØÝ[Y[™ØÝ[Y[[[Y[™]\Ù]š˜[[ÜÕÛÜ›[š\›Û›Y[ÝÛ™\ˆÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ]\Ù]›ÙNˆ


HOˆÈžHÂˆ™]\›ˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÕÛÜ›[š\›Û›Y[ÝÛ™\ˆÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ\Ý™\ÝÜ™P]ˆ\ÜÍŽ\Ýœ›ÝÜÙ\‘[š\›Û›Y[™\ÝÜ™P][ˆÜšYš\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆHYÜšYš\ÚX›NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆØÙ[™P˜XÚÙÜ›Ý[™ˆ


HOˆÈžHÂˆ™]\›ˆØÙ[™K˜˜XÚÙÜ›Ý[™ÈØÙ[™K˜˜XÚÙÜ›Ý[™\HÏÈ	Ü™\Ù[	Èˆ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ›ÙÑ[œÚ]Nˆ


HOˆÈžHÂˆ™]\›ˆØÙ[™K™›ÙÈ[œÝ[˜Ù[Ùˆ‘QK‘›ÙÑ^ˆÈØÙ[™K™›ÙË™[œÚ]Hˆ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÙXÝ[Û•š\ÝX[ÎˆÂˆ^\ÝÎˆH\ÙXÝ[Û•š\ÝX[Ëˆš\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆH\ÙXÝ[Û•š\ÝX[ÏËœ›ÛÝËš\ÚX›NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ[ÙNˆ


HOˆÈžHÂˆ™]\›ˆÙXÝ[Û•š\ÝX[ÏËœ™\Ù[][Û“[ÙHÏÈÙXÝ[Û•š\ÝX[ÏË›[ÙHÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ^Y\Žˆ


HOˆÈžHÂˆ™]\›ˆÙXÝ[Û•š\ÝX[ÏË›^Y\“[ÙHÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆKˆÚÚ[Ð˜XÚÙ›ÜˆÂˆ^\ÝÎˆH\ÚÚ[Ð˜XÚÙ›Üˆš\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆH\ÚÚ[Ð˜XÚÙ›ÜËœ›ÛÝËš\ÚX›NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ[ÙNˆ


HOˆÈžHÂˆ™]\›ˆÚÚ[Ð˜XÚÙ›ÜË›[ÙHÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ^Y\Žˆ


HOˆÈžHÂˆ™]\›ˆÚÚ[Ð˜XÚÙ›ÜË›^Y\“[ÙHÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆKˆ›Z[™Ð˜YÙNˆÂˆœ›ÝÜÙ\‘^\ÝÎˆHY›Z[™Ð˜YÙ\Ëˆ‘^\ÝÎˆHY›Z[™Ð˜YÙ\Ö‹ˆ•š\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆHY›Z[™Ð˜YÙ\ÖËœ›ÛÝËš\ÚX›NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆKˆ˜XÚÙ›ÜˆÂˆš\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆH^˜XÚÙ›Ü[[YKš\ÚX›NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ›Þ\š\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆH^›Þ\[[YKš\ÚX›NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ›Þ\›Ý]Nˆ


HOˆÈžHÂˆ™]\›ˆ›Þ\[[YKœ›Ý]HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆKˆKˆÝ\œÛÜ[™Ø\™˜Z[ˆÂˆ[œ][˜X›YˆH^•ÙXÛÛ›Û\’[œ][[YK™[˜X›Yˆ[Ù[XÝ]™NˆH^œ›ÝÜÙ\•ÙX“[Ù[[[YK˜XÝ]™Kˆ[Ù[Ú[™ˆœ›ÝÜÙ\•ÙX“[Ù[[[YKšÚ[™ˆ\Ý[Ù[ÛÜÙY]ˆ\ÜÍŽ\Ýœ›ÝÜÙ\“[Ù[ÛÜÙY][ˆÝ\œÛÜ”™\]Y\ÝYš\ÚX›Nˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YKœ™\]Y\ÝYš\ÚX›KˆÝ\œÛÜXÝX[Uš\ÚX›Nˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK˜XÝX[Uš\ÚX›KˆÝ\œÛÜ’\ÐXÝ]™TÚ[ˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YKš\ÐXÝ]™TÚ[ˆÝ\œÛÜ’YS\Ëˆ\ÝÝ\œÛÜ”ÙYY]ˆ\ÜÍŽ\Ýœ›ÝÜÙ\Ý\œÛÜ”ÙYY[Y\Ý[\\È[ˆ\ÝÝ\œÛÜ”\ÙNˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y\ÙKˆ\ÝÝ\œÛÜ”ÛÝ\˜ÙRYˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[YÛÝ\˜ÙRYˆ\ÝÝ\œÛÜ•\™Ù]˜[YNˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý˜[Y\™Ù]˜[YKˆ\Ý™XXÜ]Z\™T™X\ÛÛŽˆ\ÜÍŽœ›ÝÜÙ\Ý\œÛÜ”[[YK›\Ý™XXÜ]Z\™T™X\ÛÛ‹ˆ˜Z[œšYÙPXÝ]™NˆH\˜Z[œšYÙKˆ˜Z[Øš™XÝš\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆH\˜Z[Øš™XÝËš\ÚX›NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ˜Z[[œ]ØÚÙYˆ


HOˆÈžHÂˆ™]\›ˆH\˜Z[Ëš[œ]ØÚÙYH\˜Z[Ëž’[œ]ØÚÙYÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ›ØÝ\ÙY[™^ˆ


HOˆÈžHÂˆ™]\›ˆÙ]•ÙX”˜Z[›ØÝ\Ò[™^

NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÝ™\’Ú[™ˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\ËšÚ[™ÏÈ[ˆÝ™\Ø\™[™^ˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\Ë˜Ø\™[™^ÏÈ[ˆÝ™\’[™ˆ•ÙXÛÛ›Û\’[œ][[YKšÝ™\’[™ˆ˜]’[™ˆ•ÙXÛÛ›Û\’[œ][[YK›˜]’[™ˆ›Þ\ÝXÚÓX\ÙPXÝ]™Nˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙPXÝ]™Kˆ›Þ\ÝXÚÓX\ÙR[™ˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙR[™ˆ›Þ\ÝXÚÓX\ÙP^\Îˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙP^\Ëˆ›Þ\ÝXÚÓX\ÙQ\™XÝ[ÛŽˆ•ÙXÛÛ›Û\’[œ][[YKš›Þ\ÝXÚÓX\ÙQ\™XÝ[Û‹ˆ\Ý˜Z[^\ÎˆÈ‹‹ž•ÙXÛÛ›Û\’[œ][[YK›\Ý˜Z[^\ÈKˆÛTÚ[\XÝ]™Nˆ•ÙX‘ÛTÚ[\”[[YK˜XÝ]™KˆÛTÚ[\’Ý™\’Ú[™ˆ•ÙX‘ÛTÚ[\”[[YKšÝ™\ËšÚ[™ÏÈ[ˆKˆ\ÜÍŽR[[Y\œÚ]™TÙXÝ[Û“˜]šYØ][ÛŽˆÂˆ‹‹œ\ÜÍŽS\Ý[[Y\œÚ]™T›Ý]Q[žKˆXÝX[›Ý]S›ÝÎˆÝš[™Ê›Ý]H	ÚÛYIÊKˆ[ÙS›ÝÎˆ[ÙKˆÛYT›Ý]SX\ˆTÔÍŽWÒSSQT”ÒU‘WÒÓQWÔ“ÕUWÐ–WÒS‘VˆÝ\œ™[›Ý]R][PÛÝ[ˆ


HOˆÈžHÂˆ™]\›ˆ\ÜÍŽQÙ][[Y\œÚ]™T›Ý]R][PÛÝ[
›Ý]JNÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆXÝ]™R[[Y\œÚ]™R[™^ˆ


HOˆÈžHÂˆ™]\›ˆÙ]XÝ]™R[[Y\œÚ]™T˜Z[[™^

NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆXÝ]™T™\Ù[\“ÝÛ™\“›ÝÎˆ


HOˆÈžHÂˆ™]\›ˆÙ]XÝ]™T˜Z[™\Ù[\“ÝÛ™\Š
NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ[\˜XÝ]™T›ÛÝÓ›ÝÎˆ


HOˆÈžHÂˆ™]\›ˆÙ]’[[Y\œÚ]™R[\˜XÝ[Û”›ÛÝÊ
K›[™ÝÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆKˆ\ÜÍŽ’[[Y\œÚ]™T›Ý]T™\Ù[][Û”Ü]ˆÂˆ‹‹œ\ÜÍŽ”›Ý]T™\Ù[][Û”›Ø™KˆXÝ]™S[ÙS›ÝÎˆ[ÙKˆXÝ]™T›Ý]S›ÝÎˆÝš[™Ê›Ý]H	ÚÛYIÊKˆœ›ÝÜÙ\”™\Ù[][Û”]X\˜[[™Yˆ\ÜÍŽœ›ÝÜÙ\”›Ý]T™\Ù[][Û”]X\˜[[™YˆÛU\]Üš]\”]X\˜[[™Yˆ\ÜÍŽ‘ÛU\]Üš]\”]X\˜[[™Yˆœ›ÝÜÙ\”™\ÝÜ™T™\^PXÝ]™Nˆ\ÜÍŽœ›ÝÜÙ\”™\ÝÜ™T™\^PXÝ]™KˆÛU\]Üš]\’\Õ\[™Îˆ


HOˆÈžHÂˆ™]\›ˆH]\]Üš]\Ëš\Õ\[™ÎÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÛPØ\™˜Z[š\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆH\˜Z[Ë›Øš™XÝÙËš\ÚX›NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ›ØÚÙYØ\™˜Z[˜[œÚ][ÛŽˆ


HOˆÈžHÂˆ™]\›ˆÚ[™ÝË—×ÒSSÔ×ÔTÔÍŽÌ—ÓTÕÐ“ÐÒÑQÐÐT‘RSÕS”ÒUSÓ—×ÈÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ[[Y\œÚ]™T˜Z[][SX™[Ó›ÝÎˆ


HOˆÈžHÂˆ™]\›ˆ
[[Y\œÚ]™PØ\™˜Z[Ë™Ù]][\ÏËŠ
HÏÈ×JK›X\

][JHOˆÝš[™Ê][OË›X™[ÏÈ][OË]HÏÈ	ÉÊJK™š[\Š›ÛÛX[ŠNÂˆBˆØ]ÚÂˆ™]\›ˆ×NÂˆHJJ
Kˆ[[Y\œÚ]™T˜Z[][PÛÝ[›ÝÎˆ


HOˆÈžHÂˆ™]\›ˆ
[[Y\œÚ]™PØ\™˜Z[Ë™Ù]][\ÏËŠ
HÏÈ×JK›[™ÝÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÜ]X[˜Z[XÝ]™T›Ý]S›ÝÎˆ


HOˆÈžHÂˆ™]\›ˆÜ]X[Ø\™˜Z[Ëœ›Ý]HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆKˆ\˜ÔÜ[™NˆÂˆ^\ÝÎˆHX\˜ÔÜ[™LÑˆ[˜X›Yˆ


HOˆÈžHÂˆ™]\›ˆHX\˜ÔÜ[™LÑË™[˜X›YÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆš\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆHX\˜ÔÜ[™LÑË™Ü›Ý\Ëš\ÚX›NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ^]XÝ]™Nˆ\ÖX›Ý]\˜Ñ^]XÝ]™J
Kˆ\ÙNˆ\˜ÔÜ[™LÑË™[˜X›Y	‰ˆ\˜ÔÜ[™LÑË™Ü›Ý\Ëš\ÚX›HÈ	ÔTÔÍŽKŒMÎKY\™XÝ]š\ÚX›IÈˆ	ÚY[‰Ëˆ›Ý]KˆKˆNÂŸB‹ËÈTÔÍŽKŒMLŽˆXÙ[Y[Û›KˆH›Ü›Y\ˆ\š[ÙXÈX]\šX[ÝÙY\Ø\ÈB‹ËÈÛÛ\][™ÈX]\šX[]]Üš]H[™\È[[[Û˜[H™[[Ý™Y‚˜ÛÛœÝ”ØÙ[™Uš\ÝX[^Y\’\™[ØXÚHH™]ÈÙXZÓX\

NÂ˜ÛÛœÝ”ØÙ[™Uš\ÝX[^Y\•\ÜÚ][ÛˆH™]È‘QK•™XÝÜŒÊ
NÂ™[˜Ý[Ûˆ\™[–”ØÙ[™Uš\ÝX[^Y\Š›ÛÝØØ[KØØ[‹™[™\“Ü™\‹[ÙJHÂˆYˆ
\›ÛÝ
Bˆ™]\›ŽÂˆÛÛœÝÛÜ›ÜÈH˜[œÙ›Ü›V‘œ›ÛÝYÙSØØ[ÕÛÜ›
ØØ[KØØ[‹”ØÙ[™Uš\ÝX[^Y\•\ÜÚ][ÛŠNÂˆ]˜[œÙ›Ü›PÚ[™ÙYH˜[ÙNÂˆYˆ
›ÛÝœÜÚ][Û‹™\Ý[˜ÙUÔÜ]X\™Y
ÛÜ›ÜÊHˆŒJHÂˆ›ÛÝœÜÚ][Û‹˜ÛÜJÛÜ›ÜÊNÂˆ˜[œÙ›Ü›PÚ[™ÙYHYNÂˆBˆžHÂˆÛÛœÝÝYÙT]X]H[œÝ\™V‘œ›ÛÝYÙT›ÛÝ

Kœ]X]\›š[ÛŽÂˆYˆ
X]˜XœÊ›ÛÝœ]X]\›š[Û‹™Ý
ÝYÙT]X]
JHŽNNNNNJHÂˆ›ÛÝœ]X]\›š[Û‹˜ÛÜJÝYÙT]X]
NÂˆ˜[œÙ›Ü›PÚ[™ÙYHYNÂˆBˆBˆØ]ÚÈBˆÛÛœÝš[ÜˆH”ØÙ[™Uš\ÝX[^Y\’\™[ØXÚK™Ù]
›ÛÝ
NÂˆYˆ
\š[Üˆš[Ü‹›[ÙHOOH[ÙHš[Ü‹œ™[™\“Ü™\ˆOOH™[™\“Ü™\ˆ›ÛÝ\Ù\‘]OËž•š\ÝX[^Y\‘\HOOHYJHÂˆ›ÛÝ\Ù\‘]Kž•š\ÝX[^Y\‘\HH˜[ÙNÂˆ”ØÙ[™Uš\ÝX[^Y\’\™[ØXÚKœÙ]
›ÛÝÈ[ÙK™[™\“Ü™\ˆJNÂˆ›ÛÝ˜]™\œÙJ
Ú[
HOˆÂˆYˆ
Ú[œ™[™\“Ü™\ˆOOH™[™\“Ü™\ŠBˆÚ[œ™[™\“Ü™\ˆH™[™\“Ü™\ŽÂˆJNÂˆBˆYˆ
›ÛÝœ™[™\“Ü™\ˆOOH™[™\“Ü™\ŠBˆ›ÛÝœ™[™\“Ü™\ˆH™[™\“Ü™\ŽÂˆYˆ
˜[œÙ›Ü›PÚ[™ÙY
Bˆ›ÛÝ\]SX]š^ÛÜ›
˜[ÙJNÂŸB™[˜Ý[Ûˆ[œÝ\™V’˜[[ÜÐ˜YÙT™\Ù[\Š
HÂˆYˆ
^’˜[[ÜÐ˜YÙT™\Ù[\ŠHÂˆ’˜[[ÜÐ˜YÙT™\Ù[\ˆH™]È’˜[[ÜÐ˜YÙT™\Ù[\Š—ÑÓ—ÐQÑWÕT“
NÂˆžHÂˆ”ØÙ[™K˜Y
’˜[[ÜÐ˜YÙT™\Ù[\‹œ›ÛÝ
NÂˆBˆØ]ÚÈBˆžHÂˆ”ÙXÝ[Û’Y[]U˜[œÙ›Ü›PÛÛ›Û\Ëœ™XÛÛ˜Ú[U\™Ù]Ê	Ø˜YÙK\™\Ù[\‹XÜ™X]Y	ËYJNÂˆBˆØ]ÚÈBˆBˆYˆ
^˜YÙTØØ[P[š[X][ÛÛÛ›Û\ŠHÂˆ˜YÙTØØ[P[š[X][ÛÛÛ›Û\ˆH™]È˜YÙTØØ[P[š[X][ÛÛÛ›Û\ŠÂˆ\™Ù]ˆ’˜[[ÜÐ˜YÙT™\Ù[\‹œØØ[T]›Ýˆ›\•\™Ù]ˆ’˜[[ÜÐ˜YÙT™\Ù[\‹˜›\”]›Ýˆ^[\Ý]™[Îˆ”Ü]X[^[\Ý]™[ËˆÙ]”Ù\ÜÚ[ÛŽˆ

HOˆ™[™\™\‹ž‹™Ù]Ù\ÜÚ[ÛŠ
KˆY˜][ØØ[NˆKˆ[”ØØ[NˆKˆ\˜][Û“\ÎˆÌŒˆ›\‘\˜][Û“\ÎˆŒˆ[š]X[ØØ[U\™Ù]ˆÚ\™Y”ÙXÝ[Û“˜]šYØ][Û]]Üš]K™Ù]XÝ]™Q\ØÜš\ÜŠ
OËš\Ô›Ú™XÝÑÛXZ[‚ˆÈ	Ú[‰Âˆˆ	ÙY˜][	ËˆJNÂˆBˆ™]\›ˆ’˜[[ÜÐ˜YÙT™\Ù[\ŽÂŸB™[˜Ý[Ûˆ\]V’˜[[ÜÐ˜YÙT™\Ù[\ŠH
HÂˆÛÛœÝ[[Y\œÚ]™HH“[ÙQØ]K™Ù][ÙJ
HOOH	Þ‹]œ‰È“[ÙQØ]K™Ù][ÙJ
HOOH	Þ‹X\‰ÎÂˆÛÛœÝ™\Ù[\ˆH[œÝ\™V’˜[[ÜÐ˜YÙT™\Ù[\Š
NÂˆYˆ
Z[[Y\œÚ]™JHÂˆžHÂˆ™\Ù[\‹œÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆËÈÜÚ][Ûˆ™[Û™ÜÈ^Û\Ú]™[HÈ”ÙXÝ[Û’Y[]U˜[œÙ›Ü›PÛÛ›Û\‹‚ˆËÈ\È™\Ù[\ˆ\]HÝÛœÈš\ÚXš[]H[™˜YÙHÜ[ˆÛ›K‚ˆžHÂˆYˆ
™\Ù[\‹œ›ÛÝ\Ù\‘]Kš˜[[ÜÖ•˜[œÙ›Ü›P]]Üš]HOOH	Ö”ÙXÝ[Û’Y[]U˜[œÙ›Ü›PÛÛ›Û\Ž\[™ËX[™X˜YÙK\ÜÚ][Û‹[Û›IÊHÂˆ[œÝ\™V”ÙXÝ[Û’Y[]U˜[œÙ›Ü›PÛÛ›Û\Š
Kœ™XÛÛ˜Ú[U\™Ù]Ê	Ø˜YÙK\™\Ù[\‹Y[œ›Û	ËYJNÂˆBˆBˆØ]ÚÈBˆžHÂˆ™\Ù[\‹œÙ]š\ÚX›JYJNÂˆBˆØ]ÚÈBˆžHÂˆ™\Ù[\‹\]JYJNÂˆBˆØ]ÚÈBŸB‹ËÈTÔÍŽKŒLŒÈ8 %]™[\ÛÝ\˜ÙYˆ™\Ù[\ˆØZÙH™YÚ\ÝžK‚‹ËÂ‹ËÈ‘œ˜[YH™[XZ[œÈH™[™\™\‹Ú[œ]ÛØÚË]]\È›ÈÛ™Ù\ˆH]]Üš]B‹ËÈ]\ØÛÝ™\œÈ™\Ù[\ˆÛÜšÈžH™XZ[[™ÈÚYÛ˜]\™\ËˆÙ[X[XÈ]]][ÛœÂ‹ËÈX›\Ú\YØZÙH]™[ÎÈ™\Ù[\œÈ™[XZ[ˆÜ›X[[ˆÛ™H]\›Z[š\ÝXÂ‹ËÈ™XÛÛ˜Ú[X][Û‹Üˆ[\Ü˜\š[HÝÛˆ›Ý[™Yœ˜[YKØØY[˜ÙYÛÜšÈ[[Z\‚‹ËÈ^XÚ]ÛÜšÈÝ]H™]\›œÈÈÜ›X[‚˜ÛÛœÝTÔÍŽLLŒ×ÐSÔ‘TÑS•T”ÈHØš™XÝ™œ™Y^™JÂˆ	Ú˜[[ÜËX˜YÙK\™\Ù[\‰Ëˆ	ÛÝÛ™\œÚ\\™XY[Ù[\™\Ù[\‰ËˆËÈ[š\›Û›Y[œ˜Z[ˆ\È[[[Û˜[H^ÛYYœ›ÛH›ÛÝÝ˜\ˆ]\ÈÛÚÙ[‚ˆËÈÛ›HžH^XÚ]]ÜšX[Ø]]Û›Û[Ý\ÈÙ[X[XÈXÝ]˜][Ûˆ]™[Ë‚ˆ	ÜÝYÙK\™\Ù[\‰Ëˆ	Ü˜Z[\™\Ù[\‰Ëˆ	ØX›Ý]X\˜Ë\™\Ù[\‰Ëˆ	ÜÜÝYÚ\™\Ù[\‰Ëˆ	ÜÜ]X[]šY[Ë[[Ù[\™\Ù[\‰Ëˆ	ØÛÛ›ÛË[YYXK\™\Ù[\‰Ëˆ	Ü[™[Ë\ÝÜ˜YÙK\™\Ù[\‰Ëˆ	Ø]]Ü™Y[Ý™\›^K\™\Ù[\‹\Þ[˜ÉËˆ	ÙÝZY[˜ÙK\™\Ù[\‰Ëˆ	Ø\ÜÙ]]Ø\›]\\[[YIË—JNÂ˜ÛÛœÝTÔÍŽLLŒ×Ô“ÕUWÓVSÕUÔ‘TÑS•T”ÈHØš™XÝ™œ™Y^™JÂˆ	Ú˜[[ÜËX˜YÙK\™\Ù[\‰Ëˆ	ÛÝÛ™\œÚ\\™XY[Ù[\™\Ù[\‰Ëˆ	ÜÝYÙK\™\Ù[\‰Ëˆ	Ü˜Z[\™\Ù[\‰Ëˆ	ØX›Ý]X\˜Ë\™\Ù[\‰Ëˆ	ÜÜÝYÚ\™\Ù[\‰Ëˆ	ÜÜ]X[]šY[Ë[[Ù[\™\Ù[\‰Ëˆ	ØÛÛ›ÛË[YYXK\™\Ù[\‰Ëˆ	Ü[™[Ë\ÝÜ˜YÙK\™\Ù[\‰Ëˆ	Ø]]Ü™Y[Ý™\›^K\™\Ù[\‹\Þ[˜ÉËˆ	ÙÝZY[˜ÙK\™\Ù[\‰Ë—JNÂ™[˜Ý[Ûˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊ™\Ù[\œËÛÝ\˜ÙK™X\ÛÛŠHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKØZÙJÈ™\Ù[\œËÛÝ\˜ÙK™X\ÛÛˆJNÂŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š™\Ù[\‹›ÝÊHÂˆ™]\›ˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKZÙT[Š™\Ù[\‹›ÝÊNÂŸB‹ËÈTÔÍŽKŒÎMÈ8 %™\ÝÜ™HHTÔÍŽKŒMÌËÔTÔÍŽKŒMÎH\˜Èš[š]K]ÛÜšÈœšYÙK‚‹ËÈH\ÝÜšXØ[\˜ÈX›\Ú\ÈHÙ[X[XÈœ˜[YK]ÛÜšÈ]™[Ú[ˆHYX\‹ØØ\™‹ËÈ˜[œÚ][Ûˆ™YYÈ[š[X][ÛŽÈXZ[ˆ™[XZ[œÈHÛÛHÝÛ™\ˆÙˆHØZÙH™YÚ\ÝžK‚›]\ÜÍŽLMÌÓ\ÝX›Ý]\˜Ô™\Ù[\”[]HÂžHÂˆÛÛœÝ[[YHHÚ[™ÝÎÂˆYˆ
\[[YK—×ÒSSÔ×ÔTÔÍŽLMÌ×ÐTÔÔS‘WÑ”SQWÕÓÔ’×Ð”’QÑW×ÊHÂˆ[[YK—×ÒSSÔ×ÔTÔÍŽLMÌ×ÐTÔÔS‘WÑ”SQWÕÓÔ’×Ð”’QÑW×ÈHYNÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	Ú˜[[ÜÎ˜\˜ÜÜ[™KYœ˜[YK]ÛÜšÉË
]™[
HOˆÂˆÛÛœÝ™X\ÛÛˆHÝš[™Ê]™[Ë™]Z[Ëœ™X\ÛÛˆÏÈ	ÜÙ[X[XË\Ù[XÝ[Û‰ÊNÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKØZÙQœ˜[YUÛÜšÊ	ØX›Ý]X\˜Ë\™\Ù[\‰Ë	Ø\˜ÜÜ[™KYš[š]K]˜[œÚ][Û‰Ë	Ü™\Ù[\‹\Ý]IËTÔÍŽKŒMÌÎ‰Ü™X\ÛÛŸX
NÂˆJNÂˆBŸB˜Ø]ÚÈB™[˜Ý[Ûˆ\ÜÍŽLMÌÔ™\ÛÛ™PX›Ý]\˜Ô™\Ù[\‘
›ÝË˜[˜XÚÑ
HÂˆÛÛœÝ[\ÙYH\ÜÍŽLMÌÓ\ÝX›Ý]\˜Ô™\Ù[\”[]ˆˆÈ
›ÝÈH\ÜÍŽLMÌÓ\ÝX›Ý]\˜Ô™\Ù[\”[]
HÈLˆˆ˜[˜XÚÑÂˆ\ÜÍŽLMÌÓ\ÝX›Ý]\˜Ô™\Ù[\”[]H›ÝÎÂˆ™]\›ˆ‘QK“X]][Ë˜Û[\
[X™\‹š\Ñš[š]J[\ÙY
HÈ[\ÙYˆ˜[˜XÚÑHÈŒJNÂŸB™[˜Ý[Ûˆ\ÜÍŽLMÌÔ™XÛÛ˜Ú[PX›Ý]\˜Ñš[š]UÛÜšÊÜ[™K™X\ÛÛŠHÂˆYˆ
Ü[™OËš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
JHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKØZÙQœ˜[YUÛÜšÊ	ØX›Ý]X\˜Ë\™\Ù[\‰Ë	Ø\˜ÜÜ[™KYš[š]K]˜[œÚ][Û‰Ë	Ü™\Ù[\‹\Ý]IËTÔÍŽKŒMÌÎ‰Ü™X\ÛÛŸN˜XÝ]™X
NÂˆ™]\›ŽÂˆBˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÙ]XÝ]š]JÂˆ™\Ù[\Žˆ	ØX›Ý]X\˜Ë\™\Ù[\‰ËˆXÝ]š]NˆÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	ØX›Ý]X\˜Ë]š\ÚX›K[Ü‹Y^]]˜[œÚ][Û‰Ë[\˜[\ÎˆˆKˆÛÝ\˜ÙNˆ	Ü™\Ù[\‹\Ý]IËˆ™X\ÛÛŽˆTÔÍŽKŒMÌÎ‰Ü™X\ÛÛŸNœÙ]YˆJNÂŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÐÛÛ›™XÝYÛÛ›Û\”Ý]\Ê’[œ]
HÂˆžHÂˆ™]\›ˆ
’[œ]™Ù]ÛÛ›Û\”Ý]\ÏËŠ
HÏÈ×JK™š[\Š
[žJHOˆHY[žOË˜ÛÛ›™XÝY
NÂˆBˆØ]ÚÂˆ™]\›ˆ×NÂˆBŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÒ\Ö‘Ü˜X“˜]šYØ][Û•ÛÜšÊ’[œ]
HÂˆYˆ
’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XÝ]™PÛÛ›Û\’[™^OH[
Bˆ™]\›ˆYNÂˆÛÛœÝÝ]\ÈH\ÜÍŽLLŒÐÛÛ›™XÝYÛÛ›Û\”Ý]\Ê’[œ]
NÂˆ™]\›ˆÝ]\ËœÛÛYJ
[žJHOˆHJ[žKœÜ]YY^™T™\ÜÙY[žKœÜ]YY^™R\Ý™\ÜÙY
JNÂŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÒ\Ö•[XœÝXÚÓ˜]šYØ][Û•ÛÜšÊ’[œ]
HÂˆÛÛœÝÝ]\ÈH\ÜÍŽLLŒÐÛÛ›™XÝYÛÛ›Û\”Ý]\Ê’[œ]
NÂˆYˆ
ÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ëš\Ñ\™XÝ[Û˜[[œ]ÛÜšÏËŠÝ]\ÊJBˆ™]\›ˆYNÂˆYˆ
“Ü\˜][™Ò[œÝXÝ[ÛœÐ]]Ü™Y[™[™\Ù[\Ëš\ÐXÝ]™T›ÝÔØÜ›ÛÛÜšÏËŠ
JBˆ™]\›ˆYNÂˆYˆ
”Ü]X[^[\ÝRT[[YOËš\Ñ\™XÝ[Û˜[[œ]X\ÙOËŠ
JBˆ™]\›ˆYNÂˆYˆ
”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\Ëš\ÐXÝ]™T›ÝÔØÜ›ÛÛÜšÏËŠ
JBˆ™]\›ˆYNÂˆYˆ
’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YKšÜš^›Û[]ÚYˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK™\XØ[]ÚYˆ’[[Y\œÚ]™PÛÛ›Û\“˜]”[[YK›X\ÙTÛÝ\˜ÙRYOH[
Bˆ™]\›ˆYNÂˆÛÛœÝXÝ]™T™\Ù[\ˆH


HOˆÈžHÂˆ™]\›ˆÙ]XÝ]™R[[Y\œÚ]™T˜Z[™\Ù[\Š
NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
NÂˆÛÛœÝ[[Y\œÚ]™PØ\™˜Z[ÜšY[ÙHHXÝ]™T™\Ù[\ˆOOH[[Y\œÚ]™PØ\™˜Z[‚ˆ	‰ˆ
XÝ]™T™\Ù[\Ë™Ù]™\]Y\ÝY^[Ý]ËŠ
HÏÈ^[Ý]
HOOH	ÙÜšY	ÎÂˆÛÛœÝ™\ÚÛH[[Y\œÚ]™PØ\™˜Z[ÜšY[ÙBˆÈ—ÒSSQT”ÒU‘WÐÐT‘ÔRSÑÔ’QÔÕPÒ×ÑS‘ÐQÑWÕ‘TÒÓˆˆ—ÒSSQT”ÒU‘WÔÕPÒ×ÑPQ“Ó‘NÂˆ™]\›ˆÝ]\ËœÛÛYJ
[žJHOˆÂˆÛÛœÝH[[Y\œÚ]™PØ\™˜Z[ÜšY[ÙH	‰ˆ[X™\‹š\Ñš[š]J[X™\Š[žKœ˜]Õ[XœÝXÚÖ
JBˆÈ[X™\Š[žKœ˜]Õ[XœÝXÚÖ
Bˆˆ[X™\Š[žK[XœÝXÚÖ
HÂˆÛÛœÝHH[[Y\œÚ]™PØ\™˜Z[ÜšY[ÙH	‰ˆ[X™\‹š\Ñš[š]J[X™\Š[žKœ˜]Õ[XœÝXÚÖJJBˆÈ[X™\Š[žKœ˜]Õ[XœÝXÚÖJBˆˆ[X™\Š[žK[XœÝXÚÖJHÂˆ™]\›ˆX]˜XœÊ
Hˆ™\ÚÛX]˜XœÊJHˆ™\ÚÛÂˆJNÂŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÒ\ÐXÝ]™T˜Z[™\Ù[\•ÛÜšÊ
HÂˆžHÂˆYˆ
Y˜][’Ý™\‘ÛÝÔÝ]SXXÚ[™Kš\ÐXÝ]™Qœ˜[YUÛÜšÊ
JBˆ™]\›ˆYNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
\ÜÍŽNL’\Ô›Ú™XÝÑ[žT™\Ù[\•ÛÜšÏËŠ
JBˆ™]\›ˆYNÂˆBˆØ]ÚÈBˆÛÛœÝXÝ]™HHÙ]XÝ]™R[[Y\œÚ]™T˜Z[™\Ù[\ËŠ
NÂˆYˆ
XÝ]™H	‰ˆ\[ÙˆXÝ]™Kš\ÐXÝ]™Qœ˜[YUÛÜšÈOOH	Ù[˜Ý[Û‰ÊHÂˆžHÂˆYˆ
XÝ]™Kš\ÐXÝ]™Qœ˜[YUÛÜšÊ
JBˆ™]\›ˆYNÂˆBˆØ]ÚÈBˆBˆžHÂˆYˆ
[[Y\œÚ]™PØ\™˜Z[Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
JBˆ™]\›ˆYNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
Ü]X[Ø\™˜Z[Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
JBˆ™]\›ˆYNÂˆBˆØ]ÚÈBˆËÈTÔÍŽKŒLˆ8 %ÛÛ›Û\ˆ˜]šYØ][Ûˆ\ÈÕÓ‘Q˜Z[ÛÜšËˆTÔÍŽKŒLIÜÂˆËÈ™[[Ý˜[ÙˆH\‹[[Ý™[Y[ØZÙHÜ[H
ËLŠH^ÜÙY]\È™YXØ]BˆËÈ™]™\ˆÛZ[YYHœ›ÝÜÙ\‹PØ\™˜Z[œšYÙH]Ü˜X‹Ý[XœÝXÚÈ˜]šYØ][Û‚ˆËÈXÝX[Hš]™\ÎˆY\ˆHÚ[™ÛHÜ˜X‹\Ý\ØZÙKH[™H™XÛÛ˜Ú[YÂˆËÈÛY\ZYY˜YË˜Z[œšYÙK\]J
HÝÜYY˜[˜Ú[™ËH[™^œ›Þ™BˆËÈZY[\œ[™HÝ[HÜÝYÚÛ˜\ÚÝÛ[\Y›ØÝ\È˜XÚÈÈØ\™‚ˆËÈÝÛ™\œÚ\[\ËXÜ]Z\™YÛ˜ÙH[™Ù[‹\™[X\Ú[™ÈÛˆÛÛ\][ÛŽ‚ˆËÈKˆ[ˆ[™ØYÙYÜ˜XˆÙ\Ý\™H\ÈÛÜšÈ[[HÜ]YY^™H™[X\Ù\ÎÂˆËÈ‹ˆ‹\ÚYH˜YËÛ[ÛY[[H\ÈÛÜšÈ[[H[ÛY[[HXØ^\ÎÂˆËÈËˆH˜Z[œšYÙH\ÈÛÜšÈÚ[H˜YÙÚ[™ËØ\œžZ[™È[ÛY[[KÜ‚ˆËÈ[š[X][™È]È[™^ÝØ\™HÛÛ[Z]Y\™Ù]
Ù]JK‚ˆžHÂˆYˆ
’[[Y\œÚ]™QÜ˜X“˜]”[[YK˜XÝ]™PÛÛ›Û\’[™^OH[
Bˆ™]\›ˆYNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
˜YÙÚ[™ÈX]˜XœÊ[ÛY[[U™[ØÚ]JHˆŒ
Bˆ™]\›ˆYNÂˆBˆØ]ÚÈBˆžHÂˆÛÛœÝœšYÙHHÙ]”˜Z[œšYÙJ
NÂˆYˆ
œšYÙH	‰ˆ\[ÙˆœšYÙKš\ÐXÝ]™T˜Z[[Ý[ÛˆOOH	Ù[˜Ý[Û‰È	‰ˆœšYÙKš\ÐXÝ]™T˜Z[[Ý[ÛŠ
JBˆ™]\›ˆYNÂˆBˆØ]ÚÈBˆ™]\›ˆ˜[ÙNÂŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™PØ\™˜Z[ÜšYXÝ]™J
HÂˆYˆ
\\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™S[ÙJ
JBˆ™]\›ˆ˜[ÙNÂˆžHÂˆÛÛœÝ™\Ù[\ˆHÙ]XÝ]™R[[Y\œÚ]™T˜Z[™\Ù[\Š
NÂˆ™]\›ˆ™\Ù[\ˆOOH[[Y\œÚ]™PØ\™˜Z[‚ˆ	‰ˆ™\Ù[\Ëš\ÚX›HOOH˜[ÙBˆ	‰ˆ
™\Ù[\Ë™Ù]™\]Y\ÝY^[Ý]ËŠ
HÏÈ^[Ý]
HOOH	ÙÜšY	ÎÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆBŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™PØ\™˜Z[ÜšYÜÝYÚÛÜšÊ
HÂˆYˆ
\\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™PØ\™˜Z[ÜšYXÝ]™J
JBˆ™]\›ˆ˜[ÙNÂˆžHÂˆYˆ
[[Y\œÚ]™PØ\™˜Z[Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
JBˆ™]\›ˆYNÂˆBˆØ]ÚÈBˆžHÂˆ™]\›ˆ\Ü]X[ÜÝYÚÑš\Ð]\™Ù]

NÂˆBˆØ]ÚÂˆ™]\›ˆYNÂˆBŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[TÜÝYÚÛÜšÊ™X\ÛÛŠHÂˆÛÛœÝÞ[^XÝ]™HH\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™S[ÙJ
H	‰ˆHZ[[Y\œÚ]™RÛÙÜ˜\XÔÞ[^ÜÝYÚËš\Ñ[˜X›YËŠ
NÂˆYˆ
\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™PØ\™˜Z[ÜšYÜÝYÚÛÜšÊ
JHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÙ]XÝ]š]JÂˆ™\Ù[\Žˆ	ÜÜÝYÚ\™\Ù[\‰ËˆXÝ]š]NˆÈÚ[™ˆ	Ùœ˜[YK]ÛÜšÉËÝÛ™\Žˆ	Ú[[Y\œÚ]™KXØ\™\˜Z[YÜšYXØ\™\™[]]™K\ÜÝYÚ	ÈKˆÛÝ\˜ÙNˆ	ÜÜÝYÚXÛÛ[Z]	Ëˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸN™ÜšYXØ\™\™[]]™K[[Ýš[™ØˆJNÂˆBˆ[ÙHYˆ
Þ[^XÝ]™JHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÙ]XÝ]š]JÂˆ™\Ù[\Žˆ	ÜÜÝYÚ\™\Ù[\‰ËˆXÝ]š]NˆÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	Ú[[Y\œÚ]™K\Þ[^\ÜÝYÚX[š[X][Û‰Ë[\˜[\ÎˆˆKˆÛÝ\˜ÙNˆ	ÜÜÝYÚXÛÛ[Z]	Ëˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸNœÞ[^XXÝ]™XˆJNÂˆBˆ[ÙHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÛY\
	ÜÜÝYÚ\™\Ù[\‰Ë	ÜÜÝYÚXÛÛ[Z]	Ë	Ü™X\ÛÛŸN™Ü›X[
NÂˆBŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊ™X\ÛÛŠHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKØZÙQœ˜[YUÛÜšÊ	Ü˜Z[\™\Ù[\‰Ë	ØXÝ]™KZ[[Y\œÚ]™K\˜Z[\™\Ù[\‰Ë	Ü˜Z[]ÛÜšÉË™X\ÛÛŠNÂˆYˆ
\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™PØ\™˜Z[ÜšYXÝ]™J
JHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKØZÙQœ˜[YUÛÜšÊ	ÜÜÝYÚ\™\Ù[\‰Ë	Ú[[Y\œÚ]™KXØ\™\˜Z[YÜšYXØ\™\™[]]™K\ÜÝYÚ	Ë	ÜÜÝYÚXÛÛ[Z]	Ë	Ü™X\ÛÛŸN™ÜšY\ÜÝYÚ
NÂˆBŸB™Y˜][’Ý™\‘ÛÝÔÝ]SXXÚ[™KœÙ]™\]Y\Ýš[š]Qœ˜[YUÛÜšÊ
™X\ÛÛŠHOˆÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊTÔÍŽKŒŒÎšÝ™\‹YÛÝÎ‰Ü™X\ÛÛŸX
NÂŸJNÂ™Y˜][ŒÑÛÝÓ[ÙP]]Üš]KœÝXœØÜšX™J
Û˜\ÚÝ
HOˆÂˆžHÂˆY˜][’[\˜XÝ[Û•\™Ù]™YÚ\ÝžK››ÝU\™Ù]Ý]PÚ[™ÙY
[TÔÍŽKŒŒÎŒÙYÛÝË[[ÙN‰ÜÛ˜\ÚÝœ™]š\Ú[ÛŸN‰ÜÛ˜\ÚÝœ™X\ÛÛŸX
NÂˆBˆØ]ÚÈBˆžHÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊTÔÍŽKŒŒÎŒÙYÛÝË[[ÙN‰ÜÛ˜\ÚÝœ™X\ÛÛŸX
NÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖŒÑÛÝÓÝ™\˜[HÛ˜\ÚÝ›Ý™\˜[[˜X›YÈ	ÛÛ‰Èˆ	ÛÙ™‰ÎÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖŒÑÛÝÒ[[Y\œÚ]™T˜Z[HÛ˜\ÚÝš[[Y\œÚ]™PØ\™˜Z[[˜X›YÈ	ÛÛ‰Èˆ	ÛÙ™‰ÎÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖŒÑÛÝÒ[[Y\œÚ]™T˜Z[Y™™XÝ]™HHÛ˜\ÚÝ™Y™™XÝ]™R[[Y\œÚ]™PØ\™˜Z[[˜X›YÈ	ÛÛ‰Èˆ	ÛÙ™‰ÎÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖŒÑÛÝÔÛXÞHH	Ù]™[\ÛÝ\˜ÙYZ[ZÝ™\‹\™\ÝÜ˜][Û‹X›Ý[™YYš[š]K]˜[œÚ][ÛœÉÎÂˆBˆØ]ÚÈBŸKYJNÂ™[˜Ý[Ûˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T˜Z[ÛÜšÊ™X\ÛÛŠHÂˆYˆ
\ÜÍŽLLŒÒ\ÐXÝ]™T˜Z[™\Ù[\•ÛÜšÊ
JHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÙ]XÝ]š]JÂˆ™\Ù[\Žˆ	Ü˜Z[\™\Ù[\‰ËˆXÝ]š]NˆÈÚ[™ˆ	Ùœ˜[YK]ÛÜšÉËÝÛ™\Žˆ	ØXÝ]™KZ[[Y\œÚ]™K\˜Z[\™\Ù[\‰ÈKˆÛÝ\˜ÙNˆ	Ü˜Z[]ÛÜšÉËˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸN˜XÝ]™KYœ˜[YK]ÛÜšØˆJNÂˆBˆ[ÙHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÛY\
	Ü˜Z[\™\Ù[\‰Ë	Ü˜Z[]ÛÜšÉË	Ü™X\ÛÛŸN™Ü›X[
NÂˆBŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™S[ÙJ
HÂˆÛÛœÝ[ÙHH“[ÙQØ]K™Ù][ÙJ
NÂˆ™]\›ˆ[ÙHOOH	Þ‹]œ‰È[ÙHOOH	Þ‹X\‰ÎÂŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\ÊÛÝ\˜ÙK™X\ÛÛŠHÂˆÛÛœÝ™XÛÛ˜Ú[Q˜Z[\™T™]š\Ú[Û]Ý\H\ÜÍŽLÎT™\Ù[\”™XÛÛ˜Ú[QXYÛ›ÜÝXÜËœ™]š\Ú[ÛŽÂˆÛÛœÝÙ\ÜÚ[Û”[[YPXÝ]™HH
”Ù\ÜÚ[Û”\ÙHOOH	Ù[žIÈ”Ù\ÜÚ[Û”\ÙHOOH	Ú[[Y\œÙY	ÊBˆ	‰ˆZ\Ö”Ù\ÜÚ[Û’[\œ\Yš\ÚXš[]TÝ]J\Ý”Ù\ÜÚ[Û•š\ÚXš[]TÝ]JNÂˆÛÛœÝ[[Y\œÚ]™S[ÙHH\ÜÍŽLÎTØY™P›ÛÛX[Šˆ	Ü™\ÛÛ™KZ[[Y\œÚ]™K[[ÙIËˆ

HOˆ\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™S[ÙJ
Kˆ˜[ÙKˆÛÝ\˜ÙKˆ™X\ÛÛ‹ˆ
NÂˆÛÛœÝ[[Y\œÚ]™HH[[Y\œÚ]™S[ÙH	‰ˆÙ\ÜÚ[Û”[[YPXÝ]™NÂˆÛÛœÝ]ÜšX[XÝ]™HH\ÜÍŽLÎTØY™P›ÛÛX[Šˆ	Ü™\ÛÛ™K]]ÜšX[XXÝ]™IËˆ

HOˆ\Ñ^XÚ]]ÜšX[[š\›Û›Y[[[YPXÝ]™J
Kˆ˜[ÙKˆÛÝ\˜ÙKˆ™X\ÛÛ‹ˆ
NÂˆÛÛœÝYÙ[XÝ]™HH\ÜÍŽLÎTØY™P›ÛÛX[Šˆ	Ü™\ÛÛ™KXYÙ[XXÝ]™IËˆ

HOˆ\Ñ^XÚ]]]Û›Û[Ý\Ñ[š\›Û›Y[[[YPXÝ]™J
Kˆ˜[ÙKˆÛÝ\˜ÙKˆ™X\ÛÛ‹ˆ
NÂˆÛÛœÝ[š\›Û›Y[œ˜Z[XÝ]™HH[[Y\œÚ]™H	‰ˆ
]ÜšX[XÝ]™HYÙ[XÝ]™JNÂˆÛÛœÝÝZY[˜ÙPXÝ]™HH[[Y\œÚ]™H	‰ˆ[š\›Û›Y[œ˜Z[XÝ]™NÂˆÛÛœÝ[™[Ü[ˆH[[Y\œÚ]™H	‰ˆ
ˆ’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	Ù^\šY[˜ÙK[[ÙIÂˆ\ÜÍŽLÎTØY™P›ÛÛX[Šˆ	Ü™\ÛÛ™K\[™[Ë\ÝÜ˜YÙK[Ý™\›^K[Ü[‰Ëˆ

HOˆ\Ö”[™[ÔÝÜ˜YÙSÝ™\›^SÜ[‘›ÜXÝ]™SÝÛ™\Š’[[Y\œÚ]™SÝ™\›^RÚ[™
Kˆ˜[ÙKˆÛÝ\˜ÙKˆ™X\ÛÛ‹ˆ
Bˆ
NÂˆÛÛœÝYYXT^Z[™ÈH[[Y\œÚ]™H	‰ˆ\ÜÍŽLÎTØY™P›ÛÛX[Šˆ	Ü™\ÛÛ™K[YYXK\^Z[™ÉËˆ

HOˆ]\ÚXË™Ù]\Ô^Z[™Ê
Kˆ˜[ÙKˆÛÝ\˜ÙKˆ™X\ÛÛ‹ˆ
NÂˆËÈTÔÍŽKŒÎNˆYˆ\˜Èš[š]K]ÛÜšÈ[›ÜÜXÝ[Ûˆ]Ù[ˆ˜][È\š[™ÈHÙ\ÜÚ[Û‚ˆËÈš\ÚXš[]H˜[œÚ][Û‹˜Z[ÔSˆ›Üˆ[ˆ^\Ý[™È[[Y\œÚ]™HX›Ý]\˜ËˆBˆËÈ™\Ù[\ˆÙY\È™XÙZ]š[™È›Ý[™Yœ˜[YHÛÜšÈ[œÝXYÙˆ™Z[™È[˜ÛÜœ™XÝBˆËÈ]ÈÛY\™Y›Ü™H]È[žH[š[X][ÛˆØ[ˆ™XÛÝ™\‹ÜÙ]K‚ˆÛÛœÝX›Ý]\˜Ñš[š]PXÝ]™HH[[Y\œÚ]™H	‰ˆ\ÜÍŽLÎTØY™P›ÛÛX[Šˆ	Ü™\ÛÛ™KXX›Ý]X\˜ËYš[š]K]ÛÜšÉËˆ

HOˆHX\˜ÔÜ[™LÑËš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
Kˆ›Ý]HOOH	ØX›Ý]	È	‰ˆHX\˜ÔÜ[™LÑˆÛÝ\˜ÙKˆ™X\ÛÛ‹ˆ
NÂˆÛÛœÝX›Ý]XÝ]™HH[[Y\œÚ]™H	‰ˆ›Ý]HOOH	ØX›Ý]	ÎÂˆÛÛœÝX›Ý]ÛX[\XÝ]™HH[[Y\œÚ]™H	‰ˆXX›Ý]XÝ]™H	‰ˆ
\ÜÍP\˜ÔÜ[™Q˜YSÝ]XÝ]™HHX\˜ÔÜ[™LÑË™[˜X›YHX\˜ÔÜ[™LÑË™Ü›Ý\Ëš\ÚX›JNÂˆÛÛœÝÞ[^XÝ]™HH[[Y\œÚ]™H	‰ˆ\ÜÍŽLÎTØY™P›ÛÛX[Šˆ	Ü™\ÛÛ™K\Þ[^\ÜÝYÚXXÝ]™IËˆ

HOˆHZ[[Y\œÚ]™RÛÙÜ˜\XÔÞ[^ÜÝYÚËš\Ñ[˜X›YËŠ
Kˆ˜[ÙKˆÛÝ\˜ÙKˆ™X\ÛÛ‹ˆ
NÂˆÛÛœÝÝYÙP[š[X][ÛXÝ]™HH[[Y\œÚ]™H	‰ˆHJˆ›Z[™Ð˜YÙ\ÖËœ›ÛÝËš\ÚX›BˆSP“WÖ—ÓUU‘WÔÐÑS‘WÕ’TÕPSÂˆSP“WÖ—ÓQÐPÖWÔÐÑS‘WÕ’TÕPSÂˆ“˜]]™TØÙ[™Uš\ÝX[Âˆ”ÙXÝ[Û•š\ÝX[Âˆ”ÚÚ[Ð˜XÚÙ›Üˆ
NÂˆÛÛœÝšY[Ó[Ù[XÝ]™HH[[Y\œÚ]™Bˆ	‰ˆ›Ý]HOOH	Ü›Ú™XÝÉÂˆ	‰ˆH\Ü]X[›Ú™XÝšY[Ó[Ù[Þ\Ý[OËš\ÓÜ[‚ˆ	‰ˆ\\ÜÍŽLÎTØY™P›ÛÛX[Šˆ	Ü™\ÛÛ™KZX]žK[YYXK\Ý\™\ÜÙY	Ëˆ

HOˆ[[YQÜ›X[˜ÞKœÚÝ[Ý\™\ÜÒX]žSYYXSØY[™Ê
KˆYKˆÛÝ\˜ÙKˆ™X\ÛÛ‹ˆ
NÂˆÛÛœÝ\ÜÙ]Ø\›]\XÝ]™HH[[Y\œÚ]™H	‰ˆ”™\ÛÝ\˜ÙPYZ\ÜÚ[Û]]Üš]Kš\Ô[›˜X›UÛÜšÊ
NÂˆÛÛœÝÜšYÜÝYÚXÝ]™HH\ÜÍŽLÎTØY™P›ÛÛX[Šˆ	Ü™\ÛÛ™KYÜšY\ÜÝYÚ]ÛÜšÉËˆ

HOˆ\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™PØ\™˜Z[ÜšYÜÝYÚÛÜšÊ
Kˆ˜[ÙKˆÛÝ\˜ÙKˆ™X\ÛÛ‹ˆ
NÂ‚ˆÛÛœÝ™\]Y\ÝÈHÂˆÂˆ™\Ù[\Žˆ	Ú˜[[ÜËX˜YÙK\™\Ù[\‰ËˆXÝ]š]Nˆ[[Y\œÚ]™BˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	Þ‹Z˜[[ÜËYÛ‹X˜YÙKX[š[X][Û‰Ë[\˜[\ÎˆˆBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸN˜˜YÙXˆKˆÂˆ™\Ù[\Žˆ	ØYÙ[Xœ˜Z[‹\[[YIËˆXÝ]š]Nˆ[š\›Û›Y[œ˜Z[XÝ]™BˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	Ù^XÚ]XXÝ]™KXYÙ[[Ü‹]]ÜšX[\Ù[X[XËXœ˜Z[‰Ë[\˜[\ÎˆÌÈBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸN˜YÙ[Xœ˜Z[˜ˆKˆÂˆ™\Ù[\Žˆ	ÜÝYÙK\™\Ù[\‰ËˆXÝ]š]NˆÝYÙP[š[X][ÛXÝ]™BˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	Ýš\ÚX›K^‹\ÝYÙKX[š[X][Û‰Ë[\˜[\ÎˆˆBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸNœÝYÙXˆKˆÂˆ™\Ù[\Žˆ	ØX›Ý]X\˜Ë\™\Ù[\‰ËˆXÝ]š]NˆX›Ý]\˜Ñš[š]PXÝ]™BˆÈÈÚ[™ˆ	Ùœ˜[YK]ÛÜšÉËÝÛ™\Žˆ	Ø\˜ÜÜ[™KYš[š]K]˜[œÚ][Û‰ÈBˆˆ
X›Ý]XÝ]™HX›Ý]ÛX[\XÝ]™BˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	ØX›Ý]X\˜Ë]š\ÚX›K[Ü‹Y^]]˜[œÚ][Û‰Ë[\˜[\ÎˆˆBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈJKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸN˜X›Ý]X\˜ØˆKˆÂˆ™\Ù[\Žˆ	ÜÜÝYÚ\™\Ù[\‰ËˆXÝ]š]NˆÜšYÜÝYÚXÝ]™BˆÈÈÚ[™ˆ	Ùœ˜[YK]ÛÜšÉËÝÛ™\Žˆ	Ú[[Y\œÚ]™KXØ\™\˜Z[YÜšYXØ\™\™[]]™K\ÜÝYÚ	ÈBˆˆ
Þ[^XÝ]™BˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	Ú[[Y\œÚ]™K\Þ[^\ÜÝYÚX[š[X][Û‰Ë[\˜[\ÎˆˆBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈJKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆÜšYÜÝYÚXÝ]™BˆÈ	Ü™X\ÛÛŸNœÜÝYÚYÜšYXØ\™\™[]]™Xˆˆ	Ü™X\ÛÛŸNœÜÝYÚˆKˆÂˆ™\Ù[\Žˆ	ÜÜ]X[]šY[Ë[[Ù[\™\Ù[\‰ËˆXÝ]š]NˆšY[Ó[Ù[XÝ]™BˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	ÛÜ[‹\Ü]X[\›Ú™XÝ]šY[Ë[[Ù[	Ë[\˜[\ÎˆÌÈBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸNœÜ]X[]šY[Ë[[Ù[ˆKˆÂˆ™\Ù[\Žˆ	ØÛÛ›ÛË[YYXK\™\Ù[\‰ËˆXÝ]š]NˆYYXT^Z[™ÂˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	Ü^Z[™Ë[YYXK\Ý]KX[™XÛÛ›ÛX[š[X][Û‰Ë[\˜[\ÎˆTÔÍŽWÎLÓQQPWÔVRS‘×ÓTÈBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸN˜ÛÛ›ÛË[YYXXˆKˆÂˆ™\Ù[\Žˆ	Ü[™[Ë\ÝÜ˜YÙK\™\Ù[\‰ËˆXÝ]š]Nˆ[™[Ü[‚ˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	ÛÜ[‹^‹\[™[X[š[X][Û‰Ë[\˜[\ÎˆÌÈBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸNœ[™[Ë\ÝÜ˜YÙXˆKˆÂˆ™\Ù[\Žˆ	ÙÝZY[˜ÙK\™\Ù[\‰ËˆXÝ]š]NˆÝZY[˜ÙPXÝ]™BˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	ØXÝ]™K^‹YÝZY[˜ÙKX[š[X][Û‰Ë[\˜[\ÎˆÌÈBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸN™ÝZY[˜ÙXˆKˆÂˆ™\Ù[\Žˆ	Ø\ÜÙ]]Ø\›]\\[[YIËˆXÝ]š]Nˆ\ÜÙ]Ø\›]\XÝ]™BˆÈÈÚ[™ˆ	Ùœ˜[YK]ÛÜšÉËÝÛ™\Žˆ	Ü\ÜÍŽKLK\™\ÛÝ\˜ÙKXYZ\ÜÚ[Û‰ÈBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈKˆÛÝ\˜ÙKˆ™X\ÛÛŽˆ	Ü™X\ÛÛŸN˜\ÜÙ]]Ø\›]\ˆKˆNÂˆ›Üˆ
ÛÛœÝ™\]Y\ÝÙˆ™\]Y\ÝÊBˆ\ÜÍŽLÎP\T™\Ù[\XÝ]š]J™\]Y\ÝÛÝ\˜ÙK™X\ÛÛŠNÂ‚ˆžHÂˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T˜Z[ÛÜšÊ	Ü™X\ÛÛŸNœ˜Z[
NÂˆBˆØ]Ú
\œ›ÜŠHÂˆ\ÜÍŽLÎT™XÛÜ™™\Ù[\”™XÛÛ˜Ú[Q˜Z[\™J	Ü™XÛÛ˜Ú[K\˜Z[]ÛÜšÉË\œ›Ü‹ÛÝ\˜ÙK™X\ÛÛŠNÂˆBˆ™]\›ˆØš™XÝ™œ™Y^™JÂˆ˜Z[\™\Ô™XÛÜ™Yˆ\ÜÍŽLÎT™\Ù[\”™XÛÛ˜Ú[QXYÛ›ÜÝXÜËœ™]š\Ú[ÛˆH™XÛÛ˜Ú[Q˜Z[\™T™]š\Ú[Û]Ý\ˆ˜Z[\™T™]š\Ú[ÛŽˆ\ÜÍŽLÎT™\Ù[\”™XÛÛ˜Ú[QXYÛ›ÜÝXÜËœ™]š\Ú[Û‹ˆJNÂŸB™[˜Ý[Ûˆ\ÜÍŽLLŒÕØZÙT›Ý]S^[Ý]Ý]JÛÝ\˜ÙK™X\ÛÛŠHÂˆ]ØZÙTÝXØÙYYYHYNÂˆ]™XÛÛ˜Ú[TÝXØÙYYYHYNÂˆžHÂˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊTÔÍŽLLŒ×Ô“ÕUWÓVSÕUÔ‘TÑS•T”ËÛÝ\˜ÙK™X\ÛÛŠNÂˆBˆØ]Ú
\œ›ÜŠHÂˆØZÙTÝXØÙYYYH˜[ÙNÂˆ\ÜÍŽLÎT™XÛÜ™™\Ù[\”™XÛÛ˜Ú[Q˜Z[\™J	ÝØZÙK\›Ý]K[^[Ý]\™\Ù[\œÉË\œ›Ü‹ÛÝ\˜ÙK™X\ÛÛŠNÂˆBˆžHÂˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\ÊÛÝ\˜ÙK™X\ÛÛŠNÂˆBˆØ]Ú
\œ›ÜŠHÂˆ™XÛÛ˜Ú[TÝXØÙYYYH˜[ÙNÂˆ\ÜÍŽLÎT™XÛÜ™™\Ù[\”™XÛÛ˜Ú[Q˜Z[\™J	Ü™XÛÛ˜Ú[K\›Ý]K[^[Ý]\™\Ù[\œÉË\œ›Ü‹ÛÝ\˜ÙK™X\ÛÛŠNÂˆBˆ™]\›ˆØš™XÝ™œ™Y^™JÈØZÙTÝXØÙYYY™XÛÛ˜Ú[TÝXØÙYYYJNÂŸB™[˜Ý[ÛˆÙ]\ÜÍŽLLŒÖ•ØZÙQXYÛ›ÜÝXÜÊ
HÂˆ™]\›ˆÂˆ‹‹œÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžK™Ù]XYÛ›ÜÝXÜÊ
KˆÙ[X[XÔÝ]NˆÂˆ[ÙNˆ


HOˆÈžHÂˆ™]\›ˆ“[ÙQØ]K™Ù][ÙJ
NÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
KˆÙ\ÜÚ[Û”\ÙNˆ”Ù\ÜÚ[Û”\ÙKˆÙ\ÜÚ[Û•š\ÚXš[]TÝ]Nˆ\Ý”Ù\ÜÚ[Û•š\ÚXš[]TÝ]Kˆ›Ý]NˆÝš[™Ê›Ý]H	ÚÛYIÊKˆ^[Ý]ˆÝš[™Ê^[Ý]	Ü˜Z[	ÊKˆÝ™\›^RÚ[™ˆ’[[Y\œÚ]™SÝ™\›^RÚ[™ˆXÝ]™T˜Z[ÝÛ™\Žˆ


HOˆÈžHÂˆ™]\›ˆÙ]XÝ]™T˜Z[™\Ù[\“ÝÛ™\Š
NÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
KˆXÝ]™T˜Z[[™^ˆ


HOˆÈžHÂˆ™]\›ˆX]œ›Ý[™
Ù]XÝ]™R[[Y\œÚ]™T˜Z[[™^

JNÂˆBˆØ]ÚÂˆ™]\›ˆÂˆHJJ
KˆXÝ]™T˜Z[œ˜[YUÛÜšÎˆ


HOˆÈžHÂˆ™]\›ˆ\ÜÍŽLLŒÒ\ÐXÝ]™T˜Z[™\Ù[\•ÛÜšÊ
NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
Kˆ™\ÛÝ\˜ÙPYZ\ÜÚ[ÛŽˆ”™\ÛÝ\˜ÙPYZ\ÜÚ[Û]]Üš]K™Ù]XYÛ›ÜÝXÜÊ
Kˆ[š\›Û›Y[[ÙNˆÂˆ\Ú\™Yˆ\Ú\™Y^\šY[˜ÙS[ÙKˆ]ÜšX[XÝ]™Nˆ


HOˆÈžHÂˆ™]\›ˆ\Ñ^XÚ]]ÜšX[[š\›Û›Y[[[YPXÝ]™J
NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
Kˆ]]Û›Û[Ý\ÐYÙ[XÝ]™Nˆ


HOˆÈžHÂˆ™]\›ˆ\Ñ^XÚ]]]Û›Û[Ý\Ñ[š\›Û›Y[[[YPXÝ]™J
NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
KˆYÙ[œ˜Z[‘[YÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆ\Ñ^XÚ][š\›Û›Y[œ˜Z[”[[YPXÝ]™J
NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
KˆKˆ^\šY[˜ÙS[ÙT[™[Ù\ÜÚ[ÛŽˆÚ\™Y‘^\šY[˜ÙS[ÙTÙ\ÜÚ[Û]]Üš]K™Ù]XYÛ›ÜÝXÜÊ
KˆXØÙ\ÜÚXš[]TÙ\ÜÚ[ÛŽˆÚ\™YXØÙ\ÜÚXš[]TÙ\ÜÚ[Û]]Üš]K™Ù]XYÛ›ÜÝXÜÊ
Kˆ][]PÛÛ›Û]™[ÎˆÙ]•][]PÛÛ›Û]™[XYÛ›ÜÝXÜÊ
KˆÙXÝ[Û“˜]šYØ][ÛŽˆÚ\™Y”ÙXÝ[Û“˜]šYØ][Û]]Üš]K™Ù]XYÛ›ÜÝXÜÊ
KˆKˆNÂŸBžHÂˆÚ[™ÝË—×ÒSSÔ×Ö—ÔTÔÍŽWÌLŒ×ÕÐRÑWÑPQÓ“ÔÕPÔ××ÈHÙ]\ÜÍŽLLŒÖ•ØZÙQXYÛ›ÜÝXÜÎÂˆÚ[™ÝË—×ÒSSÔ×Ö—Ô‘TÑS•T—ÕÐRÑWÑPQÓ“ÔÕPÔ××ÈHØš™XÝ™œ™Y^™JÂˆÙ]Û˜\ÚÝˆÙ]\ÜÍŽLLŒÖ•ØZÙQXYÛ›ÜÝXÜËˆJNÂˆÚ[™ÝË—×ÒSSÔ×Ö—ÔTÔÍŽWÌN—ÔÑPÕSÓ—ÓU’QÐUSÓ—ÑPQÓ“ÔÕPÔ××ÈH

HOˆÚ\™Y”ÙXÝ[Û“˜]šYØ][Û]]Üš]K™Ù]XYÛ›ÜÝXÜÊ
NÂˆÚ[™ÝË—×ÒSSÔ×Ö—ÔTÔÍŽWÌLÑVPÒUÓSÑWÑPQÓ“ÔÕPÔ××ÈH

HOˆ
Âˆ\ÜÎˆ	ÍŽKŒL	Ëˆ[š\›Û›Y[Y˜][ˆ	ÛÙ™‰Ëˆ^\šY[˜ÙS[ÙT[™[ˆÚ\™Y‘^\šY[˜ÙS[ÙTÙ\ÜÚ[Û]]Üš]K™Ù]XYÛ›ÜÝXÜÊ
KˆXØÙ\ÜÚXš[]NˆÚ\™YXØÙ\ÜÚXš[]TÙ\ÜÚ[Û]]Üš]K™Ù]XYÛ›ÜÝXÜÊ
Kˆ][]Q]™[ÎˆÙ]•][]PÛÛ›Û]™[XYÛ›ÜÝXÜÊ
Kˆ™\Ù[\Žˆ


HOˆÈžHÂˆ™]\›ˆ‘[š\›Û›Y[[[ÙT[™[Ë™Ù]™\ÜËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÝ]XÒY\˜\˜ÚNˆ


HOˆÂˆžHÂˆ™]\›ˆÂˆœ›ÛÝYÙT›ÛÝˆ‘œ›ÛÝYÙT›ÛÝ›˜[YKˆ[™[ˆ‘[š\›Û›Y[[[ÙT[™[Ëœ›ÛÝ›˜[YHÏÈ[ˆ[™[\™[ˆ‘[š\›Û›Y[[[ÙT[™[Ëœ›ÛÝœ\™[Ë›˜[YHÏÈ[ˆ\™XÝœ›ÛÝYÙPÚ[ˆ‘[š\›Û›Y[[[ÙT[™[Ëœ›ÛÝœ\™[OOH‘œ›ÛÝYÙT›ÛÝˆ[™[ØØ[ÜÚ][ÛŽˆ‘[š\›Û›Y[[[ÙT[™[Ëœ›ÛÝœÜÚ][Û‹Ð\œ˜^J
HÏÈ[ˆ\XØ]TØÙ[™SÜšYÚ[’[œÝ[˜Ù\Îˆ”ØÙ[™K˜Ú[™[‹™š[\Š
Ú[
HOˆÚ[›˜[YHOOH	Ö‘[š\›Û›Y[[[ÙT[™[	ÊK›[™ÝˆÜ]ÛÛÝ[ˆ‘[š\›Û›Y[[[ÙT[™[Ü]ÛÛÝ[ˆÜ]Û‘[^S\Îˆ—ÑS•’T“Ó“QS•SÓSÑWÔS‘SÐQ•T—ÒÓQWÕTS‘×ÑSVWÓTËˆÙ\ÜÚ[Û”Ý\Y]ˆ‘[š\›Û›Y[[[ÙT[™[Ù\ÜÚ[Û”Ý\Y]ˆY™XÞXÛNˆÚ\™Y‘^\šY[˜ÙS[ÙTÙ\ÜÚ[Û]]Üš]K™Ù]XYÛ›ÜÝXÜÊ
KˆÜ]Û™Y]ˆ‘[š\›Û›Y[[[ÙT[™[Ü]Û™Y]ˆNÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆBˆJJ
KˆJNÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ”™\Ù[\•ØZÙTÛXÞHH	ÔTÔÍŽKŒLŒËY]™[\ÛÝ\˜ÙY\™YÚ\ÝžK[›Ë\ÚYÛ˜]\™K\Û[™ÉÎÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ•][]PÛÛ›ÛÛXÞHH	ÔTÔÍŽKŒLY^XÚ]Y]™[Ë[›ËYœ˜[YKX]Û‹\Ý]K\ØØ[›š[™ÉÎÂŸB˜Ø]ÚÈB›]\ÜÍŽLLŒÑ]™[œšYÙR[œÝ[][Û”Ý]HH	Ý[š[œÝ[Y	ÎÂ™[˜Ý[Ûˆ\ÜÍŽLLŒÒ[œÝ[]™[œšYÙ\Ê
HÂˆYˆ
\ÜÍŽLLŒÑ]™[œšYÙR[œÝ[][Û”Ý]HOOH	Ú[œÝ[Y	ÊBˆ™]\›ŽÂˆ\ÜÍŽLLŒÑ]™[œšYÙR[œÝ[][Û”Ý]HH	Ú[œÝ[Y	ÎÂˆžHÂˆ]\ÚXËœÝXœØÜšX™J

HOˆÂˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊÉØÛÛ›ÛË[YYXK\™\Ù[\‰Ë	ÛÝÛ™\œÚ\\™XY[Ù[\™\Ù[\‰×K	ÛYYXK\Ý]IË	Û]\ÚXË\Ù[X[XË\Ý]KXÚ[™ÙIÊNÂˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\Ê	ÛYYXK\Ý]IË	Û]\ÚXË\Ù[X[XË\Ý]KXÚ[™ÙIÊNÂˆJNÂˆBˆØ]ÚÈBˆÛÛœÝ[š\›Û›Y[Ù[X[XÑ]™[ÈHÂˆ	Ú˜[[ÜÎ]ÜšX[Ë\[[YKY[˜X›YXÚ[™ÙIËˆ	Ú˜[[ÜÎ]ÜšX[ËY[˜X›YXÚ[™ÙIËˆ	Ú˜[[ÜÎ]ÜšX[\™\Ù[\‹\™[X\ÙY	Ëˆ	Ú˜[[ÜÎ]ÜšX[\™\Ù[\‹\™\Ý[YY	Ëˆ	Ú˜[[ÜÎ˜YÙ[[[ÙKXÚ[™ÙIËˆ	Ú˜[[ÜÎ˜]]Û›Û[Ý\Ë\™\Ù[\‹\™[X\ÙY	Ëˆ	Ú˜[[ÜÎ˜]]Û›Û[Ý\Ë\™\Ù[\‹\™\Ý[YY	ËˆNÂˆ›Üˆ
ÛÛœÝ]™[˜[YHÙˆ[š\›Û›Y[Ù[X[XÑ]™[ÊHÂˆžHÂˆÚ[™ÝË˜Y]™[\Ý[™\Š]™[˜[YK


HOˆÂˆÛÛœÝ™\Ù[\œÈHÉÙÝZY[˜ÙK\™\Ù[\‰Ë	ÛÝÛ™\œÚ\\™XY[Ù[\™\Ù[\‰×NÂˆYˆ
\Ñ^XÚ][š\›Û›Y[œ˜Z[”[[YPXÝ]™J
JBˆ™\Ù[\œËœ\Ú
	ØYÙ[Xœ˜Z[‹\[[YIÊNÂˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊ™\Ù[\œË	ÙÝZY[˜ÙK\Ý]IËÚ[™ÝËY]™[‰Ù]™[˜[Y_X
NÂˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\Ê	ÙÝZY[˜ÙK\Ý]IËÚ[™ÝËY]™[‰Ù]™[˜[Y_X
NÂˆJJNÂˆBˆØ]ÚÈBˆBˆžHÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	Ú˜[[ÜÎž‹[[ÙKXÚ[™ÙIË


HOˆÂˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊÉÙÝZY[˜ÙK\™\Ù[\‰Ë	ÛÝÛ™\œÚ\\™XY[Ù[\™\Ù[\‰×K	ÜÙ\ÜÚ[Û‹\\ÙIË	ÝÚ[™ÝËY]™[š˜[[ÜÎž‹[[ÙKXÚ[™ÙIÊNÂˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\Ê	ÜÙ\ÜÚ[Û‹\\ÙIË	ÝÚ[™ÝËY]™[š˜[[ÜÎž‹[[ÙKXÚ[™ÙIÊNÂˆJJNÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝË˜Y]™[\Ý[™\ŠSSÔ×Ö—ÐPÐÑTÔÒP’SUWÕÑÑÓWÔ‘TUQTÕQ

]™[
HOˆÂˆYˆ
\\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™S[ÙJ
JBˆ™]\›ŽÂˆÛÛœÝ]Z[H]™[™]Z[ÂˆYˆ
Z\Ö•][]PÛÛ›Û™\]Y\Ý]Z[
]Z[	ØXØÙ\ÜÚXš[]IÊJBˆ™]\›ŽÂˆÛÛœÝ˜[œÚ][ÛˆHÚ\™YXØÙ\ÜÚXš[]TÙ\ÜÚ[Û]]Üš]KÙÙÛJ]Z[œÛÝ\˜ÙK]Z[œ™X\ÛÛŠNÂˆYˆ
˜[œÚ][Û‹šÚ[™OOH	ÚYÛ›Ü™Y[Ý]ÚYK\Ù\ÜÚ[Û‰ÊBˆ™]\›ŽÂˆ[Z]ÛÛ[Z]YÛÝ[™™XXÝ[ÛŠ	ØÛÛ›ÛXÛÛ[Z]Y	Ë‹XXØÙ\ÜÚXš[]K\Ý]N‰Ý˜[œÚ][Û‹šÚ[™N‰Ù]Z[œÛÝ\˜Ù_N‰Ù]Z[œ™X\ÛÛŸX‹XÛÛ›Û˜XØÙ\ÜÚXš[]N‰Ù]Z[œ™\]Y\ÝYX
NÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖXØÙ\ÜÚXš[]S[ÙP]Û™Z]š[ÜˆH	Ù^XÚ]Y]™[]ÙÙÛK[Û›K[›ËYœ˜[YK\Û[™ÉÎÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖXØÙ\ÜÚXš[]S[ÙTÝ]HHÚ\™YXØÙ\ÜÚXš[]TÙ\ÜÚ[Û]]Üš]Kš\ÐXÝ]™J
HÈ	ØXÝ]™IÈˆ	Ú[˜XÝ]™IÎÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖXØÙ\ÜÚXš[]S\Ý™\]Y\ÝYHÝš[™Ê]Z[œ™\]Y\ÝY
NÂˆBˆØ]ÚÈBˆÞ[˜ÖXØÙ\ÜÚXš[]SÝÛ™\œÚ\
][]KY]™[‰Ù]Z[œÛÝ\˜Ù_N‰Ù]Z[œ™X\ÛÛŸX
NÂˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊÉØÛÛ›ÛË[YYXK\™\Ù[\‰Ë	Ü[™[Ë\ÝÜ˜YÙK\™\Ù[\‰Ë	Ü˜Z[\™\Ù[\‰Ë	ÛÝÛ™\œÚ\\™XY[Ù[\™\Ù[\‰×K	ØXØÙ\ÜÚXš[]K\Ý]IË][]KY]™[‰Ù]Z[œÛÝ\˜Ù_N‰Ù]Z[œ™X\ÛÛŸX
NÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊ][]KY]™[‰Ù]Z[œÛÝ\˜Ù_N‰Ù]Z[œ™X\ÛÛŸX
NÂˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\Ê	ØXØÙ\ÜÚXš[]K\Ý]IË][]KY]™[‰Ù]Z[œÛÝ\˜Ù_N‰Ù]Z[œ™X\ÛÛŸX
NÂˆJJNÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝË˜Y]™[\Ý[™\ŠSSÔ×Ö—ÓÔTUS‘×ÒS”Õ•PÕSÓ”×ÕÑÑÓWÔ‘TUQTÕQ

]™[
HOˆÂˆYˆ
\\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™S[ÙJ
JBˆ™]\›ŽÂˆÛÛœÝ]Z[H]™[™]Z[ÂˆYˆ
Z\Ö•][]PÛÛ›Û™\]Y\Ý]Z[
]Z[	ÛÜ\˜][™ËZ[œÝXÝ[ÛœÉÊJBˆ™]\›ŽÂˆÙÙÛV’[[Y\œÚ]™SÜ\˜][™Ò[œÝXÝ[ÛœÓÝ™\›^J
NÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ“Ü\˜][™Ò[œÝXÝ[ÛœÓ\Ý™\]Y\ÝYHÝš[™Ê]Z[œ™\]Y\ÝY
NÂˆBˆØ]ÚÈBˆJJNÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	Ú˜[[ÜÎ›YYXK]˜[œÜÜ\Þ[˜ÉË


HOˆÂˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊÉØÛÛ›ÛË[YYXK\™\Ù[\‰×K	ÛYYXK\Ý]IË	ÛYYXK]˜[œÜÜ\Þ[˜ÉÊNÂˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\Ê	ÛYYXK\Ý]IË	ÛYYXK]˜[œÜÜ\Þ[˜ÉÊNÂˆJJNÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ØLL^Nœ™Yœ™\Ú]ZIË


HOˆÂˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊÉØÛÛ›ÛË[YYXK\™\Ù[\‰Ë	Ü[™[Ë\ÝÜ˜YÙK\™\Ù[\‰Ë	ÛÝÛ™\œÚ\\™XY[Ù[\™\Ù[\‰Ë	Ü˜Z[\™\Ù[\‰×K	ØXØÙ\ÜÚXš[]K\Ý]IË	ØLL^K\™Yœ™\Ú]ZIÊNÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊ	ØLL^K\™Yœ™\Ú]ZIÊNÂˆJJNÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	Ú˜[[ÜÎž‹YXYÛ›ÜÝXÜË]ÙÙÛIË


HOˆÂˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊÉÛÝÛ™\œÚ\\™XY[Ù[\™\Ù[\‰×K	ÙXYÛ›ÜÝXÜË\Ý]IË	Þ‹YXYÛ›ÜÝXÜË]ÙÙÛIÊNÂˆJJNÂˆBˆØ]ÚÈBŸBœ\ÜÍŽLLŒÒ[œÝ[]™[œšYÙ\Ê
NÂœ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊTÔÍŽLLŒ×ÐSÔ‘TÑS•T”Ë	Ø›ÛÝÝ˜\	Ë	ÔTÔÍŽKŒLŒÎš[š]X[\™\Ù[\‹\™XÛÛ˜Ú[X][Û‰ÊNÂœ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\Ê	Ø›ÛÝÝ˜\	Ë	ÔTÔÍŽKŒLŒÎš[š]X[XXÝ]š]K\™XÛÛ˜Ú[X][Û‰ÊNÂ™[˜Ý[ÛˆXÚÖŠ›ÝË’[œ]
HÂˆYˆ
T‘—ÒQÑSP“Q
Bˆ\ÜÍŽLLV“ÛÜœ˜[YPÛÝ[
ÊÎÂˆYˆ
”Ù\ÜÚ[Û”\ÙHOOH	Ù[žIÊHÂˆÙ]”Ù\ÜÚ[Û”\ÙJ	Ú[[Y\œÙY	ÊNÂˆBˆYˆ
\Ö”Ù\ÜÚ[Û’[\œ\Yš\ÚXš[]TÝ]J\Ý”Ù\ÜÚ[Û•š\ÚXš[]TÝ]JJBˆ™]\›ŽÂˆÛÛœÝ˜YÙT[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	Ú˜[[ÜËX˜YÙK\™\Ù[\‰Ë›ÝÊNÂˆYˆ
˜YÙT[ŠHÂˆžHÂˆ\]V’˜[[ÜÐ˜YÙT™\Ù[\Š
NÂˆBˆØ]ÚÈBˆBˆËÈ\ÜÈŽKŒMŽˆÚX\\‹Yœ˜[YH\™ˆXØÛÝ[[™È
[YÙ\ˆ
ÊÈ[™›Ø]ÛÛ\\™\ÊK‚ˆžHÂˆYˆ
”\™‹š\Ñ[˜X›Y

JHÂˆ”\™‹˜™YÚ[‘œ˜[YJ
NÂˆ”\™‹˜ÛÝ[XÚÖØ[ÊÊÎÂˆBˆBˆØ]ÚÈBˆÛÛœÝÝÛ™\œÚ\™XY[Ù[[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ÛÝÛ™\œÚ\\™XY[Ù[\™\Ù[\‰Ë›ÝÊNÂˆYˆ
ÝÛ™\œÚ\™XY[Ù[[ŠHÂˆžHÂˆ\ÜÍŽLT™XÛÛ˜Ú[R[[Y\œÚ]™P˜\œšY\“Û•ØZÙJTÔÍŽKŒLŒÎ‰ÛÝÛ™\œÚ\™XY[Ù[[ŸX
NÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜ÖXØÙ\ÜÚXš[]SÝÛ™\œÚ\
TÔÍŽKŒLŒÎ‰ÛÝÛ™\œÚ\™XY[Ù[[ŸX
NÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÂˆBˆØ]ÚÈBˆBˆËÈTÔÍŽKŒLKÔTÔÍŽKŒLŒÎˆ›Èˆ\[™ÈÛÜ[™›ÈØÚY[Y][KYœ˜[YBˆËÈœ›Û\ÝYÙH™XÙ[\ˆÛÜ[œÈ\™KˆÝYÙHXÙ[Y[\ÈÛÛ[Z]YžHBˆËÈ^XÚ][[Y\œÚ]™KY[žKÜ™Y™\™[˜ÙK\ÜXÙH]™[˜[œØXÝ[Û‹‚ˆÛÛœÝYÙ[œ˜Z[”[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ØYÙ[Xœ˜Z[‹\[[YIË›ÝÊNÂˆYˆ
YÙ[œ˜Z[”[ˆ	‰ˆ\Ñ^XÚ][š\›Û›Y[œ˜Z[”[[YPXÝ]™J
JHÂˆ”ØY™J

HOˆÈ]]ÐYÙ[Ë\]J›ÝÊNÈK[™Yš[™Y	ØYÙ[	ÊNÂˆBˆËÈ\ÜÈŽKŒLÎˆHYÙ[ØØ[›š[™ÔÚY[™\Ù[\ˆ\È›Ý[™ÈH”“ÕÔÑT‚ˆËÈØ\™˜Z[
™]ÈYÙ[ØØ[›š[™ÔÚY[
˜Z[
JH[™]™\È[ˆÙX”ØÙ[™KÛÈ]\ÂˆËÈ\ÜÈŽKŒMNˆHYÙ[ØØ[›š[™ÔÚY[™\Ù[\ˆ\È›Ý[™ÈH”“ÕÔÑT‚ˆËÈØ\™˜Z[[™]™\È[ˆÙX”ØÙ[™Kˆ]\È\]YžHHÑPˆXÚÈ[™\ˆÙX‚ˆËÈ]]Üš]HÛ›NÈ]\È“Õ™XXÚYœ›ÛHHˆ]][
™[[Ý™Y›ÝˆËÈY\™[HÝ\™\ÜÙY
KˆHYÙ[”RSˆX›Ý™H™[XZ[œÈÚ\™YÙ[X[XÈÝ]K‚ˆËÂˆËÈ\ÜÈŽKŒMNˆœ›ÝÜÙ\ˆØ\™˜Z[˜[œÙ›Ü›Kœ›ÝÜÙ\ˆÙXÝ[Û•š\ÝX[ËÔÚÚ[ËBˆËÈ˜XÚÙ›Ü[™Hœ›ÝÜÙ\ˆ›Z[™Ð˜YÙTÞ\Ý[HÝYÙHÙ]\ˆÙ\™H™]š[Ý\ÛBˆËÈ™XXÚY\™H[™ÝX\™\Ý\™\ÜÙY]™\žHˆœ˜[YKˆ^H\™H›ÝÈ™[[Ý™Yœ›ÛBˆËÈHˆ][\™[HÛÈH›Ü˜šY[ˆØ[Ú]\È\™H™]™\ˆ™XXÚY\š[™ÂˆËÈ[[Y\œÚ]™H[[YKˆÛ›H‹[˜]]™HÝYÙHÛÜšÈ[œÈ\™K‚ˆËÈˆš\ÝX[ÛÛœÝXÝ[Ûˆ\ÈY[\Ý[[™]\Ý›Ý\[™ÛˆH\XÝ[\‚ˆËÈ™\Ù[\‹\[ˆØ]\ÙKˆHÛØZÙKY]™[[Û›HØ]HÛÝ[X]™H\™XÝY[žBˆËÈˆÙ\ÜÚ[ÛœÈ\›X[™[HÛˆHØY™K[[]‚ˆ[œÝ\™V“YØXÞTØÙ[™Uš\ÝX[Ê
NÂˆ[œÝ\™V“˜]]™TØÙ[™Uš\ÝX[Ê
NÂˆÛÛœÝ•š\ÝX[[ÙHH“[ÙQØ]K™Ù][ÙJ
HOOH	Þ‹X\‰ÈÈ	Ø\‰Èˆ	Ýœ‰ÎÂˆËÈÚ[ˆ^XÚ]H[˜X›YH˜]]™H˜[˜XÚÈY˜[˜Ù\ÈÛˆHXÝX[‚ˆËÈœ˜[YHÛØÚÈ˜]\ˆ[ˆ[š\š][™ÈHMHˆÝYÙK\™\Ù[\ˆØY[˜ÙKˆ]\ÂˆËÈ[[[Û˜[H\ØX›Y[ˆ\ÈZ[ÛÈ\Èœ˜[˜Ú™[XZ[œÈÜ›X[‚ˆYˆ
“˜]]™TØÙ[™Uš\ÝX[ÊHÂˆžHÂˆÞ[˜Ö“˜]]™TØÙ[™Uš\ÝX[[˜ÚÜŠ
NÂˆ“˜]]™TØÙ[™Uš\ÝX[ËœÙ][ÙJ•š\ÝX[[ÙJNÂˆ“˜]]™TØÙ[™Uš\ÝX[ËœÙ]›Ý]J›Ý]JNÂˆ“˜]]™TØÙ[™Uš\ÝX[ËœÙ][˜X›Y
YJNÂˆ“˜]]™TØÙ[™Uš\ÝX[ËœÙ]ÝYÙJ”ÝYÙU[š[™Ë˜ÛÛ[\”ÝYÙU[š[™Ë˜˜XÚÙ›ÜJNÂˆ“˜]]™TØÙ[™Uš\ÝX[Ë\]J
NÂˆBˆØ]ÚÈÊˆ›ÛÜ
‹ÈBˆBˆÛÛœÝÝYÙT[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ÜÝYÙK\™\Ù[\‰Ë›ÝÊNÂˆYˆ
ÝYÙT[ŠBˆ”ØY™J

HOˆÂˆYˆ
ÝYÙT[ˆOOH	ÝØZÙKY]™[	ÊBˆ\V˜XÚÙ›ÜXÙ[Y[

NÂˆËÈˆÙXÝ[Û‹ÜÚÚ[Èš\ÝX[Ëˆ\]HHX[˜YÙ\ˆ›Üˆ]™\žHÝÛ™YÝYÙH[‹ˆËÈ[˜ÛY[™ÈÛYKÛÈ\™XÝY[žHÙ\ÜÚ[ÛœÈ[™›Ý]H˜[œÚ][ÛœÈØ[››ÝX]™BˆËÈHÞ\Ý[\È[Üˆ\ØX›Yˆ\ÙH[\ÙY™\Ù[\ˆ[YH˜]\ˆ[ˆBˆËÈ]\Ý‹Yœ˜[YH[HÛÈØY[˜ÙY\]\ÈÈ›Ý[ˆÚ^[Y\ÈÛÈÛÝÛK‚ˆÛÛœÝYØXÞUš\ÝX[H™\ÛÛ™V“YØXÞTØÙ[™Uš\ÝX[Ñ
›ÝË
NÂˆÛÛœÝXÝ]™PØ\™[™^HÙ]Ý\œ™[Ù[X[XÐØ\™[™^

NÂˆÛÛœÝXÝ]™R][\ÈH
ÑPÕSÓ”ÖÜ›Ý]WOËš][\È×JNÂˆÛÛœÝXÝ]™PØ\™HXÝ]™R][\ÖÓX]›X^
XÝ]™PØ\™[™^
WH[ÂˆÛÛœÝ\Ö“YØXÞTØÙ[™Uš\ÝX[ÈHH^”ÙXÝ[Û•š\ÝX[ÈH^”ÚÚ[Ð˜XÚÙ›ÜÂˆYˆ
\Ö“YØXÞTØÙ[™Uš\ÝX[ÊHÂˆ”ØÙ[™Uš\ÝX[ÓX[˜YÙ\‹\]TÞ\Ý[\ÊÂˆÙXÝ[Û•š\ÝX[Îˆ”ÙXÝ[Û•š\ÝX[ËˆÚÚ[Ð˜XÚÙ›Üˆ”ÚÚ[Ð˜XÚÙ›ÜˆJNÂˆËÈ8¦!HT‘Žˆ™\Ü[]HHÚ\™YØÜ˜]Ú[œÝXYÙˆ[ØØ][™ÈH\‹Yœ˜[YH]\˜[‚ˆÛÛœÝÝœÈHÞ”ØÙ[™Uš\ÝX[ÔÝ]TØÜ˜]ÚÂˆÝœË™HYØXÞUš\ÝX[ÂˆÝœË›[ÙHH•š\ÝX[[ÙNÂˆÝœËœ›Ý]HH›Ý]NÂˆÝœË›^[Ý]H^[Ý]ÂˆÝœË˜XÝ]™PØ\™[™^HXÝ]™PØ\™[™^ÂˆÝœË˜XÝ]™PØ\™X™[HXÝ]™PØ\™Ë›X™[ÏÈ[ÂˆÝœË˜XÝ]™PØ\™YHXÝ]™PØ\™ËšYÏÈ[ÂˆÝœË˜ÛÛ[\H”ÝYÙU[š[™Ë˜ÛÛ[\ÂˆÝœË˜˜XÚÙ›Ü\H”ÝYÙU[š[™Ë˜˜XÚÙ›Ü\ÂˆÝœË˜˜XÚÙ›ÜHH”ÝYÙU[š[™Ë˜˜XÚÙ›ÜNÂˆÝœË™[˜X›YHYNÂˆ”ØÙ[™Uš\ÝX[ÓX[˜YÙ\‹\]JÝœÊNÂˆžHÂˆ”ÙXÝ[Û•š\ÝX[ÏË\]JYØXÞUš\ÝX[
NÂˆBˆØ]ÚÈÊˆ›ÛÜ
‹ÈBˆžHÂˆ”ÚÚ[Ð˜XÚÙ›ÜË\]JYØXÞUš\ÝX[
NÂˆBˆØ]ÚÈÊˆ›ÛÜ
‹ÈBˆBˆËÈ‹[˜]]™H›Z[™È˜YÙ\È\™HXÛÜ˜]]™NÈÈ›ÝÞ[˜ÈHÝYÙH›ÜˆY[‚ˆËÈ˜YÙKÙXÛÜ˜]]™HÞ\Ý[\ÈÛˆ]™\žHÛYHˆœ˜[YK‚ˆYˆ
ÝYÙT[ˆOOH	ÝØZÙKY]™[	È	‰ˆ›Z[™Ð˜YÙ\ÖËœ›ÛÝËš\ÚX›JHÂˆÞ˜YÙTÝYÙTØÜ˜]Ú™\H”ÝYÙU[š[™Ë˜ÛÛ[\
ÈŽMNÂˆÞ˜YÙTÝYÙTØÜ˜]ÚšZYÚH”ÝYÙU[š[™Ë˜ÛÛ[[™RZYÚ
ÈMÂˆÞ˜YÙTÝYÙTØÜ˜]ÚœØØ[HHKŒÂˆžHÂˆ›Z[™Ð˜YÙ\Ö‹œÙ]”ÝYÙOËŠÞ˜YÙTÝYÙTØÜ˜]Ú
NÂˆBˆØ]ÚÈBˆBˆK[™Yš[™Y	Þ‹\ÝYÙKXÛÛ[	ÊNÂˆÛÛœÝ˜Z[™\Ù[\”[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	Ü˜Z[\™\Ù[\‰Ë›ÝÊNÂˆYˆ
˜Z[™\Ù[\”[ŠHÂˆ”ØY™J

HOˆY˜][’Ý™\‘ÛÝÔÝ]SXXÚ[™K\]J
K[™Yš[™Y	Þ‹ZÝ™\‹YÛÝË\Ý]K[XXÚ[™K]\]IÊNÂˆYˆ
\Ò[[Y\œÚ]™T›Ú™XÝ[ÙJ
JHÂˆ”ØY™J

HOˆÂˆ\]TÜ]X[›Ú™XÝÙXÝ[ÛŠ
NÂˆÛÛœÝ™^XÝ]™HH›Ý]HOOH	ØX›Ý]	È	‰ˆ\˜ÔÜ[™LÑË™[˜X›YˆÈ
\˜ÔÜ[™LÑ™Ù]XÝ]™R[™^ËŠ
HÏÈX]œ›Ý[™
Ù]XÝ]™R[[Y\œÚ]™T˜Z[[™^

JJBˆˆX]œ›Ý[™
Ù]XÝ]™R[[Y\œÚ]™T˜Z[[™^

JNÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
™^XÝ]™JNÂˆK[™Yš[™Y	ÜÜ]X[\˜Z[]\]IÊNÂˆBˆ[ÙHÂˆÛÛœÝ˜Z[œšYÙHHÙ]”˜Z[œšYÙJ
NÂˆYˆ
˜Z[œšYÙJHÂˆ”ØY™J

HOˆÂˆYˆ
^[Ý]OOH	ÙÜšY	ÊHÂˆ˜Z[œšYÙKœÙ]ÜšYÙ™œÙ]JÙ]ÜšYÙ™œÙ]›Ü”Ý]J
JNÂˆBˆ[ÙHÂˆËÈ\ÜÈŽKŒMNˆHœ›ÝÜÙ\ˆ™]™\œÙQØÚÑ[]˜]Üˆ
›Ý[™ÈHœ›ÝÜÙ\‚ˆËÈØ\™˜Z[
H]\Ý“Õ\]H\š[™È‹ˆ\ÙHH‹[˜]]™BˆžHÂˆ™]™\œÙQØÚÑ[]˜]Ü–Ë\]J›Ý]JNÂˆBˆØ]ÚÈBˆBˆ˜Z[œšYÙK\]J›Ý]K[™Yš[™Y
NÂˆÛÛœÝ™^XÝ]™HH›Ý]HOOH	ØX›Ý]	È	‰ˆ\˜ÔÜ[™LÑË™[˜X›YˆÈ
\˜ÔÜ[™LÑ™Ù]XÝ]™R[™^ËŠ
HÏÈX]œ›Ý[™
˜Z[œšYÙKš[™^
JBˆˆX]œ›Ý[™
˜Z[œšYÙKš[™^
NÂˆÛÜ™KœÙ]XÝ]™PØ\™[™^
™^XÝ]™JNÂˆK[™Yš[™Y	Ü˜Z[]\]IÊNÂˆBˆBˆBˆYˆ
˜Z[™\Ù[\”[ŠBˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T˜Z[ÛÜšÊ	ÔTÔÍŽKŒLŒÎœÜÝ\˜Z[\™\Ù[\‹\[‰ÊNÂˆËÈTÔÍŽKŒ8 %Ü]X[Ù^X›Ø\™ÝÛœÈœ˜[Y\ÈÛ›HÚ[HHš[š]H[Y\™Ù[˜ÙKˆËÈ\ÛZ\ÜØ[ÜˆÝ\™H[Üœ˜[œØXÝ[Ûˆ\ÈXÝ]™KˆÙX\˜ÚÝ[YKÚÙ^H]™[ÂˆËÈ]]]HZ\ˆY™™XÝYÝ]H[[YYX][H[™™]™\ˆXÜ]Z\™H[ˆYHÛÜ‚ˆÛÛœÝÜ]X[Ù^X›Ø\™[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ÜÜ]X[ZÙ^X›Ø\™\™\Ù[\‰Ë›ÝÊNÂˆYˆ
Ü]X[Ù^X›Ø\™[ŠHÂˆ”ØY™J

HOˆÜ]X[Ø\™˜Z[Ù^X›Ø\™Ë\]OËŠ
K[™Yš[™Y	ÜÜ]X[XØ\™\˜Z[ZÙ^X›Ø\™]\]IÊNÂˆ\ÜÍŽMŒ™XÛÛ˜Ú[TÜ]X[Ù^X›Ø\™ÛÜšÊ	ÜÜÝ\Ü]X[ZÙ^X›Ø\™\™\Ù[\‹\[‰ÊNÂˆBˆËÈTÔÍŽKLH8 %HÚ\™Y™\ÛÝ\˜ÙKXYZ\ÜÚ[Ûˆ]]Üš]HÝÛœÈÛ›H›Ý[™YˆËÈ^[œÚ]™K]ÛÜšÈYZ\ÜÚ[Û‹ˆ]\È›Èš]˜]HQ‹Ý\]HÛÜˆ]Y]YYÛÜšÂˆËÈØZÙ\È\È™\Ù[\ˆ[™KH[\ÛÛœÝ[Y\ÈH[™HYÙ][™H[™BˆËÈÛY\È]]ÛX]XØ[HÚ[™]™\ˆ\™H\È›È[›˜X›HÛÜšÈ
[˜ÛY[™ÈÚ[BˆËÈ[ˆ\Þ[˜ÈÚY\‹Û™]ÛÜšÈ\ÚÈ\ÈY\™[HØZ][™È›ÜˆÛÛ\][ÛŠK‚ˆÛÛœÝ\ÜÙ]Ø\›]\[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	Ø\ÜÙ]]Ø\›]\\[[YIË›ÝÊNÂˆYˆ
\ÜÙ]Ø\›]\[ŠBˆ”ØY™J

HOˆÂˆ[\”™\ÛÝ\˜ÙPYZ\ÜÚ[Û]]Üš]J
NÂˆK[™Yš[™Y	Ü\ÜÍŽMLK\™\ÛÝ\˜ÙKXYZ\ÜÚ[Û‹\[\	ÊNÂˆÛÛœÝX›Ý]\˜Ô[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ØX›Ý]X\˜Ë\™\Ù[\‰Ë›ÝÊNÂˆYˆ
X›Ý]\˜Ô[ŠBˆ”ØY™J

HOˆÂˆYˆ
\Ò\ÝÜšXØ[\˜ÐX›Ý]XÝ]™J
JHÂˆ]Ü[™HH\˜ÔÜ[™LÑÂˆYˆ
\Ü[™JBˆÜ[™HH[œÝ\™P\˜ÔÜ[™Q›Ü–X›Ý]

NÂˆ\VX›Ý][Y[[™TXÙ[Y[
Ü[™JNÂˆX›Ý]^[Ý][ÙHH^[Ý]OOH	ÙÜšY	ÈÈ	Û[™IÈˆ	Ø\˜ÉÎÂˆÜ[™OËœÙ]^[Ý][ÙOËŠX›Ý]^[Ý][ÙJNÂˆYˆ
Ü[™H	‰ˆ
\Ü[™K™[˜X›Y\Ü[™K™Ü›Ý\š\ÚX›JJBˆ™Yœ™\ÚX›Ý]\˜ÔÜ[™J	ÝXÚË]š\ÚX›K\™XÛÝ™\‰ÊNÂˆÛÛœÝX›Ý]\˜ÑH\ÜÍŽLMÌÔ™\ÛÛ™PX›Ý]\˜Ô™\Ù[\‘
›ÝË
NÂˆÜ[™OË\]JX›Ý]\˜Ñ
NÂˆ\ÜÍŽLMÌÔ™XÛÛ˜Ú[PX›Ý]\˜Ñš[š]UÛÜšÊÜ[™K	ÜÜÝ]\]IÊNÂˆYˆ
[Y[[™LÑ
Bˆ[Y[[™LÑ™Ü›Ý\š\ÚX›HH˜[ÙNÂˆžHÈ[Y[[™UROËœÙ]š\ÚX›OËŠ˜[ÙJNÈHØ]ÚÈBˆBˆ[ÙHYˆ
\ÜÍP\˜ÔÜ[™Q˜YSÝ]XÝ]™Bˆ	‰ˆ
\˜ÔÜ[™LÑËš\ÐY˜[˜ÙY^]XÝ]™OËŠ
H\˜ÔÜ[™LÑËš\ÐY˜[˜ÙY^]™XYUÒYOËŠ
JJHÂˆÛÛœÝÜ[™HH\˜ÔÜ[™LÑÂˆÛÛœÝX›Ý]\˜ÑH\ÜÍŽLMÌÔ™\ÛÛ™PX›Ý]\˜Ô™\Ù[\‘
›ÝË
NÂˆÜ[™OË\]JX›Ý]\˜Ñ
NÂˆYˆ
Ü[™OË˜ÛÛœÝ[YPY˜[˜ÙY^]™XYUÒYOËŠ
JHÂˆ\ÜÍŽML‘š[˜[^™PY˜[˜ÙY\˜Ñ^]
	Þ‹\™\Ù[\‰Ë\ÜÍP\˜ÔÜ[™Q˜YSÝ]ÚÙ[ŠNÂˆ\ÜÍŽLMÌÓ\ÝX›Ý]\˜Ô™\Ù[\”[]HÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÛY\
	ØX›Ý]X\˜Ë\™\Ù[\‰Ë	Ü™\Ù[\‹\Ý]IË	ÔTÔÍŽKLŽ˜Y˜[˜ÙYY^]XÛÛ\]IÊNÂˆBˆ[ÙHÂˆ\ÜÍŽLMÌÔ™XÛÛ˜Ú[PX›Ý]\˜Ñš[š]UÛÜšÊÜ[™K	ØY˜[˜ÙYY^]\ÜÝ]\]IÊNÂˆBˆBˆ[ÙHYˆ
\\ÜÍP\˜ÔÜ[™Q˜YSÝ]XÝ]™H	‰ˆ
\˜ÔÜ[™LÑË™[˜X›Y\˜ÔÜ[™LÑË™Ü›Ý\Ëš\ÚX›JJHÂˆ\ÜÍŽ›Ü˜ÙQš[˜[^™P\˜ÔÜ[™RY[Š	ÝXÚË[›Û‹XX›Ý]XÛX[\	ÊNÂˆ\ÜÍŽLMÌÓ\ÝX›Ý]\˜Ô™\Ù[\”[]HÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÛY\
	ØX›Ý]X\˜Ë\™\Ù[\‰Ë	Ü™\Ù[\‹\Ý]IË	ÔTÔÍŽKŒMÎN››ÝXX›Ý]	ÊNÂˆBˆK[™Yš[™Y	Ø\˜ÜÜ[™LÙ	ÊNÂˆYˆ
\ÜÍŽLLŒÒ\Ö‘Ü˜X“˜]šYØ][Û•ÛÜšÊ’[œ]
JHÂˆ”ØY™J

HOˆ\]V’[[Y\œÚ]™QÜ˜X“˜]šYØ][ÛŠ’[œ]
K[™Yš[™Y	Þ‹YÜ˜X‹[˜]‰ÊNÂˆBˆYˆ
\ÜÍŽLLŒÒ\Ö•[XœÝXÚÓ˜]šYØ][Û•ÛÜšÊ’[œ]
JHÂˆ”ØY™J

HOˆ\]V’[[Y\œÚ]™U[XœÝXÚÓ˜]šYØ][ÛŠ›ÝË’[œ]
K[™Yš[™Y	Þ‹][XœÝXÚË[˜]‰ÊNÂˆBˆYˆ
”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\Ëš\ÐXÝ]™T›ÝÔØÜ›ÛÛÜšÏËŠ
JHÂˆ”ØY™J

HOˆ”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\Ë\]OËŠ›ÝÊK[™Yš[™Y	Þ‹\Ù][™ÜËXXØÙ\ÜÚXš[]K\›ÝË\ØÜ›Û	ÊNÂˆBˆÛÛœÝÜÝYÚ[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ÜÜÝYÚ\™\Ù[\‰Ë›ÝÊNÂˆYˆ
ÜÝYÚ[ŠHÂˆÛÛœÝÙX”˜Z[œšYÙQ›Ü”ÜÝYÚHZ\Ò[[Y\œÚ]™V“[ÙJ
HÈÙ]”˜Z[œšYÙJ
Hˆ[Âˆ”ØY™J

HOˆÂˆÛÛœÝ‘Y™™XÝ]™TÜÝ[™^H
›Ý]HOOH	ØX›Ý]	È	‰ˆ\˜ÔÜ[™LÑË™[˜X›YˆÈ
\˜ÔÜ[™LÑ™Ù]XÝ]™R[™^ËŠ
HÏÈ
Bˆˆ
\Ò[[Y\œÚ]™V“[ÙJ
BˆÈX]œ›Ý[™
Ù]XÝ]™R[[Y\œÚ]™T˜Z[[™^

JBˆˆ
ÙX”˜Z[œšYÙQ›Ü”ÜÝYÚÈX]œ›Ý[™
ÙX”˜Z[œšYÙQ›Ü”ÜÝYÚš[™^
Hˆ
˜Z[ÈX]œ›Ý[™
˜Z[š[™^ÏÈ
Hˆ
JJJNÂˆ\]U˜XÚÙYÜÝYÚš\ÝX[Ê‘Y™™XÝ]™TÜÝ[™^
NÂˆK[™Yš[™Y	ÜÜÝYÚ	ÊNÂˆ”ØY™J

HOˆÈYˆ
[[Y\œÚ]™RÛÙÜ˜\XÔÞ[^ÜÝYÚËš\Ñ[˜X›YËŠ
JBˆ\]R[[Y\œÚ]™RÛÙÜ˜\XÔÞ[^ÜÝYÚ[[YJ’[œ]
NÈK[™Yš[™Y	Ü\ÜÍMKZ[[Y\œÚ]™K\Þ[^\ÜÝYÚ	ÊNÂˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[TÜÝYÚÛÜšÊ	ÔTÔÍŽKŒMÍÎœÜÝ\ÜÝYÚ\[‰ÊNÂˆBˆÛÛœÝÜ]X[šY[Ó[Ù[[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ÜÜ]X[]šY[Ë[[Ù[\™\Ù[\‰Ë›ÝÊNÂˆYˆ
Ü]X[šY[Ó[Ù[[ŠHÂˆ”ØY™J

HOˆÂˆËÈ\ÜÈŽKŒMNˆÛ›H‹[˜]]™HÜ]X[YYXHX^H\]H\š[™È‹[™Û›BˆËÈÚ[ˆ]™[Ü\ˆš[˜[^˜][Ûˆ[ÙH\È›ÝÝ\™\ÜÚ[™ÈX]žHYYXKˆBˆËÈ”“ÕÔÑTˆšY[Ó[Ù[Þ\Ý[H
ÓH
ÈÙX‹XØ[Y\˜HY\Ú\ÊH\ÈÝÛ™YžHHÙX‚ˆËÈXÚÈ[™\È“Õ™XXÚYœ›ÛHHˆ]
™[[Ý™Y›ÝÝ\™\ÜÙY
K‚ˆYˆ
\Ò[[Y\œÚ]™T›Ú™XÝÔ›Ý]J›Ý]JH	‰ˆÜ]X[›Ú™XÝšY[Ó[Ù[Þ\Ý[OËš\ÓÜ[ˆ	‰ˆ\[[YQÜ›X[˜ÞKœÚÝ[Ý\™\ÜÒX]žSYYXSØY[™Ê
JHÂˆÜ]X[›Ú™XÝšY[Ó[Ù[Þ\Ý[OË\]J
NÂˆBˆK[™Yš[™Y	ÝšY[Ë[[Ù[	ÊNÂˆBˆËÈ\ÜÈŽKŒMNˆÚÚ[Ð˜XÚÙ›ÜÞ\Ý[H
ÈÙXÝ[Û•š\ÝX[ÔÞ\Ý[H\™Hœ›ÝÜÙ\‹[ÝÛ™YˆËÈ[™™]™\ˆ™XXÚYœ›ÛHH[[Y\œÚ]™Hˆ™\Ù[\ˆ™YÚ\ÝžK‚ˆÛÛœÝÛÛ›ÛÓYYXT[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ØÛÛ›ÛË[YYXK\™\Ù[\‰Ë›ÝÊNÂˆYˆ
ÛÛ›ÛÓYYXT[ŠBˆ”ØY™J

HOˆÂˆÛÛœÝ[[YHHÛÛ›ÛÓYYXT[[YNÂˆYˆ
\[[YJBˆ™]\›ŽÂˆÛÛœÝ[[Y\œÚ]™HH\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™S[ÙJ
NÂˆ[[YKœÙ]š\ÚX›J[[Y\œÚ]™JNÂˆYˆ
Z[[Y\œÚ]™JBˆ™]\›ŽÂˆYˆ
ÛÛ›ÛÓYYXT[ˆOOH	ÝØZÙKY]™[	ÊHÂˆ[[YKœÙ]™\Ù[][Û“[ÙJ“[ÙQØ]K™Ù][ÙJ
HOOH	Þ‹X\‰ÈÈ	Ø\‰Èˆ	Ýœ‰ÊNÂˆ[[YKœÙ]^[Ý][ÙJ^[Ý]OOH	ÙÜšY	ÈÈ	ÙÜšY	Èˆ	Ü˜Z[	ÊNÂˆ[[YKœÙ]˜XÚÕš\ÚX›J›Ý]HOOH	ÚÛYIÊNÂˆ[[YKœÙ]XØÙ\ÜÚXš[]PXÝ]™JÙ]˜]]™VXØÙ\ÜÚXš[]Q[˜X›Y

JNÂˆ[[YKœÙ]]Y[Ñ[˜X›Y
HX]Y[Ô\˜[\Ë™[˜X›Y
NÂˆ[[YKœÙ][œÝXÝ[ÛœÐXÝ]™J’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	ÛÜ\˜][™ËZ[œÝXÝ[ÛœÉÊNÂˆBˆÛÛœÝYYXTÝ]HHÞ“YYXTÝ]TØÜ˜]ÚÂˆYYXTÝ]K]HH]\ÚXË™Ù]Ý\œ™[˜XÚÕ]J
NÂˆYYXTÝ]Kš\Ô^Z[™ÈH]\ÚXË™Ù]\Ô^Z[™Ê
NÂˆYYXTÝ]K˜Ý\œ™[[YHH]\ÚXË™Ù]Ý\œ™[[YJ
NÂˆYYXTÝ]K™\˜][ÛˆH]\ÚXË™Ù]\˜][ÛŠ
NÂˆYYXTÝ]K˜Ý\œ™[[™^H]\ÚXË™Ù]Ý\œ™[[™^

NÂˆ[[YKœÙ]YYXTÝ]JYYXTÝ]JNÂˆ[[YK\]J
NÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÙ]XÝ]š]JÂˆ™\Ù[\Žˆ	ØÛÛ›ÛË[YYXK\™\Ù[\‰ËˆXÝ]š]NˆYYXTÝ]Kš\Ô^Z[™ÂˆÈÈÚ[™ˆ	ØØY[˜ÙY]ÛÜšÉËÝÛ™\Žˆ	Ü^Z[™Ë[YYXK\Ý]KX[™XÛÛ›ÛX[š[X][Û‰Ë[\˜[\ÎˆTÔÍŽWÎLÓQQPWÔVRS‘×ÓTÈBˆˆÈÚ[™ˆ	ÙÜ›X[	ÈKˆÛÝ\˜ÙNˆ	Ü™\Ù[\‹\Ý]IËˆ™X\ÛÛŽˆ	ÜÜÝXÛÛ›ÛË[YYXK]\]N›YYXK]˜[œÜÜ[Û›IËˆJNÂˆK[™Yš[™Y	Þ‹XÛÛ›ÛË[YYXIÊNÂˆÛÛœÝ[™[ÔÝÜ˜YÙT[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	Ü[™[Ë\ÝÜ˜YÙK\™\Ù[\‰Ë›ÝÊNÂˆYˆ
[™[ÔÝÜ˜YÙT[ŠBˆ”ØY™J

HOˆÂˆÛÛœÝ[[Y\œÚ]™HH\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™S[ÙJ
NÂˆÛÛœÝ[š\›Û›Y[[Ý]HHÚ\™Y‘^\šY[˜ÙS[ÙTÙ\ÜÚ[Û]]Üš]K™Ù]Ý]J
NÂˆÛÛœÝ[š\›Û›Y[[™[™\Ù[YH[[Y\œÚ]™H	‰ˆ[š\›Û›Y[[Ý]KšÚ[™OOH	Ü™\Ù[Y	ÎÂˆÛÛœÝ[š\›Û›Y[[™[ÝÛœÓÝ™\›^HH[š\›Û›Y[[™[™\Ù[Y	‰ˆ’[[Y\œÚ]™SÝ™\›^RÚ[™OOH	Ù^\šY[˜ÙK[[ÙIÎÂˆÛÛœÝÝÜ˜YÙT[™[Ü[ˆH[[Y\œÚ]™H	‰ˆ\Ö”[™[ÔÝÜ˜YÙSÝ™\›^SÜ[‘›ÜXÝ]™SÝÛ™\Š’[[Y\œÚ]™SÝ™\›^RÚ[™
NÂˆÛÛœÝ[[YHH”[™[ÔÝÜ˜YÙT[[YNÂˆYˆ
[š\›Û›Y[[™[™\Ù[Y
HÂˆ‘[š\›Û›Y[[[ÙT[™[Ë\]J
NÂˆYˆ
‘[š\›Û›Y[[[ÙT[™[Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
JHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKØZÙQœ˜[YUÛÜšÊ	Ü[™[Ë\ÝÜ˜YÙK\™\Ù[\‰Ë	Ù[š\›Û›Y[[\[™[X\]XK[ÜšYÚ[‹\ØØ[IË	Ü™\Ù[\‹\Ý]IË[š\›Û›Y[[\[™[IÜ[™[ÔÝÜ˜YÙT[ŸN˜XÝ]™KX\]XK\ØØ[X
NÂˆBˆ[ÙHYˆ
[™[ÔÝÜ˜YÙT[ˆOOH	Ùœ˜[YK]ÛÜšÉÊHÂˆËÈ™\ÝÜ™HHÜ™[˜\žHÌÈ\È[š\›Û›Y[[\[™[Ý™\ˆØY[˜ÙHÛ˜ÙBˆËÈš[š]HÜšYÚ[‹\ØØ[H[Ý[Ûˆ\ÈÙ]Yˆ›È\›X[™[œ˜[YK]ÛÜšÈ™[XZ[œË‚ˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\Ê	Ü™\Ù[\‹\Ý]IË	Ù[š\›Û›Y[[\[™[X\]XK\ØØ[K\Ù]Y	ÊNÂˆBˆBˆYˆ
[š\›Û›Y[[™[ÝÛœÓÝ™\›^JHÂˆ[[YOËœÙ]š\ÚX›J˜[ÙJNÂˆ™]\›ŽÂˆBˆYˆ
\[[YJBˆ™]\›ŽÂˆ[[YKœÙ]š\ÚX›JÝÜ˜YÙT[™[Ü[ŠNÂˆYˆ
\ÝÜ˜YÙT[™[Ü[ŠBˆ™]\›ŽÂˆYˆ
[™[ÔÝÜ˜YÙT[ˆOOH	ÝØZÙKY]™[	ÊHÂˆ[[YKœÙ]™\Ù[][Û“[ÙJ“[ÙQØ]K™Ù][ÙJ
HOOH	Þ‹X\‰ÈÈ	Ø\‰Èˆ	Ýœ‰ÊNÂˆ[[YKœÙ]›Ý]JÝš[™Ê›Ý]H	ÚÛYIÊJNÂˆ[[YKœÙ]Ý™\›^RÚ[™
\Ö”ÝÜ™Y[™[Ý™\›^RÚ[™
’[[Y\œÚ]™SÝ™\›^RÚ[™
HÈ’[[Y\œÚ]™SÝ™\›^RÚ[™ˆ	Û›Û™IÊNÂˆËÈTÔÍŽKŒŽˆ™\Ù[\ˆØZÙHØ[ˆ[š[X]KÜ™XYÝ]HÛ›NÈ[š\›Û›Y[[ˆËÈ[™[Ü™X][Ûˆ[™š\ÚXš[]H™[XZ[ˆ^Û\Ú]™HÈHY™XÞXÛH]]Üš]K‚ˆBˆ[[YK\]J
NÂˆK[™Yš[™Y	Þ‹\[™[Ë\ÝÜ˜YÙIÊNÂˆÛÛœÝÞ\Ý[SÝ™\šY]Ô[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ÜÞ\Ý[K[Ý™\šY]Ë\™\Ù[\‰Ë›ÝÊNÂˆYˆ
Þ\Ý[SÝ™\šY]Ô[ŠBˆ”ØY™J

HOˆÂˆÛÛœÝ™\Ù[\ˆH”Þ\Ý[SÝ™\šY]Ô™\Ù[\ŽÂˆYˆ
\™\Ù[\ŠHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÛY\
	ÜÞ\Ý[K[Ý™\šY]Ë\™\Ù[\‰Ë	Ü™\Ù[\‹\Ý]IË	ÜÞ\Ý[K[Ý™\šY]Ë\™\Ù[\‹XXœÙ[	ÊNÂˆ™]\›ŽÂˆBˆ™\Ù[\‹\]J
NÂˆYˆ
™\Ù[\‹š\ÐXÝ]™Qœ˜[YUÛÜšÊ
JHÂˆÛÛœÝXÝ]š]HHÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžK™Ù]XÝ]š]J	ÜÞ\Ý[K[Ý™\šY]Ë\™\Ù[\‰ÊNÂˆYˆ
XÝ]š]KšÚ[™OOH	Ùœ˜[YK]ÛÜšÉÈXÝ]š]K›ÝÛ™\ˆOOH	ÜÞ\Ý[K[Ý™\šY]Ë\Ù\]Y[X[LÙY[Y\™Ù[˜ÙIÊHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKØZÙQœ˜[YUÛÜšÊ	ÜÞ\Ý[K[Ý™\šY]Ë\™\Ù[\‰Ë	ÜÞ\Ý[K[Ý™\šY]Ë\Ù\]Y[X[LÙY[Y\™Ù[˜ÙIË	Ü™\Ù[\‹\Ý]IËÞ\Ý[K[Ý™\šY]ËIÜÞ\Ý[SÝ™\šY]Ô[ŸNœ™XXÜ]Z\™K[ÜÝYœ˜[YK]ÛÜšØ
NÂˆBˆBˆ[ÙHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÛY\
	ÜÞ\Ý[K[Ý™\šY]Ë\™\Ù[\‰Ë	Ü™\Ù[\‹\Ý]IË	ÜÞ\Ý[K[Ý™\šY]ËYœ˜[YK]ÛÜšËZYIÊNÂˆBˆK[™Yš[™Y	Þ‹\Þ\Ý[K[Ý™\šY]Ë]˜[œ]Z[\š\K][YK\ÚYÛ˜[	ÊNÂˆËÈTÔÍŽKÌŽˆÛÛXÝ[™XÛÛ˜Ú[X][Ûˆ\È]™[Yš]™[ˆžH˜Z[Ý™\‚ˆËÈÝ\Ù[™]™[Ëˆ›È\‹Yœ˜[YHÙ[X[XÈÝ™\ˆØØ[ˆ™[XZ[œÈ\™K‚ˆËÈ^\›˜[[™Ù™ˆÝ]H\Èœ˜[YK\Ý\YÛ›HÚ[HH˜[œØXÝ[Ûˆ\ÈXÝ]™K‚ˆËÈH[™Ù™ˆÛÛ›Û\ˆ™[XZ[œÈXÝ]™HÛ›HÛ™È[›ÝYÚÈÛ\ÜÚYžH^XÝYˆËÈš\ÚXš[]KÙ›ØÝ\È™Z]š[ÜŽÈ]\È›ÈÛÛXÝ\[™[ÛÛ[Z]]]Üš]H[ˆ\È\ÜË‚ˆžHÂˆYˆ
‘^\›˜[[™Ù™ÛÛ›Û\Ëš\ÐXÝ]™OËŠ
JHÂˆ‘^\›˜[[™Ù™ÛÛ›Û\‹\]J›ÝËÂˆ[[Y\œÚ]™Uš\ÚX›Nˆ\Ò[[Y\œÚ]™V“[ÙJ
H	‰ˆ\Ö”Ù\ÜÚ[Û‘[Uš\ÚX›TÝ]J\Ý”Ù\ÜÚ[Û•š\ÚXš[]TÝ]JKˆJNÂˆBˆBˆØ]ÚÈBˆÛÛœÝ]]Ü™YÝ™\›^T[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	Ø]]Ü™Y[Ý™\›^K\™\Ù[\‹\Þ[˜ÉË›ÝÊNÂˆYˆ
]]Ü™YÝ™\›^T[ŠHÂˆ”ØY™J

HOˆÂˆ“Ü\˜][™Ò[œÝXÝ[ÛœÐ]]Ü™Y[™[™\Ù[\Ë\]OËŠ›ÝÊNÂˆÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ë\]OËŠ›ÝÊNÂˆÛÛXÝ[šÒ[™\Ù[\Ë\]OËŠ›ÝÊNÂˆÞ[˜Ö]]Ü™YÝ™\›^T™\Ù[\œÊTÔÍŽKŒLŒÎ‰Ø]]Ü™YÝ™\›^T[ŸX
NÂˆÛÛœÝÜ\˜][™Ò[œÝXÝ[ÛœÐXÝ]™HHH^“Ü\˜][™Ò[œÝXÝ[ÛœÐ]]Ü™Y[™[™\Ù[\Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
NÂˆÛÛœÝÛÛXÝÛ˜\ÚÝXÝ]™HHH^ÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
NÂˆÛÛœÝÛÛXÝ[XÝ]™HHH^ÛÛXÝ[šÒ[™\Ù[\Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
NÂˆYˆ
Ü\˜][™Ò[œÝXÝ[ÛœÐXÝ]™HÛÛXÝÛ˜\ÚÝXÝ]™HÛÛXÝ[XÝ]™JHÂˆÛÛœÝÝÛ™\ˆHÛÛXÝÛ˜\ÚÝXÝ]™BˆÈ	ØÛÛXÝ]ÙX‹\Û˜\ÚÝX\]XK\ØØ[K[ØØ[\ØÜ›Û	Âˆˆ
ÛÛXÝ[XÝ]™HÈ	ØÛÛXÝ[[šËXÛÛ^X[]\]Üš]\‰Èˆ	ÛÜ\˜][™ËZ[œÝXÝ[ÛœË]^\›ÝË\ØÜ›ÛX\]XK\ØØ[IÊNÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKØZÙQœ˜[YUÛÜšÊ	Ø]]Ü™Y[Ý™\›^K\™\Ù[\‹\Þ[˜ÉËÝÛ™\‹	Ü™\Ù[\‹\Ý]IË]]Ü™Y[Ý™\›^KIØ]]Ü™YÝ™\›^T[ŸN˜XÝ]™X
NÂˆBˆ[ÙHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKœÛY\
	Ø]]Ü™Y[Ý™\›^K\™\Ù[\‹\Þ[˜ÉË	Ü™\Ù[\‹\Ý]IË	Ø]]Ü™Y[Ý™\›^KYš[š]K]ÛÜšËXÛÛ\]IÊNÂˆBˆK[™Yš[™Y	Þ‹X]]Ü™Y[Ý™\›^K\™\Ù[\œÉÊNÂˆBˆÛÛœÝÝZY[˜ÙT[ˆH\ÜÍŽLLŒÕZÙV”™\Ù[\”[Š	ÙÝZY[˜ÙK\™\Ù[\‰Ë›ÝÊNÂˆYˆ
ÝZY[˜ÙT[ŠBˆ”ØY™J

HOˆÂˆÛÛœÝ[[YHH‘ÝZY[˜ÙT[[YNÂˆYˆ
\[[YJBˆ™]\›ŽÂˆÛÛœÝ[[Y\œÚ]™HH\ÜÍŽLLŒÒ\Ò[[Y\œÚ]™S[ÙJ
NÂˆÛÛœÝ]ÜšX[XÝ]™HH\Ñ^XÚ]]ÜšX[[š\›Û›Y[[[YPXÝ]™J
NÂˆÛÛœÝYÙ[XÝ]™HH\Ñ^XÚ]]]Û›Û[Ý\Ñ[š\›Û›Y[[[YPXÝ]™J
NÂˆÛÛœÝÝZY[˜ÙPXÝ]™HH[[Y\œÚ]™H	‰ˆ
]ÜšX[XÝ]™HYÙ[XÝ]™JNÂˆ[[YKœÙ]š\ÚX›JÝZY[˜ÙPXÝ]™JNÂˆYˆ
YÝZY[˜ÙPXÝ]™JBˆ™]\›ŽÂˆYˆ
ÝZY[˜ÙT[ˆOOH	ÝØZÙKY]™[	ÊHÂˆ[[YKœÙ]™\Ù[][Û“[ÙJ“[ÙQØ]K™Ù][ÙJ
HOOH	Þ‹X\‰ÈÈ	Ø\‰Èˆ	Ýœ‰ÊNÂˆ[[YKœÙ]›Ý]JÝš[™Ê›Ý]H	ÚÛYIÊJNÂˆ[[YKœÙ]Ý™\›^RÚ[™
\Ö”ÝÜ™Y[™[Ý™\›^RÚ[™
’[[Y\œÚ]™SÝ™\›^RÚ[™
HÈ’[[Y\œÚ]™SÝ™\›^RÚ[™ˆ	Û›Û™IÊNÂˆ[[YKœÙ]]ÜšX[XÝ]™J]ÜšX[XÝ]™JNÂˆ[[YKœÙ]YÙ[XÝ]™JYÙ[XÝ]™JNÂˆ[[YKœÙ]Ó]]Y
H^YÙ[ZTÝ]K›]]Y
NÂˆBˆ[[YK\]J
NÂˆK[™Yš[™Y	Þ‹YÝZY[˜ÙK\[[YIÊNÂŸB›]•RU^\™U˜[Y][Û”Ý\YH˜[ÙNÂ™[˜Ý[Ûˆ˜[Y]V•RU^\™P\ÜÙ]ÓÛ˜ÙJ
HÂˆYˆ
•RU^\™U˜[Y][Û”Ý\Y
Bˆ™]\›ŽÂˆ•RU^\™U˜[Y][Û”Ý\YHYNÂˆ›ÚY˜[Y]V•RU^\™T]ÊÂˆÛ“Z\ÜÚ[™Îˆ
]
HOˆÂˆžHÂˆ™\Ü‘]™[Ü\’[˜ÚY[
ÂˆÙ]™\š]Nˆ	ÝØ\›š[™ÉËˆØ]YÛÜžNˆ	Ø\ÜÙ]	ËˆY\ÜØYÙNˆˆRH^\™HZ\ÜÚ[™ÈÜˆ[œ™XXÚX›Nˆ	Ü]Xˆ\ÙNˆ”Ù\ÜÚ[Û”\ÙKˆ˜]ÎˆÈ]KˆJNÂˆBˆØ]ÚÂˆžHÂˆÛÛœÛÛKØ\›Š	ÖÒ˜[SÔÈ—HZ\ÜÚ[™ÈˆRH^\™IË]
NÂˆBˆØ]ÚÈBˆBˆKˆJK˜Ø]Ú

\œ›ÜŠHOˆÂˆžHÂˆ™\Ü‘]™[Ü\’[˜ÚY[
ÈÙ]™\š]Nˆ	ÝØ\›š[™ÉËØ]YÛÜžNˆ	Ø\ÜÙ]	ËY\ÜØYÙNˆ	ÖˆRH^\™H˜[Y][Ûˆ˜Z[Y	Ë\œ›Ü‹\ÙNˆ”Ù\ÜÚ[Û”\ÙHJNÂˆBˆØ]ÚÈBˆJNÂŸB™[˜Ý[Ûˆ[œÝ\™V‘›Ý[™][Û’[œÝ[Y

HÂˆYˆ
‘›Ý[™][Û’[œÝ[Y
Bˆ™]\›ŽÂˆ‘›Ý[™][Û’[œÝ[YHYNÂˆ[œÝ\™V‘]™[Ü\”[[Y\Ê
NÂˆ[œÝ\™R˜[SÔÒ[œ]ÝÛ™\œÚ\\™XÝÜ’[œÝ[Y

NÂˆ[œÝ\™V’[˜ÚY[Ø\\™R[œÝ[Y

NÂˆ˜[Y]V•RU^\™P\ÜÙ]ÓÛ˜ÙJ
NÂˆ”Þ\Ý[QØ]\ËœÙ][˜ÚY[Ú[šÊ
[˜ÚY[
HOˆÂˆ™\Ü‘]™[Ü\’[˜ÚY[
ÂˆÙ]™\š]Nˆ[˜ÚY[œÙ]™\š]HOOH	ÝØ\›š[™ÉÈÈ	ÝØ\›š[™ÉÈˆ	Ù\œ›Ü‰ËˆØ]YÛÜžNˆ	Ø\\™\ÜY	ËˆY\ÜØYÙNˆ[˜ÚY[›Y\ÜØYÙKˆ\œ›ÜŽˆ[˜ÚY[™\œ›Ü‹ˆ˜]Îˆ[˜ÚY[œ˜]ËˆJNÂˆJNÂˆ›ÚYÙ]˜[SÔÔ[[YQ[š\›Û›Y[ØY™J
K[Š

HOˆÂˆÞ[˜Ö“^[Ý][[YPÛÛ^

NÂˆÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÂˆJNÂˆ×Ü™YÚ\Ý\–‘ÛT›ÛÝÊ
NÂˆ×Ü™YÚ\Ý\–ÛÛ™›XÝÞ\Ý[\Ê
NÂˆ•ÙXY\\ˆH™]È˜[SÔÕÙXY\\ŠÂˆÝ\ÙX“ÛÜˆÝÜÙX“ÛÜˆØ]T™YÚ\ÝžNˆ”Þ\Ý[QØ]\ËˆÛÜ™NˆÛÜ™Kˆ[ÙQØ]Nˆ“[ÙQØ]Kˆ^[Ý][[YNˆ“^[Ý][[YKˆÙ]^[Ý]ÛÛ^ˆÙ]“^[Ý][[YPÛÛ^ˆ]™[Ü\”[™[[[YNˆ‘]™[Ü\”[™[[[YKˆ\]UÙX’[œ]ˆ
›ÝÊHOˆÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK˜Y\\•XÚÐÛÝ[
ÊÎÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝY\\•XÚÐ]H›ÝÎÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝY\\•XÚÑHÂˆÛÛœÝÝ\™˜XÙS[ÙHHÙ]˜[SÔÐXÝ]™TÝ\™˜XÙS[ÙJ
NÂˆYˆ
Ý\™˜XÙS[ÙHOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÈZ\Öœ›ÝÜÙ\•ÙX”[[YS[ÙJ
JHÂˆœ›ÝÜÙ\•ÙX’[œ]XYÛ›ÜÝXÜÔ[[YK›\ÝY\\›ØÚÙY™X\ÛÛˆHÝ\™˜XÙS[ÙH
È	ÎÙX‹XY\\‹^‹XœšYÙKYÜ›X[	ÎÂˆYˆ
•ÙXÛÛ›Û\’[œ][[YK™[˜X›Y•ÙX‘ÛTÚ[\”[[YK˜XÝ]™Hœ›ÝÜÙ\•ÙX‘X[Ý\œÛÜ”[[YKš\ÚX›JHÂˆ\™\ØX›Vœ›ÝÜÙ\•ÙXÛÛ›Û\\Y˜XÝÓÛ“›Û–œ›ÝÜÙ\•ÙXŠ	Ò˜[SÔÕÙXY\\Ž\]UÙX’[œ]‰È
ÈÝ\™˜XÙS[ÙJNÂˆBˆ™]\›ŽÂˆBˆžHÂˆ›Ü›X[^™Vœ›ÝÜÙ\•ÙX”Ý\™˜XÙR[œ]Ý]J	Ò˜[SÔÕÙXY\\Ž\]UÙX’[œ]	ÊNÂˆBˆØ]ÚÈBˆÛ•ÙXÛÛ›Û\’[œ]
›ÝÊNÂˆKˆÙ]ÙX’[œ][˜X›Yˆ
Ù[˜X›Y
HOˆÈÞ[˜Ò˜[SÔÒ[œ]ÝÛ™\œÚ\
	Ò˜[SÔÕÙXY\\ŽœÙ]ÙX’[œ][˜X›Y	ÊNÈKˆ™\Ù]ÙX’[œ]ˆ

HOˆÈÛX\–•ÙXÛÛ›Û\’[œ]Ý]J
NÈKˆJNÂˆY\\ˆH™]È˜[SÔÖY\\ŠÂˆ™[™\™\‹ˆËÈ\ÜÈŽKŒLNˆHˆY\\ˆ™XÙZ]™\ÈÓ“HHˆØÙ[™HÚ[ˆ]™]™\‚ˆËÈÙY\ÈHœ›ÝÜÙ\ˆØÙ[™HÜˆœ›ÝÜÙ\ˆØ[Y\˜KˆÙX–ˆš]™\ÈH™X[XYÙ]ˆËÈšY]ÎÈ”™Y™\™[˜ÙPØ[Y\˜H\ÈHZ[š[X[™Y™\™[˜ÙHØš™XÝ›Ü‚ˆËÈ™[™\™\‹œ™[™\Š”ØÙ[™K”™Y™\™[˜ÙPØ[Y\˜JK‚ˆØÙ[™Nˆ”ØÙ[™KˆØ[Y\˜Nˆ”™Y™\™[˜ÙPØ[Y\˜KˆÝ\ÙX“ÛÜˆÝÜÙX“ÛÜˆÝ\Ü[™ÙX“ÛÜ›Ü’[[Y\œÚ]™Kˆ™\Ý[YUÙX“ÛÜY\’[[Y\œÚ]™KˆÛÜ™NˆÛÜ™Kˆ[ÙQØ]Nˆ“[ÙQØ]KˆØ]T™YÚ\ÝžNˆ”Þ\Ý[QØ]\ËˆÚ\™Y\]NˆXÚÖ‹ˆÙ][\˜XÝ]™T›ÛÝÎˆ

HOˆÙ]’[[Y\œÚ]™R[\˜XÝ[Û”›ÛÝÊ
KˆÙ]Ù[X[XÒ]ÎˆÙ]”Ù[X[XÒ]ËˆËÈTÔÍŽKÍˆ8 %[[Y\œÚ]™H˜Z[Ù\Ý\™HÞ\Ý[\ÈÛÛœÝ[YHH^\Ý[™È˜Z[ˆËÈ™\Ù[\‹Û^[Ý]Ùœ›Û\ÝYÙKÐ˜XÚÈ]]Üš]Y\Ëˆ^HÈ›Ý[™™\ˆ[ÙBˆËÈœ›ÛHY\Úš\ÚXš[]H[™È›ÝÜ™X]HHÙXÛÛ™˜]šYØ][Ûˆ]]Üš]K‚ˆÙ][[Y\œÚ]™T˜Z[Ù\Ý\™T™\Ù[\“ÝÛ™\Žˆ

HOˆÙ]XÝ]™T˜Z[™\Ù[\“ÝÛ™\Š
KˆÙ][[Y\œÚ]™T˜Z[Ù\Ý\™S^[Ý]ˆ

HOˆ^[Ý]OOH	ÙÜšY	ÈÈ	ÙÜšY	Èˆ	Ü˜Z[	ËˆÙ][[Y\œÚ]™T˜Z[Ù\Ý\™Qœ›ÛÝYÙT›ÛÝˆ

HOˆ[œÝ\™V‘œ›ÛÝYÙT›ÛÝ

KˆÙ][[Y\œÚ]™T˜Z[Ù\Ý\™T˜Z[ˆ

HOˆÙ]XÝ]™R[[Y\œÚ]™T˜Z[™\Ù[\Š
Kˆ\Ò[[Y\œÚ]™T˜Z[Ù\Ý\™P˜XÚÐ]˜Z[X›Nˆ

HOˆÚÝ[™\\™V˜XÚÐ]ÛŠ
Kˆ\™›Ü›R[[Y\œÚ]™T˜Z[Ù\Ý\™P˜XÚÎˆ
™X\ÛÛŠHOˆ˜]šYØ]R[[Y\œÚ]™P˜XÚÕÖ’ÛYJ™X\ÛÛŠKˆËÈTÔÍŽKŒÎMÈ8 %›Ú™XÝÈ™]Z[ˆZ\ˆ^\Ý[™ÈÙ[X[XÈ˜[˜XÚÈÛXÞK‚ˆËÈH\ÝÜšXØ[\˜È\XÚ\]\È›ÝYÚ]È™YÚ\Ý\™Y’[\˜XÝ[Û•\™Ù]ÎÂˆËÈ\™H\È›ÈÙXÛÛ™\˜Ë[Û›H˜^XØ\Ý]]Üš]H[ˆHY\\‹‚ˆÚÝ[\ÙQ˜[˜XÚÔÙ[X[XÒ]Îˆ

HOˆZ\Ò[[Y\œÚ]™T›Ú™XÝ[ÙJ
KˆÙ]YYXTÝ]NˆÙ]“YYXTÝ]KˆÙ]ÝYÙTÛ˜\ÚÝˆÙ]”ÝYÙTÛ˜\ÚÝˆÙ]^[\Ý›ÝÜÕ[š[™Îˆ

HOˆ[œÝ\™V”Ü]X[^[\ÝRT[[YJ
K™Ù]]™[Ü\–U[š[™ÔÛ˜\ÚÝ

KˆÙ]˜XÚÙ›ÜÝ]NˆÙ]˜XÚÙ›ÜÝ]Kˆ˜XÚÙ›ÜÜ›X[\š[™Ò[[Y\œÚ]™NˆYKˆÙ]Ü]X[Ú[”Û˜\ÚÝˆÙ]”Ü]X[Ú[”Û˜\ÚÝˆ]™[Ü\”[™[[[YNˆ‘]™[Ü\”[™[[[YHÏÈ[™Yš[™YˆÙ]™\ÛÛ™Y^[Ý]ˆÙ]™\ÛÛ™Y“^[Ý]Û˜\ÚÝˆÚÝ[™\ÝÜ™Pœ›ÝÜÙ\Ø[Y\˜SÛ‘^]ˆ

HOˆYKˆÙ]™\ÝÜ™S[ÙSÛ‘^]ˆ

HOˆ’[[Y\œÚ]™T™\ÝÜ™S[ÙKˆÙ]˜XÚÙ›ÜÛÛ›ÛÝ]NˆÙ]˜XÚÙ›ÜÛÛ›ÛÛ˜\ÚÝˆÛ”Ù\ÜÚ[Û•š\ÚXš[]PÚ[™ÙNˆ
š\ÚXš[]TÝ]KÜÙ\ÜÚ[Û‹Ù]Z[
HOˆÂˆYˆ
Z\ÐÝ\œ™[“X[˜YÙ\”Ù\ÜÚ[Û‘]Z[
Ù]Z[
JBˆ™]\›ŽÂˆÛÛœÝÝ]HHÝš[™Êš\ÚXš[]TÝ]HÏÈ	Ýš\ÚX›IÊNÂˆÛÛœÝ™]š[Ý\ÔÝ]HH\Ý”Ù\ÜÚ[Û•š\ÚXš[]TÝ]NÂˆÛÛœÝØ\Ò[\œ\YH\Ö”Ù\ÜÚ[Û’[\œ\Yš\ÚXš[]TÝ]J™]š[Ý\ÔÝ]JNÂˆÛÛœÝY[ˆH\Ö”Ù\ÜÚ[Û’[\œ\Yš\ÚXš[]TÝ]JÝ]JNÂˆÛÛœÝ›ØÝ\Ð›\œ™YH\Ö”Ù\ÜÚ[Û‘›ØÝ\Ð›\œ™Yš\ÚXš[]TÝ]JÝ]JNÂˆÛÛœÝ›ØÝ\Ô™\Ý[YYH\Ö”Ù\ÜÚ[Û‘›ØÝ\Ð›\œ™Yš\ÚXš[]TÝ]J™]š[Ý\ÔÝ]JH	‰ˆ\Ö”Ù\ÜÚ[Û‘[Uš\ÚX›TÝ]JÝ]JNÂˆÛÛœÝ^XÝY^\›˜[[™Ù™]]™[HH^‘^\›˜[[™Ù™ÛÛ›Û\Ëš\Ñ^XÝY[\œ\[ÛXÝ]™OËŠ
NÂˆÛÛœÝ^XÝY^\›˜[Ý\Ü[™HY[ˆ	‰ˆ^XÝY^\›˜[[™Ù™]]™[Âˆ]^XÝY^\›˜[™\Ý[YHH˜[ÙNÂˆ]^XÝY^\›˜[™\Ý[YRX[HH˜[ÙNÂˆÛÛœÝH\ÜÍŽLÎP™YÚ[–”Ù\ÜÚ[Û•š\ÚXš[]U˜[œØXÝ[ÛŠ™]š[Ý\ÔÝ]KÝ]KY[ŠNÂˆ\Ý”Ù\ÜÚ[Û•š\ÚXš[]TÝ]HHÝ]NÂˆžHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	ØÛÛXÝY^\›˜[Z[™Ù™‹]š\ÚXš[]IË

HOˆÂˆ‘^\›˜[[™Ù™ÛÛ›Û\Ëš[™Uš\ÚXš[]TÝ]OËŠÂˆÝ]Kˆ[\œ\YˆY[‹ˆ™]š[Ý\ÔÝ]KˆJNÂˆJNÂˆËÈTÔÍŽKÌŽˆš\ÚX›KX›\œ™Y\ÈH›ØÝ\ËÚ[œ]ÛÛ™][Û‹›ÝBˆËÈ™\Ù[][ÛˆÝ\Ü[œÚ[Ûˆ›Ý[™\žKˆ™\Ù\™H™[™\™\‹ÜÙ\ÜÚ[Û‹Ùœ›Û\ÝYÙKÂˆËÈ˜Z[Ü[™[ÝÛ™\œÚ\^XÝH\ËZ\ËˆÛ›H˜[œÚY[[œ]Ý]H\ÈÛX\™Y‚ˆYˆ
›ØÝ\Ð›\œ™Y
HÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	Ù›ØÝ\ËX›\‹Z[œ]X\˜š]\‹\™\Ù]	Ë

HOˆY\\Ë˜œšYÙOË™Ù]\˜š]\ËŠ
OËœ™\Ù]ËŠ
JNÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	Ù›ØÝ\ËX›\‹[˜]]™KXÝ\œÛÜ‹XÛX\‰Ë

HOˆY\\Ëš[œ]Ë˜ÛX\“˜]]™PÝ\œÛÜ”Ý]OËŠ
JNÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	Ù›ØÝ\ËX›\‹XÛÛ›Û\‹[˜]‹\™\Ù]	Ë

HOˆ™\Ù]’[[Y\œÚ]™PÛÛ›Û\“˜]•[Z[™Ê
JNÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	Ù›ØÝ\ËX›\‹YÜ˜X‹[˜]‹\™\Ù]	Ë

HOˆ™\Ù]’[[Y\œÚ]™QÜ˜X“˜]”[[YJYJJNÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	Ù›ØÝ\ËX›\‹Z›Þ\ÝXÚË\™[X\ÙIË

HOˆ™[X\ÙV’[[Y\œÚ]™R›Þ\ÝXÚÓX\ÙJ	ÜÙ\ÜÚ[Û‹]š\ÚX›KX›\œ™Y	ÊJNÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ•š\ÚXš[]Q›ØÝ\ÔÝ]HH	Ýš\ÚX›KX›\œ™Y\™\Ù\™K\™\Ù[][Û‰ÎÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆYˆ
›ØÝ\Ô™\Ý[YY
HÂˆËÈ›ÈÝÛ™\œÚ\™\Z\‹Ü™XÙ[\‹Ü™XZ[\È[ÝÙY›ÜˆH›\‹[Û›H›Ý[™ˆËÈš\ˆØZÙHÛ›H›Ý[™Y]]Ü™Y[Ý™\›^Hš[š]HÛÜšÈ[ˆØ\ÙHHPBˆËÈ›ÝYˆ[š[X][Ûˆœ˜[Y\ÈÚ[H›ØÝ\ÈØ\È[Ù]Ú\™K‚ˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	Ù›ØÝ\Ë\™\Ý[YKX]]Ü™Y[Ý™\›^K]ØZÙIË

HOˆÂˆYˆ
ÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
HÛÛXÝ[šÒ[™\Ù[\Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
JHÂˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊˆÉØ]]Ü™Y[Ý™\›^K\™\Ù[\‹\Þ[˜É×Kˆ	ÜÙ\ÜÚ[Û‹\\ÙIËˆ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YN™›ØÝ\Ë[Û›IËˆ
NÂˆBˆJNÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ•š\ÚXš[]Q›ØÝ\ÔÝ]HH	Ýš\ÚX›KY›ØÝ\Ë\™\ÝÜ™Y[›Ë[ÝÛ™\œÚ\\™\Z\‰ÎÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆYˆ
Y[ŠHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	ØÛÛXÝ]ÙX‹\Û˜\ÚÝ\Ý\Ü[™	Ë

HOˆÂˆÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ëš[™Uš\ÚXš[]TÝ\Ü[™YËŠ‹\Ù\ÜÚ[Û‹IÜÝ]_X
NÂˆÛÛXÝ[šÒ[™\Ù[\ËœÙ]Ý\Ü[™YËŠYK‹\Ù\ÜÚ[Û‹IÜÝ]_X
NÂˆJNÂˆBˆ[ÙHYˆ
Ø\Ò[\œ\Y
HÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	ØÛÛXÝ]ÙX‹\Û˜\ÚÝ\™\Ý[YIË

HOˆÂˆÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ëš[™Uš\ÚXš[]T™\Ý[YYËŠ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YIÊNÂˆÛÛXÝ[šÒ[™\Ù[\ËœÙ]Ý\Ü[™YËŠ˜[ÙK	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YIÊNÂˆJNÂˆBˆYˆ
Y[ŠHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ùœ›Û\ÝYÙKXÛÛ[Z]K\Ý\Ü[™	Ëˆ

HOˆ\Ü]Ú‘œ›ÛÝYÙPÛÛ[Z]JÂˆÚ[™ˆ—Ñ”“Ó•ÔÕQÑWÐÓÓ•S•RUWÑU‘S••’TÒP’SUWÔÕTÔS‘QˆÙ\ÜÚ[Û”™]š\Ú[ÛŽˆ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[Û‹ˆÜ]X[ÜÙTÝ]NˆÙ]Ü]X[Ø\™˜Z[ÜÙTÝ]Q›ÜÛÛ[Z]J
Kˆ™X\ÛÛŽˆ‹\Ù\ÜÚ[Û‹IÜÝ]_XˆJKˆ
NÂˆBˆ[ÙHYˆ
Ø\Ò[\œ\Y
HÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ùœ›Û\ÝYÙKXÛÛ[Z]K\™\Ý[YIËˆ

HOˆ\Ü]Ú‘œ›ÛÝYÙPÛÛ[Z]JÂˆÚ[™ˆ—Ñ”“Ó•ÔÕQÑWÐÓÓ•S•RUWÑU‘S••’TÒP’SUWÔ‘TÕSQQˆÙ\ÜÚ[Û”™]š\Ú[ÛŽˆ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[Û‹ˆÜ]X[ÜÙTÝ]NˆÙ]Ü]X[Ø\™˜Z[ÜÙTÝ]Q›ÜÛÛ[Z]J
Kˆ™X\ÛÛŽˆ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YIËˆJKˆ
NÂˆBˆYˆ
Y[ŠHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	ÜÜ]X[ZÙ^X›Ø\™]›ÚXÙKXX›Ü	Ëˆ

HOˆÜ]X[Ø\™˜Z[›ÚXÙR[œ]Ëš[™V•š\ÚXš[]R[\œ\[ÛËŠ‹\Ù\ÜÚ[Û‹IÜÝ]_X
Kˆ
NÂˆBˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ø]Y[Ë]Ë]š\ÚXš[]K]˜[œÜÜ	Ëˆ

HOˆÞ[˜ÕÐ[™]\ÚXÕš\ÚXš[]U˜[œÜÜ
Y[‹‹\Ù\ÜÚ[Û‹IÜÝ]_X
Kˆ
NÂˆYˆ
ZY[ˆ	‰ˆÜ]X[Ø\™˜Z[›ÚXÙR[œ]Ë˜XÝ]™JHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	ÜÜ]X[ZÙ^X›Ø\™]›ÚXÙKX]Y[ËZ\ÛÛ][Û‹\™X\ÜÙ\	Ëˆ

HOˆ™X\ÜÙ\Ü]X[Ø\™˜Z[›ÚXÙP]Y[Ò\ÛÛ][ÛŠ
Kˆ
NÂˆB‚ˆYˆ
Y[ŠHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	ÙÝZY[˜ÙKZYIË

HOˆ‘ÝZY[˜ÙT[[YOËœÙ]š\ÚX›J˜[ÙJJNÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	Ú[œ]X\˜š]\‹\™\Ù]	Ë

HOˆY\\Ë˜œšYÙOË™Ù]\˜š]\ËŠ
OËœ™\Ù]ËŠ
JNÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	Û˜]]™KXÝ\œÛÜ‹XÛX\‰Ë

HOˆY\\Ëš[œ]Ë˜ÛX\“˜]]™PÝ\œÛÜ”Ý]OËŠ
JNÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	ØÛÛ›Û\‹[˜]‹][Z[™Ë\™\Ù]	Ë

HOˆ™\Ù]’[[Y\œÚ]™PÛÛ›Û\“˜]•[Z[™Ê
JNÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	ÙÜ˜X‹[˜]‹\™\Ù]	Ë

HOˆ™\Ù]’[[Y\œÚ]™QÜ˜X“˜]”[[YJYJJNÂˆBˆ[ÙHÂˆÛÛœÝ[[Y\œÚ]™HH\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ü™\ÛÛ™KZ[[Y\œÚ]™K[[ÙIËˆ

HOˆ“[ÙQØ]Kš\ÖŠ
Kˆ˜[ÙKˆ
NÂˆYˆ
[[Y\œÚ]™JHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	ÙÝZY[˜ÙK\™\Ý[YIË

HOˆÂˆ‘ÝZY[˜ÙT[[YOËœÙ]š\ÚX›Jˆ\Ö‘ÝZY[˜ÙSÝ™\›^PXÝ]™J’[[Y\œÚ]™SÝ™\›^RÚ[™
Bˆ\Ñ^XÚ][š\›Û›Y[œ˜Z[”[[YPXÝ]™J
Kˆ
NÂˆJNÂˆ^XÝY^\›˜[™\Ý[YHHØ\Ò[\œ\Yˆ	‰ˆ^XÝY^\›˜[[™Ù™]]™[ˆ	‰ˆH^‘^\›˜[[™Ù™ÛÛ›Û\Ë™Ù]XYÛ›ÜÝXÜÏËŠ
OËšYš\ÚXš[]R[\œ\[ÛŽÂˆËÈHX›Ý]\˜È\È›ÝXÝ]™HÛˆÛÛXÝˆ]›ÚYÝXÚ[™È]ÂˆËÈ™\ÛÝ\˜Ù\È\š[™ÈHÛ›ÝÛˆ^\›˜[Xœ›ÝÜÙ\ˆ›Ý[™]š\‚ˆYˆ
Ø\Ò[\œ\Y	‰ˆY^XÝY^\›˜[™\Ý[YJHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	ØX›Ý]X\˜Ë\™\ÛÝ\˜ÙK\™\Ý[YIËˆ

HOˆ™Yœ™\ÚX›Ý]\˜ÔÜ[™J	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YIÊKˆ
NÂˆBˆËÈTÔÍŽKÌŽˆ[ˆ[[[Û˜[Y]KXœ›ÝÜÙ\ˆ›Ý[™]š\Ù\ÂˆËÈ›Ý^]H[[Y\œÚ]™HÙ\ÜÚ[Ûˆ[™Ù\È›Ý\ØX›HH‹[ÝÛ™YˆËÈ˜XÚÙÜ›Ý[™[™Kˆ™K\[›š[™ÈH[˜XÚÙÜ›Ý[™
ÈÓHÝÛ™\œÚ\ˆËÈ™\Ý[YH]Ûˆ]™\žHX[H^\›˜[[™Ù™ˆ™YY\ÜÛHØZÙ\ÂˆËÈœ›ØY™\Ù[\ˆÛÜšÈ[™Ø\ÈHÛÝ\˜ÙHÙˆ™]\›‹Yœ˜[YH™\ÜÝ\™K‚ˆËÈÙY\HÜ™[˜\žH]›Üˆ™X[Ý[™^XÝY[\œ\[ÛœË‚ˆYˆ
Y^XÝY^\›˜[™\Ý[YJHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ø˜XÚÙÜ›Ý[™]š\ÝX[\™\Ý[YIËˆ

HOˆ™\Ý[YV˜XÚÙÜ›Ý[™š\ÝX[Ñ›Ü’[[Y\œÚ]™TÙ\ÜÚ[ÛŠ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YIÊKˆ
NÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	ÙÛK[ÝÛ™\œÚ\\™\Ý[YIËˆ

HOˆ\T\ÜÍÝÛ™\œÚ\›ÜÝ\œ™[[ÙJ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YIÊKˆ
NÂˆBˆYˆ
^XÝY^\›˜[™\Ý[YJHÂˆÛÛœÝ™\Z\”Ý\Y]H


HOˆÈžHÈ™]\›ˆ\™›Ü›X[˜ÙK››ÝÊ
NÈHØ]ÚÈ™]\›ˆ]K››ÝÊ
NÈHJJ
NÂˆÛÛœÝ˜[Y][ÛˆH\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ù^\›˜[Z[™Ù™‹[YÚÙZYÚ]˜[Y][Û‰Ëˆ

HOˆ\ÜÍŽMŒU˜[Y]Q^XÝY^\›˜[[™Ù™”™\Ý[YJ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YN™^XÝYY^\›˜[Z[™Ù™‰ÊKˆÈX[Nˆ˜[ÙK˜Z[\™\ÎˆÉÝ˜[Y][Û‹\ÝYÙKY˜Z[Y	×HKˆ
NÂˆÛÛœÝX]žT™\Z\”™\]Z\™YH˜[Y][ÛËšX[HOOHYNÂˆ^XÝY^\›˜[™\Ý[YRX[HHZX]žT™\Z\”™\]Z\™YÂˆYˆ
X]žT™\Z\”™\]Z\™Y
HÂˆËÈYˆYÚÙZYÚ[˜\šX[È\™HÙ[Z[™[H\K˜[˜XÚÂˆËÈÈHÜ™[˜\žHœ›ØY™KX\›H™Y›Ü™HH\ÝX›\ÚYX]žBˆËÈÝÛ™\œÚ\™\Z\‹ˆX[H^XÝY[™Ù™œÈ™]™\ˆ[ˆ\Ë‚ˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ù^\›˜[Z[™Ù™‹Y\KX˜XÚÙÜ›Ý[™\™\Ý[YIËˆ

HOˆ™\Ý[YV˜XÚÙÜ›Ý[™š\ÝX[Ñ›Ü’[[Y\œÚ]™TÙ\ÜÚ[ÛŠ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YN™^\›˜[Z[™Ù™‹Y\IÊKˆ
NÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ù^\›˜[Z[™Ù™‹Y\KYÛK[ÝÛ™\œÚ\\™\Ý[YIËˆ

HOˆ\T\ÜÍÝÛ™\œÚ\›ÜÝ\œ™[[ÙJ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YN™^\›˜[Z[™Ù™‹Y\IÊKˆ
NÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ù^\›˜[Z[™Ù™‹Y\K[Ý™\›^K\™\Z\‰Ëˆ

HOˆ\ÜÍSÛ–•š\ÚXš[]SÜ“Ý™\›^T™\Ý[YJ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YN™^\›˜[Z[™Ù™‹Y\IÊKˆ
NÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ù^\›˜[Z[™Ù™‹Y\K[ÝÛ™\œÚ\X˜\œšY\‰Ëˆ

HOˆ\ÜÍŽLQ[™›Ü˜ÙR[[Y\œÚ]™SÝÛ™\œÚ\˜\œšY\Š	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YN™^\›˜[Z[™Ù™‹Y\IËÈX]žNˆYHJKˆ
NÂˆBˆ[ÙHÂˆËÈX[H^XÝY™]\›ˆ\È˜[Y][Û‹[Û›KˆÈ›Ý[›ÚÙBˆËÈÚ[ÝÛ™\œÚ\ÓHÝ\™\ÜÚ[Û‹ØÙ[™H™XÛÛ˜Ú[X][Û‹Ü‚ˆËÈ]™[ˆHYÚÙZYÚÛØ˜[ÝÛ™\œÚ\˜\œšY\‹ˆHˆ[™BˆËÈ™]™\ˆÝÜYÝÛš[™È™\Ù[][Û‹ÛÈ\™H\È›Ý[™ÈÈ™\Z\‹‚ˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ‘^\›˜[[™Ù™’X[T™\Ý[YHH	Ý˜[Y]Y[›Ë[ÝÛ™\œÚ\\™\Z\‰ÎÂˆBˆØ]ÚÈBˆBˆÛÛœÝ™\Z\‘[™Y]H


HOˆÈžHÈ™]\›ˆ\™›Ü›X[˜ÙK››ÝÊ
NÈHØ]ÚÈ™]\›ˆ]K››ÝÊ
NÈHJJ
NÂˆžHÂˆ‘^\›˜[[™Ù™ÛÛ›Û\ËœÙ]™\Ý[YT™\Z\“Ý]ÛÛYOËŠÂˆX]žT™\Z\”™\]Z\™Yˆ™\Ý[YQ\˜][Û“\ÎˆX]›X^
™\Z\‘[™Y]H™\Z\”Ý\Y]
KˆJNÂˆBˆØ]ÚÈBˆBˆ[ÙHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	ÛÝ™\›^K\™\Ý[YIËˆ

HOˆ\ÜÍSÛ–•š\ÚXš[]SÜ“Ý™\›^T™\Ý[YJ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YIÊKˆ
NÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ú[[Y\œÚ]™K[ÝÛ™\œÚ\X˜\œšY\‰Ëˆ

HOˆ\ÜÍŽLQ[™›Ü˜ÙR[[Y\œÚ]™SÝÛ™\œÚ\˜\œšY\Š	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YIËÈX]žNˆYHJKˆ
NÂˆBˆËÈ™X\ÜÙ\Û›H[™XYKXXÝ]™H›Ý[™YÛÜšÈY\ˆ[ˆÔËØœ›ÝÜÙ\‚ˆËÈš\ÚXš[]H[\œ\[Û‹ˆ\È™]™\ˆÛÛœÝXÝÈ\˜ËÔÞ\Ý[HÝ™\šY]ÂˆËÈ[œÝ[˜Ù\È[™™]™\ˆÜ™X]\ÈHÙXÛÛ™™\Ù[][Ûˆ]]Üš]K‚ˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJ	Ùš[š]K\™\Ù[\‹\™\Ý[YIË

HOˆÂˆYˆ
\˜ÔÜ[™LÑËš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
JBˆ\ÜÍŽLMÌÔ™XÛÛ˜Ú[PX›Ý]\˜Ñš[š]UÛÜšÊ\˜ÔÜ[™LÑ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YIÊNÂˆYˆ
”Þ\Ý[SÝ™\šY]Ô™\Ù[\Ëš\ÐXÝ]™Qœ˜[YUÛÜšÏËŠ
JHÂˆÚ\™Y”™\Ù[\•ØZÙT™YÚ\ÝžKØZÙQœ˜[YUÛÜšÊˆ	ÜÞ\Ý[K[Ý™\šY]Ë\™\Ù[\‰Ëˆ	ÜÞ\Ý[K[Ý™\šY]Ë\Ù\]Y[X[LÙY[Y\™Ù[˜ÙIËˆ	ÜÙ\ÜÚ[Û‹\\ÙIËˆ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YN˜XÝ]™K\Þ\Ý[K[Ý™\šY]ËYš[š]K]ÛÜšÉËˆ
NÂˆBˆJNÂˆBˆB‚ˆËÈTÔÍŽKÌŽˆHÛ›ÝÛˆ^\›˜[Xœ›ÝÜÙ\ˆÝ\Ü[œÚ[Ûˆ™\Ù\™\ÈBˆËÈ[[Y\œÚ]™H™\Ù[][Ûˆ[™KˆÈ›ÝØZÙKÜ™XÛÛ˜Ú[H]™\žH›Ý]KÛ^[Ý]ˆËÈ™\Ù[\ˆÚ[HY[‹[™ÛˆHX[H™]\›ˆØZÙHÛ›HHÛÂˆËÈ›Ý[™Y]]Üš]Y\ÈÚÜÙHÝ]HXÝX[HÚ[™ÙY
Ý™\›^H
ÈÝÛ™\œÚ\
K‚ˆËÈ[™^XÝY[\œ\[ÛœÈ[™\H^XÝY™]\›œÈ™]Z[ˆH[ˆËÈ^\Ý[™ÈØZÙKÜ™XÛÛ˜Ú[H]‚ˆ]™XÛÛ˜Ú[T™\Ý[H[ÂˆYˆ
^XÝY^\›˜[Ý\Ü[™
HÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ‘^\›˜[[™Ù™”™\Ù[\”™\Ý[YHH	ÜÝ\Ü[™Y\™\Ù\™Y[›ËXœ›ØY]ØZÙIÎÂˆBˆØ]ÚÈBˆBˆ[ÙHYˆ
^XÝY^\›˜[™\Ý[YH	‰ˆ^XÝY^\›˜[™\Ý[YRX[JHÂˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ù^\›˜[Z[™Ù™‹]\™Ù]Y\™\Ù[\‹]ØZÙIËˆ

HOˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊˆÉØ]]Ü™Y[Ý™\›^K\™\Ù[\‹\Þ[˜É×Kˆ	Ù^\›˜[Z[™Ù™‰Ëˆ	ÜÙ\ÜÚ[Û‹]š\ÚX›K\™\Ý[YNšX[KY^\›˜[Z[™Ù™‰Ëˆ
Kˆ
NÂˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ‘^\›˜[[™Ù™”™\Ù[\”™\Ý[YHH	ÚX[K]\™Ù]Y]ØZÙK[›ËYÛØ˜[\™XÛÛ˜Ú[IÎÂˆBˆØ]ÚÈBˆBˆ[ÙHÂˆËÈØZÙH[™Ù[X[XÈXÝ]š]H™XÛÛ˜Ú[X][Ûˆ\™H[[[Û˜[HÙ\\˜]BˆËÈš\ÚXš[]HÝYÙ\ËˆH˜Z[\™H[ˆZ]\ˆÛ™HØ[››Ý™]™[HÝ\‹‚ˆ\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ü™\Ù[\‹]ØZÙIËˆ

HOˆ\ÜÍŽLLŒÕØZÙV”™\Ù[\œÊˆTÔÍŽLLŒ×Ô“ÕUWÓVSÕUÔ‘TÑS•T”Ëˆ	ÜÙ\ÜÚ[Û‹\\ÙIËˆÙ\ÜÚ[Û‹]š\ÚXš[]N‰ÜÝ]_Xˆ
Kˆ
NÂˆ™XÛÛ˜Ú[T™\Ý[H\ÜÍŽLÎT[–”Ù\ÜÚ[Û•š\ÚXš[]TÝYÙJˆˆ	Ü™\Ù[\‹XXÝ]š]K\™XÛÛ˜Ú[IËˆ

HOˆ\ÜÍŽLLŒÔ™XÛÛ˜Ú[T™\Ù[\XÝ]š]Y\Ê	ÜÙ\ÜÚ[Û‹\\ÙIËÙ\ÜÚ[Û‹]š\ÚXš[]N‰ÜÝ]_X
Kˆ[ˆ
NÂˆBˆYˆ

™XÛÛ˜Ú[T™\Ý[Ë™˜Z[\™\Ô™XÛÜ™YÏÈ
Hˆ
HÂˆÛÛœÝÛÝ[HX]›Z[Šˆ[X™\Š™XÛÛ˜Ú[T™\Ý[™˜Z[\™\Ô™XÛÜ™Y
Hˆ\ÜÍŽLÎT™\Ù[\”™XÛÛ˜Ú[QXYÛ›ÜÝXÜËœ™XÙ[˜Z[\™\Ë›[™Ýˆ
NÂˆÛÛœÝ˜Z[\™\ÈH\ÜÍŽLÎT™\Ù[\”™XÛÛ˜Ú[QXYÛ›ÜÝXÜËœ™XÙ[˜Z[\™\ËœÛXÙJXÛÝ[
NÂˆ›Üˆ
ÛÛœÝ˜Z[\™HÙˆ˜Z[\™\ÊHÂˆ™˜Z[\™\Ëœ\Ú
ÂˆÝYÙNˆ™\Ù[\‹XXÝ]š]K\™XÛÛ˜Ú[N‰Ù˜Z[\™KœÝYÙ_Xˆ]ˆ˜Z[\™K˜]ˆ\œ›ÜŽˆ˜Z[\™K™\œ›Ü‹ˆJNÂˆBˆBˆBˆØ]Ú
\œ›ÜŠHÂˆËÈ[Y\™Ù[˜ÞHš\™]Ø[ˆ[\‹Ú[œÝ[Y[][ÛˆY™XÝÈ]\Ý›Ý\ØØ\HBˆËÈÙX–ˆš\ÚXš[]H]™[ˆ™\Ù\™HH™X[ÝXÚÈ[ˆHØ[YH˜[œØXÝ[Û‹‚ˆ™˜Z[\™\Ëœ\Ú
ÂˆÝYÙNˆ	Ýš\ÚXš[]K]˜[œØXÝ[Û‹Yš\™]Ø[	Ëˆ]ˆ\ÜÍŽLÎS›ÝÓ\Ê
Kˆ\œ›ÜŽˆ\ÜÍŽLÎQ\œ›Ü”Û˜\ÚÝ
\œ›ÜŠKˆJNÂˆBˆš[˜[HÂˆžHÂˆ\ÜÍŽLÎQš[˜[^™V”Ù\ÜÚ[Û•š\ÚXš[]U˜[œØXÝ[ÛŠ
NÂˆBˆØ]ÚÈBˆBˆKˆÛ”™Y™\™[˜ÙTÜXÙT™\Ù]ˆ
]™[™Y™\™[˜ÙTÜXÙK]Z[
HOˆÂˆYˆ
Z\ÐÝ\œ™[“X[˜YÙ\”Ù\ÜÚ[Û‘]Z[
]Z[
JBˆ™]\›ŽÂˆžHÂˆÛÛ›ÛÓYYXT[[YOËœÙ]š\ÚX›J“[ÙQØ]Kš\ÖŠ
JNÂˆBˆØ]ÚÈBˆžHÂˆ”[™[ÔÝÜ˜YÙT[[YOËœÙ]š\ÚX›J“[ÙQØ]Kš\ÖŠ
H	‰ˆ\Ö”[™[ÔÝÜ˜YÙSÝ™\›^SÜ[‘›ÜXÝ]™SÝÛ™\Š’[[Y\œÚ]™SÝ™\›^RÚ[™
JNÂˆBˆØ]ÚÈBˆžHÂˆ‘ÝZY[˜ÙT[[YOËœÙ]š\ÚX›J“[ÙQØ]Kš\ÖŠ
H	‰ˆ
\Ö‘ÝZY[˜ÙSÝ™\›^PXÝ]™J’[[Y\œÚ]™SÝ™\›^RÚ[™
H\Ñ^XÚ][š\›Û›Y[œ˜Z[”[[YPXÝ]™J
JJNÂˆBˆØ]ÚÈBˆžHÂˆ”Þ\Ý[SÝ™\šY]Ô™\Ù[\Ëœ™X\TXÙ[Y[ËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ëœ™X\TXÙ[Y[ËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆËÈTÔÍŽKŽNˆ™\Ù\™HHÛÛ\]H™\Ù]ÛÛ^›ÝYÚBˆËÈÙ\ÜÚ[Û‹[X[˜YÙ\‹ØY\\ˆ›Ý[™\žKˆÝ][Û˜\žHÜ]X[™XÛÝ™\žH\ÂˆËÈ[˜ÚÜ‹X˜\ÙYÈH™\Ù]˜[œÙ›Ü›H\È™]Z[™Y›ÜˆXYÛ›ÜÝXÜÈ[™ˆËÈ]\™H[™ØÚÙYÛÛ[Z]HÛÜšË›ÝÛÛœÝ[YYžH™]\›ˆ™XXÛÛ‹‚ˆÛÛœÝ™\Ù]Û˜\ÚÝHÛ˜\ÚÝ”™Y™\™[˜ÙTÜXÙT™\Ù]›ÜÛÛ[Z]J]™[™Y™\™[˜ÙTÜXÙK]Z[
NÂˆÛÛœÝ™\Ù]™]š\Ú[ÛˆH[X™\‹š\Ñš[š]J]Z[Ëœ™\Ù]™]š\Ú[ÛŠBˆÈX]›X^
KX][˜Ê]Z[œ™\Ù]™]š\Ú[ÛŠJBˆˆ‘œ›ÛÝYÙPÛÛ[Z]TÝ]K›\Ý™Y™\™[˜ÙTÜXÙT™\Ù]™]š\Ú[Ûˆ
ÈNÂˆÙ]‘œ›ÛÝYÙT›ÛÝ[žUš\ÚXš[]J˜[ÙK	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]˜™YÚ[‹ZY[‰ÊNÂˆËÈ™X\ÜÙ\H^\Ý[™ÈÝ]XÈœ›Û\ÝYÙHÛXÞH[ˆH™]È™Y™\™[˜ÙBˆËÈœ˜[YKˆÈ›Ý[›ØÚÈ\ÈÝYÚ\ÈÙ\™HH™]È[[Y\œÚ]™HÙ\ÜÚ[Û‹‚ˆ™XÙ[\–‘œ›ÛÝYÙT›ÛÝ
”™Y™\™[˜ÙPØ[Y\˜K	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	ËYJNÂˆ™XÙ[\’[[Y\œÚ]™PØ\™˜Z[Ö‘œ›ÛÝYÙJ	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	ÊNÂˆ\Ü]Ú‘œ›ÛÝYÙPÛÛ[Z]JÂˆÚ[™ˆ—Ñ”“Ó•ÔÕQÑWÐÓÓ•S•RUWÑU‘S•”‘Q‘T‘SÑWÔÔPÑWÔ‘TÑUˆÙ\ÜÚ[Û”™]š\Ú[ÛŽˆ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[Û‹ˆ™Y™\™[˜ÙTÜXÙT™\Ù]™]š\Ú[ÛŽˆ™\Ù]™]š\Ú[Û‹ˆÜ]X[ÜÙTÝ]NˆÙ]Ü]X[Ø\™˜Z[ÜÙTÝ]Q›ÜÛÛ[Z]J
Kˆ™X\ÛÛŽˆ	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	Ëˆ™\Ù]Û˜\ÚÝˆJNÂˆžHÂˆ”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\Ëœ™X\TXÙ[Y[ËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆ”Þ\Ý[SÝ™\šY]Ô™\Ù[\Ëœ™X\TXÙ[Y[ËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ëœ™X\TXÙ[Y[ËŠ
NÂˆBˆØ]ÚÈBˆÛÛœÝÚ[™[”™XYHHÛÛ[Z]‘œ›ÛÝYÙPÚ[™\Ù[\œÐ™Y›Ü™T™]™X[
	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	Ë	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]˜Ú[\™\Ù[\œÉÊNÂˆÙ]‘œ›ÛÝYÙT›ÛÝ[žUš\ÚXš[]JÚ[™[”™XYK	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]œÜÙKX[™XÚ[\™\Ù[\œËXÛÛ[Z]Y	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ™Yœ™\ÚX›Ý]\˜ÔÜ[™J	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ\T\ÜÍÝÛ™\œÚ\›ÜÝ\œ™[[ÙJ	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ\ÜÍSÛ–•š\ÚXš[]SÜ“Ý™\›^T™\Ý[YJ	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ\ÜÍŽLQ[™›Ü˜ÙR[[Y\œÚ]™SÝÛ™\œÚ\˜\œšY\Š	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	ËÈX]žNˆYHJNÂˆBˆØ]ÚÈBˆ\ÜÍŽLLŒÕØZÙT›Ý]S^[Ý]Ý]J	Ü™Y™\™[˜ÙK\ÜXÙIË	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	ÊNÂˆ\ÜÍŽLLŒÐ[\˜Z[ÛÜšÊ	Ü™Y™\™[˜ÙK\ÜXÙK\™\Ù]	ÊNÂˆžHÂˆ™\Ü‘]™[Ü\’[˜ÚY[
ÈÙ]™\š]Nˆ	Ú[™›ÉËØ]YÛÜžNˆ	Þ‹\Ù\ÜÚ[Û‰ËY\ÜØYÙNˆ	Öˆ™Y™\™[˜ÙHÜXÙH™\Ù]ÈÜ]X[RH™KX[˜ÚÜ™Y	Ë\ÙNˆÙ]”Ù\ÜÚ[Û”\ÙJ
HJNÂˆBˆØ]ÚÈBˆKˆÛ’[[Y\œÚ]™Q[\Žˆ
Ú[™ÜÙ\ÜÚ[Û‹Ù\ÜÚ[Û‘]Z[
HOˆÂˆ\ÜÍŽMŽPXÝ]™SX[˜YÙ\”Ù\ÜÚ[Û”™]š\Ú[ÛˆHX]›X^
X][˜Ê[X™\ŠÙ\ÜÚ[Û‘]Z[ËœÙ\ÜÚ[Û”™]š\Ú[ÛˆÏÈ
JJNÂˆ\ÜÍŽMŽQœ›ÛÝYÙPÛÛ[Z]QXYÛ›ÜÝXÜË˜XÝ]™SX[˜YÙ\”Ù\ÜÚ[Û”™]š\Ú[ÛˆH\ÜÍŽMŽPXÝ]™SX[˜YÙ\”Ù\ÜÚ[Û”™]š\Ú[ÛŽÂˆËÈØ[˜Ù[[žHœ›ÝÜÙ\‹[Û›H›ÛÝÜ›Ý]H˜[œÚ][Ûˆ™Y›Ü™Hˆ™YÚ[œÈ\Ú[™ÂˆËÈHÚ\™Y™[™\™\‹ˆ\È[[YYX][H™\ÝÜ™\ÈH™K]˜[œÚ][Û‚ˆËÈ^ÜÝ\™H[™™]™[ÈÛÛ›Û\‹ØÝ\œÛÜˆ›XÚÛÝ]\š[™ÈÙ\ÜÚ[Ûˆ[žK‚ˆžHÂˆ›ÛÝš\Ë˜Ø[˜Ù[›Ü’[[Y\œÚ]™VŠY\\‹[Û’[[Y\œÚ]™Q[\Ž‰ÔÝš[™ÊÚ[™
_X
NÂˆBˆØ]ÚÈBˆžHÂˆXÜ]Z\™V”™[™\™\”Ù\ÜÚ[Û“ÝÛ™\œÚ\

NÂˆBˆØ]ÚÈBˆËÈHš[Üˆ]Y\ÝÙ\ÜÚ[ÛˆØ[ˆ[™Ú[H]È\Ýš\ÚXš[]H]™[\ÈÝ[ˆËÈY[‹Ø›\œ™Yˆ]Ý]H™[Û™ÜÈÈHÛ”Ù\ÜÚ[Ûˆ[™]\Ý›ÝˆËÈÝ\™\ÜÈH™]ÈÙ\ÜÚ[Û‰ÜÈ™\Ù[\ˆ[™\Ë‚ˆžHÂˆÛÛœÝ™]š[Ý\Õš\ÚXš[]TÝ]HH\Ý”Ù\ÜÚ[Û•š\ÚXš[]TÝ]NÂˆ\Ý”Ù\ÜÚ[Û•š\ÚXš[]TÝ]HH	Ýš\ÚX›IÎÂˆÞ[˜ÕÐ[™]\ÚXÕš\ÚXš[]U˜[œÜÜ
˜[ÙK[[Y\œÚ]™KY[\Ž‰ÔÝš[™ÊÚ[™
_Nœ™\Ù]\Ý[K]š\ÚXš[]X
NÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ”™]š[Ý\ÔÙ\ÜÚ[Û•š\ÚXš[]TÝ]HH™]š[Ý\Õš\ÚXš[]TÝ]NÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ”Ù\ÜÚ[Û•š\ÚXš[]TÝ]HH	Ýš\ÚX›IÎÂˆBˆØ]ÚÂˆ\Ý”Ù\ÜÚ[Û•š\ÚXš[]TÝ]HH	Ýš\ÚX›IÎÂˆBˆ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[Ûˆ
ÏHNÂˆ\Ü]Ú‘œ›ÛÝYÙPÛÛ[Z]JÂˆÚ[™ˆ—Ñ”“Ó•ÔÕQÑWÐÓÓ•S•RUWÑU‘S•”ÑTÔÒSÓ—Ð‘QÒS‹ˆÙ\ÜÚ[Û”™]š\Ú[ÛŽˆ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[Û‹ˆÜ]X[ÜÙTÝ]NˆÙ]Ü]X[Ø\™˜Z[ÜÙTÝ]Q›ÜÛÛ[Z]J
Kˆ™X\ÛÛŽˆ[[Y\œÚ]™KY[\Ž‰ÔÝš[™ÊÚ[™
_XˆJNÂˆ”Þ\Ý[SÝ™\šY]Ô™\]Y\ÝÙ[™\˜][Ûˆ
ÏHNÂˆ”Ù][™ÜÐXØÙ\ÜÚXš[]T™\]Y\ÝÙ[™\˜][Ûˆ
ÏHNÂˆžHÂˆ”Þ\Ý[SÝ™\šY]Ô™\Ù[\Ë™\ÜÜÙOËŠ
NÂˆBˆØ]ÚÈBˆ”Þ\Ý[SÝ™\šY]Ô™\Ù[\ˆH[ÂˆžHÂˆ”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\Ë™\ÜÜÙOËŠ
NÂˆBˆØ]ÚÈBˆ”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\ˆH[ÂˆÛÛXÝÙX”Û˜\ÚÝ™\]Y\ÝÙ[™\˜][Ûˆ
ÏHNÂˆÛÛXÝ[šÒ[Ý™\”ÚYÛ˜]\™HH	ÉÎÂˆžHÈÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ë™\ÜÜÙOËŠ	Ú[[Y\œÚ]™KY[žKXÛX\‹\Ý[KXÛÛXÝ\Û˜\ÚÝ	ÊNÈHØ]ÚÈBˆÛÛXÝÙX”Û˜\ÚÝ™\Ù[\ˆH[ÂˆžHÈÛÛXÝ[šÒ[™\Ù[\Ë™\ÜÜÙOËŠ
NÈHØ]ÚÈBˆÛÛXÝ[šÒ[™\Ù[\ˆH[ÂˆžHÈ‘^\›˜[[™Ù™ÛÛ›Û\Ë˜Ø[˜Ù[ËŠ	Ú[[Y\œÚ]™KY[žKXÛX\‹\Ý[KY^\›˜[Z[™Ù™‰ÊNÈHØ]ÚÈBˆ‘^\›˜[[™Ù™ÛÛ›Û\ˆH[ÂˆžHÂˆ™\Ù]’[[Y\œÚ]™SÝ™\›^TÝ]J	Ú[[Y\œÚ]™KY[žKXÛX\‹\Ý[K[Ý™\›^IÊNÂˆBˆØ]ÚÈBˆ‘[š\›Û›Y[[[ÙT[™[H[Âˆ‘[š\›Û›Y[[[ÙT[™[Ù\ÜÚ[Û”Ý\Y]H\™›Ü›X[˜ÙK››ÝÊ
NÂˆÚ\™Y‘^\šY[˜ÙS[ÙTÙ\ÜÚ[Û]]Üš]K˜™YÚ[”Ù\ÜÚ[ÛŠ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[Û‹[[Y\œÚ]™KY[\Ž‰ÔÝš[™ÊÚ[™
_X
NÂˆÚ\™YXØÙ\ÜÚXš[]TÙ\ÜÚ[Û]]Üš]K˜™YÚ[”Ù\ÜÚ[ÛŠ[[Y\œÚ]™KY[\Ž‰ÔÝš[™ÊÚ[™
_X
NÂˆ]’ÛYR[š]X[Ú[™[”™XYHH˜[ÙNÂˆžHÂˆÙ]‘œ›ÛÝYÙT›ÛÝ[žUš\ÚXš[]J˜[ÙK	ØY\\‹[Û’[[Y\œÚ]™Q[\Ž˜™YÚ[‹ZY[‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆÙX˜YÙQœ˜[YT^Y\‹™œ™Y^™Qš\œÝœ˜[YJ	ØY\\‹[Û’[[Y\œÚ]™Q[\Ž‰È
ÈÝš[™ÊÚ[™
JNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V’˜[[ÜÐ˜YÙT™\Ù[\Š
KœÙ]š\ÚX›JYJNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
›Ü›X[^™V”ÙXÝ[Û›Ý[™\žRÙ^J›Ý]JHOOH	ÜÙ][™ÜÉÊHÂˆÙ]XÝ]™TÙXÝ[Û”™\ÛÝ\˜ÙP›Ý[™\žJ	ÜÙ][™ÜÉË	Ú[[Y\œÚ]™KY[\‹\Ù][™ÜËY›Ü˜ÙIÊNÂˆBˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”ÝYÙQ›ÛÜ”™\Ù[\Š
K˜™YÚ[’[[Y\œÚ]™TÙ\ÜÚ[ÛŠÚ[™OOH	Ø\‰ÈÈ	Þ‹X\‰Èˆ	Þ‹]œ‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆ[[YQÜ›X[˜ÞK˜™YÚ[’[[Y\œÚ]™TÙ\ÜÚ[ÛŠÚ[™OOH	Ø\‰ÈÈ	Ø\‰Èˆ	Ýœ‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆÛÛ[Z]‘[žU˜[œØXÝ[ÛŠÚ[™	ØY\\‹[Û’[[Y\œÚ]™Q[\‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆÝ\Ü[™ÙX“ÛÜ›Ü’[[Y\œÚ]™J	ØY\\‹[Û’[[Y\œÚ]™Q[\Ž‰È
ÈÝš[™ÊÚ[™
JNÂˆBˆØ]ÚÈBˆžHÂˆ\ÜÍŽLQ[\’[[Y\œÚ]™SÝÛ™\œÚ\˜\œšY\ŠÚ[™OOH	Ø\‰ÈÈ	Þ‹X\‰Èˆ	Þ‹]œ‰Ë	ØY\\‹[Û’[[Y\œÚ]™Q[\Ž‰È
ÈÝš[™ÊÚ[™
JNÂˆBˆØ]ÚÈBˆžHÂˆ›Ü˜ÙPÛÜÙUšY[ÔÝ\™˜XÙ\Ò[[YYX]J	ØY\\‹[Û’[[Y\œÚ]™Q[\Ž‰È
ÈÝš[™ÊÚ[™
JNÂˆBˆØ]ÚÈBˆžHÂˆÛÛ\]R[[Y\œÚ]™SÝÛ™\‘[žJÚ[™
NÂˆBˆØ]ÚÈBˆžHÂˆ[›ØÚÖ‘œ›ÛÝYÙT›ÛÝ›Ü“™]Ò[[Y\œÚ]™TÙ\ÜÚ[ÛŠ	ØY\\‹[Û’[[Y\œÚ]™Q[\Ž‰È
ÈÝš[™ÊÚ[™
JNÂˆBˆØ]ÚÈBˆžHÂˆ™XÙ[\–‘œ›ÛÝYÙT›ÛÝ
”™Y™\™[˜ÙPØ[Y\˜K	ØY\\‹[Û’[[Y\œÚ]™Q[\‰ËYJNÂˆBˆØ]ÚÈBˆÞ“YØXÞTØÙ[™Uš\ÝX[Ó\Ý\]P]HÂˆžHÂˆ[œÝ\™V“YØXÞTØÙ[™Uš\ÝX[Ê
NÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V“˜]]™TØÙ[™Uš\ÝX[Ê
NÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ö“˜]]™TØÙ[™Uš\ÝX[[˜ÚÜŠ
NÂˆBˆØ]ÚÈBˆžHÂˆ“˜]]™TØÙ[™Uš\ÝX[ÏËœÙ][˜X›Y
YKYJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™TÜ]X[›Ú™XÝÙXÝ[ÛÚZ[Š
NÂˆBˆØ]ÚÈBˆžHÂˆ”Ü]X[][ÜÜ\™P]]Üš]OËœ™Yœ™\Ú™YÚ\Ý˜][ÛŠ[[Y\œÚ]™KY[\Ž‰ÔÝš[™ÊÚ[™
_X
NÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆžHÂˆ›Ü˜ÙTÜ]X[Ø\™˜Z[ÝÛ™YžR[[Y\œÚ]™JÚ[™È™XÙ[\ŽˆYHJNÂˆBˆØ]ÚÈBˆžHÂˆÛÛœÝÚ[™[”™XYHHÛÛ[Z]‘œ›ÛÝYÙPÚ[™\Ù[\œÐ™Y›Ü™T™]™X[
Ú[™	ØY\\‹[Û’[[Y\œÚ]™Q[\Ž˜Ú[\™\Ù[\œÉÊNÂˆ’ÛYR[š]X[Ú[™[”™XYHHÚ[™[”™XYNÂˆÙ]‘œ›ÛÝYÙT›ÛÝ[žUš\ÚXš[]JÚ[™[”™XYK	ØY\\‹[Û’[[Y\œÚ]™Q[\ŽœÜÙKX[™XÚ[\™\Ù[\œËXÛÛ[Z]Y	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”ÙXÝ[Û˜[\™XÝ]™LÑ^Þ\Ý[J
K˜™YÚ[’[[Y\œÚ]™TÙ\ÜÚ[ÛŠÂˆ[š]X[ÙXÝ[ÛŽˆÝš[™Ê›Ý]H	ÚÛYIÊKˆÙ\ÜÚ[Û”™]š\Ú[ÛŽˆ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[Û‹ˆJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”ÙXÝ[Û’Y[]U˜[œÙ›Ü›PÛÛ›Û\Š
Kœ™XÛÛ˜Ú[U\™Ù]Ê	Ú[[Y\œÚ]™KY[\ŽœÙXÝ[Û‹ZY[]IËYJNÂˆ[œÝ\™V‘œ›ÛÝYÙP\ØÙ[œÚ[Û]]Üš]J
KœÙ]X›Ý]Ø[Y
›Ý]HOOH	ØX›Ý]	Ë	Ú[[Y\œÚ]™KY[\Žœ›Ý]K\Ý]IËYJNÂˆ[œÝ\™V”›Ú™XÝÑœ›ÛÝYÙP\ØÙ[œÚ[ÛÛÛ›Û\Š
KœÙ]›Ú™XÝÕØ[Y
\Ö”ÜÝYÚ›Ý]Q˜[Z[SX]Ú
™\ÛÛ™VXÝ]™TÙXÝ[Û’Ù^Q›Ü\ØÙ[œÚ[ÛŠ
K	Ü›Ú™XÝÉÊK	Ú[[Y\œÚ]™KY[\Žœ›Ú™XÝË\›Ý]K\Ý]IËYJNÂˆBˆØ]ÚÈBˆžHÂˆËÈTÔÍŽKŒLˆ[žH\ÈHÚ[™ÛH]\›Z[š\ÝXÈÝ]XÈÝYÙK[ÜšYÚ[ˆXÙ[Y[ˆËÈ[YÛ™YÈH\Ý[Ñ›ÞX\˜XÚÙ›ÜÈ›ÈØ[Y\˜K^X]È™XY\Ý‚ˆ‘œ›ÛÝYÙT›ÛÝXÙ[Y[™X\ÛÛˆH	ØY\\‹[Û’[[Y\œÚ]™Q[\ŽœÚ[™ÛK\Ý]XËX›ÞX\Y›ÜØ\™[›Ë\ÝXš[^™K\™XY\Ý	ÎÂˆBˆØ]ÚÈBˆžHÂˆ[[Y\œÚ]™PØ\™˜Z[Ë˜]XÚŠ™[™\™\ŠNÂˆBˆØ]ÚÈBˆžHÂˆÜ]X[Ø\™˜Z[Ë˜]XÚŠ™[™\™\ŠNÂˆBˆØ]ÚÈBˆžHÂˆÜ]X[›Ú™XÝšY[Ó[Ù[Þ\Ý[OË˜]XÚŠ™[™\™\ŠNÂˆBˆØ]ÚÈBˆžHÂˆ[[Y\œÚ]™RÛÙÜ˜\XÔÞ[^ÜÝYÚËšYOËŠ	Ú[[Y\œÚ]™KY[\‹YY˜][[Ù™‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆØ\\™V”Ú\™YXYÐØ\œž[Ý™\‘œ›ÛUÙXŠ
NÂˆBˆØ]ÚÈBˆžHÂˆ™\Ù]•ÙXÛÛ›Û\“˜]•[Z[™Ê
NÂˆBˆØ]ÚÈBˆžHÂˆ™\Ù]’[[Y\œÚ]™PÛÛ›Û\“˜]•[Z[™Ê
NÂˆBˆØ]ÚÈBˆžHÂˆ™\Ù]’[[Y\œÚ]™QÜ˜X“˜]”[[YJYJNÂˆBˆØ]ÚÈBˆžHÂˆ‘]™[Ü\”[™[[[YOË˜™YÚ[”Ù\ÜÚ[ÛŠ	Ù[žIÊNÂˆBˆØ]ÚÈBˆÙ]”Ù\ÜÚ[Û”\ÙJ	Ù[žIÊNÂˆËÈ^XÚ]H™\Ý[YHH^\Ý[™Èˆ˜XÚÙÜ›Ý[™[œÝ[˜Ù\ËˆHš\œÝˆËÈÙ\ÜÚ[ÛˆÜ™X]\È[NÈÝXœÙ\]Y[Ù\ÜÚ[ÛœÈ™]\ÙH[HY\ˆ^]Ù]ˆËÈ[H\ØX›YÛÈÜ™X][Û‹[Û›H[œÝ\™HÙÚXÈ\È[œÝY™šXÚY[‚ˆžHÂˆ™\Ý[YV˜XÚÙÜ›Ý[™š\ÝX[Ñ›Ü’[[Y\œÚ]™TÙ\ÜÚ[ÛŠ[[Y\œÚ]™KY[\Ž‰ÔÝš[™ÊÚ[™
_X
NÂˆBˆØ]ÚÈBˆÞ[˜Ö“^[Ý][[YPÛÛ^

NÂˆ™\Ü‘]™[Ü\’[˜ÚY[
ÈÙ]™\š]Nˆ	Ú[™›ÉËØ]YÛÜžNˆ	Þ‹\Ù\ÜÚ[Û‰ËY\ÜØYÙNˆˆÙ\ÜÚ[ÛˆÝ\[™È
	ÔÝš[™ÊÚ[™
KÕ\\Ø\ÙJ
_JX\ÙNˆ	Ù[žIË˜]ÎˆÈÚ[™HJNÂˆžHÂˆYˆ
›Ý]HOOH	ØX›Ý]	ÊBˆ™Yœ™\ÚX›Ý]\˜ÔÜ[™J	Ú[[Y\œÚ]™KY[\‹XX›Ý]	ÊNÂˆBˆØ]ÚÈBˆ™\Ù]’[[Y\œÚ]™SÝ™\›^TÝ]J
NÂˆÛÛœÝ”™\Ù[][Û“[ÙHHÚ[™OOH	Ø\‰ÈÈ	Ø\‰Èˆ	Ýœ‰ÎÂˆžHÂˆÛÛœÝ^[\Ý[[YHH[œÝ\™V”Ü]X[^[\ÝRT[[YJ
NÂˆ^[\Ý[[YK˜™YÚ[”Ù\ÜÚ[ÛŠ™[™\™\‹ž‹™Ù]Ù\ÜÚ[ÛŠ
K[[Y\œÚ]™KY[\Ž‰ÔÝš[™ÊÚ[™
_X
NÂˆ^[\Ý[[YKœÙ]š\ÚX›JYK[[Y\œÚ]™KY[\Ž‰ÔÝš[™ÊÚ[™
_Nš\ÚX›X
NÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™VÛÛ›ÛÓYYXT[[YJ
KœÙ]™\Ù[][Û“[ÙJ”™\Ù[][Û“[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™VÛÛ›ÛÓYYXT[[YJ
K˜]XÚŠ™[™\™\ŠNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™VÛÛ›ÛÓYYXT[[YJ
KœÙ]š\ÚX›JYJNÂˆBˆØ]ÚÈBˆžHÂˆ›ÚY[œÝ\™V”Ü]X[^[\ÝRT[[YJ
Kœ™\\™J[[Y\œÚ]™KY[\Ž‰ÔÝš[™ÊÚ[™
_N˜]]Ü™Y\^[\Ý]ZX
NÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”[™[ÔÝÜ˜YÙT[[YJ
KœÙ]™\Ù[][Û“[ÙJ”™\Ù[][Û“[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”[™[ÔÝÜ˜YÙT[[YJ
K˜]XÚŠ™[™\™\ŠNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”[™[ÔÝÜ˜YÙT[[YJ
KœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜ÖXØÙ\ÜÚXš[]SÝÛ™\œÚ\
	Ú[[Y\œÚ]™KY[\‹Y^XÚ]\Ù\ÜÚ[Û‹YY˜][Z[˜XÝ]™IÊNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V‘ÝZY[˜ÙT[[YJ
KœÙ]™\Ù[][Û“[ÙJ”™\Ù[][Û“[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V‘ÝZY[˜ÙT[[YJ
K˜]XÚŠ™[™\™\ŠNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V‘ÝZY[˜ÙT[[YJ
KœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆÝ\™\ÜÕÙXÛÛ›ÛYYXQÛQ›Ü’[[Y\œÚ]™J
NÂˆBˆØ]ÚÈBˆžHÂˆÝ\™\ÜÕÙX”[™[ÛQ›Ü’[[Y\œÚ]™J
NÂˆBˆØ]ÚÈBˆËÈ\ÜÈˆ[™›Ü˜ÙHÓH™\Ù[\ˆÝ\Ü[œÚ[Ûˆ][Ù\ÜÚ[ÛˆÝ\‚ˆËÈ\È\ÈH[ÛY[Ú\™H[žHX›Ý]ÓH[Y[[™H]Y\X[ˆËÈš\ÚXš[]Hœ›ÛHH›Ý]KXÚ[™ÙH˜XÙH\Èš[˜[HÝX\˜[YYÈ™BˆËÈÝ\Ü[™Y™Y›Ü™HH™^[š[X][Ûˆœ˜[YH™[™\œË‚ˆžHÂˆ\T\ÜÍÝÛ™\œÚ\›ÜÝ\œ™[[ÙJ	Ú[[Y\œÚ]™KY[\‹IÈ
ÈÝš[™ÊÚ[™
JNÂˆBˆØ]ÚÈBˆžHÂˆ\ÜÍSÛ–•š\ÚXš[]SÜ“Ý™\›^T™\Ý[YJ	Ú[[Y\œÚ]™KY[\‹IÈ
ÈÝš[™ÊÚ[™
JNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
›Ý]HOOH	ØX›Ý]	ÊHÂˆ˜[SÔÔ™\Ù[\“ÝÛ™\œÚ\\]T™\Ù[\Š	Þ‹X\˜Ë\Ü[™IËÂˆš\ÚX›NˆHX\˜ÔÜ[™LÑË™Ü›Ý\Ëš\ÚX›Kˆ[œ]XÝ]™Nˆ˜[ÙKˆ˜[œÚ][Û”Ý]Nˆ	Ù[\š[™ÉËˆK	Ú[[Y\œÚ]™KY[\‹XX›Ý]	ÊNÂˆ˜[SÔÔ™\Ù[\“ÝÛ™\œÚ\›ÙÐX›Ý]ÝÛ™\œÚ\
	Ú[[Y\œÚ]™KY[\‰ËÂˆÛÛœÝXÝYˆHX\˜ÔÜ[™LÑˆÛU[Y[[™TÝ\Ü[™YˆYKˆJNÂˆBˆBˆØ]ÚÈBˆËÈH[š\›Û›Y[[[™[™[XZ[œÈXœÙ[\š[™Èˆ[žKˆ]ÈÛ™K\ÚÝˆËÈ[Y\ˆ\È\›YYÛ›HY\ˆHÙXÝ[Û˜[^]]Üš]H›Ý™\È]BˆËÈš[˜[WÛY\Ú[ˆ]\˜[ÓQH\Èš\ÚX›H[™HÛÜ™\È[HÙ]Y‚ˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ‘[š\›Û›Y[[[™[Y™XÞXÛHH	Ø]ØZ][™Ë[]\˜[ZÛYKYš[˜[YK]š\ÚX›IÎÂˆBˆØ]ÚÈBˆKˆÛ’[[Y\œÚ]™Q^]ˆ

HOˆÂˆžHÂˆ‘œ›ÛÝYÙP\ØÙ[œÚ[Û]]Üš]OËœÙ]X›Ý]Ø[Y
˜[ÙK	Ú[[Y\œÚ]™KY^]	ËYJNÂˆBˆØ]ÚÈBˆžHÂˆ”›Ú™XÝÑœ›ÛÝYÙP\ØÙ[œÚ[ÛÛÛ›Û\ËœÙ]›Ú™XÝÕØ[Y
˜[ÙK	Ú[[Y\œÚ]™KY^]	ËYJNÂˆBˆØ]ÚÈBˆžHÂˆ“TÔ^[\Ý[]˜][ÛÛÛ›Û\ËœÙ]SÝÙ\™Y
	Ú[[Y\œÚ]™KY^]	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ”Ü]X[^[\ÝRT[[YOË™[™Ù\ÜÚ[ÛŠ	Ú[[Y\œÚ]™KY^]	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ™[X\ÙV”™[™\™\”Ù\ÜÚ[Û“ÝÛ™\œÚ\

NÂˆBˆØ]ÚÈBˆžHÂˆ\Ü]Ú‘œ›ÛÝYÙPÛÛ[Z]JÂˆÚ[™ˆ—Ñ”“Ó•ÔÕQÑWÐÓÓ•S•RUWÑU‘S•”ÑTÔÒSÓ—ÑS‘ˆÙ\ÜÚ[Û”™]š\Ú[ÛŽˆ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[Û‹ˆÜ]X[ÜÙTÝ]NˆÙ]Ü]X[Ø\™˜Z[ÜÙTÝ]Q›ÜÛÛ[Z]J
Kˆ™X\ÛÛŽˆ	Ú[[Y\œÚ]™KY^]	ËˆJNÂˆBˆØ]ÚÈBˆ\ÜÍŽMŽPXÝ]™SX[˜YÙ\”Ù\ÜÚ[Û”™]š\Ú[ÛˆHÂˆ\ÜÍŽMŽQœ›ÛÝYÙPÛÛ[Z]QXYÛ›ÜÝXÜË˜XÝ]™SX[˜YÙ\”Ù\ÜÚ[Û”™]š\Ú[ÛˆHÂˆ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[Ûˆ
ÏHNÂˆžHÂˆ”ÙXÝ[Û˜[\™XÝ]™LÑ^Þ\Ý[OË™[™[[Y\œÚ]™TÙ\ÜÚ[ÛŠ
NÂˆBˆØ]ÚÈBˆ”Þ\Ý[SÝ™\šY]Ô™\]Y\ÝÙ[™\˜][Ûˆ
ÏHNÂˆ”Ù][™ÜÐXØÙ\ÜÚXš[]T™\]Y\ÝÙ[™\˜][Ûˆ
ÏHNÂˆžHÂˆ”Þ\Ý[SÝ™\šY]Ô™\Ù[\Ëš[˜[Y]Q›Ü”Ù\ÜÚ[Û‘[™ËŠ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[ÛŠNÂˆBˆØ]ÚÈBˆžHÂˆ”Þ\Ý[SÝ™\šY]Ô™\Ù[\Ë™\ÜÜÙOËŠ
NÂˆBˆØ]ÚÈBˆ”Þ\Ý[SÝ™\šY]Ô™\Ù[\ˆH[ÂˆžHÂˆ”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\Ëš[˜[Y]Q›Ü”Ù\ÜÚ[Û‘[™ËŠ’[[Y\œÚ]™TÙ\ÜÚ[Û”™]š\Ú[ÛŠNÂˆBˆØ]ÚÈBˆžHÂˆ”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\Ë™\ÜÜÙOËŠ
NÂˆBˆØ]ÚÈBˆ”Ù][™ÜÐXØÙ\ÜÚXš[]T™\Ù[\ˆH[ÂˆÛÛXÝÙX”Û˜\ÚÝ™\]Y\ÝÙ[™\˜][Ûˆ
ÏHNÂˆÛÛXÝ[šÒ[Ý™\”ÚYÛ˜]\™HH	ÉÎÂˆžHÈÛÛXÝÙX”Û˜\ÚÝ™\Ù[\Ë™\ÜÜÙOËŠ	Ú[[Y\œÚ]™KY^]	ÊNÈHØ]ÚÈBˆÛÛXÝÙX”Û˜\ÚÝ™\Ù[\ˆH[ÂˆžHÈÛÛXÝ[šÒ[™\Ù[\Ë™\ÜÜÙOËŠ
NÈHØ]ÚÈBˆÛÛXÝ[šÒ[™\Ù[\ˆH[ÂˆžHÈ‘^\›˜[[™Ù™ÛÛ›Û\Ë˜Ø[˜Ù[ËŠ	Ú[[Y\œÚ]™KY^]	ÊNÈHØ]ÚÈBˆ‘^\›˜[[™Ù™ÛÛ›Û\ˆH[ÂˆÚ\™Y‘^\šY[˜ÙS[ÙTÙ\ÜÚ[Û]]Üš]K™[™Ù\ÜÚ[ÛŠÚ\™Y‘^\šY[˜ÙS[ÙTÙ\ÜÚ[Û]]Üš]K™Ù]Ý]J
KœÙ\ÜÚ[Û”™]š\Ú[Û‹	Ú[[Y\œÚ]™KY^]	ÊNÂˆ‘[š\›Û›Y[[[ÙT[™[H[ÂˆÚ\™YXØÙ\ÜÚXš[]TÙ\ÜÚ[Û]]Üš]K™[™Ù\ÜÚ[ÛŠ	Ú[[Y\œÚ]™KY^]	ÊNÂˆÞ“YØXÞTØÙ[™Uš\ÝX[Ó\Ý\]P]HÂˆžHÂˆ“˜]]™TØÙ[™Uš\ÝX[ÏËœÙ][˜X›Y
˜[ÙKYJNÂˆBˆØ]ÚÈBˆžHÂˆ”ÙXÝ[Û•š\ÝX[ÏËœÙ][˜X›Y
˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ”ÚÚ[Ð˜XÚÙ›ÜËœÙ][˜X›Y
˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆØÝ[Y[˜›ÙK™]\Ù]š˜[[ÜÖ˜XÚÙÜ›Ý[™š\ÝX[Y™XÞXÛHH	Ü]\ÙYX™]ÙY[‹Z[[Y\œÚ]™K\Ù\ÜÚ[ÛœÉÎÂˆBˆØ]ÚÈBˆžHÂˆÙ]‘œ›ÛÝYÙT›ÛÝ[žUš\ÚXš[]J˜[ÙK	ØY\\‹[Û’[[Y\œÚ]™Q^]	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ‘œ›ÛÝYÙP\ØÙ[œÚ[Û]]Üš]OËœÙ]X›Ý]Ø[Y
˜[ÙK	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IËYJNÂˆBˆØ]ÚÈBˆžHÂˆ”›Ú™XÝÑœ›ÛÝYÙP\ØÙ[œÚ[ÛÛÛ›Û\ËœÙ]›Ú™XÝÕØ[Y
˜[ÙK	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IËYJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V’˜[[ÜÐ˜YÙT™\Ù[\Š
KœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”ÝYÙQ›ÛÜ”™\Ù[\Š
K™[™[[Y\œÚ]™TÙ\ÜÚ[ÛŠ
NÂˆBˆØ]ÚÈBˆžHÂˆÙX˜YÙQœ˜[YT^Y\‹œ™\Ý\œ›ÛQœ˜[YL
	ØY\\‹[Û’[[Y\œÚ]™Q^]	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ™YÚ[–‘^]˜[œØXÝ[ÛŠ	ØY\\‹[Û‘[™	Ë™\ÛÛ™V’[[Y\œÚ]™T™\ÝÜ™S[ÙJ
JNÂˆBˆØ]ÚÈBˆžHÂˆÚ]ÝÛ’[[Y\œÚ]™SÝÛ™\œÑ›Ü‘^]

NÂˆBˆØ]ÚÈBˆžHÂˆYˆ
˜Z[Ë›Øš™XÝÙ
Bˆ˜Z[›Øš™XÝÙš\ÚX›HH˜[ÙNÂˆBˆØ]ÚÈBˆžHÂˆÛX\–•ÙXÛÛ›Û\’[œ]Ý]J
NÂˆBˆØ]ÚÈBˆžHÂˆ™\Ù]•ÙXÛÛ›Û\“˜]•[Z[™Ê
NÂˆBˆØ]ÚÈBˆžHÂˆÛX\–”Ú\™YXYÐØ\œž[Ý™\Š
NÂˆBˆØ]ÚÈBˆÙ]”Ù\ÜÚ[Û”\ÙJ	Ù^]	ÊNÂˆ™\Ü‘]™[Ü\’[˜ÚY[
ÈÙ]™\š]Nˆ	Ú[™›ÉËØ]YÛÜžNˆ	Þ‹\Ù\ÜÚ[Û‰ËY\ÜØYÙNˆ	ÖˆÙ\ÜÚ[Ûˆ[™Y	Ë\ÙNˆ	Ù^]	ÈJNÂˆËÈœ›ÝÜÙ\ˆÝÛ™\œÚ\\È™\ÝÜ™YÛ›HžHH[^YY\ÜÈÈ^]™XÛÝ™\žH˜[œØXÝ[Û‹‚ˆ™XÛÝ™\œ›ÝÜÙ\“ÝÛ™\œÐY\’[[Y\œÚ]™Q^]
	ØY\\‹[Û‘[™	ÊNÂˆÞ[˜Ö“^[Ý][[YPÛÛ^

NÂˆžHÂˆÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÂˆBˆØ]ÚÈBˆËÈ\ÜÈŽKŒLÎˆÛÜÙHHXÝ]™R[[Y\œÚ]™TÙ\ÜÚ[ÛˆYÙ\‹ˆHÙXˆÝ\™˜XÙBˆËÈ™XÛZ[\ÈHš\ÝX[[™\ÎÈ™\ÝÜ™H\™Ù]™[XZ[œÈž‹Xœ›ÝÜÙ\‹]ÙXˆ‹‚ˆžHÂˆ[[YQÜ›X[˜ÞK™[™[[Y\œÚ]™TÙ\ÜÚ[ÛŠ
NÂˆBˆØ]ÚÈBˆKˆÙ]ŒÑÛÝÓ[ÙTÝ]Nˆ

HOˆY˜][ŒÑÛÝÓ[ÙP]]Üš]K™Ù]Û˜\ÚÝ

KˆÙ]”Ü]X[][ÜÜ\™TÝ]Nˆ

HOˆ”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ˆÙ]Û˜\ÚÝˆ

HOˆÂˆÛÛœÝ˜Z[œšYÙHHÙ]”˜Z[œšYÙJ
NÂˆÛÛœÝ›ØÝ\ÙY[™^H˜Z[ÈX]œ›Ý[™
˜Z[\™Ù][™^ÏÈ˜Z[š[™^ÏÈ
HˆLNÂˆÛÛœÝØY™R[™^HX]›X^
›ØÝ\ÙY[™^
NÂˆÛÛœÝØ\™Ý[[X\žHH


HOˆÂˆžHÂˆ™]\›ˆ˜Z[œšYÙOË™Ù]Ø\™Ý[[X\žOËŠØY™R[™^
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆBˆJJ
NÂˆÛÛœÝ[Ü™SY[SÜ[ÛœÈH


HOˆÂˆžHÂˆ™]\›ˆ
˜Z[œšYÙOË™Ù][Ü™SY[SÜ[ÛœÑ›ÜØ\™ËŠØY™R[™^
HÏÈ×JK›X\

Ü
HOˆÝš[™ÊÜË›X™[ÏÈÜËšÙ^HÏÈ	ÉÊKš[J
JK™š[\Š›ÛÛX[ŠNÂˆBˆØ]ÚÂˆ™]\›ˆ×NÂˆBˆJJ
NÂˆ™]\›ˆÂˆ›Ý]NˆÝš[™Ê›Ý]H	ÚÛYIÊKˆ^[Ý]ˆÝš[™Ê^[Ý]	Ü˜Z[	ÊKˆXÝ]™PØ\™[™^ˆ˜Z[ÈØY™R[™^ˆLKˆÝ[Ø\™Îˆ˜Z[Ë›[™ÝÏÈˆLL^Q[˜X›YˆÙ]˜]]™VXØÙ\ÜÚXš[]Q[˜X›Y

Kˆ[ÙSX™[ˆ“[ÙQØ]K™Ù][ÙJ
HOOH	Þ‹X\‰ÈÈ	ÖˆT‰Èˆ	Öˆ”‰ËˆXÝ]™PØ\™X™[ˆÝš[™ÊØ\™Ý[[X\žOË›X™[ÏÈ	ÉÊKˆXÝ]™PØ\™ÝXŽˆÝš[™ÊØ\™Ý[[X\žOËœÝXˆÏÈ	ÉÊKˆXÝ]™PØ\™\ØÎˆÝš[™ÊØ\™Ý[[X\žOË™\ØÈÏÈ	ÉÊKˆXÝ]™PØ\™ÙXÝ[ÛŽˆÝš[™ÊØ\™Ý[[X\žOËœÙXÝ[ÛˆÏÈ›Ý]HÏÈ	ÉÊKˆ[Ü™SY[SÜ[ÛœËˆNÂˆKˆÛÛ[X[™ÎˆÂˆÛÒÛYNˆ

HOˆÂˆ™\Ù]’[[Y\œÚ]™SÝ™\›^TÝ]J
NÂˆžHÂˆ›Ý]\‹™ÛÊ	ÚÛYIÊNÂˆBˆØ]ÚÈBˆKˆÛÐ˜XÚÎˆ

HOˆÂˆ™\Ù]’[[Y\œÚ]™SÝ™\›^TÝ]J
NÂˆžHÂˆ]\ÚXËœÚÚ\™^›ÛÝ

NÂˆBˆØ]ÚÈBˆÛÛœÝ™]š[Ý\Ô›Ý]HHÝš[™Ê›Ý]H	ÚÛYIÊNÂˆžHÂˆYˆ
›Ý]HOOH	ÚÛYIÊBˆ›Ý]\‹™ÛÊ	ÚÛYIÊNÂˆBˆØ]ÚÈBˆYˆ
™]š[Ý\Ô›Ý]HOOH	ÚÛYIÊBˆ[Z]ÛÛ[Z]YÛÝ[™™XXÝ[ÛŠ	ØÛÛ›ÛXÛÛ[Z]Y	Ë	Þ‹XY\\‹YÛËX˜XÚÉË‹XÛÛ›Û˜Y\\‹X˜XÚÎ‰Ü™]š[Ý\Ô›Ý]_X
NÂˆKˆÜ[”Ù][™ÜÐXØÙ\ÜÚXš[]Nˆ

HOˆÂˆYˆ
\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
JHÂˆžHÂˆ›Ý]\‹™ÛÊ	ÜÙ][™ÜÉÊNÂˆBˆØ]ÚÈBˆžHÂˆÚ[™ÝËœÙ][Y[Ý]


HOˆÂˆ›ÚY™\]Y\ÝÜ[–”Ù][™ÜÐXØÙ\ÜÚXš[]T[™[
	ØXØÙ\ÜÚXš[]IË	ØY\\‹\Ù][™ÜËXXØÙ\ÜÚXš[]KXÛÛ[X[™	ËJNÂˆK
NÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆžHÂˆ›Ý]\‹™ÛÊ	ÜÙ][™ÜÉÊNÂˆBˆØ]ÚÈBˆKˆÙÙÛSÜ\˜][™Ò[œÝXÝ[ÛœÎˆ

HOˆÂˆYˆ
\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
JHÂˆ\Ü]Ú“Ü\˜][™Ò[œÝXÝ[ÛœÕÙÙÛT™\]Y\Ý
	Ò˜[SÔÖY\\‰Ë	ØY\\‹[Ü\˜][™ËZ[œÝXÝ[ÛœËXÛÛ[X[™	ÊNÂˆ™]\›ŽÂˆBˆžHÂˆØÝ[Y[™Ù][[Y[žRY
	ÛÜËX‰ÊOË˜ÛXÚÊ
NÂˆBˆØ]ÚÈBˆžHÂˆÜ[’[[Ù[ËŠ
NÂˆBˆØ]ÚÈBˆKˆÛÜÙV’[[Y\œÚ]™SÝ™\›^Nˆ

HOˆÂˆ™\Ù]’[[Y\œÚ]™SÝ™\›^TÝ]J
NÂˆKˆ™]Ø\™ˆ

HOˆÈžHÂˆÛÛœÝ\™Ù]HÙ]XÝ]™VØ\™˜]šYØ][Û•\™Ù]

NÂˆ
\™Ù]Ë™›ØÝ\Ô™]š[Ý\ÈÏÈ\™Ù]Ëœ™]š[Ý\ÈÏÈ\™Ù]Ëœ™]ŠOË˜Ø[
\™Ù]
NÂˆBˆØ]ÚÈHKˆ™^Ø\™ˆ

HOˆÈžHÂˆÛÛœÝ\™Ù]HÙ]XÝ]™VØ\™˜]šYØ][Û•\™Ù]

NÂˆ
\™Ù]Ë™›ØÝ\Ó™^ÏÈ\™Ù]Ë›™^
OË˜Ø[
\™Ù]
NÂˆBˆØ]ÚÈHKˆÙÙÛS^[Ý]ˆ

HOˆÈžHÂˆÙ]^[Ý]
^[Ý]OOH	ÙÜšY	ÈÈ	Ü˜Z[	Èˆ	ÙÜšY	ÊNÂˆBˆØ]ÚÈHKˆÙÙÛR[[Y\œÚ]™TÞ[^ÜÝYÚˆ

HOˆÈžHÂˆÙÙÛR[[Y\œÚ]™TÞ[^ÜÝYÚ
	Þ‹\Ù][™ÜËXÛÛ[X[™	ÊNÂˆBˆØ]ÚÈHKˆÙÙÛPLL^Nˆ

HOˆÂˆ\Ü]ÚXØÙ\ÜÚXš[]UÙÙÛT™\]Y\Ý
	Ò˜[SÔÖY\\‰Ë	ØY\\‹XXØÙ\ÜÚXš[]KXÛÛ[X[™	ÊNÂˆKˆÙÙÛPLL^RYÚÛÛ˜\Ýˆ

HOˆÂˆžHÂˆLL^TÝ]K™^[™YšYÚÛÛ˜\ÝHXLL^TÝ]K™^[™YšYÚÛÛ˜\ÝÂˆ\œÚ\Ý[™\PLL^J
NÂˆBˆØ]ÚÈBˆKˆÙÙÛPLL^T™YXÙQ›\Ú[™Îˆ

HOˆÂˆžHÂˆLL^TÝ]K™^[™Yœ™YXÙQ›\Ú[™ÈHXLL^TÝ]K™^[™Yœ™YXÙQ›\Ú[™ÎÂˆ\œÚ\Ý[™\PLL^J
NÂˆBˆØ]ÚÈBˆKˆÙÙÛPLL^T\XÛ\Îˆ

HOˆÂˆžHÂˆLL^TÝ]K™^[™Yœ™YXÙT\XÛ\ÈHXLL^TÝ]K™^[™Yœ™YXÙT\XÛ\ÎÂˆ\œÚ\Ý[™\PLL^J
NÂˆBˆØ]ÚÈBˆKˆÙÙÛPLL^RÝ™\‘›ÙÎˆ

HOˆÂˆžHÂˆLL^TÝ]K™^[™Y™\ØX›RÝ™\‘›ÙÈHXLL^TÝ]K™^[™Y™\ØX›RÝ™\‘›ÙÎÂˆ\œÚ\Ý[™\PLL^J
NÂˆBˆØ]ÚÈBˆKˆÙÙÛPLL^S\™ÙU^ˆ

HOˆÂˆžHÂˆLL^TÝ]K™^[™Y™^˜S\™ÙU^HXLL^TÝ]K™^[™Y™^˜S\™ÙU^Âˆ\œÚ\Ý[™\PLL^J
NÂˆBˆØ]ÚÈBˆKˆYYXT™]Žˆ

HOˆÈžHÂˆÛÛœÝÝÛ™\ˆH\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
HÈ	Ú[[Y\œÚ]™IÈˆ	Øœ›ÝÜÙ\‰ÎÂˆ]\ÚXËœ™]‘›Ü“ÝÛ™\ŠÝÛ™\ŠNÂˆYˆ
ÝÛ™\ˆOOH	Ú[[Y\œÚ]™IÊBˆ[Z]ÛÛ[Z]YÛÝ[™™XXÝ[ÛŠ	Û\ËXÛÛ›ÛXÛÛ[Z]Y	Ë	Þ‹XY\\‹[YYXK\™]‰Ë	Þ‹[\ËXÛÛ›Û˜Y\\‹\™]š[Ý\ÉÊNÂˆBˆØ]ÚÈHKˆYYXS™^ˆ

HOˆÈžHÂˆÛÛœÝÝÛ™\ˆH\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
HÈ	Ú[[Y\œÚ]™IÈˆ	Øœ›ÝÜÙ\‰ÎÂˆ]\ÚXË›™^›Ü“ÝÛ™\ŠÝÛ™\ŠNÂˆYˆ
ÝÛ™\ˆOOH	Ú[[Y\œÚ]™IÊBˆ[Z]ÛÛ[Z]YÛÝ[™™XXÝ[ÛŠ	Û\ËXÛÛ›ÛXÛÛ[Z]Y	Ë	Þ‹XY\\‹[YYXK[™^	Ë	Þ‹[\ËXÛÛ›Û˜Y\\‹[™^	ÊNÂˆBˆØ]ÚÈHKˆYYXUÙÙÛT^Nˆ

HOˆÈžHÂˆÛÛœÝÝÛ™\ˆH\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
HÈ	Ú[[Y\œÚ]™IÈˆ	Øœ›ÝÜÙ\‰ÎÂˆ]\ÚXËÙÙÛT^Q›Ü“ÝÛ™\ŠÝÛ™\ŠNÂˆYˆ
ÝÛ™\ˆOOH	Ú[[Y\œÚ]™IÊBˆ[Z]ÛÛ[Z]YÛÝ[™™XXÝ[ÛŠ	Û\ËXÛÛ›ÛXÛÛ[Z]Y	Ë	Þ‹XY\\‹[YYXK]ÙÙÛIË	Þ‹[\ËXÛÛ›Û˜Y\\‹]ÙÙÛIÊNÂˆBˆØ]ÚÈHKˆYYXTÙYZÐžNˆ
[TÙXÛÛ™ÊHOˆÈžHÂˆÛÛœÝÝÛ™\ˆH\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
HÈ	Ú[[Y\œÚ]™IÈˆ	Øœ›ÝÜÙ\‰ÎÂˆ]\ÚXËœÙYZÐžQ›Ü“ÝÛ™\ŠÝÛ™\‹[TÙXÛÛ™ÊNÂˆBˆØ]ÚÈHKˆYYXTÙ]›Û[YNˆ
˜[YJHOˆÈžHÂˆ]\ÚXËœÙ]›Û[YS›Ü›X[^™Y
˜[YJNÂˆBˆØ]ÚÈHKˆYYXTÙ[XÝ˜XÚÎˆ
[™^
HOˆÈžHÂˆÛÛœÝÝÛ™\ˆH\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
HÈ	Ú[[Y\œÚ]™IÈˆ	Øœ›ÝÜÙ\‰ÎÂˆ]\ÚXËœÙ[XÝ˜XÚÑ›Ü“ÝÛ™\ŠÝÛ™\‹[™^YJNÂˆBˆØ]ÚÈHKˆYÙ[ÙÙÛS]]Nˆ

HOˆÂˆžHÂˆÚ[™ÝË™\Ü]Ú]™[
™]ÈÝ\ÝÛQ]™[
	Ú˜[[ÜÎ˜YÙ[]ZKXÛÛ[X[™	ËÈ]Z[ˆÈXÝ[ÛŽˆ	ÝÙÙÛK[]]IÈHJJNÂˆBˆØ]ÚÈBˆKˆYÙ[ÝÜˆ

HOˆÂˆžHÂˆÚ[™ÝË™\Ü]Ú]™[
™]ÈÝ\ÝÛQ]™[
	Ú˜[[ÜÎ˜YÙ[]ZKXÛÛ[X[™	ËÈ]Z[ˆÈXÝ[ÛŽˆ	ÜÝÜ	ÈHJJNÂˆBˆØ]ÚÈBˆKˆY\Ý”ÝYÙNˆ
™^
HOˆÈžHÂˆY\Ý”ÝYÙJ™^
NÂˆBˆØ]ÚÈHKˆ™\Ù]”ÝYÙNˆ

HOˆÈžHÂˆ™\Ù]”ÝYÙJ
NÂˆBˆØ]ÚÈHKˆY\Ý“^[Ý]ˆ
Ù^K\™XÝ[ÛŠHOˆÂˆYˆ
Ù^HOOH	Ü˜Z[ØØ[IÊBˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ØY\Ý\˜Z[\ØØ[IË\™XÝ[ÛˆJNÂˆYˆ
Ù^HOOH	Ü˜Z[ÜXÚ[™ÉÊBˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ØY\Ý\˜Z[\ÜXÚ[™ÉË\™XÝ[ÛˆJNÂˆYˆ
Ù^HOOH	ÙÜšYØØ[IÊBˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ØY\ÝYÜšY\ØØ[IË\™XÝ[ÛˆJNÂˆYˆ
Ù^HOOH	ÙÜšYØ\	ÊBˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ØY\ÝYÜšYYØ\^	Ë\™XÝ[ÛˆJNÂˆYˆ
Ù^HOOH	ÙÜšYØ\IÊBˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ØY\ÝYÜšYYØ\^IË\™XÝ[ÛˆJNÂˆKˆØØ[S›Ü›X[˜Z[Ø\™Õ\žˆ

HOˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ÜØØ[K[›Ü›X[XØ\™ÉËÜ\˜][ÛŽˆ	ÙÝX›IÈJKˆØØ[S›Ü›X[˜Z[Ø\™ÑÝÛ’[Žˆ

HOˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ÜØØ[K[›Ü›X[XØ\™ÉËÜ\˜][ÛŽˆ	Ú[‰ÈJKˆ™\Ù]›Ü›X[˜Z[Ø\™ØØ[Nˆ

HOˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ÜØØ[K[›Ü›X[XØ\™ÉËÜ\˜][ÛŽˆ	Ü™\Ù]	ÈJKˆY\Ý›Ú™XÝÑØÚÔØØ[Nˆ
\™XÝ[ÛŠHOˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ØY\Ý\›Ú™XÝËYØÚË\ØØ[IË\™XÝ[ÛˆJKˆY\Ý›Ú™XÝÔÜÝ\”ØÜ™Y[‘\ˆ
\™XÝ[ÛŠHOˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ØY\Ý\›Ú™XÝË\ÜÝ\‹\ØÜ™Y[‹Y\	Ë\™XÝ[ÛˆJKˆY\Ý˜Z[š\ÝX[[\[™Îˆ
\™XÝ[ÛŠHOˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ØY\Ý\˜Z[]š\ÝX[Y[\[™ÉË\™XÝ[ÛˆJKˆY\Ý˜Z[ÛÛœÝ˜Z[[\[™Îˆ
\™XÝ[ÛŠHOˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	ØY\Ý\˜Z[XÛÛœÝ˜Z[Y[\[™ÉË\™XÝ[ÛˆJKˆ™\Ù]“^[Ý]ˆ

HOˆ\Ü]Ú‘]™[Ü\Ø\™ÛÛ[X[™
ÈÚ[™ˆ	Ü™\Ù][^[Ý]	ÈJKˆY\Ý”ÝYÙP^\Îˆ
Ù^K\™XÝ[ÛŠHOˆÂˆžHÂˆYˆ
Ù^HOOH	Ü˜Z[IÊBˆY\Ý”ÝYÙJÈ[[Y\œÚ]™T˜Z[SÙ™œÙ]ˆ”ÝYÙU[š[™Ëš[[Y\œÚ]™T˜Z[SÙ™œÙ]
È
Œˆ
ˆ\™XÝ[ÛŠHJNÂˆYˆ
Ù^HOOH	ÙÜšYIÊBˆY\Ý”ÝYÙJÈÜšY[ÙVSÙ™œÙ]ˆ”ÝYÙU[š[™Ë™ÜšY[ÙVSÙ™œÙ]
È
Œˆ
ˆ\™XÝ[ÛŠHJNÂˆYˆ
Ù^HOOH	ØÛÛ›ÛÖIÊBˆY\Ý”ÝYÙJÈ[ÙPÛÛ›ÛÖSÙ™œÙ]ˆ”ÝYÙU[š[™Ë›[ÙPÛÛ›ÛÖSÙ™œÙ]
È
ŒH
ˆ\™XÝ[ÛŠHJNÂˆYˆ
Ù^HOOH	Ø\˜ÖIÊBˆY\Ý”ÝYÙJÈX›Ý][Y[[™VSÙ™œÙ]ˆ”ÝYÙU[š[™Ë˜X›Ý][Y[[™VSÙ™œÙ]
È
Œˆ
ˆ\™XÝ[ÛŠHJNÂˆYˆ
Ù^HOOH	ÛYYXPÚ›ÛYVIÊBˆY\Ý”ÝYÙJÈYYXPÚ›ÛYVSÙ™œÙ]ˆ”ÝYÙU[š[™Ë›YYXPÚ›ÛYVSÙ™œÙ]
È
ŒH
ˆ\™XÝ[ÛŠHJNÂˆYˆ
Ù^HOOH	Ü^[\Ý›ÙVIÊBˆY\Ý”ÝYÙJÈ^[\Ý›ÙVSÙ™œÙ]ˆ”ÝYÙU[š[™Ëœ^[\Ý›ÙVSÙ™œÙ]
È
ŒH
ˆ\™XÝ[ÛŠHJNÂˆYˆ
Ù^HOOH	ÜÙXÝ[Û’Y[]VIÊBˆY\Ý”ÝYÙJÈÙXÝ[Û’Y[]VSÙ™œÙ]ˆ”ÝYÙU[š[™ËœÙXÝ[Û’Y[]VSÙ™œÙ]
È
ŒH
ˆ\™XÝ[ÛŠHJNÂˆBˆØ]ÚÈBˆKˆÝÙ\–”^[\Ý›ÝÜÑ^[™YNˆ

HOˆÂˆžHÂˆÛÛœÝÚ[™ÙYH[œÝ\™V”Ü]X[^[\ÝRT[[YJ
K›ÝÙ\‘^[™Y›ÝÜÖSÛ™TÝ\
	Þ‹Y]™[Ü\‹Z[œÜXÝÜŽœ]ZK^IÊNÂˆYˆ
Ú[™ÙY
BˆÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÂˆ™]\›ˆÚ[™ÙYÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆBˆKˆY\Ý˜XÚÙ›Üˆ
Ù^K\™XÝ[ÛŠHOˆÂˆžHÂˆYˆ
Ù^HOOH	ÞIÊBˆY\Ý”ÝYÙJÈ˜XÚÙ›ÜNˆ”ÝYÙU[š[™Ë˜˜XÚÙ›ÜH
È
Œ
ˆ\™XÝ[ÛŠHJNÂˆYˆ
Ù^HOOH	Ù\	ÊBˆY\Ý”ÝYÙJÈ˜XÚÙ›Ü\ˆ”ÝYÙU[š[™Ë˜˜XÚÙ›Ü\
È
ŒH
ˆ\™XÝ[ÛŠHJNÂˆYˆ
Ù^HOOH	ÛÜXÚ]IÊHÂˆ˜XÚÙ›Ü[[YK›ÜXÚ]S][\Y\ˆH‘QK“X]][Ë˜Û[\
˜XÚÙ›Ü[[YK›ÜXÚ]S][\Y\ˆ
È
Œ
ˆ\™XÝ[ÛŠKKÍJNÂˆÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÂˆBˆBˆØ]ÚÈBˆKˆÙÙÛVŒÑÛÝÓÝ™\˜[ˆ

HOˆÂˆY˜][ŒÑÛÝÓ[ÙP]]Üš]KÙÙÛSÝ™\˜[
	Ù]™[Ü\‹\[™[[Ý™\˜[]ÙÙÛIÊNÂˆKˆÙÙÛVŒÑÛÝÒ[[Y\œÚ]™T˜Z[ˆ

HOˆÂˆY˜][ŒÑÛÝÓ[ÙP]]Üš]KÙÙÛR[[Y\œÚ]™PØ\™˜Z[
	Ù]™[Ü\‹\[™[Z[[Y\œÚ]™KXØ\™\˜Z[]ÙÙÛIÊNÂˆKˆÙÙÛV”Ü]X[][ÜÜ\™Q[˜X›Yˆ

HOˆÂˆ”Ü]X[][ÜÜ\™P]]Üš]OËÙÙÛQ[˜X›Y
	Ù]™[Ü\‹\[™[Y[˜X›Y]ÙÙÛIÊNÂˆžHÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆKˆÙÙÛV”Ü]X[][ÜÜ\™P]]Ñ›ÛÝÎˆ

HOˆÂˆ”Ü]X[][ÜÜ\™P]]Üš]OËÙÙÛP]]Ñ›ÛÝÔ›Ú™XÝšY[Ê	Ù]™[Ü\‹\[™[X]]Ë]šY[Ë]ÙÙÛIÊNÂˆžHÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆKˆY\Ý”Ü]X[][ÜÜ\™T™]šY]Îˆ
\™XÝ[ÛŠHOˆÂˆ”Ü]X[][ÜÜ\™P]]Üš]OË˜Y\Ý™]šY]Ð›[™
\™XÝ[Û‹	Ù]™[Ü\‹\[™[\™]šY]ËXY\Ý	ÊNÂˆžHÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆKˆÙ]”Ü]X[][ÜÜ\™T™]šY]Îˆ
˜[YJHOˆÂˆ”Ü]X[][ÜÜ\™P]]Üš]OËœÙ]™]šY]Ð›[™
˜[YK	Ù]™[Ü\‹\[™[\™]šY]Ë\Ù]	ÊNÂˆžHÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆKˆY\Ý”Ü]X[][ÜÜ\™SZ[š[][R^ˆ
\™XÝ[ÛŠHOˆÂˆ”Ü]X[][ÜÜ\™P]]Üš]OË˜Y\ÝZ[š[][R^]™[
\™XÝ[Û‹	Ù]™[Ü\‹\[™[[Z[š[][KZ^XY\Ý	ÊNÂˆžHÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆKˆY\Ý”Ü]X[][ÜÜ\™Q[TÝ™[™Ýˆ
\™XÝ[ÛŠHOˆÂˆ”Ü]X[][ÜÜ\™P]]Üš]OË˜Y\ÝÛÜ›[TÝ™[™Ý
\™XÝ[Û‹	Ù]™[Ü\‹\[™[]ÛÜ›Y[KXY\Ý	ÊNÂˆžHÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆKˆY\Ý”Ü]X[][ÜÜ\™QÛÝÔÝ\™\ÜÚ[ÛŽˆ
\™XÝ[ÛŠHOˆÂˆ”Ü]X[][ÜÜ\™P]]Üš]OË˜Y\ÝÛÝÔÝ\™\ÜÚ[ÛŠ\™XÝ[Û‹	Ù]™[Ü\‹\[™[YÛÝË\Ý\™\ÜÚ[Û‹XY\Ý	ÊNÂˆžHÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆKˆ™Yœ™\Ú”Ü]X[][ÜÜ\™T™YÚ\Ý˜][ÛŽˆ

HOˆÂˆ”Ü]X[][ÜÜ\™P]]Üš]OËœ™Yœ™\Ú™YÚ\Ý˜][ÛŠ	Ù]™[Ü\‹\[™[\™\ØØ[‹\ØÙ[™IÊNÂˆžHÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆKˆ™\Ù]”Ü]X[][ÜÜ\™Nˆ

HOˆÂˆ”Ü]X[][ÜÜ\™P]]Üš]OËœ™\Ù]]™[Ü\”Ù][™ÜÊ	Ù]™[Ü\‹\[™[\™\Ù]]˜[Y\ÉÊNÂˆžHÂˆ”ØÙ[™K\Ù\‘]Kš˜[[ÜÖ”Ü]X[][ÜÜ\™HH”Ü]X[][ÜÜ\™P]]Üš]OË™Ù]Û˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆKˆÙÙÛV˜XÚÙ›Üš\ÚX›Nˆ

HOˆÈ˜XÚÙ›Ü[[YKš\ÚX›HH^˜XÚÙ›Ü[[YKš\ÚX›NÈÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÈKˆÙÙÛV˜XÚÙ›Ü›ÛÝÔÝYÙNˆ

HOˆÈ˜XÚÙ›Ü[[YK™›ÛÝÔÝYÙHH^˜XÚÙ›Ü[[YK™›ÛÝÔÝYÙNÈÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÈKˆÛÜV’[˜ÚY[Îˆ
[ÙJHOˆÈ›ÚY‘]™[Ü\”[™[[[YOË™Ù]ÛÛ[X[™Ê
K˜ÛÜV’[˜ÚY[ÏËŠ[ÙJNÈKˆ^Ü’[˜ÚY[Îˆ
›Ü›X]
HOˆÂˆYˆ
›Ü›X]OOH	ÚœÛÛ‰ÊBˆ‘]™[Ü\”[™[[[YOË™Ù]ÛÛ[X[™Ê
K™^Ü’[˜ÚY[ÒœÛÛËŠ
NÂˆ[ÙBˆ‘]™[Ü\”[™[[[YOË™Ù]ÛÛ[X[™Ê
K™^Ü’[˜ÚY[Õ^ËŠ›Ü›X]OOH	Ý^XXÝ]™IÈÈ	ØXÝ]™IÈˆ	Ø[	ÊNÂˆKˆÛX\”™XÛÝ™\™Y’[˜ÚY[Îˆ

HOˆÈ‘]™[Ü\”[™[[[YOË˜ÛX\”™XÛÝ™\™Y

NÈKˆÛX\[’[˜ÚY[Îˆ

HOˆÈ‘]™[Ü\”[™[[[YOË˜ÛX\[

NÈKˆKˆJNÂˆËÈ\ÜÈŽKŒÎˆÈ›Ý™]Ø\›HX]žH[[Y\œÚ]™KÖ‹X]]Ü™Y™\Ù[\œÈÛ‚ˆËÈ\ÚÝÜÜˆ[™[[Øš[Kˆ^H\™HÜ™X]YÛˆ™X[[[Y\œÚ]™H[žHÛ›K‚ˆYˆ
\Ò[[Y\œÚ]™SÝÛ™\œÚ\[ÙPXÝ]™J
JHÂˆ[œÝ\™VÛÛ›ÛÓYYXT[[YJ
NÂˆ[œÝ\™V”ÝYÙQ›ÛÜ”™\Ù[\Š
NÂˆ[œÝ\™V]]Ü™YÝ]XÐÛÛ›ÛÔ™\Ù[\Š
NÂˆ[œÝ\™V]]Ü™YÚ[™ÝÐÛÛ›Û™\Ù[\Š
NÂˆ[œÝ\™V‘ÝZY[˜ÙT[[YJ
NÂˆBˆ[ÙHÂˆžHÂˆ\R˜[SÔÕ™YTÝ\™˜XÙS[ÙP]]Üš]J	Þ‹Y›Ý[™][Û‹Z[œÝ[[›Û‹Z[[Y\œÚ]™K[›Ë\™]Ø\›IÊNÂˆBˆØ]ÚÈBˆBˆ“[ÙQØ]K›ÛÚ[™ÙJ
È[ÙK™]ˆJHOˆÂˆYˆ
[ÙHOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰È	‰ˆ
Z\Ñ^XÚ]œ›ÝÜÙ\’Y[[YQ]šY[˜ÙJ
HÙ]˜[SÔÐXÝ]™TÝ\™˜XÙS[ÙJ
HOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÊJHÂˆžHÂˆ\™\ØX›Vœ›ÝÜÙ\•ÙXÛÛ›Û\\Y˜XÝÓÛ“›Û–œ›ÝÜÙ\•ÙXŠ	Û[ÙKXÚ[™ÙK\™Z™XÝ^‹Xœ›ÝÜÙ\‹]ÙX‹[›Û‹ZY	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ“[ÙQØ]KœÙ][ÙJ	ÝÙX‰ÊNÂˆBˆØ]ÚÈBˆ™]\›ŽÂˆBˆYˆ
[ÙHOOH	Þ‹]œ‰È[ÙHOOH	Þ‹X\‰ÊHÂˆžHÂˆÙX˜YÙQœ˜[YT^Y\‹™œ™Y^™Qš\œÝœ˜[YJ	Û[ÙKXÚ[™ÙKZ[[Y\œÚ]™N‰È
ÈÝš[™Ê[ÙJJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V’˜[[ÜÐ˜YÙT™\Ù[\Š
KœÙ]š\ÚX›JYJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”ÙXÝ[Û’Y[]U˜[œÙ›Ü›PÛÛ›Û\Š
Kœ™XÛÛ˜Ú[U\™Ù]Ê	Û[ÙKXÚ[™ÙKZ[[Y\œÚ]™NœÙXÝ[Û‹ZY[]IËYJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V‘œ›ÛÝYÙP\ØÙ[œÚ[Û]]Üš]J
KœÙ]X›Ý]Ø[Y
›Ý]HOOH	ØX›Ý]	Ë	Û[ÙKXÚ[™ÙKZ[[Y\œÚ]™Nœ›Ý]K\Ý]IËYJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”›Ú™XÝÑœ›ÛÝYÙP\ØÙ[œÚ[ÛÛÛ›Û\Š
KœÙ]›Ú™XÝÕØ[Y
\Ö”ÜÝYÚ›Ý]Q˜[Z[SX]Ú
™\ÛÛ™VXÝ]™TÙXÝ[Û’Ù^Q›Ü\ØÙ[œÚ[ÛŠ
K	Ü›Ú™XÝÉÊK	Û[ÙKXÚ[™ÙKZ[[Y\œÚ]™Nœ›Ú™XÝË\›Ý]K\Ý]IËYJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”ÝYÙQ›ÛÜ”™\Ù[\Š
K˜™YÚ[’[[Y\œÚ]™TÙ\ÜÚ[ÛŠ[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ\ÜÍŽLQ[\’[[Y\œÚ]™SÝÛ™\œÚ\˜\œšY\Š[ÙK	Û[ÙKXÚ[™ÙKZ[[Y\œÚ]™IÊNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
YÛU\[™Õ]V”Ý]KœÝ\Ü[™Y
BˆÝ\Ü[™ÛU\[™Õ]Q›Ü’[[Y\œÚ]™J	Û[ÙKXÚ[™ÙKZ[[Y\œÚ]™N‰È
ÈÝš[™Ê[ÙJJNÂˆ[ÙBˆÙ]ÛU\[™Õ]TÝ\Ü[™Y[[Y[Ý]JYK	Û[ÙKXÚ[™ÙKZ[[Y\œÚ]™K\™X\ÜÙ\‰È
ÈÝš[™Ê[ÙJJNÂˆBˆØ]ÚÈBˆYˆ
Z[[Y\œÚ]™Pœ›ÝÜÙ\“ÝÛ™\œÔÝ\Ü[™Y
HÂˆ’[[Y\œÚ]™T™\ÝÜ™S[ÙHH™]ˆOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÈÙ]“^[Ý][[YPÛÛ^

Kš\Öœ›ÝÜÙ\•ÙXˆÙ]”™\ÝÜ™U\™Ù]œ›ÛPœ›ÝÜÙ\”Ý\™˜XÙJ
HOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÈÈ	Þ‹Xœ›ÝÜÙ\‹]ÙX‰Èˆ	ÝÙX‰ÎÂˆÝ\Ü[™œ›ÝÜÙ\“ÝÛ™\œÑ›Ü’[[Y\œÚ]™J[ÙHOOH	Þ‹X\‰ÈÈ	Ø\‰Èˆ	Ýœ‰ÊNÂˆBˆÝ\‘ÛT]X\˜[[™J
NÂˆžHÂˆÝ\™\ÜÕÙXÛÛ›ÛYYXQÛQ›Ü’[[Y\œÚ]™J
NÂˆBˆØ]ÚÈBˆžHÂˆÝ\™\ÜÕÙX”[™[ÛQ›Ü’[[Y\œÚ]™J
NÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™VÛÛ›ÛÓYYXT[[YJ
KœÙ]š\ÚX›JYJNÂˆBˆØ]ÚÈBˆžHÂˆÛÛœÝ^[\Ý[[YHH[œÝ\™V”Ü]X[^[\ÝRT[[YJ
NÂˆ^[\Ý[[YKœÙ]š\ÚX›JYK[ÙKXÚ[™ÙN‰ÔÝš[™Ê[ÙJ_Nš\ÚX›X
NÂˆ›ÚY^[\Ý[[YKœ™\\™J[ÙKXÚ[™ÙN‰ÔÝš[™Ê[ÙJ_Nœ™\\™X
NÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ö]]Ü™YÝ™\›^T™\Ù[\œÊ	Ú[[Y\œÚ]™KY[\‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”[™[ÔÝÜ˜YÙT[[YJ
KœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V‘ÝZY[˜ÙT[[YJ
KœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ™Yœ™\ÚX›Ý]\˜ÔÜ[™J	Û[ÙKXÚ[™ÙKZ[[Y\œÚ]™IÊNÂˆBˆØ]ÚÈBˆBˆ[ÙHÂˆžHÂˆ‘œ›ÛÝYÙP\ØÙ[œÚ[Û]]Üš]OËœÙ]X›Ý]Ø[Y
˜[ÙK	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IËYJNÂˆBˆØ]ÚÈBˆžHÂˆ”›Ú™XÝÑœ›ÛÝYÙP\ØÙ[œÚ[ÛÛÛ›Û\ËœÙ]›Ú™XÝÕØ[Y
˜[ÙK	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IËYJNÂˆBˆØ]ÚÈBˆžHÂˆ“TÔ^[\Ý[]˜][ÛÛÛ›Û\ËœÙ]SÝÙ\™Y
	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IÊNÂˆBˆØ]ÚÈBˆžHÂˆÚ\™Y‘^\šY[˜ÙS[ÙTÙ\ÜÚ[Û]]Üš]K™[™Ù\ÜÚ[ÛŠÚ\™Y‘^\šY[˜ÙS[ÙTÙ\ÜÚ[Û]]Üš]K™Ù]Ý]J
KœÙ\ÜÚ[Û”™]š\Ú[Û‹	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IÊNÂˆ‘[š\›Û›Y[[[ÙT[™[H[ÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V’˜[[ÜÐ˜YÙT™\Ù[\Š
KœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ[œÝ\™V”ÝYÙQ›ÛÜ”™\Ù[\Š
K™[™[[Y\œÚ]™TÙ\ÜÚ[ÛŠ
NÂˆBˆØ]ÚÈBˆžHÂˆÙX˜YÙQœ˜[YT^Y\‹œ™\Ý\œ›ÛQœ˜[YL
	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™N‰È
ÈÝš[™Ê[ÙJJNÂˆBˆØ]ÚÈBˆYˆ
‘^]™XÛÝ™\žT[™[™ÊBˆ™]\›ŽÂˆ™\ÝÜ™Pœ›ÝÜÙ\“ÝÛ™\œÐY\’[[Y\œÚ]™J[ÙHOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÈÈ	Þ‹Xœ›ÝÜÙ\‹]ÙX‰Èˆ	ÝÙX‰Ë	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IÊNÂˆžHÂˆ™\ÝÜ™QÛU\[™Õ]PY\’[[Y\œÚ]™J[ÙHOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÈÈ	Þ‹Xœ›ÝÜÙ\‹]ÙX‰Èˆ	ÝÙX‰Ë	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IÊNÂˆBˆØ]ÚÈBˆÝÜ‘ÛT]X\˜[[™J
NÂˆ™\Ù]’[[Y\œÚ]™SÝ™\›^TÝ]J
NÂˆžHÂˆ›Ü˜ÙTÞ[˜Ò[[Y\œÚ]™QÛTÚ[ÝÛ™\œÚ\
[ÙHOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÈÈ	Þ‹Xœ›ÝÜÙ\‹]ÙX‰Èˆ	ÝÙX‰Ë	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IÊNÂˆBˆØ]ÚÈBˆžHÂˆÛÛ›ÛÓYYXT[[YOËœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ”Ü]X[^[\ÝRT[[YOËœÙ]š\ÚX›J˜[ÙK[ÙKXÚ[™ÙN‰ÔÝš[™Ê[ÙJ_NšY[˜
NÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ö]]Ü™YÝ™\›^T™\Ù[\œÊ	Ú[[Y\œÚ]™KY^]	ÊNÂˆBˆØ]ÚÈBˆžHÂˆ”[™[ÔÝÜ˜YÙT[[YOËœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ‘ÝZY[˜ÙT[[YOËœÙ]š\ÚX›J˜[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆ™\ÝÜ™UÙXÛÛ›ÛYYXQÛQœ›ÛR[[Y\œÚ]™J
NÂˆBˆØ]ÚÈBˆžHÂˆ™\ÝÜ™QÛSYYXQ[[Y[ÐY\’[[Y\œÚ]™P]Y[ÓÝÛ™\œÚ\
	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™IÊNÂˆBˆØ]ÚÈBˆžHÂˆ™\ÝÜ™UÙX”[™[ÛQœ›ÛR[[Y\œÚ]™J
NÂˆBˆØ]ÚÈBˆBˆËÈ\ÜÈˆ]™\žH[ÙHÚ[™ÙH™KX\Y\ÈÓH™\Ù[\ˆÝÛ™\œÚ\ÛÈBˆËÈ™YÚ\ÝžKÝ\Ü[™YQÓH[[Y[Ë[™™\Ù[\ˆš\ÚXš[]H™XÛÜ™ÂˆËÈÝ^H[ˆØÚÜÝ\Ú]“[ÙQØ]Kˆ\È\ÈHÙ[˜[Ú[]ˆËÈ\›œÈH›Ý\‹[[ÙHÛÛ˜XÝ
ÙXˆ‹Xœ›ÝÜÙ\‹]ÙXˆ‹]œˆ‹X\ŠBˆËÈ[ÈHÚ[™ÛHÛÛœÚ\Ý[\XØ][ÛˆÙˆÝ\Ü[™Ü™\Ý[YHXÜ›ÜÜÈ[ˆËÈ™YÚ\Ý\™YÓH™\Ù[\œË‚ˆžHÂˆ\T\ÜÍÝÛ™\œÚ\›ÜÝ\œ™[[ÙJ	Û[ÙKXÚ[™ÙKIÈ
ÈÝš[™Ê[ÙJJNÂˆBˆØ]ÚÈBˆžHÂˆ\ÜÍSÛ–•š\ÚXš[]SÜ“Ý™\›^T™\Ý[YJ	Û[ÙKXÚ[™ÙKIÈ
ÈÝš[™Ê[ÙJJNÂˆBˆØ]ÚÈBˆžHÂˆXØÙ\ÜÚXš[]SX[˜YÙ\‹œÙ]ÛT™\Ù[\”Ý\™\ÜÙY
[ÙHOOH	Þ‹]œ‰È[ÙHOOH	Þ‹X\‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜ÓXYÛšYšY\”[[YR\ÛÛ][ÛŠYJNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜ÔÞ\Ý[TÛÝ[™[[YR\ÛÛ][ÛŠYJNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ð]]ÐYÙ[[[YR\ÛÛ][ÛŠ
NÂˆBˆØ]ÚÈBˆÛÜ™KœÙ][ÙJ[ÙJNÂˆžHÂˆ\R˜[SÔÕ™YTÝ\™˜XÙS[ÙP]]Üš]J	Û[ÙKXÚ[™ÙKIÈ
ÈÝš[™Ê[ÙJJNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Öœ›ÝÜÙ\•ÙX•šY]ÜÜ\Ý[™\“ÝÛ™\œÚ\
	Û[ÙKXÚ[™ÙKIÈ
ÈÝš[™Ê[ÙJJNÂˆBˆØ]ÚÈBˆÞ[˜Ö“^[Ý][[YPÛÛ^

NÂˆÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÂˆžHÂˆÞ[˜Ö•ÛÜ›[š\›Û›Y[ÝÛ™\œÚ\
[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆYˆ
[ÙHOOH	Þ‹]œ‰È[ÙHOOH	Þ‹X\‰ÊBˆ›Ü˜ÙUÙXØ\™˜Z[Ý\™\ÜÙY›Ü’[[Y\œÚ]™J[ÙJNÂˆ[ÙBˆ˜Z[ËœÙ][[YS[ÙOËŠ[ÙJNÂˆBˆØ]ÚÈBˆYˆ
[ÙHOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÊHÂˆžHÂˆ\Vœ›ÝÜÙ\•ÙX•šY]ÜÜÝXš[]J	Û[ÙKXÚ[™ÙK^‹Xœ›ÝÜÙ\‹]ÙX‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆ›Ü›X[^™Vœ›ÝÜÙ\•ÙX”Ý\™˜XÙR[œ]Ý]J	Û[ÙKXÚ[™ÙK^‹Xœ›ÝÜÙ\‹]ÙX‰ÊNÂˆBˆØ]ÚÈBˆBˆÛÛœÝš\ÝX[[ÙHH[ÙHOOH	Þ‹X\‰ÈÈ	Ø\‰Èˆ[ÙHOOH	Þ‹]œ‰ÈÈ	Ýœ‰Èˆ	Ù\ÚÝÜ	ÎÂˆÛÛœÝ[[Y\œÚ]™Uš\ÝX[[ÙHH[ÙHOOH	Þ‹]œ‰È[ÙHOOH	Þ‹X\‰ÎÂˆžHÂˆÙXÝ[Û•š\ÝX[ÏËœÙ][ÙOËŠš\ÝX[[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆÚÚ[Ð˜XÚÙ›ÜËœÙ][ÙOËŠš\ÝX[[ÙJNÂˆBˆØ]ÚÈBˆžHÂˆÙXÝ[Û•š\ÝX[ÏËœÙ]^Y\“[ÙOËŠ[[Y\œÚ]™Uš\ÝX[[ÙHÈ	ÝÛÜ›	Èˆ	Ø˜XÚÙÜ›Ý[™	ÊNÂˆBˆØ]ÚÈBˆžHÂˆÚÚ[Ð˜XÚÙ›ÜËœÙ]^Y\“[ÙOËŠ[[Y\œÚ]™Uš\ÝX[[ÙHÈ	ÝÛÜ›	Èˆ	Ø˜XÚÙÜ›Ý[™	ÊNÂˆBˆØ]ÚÈBˆYˆ
Z[[Y\œÚ]™Uš\ÝX[[ÙH	‰ˆ[ÙHOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÊHÂˆžHÂˆ™\ÝÜ™Vœ›ÝÜÙ\•ÙX‘[š\›Û›Y[Y\’[[Y\œÚ]™Q^]
	Û[ÙKXÚ[™ÙK[›Û‹Z[[Y\œÚ]™KY[š\›Û›Y[	ÊNÂˆBˆØ]ÚÈBˆBˆYˆ
[ÙHOOH	Þ‹]œ‰È[ÙHOOH	Þ‹X\‰ÊHÂˆžHÂˆ›Z[™Ð˜YÙ\ÏËœ™[X\ÙSÝÛ™\œÚ\›Ü’[[Y\œÚ]™OËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆ›Z[™Ð˜YÙ\ÏËœÙ]Ý\Ü[™YËŠYJNÂˆBˆØ]ÚÈBˆžHÂˆ›Z[™Ð˜YÙ\ÖË˜XØÙ\ÝÛ™\œÚ\›Ü’[[Y\œÚ]™OËŠ[ÙJNÂˆBˆØ]ÚÈBˆBˆ[ÙHÂˆžHÂˆ›Z[™Ð˜YÙ\ÖËœ™[X\ÙSÝÛ™\œÚ\Ðœ›ÝÜÙ\ËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆ›Z[™Ð˜YÙ\ÖËœÝÜÜ”Ý\Ü[™ËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆ›Z[™Ð˜YÙ\ÏË˜XØÙ\ÝÛ™\œÚ\›Üœ›ÝÜÙ\–ËŠ
NÂˆBˆØ]ÚÈBˆžHÂˆ›Z[™Ð˜YÙ\ÏËœÙ][[YS[ÙOËŠ	ÙÛIÊNÂˆBˆØ]ÚÈBˆBˆYˆ
[ÙHOOH	ÝÙX‰È[ÙHOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰ÊHÂˆ’Ý™\™Y[™^H[ÂˆÙ]”Ù\ÜÚ[Û”\ÙJ	Ý[šÛ›ÝÛ‰ÊNÂˆžHÂˆÝ\Ü[™X›Ý]\˜ÔÜ[™Q›Ü”Ù\ÜÚ[Û‘[™
	Û[ÙKXÚ[™ÙKXœ›ÝÜÙ\‰ÊNÂˆBˆØ]ÚÈBˆžHÂˆÛX\–•ÙXÛÛ›Û\’[œ]Ý]J
NÂˆBˆØ]ÚÈBˆžHÂˆ™\Ù]’[[Y\œÚ]™QÜ˜X“˜]”[[YJYJNÂˆBˆØ]ÚÈBˆ•ÙXY\\Ë™[˜X›J
NÂˆ™\ÝÜ™V“YYXU˜[œÜÜÛ˜\ÚÝ
[ÙJNÂˆžHÂˆÞ[˜Ò˜[SÔÒ[œ]ÝÛ™\œÚ\
	ÛYØXÞKY\™XÝ^‹]ÙX‹Z[œ]]Üš]IÊNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜Ò[[Y\œÚ]™QÛTÚ[ÝÛ™\œÚ\
[ÙJNÂˆBˆØ]ÚÈBˆÂˆBˆJNÂˆËÈˆÝÙ^H\È[œÝ[Y^š[Hœ›ÛH›ÛÝÛÈ\ÚÝÜÛ[Øš[HÈ›Ý[š]X[^™Hˆ›Ý[™][Ûˆ[›\ÜÈ^XÚ]H™\]Y\ÝY‚ˆÛÜ™KœÙ]›Ý]J›Ý]JNÂˆYˆ
˜Z[
BˆÛÜ™KœÙ]XÝ]™PØ\™[™^
X]œ›Ý[™
˜Z[š[™^
JNÂˆÞ[˜Ö“^[Ý][[YPÛÛ^

NÂˆÞ[˜Ö‘]™[Ü\”[™[™XY[Ù[Ê
NÂˆ•ÙXY\\‹™[˜X›J
NÂˆžHÂˆÞ[˜Ò˜[SÔÒ[œ]ÝÛ™\œÚ\
	Ù[œÝ\™V‘›Ý[™][Û’[œÝ[Y˜Y\\‹Y[˜X›Y	ÊNÂˆBˆØ]ÚÈBˆžHÂˆÞ[˜ÔÞ\Ý[TÛÝ[™[[YR\ÛÛ][ÛŠYJNÂˆBˆØ]ÚÈBˆžHÂˆ\R˜[SÔÕ™YTÝ\™˜XÙS[ÙP]]Üš]J	Ù[œÝ\™V‘›Ý[™][Û’[œÝ[YXÛÛ\]IÊNÂˆBˆØ]ÚÈBŸB‹ÊˆÜ™YÚ[Ûˆ\ÜÜÙH[\ˆ
‹Â™[˜Ý[Ûˆ[œÝ\™QÝZRÜÝ

HÂˆ]ÜÝHØÝ[Y[™Ù][[Y[žRY
™ÝZKZÜÝŠNÂˆYˆ
ZÜÝ
BˆÜÝHÙ]]XÚYœ›ÝÜÙ\”Ú[›ÙPžRY
	ÙÝZKZÜÝ	ÊNÂˆYˆ
ZÜÝ	‰ˆ\Ðœ›ÝÜÙ\”Ú[]XÚY

JHÂˆÛÛœÝ˜[˜XÚÈHØÝ[Y[˜Ü™X]Q[[Y[
™]ˆŠNÂˆ˜[˜XÚËšYH	ÙÝZKZÜÝ	ÎÂˆ™]\›ˆ˜[˜XÚÎÂˆBˆYˆ
ZÜÝ
HÂˆÜÝHØÝ[Y[˜Ü™X]Q[[Y[
™]ˆŠNÂˆÜÝšYH™ÝZKZÜÝŽÂˆÜÝœÙ]]šX]J	Ù]KZ˜[[ÜËYÛK[Û›IË	ÝYIÊNÂˆËÈÜÚ][ÛŽˆÜTšYÚÚ]YÚ‹Z[™^˜‚ˆÜÝœÝ[K˜ÜÜÕ^HˆÜÚ][ÛŽˆš^YÂˆÜˆÂˆYˆÂˆšYÚˆ]]ÎÂˆ›ÝÛNˆ]]ÎÂˆ‹Z[™^ˆLŽÂˆX^ZZYÚˆNšÂˆÝ™\™›ÝË^Nˆ]]ÎÂˆÝ™\™›ÝË^ˆY[ŽÂˆÚ[\‹Y]™[Îˆ›Û™NÂˆ˜XÚÙÜ›Ý[™ˆ˜[œÜ\™[ÂˆÂˆËÈ“ÔÑHÔTUQHÕSTÈšXHÔÔÈ˜\šXX›\ÂˆËÈ\ÈÝ™\œšY\È[žHY˜][˜[œÜ\™[˜ÞHœ›ÛH[YÝZBˆÛÛœÝÝ[HHØÝ[Y[˜Ü™X]Q[[Y[
	ÜÝ[IÊNÂˆÝ[K^ÛÛ[HˆÙÝZKZÜÝ›[YÝZHÈˆKX˜XÚÙÜ›Ý[™XÛÛÜŽˆÌNNNÂˆK]^XÛÛÜŽˆÙYYYYYNÂˆK]]KX˜XÚÙÜ›Ý[™XÛÛÜŽˆÌLLLLLNÂˆK]ÚYÙ]XÛÛÜŽˆÍÂˆKZÝ™\‹XÛÛÜŽˆÍMMMMMNÂˆKY›ØÝ\ËXÛÛÜŽˆÍŽÂˆK[[X™\‹XÛÛÜŽˆÌ˜ØÎY™ŽÂˆK\Ýš[™ËXÛÛÜŽˆØL™™™ŽÂˆ›Û\Ú^™NˆL\ÂˆBˆÙÝZKZÜÝ›[YÝZKœ›ÛÝÂˆ›Þ\ÚYÝÎˆLœ™Ø˜JŽ
NÈÊˆÝ›Û™ÈÚYÝÈ›Üˆš\ÚXš[]H
‹Âˆ›Ü™\Žˆ\ÛÛYÍÈÊˆÝXH›Ü™\ˆYš[š][Ûˆ
‹ÂˆBˆÂˆÜÝ˜\[™Ú[
Ý[JNÂˆØÝ[Y[˜›ÙK˜\[™Ú[
ÜÝ
NÂˆBˆ™]\›ˆÜÝÂŸB‹Ê™[˜Ý[Ûˆ\ÜÜÙSØš™XÝÑ
ØšŽˆ‘QK“Øš™XÝÑ
HÂˆØš‹˜]™\œÙJ
Îˆ[žJHOˆÂˆË™Ù[ÛY]žOË™\ÜÜÙOËŠ
NÂˆÛÛœÝX]ÈHË›X]\šX[È
\œ˜^Kš\Ð\œ˜^JË›X]\šX[
HÈË›X]\šX[ˆÛË›X]\šX[JHˆ×NÂˆX]Ë™›Ü‘XXÚ

Nˆ[žJHOˆÂˆK›X\Ë™\ÜÜÙOËŠ
NÂˆK™\ÜÜÙOËŠ
NÂˆJNÂˆJNÂŸJ‹Â‹ÊˆÙ[™™YÚ[Ûˆ
‹Â‹Ê¸¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ ˆTÔÈŽKŒMÈ8 %›ÈXYÑØ^™HRH
È›Ü™YÜ›Ý[™ÐØ\™˜Z[Ô™\ÝÜ™H]™\ÜÂ¸¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 8¥ 
‹Â™[˜Ý[Ûˆ[œÝ[\ÜÍŽLMÖ•]XYÛ›ÜÝXÜÊ
HÂˆÛÛœÝÈHÚ[™ÝÎÂˆYˆ
Ë—×ÒSSÔ×ÔTÔÍŽWÌM×Õ•UÑPQÓ“ÔÕPÔ×ÒS”ÕSQ×ÊBˆ™]\›ŽÂˆË—×ÒSSÔ×ÔTÔÍŽWÌM×Õ•UÑPQÓ“ÔÕPÔ×ÒS”ÕSQ×ÈHYNÂˆÛÛœÝ›Ý[™H
‹YÚ]ÈHÊHOˆ[X™\‹š\Ñš[š]J[X™\ŠŠJHÈ[X™\Š[X™\ŠŠJKÑš^Y
YÚ]ÊHˆ[ÂˆÛÛœÝ™XÈH
ŠHOˆˆÈ
Èˆ›Ý[™
‹ž
KNˆ›Ý[™
‹žJKŽˆ›Ý[™
‹žŠHJHˆ[ÂˆÛÛœÝÙ][ÙTØY™HH

HOˆÈžHÂˆ™]\›ˆÝš[™Ê“[ÙQØ]OË™Ù][ÙOËŠ
HÏÈ	ÝÙX‰ÊNÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHNÂˆÛÛœÝÙ]›Ý]TØY™HH

HOˆÈžHÂˆ™]\›ˆÝš[™Ê›Ý]HÏÈ	ÚÛYIÊNÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHNÂˆÛÛœÝÙ]\ÙTØY™HH

HOˆÈžHÂˆ™]\›ˆÝš[™ÊÙ]”Ù\ÜÚ[Û”\ÙOËŠ
HÏÈ	Ý[šÛ›ÝÛ‰ÊNÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHNÂˆÛÛœÝÙ]XÝ]™VØ[Y\˜HH

HOˆÂˆžHÂˆ™]\›ˆ™[™\™\ËžË™Ù]Ø[Y\˜OËŠ”™Y™\™[˜ÙPØ[Y\˜JHÏÈ”™Y™\™[˜ÙPØ[Y\˜HÏÈ[ÂˆBˆØ]ÚÈBˆžHÂˆ™]\›ˆ”™Y™\™[˜ÙPØ[Y\˜HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆBˆNÂˆÛÛœÝØY™SX]\šX[H
X]\šX[
HOˆÂˆÛÛœÝHH\œ˜^Kš\Ð\œ˜^JX]\šX[
HÈX]\šX[ÌHˆX]\šX[ÂˆÛÛœÝÛÛÜˆHOË˜ÛÛÜˆ	‰ˆ\[ÙˆK˜ÛÛÜ‹™Ù]^Ýš[™ÈOOH	Ù[˜Ý[Û‰ÈÈÉÛK˜ÛÛÜ‹™Ù]^Ýš[™Ê
_Xˆ[Âˆ™]\›ˆÂˆ\NˆOË\HÏÈ[ˆÜXÚ]Nˆ›Ý[™
OË›ÜXÚ]HÏÈKÊKˆ˜[œÜ\™[ˆH[OË˜[œÜ\™[ˆÛÛÜ‹ˆ\Üš]NˆOË™\Üš]HÏÈ[ˆ\\ÝˆOË™\\ÝÏÈ[ˆÚYNˆOËœÚYHÏÈ[ˆ›[™[™ÎˆOË˜›[™[™ÈÏÈ[ˆ^\™T™\Ù[ˆHJOË›X\OË˜[SX\OË™[Z\ÜÚ]™SX\
KˆNÂˆNÂˆÛÛœÝ\Ô[™SZÙHH
Øš™XÝ
HOˆÂˆÛÛœÝ\HHÝš[™ÊØš™XÝË™Ù[ÛY]žOË\HÏÈ	ÉÊKÓÝÙ\Ø\ÙJ
NÂˆ™]\›ˆ\Kš[˜ÛY\Ê	Ü[™IÊH\Kš[˜ÛY\Ê	ÜÚ\IÊH\Kš[˜ÛY\Ê	Ø›Þ	ÊH\Kš[˜ÛY\Ê	ØÚ\˜ÛIÊNÂˆNÂˆÛÛœÝØš™XÝ›ÛÝÝÛ™\ˆH
Øš™XÝ
HOˆÂˆžHÂˆ]Ý\œÛÜˆHØš™XÝÂˆÚ[H
Ý\œÛÜŠHÂˆYˆ
Ý\œÛÜˆOOH”ØÙ[™JBˆ™]\›ˆ	Þ”ØÙ[™IÎÂˆYˆ
Ý\œÛÜˆOOHØÙ[™JBˆ™]\›ˆ	ÝÙX”ØÙ[™IÎÂˆYˆ
Ý\œÛÜˆOOH”™Y™\™[˜ÙPØ[Y\˜JBˆ™]\›ˆ	Þ”™Y™\™[˜ÙPØ[Y\˜IÎÂˆYˆ
Ý\œÛÜˆOOHÙXØ[Y\˜JBˆ™]\›ˆ	ÝÙXØ[Y\˜IÎÂˆÝ\œÛÜˆHÝ\œÛÜ‹œ\™[ÂˆBˆBˆØ]ÚÈBˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆNÂˆÛÛœÝÛÛXÝØ[Y\˜PÚ[™[ˆH
Ø[Y\˜JHOˆÂˆÛÛœÝ›ÝÜÈH×NÂˆžHÂˆØ[Y\˜OË˜]™\œÙOËŠ
Øš™XÝ
HOˆÂˆYˆ
Øš™XÝOOHØ[Y\˜JBˆ™]\›ŽÂˆ›ÝÜËœ\Ú
È˜[YNˆØš™XÝ›˜[YH	Ê[›˜[YY
IË]ZYˆØš™XÝ]ZY\NˆØš™XÝ\K\™[ˆØš™XÝœ\™[Ë›˜[YHÏÈ[š\ÚX›NˆH[Øš™XÝš\ÚX›HJNÂˆJNÂˆBˆØ]ÚÈBˆ™]\›ˆ›ÝÜÎÂˆNÂˆÛÛœÝØØ[‘Ø^™U\™Ù]ÈH

HOˆÂˆžHÂˆÛÛœÝXYÈHY˜][’[\˜XÝ[Û•\™Ù]™YÚ\ÝžOË™Ù]XYÛ›ÜÝXÜÏËŠ
HÏÈ[ÂˆÛÛœÝ\™Ù]ÈH\œ˜^Kš\Ð\œ˜^JXYÏË\™Ù]ÊHÈXYË\™Ù]Èˆ×NÂˆ™]\›ˆ\™Ù]Ë™š[\Š
\™Ù]
HOˆ\œ˜^Kš\Ð\œ˜^J\™Ù]Ë›[Ù[]Y\ÊH	‰ˆ\™Ù]›[Ù[]Y\Ëš[˜ÛY\Ê	ÙØ^™IÊJNÂˆBˆØ]ÚÂˆ™]\›ˆ×NÂˆBˆNÂˆÛÛœÝÛ›ÝÛ’XYØÚÐØ[™Y]\ÈH

HOˆÂˆÛÛœÝØ[™Y]\ÈH×NÂˆžHÂˆØ[™Y]\Ëœ\Ú
ÈX™[ˆ	ÜÜ]X[›Ú™XÝšY[Ó[Ù[Þ\Ý[IËØš™XÝˆÜ]X[›Ú™XÝšY[Ó[Ù[Þ\Ý[OË›[Ù[Y\Ú™X\ÛÛŽˆ	ÝšY[È[Ù[ÚÝ[™HØ\™Ø[˜ÚÜˆÜ]Û™Y	ÈJNÂˆBˆØ]ÚÈBˆžHÂˆØ[™Y]\Ëœ\Ú
ÈX™[ˆ	ÞY\\“˜]]™PÝ\œÛÜ‰ËØš™XÝˆY\\Ë›˜]]™PÝ\œÛÜË™Ü›Ý\™X\ÛÛŽˆ	ØÝ\œÛÜˆ]\Ý™H˜^KÜÝ\™˜XÙH[˜ÚÜ™Y	ÈJNÂˆBˆØ]ÚÈBˆžHÂˆØ[™Y]\Ëœ\Ú
ÈX™[ˆ	Ù]™[Ü\“Y[IËØš™XÝˆY\\Ë™]™[Ü\“Y[K™X\ÛÛŽˆ	Ù]ˆY[HÚÝ[™HÛÛ›Û\‹ÛY[H[˜ÚÜ™YÛ›HÚ[HÜ[‰ÈJNÂˆBˆØ]ÚÈBˆžHÂˆØ[™Y]\Ëœ\Ú
ÈX™[ˆ	Ù\œ›ÜÛÛœÛÛSY[IËØš™XÝˆY\\Ë™\œ›ÜÛÛœÛÛSY[K™X\ÛÛŽˆ	Ù\œ›ÜˆY[HÚÝ[™HÛÛ›Û\‹ÛY[H[˜ÚÜ™YÛ›HÚ[HÜ[‰ÈJNÂˆBˆØ]ÚÈBˆ™]\›ˆØ[™Y]\Ë™š[\Š
[žJHOˆHY[žK›Øš™XÝ
K›X\

[žJHOˆ
ÂˆX™[ˆ[žK›X™[ˆ™X\ÛÛŽˆ[žKœ™X\ÛÛ‹ˆ˜[YNˆ[žK›Øš™XÝË›˜[YHÏÈ	Ê[›˜[YY
IËˆš\ÚX›NˆHY[žK›Øš™XÝËš\ÚX›Kˆ›ÛÝÝÛ™\Žˆ[žK›Øš™XÝÈØš™XÝ›ÛÝÝÛ™\Š[žK›Øš™XÝ
Hˆ	Ý[šÛ›ÝÛ‰Ëˆ\™[ˆ[žK›Øš™XÝËœ\™[Ë›˜[YHÏÈ[ˆJJNÂˆNÂˆË—×ÒSSÔ×Ö—ÒPQÓÐÒ×Ô‘TÔ•×ÈH

HOˆÂˆÛÛœÝš[Û][ÛœÈH×NÂˆ]XYXYÈH[ÂˆžHÂˆXYXYÈHY\\Ëš[œ]Ë™Ù]XYÚ[\‘XYÛ›ÜÝXÜÏËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆÛÛœÝØ[Y\˜T\™[YØš™XÝÈHÂˆ‹‹˜ÛÛXÝØ[Y\˜PÚ[™[Š”™Y™\™[˜ÙPØ[Y\˜JKˆ‹‹˜ÛÛXÝØ[Y\˜PÚ[™[Š™[™\™\ËžË™Ù]Ø[Y\˜OËŠ”™Y™\™[˜ÙPØ[Y\˜JJKˆNÂˆÛÛœÝXØÙ\YØ^™U\™Ù]ÈHØØ[‘Ø^™U\™Ù]Ê
NÂˆYˆ
Ø[Y\˜T\™[YØš™XÝË›[™Ý
Bˆš[Û][ÛœËœ\Ú
	ÐÐSQTWÔT‘S•QÕRWÓÐ’‘PÕ×Ô‘TÑS•	ÊNÂˆYˆ
XØÙ\YØ^™U\™Ù]Ë›[™Ý
Bˆš[Û][ÛœËœ\Ú
	Ö—ÕRWÕT‘ÑU×ÐPÐÑTÑÐV‘WÓSÑSUIÊNÂˆYˆ
XYXYÏË˜XÝ]™JBˆš[Û][ÛœËœ\Ú
	ÒPQÔÒS•T—ÐPÕU‘IÊNÂˆYˆ
XYXYÏËš[”Ú[\”Ý]\ÊBˆš[Û][ÛœËœ\Ú
	ÒPQÔÒS•T—ÒS—ÐPÕU‘WÔÒS•T—ÔÕUTÉÊNÂˆÛÛœÝ]•š\ÚX›HH


HOˆÈžHÂˆ™]\›ˆHJY\\Ë™]™[Ü\“Y[OËš\ÚX›HY\\Ë™\œ›ÜÛÛœÛÛSY[OËš\ÚX›JNÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
NÂˆÛÛœÝ]•˜XÚÚ[™ÐXÝ]™UÚ[ÛÜÙYH


HOˆÈžHÂˆ™]\›ˆY]•š\ÚX›H	‰ˆHJY\\Ëœ[™[™]\›š[™ÏË™]™[Ü\ˆY\\Ëœ[™[™]\›š[™ÏË™\œ›ÜˆY\\Ë™Ù][™[Ü˜XÛÛ›Û\’[™^ËŠ	Ù]™[Ü\‰ÊHOH[Y\\Ë™Ù][™[Ü˜XÛÛ›Û\’[™^ËŠ	Ù\œ›Ü‰ÊHOH[
NÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
NÂˆYˆ
]•˜XÚÚ[™ÐXÝ]™UÚ[ÛÜÙY
Bˆš[Û][ÛœËœ\Ú
	ÑU‘SÔT—ÓQS•WÕPÒÒS‘×ÐPÕU‘WÕÒS—ÐÓÔÑQ	ÊNÂˆ™]\›ˆÂˆ\ÜÎˆ	ÍŽKŒMÉËˆ[ÙNˆÙ][ÙTØY™J
Kˆ›Ý]NˆÙ]›Ý]TØY™J
Kˆ”Ù\ÜÚ[Û”\ÙNˆÙ]\ÙTØY™J
KˆØ[Y\˜T\™[YØš™XÝËˆ”™Y™\™[˜ÙPØ[Y\˜PÚ[™[ŽˆÛÛXÝØ[Y\˜PÚ[™[Š”™Y™\™[˜ÙPØ[Y\˜JKˆ™[™\™\–Ø[Y\˜PÚ[™[ŽˆÛÛXÝØ[Y\˜PÚ[™[Š™[™\™\ËžË™Ù]Ø[Y\˜OËŠ”™Y™\™[˜ÙPØ[Y\˜JJKˆØš™XÝÐÛÜZ[™ÐØ[Y\˜TÜÚ][ÛŽˆ×KˆØš™XÝÐÛÜZ[™ÐØ[Y\˜T]X]\›š[ÛŽˆ×KˆØš™XÝÓÛÚÚ[™Ð]Ø[Y\˜Nˆ×KˆØš™XÝÕ\Ú[™ÐØ[Y\˜Q›Ü•RTXÙ[Y[ˆ×KˆXØÙ\YØ^™U\™Ù]ËˆXYÚ[\‘^\ÝÎˆHZXYXYÏË™^\ÝËˆXYÚ[\XÝ]™NˆHZXYXYÏË˜XÝ]™KˆXYÚ[\’[”Ú[\”Ý]\ÎˆHZXYXYÏËš[”Ú[\”Ý]\ËˆÙ[Ú[\XÝ]™NˆHJXYXYÏË™Ù[[YHˆXYXYÏË™Ù[\™Ù]Y
KˆØ[Y\˜Q˜XÚ[™Ðš[›Ø\™Þ\Ý[\ÎˆÞÈ˜[YNˆ	Öš[›Ø\™^Y\‰ËÝ]\Îˆ	Û›Ë[ÜÛÛ\]Xš[]HÛÚÈY\ˆ\ÜÈŽKŒMÉÈWKˆÛÛ›Û\‘]“Y[PØ[Y\˜Q˜XÚ[™Îˆ˜[ÙKˆ]™[Ü\“Y[U˜XÚÚ[™ÐXÝ]™UÚ[ÛÜÙYˆ]•˜XÚÚ[™ÐXÝ]™UÚ[ÛÜÙYˆÛ›ÝÛØ[™Y]\ÎˆÛ›ÝÛ’XYØÚÐØ[™Y]\Ê
Kˆš[Û][ÛœËˆNÂˆNÂˆË—×ÒSSÔ×Ö—Ñ“Ô‘QÔ“ÕS‘ÓÐÐÓTÒSÓ—Ô‘TÔ•×ÈH

HOˆÂˆÛÛœÝØ[HHÙ]XÝ]™VØ[Y\˜J
NÂˆÛÛœÝØ[TÜÈH™]È‘QK•™XÝÜŒÊ
NÂˆÛÛœÝØ[Q\ˆH™]È‘QK•™XÝÜŒÊLJNÂˆžHÂˆØ[OË\]SX]š^ÛÜ›ËŠYJNÂˆØ[OË™Ù]ÛÜ›ÜÚ][ÛËŠØ[TÜÊNÂˆØ[OË™Ù]ÛÜ›\™XÝ[ÛËŠØ[Q\ŠK››Ü›X[^™J
NÂˆBˆØ]ÚÈBˆÛÛœÝ›ÝÜÈH×NÂˆÛÛœÝÝ[ÈHÈš\ÚX›U˜[œÜ\™[[™\Îˆ™X\Ø[Y\˜U˜[œÜ\™[[™\ÎˆÝX›TÚYYš\ÚX›SX]\šX[Îˆ\Üš]Q˜[ÙUš\ÚX›TÝ\™˜XÙ\ÎˆYÚ™[™\“Ü™\•š\ÚX›TÝ\™˜XÙ\Îˆš\ÚX›V”[™[ÛÝ[ˆNÂˆžHÂˆ”ØÙ[™OË˜]™\œÙOËŠ
Øš™XÝ
HOˆÂˆYˆ
[Øš™XÝËš\ÚX›JBˆ™]\›ŽÂˆÛÛœÝX]\šX[[™›ÈHØY™SX]\šX[
Øš™XÝ›X]\šX[
NÂˆÛÛœÝ[™SZÙHH\Ô[™SZÙJØš™XÝ
NÂˆÛÛœÝ˜[œÜ\™[HH[X]\šX[[™›Ë˜[œÜ\™[[X™\ŠX]\šX[[™›Ë›ÜXÚ]HÏÈJHŽNNNÂˆÛÛœÝ\Ô[™[\ÚHÜ[™[Y[Ù[˜XÚÙ›ÜÛ\Üß[™_XYÛšYšY\Ÿ[œßØ\™ÝZY_ÛÛœÛÛ_]™[Ü\ŸšY[ËÚK\Ý
Ýš[™ÊØš™XÝ›˜[YHÏÈ	ÉÊJNÂˆYˆ
]˜[œÜ\™[	‰ˆ\[™SZÙH	‰ˆZ\Ô[™[\Ú
Bˆ™]\›ŽÂˆÛÛœÝÜH™]È‘QK•™XÝÜŒÊ
NÂˆØš™XÝ\]SX]š^ÛÜ›ËŠYJNÂˆØš™XÝ™Ù]ÛÜ›ÜÚ][ÛËŠÜ
NÂˆÛÛœÝÓØš™XÝHÜ˜ÛÛ™J
KœÝXŠØ[TÜÊNÂˆÛÛœÝ\Ý[˜ÙHHÓØš™XÝ›[™Ý

NÂˆÛÛœÝÝH\Ý[˜ÙHˆYKMˆÈÓØš™XÝ››Ü›X[^™J
K™Ý
Ø[Q\ŠHˆÂˆÛÛœÝÛÐÛÜÙHH\Ý[˜ÙHˆ	‰ˆ\Ý[˜ÙHŽH	‰ˆÝˆŒNÂˆYˆ
[™SZÙH	‰ˆ˜[œÜ\™[
BˆÝ[Ëš\ÚX›U˜[œÜ\™[[™\ÊÊÎÂˆYˆ
ÛÐÛÜÙH	‰ˆ[™SZÙH	‰ˆ˜[œÜ\™[
BˆÝ[Ë›™X\Ø[Y\˜U˜[œÜ\™[[™\ÊÊÎÂˆYˆ
X]\šX[[™›ËœÚYHOOH‘QK‘ÝX›TÚYJBˆÝ[Ë™ÝX›TÚYYš\ÚX›SX]\šX[ÊÊÎÂˆYˆ
X]\šX[[™›Ë™\Üš]HOOH˜[ÙJBˆÝ[Ë™\Üš]Q˜[ÙUš\ÚX›TÝ\™˜XÙ\ÊÊÎÂˆYˆ
[X™\ŠØš™XÝœ™[™\“Ü™\ˆÏÈ
HˆÌ
BˆÝ[ËšYÚ™[™\“Ü™\•š\ÚX›TÝ\™˜XÙ\ÊÊÎÂˆYˆ
\Ô[™[\Ú
BˆÝ[Ëš\ÚX›V”[™[ÛÝ[
ÊÎÂˆYˆ
]ÛÐÛÜÙH	‰ˆÝŒMH	‰ˆZ\Ô[™[\Ú
Bˆ™]\›ŽÂˆÛÛœÝ˜[YHHÝš[™ÊØš™XÝ›˜[YHÏÈ	ÉÊNÂˆÛÛœÝØ]YÛÜžHHÛXYÛšYšY\Ÿ[œËÚK\Ý
˜[YJHÈ	ÛXYÛšYšY\ˆØ[™Y]IÂˆˆØ˜XÚÙ›Ü›Þ\Üš^›Û‹ÚK\Ý
˜[YJHÈ	Ø˜XÚÙ›ÜØ[™Y]IÂˆˆÙ]™[Ü\ŸÛÛœÛÛ_\œ›Ü‹ÚK\Ý
˜[YJHÈ	Ù]™[Ü\‹\[™[Ø[™Y]IÂˆˆÝšY[ß[Ù[ÚK\Ý
˜[YJHÈ	ÝšY[Ë\[™[Ø[™Y]IÂˆˆÜ[™[YÝZY_Ø\™Û\Üß[™KÚK\Ý
˜[YJHÈ	Ù›Ü™YÜ›Ý[™\[™[Ø[™Y]IÂˆˆ	Ý[šÛ›ÝÛ‰ÎÂˆ›ÝÜËœ\Ú
Âˆ˜[YNˆ˜[YH	Ê[›˜[YY
IË]ZYˆØš™XÝ]ZY\™[ˆØš™XÝœ\™[Ë›˜[YHÏÈ[ˆ›ÛÝÝÛ™\ŽˆØš™XÝ›ÛÝÝÛ™\ŠØš™XÝ
KÛÜ›ÜÚ][ÛŽˆ™XÊÜ
K\Ý[˜ÙQœ›ÛPØ[Y\˜Nˆ›Ý[™
\Ý[˜ÙJKØ[Y\˜Q›ÜØ\™Ýˆ›Ý[™
Ý
Kˆš\ÚX›NˆH[Øš™XÝš\ÚX›KX]\šX[ˆX]\šX[[™›Ë™[™\“Ü™\ŽˆØš™XÝœ™[™\“Ü™\ˆÏÈˆÙ[ÛY]žU\NˆØš™XÝ™Ù[ÛY]žOË\HÏÈ[ØØ[Nˆ™XÊØš™XÝœØØ[JK›Ý]NˆÙ]›Ý]TØY™J
K[ÙNˆÙ][ÙTØY™J
KˆÝ\ÜXÝYØ]YÛÜžNˆØ]YÛÜžK\Ô[™SZÙNˆ[™SZÙK\ÕÛÐÛÜÙNˆÛÐÛÜÙKˆ\Õ˜[œÜ\™[›Ü™YÜ›Ý[™ˆHJ˜[œÜ\™[	‰ˆ[™SZÙH	‰ˆÝˆŒJKˆ\ÐØ[Y\˜Q›ÛÝÚ[™ÔÝ\ÜXÝˆH[Øš™XÝ\Ù\‘]OË˜Ø[Y\˜Q›ÛÝÚ[™ÈH[Øš™XÝ\Ù\‘]OËžš[›Ø\™ˆ\Ð]]Üš^™Y›Ü™YÜ›Ý[™Ý\™˜XÙNˆH[Øš™XÝ\Ù\‘]OËš˜[[ÜÐ]]Üš^™Y›Ü™YÜ›Ý[™ˆJNÂˆJNÂˆBˆØ]ÚÈBˆ›ÝÜËœÛÜ

KŠHOˆ[X™\ŠK™\Ý[˜ÙQœ›ÛPØ[Y\˜HÏÈNNJHH[X™\Š‹™\Ý[˜ÙQœ›ÛPØ[Y\˜HÏÈNNJJNÂˆ™]\›ˆÈ\ÜÎˆ	ÍŽKŒMÉË[ÙNˆÙ][ÙTØY™J
K›Ý]NˆÙ]›Ý]TØY™J
K”Ù\ÜÚ[Û”\ÙNˆÙ]\ÙTØY™J
KÝ[ËØ[™Y]\Îˆ›ÝÜËœÛXÙJ
Kš[Û][ÛœÎˆ›ÝÜË™š[\Š
ŠHOˆ‹š\ÕÛÐÛÜÙH	‰ˆ\‹š\Ð]]Üš^™Y›Ü™YÜ›Ý[™Ý\™˜XÙJK›X\

ŠHOˆSUUÔ’V‘QÑ“Ô‘QÔ“ÕS‘‰Ü‹›˜[Y_X
HNÂˆNÂˆË—×ÒSSÔ×Ö—ÐÐT‘RSÒS”UÕ•UÔ‘TÔ•×ÈH

HOˆÂˆ]™YÚ\ÝžQXYÈH[ÂˆžHÂˆ™YÚ\ÝžQXYÈHY˜][’[\˜XÝ[Û•\™Ù]™YÚ\ÝžOË™Ù]XYÛ›ÜÝXÜÏËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆÛÛœÝ\™Ù]ÈH\œ˜^Kš\Ð\œ˜^J™YÚ\ÝžQXYÏË\™Ù]ÊHÈ™YÚ\ÝžQXYË\™Ù]Èˆ×NÂˆÛÛœÝØ\™\™Ù]ÈH\™Ù]Ë™š[\Š
\™Ù]
HOˆØØ\™˜Z[ÚK\Ý
Ýš[™Ê\™Ù]ËšYÏÈ	ÉÊH
È	È	È
ÈÝš[™Ê\™Ù]ËšÚ[™ÏÈ	ÉÊH
È	È	È
ÈÝš[™Ê\™Ù]Ë›^Y\ˆÏÈ	ÉÊJJNÂˆÛÛœÝØ^™U\™Ù]ÈH\™Ù]Ë™š[\Š
\™Ù]
HOˆ\œ˜^Kš\Ð\œ˜^J\™Ù]Ë›[Ù[]Y\ÊH	‰ˆ\™Ù]›[Ù[]Y\Ëš[˜ÛY\Ê	ÙØ^™IÊJNÂˆ][œ]XYÈH[ÂˆžHÂˆ[œ]XYÈHY\\Ëš[œ]Ë™Ù]XYÛ›ÜÝXÜÔÛ˜\ÚÝËŠ
HÏÈ[ÂˆBˆØ]ÚÈBˆ™]\›ˆÂˆ\ÜÎˆ	ÍŽKŒMÉË[ÙNˆÙ][ÙTØY™J
K›Ý]NˆÙ]›Ý]TØY™J
K^[Ý]ˆ


HOˆÈžHÂˆ™]\›ˆÝš[™Ê^[Ý]
NÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
KˆXÝ]™PØ\™[™^ˆ


HOˆÈžHÂˆ™]\›ˆÙ]Ý\œ™[Ù[X[XÐØ\™[™^ËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆœ›ÝÜÙ\Ø\™˜Z[[œ]ØÚÎˆ


HOˆÈžHÂˆ™]\›ˆ˜Z[Ë™Ù][œ]ØÚÑXYÛ›ÜÝXÜÏËŠ
HÏÈ˜Z[Ëš[œ]ØÚÑXYÛ›ÜÝXÜÈÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆXÝ]™V”˜Z[ÝÛ™\Žˆ


HOˆÈžHÂˆ™]\›ˆ’[[Y\œÚ]™T˜Z[™\Ù[\ÛÛÜ™[˜]ÜË™Ù]XÝ]™T™\Ù[\ËŠ
HÏÈ
Ü]X[Ø\™˜Z[Ëš\ÚX›HÈ	ÜÜ]X[	Èˆ[[Y\œÚ]™PØ\™˜Z[ˆÈ	Ú[[Y\œÚ]™IÈˆ	Ý[šÛ›ÝÛ‰ÊNÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
Kˆ[[Y\œÚ]™PØ\™˜Z[ŽˆÈ^\ÝÎˆHZ[[Y\œÚ]™PØ\™˜Z[‹š\ÚX›NˆHJ[[Y\œÚ]™PØ\™˜Z[Ë›Øš™XÝÙËš\ÚX›HÏÈ[[Y\œÚ]™PØ\™˜Z[Ëš\ÚX›JHKˆÜ]X[Ø\™˜Z[ŽˆÈ^\ÝÎˆH\Ü]X[Ø\™˜Z[‹š\ÚX›NˆHJÜ]X[Ø\™˜Z[Ë›Øš™XÝÙËš\ÚX›HÏÈÜ]X[Ø\™˜Z[Ëš\ÚX›JKXÝ]™T™\Ù[\Žˆ	Ö“[ÙPÛÛ›ÛÑXÚÐ]]Üš]IÈKˆ™YÚ\Ý\™Y]\™Ù]ÛÝ[ˆ\™Ù]Ë›[™Ýˆ™YÚ\Ý\™YØ\™\™Ù]ÛÝ[ˆØ\™\™Ù]Ë›[™ÝˆØ\™\™Ù]ÎˆØ\™\™Ù]ËœÛXÙJŒ
KˆØ^™U\™Ù]Ëˆ[œ]XYÛ›ÜÝXÜÎˆ[œ]XYËˆ\Ý˜^R]ˆ[œ]XYÏËšÝ™\™Y\™Ù]YÏÈ[ˆXÝ]™TÙ[X[XÕ\™Ù]Yˆ[œ]XYÏË˜XÝ]™TÙ[X[XÕ\™Ù]YÏÈ[ˆXYÛšYšY\Žˆ


HOˆÈžHÂˆ™]\›ˆY\\Ë›˜]]™PÝ\œÛÜË™Ù]XYÛšYšY\‘XYÛ›ÜÝXÜÏËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ›Ý\ÎˆÂˆ	ÐÛÛ›Û\‹Ú[™˜^\È\™HH[[™YˆÝ\œÛÜˆ[Ù[‰Ëˆ	ÒYˆØ\™\™Ù]È\ÈÜˆØ^™U\™Ù]È\È›Û‹Y[\KˆØ\™˜Z[\™Ù]™YÚ\Ý˜][Û‹ÜÛXÞH™YYÈ›ÛÝË]\‰ËˆKˆNÂˆNÂˆËÈ\ÜÈŽKŒÎÙXÝ[ÛˆH8 %ˆØ\™\˜Z[]]Üš]H]™\Üˆ™XYÈ‘PSˆËÈ[[YHÝ]Hœ›ÛH[[Y\œÚ]™PØ\™˜Z[ˆ
HÚ[™ÛH‹[˜]]™H˜Z[]]Üš]JBˆËÈ[™HØXÚY›Ú™XÝÈš\ÝX[[ÝÛ™\ˆ™\ÛÛ][Û‹ˆ\È\ÜÈ[[[Û˜[BˆËÈÙ\È“Õ™Y\ÚYÛˆH˜Z[ØØ\™\ÝXÚÚ[™ËÛÈH™\Ü	ÜÈ›Øˆ\ÈÈÚ]™\ÜÂˆËÈ]H]]Ü™Y\\›ÝÈØ\›Ý\Ù[\ÈHXÝ]™H]]Üš]H[™]BˆËÈYØXÞHÜ]X[˜Z[\È™]\™Y\ÈH˜[˜XÚË‚ˆË—×ÒSSÔ×Ö—ÐÐT‘ÔRSÐUUÔ’UWÔ‘TÔ•×ÈH

HOˆÂˆÛÛœÝ”˜Z[H[[Y\œÚ]™PØ\™˜Z[ŽÂˆÛÛœÝ˜Z[^\ÝÈHH^”˜Z[ÂˆÛÛœÝ^[Ý][ÙHH


HOˆÈžHÂˆ™]\›ˆÝš[™Ê”˜Z[Ë™Ù]^[Ý]ËŠ
HÏÈ	Ý[šÛ›ÝÛ‰ÊNÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
NÂˆÛÛœÝ][PÛÝ[H


HOˆÈžHÂˆÛÛœÝ][\ÈH”˜Z[Ë™Ù]][\ÏËŠ
NÂˆ™]\›ˆ\œ˜^Kš\Ð\œ˜^J][\ÊHÈ][\Ë›[™ÝˆÂˆBˆØ]ÚÂˆ™]\›ˆÂˆHJJ
NÂˆÛÛœÝ[œ]ÝÛ™\ˆH


HOˆÈžHÂˆ™]\›ˆÙ]Ø\™˜Z[[œ]ÝÛ™\Š
NÂˆBˆØ]ÚÂˆ™]\›ˆ	Ý[šÛ›ÝÛ‰ÎÂˆHJJ
NÂˆ™]\›ˆÂˆ\ÜÎˆ	ÍŽKŒÎ	Ëˆ[ÙNˆÙ][ÙTØY™J
Kˆ›Ý]NˆÙ]›Ý]TØY™J
KˆËÈÚ[™ÛHÛÝ\˜ÙHÙˆ]ˆ[[Y\œÚ]™PØ\™˜Z[ˆÝÛœÈHˆØ\™˜Z[‚ˆ]]Üš]NˆÂˆ›ÛNˆ	Ò[[Y\œÚ]™PØ\™˜Z[‰Ëˆ^\ÝÎˆ˜Z[^\ÝËˆ\Õš\ÝX[]]Üš]Nˆ˜Z[^\ÝËˆš\ÚX›Nˆ


HOˆÈžHÂˆ™]\›ˆHJ”˜Z[Ë›Øš™XÝÙËš\ÚX›HÏÈ”˜Z[Ëš\ÚX›JNÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
KˆKˆËÈ\\›ÝÈØ\›Ý\Ù[™Z]š[Üˆ\È™\Ù\™Y
ØÛÜHÝX\™ˆ›Ý™Y\ÚYÛ™Y
K‚ˆ^[Ý]ˆÂˆ[ÙNˆ^[Ý][ÙKˆ\›ÝÐØ\›Ý\Ù[™\Ù\™Yˆ^[Ý][ÙHOOH	Ü˜Z[	ËˆÝ\ÜÔ˜Z[ÜšYÙÙÛNˆ


HOˆÈžHÂˆ™]\›ˆ\[Ùˆ”˜Z[ËÙÙÛS^[Ý]OOH	Ù[˜Ý[Û‰ÎÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
KˆÙÙÛTÝ]Nˆ


HOˆÈžHÂˆ™]\›ˆ”˜Z[Ë™Ù]^[Ý]ÙÙÛTÝ]OËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆKˆ[™XÙ\ÎˆÂˆ›ØÝ\ÙY[™^ˆ


HOˆÈžHÂˆ™]\›ˆ”˜Z[Ë™Ù]›ØÝ\ÙY[™^ËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆXÝ]™PØ\™[™^ˆ


HOˆÈžHÂˆ™]\›ˆ”˜Z[Ë™Ù]XÝ]™PØ\™[™^ËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÝ™\™YØ\™[™^ˆ


HOˆÈžHÂˆ™]\›ˆ”˜Z[Ë™Ù]Ý™\™YØ\™[™^ËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÙ[XÝYÜ[™YØ\™[™^ˆ


HOˆÈžHÂˆ™]\›ˆ”˜Z[Ë™Ù]Ù[XÝYÜ[™YØ\™[™^ËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ][PÛÝ[ˆXÝ]™TÙXÝ[ÛŽˆ


HOˆÈžHÂˆ™]\›ˆÝš[™Ê”˜Z[Ë™Ù]Ý\œ™[ÙXÝ[ÛËŠ
HÏÈ	ÉÊNÂˆBˆØ]ÚÂˆ™]\›ˆ	ÉÎÂˆHJJ
KˆKˆ[œ]ˆÂˆÝÛ™\Žˆ[œ]ÝÛ™\‹ˆ\Ú[™Öœ›ÝÜÙ\’[œ][Ù[ˆ[œ]ÝÛ™\ˆOOH	Þ‹Xœ›ÝÜÙ\‹]ÙX‰Ëˆ\Ú[™Ò[[Y\œÚ]™PÛÛ›Û\”˜^\Îˆ[œ]ÝÛ™\ˆOOH	Ú[[Y\œÚ]™K^‰ËˆKˆ›Ú™XÝÐXØÙ\ÜÛÜžPÛÛ\ÜÚ][ÛŽˆÂˆÝÛ™\Žˆ	Ò[[Y\œÚ]™PØ\™˜Z[‰ËˆØÚÒ[\˜XÝ[Û“ÝÛ™\Žˆ	Ö”›Ú™XÝØÚÔ™\Ù[\‰Ëˆ›Û\“[Ý[Û“ÝÛ™\Žˆ	Ö”›Ú™XÝ›Û\”™\Ù[\‰ËˆØÚÓYYXS[Ý[Û“ÝÛ™\Žˆ	Ö”›Ú™XÝ[]˜]Ü]]Üš]IËˆKˆ]]Ü™YØ\™˜Z[ÛÛ™Nˆ


HOˆÈžHÂˆ™]\›ˆ”˜Z[Ë™Ù]]]Ü™YØ\™˜Z[ÛÛ™T™\ÜËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ›Ý\ÎˆÂˆ	Ò[[Y\œÚ]™PØ\™˜Z[ˆ\ÈHÚ[™ÛHˆØ\™\˜Z[]]Üš]NÈ\\›ÝÈØ\›Ý\Ù[™\Ù\™Y‰Ëˆ	Ô\ÜÈŽKŒÎY“Õ™Y\ÚYÛˆ˜Z[ØØ\™\ÝXÚÚ[™È
^XÚ]ØÛÜHÝX\™
K‰ËˆKˆNÂˆNÂˆË—×ÒSSÔ×Ö—Ô‘TÕÔ‘WÕ•UÔ‘TÔ•×ÈH

HOˆÂˆÛÛœÝ›ÙHHØÝ[Y[˜›ÙNÂˆÛÛœÝ[HØÝ[Y[™ØÝ[Y[[[Y[Âˆ™]\›ˆÂˆ\ÜÎˆ	ÍŽKŒMÉËˆ[ÙNˆÙ][ÙTØY™J
K›Ý]NˆÙ]›Ý]TØY™J
K”Ù\ÜÚ[Û”\ÙNˆÙ]\ÙTØY™J
Kˆ›Ý]P™Y›Ü™V‘[žNˆ


HOˆÈžHÂˆ™]\›ˆ\Ý˜[SÔÓ[ÙR[™Ù™”Û˜\ÚÝËœ›Ý]HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÙ[X[XÐœ˜Z[”™\ÝÜ™U\™Ù]ˆ


HOˆÈžHÂˆ™]\›ˆ˜[SÔÔÙ[X[XÐœ˜Z[Ë™Ù]™\ÝÜ™U\™Ù]ËŠ
HÏÈ˜[SÔÔÙ[X[XÐœ˜Z[Ë™Ù]Û˜\ÚÝËŠ
OËœ›Ý]HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆœ›ÝÜÙ\”Ý\™˜XÙT™\ÝÜ™U\™Ù]ˆ


HOˆÈžHÂˆ™]\›ˆÙ]”™\ÝÜ™U\™Ù]œ›ÛPœ›ÝÜÙ\”Ý\™˜XÙOËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆXÝX[œ›ÝÜÙ\”›Ý]PY\‘^]ˆÙ]›Ý]TØY™J
Kˆ™XÛÝ™\žQ˜[˜XÚÓZÙ[Nˆ


HOˆÈžHÂˆ™]\›ˆÙ]›Ý]TØY™J
HOOH	ÚÛYIÈ	‰ˆ
\Ý˜[SÔÓ[ÙR[™Ù™”Û˜\ÚÝËœ›Ý]HÏÈ	ÚÛYIÊHOOH	ÚÛYIÎÂˆBˆØ]ÚÂˆ™]\›ˆ˜[ÙNÂˆHJJ
KˆÙX“ÛÜ[›š[™Îˆ


HOˆÈžHÂˆ™]\›ˆH]ÙX“ÛÜ[›š[™ÎÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆÙX“ÛÜÝ\Ü[™Y›Ü’[[Y\œÚ]™Nˆ


HOˆÈžHÂˆ™]\›ˆH]ÙX“ÛÜÝ\Ü[™Y›Ü’[[Y\œÚ]™NÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ‘^]™XÛÝ™\žT[™[™Îˆ


HOˆÈžHÂˆ™]\›ˆH^‘^]™XÛÝ™\žT[™[™ÎÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆXÝ]™T™[™\]]Üš]Nˆ


HOˆÈžHÂˆ™]\›ˆÙ]˜[SÔÐXÝ]™T™[™\]]Üš]OËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ›ÙPÛ\ÜÙ\Îˆ›ÙOË˜Û\ÜÓ˜[YHÏÈ	ÉËˆ›ÙQ]\Ù]ˆÈ‹‹Š›ÙOË™]\Ù]ÏÈßJHKˆ[]\Ù]ˆÈ‹‹Š[Ë™]\Ù]ÏÈßJHKˆ\[™Õ]T]X\˜[[™Nˆ


HOˆÈžHÂˆ™]\›ˆÚ[™ÝË—×ÒSSÔ×ÑÓWÕTS‘×ÕUWÖ—Ô‘TÔ•×ÏËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ\Ý^]š[˜[^˜][Û”™\Üˆ


HOˆÈžHÂˆ™]\›ˆÚ[™ÝË—×ÒSSÔ×ÓTÕÖ—ÑVUÔ‘TÕÔ‘WÔ‘TÔ•×ÈÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
Kˆ˜[œÚ][Û]]Üš]T™\Üˆ


HOˆÈžHÂˆ™]\›ˆÚ[™ÝË—×ÒSSÔ×Ö—ÕS”ÒUSÓ—ÐUUÔ’UWÔ‘TÔ•×ÏËŠ
HÏÈ[ÂˆBˆØ]ÚÂˆ™]\›ˆ[ÂˆHJJ
KˆNÂˆNÂŸBžHÂˆ[œÝ[\ÜÍŽLMÖ•]XYÛ›ÜÝXÜÊ
NÂŸB˜Ø]ÚÈBžHÂˆÚ[™ÝË—×ÒSSÔ×Ô“Ò‘PÕÕ’QS×ÔÓÕTÑWÔ‘TÔ•×ÈH

HOˆ
Âˆ]]Üš]Nˆ	ÔTÔÍŽKŒMMV‹X]]Ü™YYš\œÝ\Ú[™ÛKY˜[˜XÚÉËˆY˜][[[Y\œÚ]™VŽˆÂˆÝÛ™\œÚ\ˆ	Ö”›Ú™XÝšY[Ô^X˜XÚÐ]]Üš]KUÙXÛÙXÜÉËˆ™\ÛÛ™\Žˆ	ÛÜ™\™YX]]Ü™YYÙ]Y[]^XÛÙXËYXÛÙKYš\œÝ][‹Y[žK\›ÞK[Û‹XÛÛ™š\›YY\™KYš\œÝYœ˜[YKY˜Z[\™IËˆ]]Ü™Y›ÛÝˆ	ËÝšY[ÜËÉËˆ˜[˜XÚÎˆ	ËÛYYXWÜ›ÞKÚ˜[[Ü×Ü›ÞWÙ[žK›\	ËˆÙ\\˜]RXY›Ø™Nˆ˜[ÙKˆÜÝ\’[[[XÛÙYœ˜[YPÛÛ[Z]ˆYKˆKˆÜ]X[[\›˜]SYØXÞNˆÂˆÝÛ™\œÚ\ˆ	ÛYØXÞK[XZ[‹ËRSšY[Ñ[[Y[	ËˆZYÜ˜]Y[•\Ô\ÜÎˆ˜[ÙKˆKˆÛØ˜[›ÞS[ÙNˆ˜[ÙKˆJNÂˆÚ[™ÝË—×ÒSSÔ×ÒÓQWÔ“Ò‘PÕ×Ô‘U’QU×ÐPÕSÓ—Ô‘TÔ•×ÈHÚ[™ÝË—×ÒSSÔ×ÒÓQWÔ“Ò‘PÕ×Ô‘U’QU×ÐPÕSÓ—Ô‘TÔ•×ÈÏÈ


HOˆ
ÂˆÛYT›Ú™XÝÔ™]šY]ÐØ[“X^[Z^™Nˆ˜[ÙKˆ›Ú™XÝÔÙXÝ[Û•šY[ÜÐØ[“X^[Z^™NˆYKˆÝX\™ˆ	ØØ[”›Ú™XÝšY[ÓX^[Z^™J›Ý]K][JIËˆJJNÂŸB˜Ø]ÚÈBžHÂˆÚ[™ÝË—×ÒSSÔ×ÔPÒÐQÑWÐÓPS“S‘TÔ×Ô‘TÔ•×ÈH

HOˆ
È›Ð˜ZÑš[\Ô[[YTÛXÞNˆYKÚ[™ÙYš[\Öš\[Z]YžQY˜][ˆ˜[ÙKÝX›Q›Ü[‘›Û\œÔ™\]Z\™YˆÉØ]Y[ÉË	ÝšY[ÜÉË	Ø›Þ\	Ë	ÙØ×ÚXÛÛœÉË	Ø\ÜÙ]ËÞ‹ÛYYXIË	Ø\ÜÙ]ËÞ‹Ü›Ú™XÝÉË	Ø\ÜÙ]ËÞ‹ÝZI×HJNÂŸB˜Ø]ÚÈB