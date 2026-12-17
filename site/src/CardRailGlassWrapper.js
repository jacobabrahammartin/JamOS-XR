import * as THREE from "three";
import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
export class CardRailGlassWrapper {
    opts;
    host;
    root = null;
    panel = null;
    sheen = null;
    noise = null;
    ghost = null;
    mounted = false;
    xrModeActive = isXRPresentationMode();
    unbindXRMode = null;
    constructor(options = {}) {
        this.opts = {
            blurPx: Math.max(0, Number(options.blurPx ?? 30)),
            saturate: Math.max(0, Number(options.saturate ?? 1.28)),
            brightness: Math.max(0, Number(options.brightness ?? 1.04)),
            borderRadiusPx: Math.max(0, Number(options.borderRadiusPx ?? 30)),
            cornerRadiusScale: Math.max(0.5, Number(options.cornerRadiusScale ?? 1.08)),
            cornerRadiusBoostPx: Math.max(0, Number(options.cornerRadiusBoostPx ?? 2)),
            zIndex: Number(options.zIndex ?? 12),
            pointerEvents: options.pointerEvents ?? "none",
        };
        this.host = options.host ?? this.resolveDefaultHost();
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.ensureMounted();
    }
    syncToViewportRect(rect, intensity = 1) {
        if (this.xrModeActive) {
            this.hide(true);
            return;
        }
        this.ensureMounted();
        if (!this.root || !this.panel)
            return;
        const t = THREE.MathUtils.clamp(Number(intensity || 0), 0, 1);
        const x = Number(rect?.x ?? 0);
        const y = Number(rect?.y ?? 0);
        const w = Math.max(0, Number(rect?.width ?? 0));
        const h = Math.max(0, Number(rect?.height ?? 0));
        const baseRadius = Math.max(0, Number(rect?.radius ?? this.opts.borderRadiusPx));
        const r = this.computeCornerRadius(baseRadius, w, h);
        if (w < 1 || h < 1 || t <= 0.001) {
            this.hide(false);
            return;
        }
        this.panel.style.left = `${x}px`;
        this.panel.style.top = `${y}px`;
        this.panel.style.width = `${w}px`;
        this.panel.style.height = `${h}px`;
        this.panel.style.borderRadius = `${r}px`;
        this.panel.style.opacity = `${0.999 * t}`;
        this.panel.style.transform = "translate3d(0,0,0)";
        const blurPx = THREE.MathUtils.lerp(this.opts.blurPx * 0.18, this.opts.blurPx, Math.pow(t, 0.88));
        this.panel.style.backdropFilter = `blur(${blurPx}px) saturate(${this.opts.saturate}) brightness(${this.opts.brightness})`;
        this.panel.style.webkitBackdropFilter = `blur(${blurPx}px) saturate(${this.opts.saturate}) brightness(${this.opts.brightness})`;
        if (this.ghost) {
            this.ghost.style.opacity = `${THREE.MathUtils.lerp(0.0, 0.42, Math.pow(t, 1.08))}`;
            this.ghost.style.filter = `blur(${THREE.MathUtils.lerp(2, 16, t)}px)`;
        }
        if (this.sheen) {
            this.sheen.style.opacity = `${THREE.MathUtils.lerp(0.08, 0.92, Math.pow(t, 0.82))}`;
        }
        if (this.noise) {
            this.noise.style.opacity = `${THREE.MathUtils.lerp(0.018, 0.06, Math.pow(t, 0.9))}`;
        }
    }
    computeCornerRadius(baseRadius, width, height) {
        const maxRadius = Math.max(0, Math.min(width, height) * 0.5);
        const boosted = (Math.max(0, baseRadius) * this.opts.cornerRadiusScale) +
            this.opts.cornerRadiusBoostPx;
        return Math.min(maxRadius, boosted);
    }
    hide(immediate = false) {
        if (!this.panel)
            return;
        if (immediate) {
            this.panel.style.transition = "none";
            this.panel.style.opacity = "0";
            this.panel.style.transform = "translate3d(0,0,0)";
            if (this.ghost)
                this.ghost.style.opacity = "0";
            if (this.sheen)
                this.sheen.style.opacity = "0";
            if (this.noise)
                this.noise.style.opacity = "0";
            void this.panel.offsetHeight;
            this.panel.style.transition =
                "opacity 180ms ease, backdrop-filter 220ms ease, -webkit-backdrop-filter 220ms ease";
            return;
        }
        this.panel.style.opacity = "0";
        this.panel.style.transform = "translate3d(0,0,0)";
        if (this.ghost)
            this.ghost.style.opacity = "0";
        if (this.sheen)
            this.sheen.style.opacity = "0";
        if (this.noise)
            this.noise.style.opacity = "0";
    }
    dispose() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        this.root?.remove();
        this.root = null;
        this.panel = null;
        this.ghost = null;
        this.sheen = null;
        this.noise = null;
        this.mounted = false;
    }
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        if (active)
            this.hide(true);
        applyXRDomVisibility(this.root, active);
    }
    resolveDefaultHost() {
        try {
            return document.body;
        }
        catch {
            return null;
        }
    }
    ensureMounted() {
        if (this.mounted)
            return;
        if (!this.host || typeof document === "undefined")
            return;
        const root = document.createElement("div");
        const panel = document.createElement("div");
        const ghost = document.createElement("div");
        const sheen = document.createElement("div");
        const noise = document.createElement("div");
        root.className = "cardrail-css-glass-wrapper-root";
        panel.className = "cardrail-css-glass-wrapper-panel";
        ghost.className = "cardrail-css-glass-wrapper-ghost";
        sheen.className = "cardrail-css-glass-wrapper-sheen";
        noise.className = "cardrail-css-glass-wrapper-noise";
        Object.assign(root.style, {
            position: "fixed",
            inset: "0",
            pointerEvents: "none",
            overflow: "visible",
            zIndex: String(this.opts.zIndex),
        });
        Object.assign(panel.style, {
            position: "fixed",
            left: "0px",
            top: "0px",
            width: "0px",
            height: "0px",
            opacity: "0",
            transform: "translate3d(0,0,0)",
            transformOrigin: "center center",
            pointerEvents: this.opts.pointerEvents,
            overflow: "hidden",
            isolation: "isolate",
            borderRadius: `${this.opts.borderRadiusPx}px`,
            background: "linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.08) 36%, rgba(255,255,255,0.05) 100%)",
            border: "0 solid transparent",
            boxShadow: "none",
            backdropFilter: `blur(${Math.max(0, this.opts.blurPx * 0.18)}px) saturate(${this.opts.saturate}) brightness(${this.opts.brightness})`,
            transition: "opacity 180ms ease, backdrop-filter 220ms ease, -webkit-backdrop-filter 220ms ease",
            willChange: "left, top, width, height, opacity, border-radius, backdrop-filter",
        });
        Object.assign(ghost.style, {
            position: "absolute",
            inset: "0",
            pointerEvents: "none",
            opacity: "0",
            background: "radial-gradient(130% 95% at 50% 42%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.10) 28%, rgba(255,255,255,0.03) 56%, rgba(255,255,255,0.00) 78%)",
            mixBlendMode: "screen",
            filter: "blur(2px)",
            transition: "opacity 180ms ease, filter 220ms ease",
        });
        Object.assign(sheen.style, {
            position: "absolute",
            inset: "0",
            pointerEvents: "none",
            background: "linear-gradient(180deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0.09) 18%, rgba(255,255,255,0.02) 42%, rgba(255,255,255,0.00) 65%)",
            mixBlendMode: "screen",
            opacity: "0",
            transition: "opacity 180ms ease",
        });
        Object.assign(noise.style, {
            position: "absolute",
            inset: "0",
            pointerEvents: "none",
            opacity: "0",
            mixBlendMode: "soft-light",
            transition: "opacity 180ms ease",
            backgroundImage: `
        radial-gradient(circle at 18% 22%, rgba(255,255,255,0.9) 0 0.7px, transparent 1px),
        radial-gradient(circle at 72% 34%, rgba(255,255,255,0.8) 0 0.7px, transparent 1px),
        radial-gradient(circle at 44% 78%, rgba(255,255,255,0.7) 0 0.7px, transparent 1px)
      `,
            backgroundSize: "160px 160px",
            backgroundRepeat: "repeat",
        });
        panel.appendChild(ghost);
        panel.appendChild(noise);
        panel.appendChild(sheen);
        root.appendChild(panel);
        this.host.appendChild(root);
        this.root = root;
        this.panel = panel;
        this.ghost = ghost;
        this.sheen = sheen;
        this.noise = noise;
        this.mounted = true;
    }
}
