import { GLASS_DURATION_MS, createGlassTransition, resolveGlassAmount, reverseGlassTransition,
    glassPhase, resolveVideoDockUv } from './JamOSGlass.js?v=video-glass-15';

// #region Single-clock video glass controller
const frameDispatch = Object.freeze({
    classic: () => {},
    glass: () => {},
    'to-classic': (owner, now) => owner.applyFrame(now),
    'to-glass': (owner, now) => owner.applyFrame(now),
});
const presentationDispatch = Object.freeze({
    visible: owner => owner.syncVisible(),
    hidden: owner => owner.material.setGlassAmount(0),
});

export class JamOSVideoGlassController {
    transition = createGlassTransition();
    phase = 'classic';
    presentation = 'hidden';
    amount = 0;
    projection = { width: 0, height: 0 };
    revision = 0;
    measuredRevision = -1;

    constructor(dock, material, canvas) {
        this.dock = dock;
        this.bar = dock.querySelector('.video-controls-bar');
        this.button = dock.querySelector('#vc-glass');
        this.material = material;
        this.canvas = canvas;
        this.motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.invalidate = () => { this.revision += 1; };
        this.onMotion = () => {
            this.motion.matches && this.finish(performance.now());
        };
        this.observer = typeof ResizeObserver === 'function' ? new ResizeObserver(this.invalidate) : null;
        this.observer?.observe(this.bar);
        this.observer?.observe(this.canvas);
        window.addEventListener('resize', this.invalidate, { passive: true });
        this.motion.addEventListener?.('change', this.onMotion);
        this.button.onclick = event => { event.stopPropagation(); this.toggle(performance.now()); };
        this.writeFrame(0, 'classic');
    }
    setProjection(width, height) {
        const changed = width !== this.projection.width || height !== this.projection.height;
        changed && this.replaceProjection(width, height);
    }
    replaceProjection(width, height) {
        this.projection = { width, height };
        this.invalidate();
    }
    setPresentation(presentation) {
        (this.presentation !== presentation) && this.changePresentation(presentation);
    }
    changePresentation(presentation) {
        this.presentation = presentation;
        presentationDispatch[presentation](this);
    }
    syncVisible() {
        this.invalidate();
        this.syncGeometry();
        this.material.setGlassAmount(this.amount);
    }
    syncGeometry() {
        // The same bar is measured only on projection/layout changes. No
        // per-frame bounds reads during stable playback or the material animation.
        this.presentation === 'visible' && this.revision !== this.measuredRevision && this.measure();
    }
    measure() {
        this.measuredRevision = this.revision;
        const dockRect = this.bar.getBoundingClientRect();
        const viewport = this.canvas.getBoundingClientRect();
        const radius = Number.parseFloat(getComputedStyle(this.bar).borderTopLeftRadius) || 0;
        const bounds = resolveVideoDockUv(viewport, dockRect, this.projection, radius);
        this.material.setGlassDock(bounds);
    }
    toggle(now) {
        this.transition = reverseGlassTransition(this.transition, now, this.motion.matches ? 0 : GLASS_DURATION_MS);
        this.button.setAttribute('aria-pressed', String(this.transition.destination === 'glass'));
        this.applyFrame(now);
    }
    finish(now) {
        this.transition = createGlassTransition(this.transition.destination, undefined, now, 0);
        this.applyFrame(now);
    }
    update(now) {
        this.syncGeometry();
        frameDispatch[this.phase](this, now);
    }
    applyFrame(now) {
        const amount = resolveGlassAmount(this.transition, now);
        const phase = glassPhase(this.transition, now);
        (amount !== this.amount || phase !== this.phase) && this.writeFrame(amount, phase);
    }
    writeFrame(amount, phase) {
        this.amount = amount;
        this.phase = phase;
        this.dock.dataset.glassState = phase;
        this.dock.style.setProperty('--jamos-glass', amount.toFixed(5));
        this.dock.style.setProperty('--jamos-glass-inverse', (1 - amount).toFixed(5));
        this.material.setGlassAmount(this.presentation === 'visible' ? amount : 0);
    }
    dispose() {
        this.setPresentation('hidden');
        this.observer?.disconnect();
        window.removeEventListener('resize', this.invalidate);
        this.motion.removeEventListener?.('change', this.onMotion);
        this.button.onclick = null;
    }
}
// #endregion
