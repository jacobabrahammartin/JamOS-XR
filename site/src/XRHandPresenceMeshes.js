// ---------------------------------------------------------------------------
// XRHandPresenceMeshes — Pass 7I lifecycle-safe hand presence
//
// Visual-only left/right hand presence using Three.js XRHandModelFactory.
// This class owns only the created hand model Objects. The WebXR hand groups
// returned by renderer.xr.getHand(0/1) are persistent renderer-owned groups.
//
// IMPORTANT OWNERSHIP RULES:
// - Hand meshes are presence visuals only.
// - Hand meshes are never added to raycast targets.
// - Hand meshes carry no Jam OS semantic metadata.
// - Hand meshes do not activate anything directly.
// - Hand meshes are separate from the XRInputRaycaster hand pointer groups
//   (those carry the ray line and pinch raycaster).
// - Controllers and hands can coexist. Controllers are never auto-hidden
//   when hand meshes appear.
// - uninstall() removes and disposes Jam OS-owned hand model children, but does
//   not dispose the persistent renderer-owned hand groups.
// ---------------------------------------------------------------------------
import { XRHandModelFactory } from "three/examples/jsm/webxr/XRHandModelFactory.js";
import { disposeObjectTree } from "./XRSpatialUIPrimitives.js";
const HAND_MODEL_OWNERSHIP_FLAG = "__jamosHandPresenceModel";
const HAND_MODEL_NAME_PREFIX = "XRHandPresenceModel_";
export class XRHandPresenceMeshes {
    opts;
    factory;
    entries = [];
    scene;
    installed = false;
    debugVisible = true;
    constructor(opts) {
        this.opts = opts;
        this.factory = new XRHandModelFactory();
        this.scene = opts.scene;
        this.debugVisible = opts.debugVisible !== false;
    }
    /**
     * Install hand model groups into the scene.
     * Must be called after the XR session has started (i.e. from onImmersiveEnter).
     * Safe to call multiple times — guarded by installed flag.
     */
    install() {
        if (this.installed)
            return;
        this.installed = true;
        const profile = this.opts.profile ?? "spheres";
        for (let i = 0; i < 2; i++) {
            try {
                const handGroup = this.opts.renderer.xr.getHand(i);
                // renderer.xr.getHand(i) is persistent across XR enter/exit cycles.
                // Remove any stale Jam OS-owned hand model before attaching a new one.
                this.removeOwnedHandModels(handGroup);
                const handModel = this.factory.createHandModel(handGroup, profile);
                handModel.name = `${HAND_MODEL_NAME_PREFIX}${i}`;
                handModel.userData[HAND_MODEL_OWNERSHIP_FLAG] = true;
                handModel.visible = this.debugVisible;
                // Disable raycasting on all presence mesh children.
                // These meshes should never interfere with XR hit testing.
                handModel.traverse((child) => {
                    child.raycast = () => { };
                    child.userData[HAND_MODEL_OWNERSHIP_FLAG] = true;
                });
                handGroup.add(handModel);
                this.scene.add(handGroup);
                this.entries.push({ handGroup, handModel });
            }
            catch {
                // Graceful: if getHand(i) is unavailable, skip this hand.
            }
        }
    }
    /**
     * Presentation-only Developer Mode gate. Tracking and the renderer-owned
     * XR hand groups remain active regardless of this visibility state.
     */
    setDebugVisible(visible) {
        this.debugVisible = visible === true;
        for (const entry of this.entries)
            entry.handModel.visible = this.debugVisible;
    }
    /**
     * Remove Jam OS-created hand models from their persistent XR hand groups.
     * Safe to call on XR exit even if install was never called.
     */
    uninstall() {
        for (const entry of this.entries) {
            try {
                entry.handGroup.remove(entry.handModel);
                disposeObjectTree(entry.handModel);
                this.scene.remove(entry.handGroup);
            }
            catch { }
        }
        this.entries.length = 0;
        this.installed = false;
    }
    /**
     * Full disposal. Removes from scene and cleans up Jam OS-owned hand models.
     */
    dispose() {
        this.uninstall();
    }
    removeOwnedHandModels(handGroup) {
        for (const child of [...handGroup.children]) {
            const owned = child.userData?.[HAND_MODEL_OWNERSHIP_FLAG] === true
                || child.name.startsWith(HAND_MODEL_NAME_PREFIX);
            if (!owned)
                continue;
            try {
                handGroup.remove(child);
                disposeObjectTree(child);
            }
            catch { }
        }
    }
}
