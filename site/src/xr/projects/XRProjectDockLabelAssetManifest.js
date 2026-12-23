export const XR_PROJECT_DOCK_LABEL_ASSET_ROOT = "./assets/xr/projects-dock/labels/text";
export const XR_PROJECT_DOCK_SEMANTIC_IDS = Object.freeze([
    "blender",
    "canva",
    "unity",
    "three-js",
    "figma",
    "nomad-sculpt",
    "xr-bootcamp",
    "collaborative-project",
    "solo-developer",
    "vr-interaction-framework",
    "xr-interaction-toolkit",
    "c-sharp",
    "procreate",
    "meta-building-blocks",
]);
function createEntry(semanticId, displayLabel, fileName) {
    return Object.freeze({
        semanticId,
        displayLabel,
        fileName,
        url: `${XR_PROJECT_DOCK_LABEL_ASSET_ROOT}/${fileName}`,
    });
}
export const XR_PROJECT_DOCK_LABEL_ASSETS = Object.freeze({
    blender: createEntry("blender", "Blender", "blender_unlit.glb"),
    canva: createEntry("canva", "Canva", "canva_unlit.glb"),
    unity: createEntry("unity", "Unity", "unity_unlit.glb"),
    "three-js": createEntry("three-js", "Three.js", "threejs_unlit.glb"),
    figma: createEntry("figma", "Figma", "figma_unlit.glb"),
    "nomad-sculpt": createEntry("nomad-sculpt", "Nomad Sculpt", "nomad_sculpt_unlit.glb"),
    "xr-bootcamp": createEntry("xr-bootcamp", "XR Bootcamp", "xr_bootcamp_unlit.glb"),
    "collaborative-project": createEntry("collaborative-project", "Collaborative Project", "collaborative_project_unlit.glb"),
    "solo-developer": createEntry("solo-developer", "Solo Developer", "solo_project_unlit.glb"),
    "vr-interaction-framework": createEntry("vr-interaction-framework", "VR Interaction Framework", "vrif_unlit.glb"),
    "xr-interaction-toolkit": createEntry("xr-interaction-toolkit", "XR Interaction Toolkit", "xrit_unlit.glb"),
    "c-sharp": createEntry("c-sharp", "C#", "c_sharp_unlit.glb"),
    procreate: createEntry("procreate", "Procreate", "procreate_unlit.glb"),
    "meta-building-blocks": createEntry("meta-building-blocks", "Meta Building Blocks", "meta_building_blocks_unlit.glb"),
});
export function getXRProjectDockLabelAsset(semanticId) {
    return XR_PROJECT_DOCK_LABEL_ASSETS[semanticId];
}
