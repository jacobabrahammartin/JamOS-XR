import * as THREE from 'three';
import {
    XR_WRIST_PRESENTER_VERTEX_GLSL,
    XR_WRIST_PRESENTER_FRAGMENT_GLSL,
} from './shaders/XRWristPresenterShader.js';
import {
    XR_WRIST_GENERATED_GLASS_VERTEX_GLSL,
    XR_WRIST_GENERATED_GLASS_FRAGMENT_GLSL,
} from './shaders/XRWristGeneratedGlassShader.js';
import {
    XR_WRIST_BUTTON_INTERFILL_VERTEX_GLSL,
    XR_WRIST_BUTTON_INTERFILL_FRAGMENT_GLSL,
    XR_WRIST_BUTTON_BORDER_VERTEX_GLSL,
    XR_WRIST_BUTTON_BORDER_FRAGMENT_GLSL,
} from './shaders/XRWristButtonShaders.js';

export function createXRWristPresenterGlassMaterial() {
    const material = new THREE.ShaderMaterial({
        name: 'XRWristPresenterGlassGLSL',
        vertexShader: XR_WRIST_PRESENTER_VERTEX_GLSL,
        fragmentShader: XR_WRIST_PRESENTER_FRAGMENT_GLSL,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        premultipliedAlpha: true,
        uniforms: {
            uSourceCenterlineRadius: { value: 0.050 },
            uCenterlineRadius: { value: 0.050 },
            uRadialThicknessScale: { value: 1.0 },
            uAxialWidthScale: { value: 1.0 },
            uGlassTint: { value: new THREE.Color(0xf4f6f7) },
            uOpacity: { value: 0.34 },
            uHaze: { value: 0.12 },
            uMilkiness: { value: 0.10 },
            uProfileLift: { value: 0.10 },
            uMicroGrain: { value: 0.018 },
            uBrightness: { value: 0.88 },
            uPresentationAlpha: { value: 1.0 },
            uDimFactor: { value: 1.0 },
        },
    });
    material.userData.jamosXRWristShaderRole = 'finished-neutral-frosted-glass-presenter';
    return material;
}

export function createXRWristGeneratedGlassMaterial() {
    const material = new THREE.ShaderMaterial({
        name: 'XRWristGeneratedGlassGLSL',
        vertexShader: XR_WRIST_GENERATED_GLASS_VERTEX_GLSL,
        fragmentShader: XR_WRIST_GENERATED_GLASS_FRAGMENT_GLSL,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        premultipliedAlpha: true,
        uniforms: {
            uProgress: { value: 0.0 },
            uHeadWidth: { value: 0.065 },
            uSpawnDistance: { value: 0.012 },
            uJitterDistance: { value: 0.0022 },
            uMinimumFaceScale: { value: 0.05 },
            uGlassTint: { value: new THREE.Color(0xeff7fa) },
            uHeadColor: { value: new THREE.Color(0xbff8ff) },
            uOpacity: { value: 0.42 },
            uHeadIntensity: { value: 0.92 },
            uStaticHaze: { value: 0.055 },
            uDimFactor: { value: 1.0 },
        },
    });
    material.userData.jamosXRWristShaderRole = 'temporary-generated-glass-materialization-and-cardinal-pills';
    return material;
}

export function createXRWristButtonInterfillMaterial(color) {
    const material = new THREE.ShaderMaterial({
        name: 'XRWristButtonInterfillGLSL',
        vertexShader: XR_WRIST_BUTTON_INTERFILL_VERTEX_GLSL,
        fragmentShader: XR_WRIST_BUTTON_INTERFILL_FRAGMENT_GLSL,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        premultipliedAlpha: true,
        uniforms: {
            uColor: { value: new THREE.Color(color) },
            uProgress: { value: 0.0 },
            uHover: { value: 0.0 },
            uPress: { value: 0.0 },
            uCurrentMode: { value: 0.0 },
            uSelectionPulse: { value: 0.0 },
            uReady: { value: 0.0 },
            uOpacity: { value: 0.98 },
        },
    });
    material.userData.jamosXRWristShaderRole = 'semantic-button-interfill-granular-boot';
    return material;
}

export function createXRWristButtonBorderMaterial() {
    const material = new THREE.ShaderMaterial({
        name: 'XRWristButtonBorderWriteGLSL',
        vertexShader: XR_WRIST_BUTTON_BORDER_VERTEX_GLSL,
        fragmentShader: XR_WRIST_BUTTON_BORDER_FRAGMENT_GLSL,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        toneMapped: false,
        premultipliedAlpha: true,
        uniforms: {
            uColor: { value: new THREE.Color(0xf6f7f5) },
            uHeadColor: { value: new THREE.Color(0xffffff) },
            uProgress: { value: 0.0 },
            uHeadWidth: { value: 0.075 },
            uHover: { value: 0.0 },
            uPress: { value: 0.0 },
            uCurrentMode: { value: 0.0 },
            uSelectionPulse: { value: 0.0 },
            uReady: { value: 0.0 },
            uOpacity: { value: 0.98 },
        },
    });
    material.userData.jamosXRWristShaderRole = 'visual-only-border-path-write';
    return material;
}
