import * as THREE from 'three';
import { createGLTFLoader } from '../../gltf/createGLTFLoader.js';
import { attachXRSectionalWhiteHalo, configureXRSectionalWhiteGlowMaterial, createXRSectionalWhiteHaloMaterial, } from './XRSectionalWhiteGlowMaterial.js';
import { XR_SECTION_IDENTITY_ELEVATION_METERS } from '../layout/XRSectionIdentityElevation.js';
export const XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION = 'jacob-a-martin-xr-portfolio-experience-home';
export const XR_SECTIONAL_DIRECTIVE_BRANCH_NAMES = {
    home: 'home parent',
    about: 'about parent',
    projects: 'projects parent',
    skills: 'skills parent',
    contact: 'contact parent',
    settings: 'settings parent',
};
export const XR_SECTIONAL_DIRECTIVE_SEQUENCE_MANIFEST = {
    home: ['H_mesh', 'O_mesh 1', 'M_mesh', 'E_mesh'],
    about: [
        'A_mesh_about_me_0',
        'B_mesh_about_me_1',
        'O_mesh_about_me_2',
        'U_mesh_about_me_3',
        'T_mesh_about_me_4',
        'M_mesh_about_me_5',
        'E_mesh_about_me_6',
    ],
    projects: ['P_mesh 1', 'R_mesh', 'O_mesh 2', 'J_mesh 1', 'E_mesh 2', 'C_mesh 2', 'T_mesh 2', 'S_mesh'],
    skills: ['S_mesh_1', 'K_mesh', 'I_mesh', 'L_mesh', 'L_mesh 1', 'S_mesh_2'],
    contact: ['C_mesh', 'O_mesh', 'N_mesh', 'T_mesh', 'A_mesh', 'C_mesh 1', 'T_mesh 1'],
    settings: ['X_mesh', 'R_mesh 1', 'S_mesh_3', 'E_mesh 3', 'T_mesh_3', 'T_mesh_4', 'I_mesh 1', 'N_mesh 1', 'G_mesh', 'S_mesh_4'],
};
export const XR_SECTIONAL_POST_BOOT_HOME_SEQUENCE_MANIFEST = [
    'J_mesh', 'a_mesh', 'c_mesh', 'o_mesh', 'b_mesh',
    'A_mesh 1', 'period_mesh',
    'M_mesh 1', 'a_mesh 1', 'r_mesh', 't_mesh', 'i_mesh', 'n_mesh',
    'HomeIntro_X_mesh', 'HomeIntro_R_mesh',
    'P_mesh', 'o_mesh_1', 'r_mesh_1', 't_mesh 1', 'f_mesh', 'o_mesh_2', 'l_mesh', 'i_mesh_1', 'o_mesh_3',
    'E_mesh 1', 'x_mesh', 'p_mesh', 'e_mesh', 'r_mesh_2', 'i_mesh_2', 'e_mesh_1', 'n_mesh 1', 'c_mesh 1', 'e_mesh_2',
];
const LIVE_SECTIONS = ['home', 'about', 'projects', 'skills', 'contact', 'settings'];
const AUTHORED_ROOT_NAME = 'xr-section-title-typing-text-ROOT';
const POST_BOOT_HOME_BRANCH_NAME = 'Jacob a Martin experience parent';
const POST_BOOT_HOME_PHRASE_ROOT_NAME = 'Jacob_A_period_Martin_Portfolio_Experience_PARENT';
const POST_BOOT_HOME_XR_SOURCE_NAME = 'XR_PARENT';
const DEFAULT_ASSET_URL = './assets/xr/text/sectional-directive/xr-section-title-typing-text.glb';
/** Loads and normalizes the one authored sectional GLB exactly once. */
export class XRSectionalDirectiveAuthoredGLBPresenter {
    surfaceRoot = new THREE.Group();
    authoredPhraseHost = new THREE.Group();
    invisibleSurfacePlane;
    loader = createGLTFLoader();
    assetUrl;
    maximumWidthMeters;
    maximumHeightMeters;
    horizontalSafeMarginMeters;
    verticalSafeMarginMeters;
    sharedWhiteMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: false,
        opacity: 1,
        depthTest: true,
        depthWrite: true,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    sharedWhiteHaloMaterial = createXRSectionalWhiteHaloMaterial();
    presentations = new Map();
    postBootHomePresentation = null;
    preparePromise = null;
    prepared = false;
    anchorBound = false;
    loadedAssetCount = 0;
    importedMaterialCountDisposed = 0;
    surfaceWidthMeters = 1;
    surfaceHeightMeters = 0.2;
    presentationScale = 1;
    postBootHomePresentationScale = 1;
    postBootHomePreparationError = null;
    error = null;
    constructor(options = {}) {
        this.assetUrl = options.assetUrl ?? DEFAULT_ASSET_URL;
        this.maximumWidthMeters = options.maximumWidthMeters ?? 1.18;
        this.maximumHeightMeters = options.maximumHeightMeters ?? 0.18;
        this.horizontalSafeMarginMeters = options.horizontalSafeMarginMeters ?? 0.12;
        this.verticalSafeMarginMeters = options.verticalSafeMarginMeters ?? 0.08;
        configureXRSectionalWhiteGlowMaterial(this.sharedWhiteMaterial);
        this.surfaceRoot.name = 'SectionalDirectiveTextSurfaceRoot';
        this.surfaceRoot.userData.jamosXRSectionalDirectiveSurface = true;
        this.authoredPhraseHost.name = 'AuthoredPhraseHost';
        this.authoredPhraseHost.position.z = 0.012;
        const invisibleMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.001,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
        invisibleMaterial.colorWrite = false;
        this.invisibleSurfacePlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.2), invisibleMaterial);
        this.invisibleSurfacePlane.name = 'SectionalDirectiveInvisibleSurfacePlane';
        this.invisibleSurfacePlane.visible = true;
        this.invisibleSurfacePlane.position.z = -0.08;
        this.invisibleSurfacePlane.frustumCulled = false;
        this.invisibleSurfacePlane.userData.jamosXRInvisibleSurface = true;
        this.invisibleSurfacePlane.userData.jamosXRInputRegistrationActive = false;
        this.invisibleSurfacePlane.userData.jamosXRSectionEventsOnly = true;
        this.surfaceRoot.add(this.invisibleSurfacePlane, this.authoredPhraseHost);
    }
    prepare() {
        if (this.prepared)
            return Promise.resolve();
        if (this.preparePromise)
            return this.preparePromise;
        this.error = null;
        this.preparePromise = this.prepareInternal().catch((error) => {
            this.error = error instanceof Error ? error.message : String(error);
            // Allow a later explicit XR entry to retry a transient asset failure.
            this.preparePromise = null;
            throw error;
        });
        return this.preparePromise;
    }
    bindAnchor(anchor) {
        if (this.surfaceRoot.parent !== anchor) {
            this.surfaceRoot.parent?.remove(this.surfaceRoot);
            anchor.add(this.surfaceRoot);
        }
        // Position is exclusively owned by XRSectionIdentityTransformController.
        this.surfaceRoot.position.set(0, 0, 0);
        this.surfaceRoot.userData.jamosXRTransformAuthority = 'XRSectionIdentityTransformController:section-typing-position-only';
        this.surfaceRoot.rotation.set(0, 0, 0);
        this.surfaceRoot.scale.set(1, 1, 1);
        this.anchorBound = true;
    }
    getPresentation(section) {
        const presentation = this.presentations.get(section);
        if (!presentation)
            throw new Error(`Sectional directive presentation is not prepared: ${section}`);
        return presentation;
    }
    getPostBootHomePresentation() {
        if (!this.postBootHomePresentation) {
            throw new Error(`Sectional directive post-boot Home presentation is not prepared: ${this.postBootHomePreparationError ?? 'unknown error'}`);
        }
        return this.postBootHomePresentation;
    }
    get hasPostBootHomePresentation() {
        return !!this.postBootHomePresentation;
    }
    hideAll() {
        for (const presentation of this.presentations.values())
            this.hidePresentation(presentation);
        this.hidePresentation(this.postBootHomePresentation);
    }
    get isPrepared() {
        return this.prepared;
    }
    get isAnchorBound() {
        return this.anchorBound;
    }
    getReport() {
        let resolvedCharacterCount = 0;
        for (const presentation of this.presentations.values())
            resolvedCharacterCount += presentation.orderedCharacterMeshes.length;
        const postBootHomeCharacterCount = this.postBootHomePresentation?.orderedCharacterMeshes.length ?? 0;
        resolvedCharacterCount += postBootHomeCharacterCount;
        return {
            prepared: this.prepared,
            preparing: !!this.preparePromise && !this.prepared && !this.error,
            anchorBound: this.anchorBound,
            assetUrl: this.assetUrl,
            loadedAssetCount: this.loadedAssetCount,
            resolvedSections: [...this.presentations.keys()],
            resolvedCharacterCount,
            postBootHomePresentationPrepared: !!this.postBootHomePresentation,
            postBootHomeCharacterCount,
            postBootHomePresentationScale: this.postBootHomePresentationScale,
            postBootHomePreparationError: this.postBootHomePreparationError,
            sharedRuntimeMaterialCount: 2,
            runtimeMaterialShader: 'MeshBasicMaterial+plain-white-core+pass69.209-contour-faithful-uniform-scale-additive-shell',
            glowShaderEnabled: false,
            haloShaderEnabled: false,
            haloGeometryPolicy: 'shared-exact-geometry-uniform-local-scale',
            haloWhiteLinePolicy: 'no-fresnel-no-edges-no-backface-rim',
            haloScale: Number(this.sharedWhiteHaloMaterial.userData.jamosXRSectionalWhiteGlowProfile?.haloScale ?? 1),
            haloMeshCount: resolvedCharacterCount,
            haloOpacity: Number(this.sharedWhiteHaloMaterial.opacity ?? 0),
            haloIntensity: Number(this.sharedWhiteHaloMaterial.userData.jamosXRSectionalWhiteGlowProfile?.haloIntensity ?? 0),
            haloEffectiveAdditiveStrength: Number(this.sharedWhiteHaloMaterial.opacity ?? 0)
                * Number(this.sharedWhiteHaloMaterial.userData.jamosXRSectionalWhiteGlowProfile?.haloIntensity ?? 0),
            haloRenderOrderPolicy: 'after-core',
            additionalGlowDrawCallsPerVisibleCharacter: 1,
            importedMaterialCountDisposed: this.importedMaterialCountDisposed,
            invisiblePlaneVisible: this.invisibleSurfacePlane.visible,
            invisiblePlaneColorWrite: this.invisibleSurfacePlane.material.colorWrite,
            surfaceWidthMeters: this.surfaceWidthMeters,
            surfaceHeightMeters: this.surfaceHeightMeters,
            presentationScale: this.presentationScale,
            verticalElevationMeters: XR_SECTION_IDENTITY_ELEVATION_METERS,
            error: this.error,
        };
    }
    async prepareInternal() {
        const gltf = await this.loader.loadAsync(this.assetUrl);
        this.loadedAssetCount += 1;
        gltf.scene.updateMatrixWorld(true);
        const authoredRoot = this.requireUniqueNamedObject(gltf.scene, AUTHORED_ROOT_NAME);
        const importedMaterials = new Set();
        const normalizationHost = new THREE.Group();
        normalizationHost.name = 'SectionalDirectivePreparationNormalizationHost';
        let maximumUnscaledWidth = 0;
        let maximumUnscaledHeight = 0;
        for (const section of LIVE_SECTIONS) {
            const branchName = XR_SECTIONAL_DIRECTIVE_BRANCH_NAMES[section];
            const branch = this.cloneBranchAtAuthoredWorld(this.requireUniqueNamedObject(authoredRoot, branchName), branchName);
            const prepared = this.prepareNormalizedPresentation(section, branch, XR_SECTIONAL_DIRECTIVE_SEQUENCE_MANIFEST[section], importedMaterials, normalizationHost);
            maximumUnscaledWidth = Math.max(maximumUnscaledWidth, prepared.unscaledWidth);
            maximumUnscaledHeight = Math.max(maximumUnscaledHeight, prepared.unscaledHeight);
            this.presentations.set(section, prepared.presentation);
        }
        if (this.presentations.size !== LIVE_SECTIONS.length) {
            throw new Error(`Expected ${LIVE_SECTIONS.length} prepared sectional branches, got ${this.presentations.size}`);
        }
        let postBootHomeUnscaledWidth = 0;
        let postBootHomeUnscaledHeight = 0;
        this.postBootHomePresentation = null;
        this.postBootHomePreparationError = null;
        try {
            const introBranch = this.createPostBootHomeBranch(authoredRoot);
            const preparedIntro = this.prepareNormalizedPresentation(XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION, introBranch, XR_SECTIONAL_POST_BOOT_HOME_SEQUENCE_MANIFEST, importedMaterials, normalizationHost);
            this.postBootHomePresentation = preparedIntro.presentation;
            postBootHomeUnscaledWidth = preparedIntro.unscaledWidth;
            postBootHomeUnscaledHeight = preparedIntro.unscaledHeight;
        }
        catch (error) {
            // The session must retain its normal HOME text even if the optional
            // post-boot presentation cannot be assembled from an unexpected GLB.
            const incompleteIntroRoot = normalizationHost.getObjectByName(`SectionalDirectiveNormalized_${XR_SECTIONAL_POST_BOOT_HOME_PRESENTATION}`);
            if (incompleteIntroRoot) {
                incompleteIntroRoot.visible = false;
                normalizationHost.remove(incompleteIntroRoot);
            }
            this.postBootHomePreparationError = error instanceof Error ? error.message : String(error);
            this.postBootHomePresentation = null;
        }
        this.presentationScale = Math.min(this.maximumWidthMeters / Math.max(maximumUnscaledWidth, 0.0001), this.maximumHeightMeters / Math.max(maximumUnscaledHeight, 0.0001));
        this.authoredPhraseHost.scale.setScalar(this.presentationScale);
        let postBootHomeRelativeScale = 1;
        if (this.postBootHomePresentation) {
            postBootHomeRelativeScale = Math.min(1, this.maximumWidthMeters / Math.max(postBootHomeUnscaledWidth * this.presentationScale, 0.0001), this.maximumHeightMeters / Math.max(postBootHomeUnscaledHeight * this.presentationScale, 0.0001));
            this.applyNormalizedPresentationLocalScale(this.postBootHomePresentation, postBootHomeRelativeScale);
            this.postBootHomePresentationScale = this.presentationScale * postBootHomeRelativeScale;
        }
        else {
            this.postBootHomePresentationScale = this.presentationScale;
        }
        while (normalizationHost.children.length > 0) {
            this.authoredPhraseHost.add(normalizationHost.children[0]);
        }
        const visibleWidthMeters = Math.max(maximumUnscaledWidth * this.presentationScale, postBootHomeUnscaledWidth * this.presentationScale * postBootHomeRelativeScale);
        const visibleHeightMeters = Math.max(maximumUnscaledHeight * this.presentationScale, postBootHomeUnscaledHeight * this.presentationScale * postBootHomeRelativeScale);
        this.surfaceWidthMeters = visibleWidthMeters + this.horizontalSafeMarginMeters;
        this.surfaceHeightMeters = visibleHeightMeters + this.verticalSafeMarginMeters;
        this.invisibleSurfacePlane.geometry.dispose();
        this.invisibleSurfacePlane.geometry = new THREE.PlaneGeometry(this.surfaceWidthMeters, this.surfaceHeightMeters);
        for (const material of importedMaterials) {
            if (material === this.sharedWhiteMaterial)
                continue;
            material.dispose();
            this.importedMaterialCountDisposed += 1;
        }
        this.hideAll();
        this.prepared = true;
    }
    cloneBranchAtAuthoredWorld(originalBranch, branchName) {
        originalBranch.updateWorldMatrix(true, true);
        const branch = originalBranch.clone(true);
        branch.name = branchName;
        branch.matrix.copy(originalBranch.matrixWorld);
        branch.matrix.decompose(branch.position, branch.quaternion, branch.scale);
        branch.matrixAutoUpdate = true;
        return branch;
    }
    createPostBootHomeBranch(authoredRoot) {
        const branch = this.cloneBranchAtAuthoredWorld(this.requireUniqueNamedObject(authoredRoot, POST_BOOT_HOME_BRANCH_NAME), POST_BOOT_HOME_BRANCH_NAME);
        const phraseRoot = this.requireUniqueNamedObject(branch, POST_BOOT_HOME_PHRASE_ROOT_NAME);
        const martinRoot = this.requireUniqueNamedObject(branch, 'Martin_PARENT');
        const portfolioRoot = this.requireUniqueNamedObject(branch, 'Portfolio_PARENT');
        const experienceRoot = this.requireUniqueNamedObject(branch, 'Experience_PARENT');
        const xrRoot = this.requireUniqueNamedObject(authoredRoot, POST_BOOT_HOME_XR_SOURCE_NAME).clone(true);
        xrRoot.name = 'HomeIntro_XR_PARENT';
        xrRoot.position.set(0, 0, 0);
        xrRoot.rotation.set(0, 0, 0);
        xrRoot.scale.set(1, 1, 1);
        xrRoot.matrixAutoUpdate = true;
        const xCharacter = this.requireUniqueNamedObject(xrRoot, 'X_mesh');
        const rCharacter = this.requireUniqueNamedObject(xrRoot, 'R_mesh 1');
        xCharacter.name = this.toRuntimeNodeName('HomeIntro_X_mesh');
        rCharacter.name = this.toRuntimeNodeName('HomeIntro_R_mesh');
        phraseRoot.add(xrRoot);
        phraseRoot.updateWorldMatrix(true, true);
        const martinBounds = this.measureObjectBoundsInSpace(martinRoot, phraseRoot);
        const portfolioBounds = this.measureObjectBoundsInSpace(portfolioRoot, phraseRoot);
        const xrBounds = this.measureObjectBoundsInSpace(xrRoot, phraseRoot);
        const authoredWordGap = Math.max(0.12, portfolioBounds.min.x - martinBounds.max.x);
        const xrWidth = Math.max(0.0001, xrBounds.max.x - xrBounds.min.x);
        xrRoot.position.x += martinBounds.max.x + authoredWordGap - xrBounds.min.x;
        const followingWordsShift = xrWidth + authoredWordGap;
        portfolioRoot.position.x += followingWordsShift;
        experienceRoot.position.x += followingWordsShift;
        phraseRoot.updateWorldMatrix(true, true);
        return branch;
    }
    prepareNormalizedPresentation(key, branch, requiredNames, importedMaterials, normalizationHost) {
        const normalizedRoot = new THREE.Group();
        normalizedRoot.name = `SectionalDirectiveNormalized_${key}`;
        normalizedRoot.add(branch);
        normalizationHost.add(normalizedRoot);
        const requiredRuntimeNames = requiredNames.map((name) => this.toRuntimeNodeName(name));
        const meshByName = new Map();
        const branchMeshNames = [];
        branch.traverse((object) => {
            if (!(object instanceof THREE.Mesh))
                return;
            branchMeshNames.push(object.name);
            if (meshByName.has(object.name))
                throw new Error(`Duplicate mesh node in ${branch.name}: ${object.name}`);
            meshByName.set(object.name, object);
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            for (const material of materials)
                if (material)
                    importedMaterials.add(material);
            object.material = this.sharedWhiteMaterial;
            object.castShadow = false;
            object.receiveShadow = false;
            object.frustumCulled = true;
            object.visible = false;
        });
        if (branchMeshNames.length !== requiredNames.length) {
            throw new Error(`${branch.name} expected ${requiredNames.length} meshes but resolved ${branchMeshNames.length}: ${branchMeshNames.join(', ')}`);
        }
        const requiredSet = new Set(requiredRuntimeNames);
        const unexpected = branchMeshNames.filter((name) => !requiredSet.has(name));
        if (unexpected.length > 0)
            throw new Error(`${branch.name} contains unexpected mesh nodes: ${unexpected.join(', ')}`);
        const orderedCharacterMeshes = requiredNames.map((authoredName, index) => {
            const runtimeName = requiredRuntimeNames[index];
            const mesh = meshByName.get(runtimeName);
            if (!mesh) {
                throw new Error(`${branch.name} is missing required character mesh: ${authoredName} (runtime name: ${runtimeName})`);
            }
            return mesh;
        });
        normalizedRoot.updateWorldMatrix(true, true);
        const initialBox = new THREE.Box3().setFromObject(normalizedRoot);
        if (initialBox.isEmpty())
            throw new Error(`${branch.name} has empty authored bounds`);
        const center = initialBox.getCenter(new THREE.Vector3());
        normalizedRoot.position.sub(center);
        normalizedRoot.userData.jamosXRSectionalDirectiveCenterOffset = normalizedRoot.position.clone();
        normalizedRoot.updateWorldMatrix(true, true);
        const normalizedBox = new THREE.Box3().setFromObject(normalizedRoot);
        const size = normalizedBox.getSize(new THREE.Vector3());
        // Attach the direct-XR halo only after authored bounds are measured so the
        // glow does not alter the established phrase scale or surface layout.
        for (const character of orderedCharacterMeshes) {
            if (!(character instanceof THREE.Mesh)) {
                throw new Error(`${branch.name} resolved a non-mesh character node: ${character.name}`);
            }
            attachXRSectionalWhiteHalo(character, this.sharedWhiteHaloMaterial);
        }
        normalizedRoot.visible = false;
        return {
            presentation: {
                section: key,
                phraseRoot: normalizedRoot,
                orderedCharacterMeshes,
            },
            unscaledWidth: size.x,
            unscaledHeight: size.y,
        };
    }
    applyNormalizedPresentationLocalScale(presentation, relativeScale) {
        const phraseRoot = presentation.phraseRoot;
        const centeringOffset = phraseRoot.userData.jamosXRSectionalDirectiveCenterOffset;
        const baseOffset = centeringOffset instanceof THREE.Vector3
            ? centeringOffset
            : phraseRoot.position.clone();
        phraseRoot.scale.setScalar(relativeScale);
        phraseRoot.position.copy(baseOffset).multiplyScalar(relativeScale);
        phraseRoot.updateWorldMatrix(true, true);
    }
    measureObjectBoundsInSpace(object, space) {
        object.updateWorldMatrix(true, true);
        space.updateWorldMatrix(true, false);
        const inverseSpace = space.matrixWorld.clone().invert();
        const bounds = new THREE.Box3();
        const corner = new THREE.Vector3();
        const localMatrix = new THREE.Matrix4();
        object.traverse((candidate) => {
            if (!(candidate instanceof THREE.Mesh))
                return;
            const geometry = candidate.geometry;
            if (!geometry.boundingBox)
                geometry.computeBoundingBox();
            const geometryBounds = geometry.boundingBox;
            if (!geometryBounds)
                return;
            localMatrix.multiplyMatrices(inverseSpace, candidate.matrixWorld);
            for (const x of [geometryBounds.min.x, geometryBounds.max.x]) {
                for (const y of [geometryBounds.min.y, geometryBounds.max.y]) {
                    for (const z of [geometryBounds.min.z, geometryBounds.max.z]) {
                        corner.set(x, y, z).applyMatrix4(localMatrix);
                        bounds.expandByPoint(corner);
                    }
                }
            }
        });
        if (bounds.isEmpty())
            throw new Error(`Cannot measure empty object bounds: ${object.name}`);
        return bounds;
    }
    hidePresentation(presentation) {
        if (!presentation)
            return;
        for (const mesh of presentation.orderedCharacterMeshes)
            mesh.visible = false;
        presentation.phraseRoot.visible = false;
    }
    requireUniqueNamedObject(root, name) {
        const found = this.findAllNamedObjects(root, name);
        if (found.length !== 1)
            throw new Error(`Expected exactly one object named "${name}", found ${found.length}`);
        return found[0];
    }
    findAllNamedObjects(root, name) {
        const runtimeName = this.toRuntimeNodeName(name);
        const found = [];
        root.traverse((object) => {
            if (object.name === name || object.name === runtimeName)
                found.push(object);
        });
        return found;
    }
    /**
     * GLTFLoader sanitizes glTF node names for Three.js animation/property paths.
     * Authored names containing spaces therefore arrive at runtime with underscores.
     * Keep the asset manifest readable while resolving the exact runtime name once.
     */
    toRuntimeNodeName(authoredName) {
        return THREE.PropertyBinding.sanitizeNodeName(authoredName);
    }
}
