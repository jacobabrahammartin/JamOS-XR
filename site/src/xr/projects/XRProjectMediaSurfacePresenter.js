import * as THREE from "three";
import { createGLTFLoader } from "../../gltf/createGLTFLoader.js";
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged, XR_INTERACTION_LAYER, } from "../../XRInteractionTargets.js";
import { XRProjectVideoMorphScaleController, } from "./XRProjectVideoMorphScaleController.js";
import { XRProjectVideoMorphControlPresenter } from "./XRProjectVideoMorphControlPresenter.js";
const MEDIA_TARGET_GROUP = "XR_PROJECTS_SECTION_MEDIA_SURFACE";
const MEDIA_SURFACE_HIT_PROXY_MATERIAL = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    colorWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
});
const CONTROL_BAR_MATERIAL = new THREE.MeshBasicMaterial({
    color: 0x06151c,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
    toneMapped: false,
});
const CONTROL_BUTTON_MATERIAL = new THREE.MeshBasicMaterial({
    color: 0x9eeaff,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
    toneMapped: false,
});
const XR_PROJECTS_VIDEO_CONTROLS_GLB_URL = "./assets/xr/projects/video-controls/video_control_player_root_pass69_205.glb";
const XR_PROJECTS_VIDEO_CONTROLS_ASSET_WIDTH = 1.342;
const XR_PROJECTS_VIDEO_CONTROLS_ASSET_HEIGHT = 0.132;
const XR_PROJECTS_VIDEO_CONTROLS_ASSET_MAX_Y = 0.066;
const XR_PROJECTS_VIDEO_CONTROLS_WIDTH_RATIO = 0.82;
const XR_PROJECTS_VIDEO_CONTROLS_HEIGHT_RATIO = 0.17;
const XR_PROJECTS_VIDEO_CONTROLS_SHOWN_CENTER_Y_RATIO = -0.355;
const XR_PROJECTS_VIDEO_CONTROLS_FADE_IN_SECONDS = 0.16;
const XR_PROJECTS_VIDEO_CONTROLS_FADE_OUT_SECONDS = 0.22;
const XR_PROJECTS_VIDEO_CONTROLS_CLOSE_PRESS_SECONDS = 0.14;
const XR_PROJECTS_VIDEO_CONTROLS_CLOSE_PRESS_SCALE = 0.92;
const XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_START_X = -0.199;
const XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_END_X = 0.362;
const XR_PROJECTS_VIDEO_CONTROLS_TRANSPORT_MIN_X = -0.671;
const XR_PROJECTS_VIDEO_CONTROLS_TRANSPORT_MAX_X = -0.498;
const XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_CENTER_X = 0.0955;
const XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_WIDTH = 0.613;
const XR_PROJECTS_VIDEO_CONTROLS_CLOSE_CENTER_X = 0.553;
const XR_PROJECTS_VIDEO_CONTROLS_CLOSE_WIDTH = 0.187;
const XR_PROJECTS_VIDEO_CONTROLS_CLOSE_CENTER_Y = 0.001;
const XR_PROJECTS_VIDEO_TIME_MAX_DISPLAY_SECONDS = 9 * 60 + 59;
const XR_PROJECTS_VIDEO_MAXIMIZED_SAFE_WORLD_WIDTH = 1.72;
const XR_PROJECTS_VIDEO_MAXIMIZED_SAFE_WORLD_HEIGHT = 0.97;
const XR_PROJECTS_VIDEO_MAXIMIZED_LOCAL_Z = 0.018;
const XR_PROJECTS_VIDEO_MAXIMIZE_DURATION_SECONDS = 0.50;
const XR_PROJECTS_VIDEO_APEX_MAX_SCALE_MULTIPLIER = 3;
const XR_PROJECTS_VIDEO_APEX_MAX_DURATION_SECONDS = 0.82;
const XR_PROJECTS_VIDEO_RESTORE_DURATION_SECONDS = 0.34;
const XR_PROJECTS_VIDEO_THEATER_BASE_MAX_BLEND = 0.35;
const XR_PROJECTS_VIDEO_THEATER_APEX_BLEND = 1;
const XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND = 0;
const XR_PROJECTS_VIDEO_PRESENTATION_EPSILON = 0.000001;
const XR_PROJECTS_VIDEO_TIME_SLOT_NAMES = [
    "Time_00_0_1",
    "Time_02_0_2",
    "Time_03_0_3",
    "Time_05_0_4",
    "Time_07_0_5",
    "Time_08_0_6",
];
const XR_PROJECTS_VIDEO_REQUIRED_VISUAL_NODE_NAMES = [
    "Shell",
    "Play_Button",
    "Pause_Button",
    "Progress_Track",
    "Progress_Knob",
    "Close_Button",
    "Time_Display_Root",
    ...XR_PROJECTS_VIDEO_TIME_SLOT_NAMES,
];
function assertXRProjectsVideoControlsPrototype(root) {
    const missing = XR_PROJECTS_VIDEO_REQUIRED_VISUAL_NODE_NAMES
        .filter((name) => !root.getObjectByName(name));
    for (let digit = 1; digit <= 9; digit += 1) {
        if (!root.getObjectByName(`Time_Digit_${digit}`))
            missing.push(`Time_Digit_${digit}`);
    }
    const close = root.getObjectByName("Close_Button");
    const closeMaterial = getSingleMeshMaterial(close);
    const correctedClose = !!close && (close.userData.jamosXRVideoCloseReplacementAuthority === "PASS69.205-corrected-close-only"
        || closeMaterial?.name === "Close_Button_FIXED_Unlit"
        || closeMaterial?.userData?.jamosXRVideoCloseReplacementAuthority === "PASS69.205-axis-corrected-fixed-close");
    if (!correctedClose)
        missing.push("Close_Button_FIXED_Unlit");
    if (missing.length > 0) {
        throw new Error(`XR Projects video-control asset contract failed; missing or stale nodes: ${missing.join(", ")}`);
    }
    root.userData.jamosXRProjectsVideoControlAssetContract = {
        authority: "PASS69.205-versioned-complete-visual-contract",
        correctedClose: true,
        dynamicDigits: "0-9",
        requiredNodeCount: XR_PROJECTS_VIDEO_REQUIRED_VISUAL_NODE_NAMES.length + 9,
    };
}
let XR_PROJECTS_VIDEO_CONTROLS_PROTOTYPE_PROMISE = null;
function loadXRProjectsVideoControlsPrototype() {
    if (!XR_PROJECTS_VIDEO_CONTROLS_PROTOTYPE_PROMISE) {
        XR_PROJECTS_VIDEO_CONTROLS_PROTOTYPE_PROMISE = createGLTFLoader()
            .loadAsync(XR_PROJECTS_VIDEO_CONTROLS_GLB_URL)
            .then((gltf) => {
            const named = gltf.scene.getObjectByName("Video_Control_Player_Root");
            const root = (named?.isObject3D ? named : gltf.scene);
            root.updateMatrixWorld(true);
            assertXRProjectsVideoControlsPrototype(root);
            return root;
        })
            .catch((error) => {
            XR_PROJECTS_VIDEO_CONTROLS_PROTOTYPE_PROMISE = null;
            throw error;
        });
    }
    return XR_PROJECTS_VIDEO_CONTROLS_PROTOTYPE_PROMISE;
}
function configureAuthoredControlMaterial(material) {
    const authoredTransparent = material.transparent === true || material.opacity < 0.999;
    material.transparent = authoredTransparent;
    material.depthTest = true;
    material.depthWrite = !authoredTransparent;
    material.depthFunc = THREE.LessEqualDepth;
    material.toneMapped = false;
    material.side = THREE.DoubleSide;
    material.userData.jamosXRProjectsVideoControlVisualMaterial = true;
    material.userData.jamosXRProjectsVideoControlAlphaAuthority = authoredTransparent
        ? "authored-transparent-depth-tested"
        : "authored-opaque-depth-tested-depth-writing";
    material.userData.jamosXRProjectsVideoControlFragmentClip = false;
    material.needsUpdate = true;
}
function getSingleMeshMaterial(object) {
    const mesh = object;
    if (!mesh?.isMesh)
        return null;
    const material = mesh.material;
    return Array.isArray(material) ? material[0] ?? null : material ?? null;
}
function encodeThreeDigitMediaClock(totalSeconds) {
    const safe = Math.min(XR_PROJECTS_VIDEO_TIME_MAX_DISPLAY_SECONDS, Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0)));
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return [minutes, Math.floor(seconds / 10), seconds % 10];
}
function instantiateXRProjectsVideoControlsVisual() {
    return loadXRProjectsVideoControlsPrototype().then((prototype) => {
        const root = prototype.clone(true);
        root.name = "XRProjectsVideoControlPlayerAuthoredVisual";
        root.visible = false;
        root.frustumCulled = false;
        root.userData.jamosXRInputActive = false;
        root.userData.ignoreXRRaycast = true;
        root.userData.jamosXRProjectsVideoControlVisual = true;
        root.userData.jamosXRProjectsVideoControlVisualAuthority = "PASS69.205-XRProjectMediaSurfacePresenter-versioned-visible-time-digits-corrected-close";
        const materials = [];
        root.traverse((object) => {
            object.userData.jamosXRInputActive = false;
            object.userData.ignoreXRRaycast = true;
            const mesh = object;
            if (!mesh.isMesh)
                return;
            mesh.frustumCulled = false;
            mesh.raycast = () => { };
            mesh.renderOrder = Math.max(725, mesh.renderOrder);
            const sourceMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const adopted = sourceMaterials.map((source) => {
                const cloned = source.clone();
                configureAuthoredControlMaterial(cloned);
                materials.push(cloned);
                return cloned;
            });
            mesh.material = Array.isArray(mesh.material) ? adopted : adopted[0];
            mesh.userData.jamosXRProjectsVideoControlFragmentClip = false;
        });
        const playButton = root.getObjectByName("Play_Button") ?? null;
        const pauseButton = root.getObjectByName("Pause_Button") ?? null;
        const progressKnob = root.getObjectByName("Progress_Knob") ?? null;
        const closeRoot = root.getObjectByName("Close_Root") ?? null;
        const closeButton = root.getObjectByName("Close_Button") ?? null;
        const timeDisplayRoot = root.getObjectByName("Time_Display_Root") ?? null;
        const digitLibraryRoot = root.getObjectByName("XR_Time_Digit_Library_Root") ?? null;
        const timeDigitSlots = XR_PROJECTS_VIDEO_TIME_SLOT_NAMES
            .map((name) => root.getObjectByName(name))
            .filter((object) => !!object?.isMesh);
        const timeDigitMaterials = new Array(10).fill(null);
        const zeroSlot = timeDigitSlots[0] ?? null;
        const digitOneMesh = root.getObjectByName("Time_Digit_1");
        timeDigitMaterials[0] = getSingleMeshMaterial(zeroSlot);
        for (let digit = 1; digit <= 9; digit += 1) {
            timeDigitMaterials[digit] = getSingleMeshMaterial(root.getObjectByName(`Time_Digit_${digit}`));
        }
        const timeDigitZeroGeometry = zeroSlot?.geometry ?? null;
        const timeDigitNonZeroGeometry = digitOneMesh?.geometry ?? null;
        if (digitLibraryRoot)
            digitLibraryRoot.removeFromParent();
        const completeTimeDisplay = timeDigitSlots.length === XR_PROJECTS_VIDEO_TIME_SLOT_NAMES.length
            && !!timeDigitZeroGeometry
            && !!timeDigitNonZeroGeometry
            && timeDigitMaterials.every(Boolean);
        if (!completeTimeDisplay) {
            throw new Error("XR Projects video-control digit library was incomplete after GLB adoption.");
        }
        for (const name of ["Controls_Root", "Transport_Root", "Progress_Root", "Close_Root", "Time_Display_Root"]) {
            const object = root.getObjectByName(name);
            if (object)
                object.visible = true;
        }
        if (timeDisplayRoot) {
            timeDisplayRoot.visible = true;
            timeDisplayRoot.userData.jamosXRProjectsMediaTimeDisplayAuthority = "PASS69.205-snapshot-second-revision-duration-left-current-right";
        }
        if (playButton)
            playButton.visible = true;
        if (pauseButton)
            pauseButton.visible = false;
        if (progressKnob)
            progressKnob.visible = true;
        if (closeButton)
            closeButton.visible = true;
        if (closeButton) {
            closeButton.userData.jamosXRProjectsMediaCorrectedCloseVisual = true;
            closeButton.userData.jamosXRProjectsMediaCorrectedCloseAuthority = "PASS69.205-versioned-axis-corrected-close-replacement";
        }
        // Nomad exported the close artwork with baked coordinates. Give it a
        // stable local X pivot now so the future close interaction can press in
        // place without translating toward the asset origin.
        if (closeRoot && closeButton) {
            closeRoot.position.x += XR_PROJECTS_VIDEO_CONTROLS_CLOSE_CENTER_X;
            closeButton.position.x -= XR_PROJECTS_VIDEO_CONTROLS_CLOSE_CENTER_X;
        }
        return {
            root,
            materials,
            playButton,
            pauseButton,
            progressKnob,
            closeRoot,
            closeButton,
            timeDisplayRoot,
            timeDigitSlots,
            timeDigitMaterials,
            timeDigitZeroGeometry,
            timeDigitNonZeroGeometry,
            lastTimeDigits: [-1, -1, -1, -1, -1, -1],
            scale: 1,
            shownY: 0,
            hiddenY: 0,
            videoBottomY: 0,
            lastProgress: -1,
        };
    });
}
function disposeAuthoredControlsVisual(visual) {
    if (!visual)
        return;
    try {
        visual.root.parent?.remove(visual.root);
    }
    catch { }
    for (const material of visual.materials) {
        try {
            material.dispose();
        }
        catch { }
    }
    visual.materials.length = 0;
}
function formatMediaClock(totalSeconds) {
    const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const seconds = safe % 60;
    if (hours > 0)
        return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
function moveTowards(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta)
        return target;
    return current + Math.sign(target - current) * maxDelta;
}
/** PASS69.190 — slightly higher elevator endpoint while retaining the poster top-edge lock. */
export const XR_PROJECTS_MEDIA_ELEVATOR_COLLAPSED_SCALE = 0.60;
const PROJECTS_MEDIA_FALLBACK_COLLAPSED_Y_LIFT = 0.36;
const PROJECTS_MEDIA_SPOTLIGHT_ENTRY_DURATION_SECONDS = 0.36;
const PROJECTS_MEDIA_CARD_SURFACE_Z_EPSILON = 0.0025;
const XR_PROJECTS_MEDIA_DEFAULT_FRONT_OFFSET = 0.020;
function clamp01(value) {
    return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}
