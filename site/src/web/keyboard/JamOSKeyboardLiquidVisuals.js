// @ts-check
// #region Finite keyboard-only liquid presentation
// The original button DOM, icons, hitboxes and hinge transforms remain owned
// by JamOSWebSearchCardRail. No independent WebGL context or animation clock.

export class JamOSKeyboardLiquidVisuals {
    #root;
    #svg;
    #shadow;
    #light;
    #preferences;
    #lastContactKey = null;
    #bounds = null;
    #pointPool;
    #layers;
    #state = 'idle';
    #samples = 0;

    /** @param {HTMLElement} root
     *  @param {object} preferences
     */
    constructor(root, preferences) {
        this.#root = root;
        this.#preferences = preferences;
        const svgNS = 'http://www.w3.org/2000/svg';
        this.#svg = document.createElementNS(svgNS, 'svg');
        this.#svg.classList.add('jamos-keyboard-liquid-trail');
        this.#svg.setAttribute('aria-hidden', 'true');
        this.#shadow = document.createElementNS(svgNS, 'polyline');
        this.#shadow.setAttribute('class', 'jamos-keyboard-liquid-trail-depth');
        this.#light = document.createElementNS(svgNS, 'polyline');
        this.#light.setAttribute('class', 'jamos-keyboard-liquid-trail-light');
        this.#svg.append(this.#shadow, this.#light);
        this.#layers = [this.#shadow, this.#light];
        this.#pointPool = Array.from({ length: 160 }, () => [this.#svg.createSVGPoint(), this.#svg.createSVGPoint()]);
        root.append(this.#svg);
        this.configure(preferences);
    }

    configure(snapshot) {
        this.#preferences = snapshot;
        this.#root.dataset.liquidMaterial = snapshot.appearance;
        this.#root.dataset.swipeEnabled = String(snapshot.swipeEnabled);
        this.#root.dataset.trailMaterial = snapshot.trailMaterial;
        this.#root.dataset.contactRipples = String(snapshot.contactRipplesEnabled);
        this.#root.style.setProperty('--jamos-keyboard-liquid-volume', String(snapshot.volume));
        this.#root.style.setProperty('--jamos-keyboard-liquid-blur', `${Math.round(snapshot.blur * 13)}px`);
        this.#root.style.setProperty('--jamos-keyboard-liquid-refract', String(snapshot.refraction));
        this.#root.style.setProperty('--jamos-keyboard-liquid-viscosity', String(snapshot.viscosity));
        this.#root.style.setProperty('--jamos-keyboard-liquid-elasticity', String(snapshot.elasticity));
        this.#root.style.setProperty('--jamos-keyboard-liquid-wave-speed', String(snapshot.rippleSpeed));
        this.#root.style.setProperty('--jamos-keyboard-liquid-wave-damping', String(snapshot.waveDamping));
        this.#root.style.setProperty('--jamos-keyboard-liquid-ripple-alpha', String(snapshot.rippleAmplitude));
        this.#root.style.setProperty('--jamos-keyboard-liquid-sheen', String((.25 + snapshot.volume * .65).toFixed(3)));
        this.#root.style.setProperty('--jamos-keyboard-liquid-volume-depth', `${Math.round(3 + snapshot.volume * 10)}px`);
        this.#root.style.setProperty('--jamos-keyboard-liquid-highlight-shift', `${Math.round((snapshot.refraction - .5) * 6)}px`);
        this.#root.style.setProperty('--jamos-keyboard-liquid-impact-duration', `${Math.round(320 + snapshot.elasticity * 350 + snapshot.waveDamping * 220)}ms`);
        this.#root.style.setProperty('--jamos-keyboard-liquid-trail-fade', `${Math.round(120 + snapshot.viscosity * 480)}ms`);
        if (!snapshot.swipeEnabled || snapshot.trailMaterial === 'none') this.clearTrail();
    }

    /** @param {HTMLElement|null} key @param {number} clientX @param {number} clientY */
    contact(key, clientX, clientY) {
        if (!key || key === this.#lastContactKey) return;
        this.#lastContactKey = key;
        if (this.#preferences.appearance === 'original' || !this.#preferences.contactRipplesEnabled) return;
        const r = key.getBoundingClientRect();
        key.style.setProperty('--key-contact-x', `${Math.max(0, Math.min(100, (clientX - r.left) / Math.max(1,r.width)*100))}%`);
        key.style.setProperty('--key-contact-y', `${Math.max(0, Math.min(100, (clientY - r.top) / Math.max(1,r.height)*100))}%`);
        key.classList.remove('jamos-keyboard-liquid-impact');
        // Re-arm only this finite CSS disturbance. No per-frame JavaScript.
        void key.offsetWidth;
        key.classList.add('jamos-keyboard-liquid-impact');
    }

    /**
     * Render a single finite path on the existing DOM keyboard surface.
     * @param {readonly {x: number,y: number}[]} points
     */
    trail(points) {
        if (!this.#preferences.swipeEnabled || this.#preferences.trailMaterial === 'none' || points.length < 2) {
            this.clearTrail();
            return;
        }
        const r = this.#bounds ?? this.#root.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const start = Math.max(0, points.length - this.#pointPool.length);
        const count = points.length - start;
        // Retain both polylines and their bounded point objects. Only positions
        // change; no path strings, DOM nodes or geometry are rebuilt per move.
        this.#layers.forEach((line, layer) => {
            while (line.points.numberOfItems > count) line.points.removeItem(line.points.numberOfItems - 1);
            points.forEach((point, index) => {
                if (index < start) return;
                const slot = index - start;
                const item = slot < line.points.numberOfItems ? line.points.getItem(slot)
                    : line.points.appendItem(this.#pointPool[slot][layer]);
                item.x = point.x - r.left;
                item.y = point.y - r.top;
            });
        });
        this.#svg.dataset.active = 'true';
        this.#state = 'drawing';
        this.#samples = count;
    }

    beginContact() {
        this.#bounds = this.#root.getBoundingClientRect();
        this.#svg.setAttribute('viewBox', `0 0 ${this.#bounds.width} ${this.#bounds.height}`);
        this.#samples = 0;
        this.clearTrail();
        this.#state = 'contact';
        this.resetContact();
    }

    clearTrail() {
        this.#svg.dataset.active = 'false';
        this.#state = 'idle';
    }

    report() { return Object.freeze({ state: this.#state, samples: this.#samples, material: this.#preferences.trailMaterial }); }

    resetContact() { this.#lastContactKey = null; }

    dispose() {
        this.clearTrail();
        this.#shadow.points.clear();
        this.#light.points.clear();
        this.#root.removeAttribute('data-liquid-material');
        this.#root.removeAttribute('data-swipe-enabled');
        this.#root.removeAttribute('data-trail-material');
        this.#root.removeAttribute('data-contact-ripples');
        this.#root.querySelectorAll('.jamos-keyboard-liquid-impact').forEach(el => el.classList.remove('jamos-keyboard-liquid-impact'));
        this.#svg.remove();
    }
}
// #endregion
