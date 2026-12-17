import * as THREE from 'three';
import { RoundedVideoSpatialMaterial } from '../../RoundedVideoSpatialMaterial.js';
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged } from '../../XRInteractionTargets.js';
import { getSharedXRInvisibleInteractionMaterial } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { XRTextInputKeyboard } from '../keyboard/XRTextInputKeyboard.js';
import { XRContactEmailDeliveryClient } from './XRContactEmailDeliveryClient.js';

const FIELD_SPECS = Object.freeze([
    Object.freeze({ id: 'name', label: 'NAME', x: 0.06, y: 0.18, w: 0.88, h: 0.12, maxLength: 80, multiline: false, inputMode: 'text', placeholder: 'Your name' }),
    Object.freeze({ id: 'email', label: 'YOUR EMAIL', x: 0.06, y: 0.33, w: 0.88, h: 0.12, maxLength: 254, multiline: false, inputMode: 'email', placeholder: 'you@example.com' }),
    Object.freeze({ id: 'message', label: 'MESSAGE', x: 0.06, y: 0.48, w: 0.88, h: 0.27, maxLength: 2000, multiline: true, inputMode: 'text', placeholder: 'Write your message…' }),
]);
const SEND_SPEC = Object.freeze({ x: 0.66, y: 0.82, w: 0.28, h: 0.10 });
const FIELD_PRIORITY = 188;
const SEND_PRIORITY = 194;

function createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(960, Math.round(width));
    canvas.height = Math.max(640, Math.round(height));
    return canvas;
}

function roundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width * 0.5, height * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
    const lines = [];
    for (const paragraph of String(text ?? '').split('\n')) {
        if (!paragraph) {
            lines.push('');
            continue;
        }
        const words = paragraph.split(/\s+/g);
        let line = '';
        for (const word of words) {
            const candidate = line ? `${line} ${word}` : word;
            if (ctx.measureText(candidate).width > maxWidth && line) {
                lines.push(line);
                line = word;
            }
            else {
                line = candidate;
            }
        }
        if (line)
            lines.push(line);
    }
    return lines;
}

function emailLooksValid(value) {
    const text = String(value ?? '').trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) && text.length <= 254;
}

function normalizedRectToLocal(spec, width, height, z) {
    const centerX = (spec.x + spec.w * 0.5 - 0.5) * width;
    const centerY = (0.5 - (spec.y + spec.h * 0.5)) * height;
    return {
        x: centerX,
        y: centerY,
        z,
        width: spec.w * width,
        height: spec.h * height,
    };
}

/**
 * PASS69.481 native immersive Email composer with secure Netlify delivery.
 *
 * Name / Email / Message are semantic XR fields selectable by controller ray,
 * hand ray + pinch, or direct fingertip poke. Text entry is delegated to a
 * separate reusable XRTextInputKeyboard instance. SEND validates locally and
 * calls XRContactEmailDeliveryClient; delivery remains same-origin and never opens
 * mailto or a host browser. Sender/recipient/provider authority stays server-side.
 */
