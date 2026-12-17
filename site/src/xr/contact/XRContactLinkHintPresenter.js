import * as THREE from 'three';
import { createTextPlane } from '../../XRSpatialUIPrimitives.js';

export const XR_CONTACT_LINK_HINT_MESSAGE = 'Explore here in XR • Live link available in your browser for your convenience';
export const XR_CONTACT_LINK_ACTIVATED_MESSAGE = 'Opening live link in browser at your convenience…';

const HOVER_DWELL_MS = 180;
const TYPE_CHARACTER_MS = 12;
const UNTYPE_CHARACTER_MS = 7;
const CONFIRMED_HOLD_MS = 2000;

function runtimeNow() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/**
 * Reusable contextual typing hint. It knows no destination, URL, PDF, or card
 * semantics; callers provide only the current card anchor and lifecycle intent.
 */
export class XRContactLinkHintPresenter {
    constructor(options = {}) {
        this.hoverMessage = String(options.hoverMessage || options.message || XR_CONTACT_LINK_HINT_MESSAGE);
        this.activationMessage = String(options.activationMessage || XR_CONTACT_LINK_ACTIVATED_MESSAGE);
        this.message = this.hoverMessage;
        this.onFrameWorkRequest = options.onFrameWorkRequest ?? (() => {});
        this.root = new THREE.Group();
        this.root.name = 'XRContactLinkHintPresenterRoot';
        this.root.visible = false;
        this.root.userData.jamosXRVisualOwner = 'XRContactLinkHintPresenter';
        this.root.userData.jamosXRSemanticRole = 'contact-dual-path-contextual-hint';
        this.text = createTextPlane('', 1, 0.12, {
            background: 'rgba(4,20,29,0.78)',
            borderColor: 'rgba(92,222,255,0.68)',
            borderWidth: 2,
            textColor: '#dff8ff',
            fontSizePx: 44,
            fontWeight: 650,
            paddingPx: 38,
            lineHeightPx: 52,
            radiusPx: 46,
            align: 'center',
            verticalAlign: 'middle',
            shadowColor: 'rgba(70,220,255,0.70)',
            shadowBlurPx: 10,
            maxLines: 2,
            opacity: 1,
        });
        this.text.mesh.name = 'XRContactLinkHintTextPlane';
        this.text.mesh.material.depthTest = true;
        this.text.mesh.material.depthWrite = false;
        this.text.mesh.renderOrder = 736;
        this.root.add(this.text.mesh);
        this.state = 'hidden';
        this.charCount = 0;
        this.stateStartedAt = 0;
        this.lastStepAt = 0;
        this.hoverWanted = false;
        this.confirmed = false;
        this.anchorCardIndex = null;
        this.anchorGroup = null;
        this.suspendedAt = 0;
        this.lastReason = 'constructed-hidden';
    }

    requestHover(anchor, reason = 'contact-card-hover') {
        if (!anchor?.cardGroup || !anchor?.frame)
            return this.requestLeave(`${reason}:missing-anchor`);
        if (!this.confirmed)
            this.setMessage(this.hoverMessage, false);
        const sameAnchor = this.anchorGroup === anchor.cardGroup && this.anchorCardIndex === anchor.cardIndex;
        this.anchorToCard(anchor);
        this.hoverWanted = true;
        this.confirmed = false;
        this.lastReason = reason;
        const now = runtimeNow();
        if (this.state === 'hidden') {
            this.state = 'dwell';
            this.stateStartedAt = now;
            this.lastStepAt = now;
            this.charCount = 0;
            this.root.visible = false;
            this.requestFrame('contact-link-hint-hover-dwell');
        }
        else if (this.state === 'untyping') {
            this.state = this.charCount > 0 ? 'typing-in' : 'dwell';
            this.stateStartedAt = now;
            this.lastStepAt = now;
            this.root.visible = this.charCount > 0;
            this.requestFrame('contact-link-hint-reverse-to-typing');
        }
        else if (!sameAnchor) {
            this.requestFrame('contact-link-hint-reanchored');
        }
    }

    requestLeave(reason = 'contact-card-hover-leave') {
        this.hoverWanted = false;
        this.confirmed = false;
        this.lastReason = reason;
        const now = runtimeNow();
        if (this.state === 'hidden')
            return;
        if (this.state === 'dwell') {
            this.hideImmediate(`${reason}:dwell-cancelled`);
            return;
        }
        this.state = 'untyping';
        this.stateStartedAt = now;
        this.lastStepAt = now;
        this.requestFrame('contact-link-hint-untyping-start');
    }

