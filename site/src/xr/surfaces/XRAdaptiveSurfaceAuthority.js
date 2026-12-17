import * as THREE from 'three';
const FALLBACK_PROJECT_CARD_LOCAL_WIDTH = 13.44;
const FALLBACK_PROJECT_CARD_LOCAL_HEIGHT = 7.15;
const PROJECT_MEDIA_WIDTH_RATIO = 0.955;
const PROJECT_MEDIA_FRONT_Z = 0.405;
const PROJECT_MEDIA_MIN_HEIGHT_RATIO = 0.42;
function setMountMetrics(group, width, height) {
    group.userData.jamosXRAdaptiveSurfaceMountWidth = width;
    group.userData.jamosXRAdaptiveSurfaceMountHeight = height;
}
function getOwnerLocalSize(owner) {
    owner.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(owner);
    const worldSize = new THREE.Vector3();
    box.getSize(worldSize);
    const worldScale = new THREE.Vector3();
    owner.getWorldScale(worldScale);
    const sx = Math.max(Math.abs(worldScale.x), 0.00001);
    const sy = Math.max(Math.abs(worldScale.y), 0.00001);
    const sz = Math.max(Math.abs(worldScale.z), 0.00001);
    return new THREE.Vector3(worldSize.x > 0 ? worldSize.x / sx : FALLBACK_PROJECT_CARD_LOCAL_WIDTH, worldSize.y > 0 ? worldSize.y / sy : FALLBACK_PROJECT_CARD_LOCAL_HEIGHT, worldSize.z > 0 ? worldSize.z / sz : 1);
}
export class XRAdaptiveSurfaceAuthority {
    cache = new WeakMap();
    resolveProjectCardSurface(owner, options) {
        const cacheKey = this.cacheKey(options);
        const cached = this.getCached(owner, cacheKey);
        if (cached)
            return cached;
        const target = this.findAuthoredProjectCardTarget(owner) ?? owner;
        const contract = this.createProjectCardContract(owner, target, options);
        this.setCached(owner, cacheKey, contract);
        return contract;
    }
    invalidate(owner) {
        this.cache.delete(owner);
    }
    resolveRouteCardSurface(owner, options) {
        const cacheKey = this.cacheKey(options);
        const cached = this.getCached(owner, cacheKey);
        if (cached)
            return cached;
        const target = owner;
        const contract = this.createProjectCardContract(owner, target, options);
        contract.owner.userData.jamosXRSurfaceAuthorityKind = 'route-card';
        contract.owner.userData.jamosXRRouteCardProfile = options.role;
        contract.owner.userData.jamosXRFrontStagePanelProfile = null;
        this.setCached(owner, cacheKey, contract);
        return contract;
    }
    resolveFrontStagePanelSurface(owner, options) {
        const cacheKey = this.cacheKey(options);
        const cached = this.getCached(owner, cacheKey);
        if (cached)
            return cached;
        const target = owner;
        const contract = this.createProjectCardContract(owner, target, options);
        contract.owner.userData.jamosXRSurfaceAuthorityKind = 'front-stage-panel';
        contract.owner.userData.jamosXRFrontStagePanelProfile = options.role;
        contract.owner.userData.jamosXRRouteCardProfile = null;
        contract.owner.userData.jamosXRPanelPlacementAuthority = 'XRFrontStagePanelAuthority';
        contract.owner.userData.jamosXRPanelIsImmersiveCardRailCard = false;
        contract.owner.userData.jamosXRPanelMustBeInFrontOfCardRail = true;
        this.setCached(owner, cacheKey, contract);
        return contract;
    }
    cacheKey(options) {
        return `${options.role}|${options.borderPolicy}`;
    }
    getCached(owner, key) {
        return this.cache.get(owner)?.get(key) ?? null;
    }
    setCached(owner, key, contract) {
        let byKey = this.cache.get(owner);
        if (!byKey) {
            byKey = new Map();
            this.cache.set(owner, byKey);
        }
        byKey.set(key, contract);
    }
    findAuthoredProjectCardTarget(root) {
        let exact = null;
        let fallback = null;
        root.traverse((obj) => {
            const n = String(obj.name ?? '').toLowerCase();
            if (!n)
                return;
            if (!exact && /immersive card rail project section card|project section card/.test(n))
                exact = obj;
            if (!fallback && /glass_backing_rounded|window_border_rounded/.test(n))
                fallback = obj;
        });
        return exact ?? fallback;
    }
    createProjectCardContract(owner, target, options) {
        const localSize = getOwnerLocalSize(owner);
        if (!Number.isFinite(localSize.x) || localSize.x <= 0.001)
            localSize.x = FALLBACK_PROJECT_CARD_LOCAL_WIDTH;
        if (!Number.isFinite(localSize.y) || localSize.y <= 0.001)
            localSize.y = FALLBACK_PROJECT_CARD_LOCAL_HEIGHT;
        const width = localSize.x;
        const height = localSize.y;
        const mediaWidth = THREE.MathUtils.clamp(width * PROJECT_MEDIA_WIDTH_RATIO, width * 0.86, width * 0.98);
        const dockY = -height * 0.172;
        const dockHeight = height * 0.085;
        const dockTop = dockY + dockHeight * 0.5;
        const glassTop = height * 0.5;
        const topInset = height * 0.045;
        const dockSafetyGap = height * 0.004;
        const mediaTop = glassTop - topInset;
        const mediaBottom = dockTop + dockSafetyGap;
        // PASS69_42: the Projects media screen is dock-bounded, not ratio-guessed.
        // Its bottom edge stays directly above the authored dock top edge, and its
        // top edge stays inside the authored glass top. Do not force a width-derived
        // or generic min-height that can create top overhang or pre-elevated layout.
        const mediaHeight = Math.max(height * PROJECT_MEDIA_MIN_HEIGHT_RATIO, mediaTop - mediaBottom);
        const mediaY = mediaBottom + mediaHeight * 0.5;
        const mediaZ = PROJECT_MEDIA_FRONT_Z;
        const root = new THREE.Group();
        root.name = `XRAdaptiveSurfaceContract_${options.role}`;
        root.userData.jamosXRAdaptiveSurfaceContractRoot = true;
        root.userData.jamosXRAdaptiveSurfaceRole = options.role;
        root.userData.jamosXRAdaptiveSurfaceReason = options.reason;
        owner.add(root);
        const media = this.mount(root, 'MediaMount');
        media.position.set(0, mediaY, mediaZ);
        setMountMetrics(media, mediaWidth, mediaHeight);
        const dock = this.mount(root, 'DockMount');
        dock.position.set(0, dockY, mediaZ + 0.015);
        setMountMetrics(dock, mediaWidth, dockHeight);
        const info = this.mount(root, 'InfoMount');
        info.position.set(0, -height * 0.315, mediaZ + 0.018);
        setMountMetrics(info, mediaWidth, height * 0.18);
        const title = this.mount(root, 'TitleMount');
        title.position.set(-mediaWidth * 0.48, height * 0.34, mediaZ + 0.016);
        setMountMetrics(title, mediaWidth, height * 0.12);
        const topRightChrome = this.mount(root, 'TopRightChromeMount');
        const buttonDiameter = 0.0145;
        const buttonInset = Math.max(0.035, height * 0.010);
        topRightChrome.position.set((width * 0.5) - buttonInset, (height * 0.5) - buttonInset, mediaZ + 0.065);
        topRightChrome.userData.jamosXRChromeButtonDiameter = buttonDiameter;
        topRightChrome.userData.jamosXRChromeHitDiameter = buttonDiameter;
        topRightChrome.userData.jamosXRChromeSizePolicy = 'fixed-small-card-local-button-user-authority';
        setMountMetrics(topRightChrome, buttonDiameter, buttonDiameter);
        const folderIconOrigin = this.mount(root, 'FolderIconOriginMount');
        folderIconOrigin.position.set(-mediaWidth * 0.065, -height * 0.172, mediaZ + 0.022);
        setMountMetrics(folderIconOrigin, height * 0.08, height * 0.08);
        const bounds = new THREE.Box3(new THREE.Vector3(-width / 2, -height / 2, -localSize.z / 2), new THREE.Vector3(width / 2, height / 2, localSize.z / 2));
        const center = new THREE.Vector3(0, 0, 0);
        const contract = {
            id: `${options.role}:${owner.uuid}`,
            role: options.role,
            owner,
            target,
            bounds,
            size: localSize.clone(),
            center,
            width,
            height,
            aspect: width / Math.max(height, 0.00001),
            frontZ: mediaZ,
            mediaZ,
            contentZ: mediaZ + 0.018,
            chromeZ: mediaZ + 0.065,
            hitZ: mediaZ + 0.09,
            cornerRadius: Math.min(mediaWidth, mediaHeight) * 0.055,
            mounts: { root, media, dock, info, title, topRightChrome, folderIconOrigin },
        };
        owner.userData.jamosXRAdaptiveSurfaceAuthority = 'authored-presenter-fitted';
        owner.userData.jamosXRAdaptiveSurfaceRole = options.role;
        owner.userData.jamosXRBorderPolicy = options.borderPolicy;
        owner.userData.jamosXRAdaptiveSurfaceReason = options.reason;
        owner.userData.jamosXRAdaptiveSurfaceMediaWidth = mediaWidth;
        owner.userData.jamosXRAdaptiveSurfaceMediaHeight = mediaHeight;
        owner.userData.jamosXRAdaptiveSurfaceMediaBottom = mediaBottom;
        owner.userData.jamosXRAdaptiveSurfaceMediaDockTop = dockTop;
        owner.userData.jamosXRAdaptiveSurfaceMediaBoundsPolicy = 'PASS69.116-expanded-projects-media-glass-top-to-dock-top-not-stuck-mini';
        owner.userData.jamosXRAdaptiveSurfacePerFrameScanning = false;
        owner.userData.jamosXRGlassProtrusionAllowed = false;
        owner.userData.jamosXRGlassCanBePresenter = false;
        owner.userData.jamosXRAdaptiveSurfaceCacheProfile = options.role;
        return contract;
    }
    mount(parent, suffix) {
        const g = new THREE.Group();
        g.name = `XRAdaptiveSurface_${suffix}`;
        g.userData.jamosXRAdaptiveSurfaceMount = suffix;
        parent.add(g);
        return g;
    }
}