function easeInOutCubic(t) {
    const v = clamp01(t);
    return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
}
function hermiteComponent(start, end, startVelocity, endVelocity, durationSeconds, progress) {
    const t = clamp01(progress);
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const duration = Math.max(0.0001, durationSeconds);
    return h00 * start
        + h10 * duration * startVelocity
        + h01 * end
        + h11 * duration * endVelocity;
}
function setHermiteScale(target, start, end, startVelocity, endVelocity, durationSeconds, progress) {
    target.set(hermiteComponent(start.x, end.x, startVelocity.x, endVelocity.x, durationSeconds, progress), hermiteComponent(start.y, end.y, startVelocity.y, endVelocity.y, durationSeconds, progress), hermiteComponent(start.z, end.z, startVelocity.z, endVelocity.z, durationSeconds, progress));
    return target;
}
function resolveContinuousSeamVelocity(start, middle, end, firstDuration, secondDuration, target = new THREE.Vector3()) {
    const resolveAxis = (a, b, c) => {
        const incoming = (b - a) / Math.max(0.0001, firstDuration);
        const outgoing = (c - b) / Math.max(0.0001, secondDuration);
        if (incoming === 0 || outgoing === 0 || Math.sign(incoming) !== Math.sign(outgoing))
            return 0;
        // The smaller adjacent average velocity is safe for both Hermite segments,
        // prevents overshoot, and removes the zero-velocity stop at the stage seam.
        return Math.sign(incoming) * Math.min(Math.abs(incoming), Math.abs(outgoing)) * 1.15;
    };
    return target.set(resolveAxis(start.x, middle.x, end.x), resolveAxis(start.y, middle.y, end.y), resolveAxis(start.z, middle.z, end.z));
}
function captureLocalPose(object) {
    return {
        position: object.position.clone(),
        quaternion: object.quaternion.clone(),
        scale: object.scale.clone(),
    };
}
function applyLocalPose(object, pose) {
    object.position.copy(pose.position);
    object.quaternion.copy(pose.quaternion);
    object.scale.copy(pose.scale);
}
function composePoseMatrix(pose, target = new THREE.Matrix4()) {
    return target.compose(pose.position, pose.quaternion, pose.scale);
}
function decomposePoseMatrix(matrix) {
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    matrix.decompose(position, quaternion, scale);
    return { position, quaternion, scale };
}
function dispatchProjectVideoPresentationLifecycle(type, detail) {
    try {
        window.dispatchEvent(new CustomEvent(type, {
            detail: { ...detail, xrOnly: true, authority: "XRProjectMediaSurfacePresenter" },
        }));
    }
    catch { }
}
function computeLocalBox(object, relativeTo) {
    if (!object || !relativeTo)
        return null;
    object.updateWorldMatrix(true, true);
    relativeTo.updateWorldMatrix(true, false);
    const worldBox = new THREE.Box3().setFromObject(object);
    if (worldBox.isEmpty())
        return null;
    const inverse = new THREE.Matrix4().copy(relativeTo.matrixWorld).invert();
    const localBox = new THREE.Box3();
    const corner = new THREE.Vector3();
    for (const x of [worldBox.min.x, worldBox.max.x]) {
        for (const y of [worldBox.min.y, worldBox.max.y]) {
            for (const z of [worldBox.min.z, worldBox.max.z]) {
                localBox.expandByPoint(corner.set(x, y, z).applyMatrix4(inverse));
            }
        }
    }
    return localBox.isEmpty() ? null : localBox;
}
function findGlassBody(root) {
    if (!root)
        return null;
    let found = null;
    root.traverse((object) => {
        if (found)
            return;
        const name = String(object.name || '');
        if (/glass_backing_rounded_ROOT__GlassBody/i.test(name) || /BakedFrontGlassDecal/i.test(name))
            found = object;
    });
    return found;
}
function replacePlaneGeometry(mesh, width, height) {
    try {
        mesh.geometry?.dispose?.();
    }
    catch { }
    mesh.geometry = new THREE.PlaneGeometry(Math.max(0.05, width), Math.max(0.05, height));
}
function reconfigureControlsRoot(root, width, height) {
    const bar = root.children.find((child) => /HoverControlBar/.test(child.name));
    if (bar) {
        replacePlaneGeometry(bar, width * 0.82, Math.max(0.075, height * 0.17));
        bar.position.set(0, -height * 0.355, 0.018);
    }
    const buttons = root.children.filter((child) => /PeekBack|PlayPause|PeekForward/.test(child.name));
    const xs = [-width * 0.16, 0, width * 0.16];
    for (let i = 0; i < buttons.length; i++) {
        replacePlaneGeometry(buttons[i], Math.max(0.07, width * 0.055), Math.max(0.04, height * 0.065));
        buttons[i].position.set(xs[i] ?? 0, -height * 0.405, 0.024);
    }
    const track = root.children.find((child) => /ProgressTrackHit/.test(child.name));
    const fill = root.children.find((child) => /ProgressFill/.test(child.name));
    const thumb = root.children.find((child) => /ProgressThumb/.test(child.name));
    const trackWidth = Math.max(0.18, width * 0.58);
    const trackHeight = Math.max(0.018, height * 0.025);
    if (track) {
        replacePlaneGeometry(track, trackWidth, Math.max(0.04, height * 0.055));
        track.position.set(0, -height * 0.315, 0.024);
        track.userData.jamosXRProjectsMediaProgressTrackWidth = trackWidth;
    }
    if (fill) {
        replacePlaneGeometry(fill, trackWidth, trackHeight);
        fill.position.set(-trackWidth * 0.5, -height * 0.315, 0.027);
        fill.scale.x = 0;
    }
    if (thumb) {
        replacePlaneGeometry(thumb, Math.max(0.025, height * 0.035), Math.max(0.035, height * 0.05));
        thumb.position.set(-trackWidth * 0.5, -height * 0.315, 0.029);
    }
}
function resolveAuthoredControlsScale(width, height) {
    return Math.max(0.0001, Math.min(Math.max(0.05, width) * XR_PROJECTS_VIDEO_CONTROLS_WIDTH_RATIO / XR_PROJECTS_VIDEO_CONTROLS_ASSET_WIDTH, Math.max(0.05, height) * XR_PROJECTS_VIDEO_CONTROLS_HEIGHT_RATIO / XR_PROJECTS_VIDEO_CONTROLS_ASSET_HEIGHT));
}
function reconfigureAuthoredControlProxies(root, width, height) {
    const scale = resolveAuthoredControlsScale(width, height);
    const centerY = height * XR_PROJECTS_VIDEO_CONTROLS_SHOWN_CENTER_Y_RATIO;
    const transportWidth = (XR_PROJECTS_VIDEO_CONTROLS_TRANSPORT_MAX_X - XR_PROJECTS_VIDEO_CONTROLS_TRANSPORT_MIN_X) * scale;
    const transportCellWidth = transportWidth / 3;
    const transportHitHeight = Math.max(0.045, XR_PROJECTS_VIDEO_CONTROLS_ASSET_HEIGHT * scale * 0.82);
    const roles = ["peek-back", "play-pause", "peek-forward"];
    for (let index = 0; index < roles.length; index++) {
        const role = roles[index];
        const button = root.children.find((child) => child.userData.jamosXRProjectsMediaControlRole === role);
        if (!button)
            continue;
        replacePlaneGeometry(button, Math.max(0.032, transportCellWidth), transportHitHeight);
        button.position.set((XR_PROJECTS_VIDEO_CONTROLS_TRANSPORT_MIN_X + (index + 0.5) * ((XR_PROJECTS_VIDEO_CONTROLS_TRANSPORT_MAX_X - XR_PROJECTS_VIDEO_CONTROLS_TRANSPORT_MIN_X) / 3)) * scale, centerY + XR_PROJECTS_VIDEO_CONTROLS_CLOSE_CENTER_Y * scale, 0.036);
    }
    const track = root.children.find((child) => child.userData.jamosXRProjectsMediaControlRole === "progress-seek");
    const fill = root.children.find((child) => /ProgressFill/.test(child.name));
    const thumb = root.children.find((child) => /ProgressThumb/.test(child.name));
    const trackWidth = XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_WIDTH * scale;
    if (track) {
        replacePlaneGeometry(track, trackWidth, Math.max(0.045, XR_PROJECTS_VIDEO_CONTROLS_ASSET_HEIGHT * scale * 0.68));
        track.position.set(XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_CENTER_X * scale, centerY, 0.036);
        track.userData.jamosXRProjectsMediaProgressTrackWidth = trackWidth;
    }
    if (fill) {
        replacePlaneGeometry(fill, trackWidth, Math.max(0.012, XR_PROJECTS_VIDEO_CONTROLS_ASSET_HEIGHT * scale * 0.1));
        fill.position.set((XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_CENTER_X - XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_WIDTH * 0.5) * scale, centerY, 0.037);
        fill.scale.x = 0;
    }
    if (thumb) {
        replacePlaneGeometry(thumb, Math.max(0.022, 0.08 * scale), Math.max(0.028, 0.08 * scale));
        thumb.position.set(XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_START_X * scale, centerY, 0.038);
    }
    const close = root.children.find((child) => child.userData.jamosXRProjectsMediaControlRole === "close-ready");
    if (close) {
        replacePlaneGeometry(close, Math.max(0.055, XR_PROJECTS_VIDEO_CONTROLS_CLOSE_WIDTH * scale), Math.max(0.04, XR_PROJECTS_VIDEO_CONTROLS_ASSET_HEIGHT * scale * 0.58));
        close.position.set(XR_PROJECTS_VIDEO_CONTROLS_CLOSE_CENTER_X * scale, centerY + XR_PROJECTS_VIDEO_CONTROLS_CLOSE_CENTER_Y * scale, 0.036);
    }
    return scale;
}
function makePrimitiveControlsProxyOnly(root) {
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh)
            return;
        const material = mesh.material;
        const materials = Array.isArray(material) ? material : material ? [material] : [];
        for (const entry of materials) {
            entry.visible = false;
            entry.depthWrite = false;
        }
        mesh.userData.jamosXRProjectsMediaPrimitiveProxyOnly = true;
    });
}
function resolvePosterAspect(texture, declaredAspect) {
    const image = texture?.image;
    const width = finite(image?.videoWidth ?? image?.naturalWidth ?? image?.width, 0);
    const height = finite(image?.videoHeight ?? image?.naturalHeight ?? image?.height, 0);
    if (width > 0 && height > 0)
        return Math.max(0.1, width / height);
    return Math.max(0.1, finite(declaredAspect, 16 / 9));
}
function fitAspectWithin(maxWidth, maxHeight, aspect) {
    const safeWidth = Math.max(0.05, finite(maxWidth, 0.05));
    const safeHeight = Math.max(0.05, finite(maxHeight, 0.05));
    const safeAspect = Math.max(0.1, finite(aspect, 16 / 9));
    let width = safeWidth;
    let height = width / safeAspect;
    if (height > safeHeight) {
        height = safeHeight;
        width = height * safeAspect;
    }
    return { width, height };
}
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function finite(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
}
function getPlaneSize(mediaSurface) {
    const params = mediaSurface.geometry?.parameters;
    return {
        width: finite(params?.width, finite(mediaSurface.userData?.jamosXRProjectsPosterScreenWidth, 1.5)),
        height: finite(params?.height, finite(mediaSurface.userData?.jamosXRProjectsPosterScreenHeight, 0.85)),
    };
}
function enforceProjectVideoDepthOcclusion(mediaSurface) {
    const material = mediaSurface.material;
    const materials = Array.isArray(material) ? material : material ? [material] : [];
    for (const entry of materials) {
        entry.depthTest = true;
        entry.depthWrite = true;
        entry.depthFunc = THREE.LessEqualDepth;
        entry.userData.jamosXRProjectsVideoDepthOcclusionAuthority =
            'PASS69.326-rounded-visible-pixels-depth-read-write';
        // depthTest/depthWrite/depthFunc are render state only; no program
        // invalidation is required for this occlusion normalization.
    }
    mediaSurface.userData.jamosXRProjectsVideoDepthOcclusionAuthority =
        'PASS69.326-rounded-visible-pixels-depth-read-write';
    return materials.length;
}
function makeMediaHitProxy(mediaSurface, cardIndex) {
    const { width, height } = getPlaneSize(mediaSurface);
    const proxy = new THREE.Mesh(new THREE.PlaneGeometry(width, height), MEDIA_SURFACE_HIT_PROXY_MATERIAL.clone());
    proxy.name = `XRProjectPosterVideoScreenExactHitProxy_${cardIndex}`;
    proxy.visible = true;
    proxy.frustumCulled = false;
    proxy.renderOrder = Math.max(600, mediaSurface.renderOrder + 30);
    proxy.position.set(0, 0, 0.012);
    proxy.layers.set(XR_INTERACTION_LAYER);
    proxy.userData.jamosXRInputActive = true;
    proxy.userData.ignoreXRRaycast = false;
    proxy.userData.jamosXRProjectsPosterVideoExactHitProxy = true;
    proxy.userData.jamosXRProjectsPosterVideoExactHitProxyAuthority = "PASS69.120-XRProjectMediaSurfacePresenter-exact-screen-proxy";
    proxy.userData.jamosXRProjectsPosterVideoExactHitProxySize = {
        width: Number(width.toFixed(4)),
        height: Number(height.toFixed(4)),
    };
    return proxy;
}
function makeControlsRoot(mediaSurface, cardIndex) {
    const root = new THREE.Group();
    root.name = `XRProjectMediaSurfaceHoverControls_${cardIndex}`;
    root.visible = false;
    root.userData.jamosXRInputActive = false;
    root.userData.ignoreXRRaycast = true;
    root.userData.jamosXRProjectsMediaHoverControls = true;
    root.userData.jamosXRProjectsMediaHoverControlsAuthority = "PASS69.150-XRProjectMediaSurfacePresenter-combined-hover-envelope";
    const { width, height } = getPlaneSize(mediaSurface);
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.82, Math.max(0.075, height * 0.17)), CONTROL_BAR_MATERIAL.clone());
    bar.name = `XRProjectMediaSurfaceHoverControlBar_${cardIndex}`;
    bar.position.set(0, -height * 0.355, 0.018);
    bar.renderOrder = Math.max(500, mediaSurface.renderOrder + 20);
    bar.userData.jamosXRInputActive = false;
    bar.userData.ignoreXRRaycast = true;
    root.add(bar);
    const makeButton = (x, name, role) => {
        const button = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.07, width * 0.055), Math.max(0.04, height * 0.065)), CONTROL_BUTTON_MATERIAL.clone());
        button.name = name;
        button.position.set(x, -height * 0.405, 0.024);
        button.renderOrder = bar.renderOrder + 2;
        button.layers.set(XR_INTERACTION_LAYER);
        button.userData.jamosXRInputActive = false;
        button.userData.ignoreXRRaycast = true;
        button.userData.jamosXRProjectsMediaControlRole = role;
        button.userData.jamosXRProjectsMediaControlAuthority = "PASS69.150-direct-typed-media-command";
        root.add(button);
        return button;
    };
    makeButton(-width * 0.16, `XRProjectMediaSurfacePeekBack_${cardIndex}`, "peek-back");
    makeButton(0, `XRProjectMediaSurfacePlayPause_${cardIndex}`, "play-pause");
    makeButton(width * 0.16, `XRProjectMediaSurfacePeekForward_${cardIndex}`, "peek-forward");
    const closeReady = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.07, width * 0.11), Math.max(0.04, height * 0.065)), CONTROL_BUTTON_MATERIAL.clone());
    closeReady.name = `XRProjectMediaSurfaceCloseReady_${cardIndex}`;
    closeReady.position.set(width * 0.34, -height * 0.355, 0.024);
    closeReady.renderOrder = bar.renderOrder + 2;
    closeReady.layers.set(XR_INTERACTION_LAYER);
    closeReady.userData.jamosXRInputActive = false;
    closeReady.userData.ignoreXRRaycast = true;
    closeReady.userData.jamosXRProjectsMediaControlRole = "close-ready";
    closeReady.userData.jamosXRProjectsMediaControlAuthority = "PASS69.342-close-as-maximized-return-default-default-invisible-inert";
    closeReady.material.opacity = 0;
    closeReady.material.colorWrite = false;
    root.add(closeReady);
    const trackWidth = Math.max(0.18, width * 0.58);
    const trackHeight = Math.max(0.018, height * 0.025);
    const progressTrack = new THREE.Mesh(new THREE.PlaneGeometry(trackWidth, Math.max(0.04, height * 0.055)), new THREE.MeshBasicMaterial({
        color: 0x163a47,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        depthTest: true,
        depthFunc: THREE.LessEqualDepth,
        toneMapped: false,
        side: THREE.DoubleSide,
    }));
    progressTrack.name = `XRProjectMediaSurfaceProgressTrackHit_${cardIndex}`;
    progressTrack.position.set(0, -height * 0.315, 0.024);
    progressTrack.renderOrder = bar.renderOrder + 2;
    progressTrack.layers.set(XR_INTERACTION_LAYER);
    progressTrack.userData.jamosXRInputActive = false;
    progressTrack.userData.ignoreXRRaycast = true;
    progressTrack.userData.jamosXRProjectsMediaControlRole = "progress-seek";
    progressTrack.userData.jamosXRProjectsMediaControlAuthority = "PASS69.150-progress-seek-exact-target";
    progressTrack.userData.jamosXRProjectsMediaProgressTrackWidth = trackWidth;
    root.add(progressTrack);
    const progressFill = new THREE.Mesh(new THREE.PlaneGeometry(trackWidth, trackHeight), CONTROL_BUTTON_MATERIAL.clone());
    progressFill.name = `XRProjectMediaSurfaceProgressFill_${cardIndex}`;
    progressFill.position.set(-trackWidth * 0.5, -height * 0.315, 0.027);
    progressFill.scale.x = 0;
    progressFill.renderOrder = progressTrack.renderOrder + 1;
    progressFill.userData.jamosXRInputActive = false;
    progressFill.userData.ignoreXRRaycast = true;
    root.add(progressFill);
    const progressThumb = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.025, height * 0.035), Math.max(0.035, height * 0.05)), CONTROL_BUTTON_MATERIAL.clone());
    progressThumb.name = `XRProjectMediaSurfaceProgressThumb_${cardIndex}`;
    progressThumb.position.set(-trackWidth * 0.5, -height * 0.315, 0.029);
    progressThumb.renderOrder = progressTrack.renderOrder + 2;
    progressThumb.userData.jamosXRInputActive = false;
    progressThumb.userData.ignoreXRRaycast = true;
    root.add(progressThumb);
    return { root, progressTrack, progressFill, progressThumb };
}
export class XRProjectMediaSurfacePresenter {
    id;
    options;
    bound = null;
    boundKey = "";
    hoverRecords = new Map();
    hoverReconcileQueued = false;
    mediaSurfaceHovered = false;
    hoveredMediaControl = null;
    pressedMediaControl = null;
    lastSnapshot = null;
    composedTargetPosition = new THREE.Vector3();
    composedTargetScale = new THREE.Vector3();
    composedTargetQuaternion = new THREE.Quaternion();
    authoredControlsGeneration = 0;
    videoMorphScaleController;
    ownsVideoMorphScaleController;
    unsubscribeVideoMorphScaleController;
    videoMorphSnapshot = null;
    presentationMatrix = new THREE.Matrix4();
    presentationInverseMatrix = new THREE.Matrix4();
    constructor(options = {}) {
        this.options = options;
        this.id = options.id ?? "XRProjectMediaSurfacePresenter";
        this.ownsVideoMorphScaleController = !options.videoMorphScaleController;
        this.videoMorphScaleController = options.videoMorphScaleController ?? new XRProjectVideoMorphScaleController();
        this.unsubscribeVideoMorphScaleController = this.videoMorphScaleController.subscribe((snapshot) => {
            this.handleVideoMorphScaleSnapshot(snapshot);
        });
    }
    applyDefaultParentPose(pose) {
        const bound = this.bound;
        if (!bound)
            return;
        const media = bound.mediaSurface;
        media.position.copy(pose.position);
        media.quaternion.copy(pose.quaternion);
        media.scale.copy(pose.scale);
    }
    /**
     * PASS69.409 — the embedded Projects poster/video now inherits the card's
     * finite whole-card scale naturally. The rail still supplies the applied
     * host-card multiplier so an in-flight Return Default transition can retarget
     * its endpoint if the card scale changes while the video is under the external
     * ProjectScreenAnchor. No reciprocal media-scale writer remains.
     */
    presentHostCardScaleMultiplier(cardIndex, multiplier, reason = "host-card-scale") {
        const bound = this.bound;
        if (!bound || bound.cardIndex !== cardIndex)
            return false;
        const next = Math.max(0.001, Number(multiplier) || 1);
        const previous = Math.max(0.001, Number(bound.hostCardScaleMultiplier) || 1);
        if (Math.abs(previous - next) <= 0.000001)
            return false;
        bound.hostCardScaleMultiplier = next;
        bound.mediaSurface.userData.jamosXRProjectsHostCardScaleInheritance = {
            multiplier: Number(next.toFixed(6)),
            reason,
            authority: "PASS69.409-XRProjectMediaSurfacePresenter",
            policy: "embedded-poster-video-inherits-whole-card-scale-naturally",
        };
        const phase = this.videoMorphSnapshot?.phase ?? "default";
        if (bound.mediaSurface.parent === bound.originalParent && phase === "default" && !bound.presentationActive) {
            this.applyComposedPose();
            return true;
        }
        // A Return-Default transition can coexist with a card-scale transition.
        // Retarget only the endpoint matrix; do not restart either finite motion.
        if (bound.presentationActive && bound.presentationTargetMode === "default") {
            bound.presentationTargetPose = this.resolveDefaultPresentationPoseInCurrentParent();
            return true;
        }
        // While video is externally maximized, the ProjectScreenAnchor already
        // owns its world dimensions, so card-scale changes intentionally do no
        // media transform work.
        return false;
    }
    publishTheaterAtmosphereBlend(blend, generation, reason) {
        const safeBlend = clamp01(blend);
        const targetBlend = clamp01(this.bound?.theaterBlendTarget ?? safeBlend);
        this.options.presentTheaterAtmosphereBlend?.(safeBlend, targetBlend, generation, reason);
        if (this.bound) {
            this.bound.theaterBlend = safeBlend;
            this.bound.mediaSurface.userData.jamosXRProjectTheaterAtmosphereBlend = Number(safeBlend.toFixed(5));
        }
    }
    handleVideoMorphScaleSnapshot(snapshot) {
        this.videoMorphSnapshot = snapshot;
        this.bound?.videoMorphControl?.presentSnapshot(snapshot, snapshot.reason);
        this.syncMaximizedVideoControlCohort(snapshot.reason);
        if (!this.bound || snapshot.stage !== "transition-requested")
            return;
        if (snapshot.phase === "maximizing")
            this.beginVideoMaximizeTransition(snapshot);
        else if (snapshot.phase === "restoring-default")
            this.beginVideoDefaultTransition(snapshot);
    }
    isVideoMaximizedControlMode() {
        const phase = this.videoMorphSnapshot?.phase ?? "default";
        return phase === "maximizing"
            || phase === "apex-maximizing"
            || phase === "maximized";
    }
    syncMaximizedVideoControlCohort(reason) {
        const bound = this.bound;
        if (!bound)
            return;
        const maximizedControls = this.isVideoMaximizedControlMode();
        const closeProxy = bound.controlBindings
            .find((entry) => entry.role === "close-ready")
            ?.button ?? null;
        if (closeProxy) {
            closeProxy.visible = true;
            closeProxy.userData.jamosXRInputActive = maximizedControls;
            closeProxy.userData.ignoreXRRaycast = !maximizedControls;
            closeProxy.userData.jamosXRProjectsMediaCloseScaleMode = maximizedControls
                ? "maximized-return-default-enabled"
                : "default-invisible-inert";
            notifyXRInteractionTargetStateChanged(closeProxy, `${reason}:close-as-return-default-${maximizedControls ? "enabled" : "disabled"}`);
        }
        const visual = bound.authoredControls;
        if (visual) {
            if (visual.closeButton)
                visual.closeButton.visible = maximizedControls;
            if (visual.closeRoot) {
                visual.closeRoot.visible = maximizedControls;
                visual.closeRoot.userData.jamosXRProjectsMediaCloseScaleMode = maximizedControls
                    ? "visible-return-default"
                    : "hidden-at-default";
            }
            visual.root.userData.jamosXRProjectsMediaControlCohortMode = maximizedControls
                ? "maximized-static-visible"
                : "default-hover-envelope";
            this.updateAuthoredControlsEnvelopeVisual();
        }
        bound.mediaSurface.userData.jamosXRProjectsMediaCloseControlMode = maximizedControls
            ? "secondary-return-default"
            : "invisible-inert";
    }
    beginVideoMaximizeTransition(snapshot) {
        const bound = this.bound;
        const anchor = this.options.getMaximizedPresentationAnchor?.() ?? null;
        if (!bound
            || !bound.active
            || bound.entryActive
            || bound.elevatorProgress > XR_PROJECTS_VIDEO_PRESENTATION_EPSILON
            || !anchor
            || !bound.mediaSurface.parent) {
            this.videoMorphScaleController.rejectTransition(snapshot.transitionGeneration, `${snapshot.reason}:maximize-presentation-ineligible`);
            dispatchProjectVideoPresentationLifecycle("project-video-presentation-rejected", {
                requestedMode: "maximized",
                generation: snapshot.transitionGeneration,
                reason: `${snapshot.reason}:maximize-presentation-ineligible`,
            });
            return;
        }
        const media = bound.mediaSurface;
        media.updateWorldMatrix(true, false);
        anchor.updateWorldMatrix(true, false);
        anchor.attach(media);
        bound.presentationAnchor = anchor;
        bound.presentationStartPose = captureLocalPose(media);
        bound.presentationTargetPose = this.resolveMaximizedPresentationPose(anchor);
        const apexTargetPose = this.resolveApexMaximizedPresentationPose(bound.presentationTargetPose);
        bound.presentationStartScaleVelocity.set(0, 0, 0);
        resolveContinuousSeamVelocity(bound.presentationStartPose.scale, bound.presentationTargetPose.scale, apexTargetPose.scale, XR_PROJECTS_VIDEO_MAXIMIZE_DURATION_SECONDS, XR_PROJECTS_VIDEO_APEX_MAX_DURATION_SECONDS, bound.presentationTargetScaleVelocity);
        bound.presentationElapsed = 0;
        bound.presentationDuration = XR_PROJECTS_VIDEO_MAXIMIZE_DURATION_SECONDS;
        bound.presentationActive = true;
        bound.presentationGeneration = snapshot.transitionGeneration;
        bound.presentationTargetMode = "maximized-base";
        bound.theaterBlendStart = bound.theaterBlend;
        bound.theaterBlendTarget = XR_PROJECTS_VIDEO_THEATER_BASE_MAX_BLEND;
        this.publishTheaterAtmosphereBlend(bound.theaterBlend, snapshot.transitionGeneration, `${snapshot.reason}:theater-maximize-start`);
        media.userData.jamosXRProjectVideoPresentationTransition = {
            authority: "PASS69.321-XRProjectMediaSurfacePresenter",
            phase: "maximizing",
            generation: snapshot.transitionGeneration,
            anchor: anchor.name || "ProjectScreenAnchor",
            durationSeconds: bound.presentationDuration,
            playbackContinuity: "texture-element-and-current-time-untouched",
        };
        bound.videoMorphControl?.syncMediaGeometry("maximize-transition-start");
        this.options.requestFiniteFrameWork?.("xr-project-video-maximize-transition-start");
    }
    beginVideoDefaultTransition(snapshot) {
        const bound = this.bound;
        if (!bound || !bound.mediaSurface.parent) {
            this.videoMorphScaleController.rejectTransition(snapshot.transitionGeneration, `${snapshot.reason}:default-presentation-unbound`);
            dispatchProjectVideoPresentationLifecycle("project-video-presentation-rejected", {
                requestedMode: "default",
                generation: snapshot.transitionGeneration,
                reason: `${snapshot.reason}:default-presentation-unbound`,
            });
            return;
        }
        if (bound.mediaSurface.parent === bound.originalParent && !bound.presentationActive) {
            this.applyDefaultParentPose(bound.expandedPose);
            bound.presentationTargetMode = "default";
            bound.presentationGeneration = snapshot.transitionGeneration;
            bound.videoMorphControl?.syncMediaGeometry("default-already-committed");
            bound.theaterBlendStart = XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND;
            bound.theaterBlendTarget = XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND;
            this.publishTheaterAtmosphereBlend(XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND, snapshot.transitionGeneration, `${snapshot.reason}:theater-default-already-committed`);
            const committed = this.videoMorphScaleController.commitDefault(snapshot.transitionGeneration, `${snapshot.reason}:already-at-default-overlay-pose`);
            if (committed) {
                dispatchProjectVideoPresentationLifecycle("project-video-default-committed", {
                    generation: snapshot.transitionGeneration,
                    bindingRevision: snapshot.spotlightBindingRevision,
                    reason: `${snapshot.reason}:already-at-default-overlay-pose`,
                });
            }
            this.refreshVideoMorphEligibility(`${snapshot.reason}:already-default`);
            return;
        }
        bound.presentationStartPose = captureLocalPose(bound.mediaSurface);
        bound.presentationTargetPose = this.resolveDefaultPresentationPoseInCurrentParent();
        bound.presentationStartScaleVelocity.set(0, 0, 0);
        bound.presentationTargetScaleVelocity.set(0, 0, 0);
        bound.presentationElapsed = 0;
        bound.presentationDuration = XR_PROJECTS_VIDEO_RESTORE_DURATION_SECONDS;
        bound.presentationActive = true;
        bound.presentationGeneration = snapshot.transitionGeneration;
        bound.presentationTargetMode = "default";
        bound.theaterBlendStart = bound.theaterBlend;
        bound.theaterBlendTarget = XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND;
        this.publishTheaterAtmosphereBlend(bound.theaterBlend, snapshot.transitionGeneration, `${snapshot.reason}:theater-default-start`);
        bound.mediaSurface.userData.jamosXRProjectVideoPresentationTransition = {
            authority: "PASS69.321-XRProjectMediaSurfacePresenter",
            phase: "restoring-default",
            generation: snapshot.transitionGeneration,
            durationSeconds: bound.presentationDuration,
            destination: "exact-defaultSpotlightOverlayPose",
            playbackContinuity: "texture-element-and-current-time-untouched",
        };
        bound.videoMorphControl?.syncMediaGeometry("default-transition-start");
        this.options.requestFiniteFrameWork?.("xr-project-video-default-transition-start");
    }
    resolveMaximizedPresentationPose(anchor) {
        if (!this.bound)
            return { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1) };
        const plane = getPlaneSize(this.bound.mediaSurface);
        const fitted = fitAspectWithin(XR_PROJECTS_VIDEO_MAXIMIZED_SAFE_WORLD_WIDTH, XR_PROJECTS_VIDEO_MAXIMIZED_SAFE_WORLD_HEIGHT, Math.max(0.1, this.bound.posterAspect));
        const anchorWorldScale = anchor.getWorldScale(new THREE.Vector3());
        const localWidth = fitted.width / Math.max(0.0001, Math.abs(anchorWorldScale.x));
        const localHeight = fitted.height / Math.max(0.0001, Math.abs(anchorWorldScale.y));
        return {
            position: new THREE.Vector3(0, 0, XR_PROJECTS_VIDEO_MAXIMIZED_LOCAL_Z),
            quaternion: new THREE.Quaternion(),
            scale: new THREE.Vector3(localWidth / Math.max(0.001, plane.width), localHeight / Math.max(0.001, plane.height), 1 / Math.max(0.0001, Math.abs(anchorWorldScale.z))),
        };
    }
    resolveApexMaximizedPresentationPose(basePose = this.bound ? captureLocalPose(this.bound.mediaSurface) : null) {
        if (!basePose)
            return { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1) };
        return {
            position: basePose.position.clone(),
            quaternion: basePose.quaternion.clone(),
            // Apex Max is a second, automatic, aspect-preserving screen expansion.
            // Z remains stable so media depth, mask clearance, and child-control
            // depth semantics do not inflate with the visible X/Y presentation.
            scale: new THREE.Vector3(basePose.scale.x * XR_PROJECTS_VIDEO_APEX_MAX_SCALE_MULTIPLIER, basePose.scale.y * XR_PROJECTS_VIDEO_APEX_MAX_SCALE_MULTIPLIER, basePose.scale.z),
        };
    }
    resolveDefaultPresentationPoseInCurrentParent() {
        if (!this.bound)
            return { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1) };
        const currentParent = this.bound.mediaSurface.parent ?? this.bound.originalParent;
        this.bound.originalParent.updateWorldMatrix(true, false);
        currentParent.updateWorldMatrix(true, false);
        this.presentationMatrix.compose(this.bound.expandedPose.position, this.bound.expandedPose.quaternion, this.bound.expandedPose.scale);
        this.presentationMatrix.premultiply(this.bound.originalParent.matrixWorld);
        this.presentationInverseMatrix.copy(currentParent.matrixWorld).invert();
        this.presentationMatrix.premultiply(this.presentationInverseMatrix);
        return decomposePoseMatrix(this.presentationMatrix);
    }
    updateVideoPresentationTransition(deltaSeconds) {
        const bound = this.bound;
        if (!bound?.presentationActive)
            return false;
        bound.presentationElapsed = Math.min(bound.presentationDuration, bound.presentationElapsed + Math.max(0, deltaSeconds));
        const progress = bound.presentationDuration <= 0
            ? 1
            : clamp01(bound.presentationElapsed / bound.presentationDuration);
        const eased = easeInOutCubic(progress);
        const media = bound.mediaSurface;
        media.position.lerpVectors(bound.presentationStartPose.position, bound.presentationTargetPose.position, eased);
        media.quaternion.copy(bound.presentationStartPose.quaternion).slerp(bound.presentationTargetPose.quaternion, eased);
        setHermiteScale(media.scale, bound.presentationStartPose.scale, bound.presentationTargetPose.scale, bound.presentationStartScaleVelocity, bound.presentationTargetScaleVelocity, bound.presentationDuration, progress);
        media.userData.jamosXRProjectVideoPresentationProgress = Number(progress.toFixed(5));
        const theaterBlend = THREE.MathUtils.lerp(bound.theaterBlendStart, bound.theaterBlendTarget, eased);
        this.publishTheaterAtmosphereBlend(theaterBlend, bound.presentationGeneration, `presentation-progress:${bound.presentationTargetMode}`);
        bound.videoMorphControl?.syncMediaGeometry(`presentation-progress:${bound.presentationTargetMode}`);
        if (progress < 1)
            return true;
        bound.presentationActive = false;
        applyLocalPose(media, bound.presentationTargetPose);
        const generation = bound.presentationGeneration;
        if (bound.presentationTargetMode === "maximized-base") {
            media.userData.jamosXRProjectVideoPresentationBaseMaxCommitted = {
                mode: "maximized-base",
                generation,
                anchor: bound.presentationAnchor?.name ?? "ProjectScreenAnchor",
                apexMultiplier: XR_PROJECTS_VIDEO_APEX_MAX_SCALE_MULTIPLIER,
            };
            bound.videoMorphControl?.syncMediaGeometry("maximized-base-committed-apex-start");
            const apexAccepted = this.videoMorphScaleController.beginApexMaximizing(generation, "project-video-apex-maximizing-started");
            if (!apexAccepted) {
                this.videoMorphScaleController.rejectTransition(generation, "project-video-apex-maximizing-rejected");
                dispatchProjectVideoPresentationLifecycle("project-video-presentation-rejected", {
                    requestedMode: "maximized",
                    generation,
                    reason: "project-video-apex-maximizing-rejected",
                });
                return false;
            }
            const seamVelocity = bound.presentationTargetScaleVelocity.clone();
            bound.presentationStartPose = captureLocalPose(media);
            bound.presentationTargetPose = this.resolveApexMaximizedPresentationPose(bound.presentationStartPose);
            bound.presentationStartScaleVelocity.copy(seamVelocity);
            bound.presentationTargetScaleVelocity.set(0, 0, 0);
            bound.presentationElapsed = 0;
            bound.presentationDuration = XR_PROJECTS_VIDEO_APEX_MAX_DURATION_SECONDS;
            bound.presentationActive = true;
            bound.presentationTargetMode = "maximized-apex";
            bound.theaterBlendStart = bound.theaterBlend;
            bound.theaterBlendTarget = XR_PROJECTS_VIDEO_THEATER_APEX_BLEND;
            this.publishTheaterAtmosphereBlend(bound.theaterBlend, generation, 'project-video-apex-theater-start');
            media.userData.jamosXRProjectVideoPresentationTransition = {
                authority: "PASS69.324-XRProjectMediaSurfacePresenter",
                phase: "apex-maximizing",
                generation,
                anchor: bound.presentationAnchor?.name ?? "ProjectScreenAnchor",
                durationSeconds: bound.presentationDuration,
                apexMultiplier: XR_PROJECTS_VIDEO_APEX_MAX_SCALE_MULTIPLIER,
                playbackContinuity: "texture-element-and-current-time-untouched",
            };
            this.options.requestFiniteFrameWork?.("xr-project-video-apex-max-transition-start");
            return true;
        }
        if (bound.presentationTargetMode === "maximized-apex") {
            media.userData.jamosXRProjectVideoPresentationCommitted = {
                mode: "maximized",
                stage: "apex-maximized",
                generation,
                anchor: bound.presentationAnchor?.name ?? "ProjectScreenAnchor",
                apexMultiplier: XR_PROJECTS_VIDEO_APEX_MAX_SCALE_MULTIPLIER,
            };
            bound.videoMorphControl?.syncMediaGeometry("apex-maximized-committed");
            bound.theaterBlendStart = XR_PROJECTS_VIDEO_THEATER_APEX_BLEND;
            bound.theaterBlendTarget = XR_PROJECTS_VIDEO_THEATER_APEX_BLEND;
            this.publishTheaterAtmosphereBlend(XR_PROJECTS_VIDEO_THEATER_APEX_BLEND, generation, 'project-video-apex-theater-committed');
            const committed = this.videoMorphScaleController.commitMaximized(generation, "project-video-maximized-committed");
            if (committed) {
                dispatchProjectVideoPresentationLifecycle("project-video-maximized-committed", {
                    generation,
                    bindingRevision: this.videoMorphSnapshot?.spotlightBindingRevision ?? 0,
                    anchor: bound.presentationAnchor?.name ?? "ProjectScreenAnchor",
                    apexMultiplier: XR_PROJECTS_VIDEO_APEX_MAX_SCALE_MULTIPLIER,
                    twoStageMaximize: true,
                });
            }
        }
        else {
            bound.originalParent.updateWorldMatrix(true, false);
            bound.originalParent.attach(media);
            this.applyDefaultParentPose(bound.expandedPose);
            bound.presentationAnchor = null;
            media.userData.jamosXRProjectVideoPresentationCommitted = {
                mode: "default",
                generation,
                exactDefaultOverlayPoseRestored: true,
            };
            bound.videoMorphControl?.syncMediaGeometry("default-committed");
            bound.theaterBlendStart = XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND;
            bound.theaterBlendTarget = XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND;
            this.publishTheaterAtmosphereBlend(XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND, generation, 'project-video-default-theater-committed');
            const committed = this.videoMorphScaleController.commitDefault(generation, "project-video-default-committed");
            if (committed) {
                dispatchProjectVideoPresentationLifecycle("project-video-default-committed", {
                    generation,
                    bindingRevision: this.videoMorphSnapshot?.spotlightBindingRevision ?? 0,
                    exactDefaultOverlayPoseRestored: true,
                });
            }
            this.refreshVideoMorphEligibility("default-presentation-committed");
        }
        notifyXRInteractionTargetStateChanged(bound.hitProxy, `project-video-${bound.presentationTargetMode}-committed`);
        return false;
    }
    refreshVideoMorphEligibility(reason) {
        const bound = this.bound;
        const hasAnchor = !!(this.options.getMaximizedPresentationAnchor?.() ?? null);
        const eligible = !!bound
            && bound.active
            && bound.entryStarted
            && !bound.entryActive
            && bound.videoAsset.sourceMode !== "unavailable"
            && bound.elevatorProgress <= XR_PROJECTS_VIDEO_PRESENTATION_EPSILON
            && hasAnchor;
        this.videoMorphScaleController.setEligible(eligible, reason);
        const phase = this.videoMorphSnapshot?.phase ?? "unbound";
        // PASS69.322: eligibility and presentation visibility are separate. The
        // corner control is revealed by the existing video/control hover envelope;
        // active endpoint transitions keep it visible until commit.
        bound?.videoMorphControl?.setVisible(this.hasAnyHover() || phase === "maximizing" || phase === "apex-maximizing" || phase === "restoring-default", reason);
    }
    resetVideoPresentationImmediate(reason) {
        const bound = this.bound;
        if (!bound)
            return;
        const interrupted = bound.presentationActive
            || bound.mediaSurface.parent !== bound.originalParent
            || (this.videoMorphSnapshot?.phase ?? "default") !== "default";
        bound.presentationActive = false;
        bound.presentationElapsed = bound.presentationDuration;
        bound.presentationTargetMode = "default";
        bound.presentationGeneration += 1;
        bound.presentationStartScaleVelocity.set(0, 0, 0);
        bound.presentationTargetScaleVelocity.set(0, 0, 0);
        bound.theaterBlendStart = XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND;
        bound.theaterBlendTarget = XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND;
        this.publishTheaterAtmosphereBlend(XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND, this.videoMorphSnapshot?.transitionGeneration ?? bound.presentationGeneration, `${reason}:theater-immediate-default`);
        if (bound.mediaSurface.parent !== bound.originalParent) {
            bound.originalParent.updateWorldMatrix(true, false);
            bound.originalParent.attach(bound.mediaSurface);
        }
        this.applyDefaultParentPose(bound.expandedPose);
        bound.presentationAnchor = null;
        bound.videoMorphControl?.syncMediaGeometry(`${reason}:immediate-default`);
        bound.mediaSurface.userData.jamosXRProjectVideoPresentationImmediateReset = reason;
        if (interrupted) {
            dispatchProjectVideoPresentationLifecycle("project-video-presentation-interrupted", {
                reason,
                bindingRevision: this.videoMorphSnapshot?.spotlightBindingRevision ?? 0,
                restoredDefaultImmediately: true,
            });
        }
    }
    setVideoScaleControlHovered(hovered, context) {
        if (!this.bound)
            return;
        const sourceId = this.resolveHoverSource(context);
        const record = this.getOrCreateHoverRecord(sourceId);
        if (hovered)
            record.control = "video-scale";
        else if (record.control === "video-scale")
            record.control = null;
        if (!record.surface && !record.control)
            this.hoverRecords.delete(sourceId);
        this.scheduleHoverReconcile(`video-scale-control-${hovered ? "enter" : "exit"}`);
    }
    async attachAuthoredControlsVisual(generation, boundKey, reason) {
        try {
            const visual = await instantiateXRProjectsVideoControlsVisual();
            if (generation !== this.authoredControlsGeneration || !this.bound || this.boundKey !== boundKey) {
                disposeAuthoredControlsVisual(visual);
                return;
            }
            this.bound.authoredControls = visual;
            this.bound.mediaSurface.add(visual.root);
            const visualLayerMask = this.bound.mediaSurface.layers.mask;
            visual.root.traverse((object) => {
                object.layers.mask = visualLayerMask;
                const mesh = object;
                if (mesh.isMesh) {
                    mesh.renderOrder = Math.max(725, this.bound.mediaSurface.renderOrder + 75);
                    mesh.frustumCulled = false;
                    mesh.userData.jamosXRProjectsMediaControlStaticPanelChild = true;
                }
            });
            makePrimitiveControlsProxyOnly(this.bound.controlsRoot);
            this.configureAuthoredControlsLayout();
            this.updateAuthoredControlsPlaybackVisual(this.lastSnapshot);
            visual.root.userData.jamosXRProjectsMediaTimeStatus = this.bound.timeStatus;
            visual.root.userData.jamosXRProjectsMediaControlsLoadReason = reason;
            this.updateAuthoredControlsTimeVisual(true);
            this.updateAuthoredControlsEnvelopeVisual();
            this.syncMaximizedVideoControlCohort(`${reason}:authored-controls-attached`);
            this.bound.mediaSurface.userData.jamosXRProjectsAuthoredVideoControls = {
                authority: "PASS69.205-XRProjectMediaSurfacePresenter",
                assetUrl: XR_PROJECTS_VIDEO_CONTROLS_GLB_URL,
                siblingOfPrimitiveProxy: true,
                primitiveProxyRemainsInteractionAuthority: true,
                localShaderMaskOnly: false,
                fragmentClipRemoved: true,
                timeDisplayActive: true,
                timeDisplayUpdateAuthority: "snapshot-whole-second-or-duration-change-only",
                timeDisplayOrder: "duration-left/current-right",
                correctedCloseVisualEmbedded: true,
                versionedAssetPath: true,
                visualLayerCopiedFromMediaSurface: true,
                assetRootMaskCoordinates: false,
                previousCloseVisualRetired: true,
                closePreparedAsPressOnlyTarget: true,
            };
            if (this.bound.controlsEnvelopeTarget !== this.bound.controlsEnvelope || this.bound.closePressActive) {
                this.options.requestFiniteFrameWork?.(`${reason}:finite-visual-settle`);
            }
        }
        catch (error) {
            if (!this.bound || generation !== this.authoredControlsGeneration || this.boundKey !== boundKey)
                return;
            this.bound.mediaSurface.userData.jamosXRProjectsAuthoredVideoControls = {
                authority: "PASS69.205-XRProjectMediaSurfacePresenter",
                assetUrl: XR_PROJECTS_VIDEO_CONTROLS_GLB_URL,
                loaded: false,
                primitiveFallbackRetained: true,
                error: String(error?.message ?? error ?? "unknown authored control load failure"),
            };
        }
    }
    configureAuthoredControlsLayout() {
        if (!this.bound?.authoredControls)
            return;
        const visual = this.bound.authoredControls;
        const { width, height } = getPlaneSize(this.bound.mediaSurface);
        const scale = reconfigureAuthoredControlProxies(this.bound.controlsRoot, width, height);
        visual.scale = scale;
        visual.shownY = height * XR_PROJECTS_VIDEO_CONTROLS_SHOWN_CENTER_Y_RATIO;
        visual.videoBottomY = -height * 0.5;
        visual.hiddenY = visual.videoBottomY - XR_PROJECTS_VIDEO_CONTROLS_ASSET_MAX_Y * scale - Math.max(0.004, height * 0.006);
        visual.root.scale.setScalar(scale);
        visual.root.position.x = 0;
        visual.root.position.z = 0.052;
        visual.root.quaternion.identity();
        visual.root.userData.jamosXRProjectsMediaControlPanelParentAuthority = "media-surface-static-local-cohort";
        visual.root.userData.jamosXRProjectsMediaControlPanelLocalZ = 0.052;
        this.updateAuthoredControlsEnvelopeVisual();
        this.bound.controlsRoot.userData.jamosXRProjectsMediaAuthoredControlScale = scale;
        this.bound.controlsRoot.userData.jamosXRProjectsMediaAuthoredControlWidth = XR_PROJECTS_VIDEO_CONTROLS_ASSET_WIDTH * scale;
        this.bound.controlsRoot.userData.jamosXRProjectsMediaAuthoredControlHeight = XR_PROJECTS_VIDEO_CONTROLS_ASSET_HEIGHT * scale;
    }
    updateAuthoredControlsEnvelopeVisual() {
        if (!this.bound?.authoredControls)
            return;
        const visual = this.bound.authoredControls;
        const maximizedControls = this.isVideoMaximizedControlMode();
        const eased = maximizedControls ? 1 : easeInOutCubic(this.bound.controlsEnvelope);
        const y = maximizedControls
            ? visual.shownY
            : THREE.MathUtils.lerp(visual.hiddenY, visual.shownY, eased);
        visual.root.position.y = y;
        visual.root.visible = maximizedControls
            || eased > 0.0001
            || this.bound.controlsEnvelopeTarget > 0;
        visual.root.userData.jamosXRProjectsMediaControlOpacity = visual.root.visible ? 1 : 0;
        visual.root.userData.jamosXRProjectsMediaControlPeekProgress = eased;
        visual.root.userData.jamosXRProjectsMediaControlMaskClipY = null;
        visual.root.userData.jamosXRProjectsMediaControlFragmentClip = false;
        visual.root.userData.jamosXRProjectsMediaControlStaticAtMaximizedScale = maximizedControls;
        visual.root.userData.jamosXRProjectsMediaControlPhysicalMotionPolicy = maximizedControls
            ? "fixed-shown-pose-no-hover-slide-no-clip"
            : "default-hover-envelope";
    }
    updateAuthoredControlsPlaybackVisual(snapshot) {
        if (!this.bound?.authoredControls)
            return;
        const visual = this.bound.authoredControls;
        const playing = snapshot?.state === "playing";
        if (visual.playButton)
            visual.playButton.visible = !playing;
        if (visual.pauseButton)
            visual.pauseButton.visible = playing;
        const progress = clamp01(snapshot?.progress ?? 0);
        if (Math.abs(progress - visual.lastProgress) > 0.0001) {
            visual.lastProgress = progress;
            if (visual.progressKnob) {
                visual.progressKnob.position.x = XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_START_X
                    + (XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_END_X - XR_PROJECTS_VIDEO_CONTROLS_PROGRESS_START_X) * progress;
                visual.progressKnob.userData.jamosXRProjectsMediaProgress = progress;
            }
        }
        visual.root.userData.jamosXRProjectsMediaPlaybackState = snapshot?.state ?? "unbound";
    }
    updateAuthoredControlsTimeVisual(force = false) {
        if (!this.bound?.authoredControls)
            return;
        const visual = this.bound.authoredControls;
        if (!visual.timeDisplayRoot
            || visual.timeDigitSlots.length !== XR_PROJECTS_VIDEO_TIME_SLOT_NAMES.length
            || !visual.timeDigitZeroGeometry
            || !visual.timeDigitNonZeroGeometry
            || visual.timeDigitMaterials.some((material) => !material))
            return;
        // The authored arrangement reads duration on the left and current playback
        // position on the right: M.SS / M.SS. Values are sourced from the existing
        // video snapshot authority; no timer or per-frame clock is introduced.
        const durationDigits = encodeThreeDigitMediaClock(this.bound.timeStatus.durationSecond);
        const currentDigits = encodeThreeDigitMediaClock(this.bound.timeStatus.currentSecond);
        const digits = [...durationDigits, ...currentDigits];
        for (let index = 0; index < visual.timeDigitSlots.length; index += 1) {
            const digit = digits[index] ?? 0;
            if (!force && visual.lastTimeDigits[index] === digit)
                continue;
            const slot = visual.timeDigitSlots[index];
            slot.geometry = digit === 0 ? visual.timeDigitZeroGeometry : visual.timeDigitNonZeroGeometry;
            slot.material = visual.timeDigitMaterials[digit];
            slot.visible = true;
            slot.userData.jamosXRProjectsMediaTimeDigit = digit;
            slot.userData.jamosXRProjectsMediaTimeDigitRole = index < 3 ? "duration" : "current";
            visual.lastTimeDigits[index] = digit;
        }
        visual.timeDisplayRoot.visible = true;
        visual.timeDisplayRoot.userData.jamosXRProjectsMediaTimeDigits = digits.join("");
        visual.timeDisplayRoot.userData.jamosXRProjectsMediaDurationDigits = durationDigits.join("");
        visual.timeDisplayRoot.userData.jamosXRProjectsMediaCurrentDigits = currentDigits.join("");
        visual.timeDisplayRoot.userData.jamosXRProjectsMediaTimeFormat = "M.SS / M.SS";
        visual.timeDisplayRoot.userData.jamosXRProjectsMediaTimeOrder = "duration-left/current-right";
        visual.timeDisplayRoot.userData.jamosXRProjectsMediaTimeDisplayClamped = {
            duration: this.bound.timeStatus.durationSecond > XR_PROJECTS_VIDEO_TIME_MAX_DISPLAY_SECONDS,
            current: this.bound.timeStatus.currentSecond > XR_PROJECTS_VIDEO_TIME_MAX_DISPLAY_SECONDS,
        };
    }
    updateMediaTimeStatus(snapshot) {
        if (!this.bound)
            return;
        const currentSecond = Math.max(0, Math.floor(finite(snapshot.currentTime, 0)));
        const durationSecond = Math.max(0, Math.floor(finite(snapshot.duration, 0)));
        const status = this.bound.timeStatus;
        if (status.currentSecond === currentSecond
            && status.durationSecond === durationSecond
            && status.playbackState === snapshot.state)
            return;
        status.currentSecond = currentSecond;
        status.durationSecond = durationSecond;
        status.currentLabel = formatMediaClock(currentSecond);
        status.durationLabel = formatMediaClock(durationSecond);
        status.displayLabel = `${status.durationLabel} / ${status.currentLabel}`;
        status.playbackState = snapshot.state;
        status.revision += 1;
        this.bound.controlsRoot.userData.jamosXRProjectsMediaTimeStatus = status;
        if (this.bound.authoredControls)
            this.bound.authoredControls.root.userData.jamosXRProjectsMediaTimeStatus = status;
        this.bound.mediaSurface.userData.jamosXRProjectsMediaTimeStatus = status;
        this.updateAuthoredControlsTimeVisual();
    }
    startCloseReadyPress(context) {
        if (!this.bound)
            return;
        this.bound.closePressElapsed = 0;
        this.bound.closePressActive = true;
        this.bound.controlsRoot.userData.jamosXRProjectsMediaCloseReadyPress = {
            authority: "PASS69.200-press-only-no-close-command",
            sourceId: context?.sourceId ?? null,
            handedness: context?.handedness ?? "none",
            controllerIndex: context?.controllerIndex ?? null,
            activatedAt: nowMs(),
        };
        this.options.requestFiniteFrameWork?.("xr-project-media-close-ready-press");
    }
    bindToSpotlitCard(binding) {
        const cardIndex = Math.max(0, Math.round(binding.cardIndex));
        const projectId = binding.projectId ?? binding.videoAsset.projectId;
        const projectLabel = binding.projectLabel ?? binding.videoAsset.projectLabel;
        const nextKey = `${cardIndex}:${binding.mediaSurface.uuid}:${projectId}`;
        if (this.boundKey === nextKey && this.bound) {
            this.bound.projectId = projectId;
            this.bound.projectLabel = projectLabel;
            this.bound.videoAsset = binding.videoAsset;
            this.bound.posterTexture = binding.posterTexture;
            this.bound.posterAspect = resolvePosterAspect(binding.posterTexture, binding.posterAspect ?? this.bound.posterAspect);
            this.sendCommand({
                type: "bind",
                cardIndex,
                projectId,
                projectLabel,
                asset: binding.videoAsset,
                posterTexture: binding.posterTexture,
            });
            this.setActive(true, `${binding.reason}:reaffirm`);
            this.bound.videoMorphControl?.syncMediaGeometry(`${binding.reason}:reaffirm`);
            this.refreshVideoMorphEligibility(`${binding.reason}:reaffirm`);
            this.presentPlaybackSnapshot(this.options.getPlaybackSnapshot?.() ?? null, `${binding.reason}:snapshot-reaffirm`);
            return true;
        }
        this.unregister("rebind");
        const media = binding.mediaSurface;
        const originalParent = media.parent;
        if (!originalParent)
            return false;
        media.visible = true;
        media.frustumCulled = false;
        media.layers.enable(XR_INTERACTION_LAYER);
        media.userData.jamosXRInputActive = true;
        media.userData.ignoreXRRaycast = false;
        media.userData.jamosXRProjectsSpotlitMediaSurfaceTarget = true;
        media.userData.jamosXRProjectsSpotlitMediaSurfaceTargetAuthority = "PASS69.150-XRProjectMediaSurfacePresenter";
        media.userData.jamosXRProjectsVideoDepthMaterialCount = enforceProjectVideoDepthOcclusion(media);
        const controls = makeControlsRoot(media, cardIndex);
        media.add(controls.root);
        const hitProxy = makeMediaHitProxy(media, cardIndex);
        media.add(hitProxy);
        const targetId = `${this.id}:media-surface:${cardIndex}:${projectId}`;
        const target = {
            id: targetId,
            kind: "xr-projects-section-media-surface",
            object: hitProxy,
            root: binding.cardRoot,
            layer: MEDIA_TARGET_GROUP,
            priority: 96,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
            handRayProject: {
                layer: "media-surface",
                cardIndex,
                projectId,
                isEnabled: () => {
                    const state = binding.cardRoot?.userData?.jamosXRProjectsHandLayerState;
                    return state?.isActiveCard?.() !== false && state?.isFolderFrontmost?.() !== true;
                },
            },
            hoverTarget: {
                id: `${this.id}:hover:media-surface:${cardIndex}`,
                type: "xr-projects-section-media-surface",
                source: this.id,
                payload: { cardIndex, projectId, projectLabel },
            },
            activate: (context) => this.activateMediaSurface(context),
            onHoverChange: (hovered, context) => this.setSurfaceHovered(!!hovered, "target-hover-change", context),
            getRaycastObjects: () => media.visible && hitProxy.visible && media.userData.jamosXRInputActive !== false && hitProxy.userData.jamosXRInputActive !== false ? [hitProxy] : [],
            userData: {
                groupId: MEDIA_TARGET_GROUP,
                cardIndex,
                projectId,
                action: "xr.projects.media.surface.toggle-play-pause",
                captureTriggerOnHover: true,
                controlsShownOnHover: true,
                exactProxyMatchesPosterVideoPlane: true,
                authority: "PASS69.150-XRProjectMediaSurfacePresenter-direct-typed-command",
            },
        };
        attachXRInteractionTarget(hitProxy, target);
        notifyXRInteractionTargetStateChanged(hitProxy, `${binding.reason}:media-surface-bind`);
        media.userData.jamosXRSpatialAtmosphereExempt = true;
        controls.root.userData.jamosXRSpatialAtmosphereExempt = true;
        hitProxy.userData.jamosXRSpatialAtmosphereExempt = true;
        const mediaMaterials = Array.isArray(media.material) ? media.material : [media.material];
        for (const material of mediaMaterials)
            material.userData.jamosXRSpatialAtmosphereExempt = true;
        const controlBindings = [];
        for (const child of controls.root.children) {
            const button = child;
            if (!button.isMesh)
                continue;
            const role = button.userData.jamosXRProjectsMediaControlRole;
            if (!role)
                continue;
            const controlTargetId = `${this.id}:media-control:${role}:${cardIndex}:${projectId}`;
            const controlTarget = {
                id: controlTargetId,
                kind: `xr-projects-section-media-control-${role}`,
                object: button,
                root: binding.cardRoot,
                layer: MEDIA_TARGET_GROUP,
                priority: role === "progress-seek" ? 120 : 115,
                acceptedModalities: ["controller"],
                acceptedInteractionTypes: ["ray-hover", "trigger-press"],
                handRayProject: {
                    layer: role === "progress-seek" ? "media-progress" : "media-control",
                    cardIndex,
                    projectId,
                    role,
                    isEnabled: () => {
                        const state = binding.cardRoot?.userData?.jamosXRProjectsHandLayerState;
                        return state?.isActiveCard?.() !== false && state?.isFolderFrontmost?.() !== true;
                    },
                },
                hoverTarget: {
                    id: `${this.id}:hover:media-control:${role}:${cardIndex}`,
                    type: `xr-projects-section-media-control-${role}`,
                    source: this.id,
                    payload: { cardIndex, projectId, role },
                },
                activate: (context) => this.activateMediaControl(role, context),
                onHoverChange: (hovered, context) => this.setMediaControlHovered(role, !!hovered, context),
                onPressMove: role === "progress-seek"
                    ? (context) => this.moveMediaSeekControl(context)
                    : undefined,
                getRaycastObjects: () => controls.root.visible
                    && button.visible
                    && button.userData.jamosXRInputActive !== false
                    ? [button]
                    : [],
                userData: {
                    groupId: MEDIA_TARGET_GROUP,
                    cardIndex,
                    projectId,
                    role,
                    action: `xr.projects.media.${role}`,
                    captureTriggerOnHover: true,
                    consumesTrigger: true,
                    independentOfDockHover: true,
                    independentOfFolderState: true,
                    authority: "PASS69.150-exact-media-control-target",
                },
            };
            attachXRInteractionTarget(button, controlTarget);
            controlBindings.push({ role, button, targetId: controlTargetId });
        }
        const authoredControlsGeneration = ++this.authoredControlsGeneration;
        this.bound = {
            mediaSurface: media,
            hitProxy,
            cardRoot: binding.cardRoot,
            cardIndex,
            projectId,
            projectLabel,
            videoAsset: binding.videoAsset,
            posterTexture: binding.posterTexture,
            controlsRoot: controls.root,
            controlBindings,
            progressTrack: controls.progressTrack,
            progressFill: controls.progressFill,
            progressThumb: controls.progressThumb,
            playPauseButton: controlBindings.find((entry) => entry.role === "play-pause")?.button ?? null,
            targetId,
            expandedPose: captureLocalPose(media),
            collapsedPose: {
                position: media.position.clone().add(new THREE.Vector3(0, PROJECTS_MEDIA_FALLBACK_COLLAPSED_Y_LIFT, 0.006)),
                quaternion: media.quaternion.clone(),
                scale: media.scale.clone().multiplyScalar(XR_PROJECTS_MEDIA_ELEVATOR_COLLAPSED_SCALE),
            },
            expandedWidth: getPlaneSize(media).width,
            expandedHeight: getPlaneSize(media).height,
            collapsedScale: XR_PROJECTS_MEDIA_ELEVATOR_COLLAPSED_SCALE,
            dockElevatedYOffset: 0.36,
            layoutSource: "fallback-centered-projects-media-pose",
            posterAspect: resolvePosterAspect(binding.posterTexture, binding.posterAspect),
            entryStartPose: captureLocalPose(media),
            entryElapsed: PROJECTS_MEDIA_SPOTLIGHT_ENTRY_DURATION_SECONDS,
            entryDuration: PROJECTS_MEDIA_SPOTLIGHT_ENTRY_DURATION_SECONDS,
            entryActive: false,
            entryStarted: false,
            elevatorProgress: 0,
            cardSurfaceZ: media.position.z,
            finalFrontZ: media.position.z,
            authoredControls: null,
            controlsEnvelope: 0,
            controlsEnvelopeTarget: 0,
            closePressElapsed: 0,
            closePressActive: false,
            timeStatus: {
                currentSecond: -1,
                durationSecond: -1,
                currentLabel: "0:00",
                durationLabel: "0:00",
                displayLabel: "0:00 / 0:00",
                playbackState: "unbound",
                revision: 0,
            },
            active: true,
            originalParent,
            hostCardScaleMultiplier: 1,
            videoMorphControl: null,
            presentationStartPose: captureLocalPose(media),
            presentationTargetPose: captureLocalPose(media),
            presentationStartScaleVelocity: new THREE.Vector3(),
            presentationTargetScaleVelocity: new THREE.Vector3(),
            presentationElapsed: 0,
            presentationDuration: 0,
            presentationActive: false,
            presentationGeneration: 0,
            presentationTargetMode: "default",
            presentationAnchor: null,
            theaterBlend: XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND,
            theaterBlendStart: XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND,
            theaterBlendTarget: XR_PROJECTS_VIDEO_THEATER_DEFAULT_BLEND,
        };
        this.boundKey = nextKey;
        this.hoverRecords.clear();
        this.mediaSurfaceHovered = false;
        this.hoveredMediaControl = null;
        this.pressedMediaControl = null;
        this.lastSnapshot = null;
        this.videoMorphScaleController.acceptSpotlightBinding(Math.max(0, Math.round(Number(binding.bindingRevision) || cardIndex + 1)), `${binding.reason}:video-morph-binding`);
        this.bound.videoMorphControl = new XRProjectVideoMorphControlPresenter(media, {
            onRequestMaximized: (reason) => this.videoMorphScaleController.requestMaximized(reason),
            onRequestDefault: (reason) => this.videoMorphScaleController.requestDefault(reason),
            onHoverChange: (_action, hovered, context) => this.setVideoScaleControlHovered(hovered, context),
            requestFiniteFrameWork: (reason) => this.options.requestFiniteFrameWork?.(reason),
            getProjectsHandLayerState: () => this.bound?.cardRoot?.userData?.jamosXRProjectsHandLayerState ?? null,
        });
        this.bound.videoMorphControl.presentSnapshot(this.videoMorphScaleController.getSnapshot(), `${binding.reason}:control-initial-snapshot`);
        this.bound.videoMorphControl.syncMediaGeometry(`${binding.reason}:control-initial-geometry`);
        this.sendCommand({
            type: "bind",
            cardIndex,
            projectId,
            projectLabel,
            asset: binding.videoAsset,
            posterTexture: binding.posterTexture,
        });
        this.setActive(true, `${binding.reason}:active`);
        this.presentPlaybackSnapshot(this.options.getPlaybackSnapshot?.() ?? null, `${binding.reason}:initial-snapshot`);
        void this.attachAuthoredControlsVisual(authoredControlsGeneration, nextKey, `${binding.reason}:authored-controls-load`);
        return true;
    }
    /**
     * PASS69.183 — retain the authored glass/dock layout contract while making
     * spotlight promotion one continuous card-local morph. The surface begins on
     * the authored card face, eases forward to the final frontZ, and changes its
     * visible dimensions to a contain-fitted poster aspect instead of snapping.
     * Folder/elevator motion remains a separate composable axis.
     */
    configureAuthoredLayout(context) {
        if (!this.bound)
            return null;
        const glassRoot = findGlassBody(context.authoredCardRoot);
        const glassBox = computeLocalBox(glassRoot ?? context.authoredCardRoot, this.bound.cardRoot);
        const dockBox = computeLocalBox(context.dockRoot, this.bound.cardRoot);
        if (!glassBox || !dockBox) {
            this.bound.layoutSource = `${context.reason}:fallback-missing-authored-bounds`;
            return {
                configured: false,
                expandedWidth: this.bound.expandedWidth,
                expandedHeight: this.bound.expandedHeight,
                collapsedScale: this.bound.collapsedScale,
                dockElevatedYOffset: this.bound.dockElevatedYOffset,
                source: this.bound.layoutSource,
            };
        }
        const glassSize = new THREE.Vector3();
        glassBox.getSize(glassSize);
        const horizontalInset = Math.max(0.055, glassSize.x * 0.045);
        const topInset = Math.max(0.035, glassSize.y * 0.035);
        const dockGap = Math.max(0.008, glassSize.y * 0.006);
        const availableTop = glassBox.max.y - topInset;
        const availableBottom = dockBox.max.y + dockGap;
        const availableWidth = Math.max(0.5, glassSize.x - horizontalInset * 2);
        const availableHeight = Math.max(0.42, availableTop - availableBottom);
        const posterAspect = Math.max(0.1, finite(this.bound.posterAspect, 16 / 9));
        const fitted = fitAspectWithin(availableWidth, availableHeight, posterAspect);
        const expandedWidth = fitted.width;
        const expandedHeight = fitted.height;
        const expandedCenterX = (glassBox.min.x + glassBox.max.x) * 0.5;
        const expandedCenterY = (availableTop + availableBottom) * 0.5;
        const cardSurfaceZ = glassBox.max.z + Math.max(PROJECTS_MEDIA_CARD_SURFACE_Z_EPSILON, glassSize.z * 0.004);
        const frontOffset = Math.max(XR_PROJECTS_MEDIA_DEFAULT_FRONT_OFFSET, glassSize.z * 0.04);
        const frontZ = Math.max(glassBox.max.z, dockBox.max.z) + frontOffset;
        const collapsedScale = XR_PROJECTS_MEDIA_ELEVATOR_COLLAPSED_SCALE;
        const expandedTop = expandedCenterY + expandedHeight * 0.5;
        const collapsedHeight = expandedHeight * collapsedScale;
        const collapsedCenterY = expandedTop - collapsedHeight * 0.5;
        const collapsedBottom = expandedTop - collapsedHeight;
        const dockElevatedYOffset = Math.max(0.12, Math.min(1.35, (collapsedBottom - dockGap) - dockBox.max.y));
        const basePlane = getPlaneSize(this.bound.mediaSurface);
        reconfigureControlsRoot(this.bound.controlsRoot, basePlane.width, basePlane.height);
        if (this.bound.authoredControls)
            this.configureAuthoredControlsLayout();
        const expandedScale = new THREE.Vector3(expandedWidth / Math.max(0.001, basePlane.width), expandedHeight / Math.max(0.001, basePlane.height), 1);
        this.bound.expandedPose = {
            position: new THREE.Vector3(expandedCenterX, expandedCenterY, frontZ),
            quaternion: this.bound.mediaSurface.quaternion.clone(),
            scale: expandedScale,
        };
        this.bound.collapsedPose = {
            position: new THREE.Vector3(expandedCenterX, collapsedCenterY, frontZ + 0.006),
            quaternion: this.bound.mediaSurface.quaternion.clone(),
            scale: expandedScale.clone().multiplyScalar(collapsedScale),
        };
        this.bound.expandedWidth = expandedWidth;
        this.bound.expandedHeight = expandedHeight;
        this.bound.collapsedScale = collapsedScale;
        this.bound.dockElevatedYOffset = dockElevatedYOffset;
        this.bound.layoutSource = `${context.reason}:authored-card-surface-to-frontZ-aspect-morph`;
        this.bound.cardSurfaceZ = cardSurfaceZ;
        this.bound.finalFrontZ = frontZ;
        if (!this.bound.entryStarted) {
            const startPose = captureLocalPose(this.bound.mediaSurface);
            startPose.position.z = Math.min(frontZ - 0.001, cardSurfaceZ);
            this.bound.entryStartPose = startPose;
            this.bound.entryElapsed = 0;
            this.bound.entryDuration = PROJECTS_MEDIA_SPOTLIGHT_ENTRY_DURATION_SECONDS;
            this.bound.entryActive = true;
            this.bound.entryStarted = true;
            this.bound.mediaSurface.userData.jamosXRProjectsSpotlightEntryAnimation = {
                authority: 'PASS69.183-XRProjectMediaSurfacePresenter',
                durationSeconds: PROJECTS_MEDIA_SPOTLIGHT_ENTRY_DURATION_SECONDS,
                fromCardSurfaceZ: Number(startPose.position.z.toFixed(5)),
                toFrontZ: Number(frontZ.toFixed(5)),
                fromWidth: Number((basePlane.width * startPose.scale.x).toFixed(5)),
                fromHeight: Number((basePlane.height * startPose.scale.y).toFixed(5)),
                toWidth: Number(expandedWidth.toFixed(5)),
                toHeight: Number(expandedHeight.toFixed(5)),
                targetAspect: Number(posterAspect.toFixed(5)),
                policy: 'finite-card-local-depth-and-aspect-morph-no-prewarm-no-navigation-transaction',
                reason: context.reason,
            };
            this.options.requestFiniteFrameWork?.(`${context.reason}:spotlight-media-entry-morph-start`);
            notifyXRInteractionTargetStateChanged(this.bound.hitProxy, `${context.reason}:spotlight-media-entry-morph-start`);
        }
        this.bound.hitProxy.userData.jamosXRProjectsPosterVideoExactHitProxySize = {
            width: Number(expandedWidth.toFixed(4)),
            height: Number(expandedHeight.toFixed(4)),
            inheritedMediaScale: true,
            authority: 'PASS69.183-aspect-morph-exact-surface-proxy',
        };
        this.bound.mediaSurface.userData.jamosXRProjectsPosterVideoLayout = {
            authority: "PASS69.190-XRProjectMediaSurfacePresenter-elevator-clearance-successor",
            centered: true,
            availableTop: Number(availableTop.toFixed(5)),
            availableBottom: Number(availableBottom.toFixed(5)),
            availableWidth: Number(availableWidth.toFixed(5)),
            availableHeight: Number(availableHeight.toFixed(5)),
            expandedTop: Number(expandedTop.toFixed(5)),
            expandedBottom: Number((expandedCenterY - expandedHeight * 0.5).toFixed(5)),
            expandedWidth: Number(expandedWidth.toFixed(5)),
            expandedHeight: Number(expandedHeight.toFixed(5)),
            posterAspect: Number(posterAspect.toFixed(5)),
            aspectFit: 'contain',
            cardSurfaceZ: Number(cardSurfaceZ.toFixed(5)),
            frontOffset: Number(frontOffset.toFixed(5)),
            frontZ: Number(frontZ.toFixed(5)),
            collapsedScale: Number(collapsedScale.toFixed(4)),
            dockElevatedYOffset: Number(dockElevatedYOffset.toFixed(5)),
            topEdgeLockedDuringElevator: true,
            elevatorClearancePolicy: 'slightly-smaller-media-endpoint-raises-dock-without-moving-poster-top-outside-card',
            elevatorClearanceAuthority: 'PASS69.190',
            spotlightEntryDepthAnimated: true,
            spotlightEntryAspectAnimated: true,
            reason: context.reason,
        };
        this.applyComposedPose();
        this.bound.videoMorphControl?.syncMediaGeometry(`${context.reason}:media-layout-reconfigured`);
        this.refreshVideoMorphEligibility(`${context.reason}:media-layout-reconfigured`);
        notifyXRInteractionTargetStateChanged(this.bound.hitProxy, `${context.reason}:media-layout-reconfigured`);
        return {
            configured: true,
            expandedWidth,
            expandedHeight,
            collapsedScale,
            dockElevatedYOffset,
            source: this.bound.layoutSource,
        };
    }
    hasActiveFrameWork() {
        if (!this.bound)
            return false;
        return this.bound.entryActive
            || this.bound.presentationActive
            || this.bound.videoMorphControl?.hasActiveFrameWork() === true
            || (!!this.bound.authoredControls && Math.abs(this.bound.controlsEnvelopeTarget - this.bound.controlsEnvelope) > 0.0001)
            || this.bound.closePressActive;
    }
    update(dt) {
        if (!this.bound)
            return false;
        const safeDt = Math.max(0, Math.min(0.1, finite(dt, 0)));
        const presentationAnimated = this.updateVideoPresentationTransition(safeDt);
        const videoScaleControlAnimated = this.bound.videoMorphControl?.update(safeDt) ?? false;
        if (this.bound.entryActive && !this.bound.presentationActive) {
            this.bound.entryElapsed = Math.min(this.bound.entryDuration, this.bound.entryElapsed + safeDt);
            if (this.bound.entryElapsed >= this.bound.entryDuration - 1e-6) {
                this.bound.entryElapsed = this.bound.entryDuration;
                this.bound.entryActive = false;
            }
            this.applyComposedPose();
            if (!this.bound.entryActive) {
                this.bound.mediaSurface.userData.jamosXRProjectsSpotlightEntryAnimationCompletedAt = nowMs();
                this.bound.videoMorphControl?.syncMediaGeometry('spotlight-media-entry-morph-complete');
                this.refreshVideoMorphEligibility('spotlight-media-entry-morph-complete');
                notifyXRInteractionTargetStateChanged(this.bound.hitProxy, 'spotlight-media-entry-morph-complete');
            }
        }
        if (this.bound.authoredControls && Math.abs(this.bound.controlsEnvelopeTarget - this.bound.controlsEnvelope) > 0.0001) {
            const duration = this.bound.controlsEnvelopeTarget > this.bound.controlsEnvelope
                ? XR_PROJECTS_VIDEO_CONTROLS_FADE_IN_SECONDS
                : XR_PROJECTS_VIDEO_CONTROLS_FADE_OUT_SECONDS;
            this.bound.controlsEnvelope = moveTowards(this.bound.controlsEnvelope, this.bound.controlsEnvelopeTarget, safeDt / Math.max(0.001, duration));
            this.updateAuthoredControlsEnvelopeVisual();
        }
        if (this.bound.closePressActive) {
            this.bound.closePressElapsed = Math.min(XR_PROJECTS_VIDEO_CONTROLS_CLOSE_PRESS_SECONDS, this.bound.closePressElapsed + safeDt);
            const t = clamp01(this.bound.closePressElapsed / XR_PROJECTS_VIDEO_CONTROLS_CLOSE_PRESS_SECONDS);
            const pressScale = 1 - (1 - XR_PROJECTS_VIDEO_CONTROLS_CLOSE_PRESS_SCALE) * Math.sin(Math.PI * t);
            this.bound.authoredControls?.closeRoot?.scale.setScalar(pressScale);
            if (t >= 1) {
                this.bound.closePressActive = false;
                this.bound.closePressElapsed = XR_PROJECTS_VIDEO_CONTROLS_CLOSE_PRESS_SECONDS;
                this.bound.authoredControls?.closeRoot?.scale.setScalar(1);
            }
        }
        if (presentationAnimated || videoScaleControlAnimated) {
            this.bound.videoMorphControl?.syncMediaGeometry('finite-video-presentation-work');
        }
        return this.hasActiveFrameWork();
    }
    applyComposedPose() {
        if (!this.bound)
            return;
        const presentationPhase = this.videoMorphSnapshot?.phase ?? "default";
        if (this.bound.presentationActive
            || presentationPhase === "maximizing"
            || presentationPhase === "apex-maximizing"
            || presentationPhase === "maximized"
            || presentationPhase === "restoring-default"
            || this.bound.mediaSurface.parent !== this.bound.originalParent)
            return;
        const elevatorT = easeInOutCubic(clamp01(this.bound.elevatorProgress));
        this.composedTargetPosition.lerpVectors(this.bound.expandedPose.position, this.bound.collapsedPose.position, elevatorT);
        this.composedTargetQuaternion.copy(this.bound.expandedPose.quaternion).slerp(this.bound.collapsedPose.quaternion, elevatorT);
        this.composedTargetScale.lerpVectors(this.bound.expandedPose.scale, this.bound.collapsedPose.scale, elevatorT);
        const entryT = this.bound.entryStarted
            ? easeInOutCubic(this.bound.entryDuration <= 0 ? 1 : clamp01(this.bound.entryElapsed / this.bound.entryDuration))
            : 1;
        const media = this.bound.mediaSurface;
        media.position.lerpVectors(this.bound.entryStartPose.position, this.composedTargetPosition, entryT);
        media.quaternion.copy(this.bound.entryStartPose.quaternion).slerp(this.composedTargetQuaternion, entryT);
        media.scale.lerpVectors(this.bound.entryStartPose.scale, this.composedTargetScale, entryT);
        media.userData.jamosXRProjectsSpotlightEntryProgress = Number(entryT.toFixed(5));
        media.userData.jamosXRProjectsElevatorProgress = Number(elevatorT.toFixed(5));
        this.bound.videoMorphControl?.syncMediaGeometry("composed-media-pose");
    }
    presentElevatorProgress(progress) {
        if (!this.bound)
            return;
        const next = clamp01(progress);
        const phase = this.videoMorphSnapshot?.phase ?? "default";
        if (next > XR_PROJECTS_VIDEO_PRESENTATION_EPSILON && phase !== "default") {
            this.videoMorphScaleController.requestDefault("elevator-progress-requires-default-video-pose");
            this.bound.mediaSurface.userData.jamosXRProjectVideoElevatorProgressDeferred = next;
            return;
        }
        this.bound.elevatorProgress = next;
        this.applyComposedPose();
        this.bound.videoMorphControl?.syncMediaGeometry("elevator-progress");
        this.refreshVideoMorphEligibility("elevator-progress");
    }
    getDockElevatedYOffset() {
        return this.bound?.dockElevatedYOffset ?? 0.36;
    }
    /** Exact poster/video-plane semantic hit test for the XR rail bridge. */
    pick(raycaster) {
        if (!this.bound)
            return null;
        const { mediaSurface, hitProxy, cardIndex } = this.bound;
        if (!mediaSurface.visible || !hitProxy.visible || mediaSurface.userData.jamosXRInputActive === false || hitProxy.userData.jamosXRInputActive === false) {
            this.setSurfaceHovered(false, "semantic-pick-inactive", { sourceId: "legacy-semantic-pick" });
            return null;
        }
        const hit = raycaster.intersectObject(hitProxy, false).length > 0;
        this.setSurfaceHovered(hit, "semantic-pick-exact-poster-video-screen", { sourceId: "legacy-semantic-pick" });
        return hit ? cardIndex : null;
    }
    setExternalHover(hovered, reason = "external-media-surface-hover") {
        this.setSurfaceHovered(!!hovered, reason, { sourceId: "external-media-surface" });
    }
    setActive(active, reason = "media-surface-active") {
        if (!this.bound)
            return;
        const media = this.bound.mediaSurface;
        this.bound.active = !!active;
        if (!active && this.videoMorphScaleController.isMaximizedOrTransitioning()) {
            this.videoMorphScaleController.interruptAndReset(`${reason}:inactive-video-presentation-reset`);
            this.resetVideoPresentationImmediate(`${reason}:inactive-video-presentation-reset`);
        }
        media.userData.jamosXRInputActive = !!active;
        media.userData.ignoreXRRaycast = !active;
        this.bound.hitProxy.userData.jamosXRInputActive = !!active;
        this.bound.hitProxy.userData.ignoreXRRaycast = !active;
        media.userData.jamosXRProjectsSpotlitMediaSurfaceActiveReason = reason;
        if (!active) {
            this.hoverRecords.clear();
            this.applyHoverEnvelope(false, `${reason}:inactive-clear-hover`);
        }
        else {
            this.applyHoverEnvelope(this.hasAnyHover(), `${reason}:active-reconcile`);
        }
        this.refreshVideoMorphEligibility(reason);
        notifyXRInteractionTargetStateChanged(this.bound.hitProxy, reason);
    }
    presentPlaybackSnapshot(snapshot, reason = "playback-snapshot") {
        if (!this.bound || !snapshot)
            return;
        if (snapshot.cardIndex !== null && snapshot.cardIndex !== this.bound.cardIndex)
            return;
        this.lastSnapshot = snapshot;
        const progress = clamp01(snapshot.progress);
        const trackWidth = finite(this.bound.progressTrack.userData.jamosXRProjectsMediaProgressTrackWidth, this.bound.expandedWidth * 0.58);
        this.bound.progressFill.scale.x = progress;
        this.bound.progressFill.position.x = -trackWidth * 0.5 + trackWidth * progress * 0.5;
        this.bound.progressThumb.position.x = -trackWidth * 0.5 + trackWidth * progress;
        this.bound.progressTrack.userData.jamosXRProjectsMediaProgress = progress;
        this.bound.progressTrack.userData.jamosXRProjectsMediaCurrentTime = snapshot.currentTime;
        this.bound.progressTrack.userData.jamosXRProjectsMediaDuration = snapshot.duration;
        this.updateAuthoredControlsPlaybackVisual(snapshot);
        this.updateMediaTimeStatus(snapshot);
        const playButton = this.bound.playPauseButton;
        if (playButton) {
            const playing = snapshot.state === "playing";
            playButton.userData.jamosXRProjectsMediaPlaybackState = snapshot.state;
            playButton.userData.jamosXRProjectsMediaControlVisual = playing ? "pause" : snapshot.state === "ended" ? "replay" : "play";
            playButton.material.opacity = playing ? 1 : 0.86;
        }
        this.bound.controlsRoot.userData.jamosXRProjectsMediaPlaybackState = snapshot.state;
        this.bound.controlsRoot.userData.jamosXRProjectsMediaError = snapshot.error;
        this.bound.mediaSurface.userData.jamosXRProjectsPlaybackState = snapshot.state;
        this.bound.mediaSurface.userData.jamosXRProjectsPlaybackError = snapshot.error;
        this.bound.mediaSurface.userData.jamosXRProjectsPlaybackProgress = progress;
        this.bound.mediaSurface.userData.jamosXRProjectsVideoSourceMode = snapshot.sourceMode;
        this.bound.mediaSurface.userData.jamosXRProjectsVideoUrl = snapshot.videoUrl;
        this.bound.mediaSurface.userData.jamosXRProjectsAuthoredVideoUrl = snapshot.authoredVideoUrl;
        this.bound.mediaSurface.userData.jamosXRProjectsFallbackVideoUrl = snapshot.fallbackVideoUrl;
        this.bound.mediaSurface.userData.jamosXRProjectsFallbackUsed = snapshot.fallbackUsed;
        this.bound.mediaSurface.userData.jamosXRProjectsFallbackReason = snapshot.fallbackReason;
        this.options.requestFiniteFrameWork?.(`xr-project-media-controls:${reason}`);
    }
    unregister(reason = "unregister") {
        this.authoredControlsGeneration += 1;
        if (this.bound) {
            const media = this.bound.mediaSurface;
            this.resetVideoPresentationImmediate(`${reason}:unbind`);
            this.bound.videoMorphControl?.dispose(`${reason}:unbind`);
            this.bound.videoMorphControl = null;
            this.videoMorphScaleController.releaseSpotlightBinding(`${reason}:video-morph-release`);
            this.sendCommand({ type: "unbind", reason: this.resolveUnbindReason(reason) });
            this.hoverRecords.clear();
            this.applyHoverEnvelope(false, `${reason}:clear-hover`);
            try {
                detachXRInteractionTarget(this.bound.hitProxy);
            }
            catch { }
            for (const control of this.bound.controlBindings) {
                try {
                    detachXRInteractionTarget(control.button);
                }
                catch { }
                notifyXRInteractionTargetStateChanged(control.button, `${reason}:media-control-unregister`);
            }
            disposeAuthoredControlsVisual(this.bound.authoredControls);
            this.bound.authoredControls = null;
            try {
                this.bound.controlsRoot.parent?.remove(this.bound.controlsRoot);
            }
            catch { }
            try {
                this.bound.hitProxy.parent?.remove(this.bound.hitProxy);
            }
            catch { }
            try {
                this.bound.hitProxy.geometry?.dispose?.();
            }
            catch { }
            try {
                this.bound.hitProxy.material?.dispose?.();
            }
            catch { }
            try {
                this.bound.controlsRoot.traverse((obj) => {
                    const mesh = obj;
                    if (mesh.isMesh) {
                        try {
                            mesh.geometry?.dispose?.();
                        }
                        catch { }
                        const material = mesh.material;
                        if (Array.isArray(material))
                            material.forEach((m) => { try {
                                m.dispose?.();
                            }
                            catch { } });
                        else
                            try {
                                material?.dispose?.();
                            }
                            catch { }
                    }
                });
            }
            catch { }
            notifyXRInteractionTargetStateChanged(media, `${reason}:media-surface-unregister`);
            media.userData.jamosXRProjectsSpotlitMediaSurfaceTarget = false;
        }
        this.bound = null;
        this.boundKey = "";
        this.hoverRecords.clear();
        this.mediaSurfaceHovered = false;
        this.hoveredMediaControl = null;
        this.pressedMediaControl = null;
        this.lastSnapshot = null;
    }
    dispose() {
        this.unregister("dispose");
        try {
            this.unsubscribeVideoMorphScaleController();
        }
        catch { }
        if (this.ownsVideoMorphScaleController)
            this.videoMorphScaleController.dispose("media-presenter-dispose");
    }
    getReport() {
        return {
            role: "XRProjectMediaSurfacePresenter",
            authority: "PASS69.150-XRProjectMediaSurfacePresenter",
            bound: !!this.bound,
            hovered: this.hasAnyHover(),
            mediaSurfaceHovered: this.mediaSurfaceHovered,
            hoveredMediaControl: this.hoveredMediaControl,
            hoverSourceCount: this.hoverRecords.size,
            pressedMediaControl: this.pressedMediaControl,
            controlsVisible: this.bound?.controlsRoot.visible ?? false,
            authoredControlsLoaded: !!this.bound?.authoredControls,
            authoredControlsVisible: this.bound?.authoredControls?.root.visible ?? false,
            authoredControlsOpacity: this.bound?.authoredControls?.root.visible ? 1 : 0,
            authoredControlsPeekProgress: this.bound?.controlsEnvelope ?? null,
            authoredControlsTarget: this.bound?.controlsEnvelopeTarget ?? null,
            authoredControlsSiblingOfPrimitiveProxy: true,
            authoredControlsLocalMaskOnly: false,
            authoredControlsFragmentClipRemoved: true,
            timeDisplayActive: !!this.bound?.authoredControls?.timeDisplayRoot?.visible,
            timeDisplayOrder: "duration-left/current-right",
            timeDisplayRevision: this.bound?.timeStatus.revision ?? null,
            correctedCloseVisualEmbedded: true,
            mediaTimeStatus: this.bound?.timeStatus ?? null,
            closeControlReadyPressOnly: true,
            closePressActive: this.bound?.closePressActive ?? false,
            mediaControlTargets: this.bound?.controlBindings.map((entry) => entry.role) ?? [],
            cardIndex: this.bound?.cardIndex ?? null,
            projectId: this.bound?.projectId ?? null,
            sourceMode: this.lastSnapshot?.sourceMode ?? this.bound?.videoAsset.sourceMode ?? null,
            videoUrl: this.lastSnapshot?.videoUrl ?? this.bound?.videoAsset.authoredVideoUrl ?? null,
            authoredVideoUrl: this.bound?.videoAsset.authoredVideoUrl ?? null,
            fallbackVideoUrl: this.bound?.videoAsset.fallbackVideoUrl ?? null,
            fallbackUsed: this.lastSnapshot?.fallbackUsed ?? false,
            fallbackReason: this.lastSnapshot?.fallbackReason ?? null,
            targetId: this.bound?.targetId ?? null,
            exactMediaSurface: this.bound?.mediaSurface?.name ?? null,
            priority: 96,
            controlPriority: 115,
            progressPriority: 120,
            hitProxy: this.bound?.hitProxy?.name ?? null,
            controllerOnly: true,
            rayTerminatesOnPosterVideoSurface: true,
            proxyMatchesVisibleScreen: true,
            controlsVisibleWhileSurfaceOrAnyControlHovered: true,
            surfaceToControlTransferSelfCancellationRemoved: true,
            directTypedPlaybackCommands: true,
            windowCustomEventTransport: false,
            progressSeekImplemented: true,
            videoMorphScaleController: this.videoMorphSnapshot,
            videoMorphControl: this.bound?.videoMorphControl?.getReport() ?? null,
            videoPresentationActive: this.bound?.presentationActive ?? false,
            videoPresentationTargetMode: this.bound?.presentationTargetMode ?? "default",
            videoPresentationApexMultiplier: XR_PROJECTS_VIDEO_APEX_MAX_SCALE_MULTIPLIER,
            theaterAtmosphereBlend: this.bound?.theaterBlend ?? 0,
            theaterAtmosphereBaseMaxBlend: XR_PROJECTS_VIDEO_THEATER_BASE_MAX_BLEND,
            theaterAtmosphereApexBlend: XR_PROJECTS_VIDEO_THEATER_APEX_BLEND,
            videoPresentationParent: this.bound?.mediaSurface.parent?.name ?? null,
            videoPresentationOriginalParent: this.bound?.originalParent?.name ?? null,
            playbackState: this.lastSnapshot?.state ?? null,
            dockHoverStateShared: false,
            folderTriggerEligibilityShared: false,
            expandedWidth: this.bound?.expandedWidth ?? null,
            expandedHeight: this.bound?.expandedHeight ?? null,
            collapsedScale: this.bound?.collapsedScale ?? null,
            dockElevatedYOffset: this.bound?.dockElevatedYOffset ?? null,
            layoutSource: this.bound?.layoutSource ?? null,
            posterAspect: this.bound?.posterAspect ?? null,
            hostCardScaleMultiplier: this.bound?.hostCardScaleMultiplier ?? 1,
            hostCardInverseScaleCompensation: 1,
            hostCardScalePolicy: "PASS69.409-card-maximize-naturally-rescales-embedded-project-poster-video",
            defaultEmbeddedFrontOffsetMeters: XR_PROJECTS_MEDIA_DEFAULT_FRONT_OFFSET,
            spotlightEntryActive: this.bound?.entryActive ?? false,
            spotlightEntryProgress: this.bound?.entryStarted
                ? clamp01((this.bound?.entryElapsed ?? 0) / Math.max(0.001, this.bound?.entryDuration ?? 1))
                : 1,
            spotlightEntryDurationSeconds: this.bound?.entryDuration ?? PROJECTS_MEDIA_SPOTLIGHT_ENTRY_DURATION_SECONDS,
            cardSurfaceZ: this.bound?.cardSurfaceZ ?? null,
            finalFrontZ: this.bound?.finalFrontZ ?? null,
            poseAuthority: "PASS69.183-XRProjectMediaSurfacePresenter",
            policy: "exact-control-priority-combined-per-source-hover-direct-xr-playback-authority-card-surface-frontZ-aspect-morph",
        };
    }
    resolveHoverSource(context) {
        if (context?.sourceId)
            return context.sourceId;
        if (context?.controllerIndex !== null && context?.controllerIndex !== undefined)
            return `controller-${context.controllerIndex}`;
        if (context?.handedness && context.handedness !== "none")
            return `controller-${context.handedness}`;
        return "legacy-hover-source";
    }
    getOrCreateHoverRecord(sourceId) {
        const existing = this.hoverRecords.get(sourceId);
        if (existing)
            return existing;
        const record = { surface: false, control: null };
        this.hoverRecords.set(sourceId, record);
        return record;
    }
    setSurfaceHovered(hovered, reason, context) {
        if (!this.bound)
            return;
        const sourceId = this.resolveHoverSource(context);
        const record = this.getOrCreateHoverRecord(sourceId);
        record.surface = hovered;
        if (!record.surface && !record.control)
            this.hoverRecords.delete(sourceId);
        this.bound.mediaSurface.userData.jamosXRProjectsMediaSurfaceHoverReason = reason;
        this.scheduleHoverReconcile(reason);
    }
    setMediaControlHovered(role, hovered, context) {
        if (!this.bound)
            return;
        const sourceId = this.resolveHoverSource(context);
        const record = this.getOrCreateHoverRecord(sourceId);
        if (hovered)
            record.control = role;
        else if (record.control === role)
            record.control = null;
        if (!record.surface && !record.control)
            this.hoverRecords.delete(sourceId);
        const control = this.bound.controlBindings.find((entry) => entry.role === role);
        if (control)
            control.button.userData.jamosXRProjectsMediaControlHovered = hovered;
        this.scheduleHoverReconcile(`control-${role}-${hovered ? "enter" : "exit"}`);
    }
    scheduleHoverReconcile(reason) {
        if (this.hoverReconcileQueued)
            return;
        this.hoverReconcileQueued = true;
        queueMicrotask(() => {
            this.hoverReconcileQueued = false;
            this.applyHoverEnvelope(this.hasAnyHover(), reason);
        });
    }
    hasAnyHover() {
        for (const record of this.hoverRecords.values()) {
            if (record.surface || record.control)
                return true;
        }
        return false;
    }
    applyHoverEnvelope(visible, reason) {
        if (!this.bound)
            return;
        this.mediaSurfaceHovered = [...this.hoverRecords.values()].some((record) => record.surface);
        this.hoveredMediaControl = null;
        for (const record of this.hoverRecords.values()) {
            if (record.control) {
                this.hoveredMediaControl = record.control;
                break;
            }
        }
        const changed = this.bound.controlsRoot.visible !== visible;
        const previousEnvelopeTarget = this.bound.controlsEnvelopeTarget;
        this.bound.controlsEnvelopeTarget = visible ? 1 : 0;
        this.bound.controlsRoot.visible = this.bound.active;
        this.bound.videoMorphControl?.setVisible(visible, `${reason}:video-scale-hover-envelope`);
        this.bound.controlsRoot.userData.jamosXRInputActive = false;
        this.bound.controlsRoot.userData.ignoreXRRaycast = true;
        this.bound.controlsRoot.userData.jamosXRProjectsMediaControlEnvelopeTarget = this.bound.controlsEnvelopeTarget;
        if (this.bound.authoredControls) {
            if (visible)
                this.bound.authoredControls.root.visible = true;
        }
        else {
            // Preserve the original immediate primitive behavior as a load-failure
            // fallback. Once the authored visual arrives, only finite fade/peek work
            // is scheduled.
            this.bound.controlsEnvelope = this.bound.controlsEnvelopeTarget;
        }
        for (const control of this.bound.controlBindings) {
            control.button.userData.jamosXRInputActive = visible;
            control.button.userData.ignoreXRRaycast = !visible;
            if (!visible)
                control.button.userData.jamosXRProjectsMediaControlHovered = false;
            notifyXRInteractionTargetStateChanged(control.button, `${reason}:controls-${visible ? "shown" : "hidden"}`);
        }
        this.bound.mediaSurface.userData.jamosXRProjectsMediaSurfaceHovered = this.mediaSurfaceHovered;
        this.bound.mediaSurface.userData.jamosXRProjectsMediaHoverEnvelopeActive = visible;
        this.bound.cardRoot.userData.jamosXRProjectsMediaSurfaceHovered = this.mediaSurfaceHovered;
        this.bound.cardRoot.userData.jamosXRProjectsMediaHoverEnvelopeActive = visible;
        if (changed || previousEnvelopeTarget !== this.bound.controlsEnvelopeTarget) {
            this.options.requestFiniteFrameWork?.(`xr-project-media-hover:${visible ? "show" : "hide"}`);
        }
    }
    activateMediaControl(role, context) {
        if (!this.bound || !this.bound.controlsRoot.visible)
            return;
        let outcome;
        if (role === "close-ready") {
            if (!this.isVideoMaximizedControlMode()) {
                outcome = {
                    accepted: false,
                    state: this.lastSnapshot?.state ?? "unbound",
                    reason: "Close/Return Default control is intentionally inert at default video scale.",
                };
            }
            else {
                this.startCloseReadyPress(context);
                const accepted = this.videoMorphScaleController.requestDefault("maximized-video-close-control-return-default");
                outcome = {
                    accepted,
                    state: this.lastSnapshot?.state ?? "unbound",
                    reason: accepted
                        ? "Maximized video Close control requested return to default scale."
                        : "Return-to-default request was not accepted by the video scale authority.",
                };
            }
        }
        else if (role === "peek-back")
            outcome = this.sendCommand({ type: "seek-relative", seconds: -10 });
        else if (role === "peek-forward")
            outcome = this.sendCommand({ type: "seek-relative", seconds: 10 });
        else if (role === "progress-seek")
            outcome = this.sendCommand({ type: "seek-normalized", progress: this.resolveSeekProgress(context) });
        else
            outcome = this.sendCommand({ type: "toggle-play-pause" });
        this.pressedMediaControl = outcome.accepted ? role : null;
        this.bound.mediaSurface.userData.jamosXRProjectsPressedMediaControl = this.pressedMediaControl;
        this.bound.mediaSurface.userData.jamosXRProjectsMediaCommandAccepted = outcome.accepted;
        this.bound.mediaSurface.userData.jamosXRProjectsMediaCommandOutcome = outcome.reason;
        this.bound.mediaSurface.userData.jamosXRProjectsMediaCommandSource = context?.sourceId ?? context?.handedness ?? "controller";
        queueMicrotask(() => {
            this.pressedMediaControl = null;
            if (this.bound)
                this.bound.mediaSurface.userData.jamosXRProjectsPressedMediaControl = null;
        });
    }
    moveMediaSeekControl(context) {
        if (!this.bound)
            return false;
        const outcome = this.sendCommand({ type: "seek-normalized", progress: this.resolveSeekProgress(context) });
        this.bound.mediaSurface.userData.jamosXRProjectsMediaScrubAccepted = outcome.accepted;
        this.bound.mediaSurface.userData.jamosXRProjectsMediaScrubSource = context?.sourceId ?? context?.handedness ?? "unknown";
        return outcome.accepted;
    }

    resolveSeekProgress(context) {
        if (!this.bound)
            return this.lastSnapshot?.progress ?? 0;
        const track = this.bound.progressTrack;
        const width = finite(track.userData.jamosXRProjectsMediaProgressTrackWidth, this.bound.expandedWidth * 0.58);
        const point = context?.worldPoint;
        if (!point)
            return this.lastSnapshot?.progress ?? 0;
        const local = track.worldToLocal(point.clone());
        return clamp01(local.x / Math.max(0.001, width) + 0.5);
    }
    activateMediaSurface(context) {
        if (!this.bound)
            return;
        const outcome = this.sendCommand({ type: "toggle-play-pause" });
        this.bound.mediaSurface.userData.jamosXRProjectsMediaSurfaceActivatedAt = nowMs();
        this.bound.mediaSurface.userData.jamosXRProjectsMediaSurfaceActivatedContext = {
            sourceId: context?.sourceId ?? null,
            handedness: context?.handedness ?? "none",
            controllerIndex: context?.controllerIndex ?? null,
            interactionType: context?.interactionType ?? "trigger-press",
            accepted: outcome.accepted,
            outcome: outcome.reason,
        };
    }
    sendCommand(command) {
        const fallbackState = this.lastSnapshot?.state ?? "unbound";
        const outcome = this.options.dispatchMediaCommand?.(command) ?? {
            accepted: false,
            state: fallbackState,
            reason: "No XRProjectVideoPlaybackAuthority command sink is connected.",
        };
        this.presentPlaybackSnapshot(this.options.getPlaybackSnapshot?.() ?? null, `command:${command.type}`);
        return outcome;
    }
    resolveUnbindReason(reason) {
        if (/dispose/i.test(reason))
            return "dispose";
        if (/rebind/i.test(reason))
            return "rebind";
        if (/section|route/i.test(reason))
            return "section-exit";
        if (/session/i.test(reason))
            return "session-exit";
        if (/close-first/i.test(reason))
            return "projects-close-first";
        return "presenter-unregister";
    }
}
export default XRProjectMediaSurfacePresenter;