    requestLinkActivated(anchor = null, reason = 'contact-open-link-activated') {
        if (anchor?.cardGroup && anchor?.frame)
            this.anchorToCard(anchor);
        // Activation owns a distinct confirmation sentence and lifecycle. It is not
        // coupled to hover, so the rail can safely clear hover for the browser handoff
        // without untyping this confirmation before the user can read it.
        this.setMessage(this.activationMessage, true);
        this.hoverWanted = false;
        this.confirmed = true;
        this.lastReason = reason;
        const now = runtimeNow();
        this.state = 'typing-in';
        this.stateStartedAt = now;
        this.lastStepAt = now - TYPE_CHARACTER_MS;
        this.charCount = 0;
        this.root.visible = true;
        this.redraw();
        this.requestFrame('contact-link-hint-link-activated');
    }

    requestDismissForOverlay(reason = 'contact-web-snapshot-open') {
        this.hoverWanted = false;
        this.confirmed = false;
        this.lastReason = reason;
        if (this.charCount <= 0) {
            this.hideImmediate(reason);
            return;
        }
        this.state = 'untyping';
        this.stateStartedAt = runtimeNow();
        this.lastStepAt = this.stateStartedAt;
        this.requestFrame('contact-link-hint-overlay-dismiss-untyping');
    }

    setSuspended(suspended, reason = 'xr-visibility') {
        const next = !!suspended;
        if (next) {
            if (this.suspendedAt > 0)
                return;
            this.suspendedAt = runtimeNow();
            this.lastReason = `${reason}:suspended`;
            return;
        }
        if (this.suspendedAt <= 0)
            return;
        const now = runtimeNow();
        const pausedFor = Math.max(0, now - this.suspendedAt);
        this.suspendedAt = 0;
        this.stateStartedAt += pausedFor;
        this.lastStepAt += pausedFor;
        this.lastReason = `${reason}:resumed`;
        if (this.hasActiveFrameWork())
            this.requestFrame('contact-link-hint-resume');
    }

    update(nowInput = runtimeNow()) {
        if (this.suspendedAt > 0 || this.state === 'hidden')
            return false;
        const now = Number(nowInput) || runtimeNow();
        if (this.state === 'dwell') {
            if (!this.hoverWanted) {
                this.hideImmediate('hover-dwell-ended');
                return true;
            }
            if (now - this.stateStartedAt >= HOVER_DWELL_MS) {
                this.state = 'typing-in';
                this.stateStartedAt = now;
                this.lastStepAt = now - TYPE_CHARACTER_MS;
                this.root.visible = true;
                this.requestFrame('contact-link-hint-typing-start');
                return true;
            }
            this.requestFrame('contact-link-hint-dwell-active');
            return false;
        }
        if (this.state === 'typing-in') {
            const elapsed = Math.max(0, now - this.lastStepAt);
            const steps = Math.max(0, Math.floor(elapsed / TYPE_CHARACTER_MS));
            if (steps > 0) {
                this.charCount = Math.min(this.message.length, this.charCount + steps);
                this.lastStepAt += steps * TYPE_CHARACTER_MS;
                this.redraw();
            }
            if (this.charCount >= this.message.length) {
                this.state = this.confirmed ? 'confirmed-hold' : 'visible';
                this.stateStartedAt = now;
            }
            if (this.state === 'typing-in')
                this.requestFrame('contact-link-hint-typing-active');
            return steps > 0;
        }
        if (this.state === 'visible') {
            if (!this.hoverWanted) {
                this.requestLeave('contact-link-hint-visible-hover-ended');
                return true;
            }
            return false;
        }
        if (this.state === 'confirmed-hold') {
            if (now - this.stateStartedAt >= CONFIRMED_HOLD_MS) {
                this.confirmed = false;
                if (this.hoverWanted) {
                    this.state = 'visible';
                }
                else {
                    this.state = 'untyping';
                    this.stateStartedAt = now;
                    this.lastStepAt = now;
                    this.requestFrame('contact-link-hint-confirmed-hold-ended');
                }
                return true;
            }
            this.requestFrame('contact-link-hint-confirmed-hold-active');
            return false;
        }
        if (this.state === 'untyping') {
            const elapsed = Math.max(0, now - this.lastStepAt);
            const steps = Math.max(0, Math.floor(elapsed / UNTYPE_CHARACTER_MS));
            if (steps > 0) {
                this.charCount = Math.max(0, this.charCount - steps);
                this.lastStepAt += steps * UNTYPE_CHARACTER_MS;
                this.redraw();
            }
            if (this.charCount <= 0) {
                this.hideImmediate('contact-link-hint-untyping-complete');
                return true;
            }
            this.requestFrame('contact-link-hint-untyping-active');
            return steps > 0;
        }
        return false;
    }

