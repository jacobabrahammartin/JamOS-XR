// @ts-nocheck
import * as THREE from "../three.js";
import { CanvasTextPanel } from "../ui/CanvasTextPanel.js";
const LETTER_ROWS = [
    "QWERTYUIOP".split("").map((letter) => ({ id: `letter-${letter}`, label: letter, output: letter.toLowerCase(), width: 1 })),
    "ASDFGHJKL".split("").map((letter) => ({ id: `letter-${letter}`, label: letter, output: letter.toLowerCase(), width: 1 })),
    "ZXCVBNM".split("").map((letter) => ({ id: `letter-${letter}`, label: letter, output: letter.toLowerCase(), width: 1 })),
    [
        { id: "shift", label: "SHIFT", command: "shift", width: 1.55 },
        { id: "numbers", label: "123", command: "layer", width: 1.15 },
        { id: "space", label: "SPACE", command: "space", width: 3.6 },
        { id: "backspace", label: "⌫", command: "backspace", width: 1.35 },
        { id: "enter", label: "ENTER", command: "enter", width: 1.75 },
        { id: "cancel", label: "CANCEL", command: "cancel", width: 1.55 },
    ],
];
const NUMBER_ROWS = [
    "1234567890".split("").map((value) => ({ id: `number-${value}`, label: value, output: value, width: 1 })),
    ["-", "/", ":", ";", "(", ")", "$", "&", "@", '"'].map((value) => ({ id: `symbol-${value}`, label: value, output: value, width: 1 })),
    [".", ",", "?", "!", "'", "[", "]", "{", "}"].map((value) => ({ id: `symbol-${value}`, label: value, output: value, width: 1 })),
    [
        { id: "letters", label: "ABC", command: "layer", width: 1.35 },
        { id: "space", label: "SPACE", command: "space", width: 4.2 },
        { id: "backspace", label: "⌫", command: "backspace", width: 1.45 },
        { id: "enter", label: "ENTER", command: "enter", width: 1.85 },
        { id: "cancel", label: "CANCEL", command: "cancel", width: 1.65 },
    ],
];
const MAX_KEYS = 40;
const KEY_HEIGHT = 0.105;
const KEY_UNIT = 0.105;
const KEY_GAP = 0.018;
const ROW_GAP = 0.020;
const RISE_SECONDS = 0.78;
const LOWER_SECONDS = 0.48;
const INTERACTIVE_THRESHOLD = 0.78;
const KEYBOARD_VERTICAL_DROP = 0.80;
const KEYBOARD_MIN_Y = 0.58;
const KEYBOARD_MAX_Y = 0.84;
const KEYBOARD_PITCH_DEGREES = -28;
const KEY_PRESS_DEPTH = 0.008;
const KEY_HOVER_LIFT = 0.0025;
const DOCK_COMPACT_LENGTH = 0.42;
const DOCK_EXPANDED_LENGTH = 1.24;
const DOCK_Y = -0.445;
const DOCK_HEIGHT = 0.095;
const DOCK_EXPANSION_SPEED = 12;
function easeOutQuart(value) {
    return 1 - Math.pow(1 - value, 4);
}
function easeInCubic(value) {
    return value * value * value;
}
export class SpatialKeyboard extends THREE.Group {
    constructor() {
        super();
        this.panel = new THREE.Group();
        this.display = new CanvasTextPanel(1.28, 0.19, 1500, 270);
        this.status = new CanvasTextPanel(1.28, 0.11, 1500, 190);
        this.keyRuntimes = [];
        this.baseColors = [];
        this.matrix = new THREE.Matrix4();
        this.glowMatrix = new THREE.Matrix4();
        this.positionHelper = new THREE.Vector3();
        this.scaleHelper = new THREE.Vector3();
        this.quaternionHelper = new THREE.Quaternion();
        this.startPosition = new THREE.Vector3();
        this.endPosition = new THREE.Vector3();
        this.finalQuaternion = new THREE.Quaternion();
        this.poseHelper = new THREE.Object3D();
        this.lastViewerPosition = new THREE.Vector3();
        this.lastViewerQuaternion = new THREE.Quaternion();
        this.savedPosition = new THREE.Vector3();
        this.savedQuaternion = new THREE.Quaternion();
        this.grabOffset = new THREE.Matrix4();
        this.dragWorldMatrix = new THREE.Matrix4();
        this.dragLocalMatrix = new THREE.Matrix4();
        this.parentInverseMatrix = new THREE.Matrix4();
        this.dragScale = new THREE.Vector3();
        this.dockRoot = new THREE.Group();
        this.dockResetPanel = new CanvasTextPanel(0.20, 0.075, 480, 180);
        this.callbacks = null;
        this.layerValue = "letters";
        this.lifecycleValue = "hidden";
        this.shift = false;
        this.value = "";
        this.usedShift = false;
        this.animationElapsed = 0;
        this.closeDelay = 0;
        this.maxLength = 24;
        this.layoutVersion = 0;
        this.interactive = false;
        this.dockHovered = false;
        this.dockPressed = false;
        this.dockResetHovered = false;
        this.dockResetPressed = false;
        this.dockExpansion = 0;
        this.dragging = false;
        this.customPose = false;
        this.name = "JamOSXRSpatialKeyboard";
        this.visible = false;
        this.renderOrder = 800;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.76, 0.055), new THREE.MeshStandardMaterial({
            color: 0x090619,
            emissive: 0x150044,
            emissiveIntensity: 0.8,
            metalness: 0.45,
            roughness: 0.34,
            transparent: true,
            opacity: 0.97,
        }));
        deck.name = "SpatialKeyboardDeck";
        deck.position.z = -0.012;
        this.panel.add(deck);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.80, 0.035), new THREE.MeshBasicMaterial({ color: 0x6a35ff, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending }));
        rim.position.z = -0.035;
        this.panel.add(rim);
        this.display.position.set(0, 0.273, 0.035);
        this.status.position.set(0, 0.145, 0.036);
        this.panel.add(this.display, this.status);
        const keyGeometry = new THREE.BoxGeometry(1, 1, 0.04);
        const keyMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            vertexColors: true,
            metalness: 0.28,
            roughness: 0.35,
            emissive: 0x0a0a16,
            emissiveIntensity: 0.65,
        });
        this.keycaps = new THREE.InstancedMesh(keyGeometry, keyMaterial, MAX_KEYS);
        this.keycaps.name = "SpatialKeyboardInstancedKeycaps";
        this.keycaps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.keycaps.count = 0;
        this.keycaps.frustumCulled = false;
        this.keycaps.position.z = 0.015;
        this.panel.add(this.keycaps);
        // Separate additive instances create a visible halo around the active key.
        // They are black while idle, cyan while hovered, and white/magenta while
        // the trigger is held. This makes selectstart feedback immediate and keeps
        // the key illuminated for the complete sustained/hard press.
        const glowGeometry = new THREE.BoxGeometry(1, 1, 0.032);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            vertexColors: true,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
            fog: false,
        });
        this.keyGlows = new THREE.InstancedMesh(glowGeometry, glowMaterial, MAX_KEYS);
        this.keyGlows.name = "SpatialKeyboardInstancedKeyGlows";
        this.keyGlows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.keyGlows.count = 0;
        this.keyGlows.frustumCulled = false;
        this.keyGlows.position.z = 0.004;
        this.keyGlows.renderOrder = 801;
        this.panel.add(this.keyGlows);
        this.labelCanvas = document.createElement("canvas");
        this.labelCanvas.width = 2048;
        this.labelCanvas.height = 1024;
        const context = this.labelCanvas.getContext("2d");
        if (!context)
            throw new Error("Spatial keyboard label canvas is unavailable");
        this.labelContext = context;
        this.labelTexture = new THREE.CanvasTexture(this.labelCanvas);
        this.labelTexture.colorSpace = THREE.SRGBColorSpace;
        const labelPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.76), new THREE.MeshBasicMaterial({ map: this.labelTexture, transparent: true, depthWrite: false, depthTest: true }));
        labelPlane.name = "SpatialKeyboardLabels";
        labelPlane.position.z = 0.043;
        labelPlane.renderOrder = 802;
        this.panel.add(labelPlane);
        this.dockRoot.name = "SpatialKeyboardDockRoot";
        this.dockRoot.position.set(0, DOCK_Y, 0.025);
        const dockGeometry = new THREE.CapsuleGeometry(0.034, 0.30, 5, 18);
        this.dockBody = new THREE.Mesh(dockGeometry, new THREE.MeshStandardMaterial({
            color: 0x17112f,
            emissive: 0x4a18a0,
            emissiveIntensity: 0.75,
            metalness: 0.5,
            roughness: 0.28,
        }));
        this.dockBody.name = "SpatialKeyboardDockPill";
        this.dockBody.rotation.z = Math.PI / 2;
        this.dockRoot.add(this.dockBody);
        this.dockGlow = new THREE.Mesh(dockGeometry, new THREE.MeshBasicMaterial({
            color: 0x54eeff,
            transparent: true,
            opacity: 0.20,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
            fog: false,
        }));
        this.dockGlow.name = "SpatialKeyboardDockGlow";
        this.dockGlow.rotation.z = Math.PI / 2;
        this.dockGlow.scale.set(1.16, 1, 1.16);
        this.dockGlow.position.z = -0.004;
        this.dockGlow.renderOrder = 804;
        this.dockRoot.add(this.dockGlow);
        const gripDots = new THREE.Group();
        gripDots.name = "SpatialKeyboardDockGripMarks";
        for (const x of [-0.045, 0, 0.045]) {
            const dot = new THREE.Mesh(new THREE.CircleGeometry(0.009, 18), new THREE.MeshBasicMaterial({ color: 0xc9fbff, transparent: true, opacity: 0.9, depthWrite: false }));
            dot.position.set(x, 0, 0.039);
            gripDots.add(dot);
        }
        this.dockRoot.add(gripDots);
        this.dockHitTarget = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
        this.dockHitTarget.name = "SpatialKeyboardDockHitTarget";
        this.dockHitTarget.position.z = 0.06;
        this.dockRoot.add(this.dockHitTarget);
        this.dockResetPanel.name = "SpatialKeyboardDockReset";
        this.dockResetPanel.draw(["RESET"], "#ff86e8");
        this.dockResetPanel.position.set(0.48, 0, 0.047);
        this.dockResetPanel.visible = false;
        this.dockResetPanel.renderOrder = 806;
        this.dockRoot.add(this.dockResetPanel);
        this.dockResetHitTarget = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
        this.dockResetHitTarget.name = "SpatialKeyboardDockResetHitTarget";
        this.dockResetHitTarget.position.set(0.48, 0, 0.065);
        this.dockResetHitTarget.visible = false;
        this.dockRoot.add(this.dockResetHitTarget);
        this.panel.add(this.dockRoot);
        for (let index = 0; index < MAX_KEYS; index += 1) {
            const hitTarget = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
            hitTarget.name = `SpatialKeyboardHit_${index}`;
            hitTarget.position.z = 0.058;
            hitTarget.visible = false;
            this.panel.add(hitTarget);
            this.keyRuntimes.push({
                hitTarget,
                definition: { id: `unused-${index}`, label: "", width: 1 },
                hovered: false,
                pressed: false,
                enabled: false,
                x: 0,
                y: 0,
                width: 0,
                height: KEY_HEIGHT,
            });
            this.baseColors.push(new THREE.Color());
        }
        this.add(this.panel);
        this.rebuildLayout();
        this.refreshDisplay("ENTER ACCESS COMMAND", "SHIFT + LETTERS SUPPORTED", "#7ffcff");
    }
    get state() { return this.lifecycleValue; }
    get isOpen() { return this.lifecycleValue !== "hidden"; }
    get isInteractive() { return this.visible && this.interactive && !this.dragging && this.lifecycleValue === "open"; }
    get isDragging() { return this.dragging; }
    get hasCustomPose() { return this.customPose; }
    get textValue() { return this.value; }
    get currentLayer() { return this.layerValue; }
    getInteractables() {
        const keys = this.keyRuntimes.map((runtime, index) => ({
            target: runtime.hitTarget,
            label: () => `KEY ${runtime.definition.label}`,
            onHover: (hovered) => {
                runtime.hovered = hovered;
                this.updateKeyVisual(index);
                this.redrawLabels(this.keycaps.count);
            },
            onPress: (pressed) => {
                runtime.pressed = pressed;
                // selectstart reaches this path before activation/release. The key
                // therefore lights and depresses immediately, and stays illuminated
                // for the full sustained trigger hold.
                this.updateKeyVisual(index, true);
                this.redrawLabels(this.keycaps.count);
            },
            onActivate: () => this.activateKey(index),
            isEnabled: () => this.isInteractive && runtime.enabled && runtime.hitTarget.visible,
        }));
        const dock = {
            target: this.dockHitTarget,
            label: () => "KEYBOARD DOCK",
            onHover: (hovered) => { this.dockHovered = hovered; },
            onPress: (pressed) => { this.dockPressed = pressed; },
            onActivate: () => undefined,
            isEnabled: () => this.visible && this.lifecycleValue === "open" && !this.dockResetPressed,
            onDragStart: (hand, controllerWorldMatrix) => this.beginDockDrag(hand, controllerWorldMatrix),
            onDrag: (hand, controllerWorldMatrix) => this.updateDockDrag(hand, controllerWorldMatrix),
            onDragEnd: (hand, controllerWorldMatrix) => this.endDockDrag(hand, controllerWorldMatrix),
        };
        const reset = {
            target: this.dockResetHitTarget,
            label: () => "RESET KEYBOARD POSE",
            onHover: (hovered) => { this.dockResetHovered = hovered; },
            onPress: (pressed) => { this.dockResetPressed = pressed; },
            onActivate: () => this.resetToDefaultPose(),
            isEnabled: () => this.visible && this.lifecycleValue === "open" && !this.dragging && this.dockExpansion >= 0.82,
        };
        return [...keys, dock, reset];
    }
    open(viewerPosition, viewerQuaternion, callbacks) {
        this.callbacks = callbacks;
        this.layerValue = "letters";
        this.shift = false;
        this.value = "";
        this.usedShift = false;
        this.closeDelay = 0;
        this.animationElapsed = 0;
        this.interactive = false;
        this.lifecycleValue = "rising";
        this.visible = true;
        this.lastViewerPosition.copy(viewerPosition);
        this.lastViewerQuaternion.copy(viewerQuaternion);
        if (this.customPose) {
            this.endPosition.copy(this.savedPosition);
            this.finalQuaternion.copy(this.savedQuaternion);
        }
        else {
            this.calculateDefaultPose(viewerPosition, viewerQuaternion);
        }
        this.startPosition.set(this.endPosition.x, -0.42, this.endPosition.z);
        this.position.copy(this.startPosition);
        this.quaternion.copy(this.finalQuaternion);
        this.scale.setScalar(0.94);
        this.dragging = false;
        this.dockPressed = false;
        this.rebuildLayout();
        this.refreshDisplay("ENTER ACCESS COMMAND", "GAME PAUSED / RAY SELECT KEYS", "#7ffcff");
    }
    close() {
        if (this.lifecycleValue === "hidden" || this.lifecycleValue === "lowering")
            return;
        this.lifecycleValue = "lowering";
        this.animationElapsed = 0;
        this.interactive = false;
        this.resetKeyVisuals();
    }
    acceptAndClose(message = "COMMAND ACCEPTED", delaySeconds = 0.58) {
        this.lifecycleValue = "accepted";
        this.closeDelay = Math.max(0, delaySeconds);
        this.animationElapsed = 0;
        this.interactive = false;
        this.refreshDisplay("••••••", message, "#70ffb0");
        this.resetKeyVisuals();
    }
    reject(message = "COMMAND NOT RECOGNIZED") {
        this.value = "";
        this.usedShift = false;
        this.shift = false;
        this.refreshDisplay("ENTER ACCESS COMMAND", message, "#ff668c");
        this.rebuildLayout();
    }
    resetSessionPose() {
        this.customPose = false;
        this.savedPosition.set(0, 0, 0);
        this.savedQuaternion.identity();
    }
    forceHide() {
        this.visible = false;
        this.lifecycleValue = "hidden";
        this.interactive = false;
        this.callbacks = null;
        this.dragging = false;
        this.dockPressed = false;
        this.dockHovered = false;
        this.dockResetPressed = false;
        this.dockResetHovered = false;
        this.resetKeyVisuals();
    }
    update(deltaSeconds, elapsedSeconds) {
        if (!this.visible)
            return;
        const delta = Math.max(0, Math.min(deltaSeconds, 0.1));
        this.animationElapsed += delta;
        if (this.lifecycleValue === "rising") {
            const progress = Math.min(1, this.animationElapsed / RISE_SECONDS);
            const eased = easeOutQuart(progress);
            this.position.lerpVectors(this.startPosition, this.endPosition, eased);
            this.quaternion.copy(this.finalQuaternion);
            this.scale.setScalar(THREE.MathUtils.lerp(0.94, 1, eased));
            this.interactive = progress >= INTERACTIVE_THRESHOLD;
            if (progress >= 1) {
                this.lifecycleValue = "open";
                this.interactive = true;
            }
        }
        else if (this.lifecycleValue === "accepted") {
            const pulse = 1 + Math.sin(elapsedSeconds * 12) * 0.012;
            this.scale.setScalar(pulse);
            if (this.animationElapsed >= this.closeDelay)
                this.close();
        }
        else if (this.lifecycleValue === "lowering") {
            const progress = Math.min(1, this.animationElapsed / LOWER_SECONDS);
            const eased = easeInCubic(progress);
            this.position.lerpVectors(this.endPosition, this.startPosition, eased);
            this.scale.setScalar(THREE.MathUtils.lerp(1, 0.94, eased));
            if (progress >= 1) {
                const callbacks = this.callbacks;
                this.forceHide();
                callbacks === null || callbacks === void 0 ? void 0 : callbacks.onClosed();
            }
        }
        else if (this.lifecycleValue === "open" && !this.customPose && !this.dragging) {
            this.position.y = this.endPosition.y + Math.sin(elapsedSeconds * 0.9) * 0.004;
        }
        this.updateDockVisual(delta, elapsedSeconds);
        // A held key continues to pulse while the trigger remains down. This is
        // visual-only and never changes activation timing or keyboard commands.
        for (let index = 0; index < this.keycaps.count; index += 1) {
            if (this.keyRuntimes[index].pressed)
                this.updateKeyVisual(index, false, elapsedSeconds);
        }
        const deck = this.panel.children[0];
        const material = deck.material;
        material.emissiveIntensity = 0.72 + Math.sin(elapsedSeconds * 1.4) * 0.12;
    }
    calculateDefaultPose(viewerPosition, viewerQuaternion) {
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(viewerQuaternion);
        forward.y = 0;
        if (forward.lengthSq() < 0.0001)
            forward.set(0, 0, -1);
        forward.normalize();
        const finalY = THREE.MathUtils.clamp(viewerPosition.y - KEYBOARD_VERTICAL_DROP, KEYBOARD_MIN_Y, KEYBOARD_MAX_Y);
        this.endPosition.set(viewerPosition.x + forward.x * 0.82, finalY, viewerPosition.z + forward.z * 0.82);
        this.poseHelper.position.copy(this.endPosition);
        this.poseHelper.quaternion.identity();
        this.poseHelper.lookAt(viewerPosition.x, finalY + 0.20, viewerPosition.z);
        this.poseHelper.rotateX(THREE.MathUtils.degToRad(KEYBOARD_PITCH_DEGREES));
        this.finalQuaternion.copy(this.poseHelper.quaternion);
    }
    beginDockDrag(_hand, controllerWorldMatrix) {
        if (this.lifecycleValue !== "open" || this.dragging)
            return false;
        this.updateMatrixWorld(true);
        this.grabOffset.copy(controllerWorldMatrix).invert().multiply(this.matrixWorld);
        this.dragging = true;
        this.interactive = false;
        this.dockPressed = true;
        this.resetKeyVisuals();
        return true;
    }
    updateDockDrag(_hand, controllerWorldMatrix) {
        if (!this.dragging)
            return;
        this.dragWorldMatrix.multiplyMatrices(controllerWorldMatrix, this.grabOffset);
        if (this.parent) {
            this.parent.updateMatrixWorld(true);
            this.parentInverseMatrix.copy(this.parent.matrixWorld).invert();
            this.dragLocalMatrix.multiplyMatrices(this.parentInverseMatrix, this.dragWorldMatrix);
        }
        else {
            this.dragLocalMatrix.copy(this.dragWorldMatrix);
        }
        this.dragLocalMatrix.decompose(this.position, this.quaternion, this.dragScale);
        this.scale.set(1, 1, 1);
        this.endPosition.copy(this.position);
        this.finalQuaternion.copy(this.quaternion);
        this.updateMatrixWorld(true);
    }
    endDockDrag(hand, controllerWorldMatrix) {
        if (!this.dragging)
            return;
        this.updateDockDrag(hand, controllerWorldMatrix);
        this.dragging = false;
        this.dockPressed = false;
        this.customPose = true;
        this.savedPosition.copy(this.position);
        this.savedQuaternion.copy(this.quaternion);
        this.endPosition.copy(this.position);
        this.finalQuaternion.copy(this.quaternion);
        this.interactive = this.lifecycleValue === "open";
    }
    resetToDefaultPose() {
        if (this.dragging || this.lifecycleValue !== "open")
            return;
        this.customPose = false;
        this.calculateDefaultPose(this.lastViewerPosition, this.lastViewerQuaternion);
        this.position.copy(this.endPosition);
        this.quaternion.copy(this.finalQuaternion);
        this.scale.set(1, 1, 1);
        this.savedPosition.copy(this.endPosition);
        this.savedQuaternion.copy(this.finalQuaternion);
        this.updateMatrixWorld(true);
    }
    updateDockVisual(deltaSeconds, elapsedSeconds) {
        const shouldExpand = this.dockHovered || this.dockPressed || this.dragging || this.dockResetHovered || this.dockResetPressed;
        const target = shouldExpand ? 1 : 0;
        const blend = 1 - Math.exp(-DOCK_EXPANSION_SPEED * Math.max(0, deltaSeconds));
        this.dockExpansion = THREE.MathUtils.lerp(this.dockExpansion, target, blend);
        if (Math.abs(this.dockExpansion - target) < 0.001)
            this.dockExpansion = target;
        const length = THREE.MathUtils.lerp(DOCK_COMPACT_LENGTH, DOCK_EXPANDED_LENGTH, this.dockExpansion);
        const capsuleBaseLength = 0.368;
        const longScale = length / capsuleBaseLength;
        this.dockBody.scale.set(1, longScale, 1);
        this.dockGlow.scale.set(1.16, longScale, 1.16);
        this.dockHitTarget.scale.set(length, DOCK_HEIGHT, 1);
        const resetX = length * 0.5 - 0.13;
        this.dockResetPanel.position.x = resetX;
        this.dockResetHitTarget.position.x = resetX;
        const resetVisible = this.dockExpansion >= 0.72 && !this.dragging;
        this.dockResetPanel.visible = resetVisible;
        this.dockResetHitTarget.visible = resetVisible;
        const bodyMaterial = this.dockBody.material;
        const glowMaterial = this.dockGlow.material;
        const pulse = this.dragging ? 0.18 + Math.sin(elapsedSeconds * 10) * 0.08 : 0;
        bodyMaterial.emissiveIntensity = this.dragging ? 1.65 + pulse : this.dockHovered ? 1.25 : 0.75;
        glowMaterial.opacity = this.dragging ? 0.72 + pulse : this.dockHovered ? 0.48 : 0.20 + this.dockExpansion * 0.14;
        bodyMaterial.color.setHex(this.dragging ? 0x26374a : this.dockPressed ? 0x241d4d : 0x17112f);
        this.dockResetPanel.scale.setScalar(this.dockResetPressed ? 0.92 : this.dockResetHovered ? 1.06 : 1);
    }
    activateKey(index) {
        var _a, _b;
        const runtime = this.keyRuntimes[index];
        if (!this.isInteractive || !(runtime === null || runtime === void 0 ? void 0 : runtime.enabled))
            return;
        const definition = runtime.definition;
        switch (definition.command) {
            case "shift":
                this.shift = !this.shift;
                this.rebuildLayout();
                return;
            case "layer":
                this.layerValue = this.layerValue === "letters" ? "numbers" : "letters";
                this.shift = false;
                this.rebuildLayout();
                return;
            case "space":
                this.append(" ", false);
                return;
            case "backspace":
                this.value = this.value.slice(0, -1);
                this.refreshCommandDisplay();
                return;
            case "enter":
                (_a = this.callbacks) === null || _a === void 0 ? void 0 : _a.onSubmit({ text: this.value, usedShift: this.usedShift });
                return;
            case "cancel":
                (_b = this.callbacks) === null || _b === void 0 ? void 0 : _b.onCancel();
                return;
            default:
                break;
        }
        if (definition.output) {
            const shifted = this.shift && this.layerValue === "letters";
            const output = shifted ? definition.output.toUpperCase() : definition.output;
            this.append(output, shifted);
            if (shifted) {
                this.shift = false;
                this.rebuildLayout();
            }
        }
    }
    append(text, usedShift) {
        if (this.value.length >= this.maxLength) {
            this.refreshDisplay(this.maskValue(), `MAXIMUM ${this.maxLength} CHARACTERS`, "#ffb35c");
            return;
        }
        this.value += text;
        if (usedShift)
            this.usedShift = true;
        this.refreshCommandDisplay();
    }
    refreshCommandDisplay() {
        this.refreshDisplay(this.value.length > 0 ? this.maskValue() : "ENTER ACCESS COMMAND", this.shift ? "SHIFT ARMED" : `${this.layerValue.toUpperCase()} LAYER`, this.shift ? "#ff5be1" : "#7ffcff");
    }
    maskValue() {
        return Array.from(this.value).map((character) => character === " " ? "·" : "•").join(" ");
    }
    refreshDisplay(line, status, accent) {
        this.display.draw([line], accent);
        this.status.draw(["JAM OS XR SPATIAL KEYBOARD", status], accent);
    }
    rebuildLayout() {
        const rows = this.layerValue === "letters" ? LETTER_ROWS : NUMBER_ROWS;
        let runtimeIndex = 0;
        const startY = 0.055;
        for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
            const row = rows[rowIndex];
            const totalUnits = row.reduce((sum, key) => sum + key.width, 0);
            const totalWidth = totalUnits * KEY_UNIT + (row.length - 1) * KEY_GAP;
            let x = -totalWidth / 2;
            const y = startY - rowIndex * (KEY_HEIGHT + ROW_GAP);
            for (const definitionBase of row) {
                const definition = definitionBase.command === undefined && definitionBase.output && this.layerValue === "letters"
                    ? { ...definitionBase, label: this.shift ? definitionBase.label.toUpperCase() : definitionBase.label.toLowerCase() }
                    : definitionBase;
                const width = definition.width * KEY_UNIT;
                const centerX = x + width / 2;
                const runtime = this.keyRuntimes[runtimeIndex];
                runtime.definition = definition;
                runtime.enabled = true;
                runtime.x = centerX;
                runtime.y = y;
                runtime.width = width;
                runtime.height = KEY_HEIGHT;
                runtime.hitTarget.visible = true;
                runtime.hitTarget.position.set(centerX, y, 0.058);
                runtime.hitTarget.scale.set(width, KEY_HEIGHT, 1);
                runtime.hitTarget.updateMatrix();
                this.positionHelper.set(centerX, y, 0);
                this.scaleHelper.set(width, KEY_HEIGHT, 1);
                this.baseColors[runtimeIndex].set(definition.command === "enter" ? 0x196b70 : definition.command === "cancel" ? 0x672040 : definition.command === "shift" && this.shift ? 0x852bb5 : 0x1a1733);
                this.updateKeyVisual(runtimeIndex, true);
                runtimeIndex += 1;
                x += width + KEY_GAP;
            }
        }
        for (let index = runtimeIndex; index < MAX_KEYS; index += 1) {
            const runtime = this.keyRuntimes[index];
            runtime.enabled = false;
            runtime.hitTarget.visible = false;
            this.positionHelper.set(0, -10, 0);
            this.scaleHelper.set(0, 0, 0);
            this.matrix.compose(this.positionHelper, this.quaternionHelper, this.scaleHelper);
            this.keycaps.setMatrixAt(index, this.matrix);
            this.keyGlows.setMatrixAt(index, this.matrix);
            this.keyGlows.setColorAt(index, new THREE.Color(0x000000));
        }
        this.keycaps.count = runtimeIndex;
        this.keyGlows.count = runtimeIndex;
        this.keycaps.instanceMatrix.needsUpdate = true;
        this.keyGlows.instanceMatrix.needsUpdate = true;
        if (this.keycaps.instanceColor)
            this.keycaps.instanceColor.needsUpdate = true;
        if (this.keyGlows.instanceColor)
            this.keyGlows.instanceColor.needsUpdate = true;
        this.layoutVersion += 1;
        this.redrawLabels(runtimeIndex);
        this.refreshCommandDisplay();
    }
    updateKeyVisual(index, immediate = false, elapsedSeconds = 0) {
        const runtime = this.keyRuntimes[index];
        if (!runtime)
            return;
        const color = this.baseColors[index].clone();
        const glow = new THREE.Color(0x000000);
        let z = 0;
        if (runtime.pressed) {
            const pulse = immediate ? 1 : 0.82 + Math.sin(elapsedSeconds * 15) * 0.18;
            color.lerp(new THREE.Color(0xffffff), 0.72 + pulse * 0.18);
            glow.set(runtime.definition.command === "cancel" ? 0xff4f9f : 0x9cfbff);
            glow.multiplyScalar(0.72 + pulse * 0.28);
            z = -KEY_PRESS_DEPTH;
        }
        else if (runtime.hovered) {
            color.lerp(new THREE.Color(0x56f4ff), 0.56);
            glow.set(0x25b9d8);
            z = KEY_HOVER_LIFT;
        }
        this.keycaps.setColorAt(index, color);
        this.keyGlows.setColorAt(index, glow);
        this.positionHelper.set(runtime.x, runtime.y, z);
        this.scaleHelper.set(runtime.width, runtime.height, 1);
        this.matrix.compose(this.positionHelper, this.quaternionHelper, this.scaleHelper);
        this.keycaps.setMatrixAt(index, this.matrix);
        this.positionHelper.set(runtime.x, runtime.y, z - 0.002);
        this.scaleHelper.set(runtime.width + 0.014, runtime.height + 0.014, 1);
        this.glowMatrix.compose(this.positionHelper, this.quaternionHelper, this.scaleHelper);
        this.keyGlows.setMatrixAt(index, this.glowMatrix);
        this.keycaps.instanceMatrix.needsUpdate = true;
        this.keyGlows.instanceMatrix.needsUpdate = true;
        if (this.keycaps.instanceColor)
            this.keycaps.instanceColor.needsUpdate = true;
        if (this.keyGlows.instanceColor)
            this.keyGlows.instanceColor.needsUpdate = true;
    }
    resetKeyVisuals() {
        for (let index = 0; index < this.keyRuntimes.length; index += 1) {
            this.keyRuntimes[index].hovered = false;
            this.keyRuntimes[index].pressed = false;
            this.updateKeyVisual(index, true);
        }
    }
    redrawLabels(count) {
        const ctx = this.labelContext;
        ctx.clearRect(0, 0, this.labelCanvas.width, this.labelCanvas.height);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let index = 0; index < count; index += 1) {
            const runtime = this.keyRuntimes[index];
            const px = ((runtime.x / 1.52) + 0.5) * this.labelCanvas.width;
            const py = (0.5 - runtime.y / 0.76) * this.labelCanvas.height;
            const fontSize = runtime.definition.label.length > 4 ? 37 : runtime.definition.label.length > 2 ? 46 : 60;
            ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
            ctx.fillStyle = runtime.pressed
                ? "#ffffff"
                : runtime.definition.command === "enter"
                    ? "#b8ffff"
                    : runtime.definition.command === "cancel"
                        ? "#ffc0dc"
                        : "#ffffff";
            ctx.shadowColor = runtime.pressed
                ? (runtime.definition.command === "cancel" ? "#ff4f9f" : "#b9ffff")
                : runtime.definition.command === "shift" && this.shift
                    ? "#ff52e8"
                    : "#55ecff";
            ctx.shadowBlur = runtime.pressed ? 32 : runtime.hovered ? 22 : 14;
            ctx.fillText(runtime.definition.label, px, py);
        }
        this.labelTexture.needsUpdate = true;
    }
}

// PASS69.392 embedded lifecycle: the keyboard is independently lazy and must
// return all live GPU/canvas resources when its temporary session ends.
SpatialKeyboard.prototype.dispose = function dispose() {
    try { this.forceHide(); } catch {}
    try { this.display?.dispose?.(); } catch {}
    try { this.status?.dispose?.(); } catch {}
    try { this.dockResetPanel?.dispose?.(); } catch {}
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    this.traverse?.((object) => {
        if (object?.geometry) geometries.add(object.geometry);
        const values = Array.isArray(object?.material) ? object.material : object?.material ? [object.material] : [];
        for (const material of values) {
            if (!material) continue;
            materials.add(material);
            if (material.map?.isTexture) textures.add(material.map);
        }
    });
    if (this.labelTexture?.isTexture) textures.add(this.labelTexture);
    geometries.forEach((geometry) => { try { geometry.dispose?.(); } catch {} });
    materials.forEach((material) => { try { material.dispose?.(); } catch {} });
    textures.forEach((texture) => { try { texture.dispose?.(); } catch {} });
    try { this.parent?.remove?.(this); } catch {}
    try { this.clear?.(); } catch {}
};