export class XRContactEmailComposerSurface {
    constructor(options = {}) {
        this.parent = options.parent;
        this.keyboardParent = options.keyboardParent ?? options.parent;
        this.requestFiniteFrameWork = options.requestFiniteFrameWork ?? (() => {});
        this.width = Math.max(0.1, Number(options.width) || 1);
        this.height = Math.max(0.1, Number(options.height) || 0.6);
        this.cornerRadius = Math.max(0.001, Number(options.cornerRadius) || this.height * 0.04);
        this.visualZ = Number(options.visualZ) || 0;
        this.hitZOffset = Math.max(0.0005, Number(options.hitZOffset) || 0.0025);
        const textureHeight = Math.max(900, Math.min(1600, Math.round(options.textureHeightPx ?? 1400)));
        const aspect = this.width / Math.max(0.0001, this.height);
        const textureWidth = Math.max(1280, Math.min(2560, Math.round(textureHeight * aspect)));
        this.canvas = createCanvas(textureWidth, textureHeight);
        this.context = this.canvas.getContext('2d', { alpha: false, desynchronized: true });
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.generateMipmaps = false;
        this.texture.minFilter = THREE.LinearFilter;
        this.texture.magFilter = THREE.LinearFilter;
        this.texture.anisotropy = 4;
        this.material = new RoundedVideoSpatialMaterial(this.texture, {
            opacity: 1,
            radius: 0.04,
            depthTest: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
            toneMapped: false,
            renderOrder: 742,
        });
        this.material.setSpatialPanelSizing(this.width, this.height, this.cornerRadius);

        this.root = new THREE.Group();
        this.root.name = 'XRContactEmailComposerSurfaceRoot';
        this.root.userData.jamosXRVisualOwner = 'XRContactEmailComposerSurface';
        this.root.userData.jamosXRLogicOwner = 'XRContactEmailComposerSurface';
        this.root.userData.jamosXRSemanticRole = 'contact-email-composer';
        this.visualMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), this.material);
        this.visualMesh.name = 'XRContactEmailComposerVisualSurface';
        this.visualMesh.position.z = this.visualZ;
        this.visualMesh.frustumCulled = false;
        this.visualMesh.renderOrder = 742;
        this.root.add(this.visualMesh);

        this.fieldRecords = FIELD_SPECS.map((spec) => {
            const rect = normalizedRectToLocal(spec, this.width, this.height, this.visualZ + this.hitZOffset + 0.008);
            const proxy = new THREE.Mesh(
                new THREE.BoxGeometry(rect.width, rect.height, 0.022),
                getSharedXRInvisibleInteractionMaterial(),
            );
            proxy.name = `XRContactEmailComposerFieldHitProxy:${spec.id}`;
            proxy.position.set(rect.x, rect.y, rect.z);
            proxy.visible = false;
            proxy.userData.jamosXRHitProxy = true;
            proxy.userData.jamosXRInputOnlyHitTarget = true;
            proxy.userData.jamosXRNoRenderedPixels = true;
            proxy.userData.jamosXRInputActive = false;
            proxy.userData.ignoreXRRaycast = true;
            proxy.userData.jamosXRPrimitiveProxyGroup = 'xr-contact-email-composer';
            this.root.add(proxy);
            return { spec, proxy, hovered: false, pressed: false };
        });

        const sendRect = normalizedRectToLocal(SEND_SPEC, this.width, this.height, this.visualZ + this.hitZOffset + 0.008);
        this.sendProxy = new THREE.Mesh(
            new THREE.BoxGeometry(sendRect.width, sendRect.height, 0.024),
            getSharedXRInvisibleInteractionMaterial(),
        );
        this.sendProxy.name = 'XRContactEmailComposerSendHitProxy';
        this.sendProxy.position.set(sendRect.x, sendRect.y, sendRect.z);
        this.sendProxy.visible = false;
        this.sendProxy.userData.jamosXRHitProxy = true;
        this.sendProxy.userData.jamosXRInputOnlyHitTarget = true;
        this.sendProxy.userData.jamosXRNoRenderedPixels = true;
        this.sendProxy.userData.jamosXRInputActive = false;
        this.sendProxy.userData.ignoreXRRaycast = true;
        this.sendProxy.userData.jamosXRPrimitiveProxyGroup = 'xr-contact-email-composer';
        this.root.add(this.sendProxy);
        this.parent.add(this.root);

        this.keyboardPlacementRoot = new THREE.Group();
        this.keyboardPlacementRoot.name = 'XRContactEmailKeyboardPlacementRoot';
        // Sibling of the panel modeScaleRoot: Aqua follows the panel, but 1.65x
        // panel Maximize never scales the keyboard itself.
        this.keyboardPlacementRoot.position.set(0, -0.625, 0.255);
        this.keyboardPlacementRoot.scale.setScalar(0.84);
        this.keyboardParent.add(this.keyboardPlacementRoot);
        this.keyboard = new XRTextInputKeyboard({
            instanceId: 'contact-email',
            requestFiniteFrameWork: (reason) => this.requestFiniteFrameWork(`email-keyboard:${reason}`),
            pulse: options.pulse ?? (() => {}),
        });
        this.keyboard.mount(this.keyboardPlacementRoot);
        this.deliveryClient = options.deliveryClient instanceof XRContactEmailDeliveryClient
            ? options.deliveryClient
            : new XRContactEmailDeliveryClient({ sendImpl: options.sendImpl });

        this.targetsAttached = false;
        this.interactionActive = false;
        this.hoveredSend = false;
        this.suspended = false;
        this.focusedFieldId = null;
        this.draft = { name: '', email: '', message: '' };
        this.deliveryState = 'ready';
        this.deliveryMessage = '';
        this.state = 'closed';
        this.root.visible = false;
        this.draw();
    }

    setLocalPosition(x, y, z = 0) {
        this.root.position.set(Number(x) || 0, Number(y) || 0, Number(z) || 0);
        this.root.updateMatrixWorld(true);
    }

    prepare({ name, email, message } = {}) {
        this.draft = {
            name: String(name ?? ''),
            email: String(email ?? ''),
            message: String(message ?? ''),
        };
        this.deliveryClient.cancel('email-prepare-reset');
        this.deliveryState = 'ready';
        this.deliveryMessage = 'Compose and send without leaving immersive XR.';
        this.focusedFieldId = null;
        this.keyboard.forceHide('email-prepare');
        this.state = 'ready';
        this.suspended = false;
        this.root.visible = true;
        this.draw();
    }

    beginClose(reason = 'email-composer-close-begin') {
        this.deliveryClient.cancel(`${reason}:delivery-cancel`);
        this.setInteractionActive(false, `${reason}:interaction-off`);
        this.keyboard.blur({ close: false, reason });
        this.keyboard.forceHide(reason);
        this.focusedFieldId = null;
        this.state = 'closing';
        this.suspended = true;
        this.draw();
    }

    async close(reason = 'email-composer-close') {
        this.deliveryClient.cancel(`${reason}:delivery-cancel`);
        this.setInteractionActive(false, `${reason}:interaction-off`);
        this.keyboard.blur({ close: false, reason });
        this.keyboard.forceHide(reason);
        this.focusedFieldId = null;
        this.state = 'closed';
        this.suspended = false;
        this.root.visible = false;
    }

    setInteractionActive(active, reason = 'interaction-state') {
        this.interactionActive = !!active && this.root.visible && !this.suspended;
        if (this.interactionActive)
            this.attachTargets();
        else if (this.focusedFieldId) {
            this.keyboard.blur({ close: false, reason: `${reason}:interaction-disabled` });
            this.keyboard.forceHide(`${reason}:interaction-disabled`);
        }
        this.syncInteractionTargets(reason);
    }

    attachTargets() {
        if (this.targetsAttached)
            return;
        for (const record of this.fieldRecords) {
            const { spec, proxy } = record;
            attachXRInteractionTarget(proxy, {
                id: `xr-contact-email-composer-field-${spec.id}`,
                kind: 'xr-contact-email-composer-field',
                object: proxy,
                root: this.root,
                layer: 'XR_UI_TARGETS',
                priority: FIELD_PRIORITY,
                blocksRaycastBehind: true,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
                hoverTarget: {
                    id: `xr-contact-email-composer-field-${spec.id}`,
                    type: 'xr-contact-email-composer-field',
                    source: 'XRContactEmailComposerSurface',
                    payload: { fieldId: spec.id },
                },
                isEnabled: () => this.interactionActive && !this.suspended && proxy.visible && !proxy.userData.ignoreXRRaycast,
                activate: () => this.focusField(spec.id, 'semantic-activate'),
                onHoverChange: (hovered) => {
                    record.hovered = !!hovered;
                    this.draw();
                },
                onPressChange: (pressed) => {
                    record.pressed = !!pressed;
                    this.draw();
                },
            });
        }
        attachXRInteractionTarget(this.sendProxy, {
            id: 'xr-contact-email-composer-send',
            kind: 'xr-contact-email-composer-control',
            object: this.sendProxy,
            root: this.root,
            layer: 'XR_UI_TARGETS',
            priority: SEND_PRIORITY,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: {
                id: 'xr-contact-email-composer-send',
                type: 'xr-contact-email-composer-control',
                source: 'XRContactEmailComposerSurface',
                payload: { action: 'send' },
            },
            isEnabled: () => this.interactionActive
                && !this.suspended
                && this.deliveryState !== 'sending'
                && this.deliveryState !== 'sent'
                && this.sendProxy.visible
                && !this.sendProxy.userData.ignoreXRRaycast,
            activate: () => this.submit(),
            onHoverChange: (hovered) => {
                this.hoveredSend = !!hovered;
                this.draw();
            },
            onPressChange: (pressed) => {
                this.sendProxy.userData.jamosXRPressed = !!pressed;
                this.draw();
            },
        });
        this.targetsAttached = true;
        this.syncInteractionTargets('targets-attached');
    }

    detachTargets() {
        if (!this.targetsAttached)
            return;
        for (const record of this.fieldRecords)
            detachXRInteractionTarget(record.proxy);
        detachXRInteractionTarget(this.sendProxy);
        this.targetsAttached = false;
        this.syncInteractionTargets('targets-detached');
    }

    syncInteractionTargets(reason) {
        const enabled = this.targetsAttached && this.interactionActive && this.root.visible && !this.suspended;
        for (const record of this.fieldRecords) {
            const proxy = record.proxy;
            const changed = proxy.visible !== enabled
                || proxy.userData.ignoreXRRaycast === enabled
                || proxy.userData.jamosXRInputActive !== enabled;
            proxy.visible = enabled;
            proxy.userData.ignoreXRRaycast = !enabled;
            proxy.userData.jamosXRInputActive = enabled;
            if (!enabled) {
                record.hovered = false;
                record.pressed = false;
            }
            if (changed)
                notifyXRInteractionTargetStateChanged(proxy, `email-composer:${reason}`);
        }
        const sendEnabled = enabled
            && this.deliveryState !== 'sending'
            && this.deliveryState !== 'sent';
        const sendChanged = this.sendProxy.visible !== sendEnabled
            || this.sendProxy.userData.ignoreXRRaycast === sendEnabled
            || this.sendProxy.userData.jamosXRInputActive !== sendEnabled;
        this.sendProxy.visible = sendEnabled;
        this.sendProxy.userData.ignoreXRRaycast = !sendEnabled;
        this.sendProxy.userData.jamosXRInputActive = sendEnabled;
        if (!sendEnabled)
            this.hoveredSend = false;
        if (sendChanged)
            notifyXRInteractionTargetStateChanged(this.sendProxy, `email-composer:${reason}:send`);
    }

    focusField(fieldId, reason = 'focus-field') {
        if (!this.interactionActive || this.suspended)
            return false;
        const spec = FIELD_SPECS.find((entry) => entry.id === fieldId);
        if (!spec)
            return false;
        this.focusedFieldId = spec.id;
        this.deliveryState = this.deliveryState === 'invalid' ? 'ready' : this.deliveryState;
        this.deliveryMessage = `Editing ${spec.label.toLowerCase()}.`;
        const nextField = spec.id === 'name' ? 'email' : spec.id === 'email' ? 'message' : null;
        this.keyboard.focus({
            id: `contact-email-${spec.id}`,
            value: this.draft[spec.id],
            multiline: spec.multiline,
            inputMode: spec.inputMode,
            maxLength: spec.maxLength,
            onInput: (value) => {
                this.draft[spec.id] = value;
                this.draw();
            },
            onSubmit: () => {
                if (nextField)
                    this.focusField(nextField, `keyboard-enter:${spec.id}`);
            },
            onBlur: () => undefined,
        });
        this.root.userData.jamosXRContactEmailFocusedField = spec.id;
        this.root.userData.jamosXRContactEmailFocusReason = reason;
        this.draw();
        this.requestFiniteFrameWork(`email-field-focus:${spec.id}`);
        return true;
    }

    validateDraft() {
        if (!String(this.draft.name).trim())
            return { ok: false, fieldId: 'name', message: 'Please enter your name.' };
        if (!emailLooksValid(this.draft.email))
            return { ok: false, fieldId: 'email', message: 'Please enter a valid email address.' };
        if (!String(this.draft.message).trim())
            return { ok: false, fieldId: 'message', message: 'Please enter a message.' };
        return { ok: true };
    }

    async submit() {
        if (!this.interactionActive || this.suspended || this.deliveryState === 'sending')
            return false;
        const validation = this.validateDraft();
        if (!validation.ok) {
            this.deliveryState = 'invalid';
            this.deliveryMessage = validation.message;
            this.focusField(validation.fieldId, 'send-validation');
            this.draw();
            return false;
        }
        this.deliveryState = 'sending';
        this.deliveryMessage = 'Preparing secure JAM OS XR delivery…';
        this.syncInteractionTargets('send-begin');
        this.draw();
        const result = await this.deliveryClient.send({ ...this.draft });
        if (result?.ok) {
            this.deliveryState = 'sent';
            this.deliveryMessage = 'Message sent.';
            this.keyboard.blur({ close: true, reason: 'message-sent' });
            this.focusedFieldId = null;
        }
        else {
            this.deliveryState = 'failed';
            this.deliveryMessage = String(result?.message || 'Message could not be delivered. Your draft is still here.');
        }
        this.syncInteractionTargets('send-complete');
        this.draw();
        return result?.ok === true;
    }

    suspend(reason = 'xr-visibility-suspended') {
        this.deliveryClient.cancel(`${reason}:delivery-cancel`);
        this.suspended = true;
        this.keyboard.forceHide(`${reason}:keyboard-transient-release`);
        this.syncInteractionTargets(`${reason}:suspend`);
    }

    resume(reason = 'xr-visibility-resumed') {
        this.suspended = false;
        this.syncInteractionTargets(`${reason}:resume`);
        if (this.interactionActive && this.focusedFieldId)
            this.focusField(this.focusedFieldId, `${reason}:restore-focus`);
    }

    draw() {
        const ctx = this.context;
        if (!ctx)
            return;
        const w = this.canvas.width;
        const h = this.canvas.height;
        ctx.save();
        ctx.fillStyle = '#07131b';
        ctx.fillRect(0, 0, w, h);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#8eeaff';
        ctx.font = `800 ${Math.round(h * 0.050)}px system-ui, sans-serif`;
        ctx.fillText('Contact via JAM OS XR', w * 0.06, h * 0.095);
        ctx.fillStyle = '#9bbac5';
        ctx.font = `500 ${Math.round(h * 0.021)}px system-ui, sans-serif`;
        ctx.fillText('Select a field by touch, hand ray, or controller ray. Type without leaving XR.', w * 0.06, h * 0.135);

        const labelFont = Math.round(h * 0.020);
        const valueFont = Math.round(h * 0.026);
        for (const record of this.fieldRecords) {
            const { spec } = record;
            const x = spec.x * w;
            const y = spec.y * h;
            const width = spec.w * w;
            const height = spec.h * h;
            const focused = this.focusedFieldId === spec.id;
            roundedRect(ctx, x, y, width, height, h * 0.016);
            ctx.fillStyle = record.pressed
                ? '#154557'
                : focused
                    ? '#10384a'
                    : record.hovered
                        ? '#0f3040'
                        : '#0b2230';
            ctx.fill();
            ctx.strokeStyle = focused ? '#8cf1ff' : record.hovered ? '#55dff9' : '#235b6b';
            ctx.lineWidth = Math.max(2, h * (focused ? 0.004 : 0.0025));
            ctx.stroke();
            ctx.fillStyle = '#62dcff';
            ctx.font = `700 ${labelFont}px system-ui, sans-serif`;
            ctx.fillText(spec.label, x + w * 0.025, y + h * 0.038);
            const value = String(this.draft[spec.id] ?? '');
            ctx.fillStyle = value ? '#e8f8ff' : '#64808b';
            ctx.font = `500 ${valueFont}px system-ui, sans-serif`;
            const lines = wrapText(ctx, value || spec.placeholder, width - w * 0.05);
            let lineY = y + h * 0.078;
            const maxLines = Math.max(1, Math.floor((height - h * 0.065) / (valueFont * 1.30)));
            for (const line of lines.slice(0, maxLines)) {
                ctx.fillText(line || ' ', x + w * 0.025, lineY);
                lineY += valueFont * 1.30;
            }
        }

        const buttonX = SEND_SPEC.x * w;
        const buttonY = SEND_SPEC.y * h;
        const buttonW = SEND_SPEC.w * w;
        const buttonH = SEND_SPEC.h * h;
        roundedRect(ctx, buttonX, buttonY, buttonW, buttonH, buttonH * 0.45);
        ctx.fillStyle = this.sendProxy.userData.jamosXRPressed
            ? '#7ff4ff'
            : this.hoveredSend
                ? '#176b7e'
                : this.deliveryState === 'sending'
                    ? '#173742'
                    : '#104252';
        ctx.fill();
        ctx.strokeStyle = '#65e5ff';
        ctx.lineWidth = Math.max(2, h * 0.003);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = this.sendProxy.userData.jamosXRPressed ? '#042029' : '#dffaff';
        ctx.font = `800 ${Math.round(h * 0.027)}px system-ui, sans-serif`;
        const buttonLabel = this.deliveryState === 'sending'
            ? 'SENDING…'
            : this.deliveryState === 'sent'
                ? 'SENT ✓'
                : this.deliveryState === 'failed'
                    ? 'TRY AGAIN'
                    : 'SEND';
        ctx.fillText(buttonLabel, buttonX + buttonW * 0.5, buttonY + buttonH * 0.62);

        ctx.textAlign = 'left';
        ctx.fillStyle = this.deliveryState === 'invalid' || this.deliveryState === 'failed'
            ? '#ffb48a'
            : this.deliveryState === 'sent'
                ? '#9cfbd6'
                : '#7d9aa4';
        ctx.font = `500 ${Math.round(h * 0.018)}px system-ui, sans-serif`;
        const status = this.deliveryMessage || 'Compose and send without leaving immersive XR.';
        ctx.fillText(status, w * 0.06, h * 0.925);
        ctx.restore();
        this.texture.needsUpdate = true;
    }

    update(nowInput) {
        return this.keyboard.update(nowInput);
    }

    hasActiveFrameWork() {
        return this.keyboard.hasActiveFrameWork();
    }

    claimDirectionalInput() {
        return { kind: 'passed', reason: 'contact-email-composer-no-directional-input' };
    }

    getInteractiveRoots() {
        const roots = [];
        for (const record of this.fieldRecords) {
            if (record.proxy.visible && !record.proxy.userData.ignoreXRRaycast)
                roots.push(record.proxy);
        }
        if (this.sendProxy.visible && !this.sendProxy.userData.ignoreXRRaycast)
            roots.push(this.sendProxy);
        roots.push(...this.keyboard.getInteractiveRoots());
        return roots;
    }

    getDiagnostics() {
        return {
            owner: 'XRContactEmailComposerSurface',
            state: this.state,
            visible: this.root.visible,
            interactionActive: this.interactionActive,
            targetsAttached: this.targetsAttached,
            suspended: this.suspended,
            focusedFieldId: this.focusedFieldId,
            deliveryState: this.deliveryState,
            deliveryMessage: this.deliveryMessage,
            draft: {
                nameLength: this.draft.name.length,
                emailLength: this.draft.email.length,
                messageLength: this.draft.message.length,
            },
            fieldTargetIds: FIELD_SPECS.map((spec) => `xr-contact-email-composer-field-${spec.id}`),
            sendTargetId: 'xr-contact-email-composer-send',
            browserHandoffOnSend: false,
            mailtoOnSend: false,
            keyboardScaleInheritedFromPanelModeScale: false,
            keyboard: this.keyboard.getDiagnostics(),
            delivery: this.deliveryClient.getDiagnostics(),
        };
    }

    dispose() {
        this.deliveryClient.cancel('email-composer-dispose');
        this.detachTargets();
        this.keyboard.dispose();
        this.keyboardPlacementRoot.removeFromParent();
        this.root.removeFromParent();
        this.visualMesh.geometry.dispose();
        for (const record of this.fieldRecords)
            record.proxy.geometry.dispose();
        this.sendProxy.geometry.dispose();
        this.material.dispose?.();
        this.texture.dispose();
        this.canvas.width = 1;
        this.canvas.height = 1;
    }
}