    anchorToCard(anchor) {
        const cardGroup = anchor.cardGroup;
        const frame = anchor.frame;
        if (!cardGroup || !frame?.center || !frame?.normal || !Array.isArray(frame.corners) || frame.corners.length < 4)
            return false;
        if (this.root.parent !== cardGroup)
            cardGroup.add(this.root);
        this.anchorGroup = cardGroup;
        this.anchorCardIndex = Number.isFinite(Number(anchor.cardIndex)) ? Number(anchor.cardIndex) : null;
        cardGroup.updateWorldMatrix(true, false);
        const up = frame.corners[0].clone().sub(frame.corners[3]).normalize();
        const right = frame.corners[1].clone().sub(frame.corners[0]).normalize();
        const normal = frame.normal.clone().normalize();
        // The existing Open/Link action dock sits close to the lower card edge.
        // Anchor the generic hint just beneath that dock instead of far below the
        // card, so the copy reads as contextual help for the live-link control.
        const worldPoint = frame.center.clone()
            .addScaledVector(up, -frame.height * 0.53)
            .addScaledVector(normal, 0.016);
        this.root.position.copy(cardGroup.worldToLocal(worldPoint));
        const basis = new THREE.Matrix4().makeBasis(right, up, normal);
        const worldQuaternion = new THREE.Quaternion().setFromRotationMatrix(basis);
        const parentWorldQuaternion = cardGroup.getWorldQuaternion(new THREE.Quaternion()).invert();
        this.root.quaternion.copy(parentWorldQuaternion.multiply(worldQuaternion));
        const worldScale = cardGroup.getWorldScale(new THREE.Vector3());
        const desiredWorldWidth = Math.max(0.22, frame.width * 0.92);
        const desiredWorldHeight = Math.max(0.052, frame.height * 0.10);
        const localWidth = desiredWorldWidth / Math.max(0.0001, Math.abs(worldScale.x));
        const localHeight = desiredWorldHeight / Math.max(0.0001, Math.abs(worldScale.y));
        this.text.setWorldSize(localWidth, localHeight);
        this.root.scale.setScalar(1);
        this.root.updateMatrixWorld(true);
        return true;
    }

    setMessage(message, resetTyping = false) {
        const next = String(message || '');
        if (next === this.message && !resetTyping)
            return false;
        this.message = next;
        if (resetTyping)
            this.charCount = 0;
        else
            this.charCount = Math.min(this.charCount, this.message.length);
        this.redraw();
        return true;
    }

    redraw() {
        this.text.update(this.message.slice(0, this.charCount));
        this.root.visible = this.charCount > 0;
    }

    hideImmediate(reason = 'hide-immediate') {
        this.state = 'hidden';
        this.charCount = 0;
        this.stateStartedAt = runtimeNow();
        this.lastStepAt = this.stateStartedAt;
        this.hoverWanted = false;
        this.confirmed = false;
        this.root.visible = false;
        this.text.update('');
        this.lastReason = reason;
    }

    hasActiveFrameWork() {
        if (this.suspendedAt > 0)
            return false;
        return this.state === 'dwell'
            || this.state === 'typing-in'
            || this.state === 'untyping'
            || this.state === 'confirmed-hold';
    }

    requestFrame(reason) {
        this.onFrameWorkRequest(reason);
    }

    getReport() {
        return {
            owner: 'XRContactLinkHintPresenter',
            message: this.message,
            hoverMessage: this.hoverMessage,
            activationMessage: this.activationMessage,
            confirmedHoldMs: CONFIRMED_HOLD_MS,
            state: this.state,
            visible: this.root.visible,
            charCount: this.charCount,
            messageLength: this.message.length,
            hoverWanted: this.hoverWanted,
            confirmed: this.confirmed,
            anchorCardIndex: this.anchorCardIndex,
            suspended: this.suspendedAt > 0,
            lastReason: this.lastReason,
        };
    }

    dispose() {
        this.hideImmediate('dispose');
        this.root.removeFromParent();
        this.text.dispose();
        this.anchorGroup = null;
    }
}
