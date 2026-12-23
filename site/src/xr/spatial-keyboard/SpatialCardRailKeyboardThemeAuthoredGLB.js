import * as THREE from 'three';
import { createGLTFLoader } from '../../gltf/createGLTFLoader.js';

export const SPATIAL_KEYBOARD_THEME_AUTHORED_GLB_URL = './assets/xr/spatial-keyboard/spatial_ui_set_preview.glb';

const COMPONENT_PREFIXES = Object.freeze({
    pill: 'Pill__',
    sun: 'Sun__',
    moon: 'Moon__',
});

function cloneComponent(sourceRoot, key) {
    const prefix = COMPONENT_PREFIXES[key];
    const root = new THREE.Group();
    root.name = `SpatialCardRailKeyboardAuthoredTheme_${key}`;
    const content = new THREE.Group();
    content.name = `${root.name}_Content`;
    root.add(content);

    const materialClones = new Map();
    const materials = [];
    sourceRoot.updateMatrixWorld(true);
    sourceRoot.traverse((object) => {
        if (!object?.isMesh || !String(object.name ?? '').startsWith(prefix))
            return;
        const clone = new THREE.Mesh(object.geometry, null);
        clone.name = `SpatialCardRailKeyboardAuthored_${object.name}`;
        clone.frustumCulled = false;
        clone.renderOrder = 866;
        object.matrixWorld.decompose(clone.position, clone.quaternion, clone.scale);
        const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
        const mapped = sourceMaterials.map((sourceMaterial) => {
            if (!sourceMaterial)
                return sourceMaterial;
            let material = materialClones.get(sourceMaterial.uuid);
            if (!material) {
                material = sourceMaterial.clone();
                material.transparent = true;
                material.depthTest = true;
                material.depthWrite = false;
                material.toneMapped = false;
                material.fog = false;
                material.userData = material.userData ?? {};
                material.userData.jamosXRThemeBaseOpacity = Number.isFinite(sourceMaterial.opacity) ? sourceMaterial.opacity : 1;
                materialClones.set(sourceMaterial.uuid, material);
                materials.push(material);
            }
            return material;
        });
        clone.material = Array.isArray(object.material) ? mapped : mapped[0];
        content.add(clone);
    });

    const bounds = new THREE.Box3().setFromObject(content);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    if (!bounds.isEmpty()) {
        bounds.getCenter(center);
        bounds.getSize(size);
        content.position.sub(center);
    }
    root.userData.jamosXRAuthoredBounds = Object.freeze({
        size: Object.freeze([size.x, size.y, size.z]),
        center: Object.freeze([center.x, center.y, center.z]),
    });
    return { key, root, content, materials, size };
}

function setComponentOpacity(component, multiplier) {
    const value = THREE.MathUtils.clamp(Number(multiplier) || 0, 0, 1);
    for (const material of component?.materials ?? []) {
        const base = Number(material?.userData?.jamosXRThemeBaseOpacity ?? 1);
        material.opacity = THREE.MathUtils.clamp(base * value, 0, 1);
        material.visible = material.opacity > 0.001;
    }
}

export async function loadSpatialCardRailKeyboardThemeAuthoredSet(url = SPATIAL_KEYBOARD_THEME_AUTHORED_GLB_URL) {
    const gltf = await createGLTFLoader().loadAsync(url);
    const sourceRoot = gltf?.scene ?? new THREE.Group();
    const root = new THREE.Group();
    root.name = 'SpatialCardRailKeyboardAuthoredThemeSet';
    const pill = cloneComponent(sourceRoot, 'pill');
    const sun = cloneComponent(sourceRoot, 'sun');
    const moon = cloneComponent(sourceRoot, 'moon');
    root.add(pill.root, moon.root, sun.root);
    return Object.freeze({
        root,
        pill,
        moon,
        sun,
        setOpacity: (key, multiplier) => setComponentOpacity({ pill, moon, sun }[key], multiplier),
        diagnostics: Object.freeze({
            url,
            componentMeshCounts: Object.freeze({
                pill: pill.content.children.length,
                moon: moon.content.children.length,
                sun: sun.content.children.length,
            }),
        }),
    });
}
