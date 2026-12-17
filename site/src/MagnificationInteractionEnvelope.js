const IDLE_VELOCITY_SQ = 4;
const FAST_VELOCITY_SQ = 2500;
function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
function almostEqual(a, b, epsilon = 1) {
    return Math.abs(a - b) <= epsilon;
}
function clampRectToScope(left, top, width, height, scope) {
    const maxLeft = Math.max(scope.x, scope.x + scope.width - width);
    const maxTop = Math.max(scope.y, scope.y + scope.height - height);
    const x = clamp(left, scope.x, maxLeft);
    const y = clamp(top, scope.y, maxTop);
    return new DOMRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
}
function rectContainsPoint(rect, x, y, inset = 0) {
    if (!rect)
        return false;
    return x >= rect.x + inset && x <= rect.x + rect.width - inset && y >= rect.y + inset && y <= rect.y + rect.height - inset;
}
function rectSizeMatches(rect, width, height) {
    if (!rect)
        return false;
    return almostEqual(rect.width, width, 2) && almostEqual(rect.height, height, 2);
}
export class MagnificationInteractionEnvelope {
    activeRect = null;
    leadRect = null;
    scopeSignature = '';
    reset() {
        this.activeRect = null;
        this.leadRect = null;
        this.scopeSignature = '';
    }
    update(input) {
        const viewportRect = new DOMRect(0, 0, Math.max(1, input.viewportWidth), Math.max(1, input.viewportHeight));
        const scope = this.normalizeScope(input.scopeRect, viewportRect);
        const nextScopeSig = `${scope.x},${scope.y},${scope.width},${scope.height}`;
        if (this.scopeSignature !== nextScopeSig) {
            this.scopeSignature = nextScopeSig;
            this.activeRect = null;
            this.leadRect = null;
        }
        const qualityTier = input.velocitySq < IDLE_VELOCITY_SQ ? 'idle' :
            input.velocitySq > FAST_VELOCITY_SQ ? 'fast' : 'tracking';
        const zoom = Math.max(0.0001, input.zoom);
        const sampleRadius = (input.lensRadius / zoom) * (1 + Math.max(0, Math.abs(input.barrelDistortion)));
        const tierOverscanMul = qualityTier === 'fast' ? 1.45 : qualityTier === 'tracking' ? 1.18 : 1.0;
        const overscanPx = Math.ceil(input.baseOverscanPx * tierOverscanMul + sampleRadius * (qualityTier === 'fast' ? 0.42 : qualityTier === 'tracking' ? 0.24 : 0.12));
        const sourceRadius = Math.max(1, Math.ceil(sampleRadius + overscanPx));
        const desiredWidth = Math.max(1, Math.min(scope.width, sourceRadius * 2));
        const desiredHeight = Math.max(1, Math.min(scope.height, sourceRadius * 2));
        const speed = Math.sqrt(Math.max(0, input.velocitySq));
        const dirLen = Math.hypot(input.velocityX, input.velocityY);
        const dirX = dirLen > 0.001 ? input.velocityX / dirLen : 0;
        const dirY = dirLen > 0.001 ? input.velocityY / dirLen : 0;
        const biasMul = qualityTier === 'fast' ? 0.34 : qualityTier === 'tracking' ? 0.18 : 0.08;
        const leadMul = qualityTier === 'fast' ? 0.62 : qualityTier === 'tracking' ? 0.38 : 0.18;
        const biasPx = Math.min(sourceRadius * 0.55, speed * 3.5, sourceRadius * biasMul + speed * 0.75);
        const leadPx = Math.min(sourceRadius * 0.95, biasPx + speed * 5.5 + sourceRadius * leadMul);
        const centered = this.makeRect(scope, input.cursorX, input.cursorY, desiredWidth, desiredHeight, 0, 0);
        const biased = this.makeRect(scope, input.cursorX, input.cursorY, desiredWidth, desiredHeight, dirX * biasPx, dirY * biasPx);
        const nextLead = this.makeRect(scope, input.cursorX, input.cursorY, desiredWidth, desiredHeight, dirX * leadPx, dirY * leadPx);
        const safeInset = Math.max(18, Math.floor(Math.min(desiredWidth, desiredHeight) * (qualityTier === 'fast' ? 0.28 : 0.22)));
        const shouldPromoteLead = rectSizeMatches(this.leadRect, desiredWidth, desiredHeight)
            && rectContainsPoint(this.leadRect, input.cursorX, input.cursorY, safeInset * 0.5);
        let promotedLead = false;
        const activeValid = rectSizeMatches(this.activeRect, desiredWidth, desiredHeight)
            && rectContainsPoint(this.activeRect, input.cursorX, input.cursorY, safeInset)
            && this.rectInsideScope(this.activeRect, scope);
        if (!activeValid) {
            this.activeRect = shouldPromoteLead && this.leadRect ? new DOMRect(this.leadRect.x, this.leadRect.y, this.leadRect.width, this.leadRect.height) : biased;
            promotedLead = shouldPromoteLead;
        }
        else if (this.activeRect) {
            // Gently steer the active rect toward the predictive target without thrashing.
            const lerp = qualityTier === 'fast' ? 0.22 : qualityTier === 'tracking' ? 0.14 : 0.08;
            const nextX = this.activeRect.x + (biased.x - this.activeRect.x) * lerp;
            const nextY = this.activeRect.y + (biased.y - this.activeRect.y) * lerp;
            this.activeRect = clampRectToScope(nextX, nextY, desiredWidth, desiredHeight, scope);
        }
        this.leadRect = nextLead;
        const activeRect = this.activeRect ?? centered;
        const safeRect = new DOMRect(activeRect.x + safeInset, activeRect.y + safeInset, Math.max(1, activeRect.width - safeInset * 2), Math.max(1, activeRect.height - safeInset * 2));
        return {
            activeRect,
            leadRect: this.leadRect,
            safeRect,
            qualityTier,
            overscanPx,
            promotedLead,
        };
    }
    normalizeScope(scopeRect, viewportRect) {
        if (!scopeRect || scopeRect.width <= 0 || scopeRect.height <= 0)
            return viewportRect;
        const x = clamp(scopeRect.x, viewportRect.x, viewportRect.x + viewportRect.width);
        const y = clamp(scopeRect.y, viewportRect.y, viewportRect.y + viewportRect.height);
        const maxWidth = Math.max(1, viewportRect.x + viewportRect.width - x);
        const maxHeight = Math.max(1, viewportRect.y + viewportRect.height - y);
        return new DOMRect(x, y, clamp(scopeRect.width, 1, maxWidth), clamp(scopeRect.height, 1, maxHeight));
    }
    makeRect(scope, cursorX, cursorY, width, height, biasX, biasY) {
        return clampRectToScope(cursorX - width * 0.5 + biasX, cursorY - height * 0.5 + biasY, width, height, scope);
    }
    rectInsideScope(rect, scope) {
        if (!rect)
            return false;
        return rect.x >= scope.x - 1 && rect.y >= scope.y - 1 && rect.x + rect.width <= scope.x + scope.width + 1 && rect.y + rect.height <= scope.y + scope.height + 1;
    }
}
