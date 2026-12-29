import * as THREE from "three";
import { createGLTFLoader } from "./gltf/createGLTFLoader.js";
import { registerAuthoredXRUIRoot, setXRBakedUIRootOpacity, unregisterXRBakedUILuminanceRoot } from "./xr/assets/JamOSXRBakedUILuminanceAuthority.js";
export const XR_CARD_PANEL_SHELL_URLS = {
    rounded: "/assets/xr/layout_and_cards/card_shells/assembled_panel_window_rounded_baked_3d.glb",
    rect: "/assets/xr/layout_and_cards/card_shells/assembled_panel_window_rect_baked_3d.glb",
    "portrait-border": "/xr_ui/layout_and_cards/card_shells/portrait_card_border_frame_baked_3d.glb",
    "pill-border": "/assets/xr/layout_and_cards/card_shells/pill_button_border_frame_baked_3d.glb",
};
const warnedMissing = new Set();
function warnOnce(key, ...args) {
    if (warnedMissing.has(key))
        return;
    warnedMissing.add(key);
    try {
        console.warn(...args);
    }
    catch { }
}
function createShellMaterialContract(kind, sourceUrl) {
    return {
        id: `xr-card-shell-${kind}`,
        src: sourceUrl,
        kind: 'card-shell',
        owner: 'XRCardPanelShellAssetCache',
        semanticRole: `authored-${kind}-card-shell`,
        activation: 'lazy',
        visibleWhen: 'owning XR card/panel shell is visible',
        dormantWhen: 'owning XR card/panel shell is hidden or disposed',
        disposePolicy: 'dispose-on-close',
        updatePolicy: 'dirty-only',
    };
}
export class XRCardPanelShellAssetCache {
    urls;
    loader = createGLTFLoader();
    records = new Map();
    constructor(urls = XR_CARD_PANEL_SHELL_URLS) {
        this.urls = urls;
    }
    preload(kind) {
        if (kind === "fallback-procedural" || kind === "frosted-maximized") {
            const url = this.urls[kind];
            if (!url) {
                warnOnce(`missing-shell-url:${kind}`, `[Pass69.21][XRCardShell] ${kind} shell asset is not present; procedural fallback remains active.`);
                return Promise.resolve(null);
            }
        }
        const url = this.urls[kind];
        if (!url)
            return Promise.resolve(null);
        return this.load(kind, url).then((record) => record).catch(() => null);
    }
    preloadDefaults() {
        void this.preload("rounded");
        void this.preload("rect");
        void this.preload("portrait-border");
        void this.preload("pill-border");
        void this.preload("frosted-maximized");
    }
    registerRuntimePrototype(kind, sourceRoot, sourceUrl = 'runtime-authored-prototype') {
        if (!sourceRoot || kind === 'fallback-procedural')
            return false;
        const root = sourceRoot.clone(true);
        root.name = `XRCardPanelShellPrototype_${kind}_RuntimeAuthored`;
        root.userData = {
            ...(root.userData ?? {}),
            jamosStaticCardShellPrototype: true,
            shellKind: kind,
            sourceUrl,
            jamosXRRuntimeAuthoredPrototype: true,
        };
        root.traverse((obj) => {
            obj.frustumCulled = false;
            obj.userData = { ...(obj.userData ?? {}), jamosStaticCardShellPrototype: true, shellKind: kind, sourceUrl, jamosXRRuntimeAuthoredPrototype: true };
            const mesh = obj;
            if (!mesh.isMesh)
                return;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
        });
        const previous = this.records.get(kind);
        const record = {
            kind,
            root,
            sourceUrl,
            loaded: true,
            failed: false,
            promise: null,
            error: undefined,
        };
        this.records.set(kind, record);
        try {
            if (previous?.root && previous.root !== root)
                previous.root.clear();
        }
        catch { }
        return true;
    }
    createInstance(kind, opts) {
        const url = this.urls[kind];
        if (!url || kind === "fallback-procedural")
            return null;
        const container = new THREE.Group();
        container.name = opts.name ?? `XRCardPanelShell_${kind}`;
        container.userData = { ...(container.userData ?? {}), jamosStaticCardShell: true, shellKind: kind, sourceUrl: url };
        container.visible = false;
        let disposed = false;
        let managedModel = null;
        const installPrototype = (prototype) => {
            if (disposed || !prototype?.loaded || prototype.failed)
                return;
            if (managedModel)
                unregisterXRBakedUILuminanceRoot(managedModel);
            container.clear();
            managedModel = null;
            const root = prototype.root.clone(true);
            root.name = `${container.name}_Model`;
            root.userData = { ...(root.userData ?? {}), jamosStaticCardShell: true, shellKind: kind, sourceUrl: url };
            root.traverse((obj) => {
                const mesh = obj;
                obj.userData = { ...(obj.userData ?? {}), jamosStaticCardShell: true, shellKind: kind };
                obj.frustumCulled = false;
                if (!mesh.isMesh)
                    return;
                mesh.renderOrder = opts.renderOrder ?? mesh.renderOrder;
                mesh.castShadow = false;
                mesh.receiveShadow = false;
            });
            const box = new THREE.Box3().setFromObject(root);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            root.position.sub(center);
            const sx = opts.targetWidth / Math.max(0.0001, size.x);
            const sy = opts.targetHeight / Math.max(0.0001, size.y);
            const scale = Math.min(Math.abs(sx), Math.abs(sy));
            root.scale.setScalar(Number.isFinite(scale) && scale > 0 ? scale : 1);
            registerAuthoredXRUIRoot(root, createShellMaterialContract(kind, url));
            managedModel = root;
            container.add(root);
            container.userData.loaded = true;
        };
        const existing = this.records.get(kind);
        if (existing?.loaded && !existing.failed)
            installPrototype(existing);
        else
            void this.preload(kind).then(installPrototype);
        return {
            kind,
            root: container,
            setVisible(visible) { container.visible = !!visible; },
            setOpacity(opacity) {
                const o = THREE.MathUtils.clamp(Number(opacity), 0, 1);
                if (managedModel)
                    setXRBakedUIRootOpacity(managedModel, o);
            },
            dispose() {
                disposed = true;
                if (managedModel)
                    unregisterXRBakedUILuminanceRoot(managedModel);
                managedModel = null;
                if (container.parent)
                    container.parent.remove(container);
                container.clear();
            },
        };
    }
    getReport() {
        const shells = {};
        for (const [kind, record] of this.records) {
            shells[kind] = {
                sourceUrl: record.sourceUrl,
                loaded: record.loaded,
                failed: record.failed,
                childCount: record.root.children.length,
                error: record.error instanceof Error ? record.error.message : record.error ? String(record.error) : null,
            };
        }
        return { shells };
    }
    load(kind, url) {
        const existing = this.records.get(kind);
        if (existing?.loaded)
            return Promise.resolve(existing);
        if (existing?.promise)
            return existing.promise;
        const record = existing ?? {
            kind,
            root: new THREE.Group(),
            sourceUrl: url,
            loaded: false,
            failed: false,
            promise: null,
        };
        record.sourceUrl = url;
        record.failed = false;
        this.records.set(kind, record);
        record.promise = new Promise((resolve, reject) => {
            this.loader.load(url, (gltf) => {
                const root = (gltf.scene || new THREE.Group());
                root.name = `XRCardPanelShellPrototype_${kind}`;
                root.userData = { ...(root.userData ?? {}), jamosStaticCardShellPrototype: true, shellKind: kind, sourceUrl: url };
                root.traverse((obj) => {
                    obj.frustumCulled = false;
                    obj.userData = { ...(obj.userData ?? {}), jamosStaticCardShellPrototype: true, shellKind: kind };
                    const mesh = obj;
                    if (!mesh.isMesh)
                        return;
                    mesh.castShadow = false;
                    mesh.receiveShadow = false;
                });
                record.root = root;
                record.loaded = true;
                record.failed = false;
                record.error = undefined;
                resolve(record);
            }, undefined, (error) => {
                record.failed = true;
                record.loaded = false;
                record.error = error;
                warnOnce(`shell-load-failed:${kind}`, `[Pass69.21][XRCardShell] failed to load ${kind} shell: ${url}`, error);
                reject(error);
            });
        }).finally(() => {
            record.promise = null;
        });
        return record.promise;
    }
}
export const sharedXRCardPanelShellAssetCache = new XRCardPanelShellAssetCache();
