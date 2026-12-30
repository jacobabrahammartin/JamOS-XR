/*Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
  CardRail.ts Ã¢â‚¬Â¢ The Core Navigation System
  
  PERFORMANCE OPTIMIZED EDITION:
  - Ã¢Ëœâ€¦ FREEZE FIX: Replaced tight animation loops with safe async polling.
  - Ã¢Ëœâ€¦ A11Y FIX: Title/Subtitle meshes now correctly redirect to Folder Content when open.
  - Ã¢Ëœâ€¦ TECH STACK REMOVED: Cleaned up legacy folder paths.
  
  STATE:
  - Preserves LayoutMode, Typewriter, Dock, Folder, Videos.
  - Auto-closes folders on scroll.
Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬*/
// #region Imports
import * as THREE from "three";
import { getProjectOverlayIcons } from './projects/ProjectPresentationPreferences.js?v=project-media-1';
import { MORE_CARD_ICON_URLS } from './projects/MoreCardIconManifest.js';
import { resolvePortraitRailY, resolvePortraitRailDepth, resolvePortraitRailSpacing, resolvePortraitVisibility, resolvePortraitZenithFrame, resolvePortraitInterior, resolvePortraitFrameBands } from "./web/portrait/JamOSPortraitLayout.js?v=portrait-16";
import { getPortraitLayoutTuning } from "./web/portrait/PortraitLayoutTuning.js?v=grid-gap-1";
import { createAndAttachJamosDock } from './JamosDock.js?v=portrait-6';
import { JamOSFolder } from './JamOSFolder.js?v=folder-search-2';
import { resolveProjectOverlayLayout, resolveProjectDockAction, resolveNativeProjectDockDensity, resolveProjectFrontBounds, resolveProjectTechIconOpacity, resolveProjectMediaFit } from './projects/ProjectOverlayLayoutResolver.js?v=project-media-2';
import { HomeCardGraphicSlot } from "./home/HomeCardGraphics.js";
import { resolveHomeGraphicBounds, smoothUnit } from "./home/HomeCardPreferences.js";
import { resolveJamOSMediaUrlAsync, resolveJamOSMediaUrlSync } from './JamOSProductionMediaResolver.js';
import { findWebHostedVideoRoute, bindWebHostedVideo, recoverWebHostedVideo, hasActiveWebHostedVideoBinding, releaseWebHostedVideo } from './JamOSWebMediaAuthority.js';
import { CardRailGlassWrapper } from "./CardRailGlassWrapper.js";
import { resolveAboutZenithBounds, fitAboutZenithScale, resolveAboutZenithScale, roundedAboutFrameContour } from "./web/about/JamOSAboutZenith.js?v=about-zenith-14";
let lastProjectOverlayLayoutSnapshot = null;
try {
    if (typeof window !== 'undefined') {
        window.__JAMOS_PROJECT_OVERLAY_LAYOUT_REPORT__ = () => lastProjectOverlayLayoutSnapshot;
    }
}
catch { }
// #endregion
// #region Developer Toggles
// Quick compile-time defaults. Flip these booleans to enable/disable features globally.
const CARDRAIL_DEFAULT_SHOW_FRAME_STROKE = true; // Blue outer frame stroke + glow around cards (default OFF) // Blue outer frame stroke + glow around cards
const CARDRAIL_DEFAULT_ENABLE_DEPTH_OCCLUDER = true; // Depth-only occluder band for spotlight card (prevents bleed) (default ON) // Depth-only occluder band for spotlight card (prevents bleed)
const CARDRAIL_DEPTH_OCCLUDER_BORDER_ONLY = false; // #endregion
// #region Texture Cache
const TEXTURE_CACHE = new Map();
const _MORE_GLOW_TEX_CACHE = { tex: null };
function getMoreMenuGlowTexture() {
    if (_MORE_GLOW_TEX_CACHE.tex)
        return _MORE_GLOW_TEX_CACHE.tex;
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    const cx = c.width * 0.5;
    const cy = c.height * 0.5;
    const r0 = c.width * 0.10;
    const r1 = c.width * 0.48;
    const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
    g.addColorStop(0.0, "rgba(255,255,255,0.85)");
    g.addColorStop(0.25, "rgba(255,255,255,0.35)");
    g.addColorStop(0.55, "rgba(255,255,255,0.12)");
    g.addColorStop(1.0, "rgba(255,255,255,0.0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r1, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _MORE_GLOW_TEX_CACHE.tex = tex;
    return tex;
}
function loadTextureCached(url) {
    if (TEXTURE_CACHE.has(url))
        return TEXTURE_CACHE.get(url);
    const tex = new THREE.TextureLoader().load(url, undefined, undefined, () => { try {
        console.warn("[CardRail] texture load failed:", url);
    }
    catch { } });
    tex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
    tex.anisotropy = 2;
    TEXTURE_CACHE.set(url, tex);
    return tex;
}
// #region Projects Proxy Defaults + URL Normalization
const DEFAULT_PROJECTS_PROXY_VIDEO_URL = "/videos/jamos_proxy_project_video.mp4";
/**
 * Normalizes a URL-ish string:
 * - empty/whitespace -> fallback
 * - "off"/"none"/"disable(d)" -> "" (explicitly disable)
 * - "http(s)://..." -> as-is
 * - "/path/..." -> as-is
 * - "path/..." -> "/path/..."
 */
const _URL_PROTO_RE = /^https?:\/\//i;
function normalizeUrlOrFallback(input, fallback) {
    const s = String(input ?? "").trim();
    if (!s)
        return fallback;
    const low = s.toLowerCase();
    if (low === "none" || low === "off" || low === "disable" || low === "disabled")
        return "";
    if (_URL_PROTO_RE.test(s))
        return s;
    if (s.startsWith("/"))
        return s;
    return "/" + s.replace(/^\/+/, "");
}
const URL_EXISTS_CACHE = new Map();
const URL_OK_TTL_MS = 10 * 60 * 1000; // 10 minutes
const URL_FAIL_TTL_MS = 5 * 1000; // 5 seconds (so dropping new assets can be detected quickly)
async function probeUrlExists(url, timeoutMs = 1200) {
    const u = String(url ?? "").trim();
    if (!u)
        return false;
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now());
    const cached = URL_EXISTS_CACHE.get(u);
    if (cached) {
        const ttl = cached.ok ? URL_OK_TTL_MS : URL_FAIL_TTL_MS;
        if ((now - cached.t) < ttl)
            return cached.ok;
    }
    const ctrl = new AbortController();
    const to = setTimeout(() => { try {
        ctrl.abort();
    }
    catch { } }, Math.max(250, timeoutMs | 0));
    let ok = false;
    try {
        // Prefer HEAD (fast), fallback to a tiny GET (some servers disallow HEAD).
        let res = null;
        try {
            res = await fetch(u, { method: "HEAD", cache: "no-store", mode: "cors", signal: ctrl.signal });
        }
        catch { }
        if (!res || !res.ok) {
            try {
                res = await fetch(u, {
                    method: "GET",
                    cache: "no-store",
                    mode: "cors",
                    headers: { "Range": "bytes=0-0" },
                    signal: ctrl.signal
                });
            }
            catch { }
        }
        ok = !!(res && (res.ok || res.status === 206));
    }
    catch {
        ok = false;
    }
    finally {
        clearTimeout(to);
    }
    URL_EXISTS_CACHE.set(u, { ok, t: now });
    return ok;
}
async function resolveFirstExisting(urls, timeoutMs = 1200) {
    const list = Array.isArray(urls) ? urls.map((s) => String(s ?? "").trim()).filter(Boolean) : [];
    if (!list.length)
        return null;
    for (const u of list) {
        // eslint-disable-next-line no-await-in-loop
        const exists = await probeUrlExists(u, timeoutMs);
        if (exists)
            return u;
    }
    return null;
}
// #endregion
// #endregion
// #region Canvas Drawers (Cached)
function drawRoundedCardTexture(w, h, radius, rounded, fillHex, borderHex, glowHex, borderWidthRel, glowSizeRel, glowGain, fillAlpha, strokeEnabled) {
    const key = `card_${w.toFixed(2)}_${h.toFixed(2)}_${radius}_${rounded}_${fillHex}_${borderHex}_${glowHex}_${borderWidthRel}_${glowSizeRel}_${glowGain}_${fillAlpha}_stroke_${strokeEnabled ? 1 : 0}`;
    return getCachedCanvas(key, () => {
        const ch = 1024; // Reduced from 1536 for performance (visually identical on cards)
        const safeW = Math.max(0.1, w);
        const safeH = Math.max(0.1, h);
        const cw = Math.round(ch * (safeW / safeH));
        const c = document.createElement("canvas");
        c.width = Math.max(1, cw);
        c.height = Math.max(1, ch);
        const g = c.getContext("2d");
        g.clearRect(0, 0, cw, ch);
        const minDim = Math.min(cw, ch);
        let rr = 4;
        if (rounded) {
            if (radius > 10)
                rr = radius * (ch / 1024);
            else
                rr = ((radius * 2.0) / Math.max(safeW, safeH)) * minDim;
            rr = Math.max(6, Math.min(rr, minDim * 0.5));
        }
        const bw = Math.max(2, borderWidthRel * minDim);
        const glowPx = Math.max(8, glowSizeRel * 0.18 * minDim) * Math.max(0.2, glowGain);
        const padding = (bw * 0.5) + glowPx + 10;
        const x = padding, y = padding;
        const dw = cw - (padding * 2), dh = ch - (padding * 2);
        if (dw <= 0 || dh <= 0)
            return c;
        const path = () => {
            g.beginPath();
            g.moveTo(x + rr, y);
            g.lineTo(x + dw - rr, y);
            g.quadraticCurveTo(x + dw, y, x + dw, y + rr);
            g.lineTo(x + dw, y + dh - rr);
            g.quadraticCurveTo(x + dw, y + dh, x + dw - rr, y + dh);
            g.lineTo(x + rr, y + dh);
            g.quadraticCurveTo(x, y + dh, x, y + dh - rr);
            g.lineTo(x, y + rr);
            g.quadraticCurveTo(x, y, x + rr, y);
            g.closePath();
        };
        path();
        g.fillStyle = toRGBA(fillHex, fillAlpha);
        g.fill();
        if (strokeEnabled) {
            g.save();
            g.strokeStyle = glowHex;
            g.lineWidth = bw * (1.2 + 0.25 * glowGain);
            g.shadowColor = glowHex;
            g.shadowBlur = glowPx;
            g.lineJoin = "round";
            g.lineCap = "round";
            path();
            g.stroke();
            g.restore();
            g.strokeStyle = borderHex;
            g.lineWidth = bw;
            g.lineJoin = "round";
            path();
            g.stroke();
        }
        return c;
    });
}
function clamp01(v) { return v <= 0 ? 0 : v >= 1 ? 1 : v; }
const _toRGBA_cache = new Map();
const _toRGBA_tmp = new THREE.Color();
function toRGBA(hex, a) {
    let rgb = _toRGBA_cache.get(hex);
    if (!rgb) {
        _toRGBA_tmp.set(hex);
        rgb = [Math.round(_toRGBA_tmp.r * 255), Math.round(_toRGBA_tmp.g * 255), Math.round(_toRGBA_tmp.b * 255)];
        _toRGBA_cache.set(hex, rgb);
    }
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp01(a)})`;
}
function damp(current, target, lambda, dt) {
    return THREE.MathUtils.damp(current, target, lambda, dt);
}
const _MOJIBAKE_CTRL_RE = /[\u0000-\u001F\u007F]+/g;
const _MOJIBAKE_WS_RE = /\s+/g;
function repairCommonMojibake(input) {
    let s = String(input ?? "");
    if (!s)
        return "";
    const replacements = [
        ["…", "…"],
        ["â€¦", "…"],
        ["Ã¢â‚¬â€œ", "–"],
        ["â€“", "–"],
        ["Ã¢â‚¬â€�", "—"],
        ["â€”", "—"],
        ["Ã¢â‚¬Ëœ", "‘"],
        ["â€˜", "‘"],
        ["Ã¢â‚¬â„¢", "’"],
        ["â€™", "’"],
        ["Ã¢â‚¬Å“", "“"],
        ["â€œ", "“"],
        ["Ã¢â‚¬", "”"],
        ["â€�", "”"],
        ["Ã‚", ""],
        ["Â", ""],
        ["�", ""],
    ];
    for (let _k = 0; _k < replacements.length; _k++) {
        const pair = replacements[_k];
        if (s.indexOf(pair[0]) >= 0)
            s = s.split(pair[0]).join(pair[1]);
    }
    return s
        .replace(_MOJIBAKE_CTRL_RE, " ")
        .replace(_MOJIBAKE_WS_RE, " ")
        .trim();
}
function normalizeDisplayText(input) {
    return repairCommonMojibake(String(input ?? ""));
}
function sliceToBudget(s, bud) {
    s = normalizeDisplayText(s);
    if (s.length <= bud)
        return s;
    if (bud <= 0)
        return "";
    return s.slice(0, Math.max(0, bud - 1)) + "…";
}
function encodePath(base, filename) {
    const root = new URL("../", import.meta.url);
    const name = String(filename);
    if (/^(?:https?:|blob:|data:)/i.test(name))
        return name;
    // Proxy entries may already carry a site-relative tech-stack path.
    if (/^(?:\/|\.\/|tech_stack\/)/.test(name))
        return new URL(name.replace(/^\/+/, ""), root).href;
    const directory = new URL(String(base ?? "tech_stack").replace(/^\/+/, "").replace(/\/+$/, "") + "/", root);
    return new URL(name.split("/").map(encodeURIComponent).join("/"), directory).href;
}
// #region Video & Text Helpers
function drawBackdropTexture(opacity) {
    const key = `backdrop_${opacity}`;
    return getCachedCanvas(key, () => {
        const size = 128;
        const c = document.createElement("canvas");
        c.width = size;
        c.height = size;
        const g = c.getContext("2d");
        g.fillStyle = `rgba(0,0,0,${opacity})`;
        const r = 24;
        g.beginPath();
        g.moveTo(r, 0);
        g.lineTo(size - r, 0);
        g.quadraticCurveTo(size, 0, size, r);
        g.lineTo(size, size - r);
        g.quadraticCurveTo(size, size, size - r, size);
        g.lineTo(r, size);
        g.quadraticCurveTo(0, size, 0, size - r);
        g.lineTo(0, r);
        g.quadraticCurveTo(0, 0, r, 0);
        g.fill();
        return c;
    });
}
function drawTextTextureFit(text, color, glowColor, glow, glowGain, basePx, maxWidthPx, isSub = false, clarity = "legacy") {
    text = normalizeDisplayText(text);
    const key = `txt_${text.substring(0, 16)}_${text.length}_${color}_${glowColor}_${glow}_${basePx}_${maxWidthPx}_${isSub}_${clarity}`;
    return getCachedCanvas(key, () => {
        const PAD = 140;
        const W = Math.max(1024, Math.floor(maxWidthPx + PAD * 2));
        const H = isSub ? 300 : 420;
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const g = c.getContext("2d");
        const weight = isSub ? 600 : 800;
        let px = basePx;
        const setFont = () => { g.font = `${weight} ${px}px ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial`; };
        setFont();
        while (g.measureText(text).width > maxWidthPx && px > 42) {
            px -= 4;
            setFont();
        }
        let draw = text;
        while (g.measureText(draw).width > maxWidthPx && draw.length > 4) {
            draw = draw.slice(0, draw.length - 2) + "…";
        }
        const halo = clarity === "home" ? Math.min(5, glow * 4) : (40 + glow * 80) * Math.max(0.2, glowGain);
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = color;
        g.shadowColor = glowColor;
        g.shadowBlur = halo;
        g.fillText(draw, W / 2, H / 2);
        c.dataset.inkWidth = String(Math.min(W, g.measureText(draw).width + 48));
        c.dataset.inkBottom = String(Math.max(0, Math.min(.5,
            (g.measureText(draw).actualBoundingBoxDescent + 8) / H)));
        g.shadowBlur = 0;
        return c;
    });
}
function drawParagraphClamp3Raw(text, color, glowColor, glow, glowGain, widthPx, linePx = 42) {
    text = normalizeDisplayText(text);
    const LINES = 4;
    const PADX = 80;
    const PADY = 40;
    const W = Math.max(1024, widthPx + PADX * 2);
    const H = LINES * (linePx + 12) + PADY * 2;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    g.font = `600 ${linePx}px ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial`;
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillStyle = color;
    const halo = (28 + glow * 64) * Math.max(0.2, glowGain);
    g.shadowColor = glowColor;
    g.shadowBlur = halo;
    const words = (text || "").split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
        const test = cur ? (cur + " " + w) : w;
        if (g.measureText(test).width > widthPx && cur) {
            lines.push(cur);
            cur = w;
            if (lines.length === LINES - 1)
                break;
        }
        else {
            cur = test;
        }
    }
    if (lines.length < LINES && cur)
        lines.push(cur);
    if (lines.length > LINES)
        lines.length = LINES;
    if (lines.length === LINES) {
        let last = lines[LINES - 1];
        while (g.measureText(last + "…").width > widthPx && last.length > 1)
            last = last.slice(0, -1);
        if (last !== lines[LINES - 1])
            lines[LINES - 1] = last.trimEnd() + "…";
    }
    const totalTextH = lines.length * (linePx + 8);
    const startY = (H - totalTextH) / 2 + (linePx * 0.5);
    for (let i = 0; i < lines.length; i++) {
        g.fillText(lines[i], PADX, startY + i * (linePx + 8));
    }
    g.shadowBlur = 0;
    c.dataset.lineCount = lines.length.toString();
    return c;
}
function drawParagraphClamp3(text, color, glowColor, glow, glowGain, widthPx, linePx = 42) {
    text = normalizeDisplayText(text);
    const key = `para_${text.substring(0, 20)}_${text.length}_${color}_${widthPx}_${linePx}`;
    return getCachedCanvas(key, () => drawParagraphClamp3Raw(text, color, glowColor, glow, glowGain, widthPx, linePx));
}
function drawParagraphClamp3Uncached(text, color, glowColor, glow, glowGain, widthPx, linePx = 42) {
    return drawParagraphClamp3Raw(text, color, glowColor, glow, glowGain, widthPx, linePx);
}
// Portrait description is a native-aspect texture with larger glyphs and stable
// line wrapping throughout the existing typewriter reveal.
function drawPortraitDescription(text, visibleChars, color, glowColor, widthPx) {
    const canvas = document.createElement("canvas");
    const px = 104, step = 122, padding = 32;
    canvas.width = Math.max(1024, widthPx + padding * 2);
    const ctx = canvas.getContext("2d");
    const font = `600 ${px}px ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial`;
    ctx.font = font;
    const words = normalizeDisplayText(text).trim().split(/\s+/);
    const wrapped = words.reduce((lines, word) => {
        const last = lines.at(-1);
        const next = last ? last + " " + word : word;
        ctx.measureText(next).width <= widthPx || !last ? (lines[lines.length - 1] = next) : lines.push(word);
        return lines;
    }, [""]);
    const lines = wrapped.slice(0, 3);
    wrapped.length > lines.length && (lines[lines.length - 1] = lines.at(-1).slice(0, -1) + "…");
    canvas.height = Math.max(1, lines.length) * step + padding * 2;
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 8;
    let remaining = visibleChars;
    lines.forEach((line, i) => {
        ctx.fillText(line.slice(0, Math.max(0, remaining)), padding, padding + step * (i + .5), widthPx);
        remaining -= line.length + 1;
    });
    canvas.dataset.lineCount = String(lines.length);
    return canvas;
}
// #endregion
// #region Rounded Video Shader
const RoundedVideoShader = {
    uniforms: {
        map: { value: null },
        opacity: { value: 1.0 },
        radius: { value: 0.12 },
    },
    vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
    }
  `,
    fragmentShader: `
    #ifdef GL_OES_standard_derivatives
    #extension GL_OES_standard_derivatives : enable
    #endif
    uniform sampler2D map;
    uniform float opacity;
    uniform float radius;
    varying vec2 vUv;
    float roundedRect(vec2 uv, float r){
      vec2 p = abs(uv*2.0 - 1.0) - vec2(1.0 - r);
      float d = length(max(p,0.0)) - r;
      float aa = fwidth(d) * 1.5;
      return smoothstep(0.0, aa, -d);
    }
    void main(){
      float m = roundedRect(vUv, clamp(radius, 0.0, 0.48));
      vec4 col = texture2D(map, vUv);
      gl_FragColor = vec4(col.rgb, col.a * opacity * m);
      if (gl_FragColor.a <= 0.001) discard;
    }
  `
};
// #endregion
const PROJECT_ICON_BLUR_GLSL = `
    vec4 sampleBlur9(vec2 uv, float r) {
      if (r <= 0.00001) return texture2D(map, uv);

      // 9-tap "cheap gaussian" (good enough for small icons)
      vec2 o = vec2(r, r);
      vec4 c = vec4(0.0);
      c += texture2D(map, uv) * 0.36;
      c += texture2D(map, uv + vec2(o.x, 0.0)) * 0.11;
      c += texture2D(map, uv - vec2(o.x, 0.0)) * 0.11;
      c += texture2D(map, uv + vec2(0.0, o.y)) * 0.11;
      c += texture2D(map, uv - vec2(0.0, o.y)) * 0.11;
      c += texture2D(map, uv + vec2(o.x, o.y)) * 0.05;
      c += texture2D(map, uv + vec2(o.x,-o.y)) * 0.05;
      c += texture2D(map, uv + vec2(-o.x, o.y)) * 0.05;
      c += texture2D(map, uv + vec2(-o.x,-o.y)) * 0.05;
      return c;
    }
`;
function installProjectIconBlur(material, uniforms) {
    material.onBeforeCompile = shader => {
        shader.uniforms.uFolderIconBlur = uniforms.blur;
        shader.uniforms.uFolderIconOpacity = uniforms.opacity;
        shader.fragmentShader = shader.fragmentShader
            .replace("#include <map_pars_fragment>", `#include <map_pars_fragment>
#ifdef USE_MAP
uniform float uFolderIconBlur;
uniform float uFolderIconOpacity;
${PROJECT_ICON_BLUR_GLSL}
#endif`)
            .replace("#include <map_fragment>", THREE.ShaderChunk.map_fragment.replace(
                "texture2D( map, vMapUv )", "sampleBlur9(vMapUv, uFolderIconBlur)") +
                "\n#ifdef USE_MAP\ndiffuseColor.a *= uFolderIconOpacity;\n#endif");
    };
    material.customProgramCacheKey = () => "jamos-project-tech-icon-blur-v1";
    material.needsUpdate = true;
}
const RoundedIconShader = {
    uniforms: {
        map: { value: null },
        opacity: { value: 1.0 },
        cornerRadius: { value: 0.18 }, // 0..0.48 in UV space
        blurRadius: { value: 0.0 }, // in UV units (e.g., 0.012)
    },
    vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
    }
  `,
    fragmentShader: `
    #ifdef GL_OES_standard_derivatives
    #extension GL_OES_standard_derivatives : enable
    #endif
    uniform sampler2D map;
    uniform float opacity;
    uniform float cornerRadius;
    uniform float blurRadius;
    varying vec2 vUv;

    float roundedRectMask(vec2 uv, float r){
      vec2 p = abs(uv*2.0 - 1.0) - vec2(1.0 - r);
      float d = length(max(p,0.0)) - r;
      float aa = fwidth(d) * 1.5;
      return smoothstep(0.0, aa, -d);
    }

${PROJECT_ICON_BLUR_GLSL}

    void main(){
      float m = roundedRectMask(vUv, clamp(cornerRadius, 0.0, 0.48));
      vec4 col = sampleBlur9(vUv, blurRadius);
      gl_FragColor = vec4(col.rgb, col.a * opacity * m);
      if (gl_FragColor.a <= 0.001) discard;
    }
  `
};
function resolveCardVideoRole(item) {
    if (!item?.video?.src)
        return null;
    if (item.video.role === "display-only-preview" || item.video.role === "project-media") {
        return item.video.role;
    }
    // Backward-compatible inference for authored project cards. Non-project
    // videos default to display-only so merely having a VideoTexture never grants
    // project-media interaction ownership.
    const section = String(item.section ?? "").toLowerCase();
    return section === "projects" && item.video.modal !== false
        ? "project-media"
        : "display-only-preview";
}
function isProjectMediaCard(item) {
    return !!item?.video?.src
        && resolveCardVideoRole(item) === "project-media"
        && item.video.modal !== false
        && item.moreMenu !== true;
}
const DEFAULTS = {
    cardWidth: 3.6, cardHeight: 2.0, spacing: 2.2, scale: 0.84, cornerRadius: 0.3, roundedCorners: true, frameScaleX: 1.52, frameScaleY: 1.63,
    cardColor: "#0b2136", frameColor: "#1e6aa8", textColor: "#e6f2ff", subTextColor: "#9ec8ff", glowColor: "#78c8ff", textGlow: 0.8, glowGain: 1.2, borderWidth: 0.03, cardGlow: 0.8, fillAlpha: 0.18,
    frameStrokeEnabled: CARDRAIL_DEFAULT_SHOW_FRAME_STROKE,
    depthStep: 1.2, depthPow: 1.4, yStep: 0.06, tiltDeg: 18, scaleDrop: 0.25, scalePow: 1.0, alphaFalloff: 0.35, occludeBack: CARDRAIL_DEFAULT_ENABLE_DEPTH_OCCLUDER,
    gridCols: 3, gridGapX: 2.6, gridGapY: 1.9, gridScale: 0.88, gridZStep: 0.0, gridOffsetY: 0.0,
    videoCornerRadius: 0.12, videoScale: 0.90, spotDim: 0.42,
    techIconBaseUrl: "/tech_stack", techIconScaleX: 0.26, techIconGap: 0.10,
    marginTitleToSub: 0.04, marginSubToIcons: 0.06, marginIconsToVideo: 0.08, marginVideoToDesc: 0.08,
    bottomHeaderFrac: 0.25, bottomHeaderPad: 0.12, iconMaxWidthFrac: 0.86, videoLift: 0.0, liquidMask: true,
    projectsSubdirAssetBaseUrl: "/projects_subdirs",
    projectsMoreMenuIconBaseUrl: "/projects_subdirs/_menu_icons",
    // "More" menu grid tuning (prevents overlap)
    moreMenuPadXRel: 0.12,
    moreMenuPadYRel: 0.14,
    moreMenuGapXRel: 0.22,
    moreMenuGapYRel: 0.28,
    moreMenuBaseBlur: 0.010,
    // Per-slot artist controls (TL, TR, BL, BR)
    moreMenuIconScaleBySlot: [1, 1, 1, 1],
    moreMenuIconNudgeBySlot: [[0, 0], [0, 0], [0, 0], [0, 0]],
    // Per-key scaling (applies on top of slot scaling)
    moreMenuIconScaleByKey: { unity: 1, ux: 1, "3d": 1, curriculum: 1 },
    projectsSubdirVideoFilenames: ["video.mp4", "preview.mp4", "demo.mp4"],
    projectsSubdirDocFilenames: ["folder.txt", "folder.md", "folder.json"],
    projectsSubdirCardFolderPatterns: ["{n}", "proxy_{n}", "card_{n}"],
    projectsSubdirMissingRetryMs: 5000,
    projectsSubdirProxyVideoUrl: DEFAULT_PROJECTS_PROXY_VIDEO_URL,
    zenithGlassMode: "cssWrapperGlass",
    zenithCssWrapperBlurPx: 30,
    zenithCssWrapperBorderRadiusPx: 30,
    zenithCssWrapperCornerScale: 1.08,
    zenithCssWrapperCornerBoostPx: 2,
    zenithCssWrapperZIndex: 12,
};
const CANVAS_CACHE = new Map();
const CANVAS_CACHE_MAX = 256;
function getCachedCanvas(key, drawFn) {
    const existing = CANVAS_CACHE.get(key);
    if (existing) {
        CANVAS_CACHE.delete(key);
        CANVAS_CACHE.set(key, existing);
        return existing;
    }
    const canvas = drawFn();
    CANVAS_CACHE.set(key, canvas);
    if (CANVAS_CACHE.size > CANVAS_CACHE_MAX) {
        const oldestKey = CANVAS_CACHE.keys().next().value;
        if (oldestKey)
            CANVAS_CACHE.delete(oldestKey);
    }
    return canvas;
}
// #endregion
// #region CardRail Classs
export class CardRail {
    object3d = new THREE.Group();
    layout = "rail";
    index = 0;
    targetIndex = 0;
    _gridIndex = 0;
    _gridTargetIndex = 0;
    _gridDragVelocity = 0;
    _gridDragAccum = 0;
    _railSnapshot = null;
    _railCenterIndex = 0;
    // Stored center index for spotlight pose while in grid mode.
    // Prevents rail spotlight state from bleeding when switching layouts.
    _gridCenterIndex = 0;
    _gridFocusRow = 0;
    _gridFocusCol = 0;
    #items;
    _rawSourceItems = [];
    #opts;
    #cards = [];
    _sharedGeo = null;
    _sharedBgTex = null;
    _depthOccMat = null;
    _depthOccSize = new THREE.Vector2();
    _hitObjects = [];
    _cardPanelHitObjects = [];
    _cursorDockHoverOverDock = false;
    _cursorDockHoverOverIcon = false;
    _cursorDockHoverKind = 'none';
    _cursorDockHoverCardIndex = -1;
    _cursorDockHoverHitObject = null;
    _dockHitObjects = [];
    // More-menu hover state (Projects "More" bento icons)
    _moreMenuHoverKey = null;
    _moreMenuHoverCardIndex = -1;
    // Accessibility mode tinting for hover glows/tooltips
    _a11yModeEnabled = false;
    _persistentA11yGlassWrapperEnabled = false;
    _moreMenuCyan = new THREE.Color("#00E6FF");
    _moreMenuA11y = new THREE.Color("#FF8A00");
    _lastSpotlightIndex = -1;
    // Browser About presentation is a transient multiplier, not a persisted card setting.
    _aboutWebPresentationFactor = 1;
    // #region About Zenith projection scratch and presentation cache
    _aboutZenithProfile = null;
    _aboutZenithViewport = null;
    _aboutZenithInsets = null;
    _aboutZenithMaskIndex = -1;
    _aboutZenithCache = null;
    _peekZenithCache = null;
    _aboutZenithMatrix = new THREE.Matrix4();
    _aboutZenithInverse = new THREE.Matrix4();
    _aboutZenithNear = new THREE.Vector3();
    _aboutZenithFar = new THREE.Vector3();
    _aboutZenithProjected = new THREE.Vector3();
    _aboutZenithContourCache = null;
    // #endregion
    gridCols;
    _authoredGridCols;
    _portraitProfile = null;
    _portraitZenithCache = null;
    _portraitRoute = "";
    gridGapX;
    gridGapY;
    gridScale;
    gridZStep;
    gridYOffset;
    dragging = false;
    dragAccum = 0;
    dragVelocity = 0;
    dragFriction = 0.92;
    isBooting = false;
    bootTime = 0;
    bootDuration = 1.4;
    bootStagger = 0.12;
    transitionTime = 0;
    _inputLocked = false;
    // Zenith maximize state (transform-only; no renderOrder/layering changes)
    _zenithExpandedIndex = -1;
    _zenithExpandedTarget = false;
    _zenithCamera = null;
    _zenithFitRect = null;
    _zenithGlassMode;
    _zenithCssGlass = null;
    _zenithExclusiveLayerCardIndex = -1;
    _zenithExclusiveLayerValue = 0;
    _zenithGridFollowSpotlight = true;
    _runtimeMode = "web";
    // Zenith custom resize scale (rail-only drag-to-resize)
    _zenithCustomScaleMul = 1.0; // 1.0 = default maximized size, >1.0 = custom enlarged
    _zenithDefaultScaleMul = 1.0; // Computed default maximized scale from fit rect
    _zenithResizeActive = false; // True while user is actively drag-resizing
    _zenithConstrainedResizeMode = true; // Default: hard-clamped custom resize, no rubber-band bounce
    _zenithConstrainedResizeMaxMul = 1.24; // Relative to default maximized size
    _zenithResizeThresholdActive = false;
    _zenithResizeThresholdPulse = 0;
    _zenithResizeThresholdHold = 0;
    // ── Per-frame cached computations ──────────────────────────────────────
    _cachedTouchLike = null;
    _cachedTouchLikeTs = -1;
    _cFrameH = -1;
    _cFrameDims = null;
    _cBotHeaderH = -1;
    _cBotHeaderCY = -Infinity;
    _cLabelTopY = -Infinity;
    _cA11yFrameUv = null;
    _cA11yInnerUv = null;
    // Pre-allocated reusable objects for per-frame hot paths (avoids GC churn)
    _tmpTarget = { x: 0, y: 0, z: 0, ry: 0, scale: 1, opacity: 1 };
    _tmpPFC_center = new THREE.Vector3();
    _tmpPFC_normal = new THREE.Vector3();
    _tmpPFC_up = new THREE.Vector3();
    _tmpPFC_right = new THREE.Vector3();
    _tmpPFC_quat = new THREE.Quaternion();
    _tmpPFC_scale = new THREE.Vector3();
    _tmpPFC_camPos = new THREE.Vector3();
    _tmpUvLocal = new THREE.Vector3();
    _tmpUvWorld = new THREE.Vector3();
    _tmpFolderDocked = new THREE.Vector3();
    _tmpProjectCameraLocal = new THREE.Vector3();
    _tmpUnderLocal = new THREE.Vector3();
    _renderSortBuf = [];
    _railRenderStackStateKey = "";
    _videoHitObjects = [];
    _frameTiltRad = 0;
    // Static frozen a11y slot list (avoid array allocation per call)
    static _A11Y_SLOTS = Object.freeze([
        "primary", "card", "doc", "folderWindow", "folderItem",
        "dockHover", "dockFolder", "playlistHover",
    ]);
    /** Invalidate per-frame caches. Called at the top of update(). */
    #invalidateFrameCaches() {
        this._cFrameH = -1;
        this._cFrameDims = null;
        this._cBotHeaderH = -1;
        this._cBotHeaderCY = -Infinity;
        this._cLabelTopY = -Infinity;
        this._cA11yFrameUv = null;
        this._cA11yInnerUv = null;
    }
    #isXRBrowserWebSurface() {
        try {
            if (this._runtimeMode === "xr-browser-web")
                return true;
        }
        catch { }
        try {
            if (document?.documentElement?.dataset?.jamosRuntimeSurface === "xr-browser-web")
                return true;
        }
        catch { }
        try {
            if (document?.body?.dataset?.jamosRuntimeSurface === "xr-browser-web")
                return true;
        }
        catch { }
        try {
            if (document?.body?.classList?.contains("jamos-xr-browser-web-active"))
                return true;
        }
        catch { }
        return false;
    }
    #isTouchLikeDevice() {
        // Cache 500ms — matchMedia/viewport don't change at 60fps.
        // Quest Browser / xr-browser-web is NOT handheld mobile: it can expose
        // Android/coarse/touch/narrow-panel evidence, but input is two controller rays.
        const now = (typeof performance !== "undefined" ? performance.now() : Date.now());
        if (this.#isXRBrowserWebSurface()) {
            this._cachedTouchLike = false;
            this._cachedTouchLikeTs = now;
            return false;
        }
        if (this._cachedTouchLike !== null && (now - this._cachedTouchLikeTs) < 500)
            return this._cachedTouchLike;
        let result = false;
        try {
            if (typeof window === "undefined") {
                this._cachedTouchLike = false;
                this._cachedTouchLikeTs = now;
                return false;
            }
            const docEl = typeof document !== "undefined" ? document.documentElement : null;
            const viewportW = Math.min(Math.max(0, Number(window.innerWidth || 0)), Math.max(0, Number(docEl?.clientWidth || window.innerWidth || 0)));
            const mq = typeof window.matchMedia === "function"
                ? {
                    coarse: window.matchMedia("(pointer: coarse)").matches,
                    noHover: window.matchMedia("(hover: none)").matches,
                }
                : { coarse: false, noHover: false };
            const nav = typeof navigator !== "undefined" ? navigator : null;
            const hasTouchPoints = typeof nav?.maxTouchPoints === "number" && nav.maxTouchPoints > 0;
            // Treat true mobile viewports (including desktop responsive emulation) as mobile.
            if (viewportW > 0 && viewportW <= 900)
                result = true;
            // Allow slightly wider touch/no-hover layouts, but never let a wide desktop viewport
            // fall into the mobile projects elevator path just because the device exposes touch.
            if (!result && viewportW > 0 && viewportW <= 1180 && (mq.coarse || mq.noHover || hasTouchPoints))
                result = true;
        }
        catch { }
        this._cachedTouchLike = result;
        this._cachedTouchLikeTs = now;
        return result;
    }
    #isProjectsOverlayCard(item) {
        return !!item && String(item.section ?? "") === "projects" && !this.#isMoreMenuCard(item);
    }
    #mobileProjectsBaseVideoLift(item) {
        void item;
        // Post-XR stabilization: mobile Projects open layout is now solved by
        // ProjectOverlayLayoutResolver. Do not pre-lift the video on mobile; that
        // old offset made the whole folder/dock/video stack float above the card.
        return 0.0;
    }
    #mobileProjectsOpenElevatorLift(item) {
        void item;
        return 0.0;
    }
    #mobileProjectsDockElevatorLift(item) {
        void item;
        return 0.0;
    }
    #mobileProjectsFolderDockGap(item) {
        return (this.#isTouchLikeDevice() && this.#isProjectsOverlayCard(item)) ? 0.025 : 0.03;
    }
    #projectOverlayViewportKind() {
        // Layout density and input modality are separate contracts. Quest Browser is
        // controller-driven (not touch-like), but its 2D web surface still needs the
        // compact Projects composition rather than the desktop spacing profile.
        if (this.#isXRBrowserWebSurface())
            return 'xr-browser-web';
        return this.#isTouchLikeDevice() ? 'mobile' : 'desktop';
    }
    #shouldZenithFollowSpotlight() {
        // During active resize drag, freeze ownership to prevent jitter
        if (this._zenithResizeActive)
            return false;
        // Rail mode: expanded ownership follows the live spotlight (auto-handoff on scroll).
        // Grid mode can optionally mirror that same behavior so the expanded card tracks
        // the live spotlight/auto-focus card instead of staying pinned to the original card.
        return this.layout === "rail" || (this.layout === "grid" && this._zenithGridFollowSpotlight);
    }
    #getZenithActiveIndex(centerIndex) {
        if (!this._zenithExpandedTarget)
            return -1;
        const maxIdx = Math.max(0, this.#cards.length - 1);
        if (this.#shouldZenithFollowSpotlight()) {
            const fallback = this.getSpotlightIndex();
            const idx = THREE.MathUtils.clamp(typeof centerIndex === "number" ? Math.round(centerIndex) : fallback, 0, maxIdx);
            this._zenithExpandedIndex = idx;
            return idx;
        }
        return THREE.MathUtils.clamp(this._zenithExpandedIndex, 0, maxIdx);
    }
    // Ã¢â€â‚¬Ã¢â€â‚¬ Zenith interaction ownership helpers Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
    /** True when zenith is active and all picks should be filtered to the active card. */
    #isZenithInteractionLockedToCard() {
        return this._zenithExpandedTarget && this.#getZenithActiveIndex() >= 0;
    }
    /** Returns the card index that owns all interaction while zenith is active. */
    #getZenithInteractionCardIndex() {
        return this.#getZenithActiveIndex();
    }
    /** Find the first ray hit that still belongs to the active card. */
    #getFirstOwnedHit(hits, cardIndex) {
        for (let i = 0; i < hits.length; i++) {
            const hit = hits[i];
            if (this.#isHitOwnedByCard(hit.object, cardIndex))
                return hit;
        }
        return null;
    }
    /** Walk up parent chain to find if an object belongs to a specific card (via _cardIndex). */
    #isHitOwnedByCard(obj, cardIndex) {
        let cur = obj;
        while (cur) {
            if (cur.userData?._cardIndex === cardIndex)
                return true;
            if (cur === this.object3d)
                break;
            cur = cur.parent;
        }
        // Fallback: check if it's a plane/media belonging to the card
        const c = this.#cards[cardIndex];
        if (c && obj) {
            if (obj === c.plane || obj === c.mediaPlane || obj === c.label || obj === c.sub ||
                obj === c.descBg || obj === c.descSprite)
                return true;
            if (c.jamosDock && (obj === c.jamosDock || c.jamosDock.children?.includes(obj)))
                return true;
            if (c.dockIcon && obj === c.dockIcon)
                return true;
            if (c.iconSprites) {
                for (const spr of c.iconSprites) {
                    if (obj === spr)
                        return true;
                }
            }
        }
        return false;
    }
    // -------------------------------------------------------------------------
    // Accessibility: manual hover projection (folder screen regions)
    // -------------------------------------------------------------------------
    _a11yLastIdBySlot = Object.create(null);
    _a11yLastContextBySlot = Object.create(null);
    _a11yTmpW0 = new THREE.Vector3();
    _a11yTmpW1 = new THREE.Vector3();
    _a11yTmpW2 = new THREE.Vector3();
    _a11yTmpW3 = new THREE.Vector3();
    _a11yTmpNdc = new THREE.Vector3();
    _a11yProbeUv0 = new THREE.Vector2(0.50, 0.45);
    _a11yProbeUv1 = new THREE.Vector2(0.50, 0.35);
    _a11yProbeUv2 = new THREE.Vector2(0.50, 0.55);
    _a11yProbeUv3 = new THREE.Vector2(0.60, 0.45);
    _a11yProbeUv4 = new THREE.Vector2(0.40, 0.45);
    _a11yWasTitleHit = false;
    _a11yHoveredCardIndex = -1;
    _a11yCardSessionToken = 0;
    // Folder auto-read gating for A11Y (per-card open transition tracking)
    _a11yFolderWasOpen = Object.create(null);
    _a11yForceFolderAutoSpeakCardIndex = -1;
    _a11yForceFolderAutoSpeakAtMs = 0;
    // Tight title-highlight sizing: compute UV-rect for the *text* inside the label canvas/plane.
    _a11yTextMeasureCanvas = null;
    _a11yTextMeasureCtx = null;
    _a11yTitleUvCache = new Map();
    // ------------------------------------------------------------------------
    // Projects "More" Subdirectory routing (event-driven)
    // ------------------------------------------------------------------------
    _projectsRootSnapshot = null;
    _projectsSubdirKey = null;
    _projectsSubdirActive = false;
    _onEnterProjectsSubdir = (ev) => {
        const key = this.#normalizeSubdirKey(String(ev?.detail?.key ?? ""));
        if (!key)
            return;
        this.enterProjectsSubdirectory(key);
    };
    _onExitProjectsSubdir = (_ev) => {
        this.exitProjectsSubdirectory();
    };
    constructor(items, options = {}) {
        this._rawSourceItems = items;
        this.#items = this.#processItems(items);
        this.#opts = { ...DEFAULTS, ...options };
        this._zenithGlassMode = this.#normalizeZenithGlassMode(this.#opts.zenithGlassMode);
        this.#syncZenithGlassModeLifecycle();
        this.gridCols = this._authoredGridCols = this.#opts.gridCols;
        this.gridGapX = this.#opts.gridGapX;
        this.gridGapY = this.#opts.gridGapY;
        this.gridScale = this.#opts.gridScale;
        this.gridZStep = this.#opts.gridZStep;
        this.gridYOffset = this.#opts.gridOffsetY;
        this.object3d.name = "CardRail";
        this.#build();
        this.setLayout("rail");
        this.setIndex(0);
        const generation = this.#contentGeneration;
        setTimeout(() => this.#contentGeneration === generation && this.forceSpotlightUpdate(), 250);
        // Global routing hooks for the "More" Projects directory.
        // The Autonomous Agent emits these so CardRail can swap the active Projects list.
        try {
            window.addEventListener("jamos:enter-projects-subdir", this._onEnterProjectsSubdir, { passive: true });
        }
        catch { }
        try {
            window.addEventListener("jamos:exit-projects-subdir", this._onExitProjectsSubdir, { passive: true });
        }
        catch { }
        this._onPortraitLayoutTuning = () => {
            this._lastSpotlightIndex = -1;
            this.forceSpotlightUpdate();
            this.update(0.016, this._portraitRoute || "home");
        };
        window.addEventListener("jamos:portrait-layout-tuning", this._onPortraitLayoutTuning, { passive: true });
    }
    #processItems(rawItems) {
        return rawItems.filter(it => !it.hidden).map(it => {
            const normalize = (s) => normalizeDisplayText(s);
            const strip = (s) => normalize(s)
                .replace(/playable demos\s*&\s*videos/ig, "")
                .replace(/playable demos and videos/ig, "")
                .replace(/\s{2,}/g, " ")
                .trim();
            if (/projects/i.test(normalize(it.label)) && (it.sub || it.desc)) {
                return {
                    ...it,
                    label: normalize(it.label),
                    sub: strip(it.sub),
                    desc: strip(it.desc),
                };
            }
            return {
                ...it,
                label: normalize(it.label),
                sub: normalize(it.sub),
                desc: normalize(it.desc),
            };
        });
    }
    get length() { return this.#cards.length; }
    getItem(i) { return this.#items[i]; }
    getFocusedIndex() {
        if (this.layout === "grid") {
            const maxIdx = Math.max(0, this.#cards.length - 1);
            const cols = Math.max(1, this.gridCols || 1);
            const focusIdx = Number.isFinite(this._gridCenterIndex)
                ? Math.round(this._gridCenterIndex)
                : (Math.round(this._gridFocusRow) * cols) + Math.round(this._gridFocusCol);
            return THREE.MathUtils.clamp(focusIdx, 0, maxIdx);
        }
        return Math.round(this.index);
    }
    setFocusedIndex(index) {
        this.selectByIndex(index);
    }
    setXRHover(hit) {
        const idx = typeof hit?.cardIndex === 'number' ? Math.round(hit.cardIndex) : -1;
        this._xrHoverIndex = idx;
        if (idx >= 0 && this.layout === 'grid') {
            this._gridCenterIndex = idx;
        }
    }
    clearXRHover() {
        this._xrHoverIndex = -1;
    }
    getZenithGlassMode() {
        return this._zenithGlassMode;
    }
    setZenithGlassMode(mode) {
        const nextMode = this.#normalizeZenithGlassMode(mode);
        if (nextMode === this._zenithGlassMode)
            return;
        this._zenithGlassMode = nextMode;
        this.#opts.zenithGlassMode = nextMode;
        this.#syncZenithGlassModeLifecycle();
        this.#build();
        this.#contentGeneration += 1;
        this.onPresentationContentChange?.(this.layout, this.getFocusedIndex());
    }
    #normalizeZenithGlassMode(mode) {
        switch (String(mode ?? "").trim()) {
            case "off":
                return "off";
            case "blurGlassCard":
            case "unityBlurredGlass":
            case "cssWrapperGlass":
                return "cssWrapperGlass";
            default:
                return "cssWrapperGlass";
        }
    }
    #isZenithCssWrapperMode() {
        return this._runtimeMode === "web" && this._zenithGlassMode === "cssWrapperGlass";
    }
    #syncZenithGlassModeLifecycle() {
        if (!this.#isZenithCssWrapperMode()) {
            this.#disposeZenithCssGlass();
            return;
        }
        this.#ensureZenithCssGlass();
    }
    #ensureZenithCssGlass() {
        if (!this.#isZenithCssWrapperMode())
            return null;
        if (this._zenithCssGlass)
            return this._zenithCssGlass;
        this._zenithCssGlass = new CardRailGlassWrapper({
            blurPx: Number(this.#opts.zenithCssWrapperBlurPx ?? 30),
            borderRadiusPx: Number(this.#opts.zenithCssWrapperBorderRadiusPx ?? 30),
            cornerRadiusScale: Number(this.#opts.zenithCssWrapperCornerScale ?? 1.08),
            cornerRadiusBoostPx: Number(this.#opts.zenithCssWrapperCornerBoostPx ?? 2),
            zIndex: Number(this.#opts.zenithCssWrapperZIndex ?? 12),
        });
        return this._zenithCssGlass;
    }
    #disposeZenithCssGlass() {
        if (!this._zenithCssGlass)
            return;
        this._zenithCssGlass.dispose();
        this._zenithCssGlass = null;
    }
    setPersistentA11yGlassWrapperEnabled(enabled) {
        const next = !!enabled;
        if (this._persistentA11yGlassWrapperEnabled === next) {
            if (!next && !this._zenithExpandedTarget) {
                try {
                    this._zenithCssGlass?.hide(true);
                }
                catch { }
            }
            return;
        }
        this._persistentA11yGlassWrapperEnabled = next;
        if (!next && !this._zenithExpandedTarget) {
            try {
                this._zenithCssGlass?.hide(true);
            }
            catch { }
            return;
        }
        this.#syncZenithCssGlassForActiveCard();
    }
    isPersistentA11yGlassWrapperEnabled() {
        return !!this._persistentA11yGlassWrapperEnabled;
    }
    setRuntimeMode(mode) {
        const next = mode === 'xr-vr' || mode === 'xr-ar' || mode === 'xr-browser-web' ? mode : 'web';
        if (this._runtimeMode === next)
            return;
        this._runtimeMode = next;
        ["xr-vr", "xr-ar"].includes(next) && this.pauseAllVideos();
        if (next !== "web") { this.setAboutWebPresentationFactor(1); this.setPortraitProfile(null); }
        next !== "web" && this.setAboutZenithProfile(null);
        this._cachedTouchLike = null;
        this._cachedTouchLikeTs = -1;
        this.#cards.forEach(c => this.#retargetProjectTechIcons(c));
        if (this._runtimeMode === 'xr-vr' || this._runtimeMode === 'xr-ar') {
            try {
                this._zenithCssGlass?.hide(true);
            }
            catch { }
            try {
                this.#disposeZenithCssGlass();
            }
            catch { }
            try {
                this.#refreshMediaSurfaces();
            }
            catch { }
            return;
        }
        try {
            this.#syncZenithGlassModeLifecycle();
        }
        catch { }
        try {
            this.#syncZenithCssGlassForActiveCard();
        }
        catch { }
        try {
            this.#refreshMediaSurfaces();
        }
        catch { }
    }
    #refreshMediaSurfaces() {
        for (const c of this.#cards) {
            try {
                const videoEl = c?.videoEl;
                const videoTex = c?.videoTex;
                if (videoEl) {
                    videoEl.playsInline = true;
                    videoEl.muted = !!videoEl.muted;
                    if (videoTex) {
                        videoTex.image = videoEl;
                        videoTex.needsUpdate = true;
                    }
                }
                const mediaMat = c?.mediaPlane?.material;
                if (mediaMat?.uniforms?.map?.value) {
                    mediaMat.uniforms.map.value.needsUpdate = true;
                    mediaMat.needsUpdate = true;
                }
                if (c?.plane?.material) {
                    c.plane.material.needsUpdate = true;
                }
                if (c?.cardTex)
                    c.cardTex.needsUpdate = true;
                if (c?.labelTex)
                    c.labelTex.needsUpdate = true;
                if (c?.subTex)
                    c.subTex.needsUpdate = true;
                if (c?.descTex)
                    c.descTex.needsUpdate = true;
            }
            catch { }
        }
    }
    getRuntimeMode() {
        return this._runtimeMode;
    }
    isXRRuntime() {
        return this._runtimeMode === 'xr-vr' || this._runtimeMode === 'xr-ar';
    }
    #syncZenithCssGlassForActiveCard() {
        if (!this.#isZenithCssWrapperMode()) {
            this.#disposeZenithCssGlass();
            return;
        }
        const wrapper = this.#ensureZenithCssGlass();
        if (!wrapper)
            return;
        const persistentA11y = !!this._persistentA11yGlassWrapperEnabled;
        const activeIndex = this._zenithExpandedTarget
            ? this.#getZenithActiveIndex()
            : (persistentA11y ? this.getSpotlightIndex() : -1);
        if (activeIndex < 0) {
            wrapper.hide(true);
            return;
        }
        const cam = this._zenithCamera || window.__JAMOS_CAMERA__ || null;
        if (!cam) {
            wrapper.hide(true);
            return;
        }
        const fillRect = this.getCardInnerFillPageRect(activeIndex, cam) || this.getCardFramePageRect(activeIndex, cam);
        if (!fillRect?.rect) {
            wrapper.hide(true);
            return;
        }
        let glassT = 0;
        if (persistentA11y) {
            glassT = this._zenithExpandedTarget ? 0.995 : 0.94;
        }
        else {
            const card = this.#cards[activeIndex];
            const zenithT = THREE.MathUtils.clamp(Number(card?.group?.userData?.__zenithT || 0), 0, 1);
            if (zenithT <= 0.003) {
                wrapper.hide(false);
                return;
            }
            glassT = THREE.MathUtils.smoothstep(Math.pow(zenithT, 0.88), 0, 1);
        }
        wrapper.syncToViewportRect({
            x: fillRect.rect.x,
            y: fillRect.rect.y,
            width: fillRect.rect.w,
            height: fillRect.rect.h,
            radius: Math.max(0, Number(fillRect.cornerRadiusPx || 0)),
        }, glassT);
    }
    // -------------------------------------------------------------------------
    // Grid focus: keep culling + lazy loading aligned with the active scroll row
    // (main.ts drives scrollState.targetRow; we just mirror it here).
    // -------------------------------------------------------------------------
    setGridFocusIndex(i) {
        const maxIdx = Math.max(0, this.#cards.length - 1);
        const idx = THREE.MathUtils.clamp(Math.round(i), 0, maxIdx);
        this._gridCenterIndex = idx;
        this._gridFocusRow = Math.floor(idx / Math.max(1, this.gridCols));
        this._gridFocusCol = idx % Math.max(1, this.gridCols);
        // Keep internal grid index aligned so any residual grid math never drifts.
        this._gridIndex = idx;
        this._gridTargetIndex = idx;
    }
    setGridFocusRow(row) {
        const cols = Math.max(1, this.gridCols);
        const maxRow = Math.max(0, Math.ceil(this.#cards.length / cols) - 1);
        const r = THREE.MathUtils.clamp(Math.round(row), 0, maxRow);
        this._gridFocusRow = r;
        // Preserve the last known column when possible.
        const col = THREE.MathUtils.clamp(this._gridFocusCol, 0, cols - 1);
        const maxIdx = Math.max(0, this.#cards.length - 1);
        let idx = r * cols + col;
        if (idx > maxIdx)
            idx = maxIdx;
        this._gridCenterIndex = idx;
        this._gridIndex = idx;
        this._gridTargetIndex = idx;
    }
    // -------------------------------------------------------------------------
    // Grid stride accessors
    // main.ts must page rows using the *exact* spacing CardRail uses internally,
    // otherwise the last partial row (e.g. Projects "More") can end up unreachable.
    // -------------------------------------------------------------------------
    getGridStrideX(factor = this.getAboutWebPresentationFactor()) {
        const o = this.#opts;
        const sc = this.gridScale * o.scale * factor;
        const planeWidth = (o.cardWidth * o.frameScaleX) * sc;
        const legacyStride = planeWidth + 0.12;
        // Handheld grid: use the visible stroke rather than the transparent glow
        // padding. Keep a small positive border-to-border gap, preserve the
        // authored Gap X override, and never widen the original layout.
        // Quest Browser and immersive XR retain the canonical padded stride.
        if (this._runtimeMode === "web" && this.#isTouchLikeDevice()) {
            const { u0, u1 } = this.getCardFrameUvRect();
            const visibleWidth = planeWidth * Math.abs(u1 - u0);
            const mobileVisibleGapX = 0.22;
            return Math.max(this.gridGapX * factor, Math.min(legacyStride, visibleWidth + mobileVisibleGapX * factor));
        }
        return Math.max(legacyStride, this.gridGapX * factor);
    }
    getGridStrideY() {
        if (this._portraitProfile) return this._portraitProfile.gridStride;
        const o = this.#opts;
        const minStrideY = (o.cardHeight * o.frameScaleY) + 0.55;
        return Math.max(this.gridGapY, minStrideY);
    }
    #positiveMod(v, m) {
        if (m <= 0)
            return 0;
        const r = v % m;
        return r < 0 ? (r + m) : r;
    }
    #wrapIndexValue(v, maxIdx) {
        const len = maxIdx + 1;
        if (len <= 0)
            return 0;
        return this.#positiveMod(v, len);
    }
    #counterPieSignedDelta(cardIndex, centerIndex) {
        const len = this.#cards.length;
        if (len <= 1)
            return 0;
        let d = cardIndex - centerIndex;
        const half = len * 0.5;
        if (d > half)
            d -= len;
        else if (d < -half)
            d += len;
        return d;
    }
    #counterPieFloatDelta(targetValue, currentValue, len) {
        if (len <= 1)
            return 0;
        let d = targetValue - currentValue;
        const half = len * 0.5;
        if (d > half)
            d -= len;
        else if (d < -half)
            d += len;
        return d;
    }
    #resolveCounterPiePose(delta) {
        const mobile = this.#isTouchLikeDevice();
        const baseScale = this.#opts.scale;
        const absD = Math.abs(delta);
        const desktop = {
            xBias: -1.35,
            west: { x: -4.95, y: -0.10, z: 0.20, ry: 0.10, scale: 1.08, opacity: 1.00 },
            nw: { x: -4.05, y: 2.10, z: -0.85, ry: 0.16, scale: 0.93, opacity: 0.90 },
            north: { x: -0.25, y: 3.45, z: -1.55, ry: 0.00, scale: 0.98, opacity: 0.84 },
            sw: { x: -3.95, y: -2.55, z: -1.05, ry: 0.18, scale: 0.91, opacity: 0.88 },
            south: { x: -0.15, y: -4.05, z: -1.75, ry: 0.00, scale: 0.95, opacity: 0.82 },
            ne: { x: 4.15, y: 2.10, z: -3.60, ry: -0.12, scale: 0.88, opacity: 0.00 },
            east: { x: 5.10, y: -0.10, z: -3.95, ry: -0.10, scale: 0.86, opacity: 0.00 },
            se: { x: 4.05, y: -2.55, z: -3.75, ry: -0.12, scale: 0.86, opacity: 0.00 },
            far: { x: 5.65, y: -0.10, z: -4.60, ry: -0.08, scale: 0.80, opacity: 0.00 },
        };
        const portrait = {
            xBias: -0.80,
            west: { x: -2.80, y: -0.05, z: 0.10, ry: 0.08, scale: 1.00, opacity: 1.00 },
            nw: { x: -2.10, y: 1.55, z: -0.75, ry: 0.12, scale: 0.90, opacity: 0.90 },
            north: { x: 0.10, y: 2.45, z: -1.35, ry: 0.00, scale: 0.95, opacity: 0.84 },
            sw: { x: -2.00, y: -1.85, z: -0.95, ry: 0.12, scale: 0.88, opacity: 0.88 },
            south: { x: 0.05, y: -2.90, z: -1.55, ry: 0.00, scale: 0.92, opacity: 0.82 },
            ne: { x: 2.45, y: 1.55, z: -3.10, ry: -0.10, scale: 0.84, opacity: 0.00 },
            east: { x: 3.00, y: -0.05, z: -3.45, ry: -0.08, scale: 0.82, opacity: 0.00 },
            se: { x: 2.35, y: -1.95, z: -3.25, ry: -0.10, scale: 0.82, opacity: 0.00 },
            far: { x: 3.25, y: -0.05, z: -4.10, ry: -0.06, scale: 0.78, opacity: 0.00 },
        };
        const p = mobile ? portrait : desktop;
        let pose;
        if (delta === 0)
            pose = p.west;
        else if (delta === -1)
            pose = p.nw;
        else if (delta === -2)
            pose = p.north;
        else if (delta === 1)
            pose = p.sw;
        else if (delta === 2)
            pose = p.south;
        else if (delta === -3)
            pose = p.ne;
        else if (delta === 3)
            pose = p.se;
        else
            pose = p.far;
        const extra = Math.max(0, absD - 3);
        const signed = delta < 0 ? -1 : 1;
        return {
            x: p.xBias + pose.x + (extra > 0 ? (0.18 * extra) : 0),
            y: pose.y,
            z: pose.z - (extra * 0.55),
            ry: pose.ry * signed,
            scale: baseScale * Math.max(0.62, pose.scale - (extra * 0.03)),
            opacity: extra > 0 ? 0.0 : pose.opacity,
        };
    }
    setIndex(i) {
        const maxIdx = Math.max(0, this.#cards.length - 1);
        const newTarget = (this.layout === "counterpie")
            ? this.#wrapIndexValue(i, maxIdx)
            : THREE.MathUtils.clamp(i, 0, maxIdx);
        if (newTarget !== this.targetIndex) {
            for (const c of this.#cards) {
                if (c.docFolder && c.docFolder.isOpen && !c.docFolder.isClosing) {
                    // Use safe close to prevent freeze
                    try {
                        c.docFolder.close(true);
                    }
                    catch { }
                }
            }
        }
        const previousTarget = this.targetIndex;
        this.targetIndex = newTarget;
        // Optional one-shot notification: no animation polling or additional loop.
        newTarget !== previousTarget && this.onNavigationTargetChange?.(newTarget);
    }
    next(step = 1) { this.setIndex(this.targetIndex + step); }
    prev(step = 1) { this.setIndex(this.targetIndex - step); }
    selectByIndex(index) {
        const self = this;
        self.selectCard?.(index);
        self.setIndex?.(index);
        this.index = index;
    }
    getCardSummary(index) {
        const safeIndex = Math.max(0, Math.min(this.#items.length - 1, Math.round(index)));
        const item = this.#items[safeIndex];
        if (!item)
            return null;
        return {
            label: String(item.label ?? '').trim(),
            sub: item.sub ? String(item.sub).trim() : undefined,
            desc: item.desc ? String(item.desc).trim() : undefined,
            section: item.section ? String(item.section).trim() : undefined,
        };
    }
    beginDrag() {
        this.dragging = true;
        if (this.layout === "grid") {
            this._gridDragVelocity = 0;
            this._gridDragAccum = 0;
        }
        else {
            this.dragVelocity = 0;
            this.dragAccum = 0;
        }
    }
    // PASS69.126 — typed motion statement for the XR rail-work predicate:
    // the rail has active motion while a drag is engaged, momentum is pending,
    // or the animated index has not settled at its committed target. This is a
    // read-only work declaration; it performs no stepping and no layout.
    hasActiveRailMotion() {
        if (this.dragging)
            return true;
        if (this.layout === "grid") {
            if (Math.abs(this._gridDragVelocity) > 0.0004 || Math.abs(this._gridDragAccum) > 0.0004)
                return true;
            return Math.abs(this._gridIndex - this._gridTargetIndex) > 0.0007;
        }
        if (Math.abs(this.dragVelocity) > 0.0004 || Math.abs(this.dragAccum) > 0.0004)
            return true;
        return Math.abs(this.index - this.targetIndex) > 0.0007;
    }
    setDragOffset(dx) {
        const k = (this.layout === "grid") ? 0.6 : 1.0;
        if (this.layout === "grid") {
            this._gridDragAccum += dx * k;
            this._gridIndex += dx * k;
        }
        else {
            this.dragAccum += dx * k;
            this.index += dx * k;
        }
    }
    // The exclusive Projects gesture commits one bounded target. No accumulated
    // displacement is reinterpreted as velocity by either existing inertia path.
    setHandheldDragOffset(offset) {
        this.index = THREE.MathUtils.clamp(this.index + offset, 0, Math.max(0, this.#cards.length - 1));
    }
    endHandheldDrag(target) {
        this.dragging = false;
        this.dragAccum = 0;
        this.dragVelocity = 0;
        this.setIndex(THREE.MathUtils.clamp(Math.round(target), 0, Math.max(0, this.#cards.length - 1)));
    }
    getContentGeneration() { return this.#contentGeneration; }
    endDrag() {
        if (!this.dragging)
            return;
        this.dragging = false;
        if (this.layout === "grid") {
            this._gridDragVelocity = this._gridDragAccum * 2.2;
            this._gridDragAccum = 0;
            const maxIdx = Math.max(0, this.#cards.length - 1);
            this._gridTargetIndex = THREE.MathUtils.clamp(Math.round(this._gridIndex), 0, maxIdx);
        }
        else {
            this.dragVelocity = this.dragAccum * 2.2;
            this.dragAccum = 0;
            this.setIndex(Math.round(this.index));
        }
    }
    #contentGeneration = 0;
    onPresentationContentChange = null;

    resetProjectsSubdirectory() {
        this._projectsSubdirActive = false;
        this._projectsSubdirKey = null;
        this._projectsRootSnapshot = null;
    }

    transitionTo(newItems, mode = "rail", initialFocus = 0) {
        try {
            if (window.__JAMOS_BROWSER_ROUTE_PRESENTATION_QUARANTINED__ === true) {
                window.__JAMOS_PASS68_2_LAST_BLOCKED_CARDRAIL_TRANSITION__ = {
                    at: performance.now(),
                    mode,
                    itemCount: Array.isArray(newItems) ? newItems.length : 0,
                    firstLabel: Array.isArray(newItems) && newItems[0] ? String(newItems[0].label ?? '') : '',
                };
                return;
            }
        }
        catch { }
        this.dragging = false;
        this.dragVelocity = 0;
        this.dragAccum = 0;
        this._rawSourceItems = newItems;
        this.#items = this.#processItems(newItems);
        this.layout = mode;
        this.#build();
        this.index = 0;
        this.targetIndex = 0;
        this._gridIndex = 0;
        this._gridTargetIndex = 0;
        this._gridDragVelocity = 0;
        this._gridDragAccum = 0;
        this._railSnapshot = null;
        this._railCenterIndex = 0;
        this._gridCenterIndex = 0;
        this._gridFocusRow = 0;
        this._gridFocusCol = 0;
        this._lastSpotlightIndex = -1;
        this.transitionTime = 0;
        if (this.#cards && this.#cards.length > 0) {
            for (const c of this.#cards) {
                c.group.position.set(0, 0, 0);
                c.group.rotation.set(0, 0, 0);
                c.group.scale.setScalar(0.1);
                if (c.plane.material instanceof THREE.MeshBasicMaterial)
                    c.plane.material.opacity = 0;
            }
        }
        ({
            grid: () => this.setGridFocusIndex(initialFocus),
            rail: () => this.setIndex(initialFocus),
        })[mode]?.();
        const generation = ++this.#contentGeneration;
        setTimeout(() => this.#contentGeneration === generation && this.forceSpotlightUpdate(), 250);
        this.onPresentationContentChange?.(mode, initialFocus);
    }
    revealItemByLabel(label) {
        const matchIndex = this._rawSourceItems.findIndex(it => it.label === label);
        if (matchIndex === -1)
            return;
        this._rawSourceItems[matchIndex].hidden = false;
        this.transitionTo(this._rawSourceItems, this.layout);
        const newIndex = this.#items.findIndex(it => it.label === label);
        if (newIndex !== -1)
            this.setIndex(newIndex);
    }
    hideItemByLabel(label) {
        const matchIndex = this._rawSourceItems.findIndex(it => it.label === label);
        if (matchIndex === -1)
            return;
        this._rawSourceItems[matchIndex].hidden = true;
        this.transitionTo(this._rawSourceItems, this.layout);
    }
    forceSpotlightUpdate() { this._lastSpotlightIndex = -1; }
    setLayout(mode) {
        if (mode === this.layout)
            return;
        const prev = this.layout;
        const hadZenithExpanded = this._zenithExpandedTarget;
        const prevZenithActiveIndex = hadZenithExpanded ? this.#getZenithActiveIndex() : -1;
        // Snapshot rail state before entering grid so we can restore it exactly.
        if ((prev === "rail" || prev === "counterpie") && mode === "grid") {
            this._railSnapshot = { index: this.index, targetIndex: this.targetIndex };
            // Grid gets its own scroll index so grid scrolling never pollutes rail position.
            this._gridIndex = this.index;
            this._gridTargetIndex = Math.round(this._gridIndex);
            this._gridDragVelocity = 0;
            this._gridDragAccum = 0;
            // Seed grid spotlight center from the current rail center.
            // This ensures the first grid frame has a stable spotlight reference
            // and prevents any rail-derived pose offsets from persisting.
            const maxIdx = Math.max(0, this.#cards.length - 1);
            this._gridCenterIndex = THREE.MathUtils.clamp(Math.round(this._gridIndex), 0, maxIdx);
            this._gridFocusRow = Math.floor(this._gridCenterIndex / Math.max(1, this.gridCols));
            this._gridFocusCol = this._gridCenterIndex % Math.max(1, this.gridCols);
            // Stop rail inertial motion so nothing drifts in the background.
            this.dragging = false;
            this.dragVelocity = 0;
            this.dragAccum = 0;
        }
        // Restore rail/counterpie state when leaving grid.
        if (prev === "grid" && (mode === "rail" || mode === "counterpie")) {
            const maxIdx = Math.max(0, this.#cards.length - 1);
            if (mode === "rail") {
                if (this._railSnapshot) {
                    this.index = this._railSnapshot.index;
                    this.targetIndex = this._railSnapshot.targetIndex;
                }
            }
            else {
                const seed = THREE.MathUtils.clamp(this._gridCenterIndex, 0, maxIdx);
                this.index = seed;
                this.targetIndex = seed;
            }
            this.dragging = false;
            this.dragVelocity = 0;
            this.dragAccum = 0;
            // Force the spotlight to refresh immediately on the next update tick.
            this._lastSpotlightIndex = -1;
            // Seed rail center from the restored non-grid index (no grid carry-over).
            this._railCenterIndex = THREE.MathUtils.clamp(Math.round(this.index), 0, maxIdx);
        }
        this.layout = mode;
        if (hadZenithExpanded) {
            const maxIdx = Math.max(0, this.#cards.length - 1);
            if (mode === "grid") {
                // Grid maximize/minimize is explicit-card owned.
                // Pin the currently expanded card so grid hover/scroll spotlight changes
                // do not steal ownership from the clicked card.
                this._zenithExpandedIndex = THREE.MathUtils.clamp(prevZenithActiveIndex, 0, maxIdx);
            }
            else {
                // Rail maximize/minimize remains spotlight-owned.
                this._zenithExpandedIndex = THREE.MathUtils.clamp(this.getSpotlightIndex(), 0, maxIdx);
            }
        }
    }
    setGridOptions(cols, gapX, gapY, scale) {
        this._authoredGridCols = Math.max(1, Math.floor(cols));
        this.gridCols = this._portraitProfile ? 1 : this._authoredGridCols;
        this.gridGapX = gapX; this.gridGapY = gapY; this.gridScale = scale;
    }
    // #region Portrait-only target geometry. No persisted authored setting changes.
    setPortraitProfile(profile, route = "") {
        const focus = this.getFocusedIndex();
        const next = this._runtimeMode === "web" ? profile : null;
        const changed = Boolean(this._portraitProfile) !== Boolean(next);
        this._portraitProfile = next;
        changed && this.#cards.forEach(c => this.#retargetProjectTechIcons(c));
        this._portraitRoute = next ? route : "";
        this.gridCols = next ? 1 : this._authoredGridCols;
        changed && this.layout === "grid" && this.setGridFocusIndex(focus);
        return changed;
    }
    getPortraitProfile() { return this._portraitProfile; }
    // Retarget existing damped card transforms from the actual world position.
    rebasePresentationRootY(rootY) {
        const delta = this.object3d.position.y - rootY;
        this.#cards.forEach(card => { card.group.position.y += delta; });
        this.object3d.position.y = rootY;
    }
    // #endregion
    setGridZStep(v) { this.gridZStep = v; }
    setGridOffsetY(v) { this.gridYOffset = v; }
    setSpacing(v) { this.#opts.spacing = v; }
    setScale(v) { this.#opts.scale = v; }
    // #region About web presentation — affects only normal flat-web card poses
    setAboutWebPresentationFactor(factor = 1) {
        this._aboutWebPresentationFactor = Number.isFinite(factor) ? THREE.MathUtils.clamp(factor, 0.12, 1) : 1;
    }
    getAboutWebPresentationFactor() {
        return this._runtimeMode === "web" ? this._aboutWebPresentationFactor : 1;
    }
    // #region About Zenith — no authored setting mutations
    setAboutZenithProfile(profile, insets = null, viewport = null) {
        const next = this._runtimeMode === "web" ? profile : null;
        (this._aboutZenithProfile !== next || this._aboutZenithInsets !== insets || this._aboutZenithViewport?.key !== viewport?.key) && (this._aboutZenithCache = null);
        this._aboutZenithViewport = next === null ? null : viewport;
        this._aboutZenithInsets = insets;
        this._aboutZenithProfile = next;
        next === null && (this._aboutZenithMaskIndex = -1);
    }
    getAboutZenithDevice() {
        return this._aboutZenithProfile?.split("-")[0] ?? null;
    }
    getAboutZenithResizeCap() {
        return this._aboutZenithCache ? 1 / this._aboutZenithCache.fraction : 1.24;
    }
    #computeAboutZenithTarget(i, base, cam) {
        const plane = this.#cards[i]?.plane;
        const dimensions = plane?.geometry?.parameters;
        const uv = this.getCardFrameUvRect();
        const width = this._aboutZenithViewport?.width ?? window.innerWidth;
        const height = this._aboutZenithViewport?.height ?? window.innerHeight;
        const zLift = .035;
        const z = base.z + zLift;
        this.object3d.updateWorldMatrix(true, false);
        cam.updateMatrixWorld(true);
        const matrix = this._aboutZenithMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
            .multiply(this.object3d.matrixWorld);
        const key = [this._aboutZenithProfile, this.layout, width, height, z,
            dimensions.width, dimensions.height, uv.u0, uv.v0, uv.u1, uv.v1].join("|");
        const previous = this._aboutZenithCache;
        const cached = previous?.key === key && previous.matrix.equals(matrix)
            ? previous : this.#solveAboutZenithProjection(matrix, key, dimensions, uv, z, width, height);
        this._aboutZenithCache = cached;
        this._aboutZenithMaskIndex = i;
        const authoredScale = Math.max(.0001, base.scale);
        const defaultScale = cached.maximum * cached.fraction;
        this._zenithDefaultScaleMul = defaultScale / authoredScale;
        const custom = this.layout === "rail" ? this._zenithCustomScaleMul : 1;
        const scale = resolveAboutZenithScale(cached.maximum, cached.fraction, custom);
        return { pos: cached.pos, scaleMul: scale / authoredScale, zLift };
    }
    #solveAboutZenithProjection(matrix, key, dimensions, uv, z, width, height, fit = null) {
        const bounds = fit ? {
            left: fit.x, right: fit.x + fit.w, top: fit.y, bottom: fit.y + fit.h,
            cx: fit.x + fit.w * .5, cy: fit.y + fit.h * .5,
            fraction: .98, width, height,
        } : resolveAboutZenithBounds({
            profile: this._aboutZenithProfile, layout: this.layout, width, height, insets: this._aboutZenithInsets ?? {},
        });
        const inverse = this._aboutZenithInverse.copy(matrix).invert();
        const nx = bounds.cx * 2 / width - 1, ny = 1 - bounds.cy * 2 / height;
        const near = this._aboutZenithNear.set(nx, ny, -1).applyMatrix4(inverse);
        const far = this._aboutZenithFar.set(nx, ny, 1).applyMatrix4(inverse);
        const t = (z - near.z) / (far.z - near.z);
        const x = near.x + (far.x - near.x) * t;
        const y = near.y + (far.y - near.y) * t;
        const center = new THREE.Vector4(x, y, z, 1).applyMatrix4(matrix);
        const directions = [uv.u0, uv.u1].flatMap(u => [uv.v0, uv.v1].map(v =>
            new THREE.Vector4((u - .5) * dimensions.width, (v - .5) * dimensions.height, 0, 0)
                .applyMatrix4(matrix)));
        const maximum = fitAboutZenithScale({ center, directions, bounds });
        return { key, matrix: matrix.clone(), pos: new THREE.Vector3(x, y, z), maximum, fraction: bounds.fraction };
    }
    #computePeekZenithTarget(i, base, cam, fit) {
        const dimensions = this.#cards[i]?.plane?.geometry?.parameters;
        const uv = this.getCardFrameUvRect();
        const width = window.innerWidth, height = window.innerHeight;
        const zLift = .035, z = base.z + zLift;
        this.object3d.updateWorldMatrix(true, false);
        cam.updateMatrixWorld(true);
        const matrix = this._aboutZenithMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
            .multiply(this.object3d.matrixWorld);
        const key = ['peek', this.layout, width, height, fit.x, fit.y, fit.w, fit.h, z,
            dimensions.width, dimensions.height, uv.u0, uv.v0, uv.u1, uv.v1].join('|');
        const previous = this._peekZenithCache;
        const cached = previous?.key === key && previous.matrix.equals(matrix)
            ? previous : this.#solveAboutZenithProjection(matrix, key, dimensions, uv, z, width, height, fit);
        this._peekZenithCache = cached;
        if (this._aboutZenithProfile) this._aboutZenithMaskIndex = i;
        const authoredScale = Math.max(.0001, base.scale);
        this._zenithDefaultScaleMul = cached.maximum * cached.fraction / authoredScale;
        const custom = this.layout === 'rail' ? this._zenithCustomScaleMul : 1;
        const scale = resolveAboutZenithScale(cached.maximum, cached.fraction, custom);
        return { pos: cached.pos, scaleMul: scale / authoredScale, zLift };
    }
    // Actual rendered rounded outline, not the target pose or the padded texture.
    // The caller uses it only while an existing Zenith transition owns the card.
    getAboutZenithPoseStamp(camera) {
        const group = this.#cards[this._aboutZenithMaskIndex]?.group;
        const snap = n => Math.round(n * 10000);
        return group?.visible ? [
            this._aboutZenithMaskIndex, ...group.position.toArray(), group.rotation.y, group.scale.x,
            ...this.object3d.position.toArray(), ...this.object3d.quaternion.toArray(),
            ...camera.position.toArray(), ...camera.quaternion.toArray(), camera.aspect,
            this.#opts.cardWidth, this.#opts.cardHeight, this.#opts.frameScaleX, this.#opts.frameScaleY,
            this.#opts.cornerRadius, this.#opts.cardGlow, this.#opts.glowGain,
            Number(this.#opts.roundedCorners), camera.fov, camera.zoom,
        ].map(snap).join("|") : "";
    }
    getAboutZenithTimelineContour(camera, canvas, targetRect, scaleX, scaleY) {
        const index = this._aboutZenithMaskIndex;
        const plane = this.#cards[index]?.plane;
        return this._aboutZenithProfile && plane?.parent?.visible
            ? this.#projectAboutZenithContour(plane, camera, canvas, targetRect, scaleX, scaleY)
            : null;
    }
    #projectAboutZenithContour(plane, camera, canvas, targetRect, scaleX, scaleY) {
        const { uvRect: uv, cornerRel } = this._a11yCardFrameUvAndCornerRel();
        const { width, height } = plane.geometry.parameters;
        const key = [width, height, uv.u0, uv.v0, uv.u1, uv.v1, cornerRel].join("|");
        const previous = this._aboutZenithContourCache;
        const cache = previous?.key === key ? previous : {
            key, points: roundedAboutFrameContour({ width, height, uv, cornerRel }), output: []
        };
        this._aboutZenithContourCache = cache;
        plane.updateWorldMatrix(true, false);
        camera.updateMatrixWorld(true);
        const projected = this._aboutZenithProjected;
        cache.points.forEach((point, index) => {
            projected.set(point.x, point.y, 0).applyMatrix4(plane.matrixWorld).project(camera);
            const local = cache.output[index] ?? (cache.output[index] = { x: 0, y: 0 });
            local.x = (canvas.left + (projected.x + 1) * canvas.width * .5 - targetRect.left) / scaleX;
            local.y = (canvas.top + (1 - projected.y) * canvas.height * .5 - targetRect.top) / scaleY;
        });
        return cache.output;
    }
    getAboutZenithPresentationState() {
        return this._aboutZenithProfile === null ? "browsing"
            : this.isZenithExpanded() ? "presenting"
            : this._aboutZenithMaskIndex >= 0 ? "collapsing" : "browsing";
    }
    // #endregion
    getAuthoredCardScale() { return this.#opts.scale; }
    // #endregion
    setCornersRounded(on) { this.#opts.roundedCorners = on; this.#refreshPanels(); }
    setCornerRadius(v) { this.#opts.cornerRadius = v; this.#refreshPanels(); }
    setTextGlow(v) { this.#opts.textGlow = v; this.#refreshText(); }
    setGlowGain(v) { this.#opts.glowGain = v; this.#refreshPanels(); this.#refreshText(); }
    setCardColor(hex) { this.#opts.cardColor = hex; this.#refreshPanels(); }
    setFrameColor(hex) { this.#opts.frameColor = hex; this.#refreshPanels(); }
    setFrameStrokeEnabled(on) { this.#opts.frameStrokeEnabled = !!on; this.#refreshPanels(); }
    setGlowColor(hex) { this.#opts.glowColor = hex; this.#refreshPanels(); this.#refreshText(); }
    setTextColor(hex) { this.#opts.textColor = hex; this.#refreshText(); }
    setSubTextColor(hex) { this.#opts.subTextColor = hex; this.#refreshText(); }
    setBorderWidth(v) { this.#opts.borderWidth = clamp01(v); this.#refreshPanels(); }
    setCardGlow(v) { this.#opts.cardGlow = clamp01(v); this.#refreshPanels(); }
    setFillAlpha(v) { this.#opts.fillAlpha = clamp01(v); this.#refreshPanels(); }
    setDepthStep(v) { this.#opts.depthStep = Math.max(0, v); }
    setDepthPow(v) { this.#opts.depthPow = Math.max(0.1, v); }
    setYStep(v) { this.#opts.yStep = v; }
    setTiltDeg(v) { this.#opts.tiltDeg = v; }
    setScaleDrop(v) { this.#opts.scaleDrop = clamp01(v); }
    setScalePow(v) { this.#opts.scalePow = Math.max(0.1, v); }
    setAlphaFalloff(v) { this.#opts.alphaFalloff = clamp01(v); }
    setOccludeBack(v) { this.#opts.occludeBack = v; }
    getCardWorldPosition(index, target) { if (this.#cards[index])
        this.#cards[index].group.getWorldPosition(target); }
    setVideoVisible(index, visible) { const c = this.#cards[index]; if (c && c.mediaPlane)
        c.mediaPlane.visible = visible; }
    isProjectVideoControlsEligible(index) {
        const safeIndex = Math.max(0, Math.round(index));
        return isProjectMediaCard(this.#items[safeIndex]);
    }
    getVideoWorldTransform(index) {
        if (!this.isProjectVideoControlsEligible(index))
            return null;
        const c = this.#cards[index];
        if (!c || !c.mediaPlane || !c.mediaPlane.material.uniforms.map.value)
            return null;
        c.group.updateMatrixWorld(true);
        c.mediaPlane.updateMatrixWorld(true);
        const position = new THREE.Vector3();
        const quaternion = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        c.mediaPlane.matrixWorld.decompose(position, quaternion, scale);
        const geo = c.mediaPlane.geometry;
        return { position, quaternion, scale, width: geo.parameters.width, height: geo.parameters.height, texture: c.mediaPlane.material.uniforms.map.value, videoEl: c.videoEl, borderRadius: this.#opts.videoCornerRadius };
    }
    pickCardPanel(raycaster, opts) {
        const allowGridZenithHoverHandoff = !!opts?.ignoreZenithOwnershipLock && this.layout === "grid" && this.#shouldZenithFollowSpotlight();
        const zenithLocked = !allowGridZenithHoverHandoff && this.#isZenithInteractionLockedToCard();
        const zenithCardIdx = zenithLocked ? this.#getZenithInteractionCardIndex() : -1;
        if (this._inputLocked && !zenithLocked)
            return null;
        if (!this._cardPanelHitObjects.length)
            return null;
        const hits = raycaster.intersectObjects(this._cardPanelHitObjects, false);
        if (!hits.length)
            return null;
        const hit = zenithLocked ? this.#getFirstOwnedHit(hits, zenithCardIdx) : hits[0];
        if (!hit)
            return null;
        let obj = hit.object;
        while (obj) {
            const ci = obj?.userData?._cardIndex;
            if (typeof ci === "number" && Number.isFinite(ci))
                return ci;
            if (obj === this.object3d)
                break;
            obj = obj.parent;
        }
        return null;
    }
    pick(raycaster, opts) {
        const allowGridZenithHoverHandoff = !!opts?.ignoreZenithOwnershipLock && this.layout === "grid" && this.#shouldZenithFollowSpotlight();
        // When zenith is active, bypass inputLocked but normally filter to the active card.
        // Grid hover-handoff can opt out so spotlight ownership can move to the hovered card.
        const zenithLocked = !allowGridZenithHoverHandoff && this.#isZenithInteractionLockedToCard();
        const zenithCardIdx = zenithLocked ? this.#getZenithInteractionCardIndex() : -1;
        if (this._inputLocked && !zenithLocked)
            return null;
        if (!this._hitObjects.length)
            return null;
        const hits = raycaster.intersectObjects(this._hitObjects, false);
        if (!hits.length)
            return null;
        const hit = zenithLocked ? this.#getFirstOwnedHit(hits, zenithCardIdx) : hits[0];
        if (!hit)
            return null;
        const hitObj = hit.object;
        const moreKey = hitObj?.userData?._moreMenuKey;
        if (moreKey) {
            try {
                window.dispatchEvent(new CustomEvent("jamos:more-menu-select", { detail: { key: String(moreKey), label: String(hitObj?.userData?._moreMenuLabel ?? moreKey), cardIndex: Number(hitObj?.userData?._cardIndex ?? -1), source: "rail" } }));
            }
            catch { }
            const ci = hitObj?.userData?._cardIndex;
            return (typeof ci === "number" && Number.isFinite(ci)) ? ci : null;
        }
        let obj = hit.object;
        while (obj) {
            const ci = obj?.userData?._cardIndex;
            if (typeof ci === "number" && Number.isFinite(ci))
                return ci;
            if (obj === this.object3d)
                break;
            obj = obj.parent;
        }
        const plane = hit.object;
        for (let i = 0; i < this.#cards.length; i++) {
            const c = this.#cards[i];
            if (c.plane === plane ||
                c.label === plane ||
                c.sub === plane ||
                c.mediaPlane === plane ||
                c.descBg === plane ||
                c.descSprite === plane)
                return i;
        }
        return null;
    }
    setA11yModeEnabled(enabled) {
        this._a11yModeEnabled = !!enabled;
    }
    // Hover-only hit test for Projects "More" submenu icons (does not dispatch selection).
    pickMoreMenuHover(raycaster, opts) {
        const allowGridZenithHoverHandoff = !!opts?.ignoreZenithOwnershipLock && this.layout === "grid" && this.#shouldZenithFollowSpotlight();
        const zenithLocked = !allowGridZenithHoverHandoff && this.#isZenithInteractionLockedToCard();
        const zenithCardIdx = zenithLocked ? this.#getZenithInteractionCardIndex() : -1;
        if (this._inputLocked && !zenithLocked)
            return null;
        if (!this._hitObjects.length)
            return null;
        const hits = raycaster.intersectObjects(this._hitObjects, false);
        if (!hits.length)
            return null;
        for (let i = 0; i < hits.length; i++) {
            const obj = hits[i].object;
            // Zenith filter
            if (zenithLocked && !this.#isHitOwnedByCard(hits[i].object, zenithCardIdx))
                continue;
            const moreKey = obj?.userData?._moreMenuKey;
            if (!moreKey)
                continue;
            return {
                key: String(moreKey),
                label: String(obj?.userData?._moreMenuLabel ?? moreKey),
                cardIndex: Number.isFinite(Number(obj?.userData?._cardIndex)) ? Number(obj.userData._cardIndex) : -1,
            };
        }
        return null;
    }
    // Drive hover visuals (glow + typewriter tooltip) for Projects "More" submenu icons.
    setMoreMenuHover(key, cardIndex) {
        this._moreMenuHoverKey = key ? String(key) : null;
        this._moreMenuHoverCardIndex = Number.isFinite(Number(cardIndex)) ? Number(cardIndex) : -1;
    }
    // Retrieve the submenu options for a given "More" card (used by the autonomous chooser preview).
    getMoreMenuOptionsForCard(cardIndex) {
        const i = Number.isFinite(Number(cardIndex)) ? (Number(cardIndex) | 0) : -1;
        if (i < 0 || i >= this.#cards.length)
            return [];
        const mm = this.#cards[i]?.moreMenu;
        if (!mm || !Array.isArray(mm.options))
            return [];
        return mm.options.map((o) => ({ key: String(o.key), label: String(o.label || o.key), cardIndex: i }));
    }
    clearCursorDockHoverState() {
        this._cursorDockHoverOverDock = false;
        this._cursorDockHoverOverIcon = false;
        this._cursorDockHoverKind = 'none';
        this._cursorDockHoverCardIndex = -1;
        this._cursorDockHoverHitObject = null;
    }
    isDescendantOfCursorDockTarget(obj, target) {
        if (!obj || !target)
            return false;
        let cur = obj;
        while (cur) {
            if (cur === target)
                return true;
            if (cur === this.object3d)
                break;
            cur = cur.parent;
        }
        return false;
    }
    isCursorDockRaycastVisible(obj) {
        if (!obj)
            return false;
        let cur = obj;
        while (cur) {
            if (cur.visible === false)
                return false;
            if (cur === this.object3d)
                break;
            cur = cur.parent;
        }
        return true;
    }
    getCursorDockHoverState() {
        return {
            overDock: this._cursorDockHoverOverDock,
            overIcon: this._cursorDockHoverOverIcon,
            hoverKind: this._cursorDockHoverKind,
            cardIndex: this._cursorDockHoverCardIndex,
        };
    }
    getCursorDockLensSampleRect(camera) {
        if (!this._cursorDockHoverOverIcon)
            return null;
        const idx = this._cursorDockHoverCardIndex;
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return null;
        const cam = camera || window.__JAMOS_CAMERA__ || null;
        if (!cam)
            return null;
        const c = this.#cards[idx];
        const dockIcon = c?.dockIcon || null;
        const dockRoot = c?.jamosDock || null;
        const docFolder = c?.docFolder || null;
        const hoverHit = this._cursorDockHoverHitObject || null;
        let targetObj = (hoverHit && (this.isDescendantOfCursorDockTarget(hoverHit, dockIcon) ||
            this.isDescendantOfCursorDockTarget(hoverHit, docFolder) ||
            (hoverHit !== dockRoot && this.isDescendantOfCursorDockTarget(hoverHit, dockRoot))))
            ? hoverHit
            : null;
        if (!targetObj)
            targetObj = dockIcon || docFolder || dockRoot;
        if (!targetObj)
            return null;
        try {
            targetObj.updateWorldMatrix?.(true, false);
        }
        catch { }
        try {
            cam.updateMatrixWorld?.(true);
        }
        catch { }
        const canvasRect = this.a11yGetCanvasRect();
        let targetRect = this._calcScreenRectFromObject(targetObj, cam, canvasRect);
        if ((!targetRect || targetRect.w <= 0 || targetRect.h <= 0) && hoverHit && hoverHit !== targetObj) {
            try {
                hoverHit.updateWorldMatrix?.(true, false);
            }
            catch { }
            targetRect = this._calcScreenRectFromObject(hoverHit, cam, canvasRect);
        }
        if (!targetRect || targetRect.w <= 0 || targetRect.h <= 0)
            return null;
        const innerFill = this.getCardInnerFillPageRect(idx, cam)?.rect ?? null;
        const isPreciseHoverTarget = !!hoverHit && (targetObj === hoverHit ||
            this.isDescendantOfCursorDockTarget(hoverHit, targetObj));
        const isFolderHover = !!docFolder && (targetObj === docFolder ||
            this.isDescendantOfCursorDockTarget(targetObj, docFolder) ||
            (!!hoverHit && this.isDescendantOfCursorDockTarget(hoverHit, docFolder)));
        const padMul = isPreciseHoverTarget ? 0.65 : 0.90;
        const padX = Math.max(8, targetRect.w * padMul);
        const padY = Math.max(8, targetRect.h * padMul);
        let x = targetRect.x - padX * 0.5;
        let y = targetRect.y - padY * 0.5;
        let w = targetRect.w + padX;
        let h = targetRect.h + padY;
        if (innerFill) {
            const minX = innerFill.x;
            const minY = innerFill.y;
            const maxX = innerFill.x + innerFill.w;
            const maxY = innerFill.y + innerFill.h;
            const right = Math.min(maxX, x + w);
            const bottom = Math.min(maxY, y + h);
            x = Math.max(minX, x);
            y = Math.max(minY, y);
            w = Math.max(1, right - x);
            h = Math.max(1, bottom - y);
        }
        const shape = isFolderHover || this._cursorDockHoverKind === 'folder' ? 'rounded-rect' : 'circle';
        const cornerRadiusPx = shape === 'rounded-rect' ? Math.max(10, Math.min(w, h) * 0.28) : undefined;
        // ── Folder capture context ──────────────────────────────────
        // For folder hover the display rect is the rounded-rect that
        // becomes the orange outline + magnifier lens shape.  The
        // *capture* area must be larger so that the magnifier shader
        // texture has surrounding card content to zoom into — exactly
        // like the circle icon gets natural padding context.
        //
        // Without this the capture region matches the display region,
        // visibleSpan becomes 1.0 on both axes, and the magnifier just
        // shows 1:1 content (no zoom / empty corners).
        let captureX;
        let captureY;
        let captureW;
        let captureH;
        let captureCornerRadiusPx;
        if (shape === 'rounded-rect') {
            // Use the card inner fill as the widest useful capture region,
            // padded slightly so edges don't get clipped by rounding.
            const captureSrc = innerFill ?? { x, y, w, h };
            const capturePad = Math.max(12, Math.max(captureSrc.w, captureSrc.h) * 0.06);
            captureX = captureSrc.x - capturePad;
            captureY = captureSrc.y - capturePad;
            captureW = captureSrc.w + capturePad * 2;
            captureH = captureSrc.h + capturePad * 2;
            captureCornerRadiusPx = Math.max(14, Math.min(captureSrc.w, captureSrc.h) * 0.18);
        }
        return { x, y, w, h, shape, cornerRadiusPx, captureX, captureY, captureW, captureH, captureCornerRadiusPx };
    }
    pickDock(raycaster, opts) {
        const allowGridZenithHoverHandoff = !!opts?.ignoreZenithOwnershipLock && this.layout === "grid" && this.#shouldZenithFollowSpotlight();
        const zenithLocked = !allowGridZenithHoverHandoff && this.#isZenithInteractionLockedToCard();
        const zenithCardIdx = zenithLocked ? this.#getZenithInteractionCardIndex() : -1;
        if (this._inputLocked && !zenithLocked) {
            this.clearCursorDockHoverState();
            this.a11yLeaveIfNeeded();
            return null;
        }
        const dockHitTargets = [];
        for (let i = 0; i < this.#cards.length; i++) {
            if (zenithLocked && i !== zenithCardIdx)
                continue;
            const c = this.#cards[i];
            if (!c)
                continue;
            if (c.jamosDock && this.isCursorDockRaycastVisible(c.jamosDock)) {
                dockHitTargets.push(c.jamosDock, ...c.jamosDock.getSemanticIconTargets());
            }
            if (c.dockIcon && this.isCursorDockRaycastVisible(c.dockIcon)) {
                dockHitTargets.push(c.dockIcon);
            }
            const allowFolderHoverProxy = !opts?.semantic && !!c.docFolder && !this.isFolderHoverSuppressedAt(i);
            if (c.docFolder && (this.isCursorDockRaycastVisible(c.docFolder) || allowFolderHoverProxy)) {
                dockHitTargets.push(c.docFolder);
            }
        }
        if (!dockHitTargets.length) {
            this.clearCursorDockHoverState();
            this.a11yLeaveIfNeeded();
            return null;
        }
        const hits = raycaster.intersectObjects(dockHitTargets, true).filter(hit =>
            (!opts?.semantic || this.isCursorDockRaycastVisible(hit.object)) &&
            (!hit.object.userData.__jamosDockSideIcon || !hit.uv ||
                (hit.uv.x - .5) ** 2 + (hit.uv.y - .5) ** 2 <= .25));
        if (!hits.length) {
            this.clearCursorDockHoverState();
            this.a11yLeaveIfNeeded();
            return null;
        }
        const foremost = zenithLocked ? this.#getFirstOwnedHit(hits, zenithCardIdx) : hits[0];
        const hit = opts?.semantic ? this.#preferVisibleProjectDockIcon(foremost, hits) : foremost;
        if (!hit) {
            this.clearCursorDockHoverState();
            this.a11yLeaveIfNeeded();
            return null;
        }
        let obj = hit.object;
        let dockMesh = null;
        let tempObj = hit.object;
        while (tempObj) {
            if (tempObj.tick && tempObj.interact) {
                dockMesh = tempObj;
                break;
            }
            if (tempObj === this.object3d)
                break;
            tempObj = tempObj.parent;
        }
        if (dockMesh)
            dockMesh.interact(raycaster);
        while (obj) {
            if (typeof obj.userData._cardIndex === "number") {
                const cardIndex = obj.userData._cardIndex;
                const c = this.#cards[cardIndex];
                this._cursorDockHoverOverDock = true;
                this._cursorDockHoverCardIndex = cardIndex;
                this._cursorDockHoverHitObject = hit.object;
                const hitIsFolder = this.isDescendantOfCursorDockTarget(hit.object, c?.docFolder ?? null);
                const hitIsDockIcon = this.isDescendantOfCursorDockTarget(hit.object, c?.dockIcon ?? null) || hitIsFolder;
                const iconIndex = hit.object.userData.__jamosDockIconIndex;
                const hitIsStaticIcon = Number.isInteger(iconIndex);
                hitIsStaticIcon && c?.jamosDock?.interact(raycaster);
                const hitIsDockChild = hitIsStaticIcon || !!c?.jamosDock && hit.object !== c.jamosDock && this.isDescendantOfCursorDockTarget(hit.object, c.jamosDock);
                this._cursorDockHoverOverIcon = hitIsDockIcon || hitIsDockChild;
                this._cursorDockHoverKind = this._cursorDockHoverOverIcon ? (hitIsFolder ? 'folder' : 'icon') : 'none';
                switch (opts?.semantic) {
                    case true: {
                        const folderHit = hitIsFolder && hit.uv
                            ? this.a11yFindFolderScreenRefFromObject(hit.object)?.getA11yHitFromUV(hit.uv) : null;
                        const action = resolveProjectDockAction({iconIndex, sideIcon: hit.object.userData.__jamosDockSideIcon,
                            folderSurface: hitIsFolder, folderControl: folderHit?.id, standaloneCenter: hitIsDockIcon});
                        return {kind: "dock", cardIndex, action, iconIndex};
                    }
                    default: return cardIndex;
                }
            }
            if (obj === this.object3d)
                break;
            obj = obj.parent;
        }
        this.clearCursorDockHoverState();
        return null;
    }
    #preferVisibleProjectDockIcon(hit, hits) {
        switch (hit == null) { case true: return hit; }
        const owner = hit.object;
        const card = this.#cards.find(c => c.docFolder && this.isDescendantOfCursorDockTarget(owner, c.docFolder));
        switch (card == null) { case true: return hit; }
        const control = hit.uv && this.a11yFindFolderScreenRefFromObject(owner)?.getA11yHitFromUV(hit.uv);
        switch (control?.id === "folder:close") { case true: return hit; }
        const icons = card.jamosDock?.getSemanticIconTargets() ?? [];
        return hits.find(candidate => icons.includes(candidate.object) &&
            Number.isInteger(candidate.object.userData.__jamosDockIconIndex)) ?? hit;
    }
    activateDockHit({cardIndex, action, iconIndex}) {
        const card = this.#cards[cardIndex];
        switch (action) {
            case "folder-close":
                switch (!card?.docFolder?.isOpen) { case true: return false; }
                // Same action and transition lock as the center folder icon.
            case "folder-toggle":
                card?.jamosDock?.clearIconLabel();
                return this.toggleDocFolder(cardIndex);
            case "label": return card?.jamosDock?.showIconLabel(iconIndex) ?? false;
            default: return false;
        }
    }
    /**
     * Raycast against video media planes on project cards.
     * Returns the card index if a video surface was hit, null otherwise.
     * NOT blocked by _inputLocked so video clicks work during zenith expansion.
     */
    pickVideoSurface(raycaster) {
        const zenithLocked = this.#isZenithInteractionLockedToCard();
        const zenithCardIdx = zenithLocked ? this.#getZenithInteractionCardIndex() : -1;
        const mediaHitTargets = this._videoHitObjects;
        mediaHitTargets.length = 0;
        for (let i = 0; i < this.#cards.length; i++) {
            const c = this.#cards[i];
            if (c.mediaPlane && c.mediaPlane.visible && c.videoEl && this.isProjectVideoControlsEligible(i)) {
                // When zenith is active, only include the active card's media plane
                if (zenithLocked && i !== zenithCardIdx)
                    continue;
                mediaHitTargets.push(c.mediaPlane);
            }
        }
        if (!mediaHitTargets.length)
            return null;
        const hits = raycaster.intersectObjects(mediaHitTargets, false);
        if (!hits.length)
            return null;
        const hitObj = hits[0].object;
        const directIndex = hitObj?.userData?._cardIndex;
        if (typeof directIndex === "number")
            return directIndex;
        let obj = hitObj;
        while (obj) {
            const idx = obj?.userData?._cardIndex;
            if (typeof idx === "number")
                return idx;
            if (obj === this.object3d)
                break;
            obj = obj.parent;
        }
        return null;
    }
    setInputLocked(locked) {
        this._inputLocked = !!locked;
    }
    setXRInputLock(locked) {
        this.setInputLocked(locked);
    }
    isInputLocked() {
        return this._inputLocked;
    }
    isXRInputLocked() {
        return this.isInputLocked();
    }
    activateXRHit(hit) {
        if (!hit)
            return false;
        const idx = typeof hit.cardIndex === 'number' ? Math.round(hit.cardIndex) : null;
        if (idx != null) {
            this.selectByIndex(idx);
            return true;
        }
        return false;
    }
    updateXR(_dt) {
        // XR updates currently flow through the main scene tick and standard CardRail.update path.
    }
    #forEachCardOwnedObject(cardIndex, fn) {
        const idx = Math.floor(cardIndex);
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return;
        const c = this.#cards[idx];
        const roots = [];
        const pushRoot = (obj) => {
            if (obj && roots.indexOf(obj) < 0)
                roots.push(obj);
        };
        pushRoot(c?.group);
        pushRoot(c?.plane);
        pushRoot(c?.mediaPlane);
        pushRoot(c?.label);
        pushRoot(c?.sub);
        pushRoot(c?.descBg);
        pushRoot(c?.descSprite);
        pushRoot(c?.jamosDock);
        pushRoot(c?.dockIcon);
        pushRoot(c?.docFolder);
        if (Array.isArray(c?.iconSprites)) {
            for (const spr of c.iconSprites)
                pushRoot(spr);
        }
        const visited = new Set();
        const visit = (obj) => {
            if (!obj || visited.has(obj))
                return;
            visited.add(obj);
            fn(obj);
            const anyObj = obj;
            if (typeof anyObj.traverse === "function") {
                anyObj.traverse((child) => {
                    if (!child || visited.has(child))
                        return;
                    visited.add(child);
                    fn(child);
                });
            }
        };
        for (const root of roots)
            visit(root);
    }
    setCardExclusiveLayer(cardIndex, layer) {
        const idx = Math.floor(cardIndex);
        const layerIndex = THREE.MathUtils.clamp(Math.floor(layer), 0, 31);
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return;
        if (this._zenithExclusiveLayerCardIndex >= 0 && this._zenithExclusiveLayerCardIndex !== idx) {
            this.restoreCardDefaultLayer(this._zenithExclusiveLayerCardIndex);
        }
        this._zenithExclusiveLayerCardIndex = idx;
        this._zenithExclusiveLayerValue = layerIndex;
        this.#forEachCardOwnedObject(idx, (obj) => {
            const data = obj.userData || (obj.userData = {});
            if (typeof data.__zenithPrevLayerMask !== "number")
                data.__zenithPrevLayerMask = obj.layers.mask;
            obj.layers.set(layerIndex);
        });
    }
    restoreCardDefaultLayer(cardIndex) {
        const idx = Math.floor(cardIndex);
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return;
        this.#forEachCardOwnedObject(idx, (obj) => {
            const data = obj.userData || (obj.userData = {});
            const prevMask = data.__zenithPrevLayerMask;
            if (typeof prevMask === "number") {
                obj.layers.mask = prevMask;
                delete data.__zenithPrevLayerMask;
            }
            else {
                obj.layers.set(0);
            }
        });
        if (this._zenithExclusiveLayerCardIndex === idx) {
            this._zenithExclusiveLayerCardIndex = -1;
            this._zenithExclusiveLayerValue = 0;
        }
    }
    #refreshZenithExclusiveLayer() {
        if (this._zenithExclusiveLayerCardIndex < 0)
            return;
        this.setCardExclusiveLayer(this._zenithExclusiveLayerCardIndex, this._zenithExclusiveLayerValue);
    }
    getZenithExpandedIndex() {
        return this.#getZenithActiveIndex();
    }
    getForegroundOverlayCardIndex() {
        if (this._zenithExpandedTarget)
            return this.#getZenithActiveIndex();
        if (!this._persistentA11yGlassWrapperEnabled)
            return -1;
        if (!this.#isZenithCssWrapperMode())
            return -1;
        const maxIdx = Math.max(0, this.#cards.length - 1);
        if (maxIdx < 0 || this.#cards.length <= 0)
            return -1;
        return THREE.MathUtils.clamp(this.getSpotlightIndex(), 0, maxIdx);
    }
    isZenithExpanded() {
        return this._zenithExpandedTarget && this.#getZenithActiveIndex() >= 0;
    }
    getGridColumnCount() {
        return Math.max(1, this.gridCols);
    }
    getGridFocusColumn() {
        return THREE.MathUtils.clamp(this._gridFocusCol, 0, Math.max(1, this.gridCols) - 1);
    }
    isSpotlightInCenterGridColumn() {
        const cols = Math.max(1, this.gridCols);
        const centerCol = Math.floor((cols - 1) * 0.5);
        return this.layout === "grid" && this.getGridFocusColumn() === centerCol;
    }
    setZenithGridFollowSpotlight(enabled) {
        this._zenithGridFollowSpotlight = !!enabled;
    }
    doesZenithGridFollowSpotlight() {
        return !!this._zenithGridFollowSpotlight;
    }
    setZenithExpanded(cardIndex, expanded, camera, fitRect, _opts) {
        if (expanded) {
            const maxIdx = Math.max(0, this.#cards.length - 1);
            const requestedIndex = Number.isFinite(cardIndex) ? Math.round(cardIndex) : this.getSpotlightIndex();
            this._zenithExpandedIndex = THREE.MathUtils.clamp(requestedIndex, 0, maxIdx);
            this._zenithExpandedTarget = true;
            this._zenithCamera = camera || window.__JAMOS_CAMERA__ || null;
            if (fitRect) {
                this._zenithFitRect = {
                    x: Number(fitRect.x ?? 0),
                    y: Number(fitRect.y ?? 0),
                    w: Number(fitRect.w ?? fitRect.width ?? 0),
                    h: Number(fitRect.h ?? fitRect.height ?? 0),
                    constraint: fitRect.constraint === 'peek' ? 'peek' : null,
                };
            }
            if (this.#shouldZenithFollowSpotlight()) {
                // Rail mode: expanded ownership follows the live spotlight.
                this._zenithExpandedIndex = this.getSpotlightIndex();
            }
            // Rail mode: allow scrolling so spotlight can hand off ownership.
            // Grid mode: lock input to prevent accidental scroll changing focus.
            if (this.layout === "rail") {
                this._inputLocked = false;
            }
            else {
                // Grid: lock input on mobile to prevent accidental changes.
                this._inputLocked = this.#isTouchLikeDevice();
            }
        }
        else {
            this._zenithExpandedTarget = false;
            this._zenithFitRect = null;
            this._zenithCamera = null;
            this._inputLocked = false;
            if (this._zenithExclusiveLayerCardIndex >= 0) {
                try {
                    this.restoreCardDefaultLayer(this._zenithExclusiveLayerCardIndex);
                }
                catch { }
            }
            if (!this._persistentA11yGlassWrapperEnabled) {
                try {
                    this._zenithCssGlass?.hide(true);
                }
                catch { }
            }
        }
    }
    // Ã¢â€â‚¬Ã¢â€â‚¬ Zenith custom scale (rail-only drag-to-resize) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
    /** Set custom scale multiplier (1.0 = default maximized, >1.0 = enlarged). */
    setZenithCustomScaleMul(v) {
        const requested = Math.max(1.0, Number.isFinite(v) ? v : 1.0);
        if (this._zenithConstrainedResizeMode) {
            const maxMul = Math.max(1.0, this._zenithConstrainedResizeMaxMul);
            const clamped = Math.min(requested, maxMul);
            this._zenithCustomScaleMul = clamped;
            this.#setZenithResizeThresholdState(requested >= (maxMul - 0.0001));
            return;
        }
        this._zenithCustomScaleMul = requested;
        this.#setZenithResizeThresholdState(false);
    }
    /** Get current custom scale multiplier. */
    getZenithCustomScaleMul() {
        return this._zenithCustomScaleMul;
    }
    /** Get the computed default (non-custom) maximized scale. */
    getZenithDefaultScaleMul() {
        return this._zenithDefaultScaleMul;
    }
    /** Enable/disable the hard-clamped no-bounce custom resize mode. */
    setZenithConstrainedResizeMode(enabled) {
        this._zenithConstrainedResizeMode = !!enabled;
        this.setZenithCustomScaleMul(this._zenithCustomScaleMul);
    }
    isZenithConstrainedResizeMode() {
        return this._zenithConstrainedResizeMode;
    }
    /** Set the maximum allowed custom enlargement relative to the default maximized size. */
    setZenithConstrainedResizeMaxMul(v) {
        this._zenithConstrainedResizeMaxMul = Math.max(1.0, Number.isFinite(v) ? v : 1.0);
        this.setZenithCustomScaleMul(this._zenithCustomScaleMul);
    }
    getZenithConstrainedResizeMaxMul() {
        return this._zenithConstrainedResizeMaxMul;
    }
    /** True while the constrained-resize threshold warning should be visible. */
    isZenithResizeThresholdWarningActive() {
        return false;
    }
    /** 0..1 pulse value for external UI like the max/min button warning tint. */
    getZenithResizeThresholdPulse() {
        return 0;
    }
    /** Reset custom scale to default maximized size. */
    clearZenithCustomScaleMul() {
        this._zenithCustomScaleMul = 1.0;
        this.#setZenithResizeThresholdState(false, true);
    }
    /** Mark resize as active/inactive (prevents spotlight handoff during drag). */
    setZenithResizeActive(active) {
        this._zenithResizeActive = !!active;
    }
    isZenithResizeActive() {
        return this._zenithResizeActive;
    }
    #setZenithResizeThresholdState(active, forceDispatch = false) {
        const next = !!active;
        const prev = this._zenithResizeThresholdActive;
        this._zenithResizeThresholdActive = next;
        this._zenithResizeThresholdHold = next ? 0.16 : Math.max(this._zenithResizeThresholdHold, 0.12);
        if (!forceDispatch && prev === next)
            return;
        try {
            window.dispatchEvent(new CustomEvent("jamos:zenith-resize-threshold", {
                detail: {
                    active: false,
                    pulse: 0,
                    color: "#78c8ff",
                    effectiveMul: this._zenithCustomScaleMul,
                    maxMul: this._zenithConstrainedResizeMaxMul,
                    defaultMul: this._zenithDefaultScaleMul,
                    layout: this.layout,
                }
            }));
        }
        catch { }
    }
    toggleDocFolder(i) {
        if (!this.#cards.length)
            return false;
        const idx = THREE.MathUtils.clamp(i, 0, this.#cards.length - 1);
        const c = this.#cards[idx];
        if (!c?.docFolder)
            return false;
        const wasOpen = !!(c.docFolder.isOpen || c.docFolder.isClosing);
        const did = c.docFolder.interact();
        const nowOpen = !!(c.docFolder.isOpen || c.docFolder.isClosing);
        // A11Y: do NOT speak the project/folder name here.
        // Instead, mark this card so updateA11yHover() can auto-read the folder screen typing/body text
        // as soon as the folder becomes open.
        if (!wasOpen && nowOpen) {
            this._a11yForceFolderAutoSpeakCardIndex = idx;
            this._a11yForceFolderAutoSpeakAtMs =
                (typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now();
            // Ensure the next folder-content dispatch is treated as an "enter" even if IDs match.
            this._a11yLastIdBySlot["folderItem"] = null;
            this._a11yLastIdBySlot["folderWindow"] = null;
        }
        return did;
    }
    getCardPlaneFrameForIndex(index, camera) {
        const c = this.#cards[index];
        if (!c)
            return null;
        // The card plane is the authoritative "surface" for sizing and orientation.
        // Using the group world-scale here is incorrect because it does not include the plane geometry size.
        const planeObj = c.plane ?? c.group;
        if (!planeObj)
            return null;
        const center = this._tmpPFC_center;
        const normal = this._tmpPFC_normal;
        const up = this._tmpPFC_up;
        const right = this._tmpPFC_right;
        const q = this._tmpPFC_quat;
        planeObj.getWorldPosition(center);
        planeObj.getWorldQuaternion(q);
        // Card local axes (JamOS cards face +Z, with +Y = top, +X = right)
        normal.set(0, 0, 1).applyQuaternion(q).normalize();
        up.set(0, 1, 0).applyQuaternion(q).normalize();
        right.set(1, 0, 0).applyQuaternion(q).normalize();
        // Prefer PlaneGeometry parameters (fast + exact), then fall back to bounding box.
        let w = 1.0;
        let h = 1.0;
        const s = this._tmpPFC_scale;
        planeObj.getWorldScale(s);
        const geomAny = c.plane?.geometry;
        const params = geomAny?.parameters;
        if (params && Number.isFinite(params.width) && Number.isFinite(params.height)) {
            w = Math.max(0.0001, Number(params.width) * Math.abs(s.x));
            h = Math.max(0.0001, Number(params.height) * Math.abs(s.y));
        }
        else if (geomAny) {
            if (!geomAny.boundingBox && typeof geomAny.computeBoundingBox === "function")
                geomAny.computeBoundingBox();
            const bb = geomAny.boundingBox;
            if (bb) {
                w = Math.max(0.0001, (bb.max.x - bb.min.x) * Math.abs(s.x));
                h = Math.max(0.0001, (bb.max.y - bb.min.y) * Math.abs(s.y));
            }
        }
        else {
            w = Math.max(0.0001, Math.abs(s.x));
            h = Math.max(0.0001, Math.abs(s.y));
        }
        // Ensure normal always points toward the camera.
        const camPos = this._tmpPFC_camPos;
        camera.getWorldPosition(camPos);
        const toCam = camPos.sub(center).normalize();
        if (toCam.dot(normal) < 0)
            normal.multiplyScalar(-1);
        return { center, normal, up, right, w, h };
    }
    getSpotlightIndex() {
        const maxIdx = Math.max(0, this.#cards.length - 1);
        const idx = (this.layout === "grid") ? this._gridCenterIndex : this._railCenterIndex;
        return THREE.MathUtils.clamp(idx | 0, 0, maxIdx);
    }
    getOrbAnchorForIndex(index, camera, out, opts) {
        const f = this.getCardPlaneFrameForIndex(index, camera);
        if (!f)
            return out.set(0, 0, 0);
        const mode = opts?.mode ?? "auto";
        const sign = (mode === "over") ? 1 : (mode === "under") ? -1 : ((this.layout === "grid") ? -1 : 1);
        // Push beyond the card edge using half-height, so the orb can never overlap the surface.
        const halfH = Math.max(0.0001, f.h * 0.5);
        // Default padding scales with card height but clamps for consistency across sections.
        const pad = Number.isFinite(opts?.pad)
            ? Math.max(0, Number(opts.pad))
            : THREE.MathUtils.clamp(f.h * 0.05, 0.03, 0.10);
        // Small forward offset to avoid z-fighting/occlusion (esp. with tilt).
        const nPad = Number.isFinite(opts?.normalPad)
            ? Math.max(0, Number(opts.normalPad))
            : THREE.MathUtils.clamp(f.h * 0.06, 0.02, 0.12);
        out.copy(f.center)
            .addScaledVector(f.up, sign * (halfH + pad))
            .addScaledVector(f.normal, nPad);
        return out;
    }
    getUnderAnchorForIndex(i, out, pad = 0.06) {
        const c = this.#cards[THREE.MathUtils.clamp(i, 0, this.#cards.length - 1)];
        if (!c)
            return out.set(0, 0, 0);
        const fh = c.plane.geometry.parameters.height ?? (this.#opts.cardHeight * this.#opts.frameScaleY);
        const effectivePad = (this.layout === 'grid') ? 0.02 : pad;
        const local = this._tmpUnderLocal.set(0, -fh * 0.5 - effectivePad, 0);
        c.plane.localToWorld(local);
        return out.copy(local);
    }
    triggerBootAnimation() {
        this.isBooting = true;
        this.bootTime = 0;
        const stackX = (this.#cards.length - 1) * this.#opts.spacing;
        const stackZ = -4.0;
        for (let i = 0; i < this.#cards.length; i++) {
            this.#cards[i].group.position.set(stackX, 0, stackZ);
            this.#cards[i].group.scale.setScalar(0.6);
            this.#cards[i].plane.material.opacity = 0;
        }
    }
    // #region Update Loop (Optimized)
    update(dt, route, hoveredIndex) {
        // Pass 52: DOM presenter computation pause enforcement.
        // When Jam OS is in xr-vr/xr-ar, ImmersiveCardRailXR owns the visible
        // rail and rail.object3d is hidden. Computing layout/index/grid/animation
        // here would be wasted work and (more importantly) would let DOM rail
        // state drift away from XR rail state, which the user reported as the
        // controls bleeding through behavior. The pause flag is set by Pass 51
        // suspendDOMPresentationOwnership at immersive-entry and cleared by
        // restoreDOMPresentationOwnership at immersive-exit. We early-return
        // here with the runtime check; data state already mutated by Pass 45's
        // setRuntimeMode flip, so no further sync work is needed during the
        // pause window. The pause check is on a global probe so we don't need
        // to import main.ts.
        try {
            const probe = window.__jamosPass51?.isDOMPresenterPaused;
            if (typeof probe === 'function' && probe('dom-cardrail'))
                return;
        }
        catch { }
        this.#stepHomeExitFeedback(dt);
        this.#invalidateFrameCaches();
        this._frameTiltRad = THREE.MathUtils.degToRad(this.#opts.tiltDeg);
        if (this.transitionTime < 2.0)
            this.transitionTime += dt;
        if (this._zenithResizeThresholdHold > 0) {
            this._zenithResizeThresholdHold = Math.max(0, this._zenithResizeThresholdHold - Math.max(0, dt));
        }
        const thresholdPulseTarget = 0.0;
        this._zenithResizeThresholdPulse = damp(this._zenithResizeThresholdPulse, thresholdPulseTarget, thresholdPulseTarget > this._zenithResizeThresholdPulse ? 18.0 : 9.0, dt);
        if (this.isBooting) {
            this.bootTime += dt;
            const totalTime = this.bootDuration + (this.#cards.length * this.bootStagger);
            if (this.bootTime > totalTime + 0.5)
                this.isBooting = false;
        }
        const maxIdx = Math.max(0, this.#cards.length - 1);
        // Keep rail scroll state, counterpie scroll state, and grid scroll state fully separate.
        const _fricExp = Math.pow(this.dragFriction, Math.max(1, dt * 60));
        if (this.layout === "grid") {
            // Grid has its own inertial scroll so switching back to non-grid layouts is always stable.
            if (!this.dragging) {
                this._gridIndex = damp(this._gridIndex, this._gridTargetIndex, 10, dt);
                if (Math.abs(this._gridDragVelocity) > 1e-4) {
                    this._gridIndex += this._gridDragVelocity * dt;
                    this._gridDragVelocity *= _fricExp;
                }
            }
            this._gridIndex = THREE.MathUtils.clamp(this._gridIndex, 0, maxIdx);
        }
        else if (this.layout === "counterpie") {
            const len = maxIdx + 1;
            if (!this.dragging) {
                const deltaToTarget = this.#counterPieFloatDelta(this.targetIndex, this.index, len);
                this.index = this.#wrapIndexValue(this.index + damp(0, deltaToTarget, 10, dt), maxIdx);
                if (Math.abs(this.dragVelocity) > 1e-4) {
                    this.index = this.#wrapIndexValue(this.index + (this.dragVelocity * dt), maxIdx);
                    this.dragVelocity *= _fricExp;
                }
            }
            this.targetIndex = this.#wrapIndexValue(this.targetIndex, maxIdx);
            this.index = this.#wrapIndexValue(this.index, maxIdx);
        }
        else {
            if (!this.dragging) {
                this.index = damp(this.index, this.targetIndex, 10, dt);
                if (Math.abs(this.dragVelocity) > 1e-4) {
                    this.index += this.dragVelocity * dt;
                    this.dragVelocity *= _fricExp;
                }
            }
            this.index = THREE.MathUtils.clamp(this.index, 0, maxIdx);
        }
        // ---------------------------------------------------------------------
        // Spotlight Center Selection (No "Pose Bleed" between Grid <-> Rail)
        // ---------------------------------------------------------------------
        // Rail: center tracks the rail index (or the hovered index).
        // Grid: center tracks the hovered index OR the last known GRID center.
        // NOTE: We intentionally do NOT fall back to _railCenterIndex in grid.
        // That fallback is what causes the About grid-only stepped gap to
        // "carry" into rail when switching back, elevating spotlight/poses.
        let center = -1;
        if (this.layout === "grid") {
            if (typeof hoveredIndex === "number" && hoveredIndex >= 0 && hoveredIndex < this.#cards.length) {
                center = hoveredIndex;
                this._gridCenterIndex = hoveredIndex;
                this._gridFocusRow = Math.floor(center / Math.max(1, this.gridCols));
            }
            else {
                // Stable grid center even when not hovered.
                // Defaults to 0 until setLayout('grid') seeds it.
                center = THREE.MathUtils.clamp(this._gridCenterIndex, 0, maxIdx);
            }
            // Preserve the live hovered row/column anchor so zenith handoff works across rows too.
            this._gridFocusCol = center % Math.max(1, this.gridCols);
        }
        else if (this.layout === "counterpie") {
            center = THREE.MathUtils.clamp(Math.round(this.index), 0, maxIdx);
            this._railCenterIndex = center;
        }
        else {
            const railCenter = (typeof hoveredIndex === "number" && hoveredIndex >= 0 && hoveredIndex < this.#cards.length)
                ? hoveredIndex
                : Math.round(this.index);
            center = railCenter;
            this._railCenterIndex = railCenter;
        }
        if (center !== this._lastSpotlightIndex) {
            this._lastSpotlightIndex = center;
            window.dispatchEvent(new CustomEvent("jamos-project-spotlight", {
                detail: { index: center, label: this.#items[center]?.label || null, mode: this.layout }
            }));
        }
        this.#stepTypewriter(center, dt);
        this.#decayTypewriterOthers(center, dt);
        // Resolve the shared grid stride once in the existing host update,
        // including the responsive profile, instead of once per card.
        const gridStrideX = this.layout === "grid" ? this.getGridStrideX() : 0;
        for (let i = 0; i < this.#cards.length; i++)
            this.#layoutCard(i, dt, center, gridStrideX);
        this.#refreshZenithExclusiveLayer();
        this.#syncZenithCssGlassForActiveCard();
        // Rail mode uses a visual stacking effect (cards share near-identical Z), so we must
        // explicitly manage renderOrder. Otherwise, a back card's video/title can paint over
        // the front card's frame when transparency sorting wobbles.
        if (this.layout === "rail" || this.layout === "counterpie") {
            this.#applyRailCardRenderStackOrders(center);
        }
        this.#maybeAutoplay(center, route);
    }
    // -------------------------------------------------------------------------
    // Rail render-order stabilization
    // Fixes transparency sorting wobble where back cards can render over the front card.
    // We force a deterministic renderOrder stack per card, far -> near.
    // NOTE: When a folder is open/animating, we MUST continue enforcing the base card stack,
    // otherwise the card's meshes fall back to renderOrder=0 and appear to "change layers".
    // Folder UI itself is lifted into a dedicated high band so it always stays on top.
    // -------------------------------------------------------------------------
    #applyRailCardRenderStackOrders(centerIndex) {
        const len = this.#cards.length;
        if (len <= 0)
            return;
        const idxF = (Number.isFinite(centerIndex) ? centerIndex : (Number.isFinite(this.index) ? this.index : 0));
        const focusIdx = Math.round(idxF);
        const zenithFocusIndex = this._zenithExpandedTarget ? this.#getZenithActiveIndex(idxF) : -1;
        let folderStateHash = 2166136261 >>> 0;
        for (let i = 0; i < len; i++) {
            const c = this.#cards[i];
            const folderOpen = !!c?.docFolder &&
                (!!c.docFolder.isOpen ||
                    !!c.docFolder.isClosing ||
                    (typeof c.folderOpenFactor === "number" && c.folderOpenFactor > 0.02));
            folderStateHash ^= (folderOpen ? 1 : 0) + (i * 17);
            folderStateHash = Math.imul(folderStateHash, 16777619) >>> 0;
        }
        const nextStateKey = `${len}|${focusIdx}|${zenithFocusIndex}|${folderStateHash}`;
        if (this._railRenderStackStateKey === nextStateKey)
            return;
        this._railRenderStackStateKey = nextStateKey;
        if (this._renderSortBuf.length !== len)
            this._renderSortBuf = new Array(len);
        const order = this._renderSortBuf;
        for (let i = 0; i < len; i++)
            order[i] = i;
        // Farthest first, closest last. Tie-break by signed offset so left/right is stable.
        order.sort((a, b) => {
            const ta = (this.layout === "counterpie") ? this.#counterPieSignedDelta(a, focusIdx) : (a - idxF);
            const tb = (this.layout === "counterpie") ? this.#counterPieSignedDelta(b, focusIdx) : (b - idxF);
            const da = Math.abs(ta);
            const db = Math.abs(tb);
            if (da !== db)
                return db - da;
            return ta - tb;
        });
        const base = 1000;
        const step = 50;
        // Folder must sit above the entire rail card stack, but BELOW the spotlight depth occluder
        // (the occluder renders at 9000 so it can't visually "cookie-cut" neighbor cards).
        const FOLDER_TOP_BASE = 8000;
        const FOLDER_TOP_STEP = 8;
        for (let rank = 0; rank < order.length; rank++) {
            const i = order[rank];
            const c = this.#cards[i];
            if (!c)
                continue;
            const cardBase = base + rank * step;
            const folderOpen = !!c.docFolder &&
                (!!c.docFolder.isOpen ||
                    !!c.docFolder.isClosing ||
                    (typeof c.folderOpenFactor === "number" && c.folderOpenFactor > 0.02));
            // Spotlight depth occluder: enabled only for the focused/spotlit card (rail mode)
            // and only when the folder is not open.
            try {
                if (c.depthOccluder) {
                    const isFocus = (i === focusIdx);
                    c.depthOccluder.visible = !!this.#opts.occludeBack && (this.layout === "rail" || this.layout === "counterpie") && isFocus && !folderOpen;
                    // IMPORTANT ("Invisible occlusion"):
                    // This depth-only mask must NEVER visually cut out neighbor cards.
                    // A depthWrite pass rendered *before* transparent cards will clip them.
                    // So we render the occluder *after all card color* has been drawn.
                    // It then only affects subsequent overlays / late passes that rely on depth.
                    // Keep it well above the entire rail stack.
                    c.depthOccluder.renderOrder = 9000;
                }
            }
            catch { }
            // More-menu group should sit with "media" depth.
            try {
                const mm = c.moreMenu;
                if (mm?.group) {
                    mm.group.renderOrder = cardBase + 2;
                    if (Array.isArray(mm.options)) {
                        for (const opt of mm.options) {
                            try {
                                opt.blurMesh.renderOrder = cardBase + 2;
                            }
                            catch { }
                            try {
                                opt.sharpMesh.renderOrder = cardBase + 3;
                            }
                            catch { }
                        }
                    }
                }
            }
            catch { }
            // Base card stack (lowest -> highest). Keep consistent across all cards.
            // IMPORTANT: the video must always remain the back-most media layer so the
            // description backing, text, dock, and folder UI can safely overlay it.
            // NOTE: We MUST keep enforcing this even while a folder is open/animating, otherwise
            // the card's meshes fall back to default renderOrder (0) and appear to "change layers".
            try {
                c.plane.renderOrder = cardBase + 0;
                c.homeVisual?.setRenderOrder(cardBase + 2);
            }
            catch { }
            try {
                if (c.mediaPlane)
                    c.mediaPlane.renderOrder = cardBase + 1;
            }
            catch { }
            try {
                if (c.descBg)
                    c.descBg.renderOrder = cardBase + 3;
            }
            catch { }
            try {
                if (c.iconSprites) {
                    for (const spr of c.iconSprites)
                        spr.renderOrder = cardBase + 4;
                }
            }
            catch { }
            try {
                if (c.descSprite)
                    c.descSprite.renderOrder = cardBase + 5;
            }
            catch { }
            try {
                if (c.label)
                    c.label.renderOrder = cardBase + 6;
            }
            catch { }
            try {
                if (c.sub)
                    c.sub.renderOrder = cardBase + 6;
            }
            catch { }
            // Dock sits above card contents but (when open) below folder windows.
            try {
                if (c.jamosDock)
                    c.jamosDock.renderOrder = cardBase + 30;
            }
            catch { }
            try {
                if (c.dockIcon)
                    c.dockIcon.renderOrder = cardBase + 31;
            }
            catch { }
            // Folder (closed) lives near the dock; when open/animating, it is lifted into a high, dedicated band
            // so it never reorders the underlying card stack.
            try {
                if (c.docFolder)
                    c.docFolder.renderOrder = cardBase + 40;
            }
            catch { }
            if (folderOpen && c.docFolder) {
                const folderBase = FOLDER_TOP_BASE + rank * FOLDER_TOP_STEP;
                // Preserve JamOSFolder internal ordering while lifting it above the rail stack.
                let minRO = Infinity;
                const objs = [];
                try {
                    c.docFolder.traverse((o) => {
                        objs.push(o);
                        const ro = o.renderOrder;
                        if (typeof ro === "number" && Number.isFinite(ro))
                            minRO = Math.min(minRO, ro);
                    });
                }
                catch { }
                if (!Number.isFinite(minRO))
                    minRO = 0;
                for (const o of objs) {
                    const ro = o.renderOrder;
                    const local = (typeof ro === "number" && Number.isFinite(ro)) ? Math.max(0, ro - minRO) : 0;
                    o.renderOrder = folderBase + local;
                }
            }
        }
    }
    // #endregion
    setFrameScale(sx, sy) {
        this.#opts.frameScaleX = Math.max(0.2, sx);
        this.#opts.frameScaleY = Math.max(0.2, sy);
        this._sharedGeo?.dispose();
        this._sharedGeo = null;
        for (const c of this.#cards) {
            const { fw, fh } = this.#frameDims();
            if (!this._sharedGeo)
                this._sharedGeo = new THREE.PlaneGeometry(fw, fh);
            c.plane.geometry = this._sharedGeo;
            // Keep zenith blur glass tied to the exact visible rounded fill, not the
            // invisible backing extents.
        }
        this.#refreshPanels();
        this.#syncZenithGlassFit();
    }
    setVideoLift(v) {
        this.#opts.videoLift = v;
        for (let i = 0; i < this.#cards.length; i++) {
            const c = this.#cards[i];
            if (!c.mediaPlane)
                continue;
            const item = this.#items[i];
            const mobileBaseLift = this.#mobileProjectsBaseVideoLift(item);
            const w = this.#opts.cardWidth * this.#opts.videoScale;
            const h = w * (9 / 16);
            const fh = this.#frameHeight();
            const titleY = this.#labelTopY();
            const videoTopLimit = titleY - 0.12;
            const videoBotLimit = -fh * 0.5 + 0.02;
            const yMidBand = (videoTopLimit + videoBotLimit) * 0.5;
            const yLifted = yMidBand + this.#opts.videoLift + mobileBaseLift;
            const minC = videoBotLimit + h * 0.5;
            const maxC = videoTopLimit - h * 0.5;
            const centerY = THREE.MathUtils.clamp(yLifted, minC, maxC);
            c.mediaPlane.position.y = centerY;
            c.mediaPlane._stackCenterY = centerY;
        }
    }
    setVideoScale(v) {
        this.#opts.videoScale = Math.max(0.05, v);
        for (let i = 0; i < this.#cards.length; i++) {
            const c = this.#cards[i];
            if (!c.mediaPlane)
                continue;
            const item = this.#items[i];
            const mobileBaseLift = this.#mobileProjectsBaseVideoLift(item);
            const w = this.#opts.cardWidth * this.#opts.videoScale;
            let h = w * (9 / 16);
            const fh = this.#frameHeight();
            const titleY = this.#labelTopY();
            const videoTopLimit = titleY - 0.12;
            const videoBotLimit = -fh * 0.5 + 0.02;
            const wFinal = h * (16 / 9);
            const yMidBand = (videoTopLimit + videoBotLimit) * 0.5;
            const yLifted = yMidBand + this.#opts.videoLift + mobileBaseLift;
            const minC = videoBotLimit + h * 0.5;
            const maxC = videoTopLimit - h * 0.5;
            const centerY = this.#clampInsideFrame(THREE.MathUtils.clamp(yLifted, minC, maxC), h);
            c.mediaPlane.geometry.dispose();
            c.mediaPlane.geometry = new THREE.PlaneGeometry(wFinal, h);
            c.mediaPlane._stackH = h;
            c.mediaPlane.position.y = centerY;
            c.mediaPlane._stackCenterY = centerY;
        }
    }
    setVideoCornerRadius(v) {
        this.#opts.videoCornerRadius = clamp01(v);
        for (const c of this.#cards) {
            if (c.mediaPlane) {
                c.mediaPlane.material.uniforms.radius.value = this.#opts.videoCornerRadius;
                c.mediaPlane.material.uniformsNeedUpdate = true;
            }
        }
    }
    activateHomeGraphic(index) {
        const card = this.#cards[index];
        const slot = card?.homeVisual;
        slot?.select();
        // Retain only the selected artwork during the existing route handoff.
        // CardRail rebuilds immediately, so a cue attached to the old card alone
        // would be destroyed before a single selection frame could be rendered.
        (slot?.state === "ready" && slot.id === "settings" && slot.allowsOriginalPlayback()) && (() => {
            this._homeExitFeedback?.slot.dispose();
            this._homeExitFeedback?.root.removeFromParent();
            const root = new THREE.Group();
            root.position.copy(card.group.position);
            root.quaternion.copy(card.group.quaternion);
            root.scale.copy(card.group.scale);
            const scale = root.scale.clone();
            root.add(slot.root);
            this.object3d.add(root);
            slot.originalMedia = null;
            slot.originalVideo = null;
            slot.setRenderOrder(10020);
            card.homeVisual = null;
            this._homeExitFeedback = { root, slot, scale, elapsed: 0 };
        })();
    }
    #stepHomeExitFeedback(dt) {
        const feedback = this._homeExitFeedback;
        feedback && (() => {
            feedback.elapsed += Math.max(0,dt);
            const progress = Math.min(1, feedback.elapsed / .65);
            feedback.slot.update(dt,1,"visible");
            feedback.root.scale.copy(feedback.scale).multiplyScalar(1 - smoothUnit(progress));
            progress === 1 && (() => {
                feedback.slot.dispose();
                feedback.root.removeFromParent();
                this._homeExitFeedback = null;
            })();
        })();
    }
    getHomeGraphicsReport() { return this.#cards.flatMap(card => card.homeVisual ? [card.homeVisual.report()] : []); }
    pauseAllVideos() { this.#cards.forEach(card => card.homeVisual?.suspend()); for (const c of this.#cards) {
        try {
            c.videoEl?.pause();
        }
        catch { }
    } }
    dispose() {
        this._homeExitFeedback?.slot.dispose();
        this._homeExitFeedback?.root.removeFromParent();
        this._homeExitFeedback = null;
        this.#cards.forEach(card => card.homeVisual?.dispose());
        this.#disposeZenithCssGlass();
        try {
            window.removeEventListener("jamos:enter-projects-subdir", this._onEnterProjectsSubdir);
        }
        catch { }
        try {
            window.removeEventListener("jamos:exit-projects-subdir", this._onExitProjectsSubdir);
        }
        catch { }
    }
    #labelTopY() { if (this._cLabelTopY !== -Infinity)
        return this._cLabelTopY; return (this._cLabelTopY = (this.#opts.cardHeight * this.#opts.frameScaleY) * 0.29); }
    #frameHeight() { if (this._cFrameH >= 0)
        return this._cFrameH; return (this._cFrameH = this.#opts.cardHeight * this.#opts.frameScaleY); }
    #bottomHeaderHeight() { if (this._cBotHeaderH >= 0)
        return this._cBotHeaderH; return (this._cBotHeaderH = this.#frameHeight() * this.#opts.bottomHeaderFrac); }
    #bottomHeaderCenterY() { if (this._cBotHeaderCY !== -Infinity)
        return this._cBotHeaderCY; const fh = this.#frameHeight(); const bh = this.#bottomHeaderHeight(); return (this._cBotHeaderCY = (-fh * 0.5) + this.#opts.bottomHeaderPad + (bh * 0.4)); }
    #clampInsideFrame(centerY, h) { const fh = this.#frameHeight(); const top = 0.65; const bot = -fh * 0.5 + this.#opts.bottomHeaderPad; return THREE.MathUtils.clamp(centerY, bot + h * 0.5, top - h * 0.5); }
    // #region Build
    #build() {
        this._homeExitFeedback?.root.removeFromParent();
        this._hitObjects = [];
        this._dockHitObjects = [];
        this._cardPanelHitObjects = [];
        if (!this._sharedGeo) {
            const { fw, fh } = this.#frameDims();
            this._sharedGeo = new THREE.PlaneGeometry(fw, fh);
        }
        if (!this._sharedBgTex)
            this.#refreshSharedTexture();
        if (this.#cards && this.#cards.length > 0) {
            let i = this.#cards.length;
            while (i--) {
                const c = this.#cards[i];
                c.homeVisual?.dispose();
                try {
                    c.releaseVideo?.();
                }
                catch { }
                if (c.jamosDock && typeof c.jamosDock.dispose === "function")
                    c.jamosDock.dispose();
            }
        }
        this.#cards.length = 0;
        this._aboutZenithMaskIndex = -1;
        this._aboutZenithCache = null;
        const disposedMats = new Set();
        const disposedMaps = new Set();
        const children = this.object3d.children;
        while (children.length > 0) {
            const child = children.pop();
            child.traverse((node) => {
                if (node.geometry && node.geometry !== this._sharedGeo)
                    node.geometry.dispose();
                const mat = node.material;
                if (mat) {
                    if (Array.isArray(mat)) {
                        const len = mat.length;
                        for (let k = 0; k < len; k++)
                            this.#disposeMaterial(mat[k], disposedMats, disposedMaps);
                    }
                    else {
                        this.#disposeMaterial(mat, disposedMats, disposedMaps);
                    }
                }
            });
        }
        const len = this.#items.length;
        for (let i = 0; i < len; i++) {
            this.#cards.push(this.#buildCard(i, this.#items[i]));
        }
        this._homeExitFeedback && this.object3d.add(this._homeExitFeedback.root);
    }
    #disposeMaterial(m, disposedMats, disposedMaps) {
        if (!m || disposedMats.has(m))
            return;
        disposedMats.add(m);
        if (m.map && m.map !== this._sharedBgTex && !disposedMaps.has(m.map)) {
            disposedMaps.add(m.map);
            m.map.dispose();
        }
        if (typeof m.dispose === "function")
            m.dispose();
    }
    #frameDims() { if (this._cFrameDims)
        return this._cFrameDims; return (this._cFrameDims = { fw: this.#opts.cardWidth * this.#opts.frameScaleX, fh: this.#frameHeight() }); }
    #syncZenithGlassFit() {
        if (!this.#isZenithCssWrapperMode())
            return;
        this.#syncZenithCssGlassForActiveCard();
    }
    #refreshSharedTexture() {
        const { fw, fh } = this.#frameDims();
        const canvas = drawRoundedCardTexture(fw, fh, this.#opts.cornerRadius, this.#opts.roundedCorners, this.#opts.cardColor, this.#opts.frameColor, this.#opts.glowColor, this.#opts.borderWidth, this.#opts.cardGlow, this.#opts.glowGain, this.#opts.fillAlpha, this.#opts.frameStrokeEnabled);
        if (!this._sharedBgTex) {
            this._sharedBgTex = new THREE.CanvasTexture(canvas);
            this._sharedBgTex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
            this._sharedBgTex.anisotropy = 2;
        }
        else {
            if (this._sharedBgTex.image.width !== canvas.width || this._sharedBgTex.image.height !== canvas.height) {
                this._sharedBgTex.dispose();
                this._sharedBgTex = new THREE.CanvasTexture(canvas);
                this._sharedBgTex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
                this._sharedBgTex.anisotropy = 2;
                for (const c of this.#cards) {
                    if (c.plane.material instanceof THREE.MeshBasicMaterial) {
                        c.plane.material.map = this._sharedBgTex;
                        c.plane.material.needsUpdate = true;
                    }
                }
            }
            else {
                this._sharedBgTex.image = canvas;
                this._sharedBgTex.needsUpdate = true;
            }
        }
    }
    // ---------------------------------------------------------------------------
    // "More" Projects Directory (Bento icon chooser)
    // ---------------------------------------------------------------------------
    #isMoreMenuCard(item) {
        if (!item)
            return false;
        if (String(item.section ?? "") !== "projects")
            return false;
        if (item.moreMenu === true)
            return true;
        const label = String(item.label ?? "").trim().toLowerCase();
        if (!label)
            return false;
        // Treat "More" (or variants like "More…", "More..." or "More Projects") as the special chooser card.
        if (label === "more")
            return true;
        if (label.startsWith("more"))
            return true;
        if (label.includes("more") && label.includes("project"))
            return true;
        return false;
    }
    #inferMoreKeyFromSrc(src) {
        const s = String(src ?? "").toLowerCase();
        if (s.includes("unity"))
            return "unity";
        if (s.includes("ux"))
            return "ux";
        if (s.includes("ui"))
            return "ux";
        if (s.includes("figma"))
            return "ux";
        if (s.includes("3d") || s.includes("model"))
            return "3d";
        if (s.includes("blender"))
            return "3d";
        if (s.includes("nomad"))
            return "3d";
        if (s.includes("curriculum") || s.includes("course") || s.includes("teach"))
            return "curriculum";
        if (s.includes("canva"))
            return "curriculum";
        return "more";
    }
    #labelForMoreKey(key) {
        switch (String(key ?? "").toLowerCase()) {
            case "unity": return "Unity";
            case "ux": return "UX";
            case "3d": return "3D modeling";
            case "curriculum": return "Curriculum design";
            default: return String(key ?? "Project");
        }
    }
    #getMoreMenuOptions(item) {
        const iconBase = String(this.#opts.projectsMoreMenuIconBaseUrl ?? "/projects_subdirs/_menu_icons")
            .replace(/\/+$/g, "");
        const resolveSrc = (src) => {
            const s = String(src ?? "").trim();
            if (!s)
                return "";
            if (/^https?:\/\//i.test(s))
                return s;
            if (s.startsWith("/"))
                return s;
            // If it already looks like a path but lacks a leading slash, normalize it.
            if (s.includes("/"))
                return "/" + s.replace(/^\/+/, "");
            // Otherwise treat it as a filename under iconBase.
            return `${iconBase}/${s}`;
        };
        const listRaw = (Array.isArray(item.moreMenuIcons) ? item.moreMenuIcons :
            (Array.isArray(item.techIcons) ? item.techIcons : []));
        const chosen = (Array.isArray(listRaw) ? listRaw.map((s) => resolveSrc(String(s))) : []).filter(Boolean);
        const fallback = [...MORE_CARD_ICON_URLS];
        // Ensure we always return up to 4 distinct entries.
        const finalSrcs = [];
        for (const s of chosen) {
            if (!finalSrcs.includes(s))
                finalSrcs.push(s);
            if (finalSrcs.length >= 4)
                break;
        }
        if (finalSrcs.length < 4) {
            for (const s of fallback) {
                if (!finalSrcs.includes(s))
                    finalSrcs.push(s);
                if (finalSrcs.length >= 4)
                    break;
            }
        }
        const opts = [];
        for (const src of finalSrcs) {
            const key = this.#inferMoreKeyFromSrc(src);
            const label = this.#labelForMoreKey(key);
            opts.push({ key, label, src });
        }
        return opts;
    }
    // ------------------------------------------------------------------------
    // Projects Subdirectory (from "More" menu)
    // - Default behavior: build 4 proxy cards per subdirectory until real assets are wired.
    // - Optional override: define `window.JAMOS_PROJECT_SUBDIRECTORIES` with real CardItem arrays.
    //
    // Example:
    // (window as any).JAMOS_PROJECT_SUBDIRECTORIES = {
    //  ux: [{ label:"UX Project 1", sub:"...", desc:"...", section:"projects", video:{src:"..."} }, ...],
    //  unity: [...],
    // };
    // ------------------------------------------------------------------------
    #normalizeSubdirKey(key) {
        const k = String(key ?? "").trim().toLowerCase();
        if (!k)
            return "";
        if (k === "3d" || k === "3d_modeling" || k === "3dmodeling" || k === "modeling3d" || k === "model")
            return "3d";
        if (k === "ux" || k === "ui" || k === "uiux")
            return "ux";
        if (k === "curriculum" || k === "curriculum_design" || k === "course" || k === "teaching")
            return "curriculum";
        if (k === "unity")
            return "unity";
        return k;
    }
    #labelForSubdirKey(key) {
        switch (this.#normalizeSubdirKey(key)) {
            case "unity": return "Unity";
            case "ux": return "UX";
            case "3d": return "3D modeling";
            case "curriculum": return "Curriculum design";
            default: return String(key ?? "Projects");
        }
    }
    #getRegistrySubdirItems(key) {
        try {
            if (typeof window === "undefined")
                return null;
            const reg = window.JAMOS_PROJECT_SUBDIRECTORIES;
            if (!reg || typeof reg !== "object")
                return null;
            const arr = reg[this.#normalizeSubdirKey(key)];
            if (!Array.isArray(arr))
                return null;
            const cleaned = [];
            for (const it of arr) {
                if (!it || typeof it !== "object")
                    continue;
                const label = String(it.label ?? "").trim();
                if (!label)
                    continue;
                cleaned.push({ ...it, section: "projects" });
            }
            return cleaned.length ? cleaned : null;
        }
        catch {
            return null;
        }
    }
    #buildProxySubdirItems(key, count = 4) {
        const k = this.#normalizeSubdirKey(key);
        const label = this.#labelForSubdirKey(k);
        // Icon for the left-side (skills) grouping; safe fallback.
        const baseIcons = String(this.#opts.techIconBaseUrl ?? "/tech_stack").replace(/\/+$/g, "");
        const iconByKey = {
            unity: `${baseIcons}/unity.png`,
            ux: `${baseIcons}/ux.png`,
            "3d": `${baseIcons}/3d_modeling.png`,
            curriculum: `${baseIcons}/curriculum_design.png`,
        };
        const leadIcon = iconByKey[k] ?? `${baseIcons}/unity.png`;
        // Ã¢Ëœâ€¦ Asset convention base: /projects_subdirs/<key>/<cardFolder>/<file>
        const assetBase = String(this.#opts.projectsSubdirAssetBaseUrl ?? "/projects_subdirs").replace(/\/+$/g, "");
        const dirBase = `${assetBase}/${k}`;
        // Fallback proxy video (always visible while real per-card videos are missing)
        const proxyVideoUrl = normalizeUrlOrFallback(this.#opts.projectsSubdirProxyVideoUrl, DEFAULT_PROJECTS_PROXY_VIDEO_URL);
        const videoNames = Array.isArray(this.#opts.projectsSubdirVideoFilenames)
            ? this.#opts.projectsSubdirVideoFilenames.map((s) => String(s))
            : ["video.mp4", "preview.mp4", "demo.mp4"];
        const docNames = Array.isArray(this.#opts.projectsSubdirDocFilenames)
            ? this.#opts.projectsSubdirDocFilenames.map((s) => String(s))
            : ["folder.txt", "folder.md", "folder.json"];
        const folderPatterns = Array.isArray(this.#opts.projectsSubdirCardFolderPatterns)
            ? this.#opts.projectsSubdirCardFolderPatterns.map((s) => String(s))
            : ["{n}", "proxy_{n}", "card_{n}"];
        const buildFoldersForN = (n) => {
            const out = [];
            for (const p of folderPatterns) {
                const name = p.replace(/\{n\}/g, String(n)).replace(/^\/+|\/+$/g, "");
                if (name)
                    out.push(name);
            }
            // Always include a simple numeric folder even if patterns were customized.
            if (!out.includes(String(n)))
                out.unshift(String(n));
            return Array.from(new Set(out));
        };
        const items = [];
        const total = Math.max(1, Math.floor(count));
        for (let n = 1; n <= total; n++) {
            const folderNames = buildFoldersForN(n);
            const videoCandidates = [];
            for (const folder of folderNames) {
                for (const f of videoNames) {
                    videoCandidates.push(`${dirBase}/${folder}/${f}`);
                }
            }
            const folderDocCandidates = [];
            for (const folder of folderNames) {
                for (const f of docNames) {
                    folderDocCandidates.push(`${dirBase}/${folder}/${f}`);
                }
            }
            // Default to first candidates; we will auto-correct at runtime if that file is missing.
            const defaultVideo = videoCandidates[0] ?? "";
            const defaultDoc = folderDocCandidates[0] ?? "";
            items.push({
                label: `${label} proxy ${n}`,
                sub: `Placeholder project card ${n} of ${total}`,
                desc: `Proxy placeholder until ${label} project assets are added. This card is a temporary stand-in.`,
                section: "projects",
                techIcons: [leadIcon],
                // Video is always present for proxy cards (global fallback), and can hot-swap to a real per-card video once it exists.
                video: proxyVideoUrl ? { src: proxyVideoUrl, loop: true, muted: true, autoplay: false } : (defaultVideo ? { src: defaultVideo, loop: true, muted: true, autoplay: false } : undefined),
                // Proxy metadata + asset candidates (safe to ignore elsewhere).
                subdirKey: k,
                proxy: true,
                proxyIndex: n,
                videoCandidates,
                folderDocCandidates,
                folderDocUrl: defaultDoc || null,
            });
        }
        return items;
    }
    enterProjectsSubdirectory(key) {
        const k = this.#normalizeSubdirKey(key);
        if (!k)
            return;
        // Prevent re-entry.
        if (this._projectsSubdirActive)
            return;
        // Only activate while the Projects rail is active AND we have a More card.
        const moreIndex = this.#items.findIndex((it) => this.#isMoreMenuCard(it));
        if (moreIndex < 0)
            return;
        // Snapshot current Projects list so we can restore later.
        this._projectsRootSnapshot = { raw: this._rawSourceItems, layout: this.layout, moreIndex };
        this._projectsSubdirKey = k;
        this._projectsSubdirActive = true;
        const fromRegistry = this.#getRegistrySubdirItems(k);
        const subItems = (fromRegistry && fromRegistry.length)
            ? (fromRegistry.length >= 4 ? fromRegistry.slice(0, fromRegistry.length) : fromRegistry.concat(this.#buildProxySubdirItems(k, 4 - fromRegistry.length)))
            : this.#buildProxySubdirItems(k, 4);
        // Ensure every subdir card has a visible placeholder video until a real one is provided.
        // (Registry-defined cards may omit `video` during early authoring; this prevents "blank" media planes.)
        const proxyVideoUrl = normalizeUrlOrFallback(this.#opts.projectsSubdirProxyVideoUrl, DEFAULT_PROJECTS_PROXY_VIDEO_URL);
        if (proxyVideoUrl) {
            for (let i = 0; i < subItems.length; i++) {
                const it = subItems[i];
                if (!it)
                    continue;
                const src = (it.video && typeof it.video.src === "string") ? it.video.src.trim() : "";
                if (!src) {
                    it.video = { src: proxyVideoUrl, loop: true, muted: true, autoplay: false };
                }
            }
        }
        // Force rail layout for deterministic agent sequencing.
        this.transitionTo(subItems, "rail");
        try {
            window.dispatchEvent(new CustomEvent("jamos:projects-subdir-entered", { detail: { key: k } }));
        }
        catch { }
    }
    exitProjectsSubdirectory({ restoreMoreIndex = true } = {}) {
        if (!this._projectsSubdirActive)
            return;
        const snap = this._projectsRootSnapshot;
        if (!snap) {
            this._projectsSubdirActive = false;
            this._projectsSubdirKey = null;
            return;
        }
        this.resetProjectsSubdirectory();
        // The destination collection owns its initial focus. Search can replace
        // this at route readiness, without a timer restoring the previous intent.
        this.transitionTo(snap.raw, snap.layout, restoreMoreIndex ? snap.moreIndex : 0);
        try {
            window.dispatchEvent(new CustomEvent("jamos:projects-subdir-exited", { detail: {} }));
        }
        catch { }
    }
    getActiveProjectsSubdirKey() {
        return this._projectsSubdirKey;
    }
    isProjectsSubdirActive() {
        return this._projectsSubdirActive;
    }
    // -------------------------------------------------------------------------
    // Depth-only occluder (border band)
    // Writes ONLY to depth (colorWrite=false) to prevent back-card transparency
    // artifacts without making the spotlight card look "opaque".
    // Enabled only for the spotlighted card in rail mode.
    // -------------------------------------------------------------------------
    #getDepthOccluderMaterial() {
        if (!this._depthOccMat) {
            const uniforms = {
                uSize: { value: new THREE.Vector2(1, 1) },
                uRadius: { value: 0.0 },
                uBorder: { value: 0.04 },
                uMode: { value: 1.0 }, // 0 = full, 1 = border-only
            };
            this._depthOccMat = new THREE.ShaderMaterial({
                uniforms,
                vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
                fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform vec2 uSize;
          uniform float uRadius;
          uniform float uBorder;
          uniform float uMode;

          float sdRoundRect(vec2 p, vec2 b, float r) {
            vec2 q = abs(p) - b;
            return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
          }

          void main() {
            vec2 halfSize = uSize * 0.5;
            float r = clamp(uRadius, 0.0, min(halfSize.x, halfSize.y));
            vec2 p = (vUv - 0.5) * uSize;

            // Outer rounded-rect test.
            float dOuter = sdRoundRect(p, halfSize - vec2(r), r);
            if (dOuter > 0.0) discard;

            // Border-only mode: discard the interior so glass can remain translucent.
            if (uMode > 0.5) {
              float b = clamp(uBorder, 0.0, min(halfSize.x, halfSize.y));
              vec2 halfIn = max(halfSize - vec2(b), vec2(0.0001));
              float rIn = clamp(r - b, 0.0, min(halfIn.x, halfIn.y));
              float dInner = sdRoundRect(p, halfIn - vec2(rIn), rIn);
              if (dInner < 0.0) discard;
            }

            // Force 0 alpha so even if a post-pass ignores colorWrite, this draws nothing.
            gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
          }
        `,
                depthWrite: true,
                depthTest: true,
                transparent: true,
                colorWrite: false,
                side: THREE.DoubleSide,
            });
            this._depthOccMat.toneMapped = false;
        }
        const { fw, fh } = this.#frameDims();
        this._depthOccSize.set(fw, fh);
        this._depthOccMat.uniforms.uSize.value.copy(this._depthOccSize);
        const rad = (this.#opts.roundedCorners ? (this.#opts.cornerRadius ?? 0) : 0);
        this._depthOccMat.uniforms.uRadius.value = Math.max(0, rad);
        // Use a slightly thicker band than the visible border to catch video/title bleed.
        const bw = Math.max(0.02, (this.#opts.borderWidth ?? 0.03) * 1.25);
        this._depthOccMat.uniforms.uBorder.value = bw;
        // 1 = border-only
        this._depthOccMat.uniforms.uMode.value = CARDRAIL_DEPTH_OCCLUDER_BORDER_ONLY ? 1.0 : 0.0;
        return this._depthOccMat;
    }
    #buildCard(i, item) {
        const group = new THREE.Group();
        group.name = `Card_${i}`;
        group.userData.label = item.label ?? item.name ?? "";
        this.object3d.add(group);
        if (!this._sharedBgTex)
            this.#refreshSharedTexture();
        const { fw, fh } = this.#frameDims();
        if (!this._sharedGeo) {
            this._sharedGeo = new THREE.PlaneGeometry(fw, fh);
        }
        // Depth-only occluder (border band). Invisible (colorWrite=false) but writes depth to
        // prevent back-card transparent elements (video/title) from painting over the spotlight card.
        // IMPORTANT: kept in border-only mode so the card can remain visually translucent.
        const depthOcc = new THREE.Mesh(this._sharedGeo, this.#getDepthOccluderMaterial());
        depthOcc.position.set(0, 0, -0.001);
        depthOcc.visible = false; // enabled only for the spotlight card in rail mode
        group.add(depthOcc);
        const plane = new THREE.Mesh(this._sharedGeo, new THREE.MeshBasicMaterial({ map: this._sharedBgTex, transparent: true, depthWrite: false, depthTest: true, opacity: 1 }));
        group.add(plane);
        plane.renderOrder = 0;
        this._hitObjects.push(plane);
        this._cardPanelHitObjects.push(plane);
        const maxLabelW = this.#opts.cardWidth * 0.86 * 512;
        const labelCanvas = drawTextTextureFit(item.label || "", this.#opts.textColor, this.#opts.glowColor, this.#opts.textGlow, this.#opts.glowGain, 128, maxLabelW, false, item.homeCardId ? "home" : "legacy");
        const labelTex = new THREE.CanvasTexture(labelCanvas);
        labelTex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
        labelTex.anisotropy = 2;
        labelTex.needsUpdate = true;
        const labelW = this.#opts.cardWidth * 0.82;
        const labelH = (labelCanvas.height / labelCanvas.width) * labelW;
        const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false });
        const label = new THREE.Mesh(new THREE.PlaneGeometry(labelW, labelH), labelMat);
        label.position.set(0, this.#labelTopY(), 0.02);
        label.renderOrder = 6;
        group.add(label);
        let sub;
        let subTex;
        let subBottomY = this.#labelTopY() - labelH * 0.5 - this.#opts.marginTitleToSub;
        if (item.sub) {
            const subCanvas = drawTextTextureFit(item.sub, this.#opts.subTextColor, this.#opts.glowColor, this.#opts.textGlow * 0.55, this.#opts.glowGain * 0.9, 88, maxLabelW * 0.9, true, item.homeCardId ? "home" : "legacy");
            subTex = new THREE.CanvasTexture(subCanvas);
            subTex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
            subTex.anisotropy = 2;
            subTex.needsUpdate = true;
            const subW = this.#opts.cardWidth * 0.76;
            const subH = (subCanvas.height / subCanvas.width) * subW;
            const subMat = new THREE.MeshBasicMaterial({ map: subTex, transparent: true, depthWrite: false });
            sub = new THREE.Mesh(new THREE.PlaneGeometry(subW, subH), subMat);
            const subY = (this.#labelTopY() - labelH * 0.5) - this.#opts.marginTitleToSub - subH * 0.5;
            sub.position.set(0, subY, 0.02);
            sub.renderOrder = 6;
            group.add(sub);
            subBottomY = subY - subH * 0.5;
        }
        let iconSprites;
        let iconTextures;
        const hasIcons = Array.isArray(item.techIcons) && item.techIcons.length > 0;
        let iconRowCenterY = subBottomY - this.#opts.marginSubToIcons;
        let iconH = this.#opts.techIconScaleX;
        if (hasIcons) {
            iconSprites = [];
            iconTextures = [];
            const desiredSize = this.#opts.techIconScaleX;
            const gap = this.#opts.techIconGap;
            const count = item.techIcons.length;
            const maxRowWidth = this.#opts.cardWidth * this.#opts.iconMaxWidthFrac;
            let size = desiredSize;
            const neededWidth = (count * size) + ((count - 1) * gap);
            if (neededWidth > maxRowWidth)
                size = (maxRowWidth - (count - 1) * gap) / count;
            iconH = size;
            const totalW = count * size + (count - 1) * gap;
            const xStart = -totalW * 0.5 + size * 0.5;
            iconRowCenterY = (subBottomY - this.#opts.marginSubToIcons) - size * 0.5;
            for (let k = 0; k < count; k++) {
                const fname = item.techIcons[k];
                const url = encodePath(this.#opts.techIconBaseUrl, fname);
                // Ã¢Ëœâ€¦ Safety: Don't let tech icon failures crash the card
                const tex = new THREE.TextureLoader().load(url, undefined, undefined, () => { });
                tex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
                tex.anisotropy = 2;
                const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
                const spr = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
                const x = xStart + k * (size + gap);
                spr.position.set(x, iconRowCenterY, 0.018);
                spr.renderOrder = 4;
                group.add(spr);
                iconSprites.push(spr);
                iconTextures.push(tex);
            }
        }
        const bh = this.#bottomHeaderHeight();
        const centerZoneBottom = (-this.#frameHeight() * 0.5) + bh + this.#opts.marginVideoToDesc;
        const centerTop = this.#labelTopY() - 0.12;
        const hasVideo = !!item.video?.src;
        const videoRole = resolveCardVideoRole(item);
        const videoControlsEligible = isProjectMediaCard(item);
        let mediaPlane;
        let moreMenu;
        let videoEl;
        let videoTex;
        let releaseVideo;
        if (hasVideo && (() => { try {
            return window.__JAMOS_FINALIZATION_SUPPRESS_VIDEO__ !== true;
        }
        catch {
            return true;
        } })()) {
            const vid = document.createElement("video");
            let videoReleased = false;
            const realDesiredSrc = String(item.video.src ?? "").trim();
            let desiredSrc = realDesiredSrc;
            let jamosProxySourceKind = 'real';
            try {
                const authority = window.__JAMOS_MEDIA_PROXY_AUTHORITY__;
                const resolved = authority?.resolveVideoSource?.({
                    realSrc: realDesiredSrc,
                    semanticMediaId: `cardrail:${i}:${String(item?.id ?? item.label ?? realDesiredSrc ?? 'video')}`,
                    context: 'cardrail',
                    surface: 'web',
                });
                if (resolved?.src) {
                    desiredSrc = String(resolved.src);
                    jamosProxySourceKind = String(resolved.sourceKind ?? 'real');
                }
            }
            catch { }
            const fallbackVideo = normalizeUrlOrFallback(this.#opts.projectsSubdirProxyVideoUrl, DEFAULT_PROJECTS_PROXY_VIDEO_URL);
            const subdirBase = String(this.#opts.projectsSubdirAssetBaseUrl ?? "/projects_subdirs").replace(/\/+$/g, "");
            const isLikelySubdir = item.proxy === true ||
                !!item.subdirKey ||
                (Array.isArray(item.videoCandidates) && item.videoCandidates.length > 0) ||
                (subdirBase && desiredSrc.includes(subdirBase + "/")) ||
                desiredSrc.includes("/projects_subdirs/");
            // For subdirectory placeholder cards, prefer the proxy fallback unless we already know the real asset exists.
            // MP03: only the browser presenter resolves a registered real asset.
            // Explicit proxy/no-media authority and unmapped assets retain their existing path.
            const hostedRoute = jamosProxySourceKind === 'real'
                ? findWebHostedVideoRoute(desiredSrc, isLikelySubdir ? item.videoCandidates : [])
                : null;
            let initialSrc = desiredSrc;
            if (!hostedRoute && isLikelySubdir && fallbackVideo) {
                const cached = desiredSrc ? URL_EXISTS_CACHE.get(desiredSrc) : undefined;
                const knownOk = !!(cached && cached.ok);
                const looksLikeSubdirPath = (subdirBase && desiredSrc.includes(subdirBase + "/")) || desiredSrc.includes("/projects_subdirs/");
                if (!desiredSrc || (looksLikeSubdirPath && !knownOk))
                    initialSrc = fallbackVideo;
            }
            // Keep CardItem in sync with what we actually load.
            try {
                if (!hostedRoute && item.video && !String(jamosProxySourceKind).startsWith('proxy-'))
                    item.video.src = initialSrc || desiredSrc;
            }
            catch { }
            if (hostedRoute) {
                bindWebHostedVideo(vid, hostedRoute);
            } else {
                const rootFirstVideo = resolveJamOSMediaUrlSync(initialSrc || desiredSrc, 'video', String(item?.label ?? item?.id ?? 'cardrail-video'));
                vid.src = rootFirstVideo.url || (initialSrc || desiredSrc);
                try {
                    vid.dataset.jamosRootFirstMediaCandidates = String(rootFirstVideo.candidates?.length ?? 0);
                    vid.dataset.jamosRootFirstInitialSrc = String(vid.src || '');
                    void resolveJamOSMediaUrlAsync(initialSrc || desiredSrc, 'video', String(item?.label ?? item?.id ?? 'cardrail-video')).then((resolved) => {
                        if (videoReleased)
                            return;
                        if (!resolved.verified || !resolved.url)
                            return;
                        if (vid.src === resolved.url || vid.currentSrc === resolved.url)
                            return;
                        const wasPaused = vid.paused;
                        try {
                            vid.pause();
                        }
                        catch { }
                        try {
                            vid.src = resolved.url;
                            vid.dataset.jamosRootFirstVerifiedSrc = resolved.url;
                            vid.load?.();
                        }
                        catch { }
                        if (!wasPaused) {
                            try {
                                void vid.play?.();
                            }
                            catch { }
                        }
                    });
                }
                catch { }
            }
            if (item.video.poster) {
                const rootFirstPoster = resolveJamOSMediaUrlSync(item.video.poster, 'boxart', String(item?.label ?? 'cardrail-poster'));
                vid.poster = rootFirstPoster.url || item.video.poster;
            }
            vid.loop = jamosProxySourceKind === 'proxy-entry' ? false : (item.video.loop ?? true);
            vid.muted = item.video.muted ?? true;
            vid.playsInline = true;
            vid.setAttribute("playsinline", "");
            vid.setAttribute("webkit-playsinline", "");
            vid.setAttribute("disablepictureinpicture", "");
            vid.setAttribute("disableremoteplayback", "");
            vid.autoplay = item.video.autoplay ?? false;
            try {
                vid.dataset.jamosRuntimeSourceKind = jamosProxySourceKind;
                vid.dataset.jamosRealVideoSrc = realDesiredSrc;
            }
            catch { }
            try {
                vid.dataset.jamosVideoRole = String(videoRole ?? "display-only-preview");
                vid.dataset.jamosProjectMediaControlsEligible = videoControlsEligible ? "true" : "false";
            }
            catch { }
            vid.preload = "metadata";
            vid.crossOrigin = "anonymous";
            const vtex = new THREE.VideoTexture(vid);
            vtex.minFilter = THREE.LinearFilter;
            vtex.magFilter = THREE.LinearFilter;
            vtex.wrapS = THREE.ClampToEdgeWrapping;
            vtex.wrapT = THREE.ClampToEdgeWrapping;
            vtex.generateMipmaps = false;
            vtex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
            const u = THREE.UniformsUtils.clone(RoundedVideoShader.uniforms);
            u.map.value = vtex;
            u.opacity.value = 1.0;
            u.radius.value = this.#opts.videoCornerRadius;
            const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: RoundedVideoShader.vertexShader, fragmentShader: RoundedVideoShader.fragmentShader, transparent: true, depthWrite: false, });
            const wDesired = this.#opts.cardWidth * this.#opts.videoScale;
            let hDesired = wDesired * (9 / 16);
            const wFinal = hDesired * (16 / 9);
            const yMidBand = (centerTop + centerZoneBottom) * 0.5;
            const yLifted = yMidBand + this.#opts.videoLift + this.#mobileProjectsBaseVideoLift(item);
            const minC = centerZoneBottom + hDesired * 0.5;
            const maxC = centerTop - hDesired * 0.5;
            const centerY = this.#clampInsideFrame(THREE.MathUtils.clamp(yLifted, minC, maxC), hDesired);
            mediaPlane = new THREE.Mesh(new THREE.PlaneGeometry(wFinal, hDesired), mat);
            mediaPlane.userData.jamosVideoRole = videoRole;
            mediaPlane.userData.jamosVideoCanMaximize = videoControlsEligible;
            mediaPlane.userData.jamosVideoControlsEligible = videoControlsEligible;
            mediaPlane.userData.jamosDisplayOnlyCardArtwork = videoRole === "display-only-preview";
            mediaPlane.userData.jamosHomeProjectsPreviewNavigationOnly = videoRole === "display-only-preview";
            mediaPlane.position.set(0, centerY, 0.015);
            mediaPlane.renderOrder = 1;
            group.add(mediaPlane);
            mediaPlane._stackCenterY = centerY;
            mediaPlane._stackH = hDesired;
            videoEl = vid;
            videoTex = vtex;
            const toAbs = (u0) => {
                try {
                    if (typeof window !== "undefined" && window.location)
                        return new URL(u0, window.location.href).href;
                }
                catch { }
                return String(u0 ?? "");
            };
            // If we started on the proxy, silently hot-swap to the real asset once it appears.
            if (!hostedRoute && isLikelySubdir && fallbackVideo && desiredSrc && (initialSrc === fallbackVideo)) {
                probeUrlExists(desiredSrc, 1200).then((ok) => {
                    if (videoReleased)
                        return;
                    if (!ok)
                        return;
                    const cNow = (this.#cards && this.#cards[i]) ? this.#cards[i] : null;
                    if (!cNow || cNow.videoEl !== vid)
                        return;
                    const curAbs = toAbs(String(vid.src ?? ""));
                    const fbAbs = toAbs(fallbackVideo);
                    if (curAbs !== fbAbs)
                        return;
                    try {
                        if (item.video && !String(jamosProxySourceKind).startsWith('proxy-'))
                            item.video.src = desiredSrc;
                    }
                    catch { }
                    try {
                        vid.pause();
                    }
                    catch { }
                    try {
                        vid.src = desiredSrc;
                    }
                    catch { }
                    try {
                        vid.load();
                    }
                    catch { }
                });
            }
            // If a subdirectory video fails to open (common during placeholder authoring), silently fall back to the proxy video.
            const onVideoError = () => {
                if (videoReleased)
                    return;
                if (recoverWebHostedVideo(vid))
                    return;
                const srcNow = String(vid.src || vid.currentSrc || item.video?.src || "").trim();
                const fallback = normalizeUrlOrFallback(this.#opts.projectsSubdirProxyVideoUrl, DEFAULT_PROJECTS_PROXY_VIDEO_URL);
                const isSubdir = item.proxy === true ||
                    String(item.section ?? '').toLowerCase() === 'projects' ||
                    !!item.subdirKey ||
                    (Array.isArray(item.videoCandidates) && item.videoCandidates.length > 0) ||
                    (subdirBase && srcNow.includes(subdirBase + "/")) ||
                    srcNow.includes("/projects_subdirs/");
                if (!isSubdir || !fallback) {
                    try {
                        console.warn("[CardRail] video error:", i, srcNow, vid.error);
                    }
                    catch { }
                    return;
                }
                if (toAbs(srcNow) === toAbs(fallback)) {
                    try {
                        console.warn("[CardRail] proxy video error:", i, srcNow, vid.error);
                    }
                    catch { }
                    return;
                }
                // Cache the failure to avoid thrashing.
                try {
                    const now = (typeof performance !== "undefined" ? performance.now() : Date.now());
                    URL_EXISTS_CACHE.set(srcNow, { ok: false, t: now });
                }
                catch { }
                // Swap to proxy fallback (silent).
                try {
                    if (item.video && !String(jamosProxySourceKind).startsWith('proxy-'))
                        item.video.src = fallback;
                }
                catch { }
                try {
                    vid.pause();
                }
                catch { }
                try {
                    vid.src = fallback;
                }
                catch { }
                try {
                    vid.load();
                }
                catch { }
                // Ensure media plane isn't hidden by stale opacity.
                try {
                    const uu = mediaPlane?.material?.uniforms;
                    if (uu && uu.opacity)
                        uu.opacity.value = 1.0;
                }
                catch { }
            };
            vid.addEventListener("error", onVideoError);
            releaseVideo = () => {
                if (videoReleased)
                    return;
                videoReleased = true;
                releaseWebHostedVideo(vid);
                try {
                    vid.removeEventListener("error", onVideoError);
                }
                catch { }
                try {
                    vid.onpause = null;
                    vid.onplay = null;
                    vid.onended = null;
                }
                catch { }
                try {
                    vid.pause();
                }
                catch { }
                try {
                    vid.muted = true;
                }
                catch { }
                try {
                    vid.removeAttribute("src");
                }
                catch { }
                try {
                    vid.load();
                }
                catch { }
            };
        }
        // "More" projects directory: 4-icon bento chooser (no video)
        if (!hasVideo && this.#isMoreMenuCard(item)) {
            const opts = this.#getMoreMenuOptions(item);
            const wDesired = this.#opts.cardWidth * this.#opts.videoScale;
            let hDesired = wDesired; // square bento
            const yMidBand = (centerTop + centerZoneBottom) * 0.5;
            const yLifted = yMidBand + this.#opts.videoLift;
            const minC = centerZoneBottom + hDesired * 0.5;
            const maxC = centerTop - hDesired * 0.5;
            const centerY = this.#clampInsideFrame(THREE.MathUtils.clamp(yLifted, minC, maxC), hDesired);
            const menuGroup = new THREE.Group();
            menuGroup.name = "MoreMenu";
            menuGroup.position.set(0, centerY, 0.016);
            menuGroup.renderOrder = 3;
            group.add(menuGroup);
            // Spacing tuned for readability + reliable clicking.
            // Manual horizontal + vertical controls (so bloom/blur doesn't "feel" like overlap).
            const padX = wDesired * (this.#opts.moreMenuPadXRel ?? 0.12); // left/right padding
            const padY = wDesired * (this.#opts.moreMenuPadYRel ?? 0.14); // top/bottom padding
            const gapX = wDesired * (this.#opts.moreMenuGapXRel ?? 0.22); // horizontal spacing
            const gapY = wDesired * (this.#opts.moreMenuGapYRel ?? 0.28); // vertical spacing
            // Compute available cell sizes per axis
            const cellW = Math.max(0.01, (wDesired - padX * 2 - gapX) * 0.5);
            const cellH = Math.max(0.01, (wDesired - padY * 2 - gapY) * 0.5);
            // Use square icons, clamped by the tighter axis
            const cell = Math.max(0.01, Math.min(cellW, cellH));
            const halfX = (cell + gapX) * 0.5;
            const halfY = (cell + gapY) * 0.5;
            const baseBlur = (this.#opts.moreMenuBaseBlur ?? 0.010);
            const options = [];
            const positions = [
                [-halfX + cell * 0.5, +halfY - cell * 0.5], // TL
                [+halfX - cell * 0.5, +halfY - cell * 0.5], // TR
                [-halfX + cell * 0.5, -halfY + cell * 0.5], // BL
                [+halfX - cell * 0.5, -halfY + cell * 0.5], // BR
            ];
            for (let k = 0; k < Math.min(4, opts.length); k++) {
                const oopt = opts[k];
                const tex = loadTextureCached(oopt.src);
                tex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
                tex.minFilter = THREE.LinearFilter;
                tex.magFilter = THREE.LinearFilter;
                tex.generateMipmaps = false;
                const uBlur = THREE.UniformsUtils.clone(RoundedIconShader.uniforms);
                uBlur.map.value = tex;
                uBlur.opacity.value = 0.0;
                uBlur.cornerRadius.value = 0.20;
                uBlur.blurRadius.value = baseBlur;
                const uSharp = THREE.UniformsUtils.clone(RoundedIconShader.uniforms);
                uSharp.map.value = tex;
                uSharp.opacity.value = 0.0;
                uSharp.cornerRadius.value = 0.20;
                uSharp.blurRadius.value = 0.0;
                const blurMat = new THREE.ShaderMaterial({
                    uniforms: uBlur,
                    vertexShader: RoundedIconShader.vertexShader,
                    fragmentShader: RoundedIconShader.fragmentShader,
                    transparent: true,
                    depthWrite: false,
                });
                const sharpMat = new THREE.ShaderMaterial({
                    uniforms: uSharp,
                    vertexShader: RoundedIconShader.vertexShader,
                    fragmentShader: RoundedIconShader.fragmentShader,
                    transparent: true,
                    depthWrite: false,
                });
                const geo = new THREE.PlaneGeometry(cell, cell);
                const blurMesh = new THREE.Mesh(geo, blurMat);
                const sharpMesh = new THREE.Mesh(geo.clone(), sharpMat);
                // Hover glow (behind icon)
                const glowGeo = new THREE.PlaneGeometry(cell * 1.35, cell * 1.35);
                const glowMat = new THREE.MeshBasicMaterial({
                    map: getMoreMenuGlowTexture(),
                    transparent: true,
                    opacity: 0.0,
                    depthWrite: false,
                    blending: THREE.AdditiveBlending,
                    color: new THREE.Color("#00E6FF"),
                });
                const glowMesh = new THREE.Mesh(glowGeo, glowMat);
                const [px, py] = positions[k];
                // Optional per-slot nudges (TL, TR, BL, BR) to artist-tweak individual icons.
                const nudgeArr = this.#opts.moreMenuIconNudgeBySlot;
                const nx = (Array.isArray(nudgeArr) && nudgeArr[k] && Array.isArray(nudgeArr[k])) ? (Number(nudgeArr[k][0]) || 0) : 0;
                const ny = (Array.isArray(nudgeArr) && nudgeArr[k] && Array.isArray(nudgeArr[k])) ? (Number(nudgeArr[k][1]) || 0) : 0;
                glowMesh.position.set(px + nx, py + ny, -0.001);
                blurMesh.position.set(px + nx, py + ny, 0.0);
                sharpMesh.position.set(px + nx, py + ny, 0.001);
                // Optional per-icon scale controls:
                // - slot scale: [TL, TR, BL, BR]
                // - key scale: { unity, ux, "3d", curriculum }
                const slotScaleArr = this.#opts.moreMenuIconScaleBySlot;
                const slotScale = Array.isArray(slotScaleArr) ? (Number(slotScaleArr[k]) || 1) : 1;
                const keyScaleMap = this.#opts.moreMenuIconScaleByKey;
                const keyScale = (keyScaleMap && typeof keyScaleMap === "object") ? (Number(keyScaleMap[oopt.key]) || 1) : 1;
                const finalScale = THREE.MathUtils.clamp(slotScale * keyScale, 0.25, 2.5);
                glowMesh.scale.setScalar(finalScale);
                blurMesh.scale.setScalar(finalScale);
                sharpMesh.scale.setScalar(finalScale);
                glowMesh.renderOrder = 2;
                blurMesh.renderOrder = 3;
                sharpMesh.renderOrder = 4;
                // Hit metadata (both layers)
                const ud = { _cardIndex: i, _moreMenuKey: oopt.key, _moreMenuLabel: oopt.label };
                blurMesh.userData = { ...blurMesh.userData, ...ud };
                sharpMesh.userData = { ...sharpMesh.userData, ...ud };
                // Allow raycasting selection via CardRail.pick()
                this._hitObjects.push(blurMesh);
                this._hitObjects.push(sharpMesh);
                menuGroup.add(glowMesh);
                menuGroup.add(blurMesh);
                menuGroup.add(sharpMesh);
                options.push({ key: oopt.key, label: oopt.label, src: oopt.src, blurMat, sharpMat, blurMesh, sharpMesh, glowMat, glowMesh, baseScale: finalScale, localX: (px + nx), localY: (py + ny) });
            }
            // Shared tooltip (typewriter) shown above hovered submenu icon
            const tipCanvas = document.createElement("canvas");
            tipCanvas.width = 768;
            tipCanvas.height = 192;
            const tipCtx = tipCanvas.getContext("2d", { alpha: true });
            const tipTex = new THREE.CanvasTexture(tipCanvas);
            tipTex.minFilter = THREE.LinearFilter;
            tipTex.magFilter = THREE.LinearFilter;
            tipTex.generateMipmaps = false;
            tipTex.needsUpdate = true;
            const tipMat = new THREE.MeshBasicMaterial({
                map: tipTex,
                transparent: true,
                opacity: 0.0,
                depthWrite: false,
            });
            // Size relative to icon cell (wide pill)
            const tipW = cell * 2.45;
            const tipH = cell * 0.62;
            const tipMesh = new THREE.Mesh(new THREE.PlaneGeometry(tipW, tipH), tipMat);
            tipMesh.position.set(0, 0, 0.006);
            tipMesh.visible = false;
            tipMesh.renderOrder = 6;
            menuGroup.add(tipMesh);
            moreMenu = {
                group: menuGroup,
                options,
                progress: 0.0,
                baseBlur,
                hoverKey: null,
                hoverLabel: null,
                hoverCardIndex: -1,
                hoverT: 0.0,
                tooltipMesh: tipMesh,
                tooltipTex: tipTex,
                tooltipCanvas: tipCanvas,
                tooltipCtx: tipCtx,
                tooltipLastCount: -1,
                iconCell: cell,
                tooltipHeight: tipH,
            };
            // Start hidden; will animate in when focused.
            menuGroup.visible = false;
        }
        const hasDesc = !!item.desc;
        let descSprite;
        let descTex;
        let descBg;
        // Ã¢Ëœâ€¦ OPTIMIZATION: DOCK & FOLDER ARE NOT CREATED HERE ANYMORE
        // They are created in #ensureDetailedAssets when needed.
        if (hasDesc) {
            const textWidthPx = Math.floor(this.#opts.cardWidth * 0.90 * 512);
            const linePx = 64;
            const startCanvas = drawParagraphClamp3("", this.#opts.subTextColor, this.#opts.glowColor, this.#opts.textGlow * 0.45, this.#opts.glowGain * 0.9, textWidthPx, linePx);
            descTex = new THREE.CanvasTexture(startCanvas);
            descTex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
            descTex.anisotropy = 2;
            descTex.needsUpdate = true;
            const wText = this.#opts.cardWidth * 0.90;
            let hText = (startCanvas.height / startCanvas.width) * wText;
            const maxH = Math.max(0.10, this.#bottomHeaderHeight() - this.#opts.bottomHeaderPad * 2);
            if (hText > maxH)
                hText = maxH;
            const mat = new THREE.MeshBasicMaterial({ map: descTex, transparent: true, depthWrite: false });
            descSprite = new THREE.Mesh(new THREE.PlaneGeometry(wText, hText), mat);
            descSprite.position.set(0, this.#bottomHeaderCenterY(), 0.02);
            descSprite.renderOrder = 5;
            group.add(descSprite);
            const bgTex = new THREE.CanvasTexture(drawBackdropTexture(0.5));
            bgTex.colorSpace = THREE.SRGBColorSpace;
            const bgMat = new THREE.MeshBasicMaterial({ map: bgTex, transparent: true, opacity: 0, depthWrite: false });
            const lineCount = parseInt(startCanvas.dataset.lineCount || "1", 10);
            const visibleTextHeight = (lineCount * (linePx + 8)) + 80;
            const pixelRatio = visibleTextHeight / startCanvas.height;
            const worldHeight = hText * pixelRatio;
            const backingWidth = wText + 0.1;
            const bgHeight = worldHeight + 0.1;
            descBg = new THREE.Mesh(new THREE.PlaneGeometry(backingWidth, bgHeight), bgMat);
            descBg.position.set(0, this.#bottomHeaderCenterY(), 0.019);
            descBg.renderOrder = 3;
            group.add(descBg);
            // A11Y: Tag for description region detection
            descBg.userData = { isDescBg: true, cardIndex: i, _cardIndex: i };
        }
        // Tag all interactive meshes with _cardIndex for zenith interaction filtering
        group.userData = { ...(group.userData || {}), _cardIndex: i };
        plane.userData = { ...(plane.userData || {}), _cardIndex: i };
        if (label)
            label.userData = { ...(label.userData || {}), _cardIndex: i };
        if (sub)
            sub.userData = { ...(sub.userData || {}), _cardIndex: i };
        if (mediaPlane)
            mediaPlane.userData = { ...(mediaPlane.userData || {}), _cardIndex: i };
        if (descSprite)
            descSprite.userData = { ...(descSprite.userData || {}), _cardIndex: i };
        if (iconSprites) {
            for (const spr of iconSprites)
                spr.userData = { ...(spr.userData || {}), _cardIndex: i };
        }
        // Allow card picking through the real interactive layers too, not only the base plane.
        if (label)
            this._hitObjects.push(label);
        if (sub)
            this._hitObjects.push(sub);
        // Display-only previews are rendered as card artwork. They deliberately do
        // not enter generic or project-media hit collections; the card panel behind
        // them remains the sole Home interaction target.
        if (mediaPlane && videoControlsEligible)
            this._hitObjects.push(mediaPlane);
        if (descBg)
            this._hitObjects.push(descBg);
        if (descSprite)
            this._hitObjects.push(descSprite);
        if (iconSprites) {
            for (const spr of iconSprites)
                this._hitObjects.push(spr);
        }
        const homeVisual = item.homeCardId ? new HomeCardGraphicSlot(item.homeCardId, group, mediaPlane) : null;
        homeVisual && (homeVisual.originalVideo = videoEl);
        return {
            homeVisual,
            group, plane, depthOccluder: depthOcc, cardTex: this._sharedBgTex, label, sub, labelTex, subTex,
            mediaPlane, videoEl, videoTex, releaseVideo, descSprite, descTex, descBg,
            moreMenu,
            // JamosDock & JamOSFolder are undefined initially to save load time
            dockIconSuppressed: false,
            dockIconSize: 0.12,
            docFolderOffsetX: 0,
            docFolderOffsetY: 0.12 * 0.22,
            docFolderOffsetZ: 0.055,
            activeDockFactor: 0.0,
            folderOpenFactor: 0.0,
            iconSprites, iconTextures, labelH, subH: sub?.geometry.parameters.height, iconH,
            videoH: (mediaPlane ? mediaPlane.geometry.parameters.height : undefined),
            typeProg: 0, typeRate: 32, lastTypeRedraw: 0, lastTypeChars: -1, lastDescLayoutSig: null,
            reverseDockOffsetY: 0,
            reverseDescScaleY: 1,
            reverseDescTextScaleY: 1,
            reverseTypeProgOverride: null,
        };
    }
    // Ã¢Ëœâ€¦ NEW: JUST-IN-TIME ASSET LOADING
    // Only builds heavy 3D assets when the card is close to view.
    #ensureDetailedAssets(i) {
        const c = this.#cards[i];
        const item = this.#items[i];
        // If already built or not needed, return
        if (c.jamosDock || !c.descBg || item.section !== 'projects' || this.#isMoreMenuCard(item))
            return;
        // Calculate sizes (logic derived from #buildCard)
        const wText = this.#opts.cardWidth * 0.90;
        const backingWidth = wText + 0.1;
        const dockHeight = 0.08;
        const hText = (c.descSprite?.geometry.parameters.height || 0.1);
        const textTopEdge = this.#bottomHeaderCenterY() + (hText / 2);
        const gapAboveText = 0.02;
        const dockY = textTopEdge + gapAboveText + (dockHeight / 2);
        // 1. Create Dock
        c.jamosDock = createAndAttachJamosDock(c.group, {
            parentWidth: backingWidth, widthScale: 1.0, collapsedWidthScale: 0.20,
            dockHeight: dockHeight, positionY: dockY,
            radius: 0.09, cardIndex: i,
            leftIcons: Array.isArray(item.leftIcons) ? item.leftIcons : [],
            rightIcons: Array.isArray(item.rightIcons) ? item.rightIcons : [],
        });
        // Apply initial visual state (config type is strict; set material props after creation).
        try {
            const mtl = c.jamosDock.material;
            const applyOne = (mm) => {
                if (!mm)
                    return;
                if (typeof mm.transparent === "boolean")
                    mm.transparent = true;
                if ("opacity" in mm)
                    mm.opacity = 0.0;
                if (mm.color && typeof mm.color.set === "function")
                    mm.color.set(0xFFFFFF);
                if ("depthWrite" in mm)
                    mm.depthWrite = false;
            };
            if (Array.isArray(mtl)) {
                for (const mm of mtl)
                    applyOne(mm);
            }
            else
                applyOne(mtl);
        }
        catch { }
        c.jamosDock.renderOrder = 30;
        c.jamosDock.position.z = 0.05;
        c.jamosDock.userData._cardIndex = i;
        this._dockHitObjects.push(c.jamosDock);
        // 2. Create Icon
        // Ã¢Ëœâ€¦ Safety: Folder icon is optional, don't crash if missing
        const folderTex = loadTextureCached(new URL("../doc_icons/folder_icon.png", import.meta.url).href);
        const iconSize = 0.12;
        const iconMat = new THREE.MeshBasicMaterial({ map: folderTex, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
        c.dockIcon = new THREE.Mesh(new THREE.PlaneGeometry(iconSize, iconSize), iconMat);
        c.dockIcon.renderOrder = 31;
        c.dockIcon.position.set(0, dockY, 0.03);
        c.group.add(c.dockIcon);
        c.dockIcon.userData._cardIndex = i;
        this._dockHitObjects.push(c.dockIcon);
        // 3. Create 3D Folder
        c.docFolder = new JamOSFolder({
            circuitMapUrl: new URL("../ui_textures/folder_circut_texture.png", import.meta.url).href, blendMode: "glass", opacity: 0.35
        });
        c.docFolder.setProjectProfile(item.label);
        c.__projectTechPhase = "closed";
        c.docFolder.addEventListener("jamos_folder_state", ({detail}) => {
            c.__projectTechPhase = detail.state;
            this.#retargetProjectTechIcons(c);
        });
        this.#retargetProjectTechIcons(c);
        // Ensure folder screens ALWAYS draw above card layers (works with CardRail's renderOrder scheme).
        try {
            c.docFolder.userData.__jamosFolderRenderBase = 12000;
        }
        catch { }
        // If this card has a resolved folder doc URL (proxy or real), expose it on the folder instance.
        try {
            const url = item.folderDocUrl;
            if (url)
                c.docFolder.userData.folderDocUrl = url;
        }
        catch { }
        try {
            const url = item.folderDocUrl;
            if (url && typeof c.docFolder.setDocumentUrl === "function")
                c.docFolder.setDocumentUrl(url);
        }
        catch { }
        c.docFolder.visible = false;
        c.docFolder.renderOrder = 40;
        c.docFolder.position.copy(c.dockIcon.position);
        c.docFolder.position.x += c.docFolderOffsetX || 0;
        c.docFolder.position.y += c.docFolderOffsetY || 0;
        c.docFolder.position.z += c.docFolderOffsetZ || 0;
        const startScale = iconSize / 2;
        c.docFolder.scale.setScalar(startScale);
        this.#handheldProjectSurface() === "mobile-landscape" && c.docFolder.setCardPresentationScale(startScale);
        c.docFolder.onOpenStart = () => {
            if (this.#cards[i])
                this.#cards[i].dockIconSuppressed = true;
            if (c.dockIcon)
                c.dockIcon.visible = false;
            if (c.docFolder)
                c.docFolder.visible = true;
            // Ensure the 3D folder visually overlays the card's own 3D layers while open.
            // (This is separate from DOM A11Y overlays; this only affects WebGL render ordering.)
            try {
                c.plane.renderOrder = -10;
                c.label.renderOrder = -9;
                if (c.sub)
                    c.sub.renderOrder = -9;
                if (c.mediaPlane)
                    c.mediaPlane.renderOrder = -8;
                if (c.descBg)
                    c.descBg.renderOrder = -8;
                if (c.descSprite)
                    c.descSprite.renderOrder = -8;
            }
            catch { }
        };
        c.docFolder.onCloseComplete = () => {
            if (this.#cards[i])
                this.#cards[i].dockIconSuppressed = false;
            if (c.dockIcon)
                c.dockIcon.visible = true;
            if (c.docFolder)
                c.docFolder.visible = false;
            // Restore the deterministic overlay stack when the folder closes.
            // Never collapse multiple transparent layers onto the same renderOrder.
            try {
                c.plane.renderOrder = 0;
                if (c.mediaPlane)
                    c.mediaPlane.renderOrder = 1;
                if (c.descBg)
                    c.descBg.renderOrder = 3;
                if (c.iconSprites) {
                    for (const spr of c.iconSprites)
                        spr.renderOrder = 4;
                }
                if (c.descSprite)
                    c.descSprite.renderOrder = 5;
                c.label.renderOrder = 6;
                if (c.sub)
                    c.sub.renderOrder = 6;
                if (c.jamosDock)
                    c.jamosDock.renderOrder = 30;
                if (c.dockIcon)
                    c.dockIcon.renderOrder = 31;
                if (c.docFolder)
                    c.docFolder.renderOrder = 40;
            }
            catch { }
        };
        c.group.add(c.docFolder);
        c.docFolder.userData._cardIndex = i;
        this._dockHitObjects.push(c.docFolder);
    }
    // #endregion
    #handheldProjectSurface() {
        return this._runtimeMode === "web" && this.#projectOverlayViewportKind() === "mobile"
            ? (this._portraitProfile ? "mobile-portrait" : "mobile-landscape") : "native";
    }
    #retargetProjectTechIcons(c) {
        switch (c.__projectTechPhase == null || !c.iconSprites?.length) { case true: return; }
        const surface = this.#handheldProjectSurface();
        switch (surface === "native" && c.__projectTechTransition == null) { case true: return; }
        const state = c.__projectTechTransition ??= {opacity: {value: 1}, blur: {value: 0}, target: 1};
        switch (state.target === 1 && state.opacity.value === 1 && surface !== "mobile-landscape") { case true: return; }
        c.iconSprites.forEach(spr => {
            switch (spr.userData.projectTechBlur === state) { case true: return; }
            installProjectIconBlur(spr.material, state);
            spr.userData.projectTechBlur = state;
        });
        state.target = resolveProjectTechIconOpacity(surface, c.__projectTechPhase);
    }
    #advanceProjectTechIcons(c, dt) {
        const state = c.__projectTechTransition;
        switch (state == null || state.opacity.value === state.target) { case true: return; }
        const next = damp(state.opacity.value, state.target, 14, dt);
        state.opacity.value = Math.abs(next - state.target) < .001 ? state.target : next;
        state.blur.value = (1 - state.opacity.value) * .045;
    }
    #projectLandscapeBounds(c, frameY = 1) {
        const {fw, fh} = this.#frameDims();
        const uv = this._a11yCardInnerFillUvAndCornerRel().uvRect, outer = this.getCardFrameUvRect();
        const border = fh * (uv.v0 - outer.v0);
        const camera = window.__JAMOS_CAMERA__;
        const local = this._tmpProjectCameraLocal.set(0, 0, 5);
        camera && c.group.worldToLocal(camera.getWorldPosition(local));
        // The open folder's closest surface is its .08-local-unit A11Y
        // outline plus the panel depth. Keep the original .25 envelope
        // while unfolding, and tighten it smoothly to the measured open
        // envelope (including a pad) as the existing animation settles.
        const depthScale = Math.max(this.#opts.cardWidth * .22, c.docFolder?.scale.x ?? 0);
        const openFrontZ = (c.jamosDock?.position.z ?? .045) + (c.docFolderOffsetZ ?? .055)
            + .02 + .10 * depthScale + .012;
        const frontZ = Math.max(openFrontZ, THREE.MathUtils.lerp(.25, .21, c.folderOpenFactor));
        return resolveProjectFrontBounds({left: fw * (uv.u0 - .5), right: fw * (uv.u1 - .5),
            top: fh * (outer.v1 - .5) * frameY - border, bottom: fh * (outer.v0 - .5) * frameY + border,
            cameraX: local.x, cameraY: local.y, cameraZ: local.z, frontZ,
            margin: THREE.MathUtils.lerp(.04, .025, c.folderOpenFactor)});
    }
    #applyLandscapeFolderTypography(c, scale, aspectY = 1) {
        const camera = window.__JAMOS_CAMERA__;
        const width = window.__JAMOS_CANVAS__?.clientWidth ?? window.innerWidth;
        const local = this._tmpProjectCameraLocal.set(0, 0, 5);
        camera && c.group.worldToLocal(camera.getWorldPosition(local));
        const pixels = 4.85 * scale * width * (camera?.projectionMatrix.elements[0] ?? 1)
            / (2 * Math.max(.1, local.z - c.docFolder.position.z));
        c.docFolder.screen?.setHandheldTypography(pixels, aspectY, "landscape");
    }
    #refreshPanels() { this.#invalidateFrameCaches(); this.#refreshSharedTexture(); this.#syncZenithGlassFit(); }
    #refreshText() {
        for (let i = 0; i < this.#cards.length; i++) {
            const item = this.#items[i];
            const c = this.#cards[i];
            const maxLabelW = this.#opts.cardWidth * 0.86 * 512;
            const labelCanvas = drawTextTextureFit(item.label || "", this.#opts.textColor, this.#opts.glowColor, this.#opts.textGlow, this.#opts.glowGain, 128, maxLabelW, false, item.homeCardId ? "home" : "legacy");
            if (c.labelTex.image.width !== labelCanvas.width || c.labelTex.image.height !== labelCanvas.height) {
                c.labelTex.dispose();
                c.labelTex = new THREE.CanvasTexture(labelCanvas);
                c.labelTex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
                c.labelTex.anisotropy = 2;
                c.label.material.map = c.labelTex;
                c.label.material.needsUpdate = true;
            }
            else {
                c.labelTex.image = labelCanvas;
                c.labelTex.needsUpdate = true;
            }
            const lw = this.#opts.cardWidth * 0.82;
            const lh = (labelCanvas.height / labelCanvas.width) * lw;
            c.label.scale.set(1, 1, 1);
            c.label.geometry.dispose();
            c.label.geometry = new THREE.PlaneGeometry(lw, lh);
            if (item.sub && c.sub && c.subTex) {
                const subCanvas = drawTextTextureFit(item.sub, this.#opts.subTextColor, this.#opts.glowColor, this.#opts.textGlow * 0.55, this.#opts.glowGain * 0.9, 88, maxLabelW * 0.9, true, item.homeCardId ? "home" : "legacy");
                if (c.subTex.image.width !== subCanvas.width || c.subTex.image.height !== subCanvas.height) {
                    c.subTex.dispose();
                    c.subTex = new THREE.CanvasTexture(subCanvas);
                    c.subTex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
                    c.subTex.anisotropy = 2;
                    c.sub.material.map = c.subTex;
                    c.sub.material.needsUpdate = true;
                }
                else {
                    c.subTex.image = subCanvas;
                    c.subTex.needsUpdate = true;
                }
                const sw = this.#opts.cardWidth * 0.76;
                const sh = (subCanvas.height / subCanvas.width) * sw;
                c.sub.geometry.dispose();
                c.sub.geometry = new THREE.PlaneGeometry(sw, sh);
            }
        }
    }
    // ---------------------------------------------------------------------------
    // Proxy subdirectory asset resolution (Video + Folder Doc)
    // - Probes for first existing file in the candidate list.
    // - Updates live video elements when already created.
    // - Exposes folderDocUrl via CardItem + folder.userData + global event.
    // ---------------------------------------------------------------------------
    #resolveProxyAssetsIfNeeded(cardIndex) {
        const item = this.#items[cardIndex];
        if (!item || item.proxy !== true)
            return;
        const now = (typeof performance !== "undefined" ? performance.now() : Date.now());
        const nextAt = (typeof item.__proxyNextProbeAt === "number" ? item.__proxyNextProbeAt : 0);
        if (now < nextAt)
            return;
        if (item.__proxyProbeInFlight)
            return;
        item.__proxyProbeInFlight = true;
        const retryMs = Math.max(1000, this.#opts.projectsSubdirMissingRetryMs ?? 5000);
        (async () => {
            try {
                const c = this.#cards[cardIndex];
                // -----------------------------
                // 1) Resolve video
                // -----------------------------
                const fallbackVideo = normalizeUrlOrFallback(this.#opts.projectsSubdirProxyVideoUrl, DEFAULT_PROJECTS_PROXY_VIDEO_URL);
                const candidatesV = Array.isArray(item.videoCandidates) ? item.videoCandidates : [];
                // A healthy hosted/local binding already owns this video. Do not let
                // the legacy asynchronous proxy probe replace it or mutate its identity.
                let hasRealVideo = hasActiveWebHostedVideoBinding(c?.videoEl);
                if (!hasRealVideo && candidatesV.length) {
                    const found = await resolveFirstExisting(candidatesV, 1200);
                    if (found) {
                        hasRealVideo = true;
                        // Update item + live element if present
                        if (!item.video)
                            item.video = { src: found, loop: true, muted: true, autoplay: false };
                        else
                            item.video.src = found;
                        if (c?.videoEl) {
                            const el = c.videoEl;
                            if (String(el.src ?? "") !== String(found)) {
                                try {
                                    el.pause();
                                }
                                catch { }
                                try {
                                    el.src = found;
                                }
                                catch { }
                                try {
                                    el.load();
                                }
                                catch { }
                            }
                            // Ensure media is visible.
                            try {
                                const u = c.mediaPlane?.material?.uniforms;
                                if (u && u.opacity)
                                    u.opacity.value = 1.0;
                            }
                            catch { }
                        }
                    }
                }
                // If no real per-card video exists yet, ALWAYS show the proxy fallback.
                if (!hasRealVideo && fallbackVideo) {
                    if (!item.video)
                        item.video = { src: fallbackVideo, loop: true, muted: true, autoplay: false };
                    else
                        item.video.src = fallbackVideo;
                    if (c?.videoEl) {
                        const el = c.videoEl;
                        if (String(el.src ?? "") !== String(fallbackVideo)) {
                            try {
                                el.pause();
                            }
                            catch { }
                            try {
                                el.src = fallbackVideo;
                            }
                            catch { }
                            try {
                                el.load();
                            }
                            catch { }
                        }
                    }
                    // Ensure media plane isn't hidden.
                    try {
                        const u = c.mediaPlane?.material?.uniforms;
                        if (u && u.opacity)
                            u.opacity.value = 1.0;
                    }
                    catch { }
                }
                // -----------------------------
                // 2) Resolve folder doc URL
                // -----------------------------
                const candidatesD = Array.isArray(item.folderDocCandidates) ? item.folderDocCandidates : [];
                let hasRealDoc = false;
                if (candidatesD.length) {
                    const foundDoc = await resolveFirstExisting(candidatesD, 1200);
                    if (foundDoc) {
                        hasRealDoc = true;
                        item.folderDocUrl = foundDoc;
                        // Expose on card group and on folder instance if available.
                        try {
                            (this.#cards[cardIndex]?.group).userData.folderDocUrl = foundDoc;
                        }
                        catch { }
                        try {
                            if (c?.docFolder)
                                c.docFolder.userData.folderDocUrl = foundDoc;
                        }
                        catch { }
                        // If JamOSFolder supports a direct setter, use it.
                        try {
                            if (c?.docFolder && typeof c.docFolder.setDocumentUrl === "function")
                                c.docFolder.setDocumentUrl(foundDoc);
                        }
                        catch { }
                        // Broadcast for external folder-screen consumers.
                        try {
                            window.dispatchEvent(new CustomEvent("jamos:proxy-folder-doc", { detail: { cardIndex, url: foundDoc, subdirKey: item.subdirKey, proxyIndex: item.proxyIndex } }));
                        }
                        catch { }
                    }
                    else {
                        item.folderDocUrl = item.folderDocUrl ?? null;
                    }
                }
                // Retry probing while any REAL per-card asset is still missing.
                // Note: the proxy fallback video does not count as "resolved".
                const needsRetry = ((Array.isArray(item.videoCandidates) && item.videoCandidates.length) && !hasRealVideo) ||
                    ((Array.isArray(item.folderDocCandidates) && item.folderDocCandidates.length) && !hasRealDoc);
                if (needsRetry)
                    item.__proxyNextProbeAt = now + retryMs;
            }
            finally {
                item.__proxyProbeInFlight = false;
            }
        })();
    }
    // #region Layout per-frame (Highly Optimized)
    #layoutCard(i, dt, centerIndex, gridStrideX) {
        const c = this.#cards[i];
        const g = c.group;
        const o = this.#opts;
        const isHovered = (i === centerIndex); // Ã¢Ëœâ€¦ Spotlight Definition
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // 1. CULLING: DISTANCE CHECK
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // 1. VISIBILITY / CULLING
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // If the card is too far from the active region, stop heavy logic immediately.
        // Rail uses 1D distance; Grid uses row-based distance (driven by main.ts targetRow).
        let isVisible = false;
        let isNear = false;
        let isVeryNear = false;
        if (this.layout === "grid") {
            const cols = Math.max(1, this.gridCols);
            const row = Math.floor(i / cols);
            const col = i % cols;
            const focusRow = THREE.MathUtils.clamp(this._gridFocusRow, 0, Math.max(0, Math.ceil(this.#cards.length / cols) - 1));
            const focusCol = THREE.MathUtils.clamp(this._gridFocusCol, 0, cols - 1);
            const rowDist = Math.abs(row - focusRow);
            const colDist = Math.abs(col - focusCol);
            // Overscan rows so cards can animate in before they enter the camera.
            isVisible = rowDist <= 3;
            // Keep 'near' tightly scoped for lazy-loading and interaction.
            isNear = (rowDist <= 1 && colDist <= 1);
            isVeryNear = (rowDist == 0 && colDist == 0);
            if (isHovered) {
                isVisible = true;
                isNear = true;
                isVeryNear = true;
            }
        }
        else if (this.layout === "counterpie") {
            const centerIdx = THREE.MathUtils.clamp(Math.round(this.index), 0, Math.max(0, this.#cards.length - 1));
            const dist = Math.abs(this.#counterPieSignedDelta(i, centerIdx));
            isVisible = dist <= 4.1;
            isNear = dist <= 2.2;
            isVeryNear = dist <= 1.1;
            if (isHovered) {
                isVisible = true;
                isNear = true;
                isVeryNear = true;
            }
        }
        else {
            const dist = Math.abs(i - this.index);
            isVisible = this._portraitProfile ? resolvePortraitVisibility(dist, this.#cards.length, this._portraitRoute) : dist < 4.0;
            isNear = dist < 2.5;
            isVeryNear = dist < 1.5;
            if (isHovered) {
                isVisible = true;
                isNear = true;
                isVeryNear = true;
            }
        }
        // Track visibility transitions (used for entry animation).
        const ud = g.userData || (g.userData = {});
        const wasVisible = !!ud.__wasVisible;
        ud.__wasVisible = isVisible;
        const justBecameVisible = isVisible && !wasVisible;
        // If completely off-screen, hide main group and skip everything
        g.visible = isVisible;
        c.homeVisual && (() => {
            const header = c.sub ?? c.label;
            const headerBottom = header.position.y - header.geometry.parameters.height * header.scale.y * .2;
            const dims = c.plane.geometry.parameters;
            const uv = this._a11yCardInnerFillUvAndCornerRel().uvRect;
            const bottom = dims.height * (uv.v0 - .5) * c.plane.scale.y;
            const top = dims.height * (uv.v1 - .5) * c.plane.scale.y;
            const width = dims.width * (uv.u1 - uv.u0);
            const bounds = resolveHomeGraphicBounds(width, top - bottom, headerBottom, bottom, top, c.homeVisual.bounds);
            c.homeVisual.setBounds(bounds.width, bounds.height, bounds.centerY);
            const progress = this.layout === "grid" ? Number(isHovered) : Math.max(0, 1 - Math.abs(i - this.index));
            c.homeVisual.setOpacity(c.plane.material.opacity);
            c.homeVisual.update(dt, progress, isVisible ? "visible" : "hidden");
        })();
        !isVisible && this._aboutZenithMaskIndex === i && (this._aboutZenithMaskIndex = -1);
        if (!isVisible)
            return;
        // 2. LAZY LOADING
        // Resolve proxy assets slightly earlier (near) so media is ready before the card is fully focused.
        if (isNear) {
            // If this is a proxy subdirectory card, resolve its media/doc assets on-demand.
            this.#resolveProxyAssetsIfNeeded(i);
        }
        // Build heavy 3D assets only when very close to view.
        if (isVeryNear) {
            this.#ensureDetailedAssets(i);
        }
        // 3. AUTO-CLOSE (Scroll Protection)
        if (!isHovered && c.docFolder && c.docFolder.isOpen && !c.docFolder.isClosing) {
            try {
                c.docFolder.close(true);
            }
            catch { }
        }
        if (!isHovered) {
            try {
                this.#setProjectDockSpotlightState(c, false);
            }
            catch { }
            try {
                this.#setProjectDockVisualVisible(c, false);
            }
            catch { }
            try {
                this.#setProjectDockIconVisible(c, false);
            }
            catch { }
            try {
                this.#setProjectDocFolderVisible(c, false);
            }
            catch { }
        }
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // 4. ANIMATION STATE & "SLEEP MODE"
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // Determine target state
        this.#advanceProjectTechIcons(c, dt);
        c.__projectMediaFocus = damp(c.__projectMediaFocus ?? 0,
            Number(isHovered && this.#handheldProjectSurface() !== 'native' && this.#items[i]?.section === 'projects' && c.mediaPlane != null), 12, dt);
        const targetFolderT = (c.docFolder && (c.docFolder.isOpen || c.dockIconSuppressed)) ? 1.0 : 0.0;
        // Check if we are "Settled" (Close enough to target to stop calculating)
        const delta = Math.abs(c.folderOpenFactor - targetFolderT);
        const isAnimating = delta > 0.001;
        // Ã¢Ëœâ€¦ SLEEP CHECK: If not hovered, not animating, and fully closed -> Sleep
        let isSleeping = !isHovered && !isAnimating && targetFolderT === 0 && c.__projectMediaFocus < .001;
        // Advance Animation Factor
        if (isAnimating) {
            c.folderOpenFactor = damp(c.folderOpenFactor, targetFolderT, 8.0, dt);
        }
        else {
            // Snap to target to prevent floating point drift
            c.folderOpenFactor = targetFolderT;
        }
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // 5. RAIL MOVEMENT (Always Run)
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // We must always calculate rail position because 'this.index' changes on scroll
        const target = this._tmpTarget;
        target.x = 0;
        target.y = 0;
        target.z = 0;
        target.ry = 0;
        target.scale = 1;
        target.opacity = 1;
        // ... (Standard Rail Math - Keeps scrolling smooth) ...
        if (this.layout === "rail") {
            const t = i - this.index;
            target.z = -o.depthStep * Math.pow(Math.abs(t), o.depthPow);
            const absT = Math.abs(t);
            target.y = -absT * o.yStep;
            target.x = t * o.spacing * this.getAboutWebPresentationFactor();
            const tilt = this._frameTiltRad * clamp01(Math.min(1, absT));
            target.ry = -Math.sign(t) * tilt;
            const sc = o.scale * (1.0 - o.scaleDrop * Math.pow(absT, o.scalePow));
            target.scale = Math.max(0.45, sc) * this.getAboutWebPresentationFactor();
            const baseAlpha = 1.0 - clamp01(o.alphaFalloff * absT);
            const dimK = isHovered ? 1.0 : (1.0 - o.spotDim);
            target.opacity = clamp01(baseAlpha * dimK);
            const portrait = this._portraitProfile;
            if (portrait) {
                target.x = 0;
                target.z = resolvePortraitRailDepth(target.z);
                target.y = resolvePortraitRailY(portrait, t, target.z, resolvePortraitRailSpacing(o.spacing), Math.max(.45, sc) / Math.max(.45, o.scale));
                target.ry = 0;
                target.scale = Math.max(.45, sc) * portrait.factor;
                target.opacity = Math.max(.26, target.opacity);
            }
        }
        else if (this.layout === "counterpie") {
            const centerIdx = THREE.MathUtils.clamp(Math.round(this.index), 0, Math.max(0, this.#cards.length - 1));
            const slotDelta = Math.round(this.#counterPieSignedDelta(i, centerIdx));
            const pose = this.#resolveCounterPiePose(slotDelta);
            target.x = pose.x;
            target.y = pose.y;
            target.z = pose.z;
            target.ry = pose.ry;
            target.scale = pose.scale;
            target.opacity = clamp01(pose.opacity);
        }
        else {
            const col = i % this.gridCols;
            const row = Math.floor(i / this.gridCols);
            // The stride is resolved once for this grid update. Y spacing,
            // row paging, and the authored scale remain unchanged.
            const sc = this.gridScale * o.scale * (this._portraitProfile?.factor ?? this.getAboutWebPresentationFactor());
            const strideX = gridStrideX;
            const strideY = this.getGridStrideY() * (this._portraitProfile ? getPortraitLayoutTuning().gridY : 1);
            // Center partial final rows (e.g. a single trailing "More" card) so they don't
            // hug the left edge or drift out of view.
            const total = this.#cards.length;
            const colsInGrid = Math.max(1, this.gridCols);
            const totalRows = Math.max(1, Math.ceil(total / colsInGrid));
            const lastRow = totalRows - 1;
            let colsInThisRow = colsInGrid;
            if (row === lastRow) {
                const rem = total - (lastRow * colsInGrid);
                colsInThisRow = (rem > 0) ? rem : colsInGrid;
            }
            target.x = (col - (colsInThisRow - 1) * 0.5) * strideX;
            target.y = this.gridYOffset - row * strideY;
            // Previously visited rows slide beyond the header instead of
            // painting through the fixed utility chrome while paging.
            this._portraitProfile && row < this._gridFocusRow &&
                (target.y += this._portraitProfile.top / this._portraitProfile.pixelsPerUnit);
            target.z = this._portraitProfile ? 0 : -row * this.gridZStep;
            target.ry = 0;
            target.scale = sc;
            const dimK = isHovered ? 1.0 : (1.0 - o.spotDim);
            target.opacity = clamp01(dimK);
        }
        const zenithUd = g.userData || (g.userData = {});
        const zenithActiveIndex = this.#getZenithActiveIndex(centerIndex);
        const zenithTarget = (i === zenithActiveIndex && this._zenithExpandedTarget) ? 1.0 : 0.0;
        zenithUd.__zenithT = damp(Number(zenithUd.__zenithT || 0), zenithTarget, 12.5, dt);
        const zenithT = THREE.MathUtils.clamp(Number(zenithUd.__zenithT || 0), 0, 1);
        let presentationFrameY = this._portraitProfile?.frameY ?? 1;
        if (zenithT > 0.001) {
            const zt = this.#computeZenithTargetLocal(i, target, gridStrideX);
            if (zt) {
                presentationFrameY = THREE.MathUtils.lerp(presentationFrameY, zt.frameY ?? presentationFrameY, zenithT);
                target.x = THREE.MathUtils.lerp(target.x, zt.pos.x, zenithT);
                target.y = THREE.MathUtils.lerp(target.y, zt.pos.y, zenithT);
                target.z = THREE.MathUtils.lerp(target.z, target.z + zt.zLift, zenithT);
                target.scale = THREE.MathUtils.lerp(target.scale, target.scale * zt.scaleMul, zenithT);
                target.ry = THREE.MathUtils.lerp(target.ry, 0, zenithT);
                target.opacity = THREE.MathUtils.lerp(target.opacity, 1.0, zenithT);
            }
        }
        if (zenithT > 0.001)
            isSleeping = false;
        // Entry animation for newly-visible cards (works for both rail + grid).
        // We start slightly off-position + small + transparent, then let the existing damp settle it.
        if (justBecameVisible) {
            // Avoid fighting the initial route-transition boot fade (handled elsewhere).
            if (this.transitionTime >= 0.15) {
                if (this.layout === "grid") {
                    g.position.set(target.x, target.y - 0.85, target.z - 2.25);
                }
                else {
                    const sign = (this.layout === "counterpie")
                        ? (Math.sign(this.#counterPieSignedDelta(i, Math.round(this.index))) || 1)
                        : ((i >= Math.round(this.index)) ? 1 : -1);
                    this._portraitProfile
                        ? g.position.set(target.x, target.y + sign * .40, target.z - 1.25)
                        : g.position.set(target.x + sign * 1.25, target.y, target.z - 1.25);
                }
                g.scale.setScalar(Math.max(0.05, target.scale * 0.18));
                try {
                    c.plane.material.opacity = 0;
                }
                catch { }
            }
        }
        // Apply Rail Transforms
        const speed = this._portraitProfile ? 8.0 : (this.layout === "grid") ? 14.0 : (this.layout === "counterpie" ? 6.25 : 3.5);
        // Note: We use damp for positions to keep scroll buttery smooth
        g.position.x = damp(g.position.x, target.x, speed, dt);
        g.position.y = damp(g.position.y, target.y, speed, dt);
        g.position.z = damp(g.position.z, target.z, speed, dt);
        g.rotation.set(0, damp(g.rotation.y, target.ry, speed, dt), 0);
        g.scale.setScalar(damp(g.scale.x, target.scale, speed, dt));
        // Morph the holographic frame without stretching its authored bezel or media.
        const frameY = presentationFrameY;
        if (c.plane.scale.y !== frameY) {
            const liveFrameY = damp(c.plane.scale.y, frameY, speed, dt);
            c.plane.scale.y = Math.abs(liveFrameY - frameY) < .0001 ? frameY : liveFrameY;
            c.depthOccluder && (c.depthOccluder.scale.y = c.plane.scale.y);
        }
        this.#syncPortraitFrameBands(c);
        this.#items[i]?.section === 'projects' && c.iconSprites?.forEach(icon => {
            icon.visible = getProjectOverlayIcons() === 'shown';
        });
        // The outgoing silhouette remains owned until the live transform has
        // converged on the browsing pose; no second animation or timer.
        this._aboutZenithMaskIndex === i && zenithTarget === 0 &&
            Math.abs(g.scale.x - target.scale) < .003 &&
            Math.abs(g.position.y - target.y) < .003 &&
            Math.abs(g.position.x - target.x) < .003 &&
            (this._aboutZenithMaskIndex = -1);
        const _planeMat = c.plane.material;
        _planeMat.opacity = damp(_planeMat.opacity, target.opacity, speed * 1.5, dt);
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // 6. HEAVY COMPONENT UPDATES (The Optimization)
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // If sleeping, FORCE HIDE everything and RETURN early.
        // This saves CPU cycles on Video Scaling, Dock Physics, and Folder transforms.
        if (isSleeping) {
            try {
                this.#setProjectDockSpotlightState(c, false);
            }
            catch { }
            this.#setProjectDockVisualVisible(c, false);
            this.#setProjectDockIconVisible(c, false);
            this.#setProjectDocFolderVisible(c, false);
            if (c.descBg)
                c.descBg.material.opacity = 0; // Ensure text box is invisible
            // Reset Video to default state once, then ignore
            if (c.mediaPlane) {
                const baseY = c.mediaPlane._stackCenterY || 0.0;
                c.mediaPlane.position.y = baseY;
                c.mediaPlane.scale.setScalar(1.0);
            }
            this.#applyPortraitInterior(c, dt);
            return; // Ã¢Ëœâ€¦ EXIT EARLY -> SAVES CPU
        }
        // --- IF WE ARE HERE, THE CARD IS ACTIVE (Hovered OR Animating) ---
        // SHARED CONSTANTS
        const item = this.#items[i];
        const projectOverlayViewportKind = this.#projectOverlayViewportKind();
        // Handheld landscape shares readable dock icon sizing with portrait.
        // Desktop and XR retain their authored density.
        const nativeDockDensity = resolveNativeProjectDockDensity(projectOverlayViewportKind, this._runtimeMode);
        c.__legacyDockDensity = nativeDockDensity;
        // Touch these retired elevator hooks so they remain visible to diagnostics
        // while no longer owning mobile Y placement.
        void this.#mobileProjectsOpenElevatorLift(item);
        void this.#mobileProjectsDockElevatorLift(item);
        void this.#mobileProjectsFolderDockGap(item);
        const dockFloatOffset = 0;
        const ownsProjectOverlay = isHovered;
        const frameHForProjectLayout = this.#frameHeight();
        const nativeHandheld = this._runtimeMode === "web" && projectOverlayViewportKind === "mobile";
        const landscapeBounds = nativeHandheld && !this._portraitProfile && c.docFolder ? this.#projectLandscapeBounds(c) : null;
        const projectLayoutFrameBottomY = landscapeBounds?.bottom ?? -frameHForProjectLayout * 0.5;
        const projectLayoutFrameTopY = Math.min(landscapeBounds?.top ?? Infinity, this.#labelTopY() - 0.12);
        const resolveActiveProjectOverlayLayout = (videoBaseHeight, dockHeight) => {
            const snapshot = resolveProjectOverlayLayout({
                viewportKind: landscapeBounds ? "mobile-landscape" : projectOverlayViewportKind,
                innerWidth: landscapeBounds?.width,
                cardWidth: this.#opts.cardWidth,
                cardHeight: this.#opts.cardHeight,
                frameTopY: projectLayoutFrameTopY,
                frameBottomY: projectLayoutFrameBottomY,
                frameCenterY: (projectLayoutFrameTopY + projectLayoutFrameBottomY) * 0.5,
                folderBaseWidth: 5.0,
                folderBaseHeight: 0.9,
                folderOpenVisualHeightMultiplier: 2.0,
                dockWidth: c.jamosDock?.geometry.parameters?.width ?? this.#opts.cardWidth,
                dockHeight: landscapeBounds ? Math.max(dockHeight, (c.dockIconSize ?? .12) * nativeDockDensity) : dockHeight,
                dockSurfaceHeight: landscapeBounds ? dockHeight : undefined,
                videoBaseWidth: this.#opts.cardWidth * this.#opts.videoScale,
                videoBaseHeight,
                openProgress: c.folderOpenFactor,
            });
            lastProjectOverlayLayoutSnapshot = snapshot;
            return snapshot;
        };
        const sharedProjectLayout = c.jamosDock || c.mediaPlane ? resolveActiveProjectOverlayLayout(
            c.mediaPlane?._stackH || 1, c.jamosDock ? (c.jamosDock.geometry.parameters?.height || .08) * nativeDockDensity : .08) : null;
        // A. VIDEO ANIMATION
        if (c.mediaPlane) {
            const baseY = c.mediaPlane._stackCenterY || 0.0;
            const projectLayout = sharedProjectLayout;
            const shrinkScale = projectLayout.videoOpenScale;
            const videoStackedY = projectLayout.videoOpenCenterY;
            const targetScale = THREE.MathUtils.lerp(1.0, shrinkScale, c.folderOpenFactor);
            const targetY = THREE.MathUtils.lerp(baseY, videoStackedY, c.folderOpenFactor);
            !this._portraitProfile && (c.mediaPlane.scale.setScalar(targetScale), c.mediaPlane.position.y = targetY);
        }
        // B. DOCK & FOLDER ANIMATION
        if (c.descBg && c.jamosDock) {
            // Opacity Logic
            const overlaySpotlightActive = ownsProjectOverlay;
            const targetOpacity = overlaySpotlightActive ? 1 : 0;
            c.descBg.material.opacity = damp(c.descBg.material.opacity, targetOpacity, 15, dt);
            const isBlackBoxActive = this._portraitProfile ? overlaySpotlightActive : c.descBg.material.opacity > 0.05;
            // Dock Logic
            this.#setProjectDockSpotlightState(c, overlaySpotlightActive);
            this.#setProjectDockFolderOpenState(c, c.folderOpenFactor > 0.1);
            const dockMaxOpacity = 0.6;
            const currentOp = c.jamosDock.material.opacity;
            const nextOp = damp(currentOp, targetOpacity * dockMaxOpacity, 15, dt);
            c.jamosDock.material.opacity = nextOp;
            // Visibility Logic (Aggressive)
            // The dock system should only appear on the spotlighted Projects card,
            // except while that same card's folder transition is actively open/closing.
            const currentScaleX = c.jamosDock.scale.x;
            const isDockVisible = ownsProjectOverlay && overlaySpotlightActive && (currentScaleX > 0.30) && isBlackBoxActive;
            this.#setProjectDockVisualVisible(c, isDockVisible);
            // Dock Tick & Position
            const wantsDockExpanded = (c.folderOpenFactor > 0.1);
            if (c.jamosDock.forceExpanded !== wantsDockExpanded)
                c.jamosDock.forceExpanded = wantsDockExpanded;
            const baseDockH = c.jamosDock.geometry.parameters?.height || 0.08;
            const dockClosedY = (c.dockClosedY ?? (this.#bottomHeaderCenterY() + 0.15)) + baseDockH * (nativeDockDensity - 1) / 2;
            const activeProjectLayout = sharedProjectLayout;
            const finalOpenY = activeProjectLayout.dockOpenCenterY + dockFloatOffset;
            const currentDockY = THREE.MathUtils.lerp(dockClosedY, finalOpenY, c.folderOpenFactor);
            const reverseDockOffsetY = Number.isFinite(c.reverseDockOffsetY)
                ? Number(c.reverseDockOffsetY)
                : 0;
            c.__legacyDockY = currentDockY + reverseDockOffsetY;
            !this._portraitProfile && (c.jamosDock.position.y = c.__legacyDockY,
                c.jamosDock.setCardPresentationDensity(c.__portraitDockPose?.density ?? nativeDockDensity));
            // Ensure the dock ALWAYS stays in front of the card's video plane (prevents "dock behind video").
            // Video plane default z is ~0.015; dock must be above that even as animations run.
            try {
                const vz = c.mediaPlane ? (c.mediaPlane.position.z || 0) : 0.015;
                const targetZ = vz + 0.03;
                if (!Number.isFinite(c.jamosDock.position.z) || c.jamosDock.position.z < targetZ)
                    c.jamosDock.position.z = targetZ;
            }
            catch { }
            // Icon Sync
            if (c.dockIcon) {
                const suppressed = !!c.dockIconSuppressed;
                const mtlAny = c.dockIcon.material;
                if (Array.isArray(mtlAny)) {
                    for (const mm of mtlAny) {
                        if (mm && ("opacity" in mm))
                            mm.opacity = (suppressed ? 0 : nextOp);
                    }
                }
                else if (mtlAny && ("opacity" in mtlAny)) {
                    mtlAny.opacity = (suppressed ? 0 : nextOp);
                }
                this.#setProjectDockIconVisible(c, isDockVisible && !suppressed);
                c.dockIcon.position.copy(c.jamosDock.position);
                c.dockIcon.position.z += 0.01;
                !this._portraitProfile && c.dockIcon.scale.setScalar(c.__portraitDockPose?.density ?? nativeDockDensity);
            }
            // Folder Sync
            if (c.docFolder) {
                const size = c.dockIconSize ?? 0.12;
                const dockH = c.jamosDock.geometry.parameters?.height || 0.08;
                const startScale = size / 2 * nativeDockDensity;
                const folderScaleLayout = activeProjectLayout || resolveActiveProjectOverlayLayout(c.mediaPlane ? (c.mediaPlane._stackH || 1.0) : 1.0, dockH);
                const endScale = folderScaleLayout.folderOpenScale;
                const dockedPos = this._tmpFolderDocked.copy(c.jamosDock.position);
                dockedPos.y = c.__legacyDockY - dockFloatOffset * c.folderOpenFactor;
                dockedPos.z += (c.docFolderOffsetZ ?? 0.055);
                dockedPos.y += (c.docFolderOffsetY ?? (size * 0.22));
                const layoutForFolder = activeProjectLayout || resolveActiveProjectOverlayLayout(c.mediaPlane ? (c.mediaPlane._stackH || 1.0) : 1.0, dockH);
                const folderTargetY = layoutForFolder.folderOpenRootY;
                const currentY = THREE.MathUtils.lerp(dockedPos.y, folderTargetY, c.folderOpenFactor);
                c.docFolder.position.x = 0;
                c.docFolder.position.z = dockedPos.z + c.folderOpenFactor * .02;
                const currentScale = THREE.MathUtils.lerp(startScale, endScale, c.folderOpenFactor);
                const currentAspectY = THREE.MathUtils.lerp(1, folderScaleLayout.folderAspectY ?? 1, c.folderOpenFactor);
                c.__legacyFolderPose = {y: currentY, scale: currentScale, aspectY: currentAspectY};
                !this._portraitProfile && (c.docFolder.position.y = currentY,
                    nativeHandheld ? c.docFolder.setCardPresentationScale(currentScale, currentAspectY) : c.docFolder.scale.setScalar(currentScale));
                nativeHandheld && !this._portraitProfile && c.__portraitContentPose == null && c.folderOpenFactor > .02
                    && this.#applyLandscapeFolderTypography(c, endScale, currentAspectY);
                c.docFolder.update(dt);
                this.#setProjectDocFolderVisible(c, ownsProjectOverlay && isDockVisible && (c.docFolder.isOpen || !!c.dockIconSuppressed));
            }
        }
        !this._portraitProfile && c.jamosDock?.tick(dt);
        // C. MORE MENU (Bento chooser)
        if (c.moreMenu) {
            const mm = c.moreMenu;
            const target = isHovered ? 1.0 : 0.0;
            mm.progress = damp(mm.progress, target, 12.0, dt);
            const p = THREE.MathUtils.clamp(mm.progress, 0, 1);
            mm.group.visible = p > 0.02;
            // Slight scale "settle" for cinematic entry
            const s = THREE.MathUtils.lerp(0.92, 1.0, p);
            mm.group.scale.setScalar(s);
            const blurOp = (1.0 - p) * 0.85;
            const sharpOp = p;
            for (const opt of mm.options) {
                const isHover = p > 0.20 &&
                    this._moreMenuHoverCardIndex === i &&
                    !!this._moreMenuHoverKey &&
                    opt.key === this._moreMenuHoverKey;
                try {
                    opt.blurMat.uniforms.opacity.value = blurOp;
                    opt.blurMat.uniforms.blurRadius.value = mm.baseBlur * (1.0 - p);
                    opt.sharpMat.uniforms.opacity.value = sharpOp;
                    opt.sharpMat.uniforms.blurRadius.value = 0.0;
                }
                catch { }
                // Hover scale + glow
                try {
                    const baseS = opt.baseScale || 1.0;
                    const tgtS = baseS * (isHover ? 1.085 : 1.0);
                    const curS = opt.sharpMesh.scale.x;
                    const nextS = damp(curS, tgtS, 18.0, dt);
                    opt.glowMesh.scale.setScalar(nextS);
                    opt.blurMesh.scale.setScalar(nextS);
                    opt.sharpMesh.scale.setScalar(nextS);
                    const glowColor = this._a11yModeEnabled ? this._moreMenuA11y : this._moreMenuCyan;
                    opt.glowMat.color.copy(glowColor);
                    const curOp = opt.glowMat.opacity;
                    opt.glowMat.opacity = damp(curOp, isHover ? 0.95 : 0.0, 20.0, dt);
                    opt.glowMesh.visible = opt.glowMat.opacity > 0.02 && p > 0.25;
                }
                catch { }
            }
            // Shared tooltip (typewriter), anchored above hovered icon
            try {
                const hoveringAny = p > 0.25 &&
                    this._moreMenuHoverCardIndex === i &&
                    !!this._moreMenuHoverKey;
                if (!hoveringAny) {
                    mm.hoverKey = null;
                    mm.hoverLabel = null;
                    mm.hoverCardIndex = -1;
                    mm.hoverT = 0.0;
                    mm.tooltipLastCount = -1;
                    mm.tooltipMesh.visible = false;
                    mm.tooltipMesh.material.opacity = damp(mm.tooltipMesh.material.opacity, 0.0, 20.0, dt);
                }
                else {
                    const hoverKey = this._moreMenuHoverKey;
                    const opt = mm.options.find((o) => o.key === hoverKey) ?? null;
                    const label = opt ? (opt.label || opt.key) : hoverKey;
                    if (mm.hoverKey !== hoverKey) {
                        mm.hoverKey = hoverKey;
                        mm.hoverLabel = label;
                        mm.hoverCardIndex = i;
                        mm.hoverT = 0.0;
                        mm.tooltipLastCount = -1;
                    }
                    else {
                        mm.hoverT += dt;
                    }
                    // Anchor above the hovered icon, with the tooltip's lower edge
                    // outside the icon cell so it can never render behind the icon.
                    const ox = opt ? opt.localX : 0;
                    const oy = opt ? opt.localY : 0;
                    const iconCell = mm.iconCell || 0;
                    const tooltipHeight = mm.tooltipHeight || 0;
                    const tooltipGap = Math.max(iconCell * 0.10, this.#opts.cardHeight * 0.02);
                    const tooltipCenterY = oy + (iconCell * 0.5) + tooltipGap + (tooltipHeight * 0.5);
                    mm.tooltipMesh.position.set(ox, tooltipCenterY, 0.006);
                    // Typewriter drawing
                    const text = String(mm.hoverLabel ?? "");
                    const rate = 26.0; // chars/sec
                    const count = Math.min(text.length, Math.max(0, Math.floor(mm.hoverT * rate)));
                    const mat = mm.tooltipMesh.material;
                    mat.opacity = damp(mat.opacity, 1.0, 14.0, dt);
                    mm.tooltipMesh.visible = mat.opacity > 0.02;
                    if (count !== mm.tooltipLastCount) {
                        mm.tooltipLastCount = count;
                        const ctx = mm.tooltipCtx;
                        const cw = mm.tooltipCanvas.width;
                        const ch = mm.tooltipCanvas.height;
                        ctx.clearRect(0, 0, cw, ch);
                        // Pill background (subtle)
                        ctx.save();
                        ctx.globalCompositeOperation = "source-over";
                        const bgA = 0.28;
                        const pad = 18;
                        const r = 34;
                        const x0 = pad;
                        const y0 = pad;
                        const w = cw - pad * 2;
                        const h = ch - pad * 2;
                        ctx.fillStyle = "rgba(0,0,0," + bgA.toFixed(3) + ")";
                        ctx.beginPath();
                        ctx.moveTo(x0 + r, y0);
                        ctx.arcTo(x0 + w, y0, x0 + w, y0 + h, r);
                        ctx.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
                        ctx.arcTo(x0, y0 + h, x0, y0, r);
                        ctx.arcTo(x0, y0, x0 + w, y0, r);
                        ctx.closePath();
                        ctx.fill();
                        // Accent stroke
                        const col = this._a11yModeEnabled ? "rgba(255,138,0,0.95)" : "rgba(0,230,255,0.95)";
                        ctx.strokeStyle = col;
                        ctx.lineWidth = 6;
                        ctx.stroke();
                        // Text
                        const shown = text.slice(0, count);
                        ctx.font = "700 64px system-ui, -apple-system, Segoe UI, Roboto, Arial";
                        ctx.textAlign = "center";
                        ctx.textBaseline = "middle";
                        ctx.shadowBlur = 22;
                        ctx.shadowColor = col;
                        ctx.fillStyle = "rgba(255,255,255,0.96)";
                        ctx.fillText(shown, cw * 0.5, ch * 0.52);
                        ctx.restore();
                        mm.tooltipTex.needsUpdate = true;
                    }
                }
            }
            catch { }
        }
        // Z-Offsets (Static)
        if (c.label)
            c.label.position.z = 0.02;
        if (c.sub)
            c.sub.position.z = 0.02;
        if (c.mediaPlane)
            c.mediaPlane.position.z = 0.015;
        if (c.descSprite)
            c.descSprite.position.z = 0.02;
        if (c.descBg)
            c.descBg.position.z = 0.019;
        if (c.iconSprites)
            for (const spr of c.iconSprites)
                spr.position.z = 0.018;
        const reverseDescScaleY = Number.isFinite(c.reverseDescScaleY)
            ? Math.max(0.01, Number(c.reverseDescScaleY))
            : 1.0;
        const reverseDescTextScaleY = Number.isFinite(c.reverseDescTextScaleY)
            ? Math.max(0.01, Number(c.reverseDescTextScaleY))
            : reverseDescScaleY;
        if (c.descBg)
            c.descBg.scale.set(1, reverseDescScaleY, 1);
        if (c.descSprite)
            c.descSprite.scale.set(1, reverseDescTextScaleY, 1);
        this.#applyPortraitInterior(c, dt, true);
        this.#fitProjectMediaAboveDock(c, item);
    }
    // #region Shared thumbnail/playback presentation; existing dock animation owns Y
    #fitProjectMediaAboveDock(c, item) {
        switch (this._runtimeMode) { case 'web': break; default: return; }
        switch (this.#handheldProjectSurface()) { case 'native': return; }
        switch (item.section) { case 'projects': break; default: return; }
        const media = c.mediaPlane, dock = c.jamosDock;
        switch (media == null || dock == null) { case true: return; }
        const presentation = getProjectOverlayIcons();
        c.iconSprites?.forEach(icon => { icon.visible = presentation === 'shown'; });
        const gap = Math.max(.025, this.#opts.cardWidth * .009);
        const titleBottom = c.label.position.y - c.label.geometry.parameters.height * c.label.scale.y
            * Number(c.labelTex?.image?.dataset?.inkBottom ?? .2);
        const subtitleBottom = c.sub?.position.y - (c.sub?.geometry.parameters.height ?? 0) * (c.sub?.scale.y ?? 1)
            * Number(c.subTex?.image?.dataset?.inkBottom ?? .2);
        const iconBottom = presentation === 'shown'
            ? Math.min(...(c.iconSprites ?? []).map(icon => icon.position.y - icon.geometry.parameters.height * icon.scale.y / 2), titleBottom)
            : titleBottom;
        const top = Math.min(titleBottom, Number.isFinite(subtitleBottom) ? subtitleBottom : titleBottom, iconBottom) - gap;
        const bottom = dock.position.y + dock.geometry.parameters.height * dock.scale.y / 2;
        const width = dock.geometry.parameters.width * dock.scale.x;
        const height = Math.max(.001, top - bottom);
        const image = media.material.uniforms.map.value?.image;
        const sourceWidth = image?.videoWidth || image?.naturalWidth || image?.width || 16;
        const sourceHeight = image?.videoHeight || image?.naturalHeight || image?.height || 9;
        const target = resolveProjectMediaFit(width, height, sourceWidth / sourceHeight);
        const progress = c.__projectMediaFocus ?? 0;
        const baseWidth = media.geometry.parameters.width * media.scale.x;
        const baseHeight = media.geometry.parameters.height * media.scale.y;
        const liveWidth = THREE.MathUtils.lerp(baseWidth, target.width, progress);
        const liveHeight = THREE.MathUtils.lerp(baseHeight, target.height, progress);
        media.position.y = THREE.MathUtils.lerp(media.position.y, bottom + liveHeight / 2, progress);
        media.scale.set(liveWidth / media.geometry.parameters.width, liveHeight / media.geometry.parameters.height, 1);
    }
    // #endregion
    // #endregion
    #setProjectDockSpotlightState(c, isActive) {
        const dock = c?.jamosDock;
        if (!dock || typeof dock.setSpotlightState !== "function")
            return;
        const next = !!isActive;
        if (c.__dockSpotlightState === next)
            return;
        c.__dockSpotlightState = next;
        dock.setSpotlightState(next);
    }
    #setProjectDockFolderOpenState(c, isOpen) {
        const dock = c?.jamosDock;
        if (!dock || typeof dock.setFolderOpenState !== "function")
            return;
        const next = !!isOpen;
        if (c.__dockFolderOpenState === next)
            return;
        c.__dockFolderOpenState = next;
        dock.setFolderOpenState(next);
    }
    #setProjectDockVisualVisible(c, isVisible) {
        const dock = c?.jamosDock;
        if (!dock)
            return;
        const next = !!isVisible;
        if (c.__dockVisualVisible === next)
            return;
        c.__dockVisualVisible = next;
        if (typeof dock.setVisualVisible === "function")
            dock.setVisualVisible(next);
        else
            dock.visible = next;
    }
    #setProjectDockIconVisible(c, isVisible) {
        const icon = c?.dockIcon;
        if (!icon)
            return;
        const next = !!isVisible;
        if (c.__dockIconVisible === next)
            return;
        c.__dockIconVisible = next;
        icon.visible = next;
    }
    #setProjectDocFolderVisible(c, isVisible) {
        const folder = c?.docFolder;
        if (!folder)
            return;
        const next = !!isVisible;
        if (c.__dockFolderVisible === next)
            return;
        c.__dockFolderVisible = next;
        folder.visible = next;
    }
    #maybeAutoplay(center, route) {
        // Videos are only intended to auto-run in:
        // - Projects route (center spotlight card preview)
        // - Home route ONLY for explicitly "embedded preview" videos (modal:false) or autoplay:true
        const allowRoute = (route === "projects" || route === "home");
        if (!allowRoute) {
            for (const c of this.#cards) {
                if (c.videoEl && !c.videoEl.paused)
                    c.videoEl.pause();
            }
            return;
        }
        for (let i = 0; i < this.#cards.length; i++) {
            const c = this.#cards[i];
            if (!c.videoEl || c.homeVisual?.ownsOriginalMedia())
                continue;
            const it = this.#items[i];
            // Home: only allow specifically flagged previews (so home doesn't spin up every video's network/decoder)
            if (route === "home") {
                const wantsAuto = !!it?.video?.autoplay || it?.video?.modal === false;
                if (!wantsAuto) {
                    if (!c.videoEl.paused)
                        c.videoEl.pause();
                    continue;
                }
            }
            // Ã¢Ëœâ€¦ OPTIMIZATION: Only run the nearest card, pause anything else.
            const dist = Math.abs(i - center);
            const shouldPlay = dist < 0.35 && (c.homeVisual?.allowsOriginalPlayback() ?? true); // tighter than before to avoid thrash
            const shouldHardPause = dist > 1.25; // pause far away
            if (shouldPlay) {
                if (c.videoEl.paused)
                    c.videoEl.play().catch(() => { });
            }
            else if (shouldHardPause) {
                if (!c.videoEl.paused)
                    c.videoEl.pause();
            }
            else {
                // mid band: keep paused to avoid decoder churn
                if (!c.videoEl.paused)
                    c.videoEl.pause();
            }
        }
    }
    #stepTypewriter(iFocus, dt) {
        const c = this.#cards[iFocus];
        if (!c)
            return;
        const it = this.#items[iFocus];
        if (!it || !it.desc || !c.descSprite || !c.descTex)
            return;
        const now = performance.now();
        const isFolderOpen = c.docFolder && c.docFolder.isOpen;
        try {
            this.#setProjectDockFolderOpenState(c, !!isFolderOpen);
        }
        catch { }
        const externalTypeProgOverride = typeof c.reverseTypeProgOverride === "number"
            ? clamp01(c.reverseTypeProgOverride)
            : null;
        const targetTypeProg = externalTypeProgOverride ?? (isFolderOpen ? 0.0 : 1.0);
        c.typeProg = damp(c.typeProg, targetTypeProg, 4.0, dt);
        const maxChars = Math.floor(it.desc.length * c.typeProg);
        const yCenter = this.#bottomHeaderCenterY();
        const layoutSig = `${yCenter.toFixed(4)}|${this.#bottomHeaderHeight().toFixed(4)}|${this._portraitProfile ? "portrait" : "native"}`;
        if (c.lastTypeChars === maxChars && c.lastDescLayoutSig === layoutSig)
            return;
        if (c.lastTypeRedraw && now - c.lastTypeRedraw < 33 && maxChars > 0 && c.lastDescLayoutSig === layoutSig)
            return;
        const slice = sliceToBudget(it.desc, maxChars);
        const textWidthPx = Math.floor(this.#opts.cardWidth * 0.90 * 512);
        const linePx = 64;
        const cnv = this._portraitProfile ? drawPortraitDescription(it.desc, maxChars, this.#opts.subTextColor, this.#opts.glowColor, textWidthPx)
                : drawParagraphClamp3Uncached(slice, this.#opts.subTextColor, this.#opts.glowColor, this.#opts.textGlow * 0.45, this.#opts.glowGain * 0.9, textWidthPx, linePx);
        if (c.descTex.image.width !== cnv.width || c.descTex.image.height !== cnv.height) {
            c.descTex.dispose();
            c.descTex = new THREE.CanvasTexture(cnv);
            c.descTex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
            c.descTex.anisotropy = 2;
            c.descSprite.material.map = c.descTex;
            c.descSprite.material.needsUpdate = true;
        }
        else {
            c.descTex.image = cnv;
            c.descTex.needsUpdate = true;
        }
        const wText = this.#opts.cardWidth * 0.90;
        let hText = (cnv.height / cnv.width) * wText;
        const maxH = this._portraitProfile ? Infinity : Math.max(0.10, this.#bottomHeaderHeight() - this.#opts.bottomHeaderPad * 2);
        if (hText > maxH)
            hText = maxH;
        if (c.descSprite.geometry.parameters.width !== wText || c.descSprite.geometry.parameters.height !== hText) {
            c.descSprite.geometry.dispose();
            c.descSprite.geometry = new THREE.PlaneGeometry(wText, hText);
        }
        c.descSprite.position.set(0, yCenter, 0.02);
        if (c.descBg) {
            const lineCount = parseInt(cnv.dataset.lineCount || "1", 10);
            const visibleTextHeight = this._portraitProfile ? cnv.height : (lineCount * (linePx + 8)) + 80;
            const pixelRatio = visibleTextHeight / cnv.height;
            const worldHeight = hText * pixelRatio;
            const bgW = wText + 0.15;
            const bgH = worldHeight + 0.05;
            if (Math.abs(c.descBg.geometry.parameters.width - bgW) > 0.01 || Math.abs(c.descBg.geometry.parameters.height - bgH) > 0.01) {
                c.descBg.geometry.dispose();
                c.descBg.geometry = new THREE.PlaneGeometry(bgW, bgH);
            }
            c.descBg.position.set(0, yCenter, 0.019);
            // Calculate where dock SHOULD be, even if not created yet
            const boxTopEdge = yCenter + (bgH / 2);
            const gapAboveText = 0.005;
            const dockH = 0.08;
            c.dockClosedY = boxTopEdge + gapAboveText + (dockH / 2);
        }
        c.lastTypeChars = maxChars;
        c.lastDescLayoutSig = layoutSig;
        c.lastTypeRedraw = now;
    }
    #decayTypewriterOthers(center, dt) {
        for (let i = 0; i < this.#cards.length; i++) {
            if (i === center)
                continue;
            const c = this.#cards[i];
            // Ã¢Ëœâ€¦ OPTIMIZATION: Skip decay logic if typeProg is already 0
            if (c.typeProg <= 0.01)
                continue;
            const it = this.#items[i];
            if (!c || !it || !it.desc || !c.descSprite || !c.descTex)
                continue;
            c.typeProg = clamp01(c.typeProg - dt * 0.35);
            const maxChars = Math.floor(it.desc.length * c.typeProg);
            const yCenter = this.#bottomHeaderCenterY();
            const layoutSig = `${yCenter.toFixed(4)}|${this.#bottomHeaderHeight().toFixed(4)}|${this._portraitProfile ? "portrait" : "native"}`;
            if (c.lastTypeChars === maxChars && c.lastDescLayoutSig === layoutSig)
                continue;
            const slice = sliceToBudget(it.desc, maxChars);
            const textWidthPx = Math.floor(this.#opts.cardWidth * 0.90 * 512);
            const linePx = 64;
            const cnv = this._portraitProfile ? drawPortraitDescription(it.desc, maxChars, this.#opts.subTextColor, this.#opts.glowColor, textWidthPx)
                : drawParagraphClamp3Uncached(slice, this.#opts.subTextColor, this.#opts.glowColor, this.#opts.textGlow * 0.45, this.#opts.glowGain * 0.9, textWidthPx, linePx);
            if (c.descTex.image.width !== cnv.width || c.descTex.image.height !== cnv.height) {
                c.descTex.dispose();
                c.descTex = new THREE.CanvasTexture(cnv);
                c.descTex.colorSpace = THREE.SRGBColorSpace ?? THREE.sRGBEncoding;
                c.descTex.anisotropy = 2;
                c.descSprite.material.map = c.descTex;
                c.descSprite.material.needsUpdate = true;
            }
            else {
                c.descTex.image = cnv;
                c.descTex.needsUpdate = true;
            }
            const wText = this.#opts.cardWidth * 0.90;
            let hText = (cnv.height / cnv.width) * wText;
            const maxH = this._portraitProfile ? Infinity : Math.max(0.10, this.#bottomHeaderHeight() - this.#opts.bottomHeaderPad * 2);
            if (hText > maxH)
                hText = maxH;
            if (c.descSprite.geometry.parameters.width !== wText || c.descSprite.geometry.parameters.height !== hText) {
                c.descSprite.geometry.dispose();
                c.descSprite.geometry = new THREE.PlaneGeometry(wText, hText);
            }
            c.descSprite.position.set(0, yCenter, 0.02);
            if (c.descBg) {
                const lineCount = parseInt(cnv.dataset.lineCount || "1", 10);
                const visibleTextHeight = this._portraitProfile ? cnv.height : (lineCount * (linePx + 8)) + 80;
                const pixelRatio = visibleTextHeight / cnv.height;
                const worldHeight = hText * pixelRatio;
                const bgW = wText + 0.15;
                const bgH = worldHeight + 0.05;
                if (Math.abs(c.descBg.geometry.parameters.width - bgW) > 0.01 || Math.abs(c.descBg.geometry.parameters.height - bgH) > 0.01) {
                    c.descBg.geometry.dispose();
                    c.descBg.geometry = new THREE.PlaneGeometry(bgW, bgH);
                }
                c.descBg.position.set(0, yCenter, 0.019);
                const boxTopEdge = yCenter + (bgH / 2);
                const gapAboveText = 0.005;
                const dockH = 0.08;
                c.dockClosedY = boxTopEdge + gapAboveText + (dockH / 2);
            }
            c.lastTypeChars = maxChars;
            c.lastDescLayoutSig = layoutSig;
        }
    }
    // ---------------------------------------------------------------------------
    // AGENT / CONTROLLER BRIDGE HELPERS (Zenith)
    // Keeps external systems from poking private fields.
    // ---------------------------------------------------------------------------
    getActiveIndex() {
        return this.index;
    }
    isFolderOpenAt(index) {
        const c = this.#cards[index];
        return !!c?.docFolder?.isOpen;
    }
    isFolderClosingAt(index) {
        const c = this.#cards[index];
        if (!c?.docFolder)
            return false;
        if (!!c.docFolder.isClosing)
            return true;
        const openFactor = typeof c.folderOpenFactor === "number" ? c.folderOpenFactor : 0;
        return !c.docFolder.isOpen && openFactor > 0.02;
    }
    isFolderHoverSuppressedAt(index) {
        const c = this.#cards[index];
        if (!c?.docFolder)
            return false;
        const openFactor = typeof c.folderOpenFactor === "number" ? c.folderOpenFactor : 0;
        return !!c.docFolder.isOpen || !!c.docFolder.isClosing || !!c.dockIconSuppressed || openFactor > 0.02;
    }
    async openFolderAt(index) {
        // Ensure dock + folder assets exist even if called before the next render frame.
        try {
            this.#ensureDetailedAssets(index);
        }
        catch { }
        const c = this.#cards[index];
        const folder = c?.docFolder;
        if (!folder)
            return;
        // If the CardItem declares a folder doc URL (proxy convention), attach it so the folder-screen can load it.
        try {
            const item = this.#items[index];
            const url = item?.folderDocUrl;
            if (url) {
                folder.userData = folder.userData || {};
                folder.userData.folderDocUrl = url;
                if (typeof folder.setDocumentUrl === "function")
                    folder.setDocumentUrl(url);
                try {
                    window.dispatchEvent(new CustomEvent("jamos:folder-doc-url", { detail: { cardIndex: index, url } }));
                }
                catch { }
            }
        }
        catch { }
        // Folder builds asynchronously; wait until it is ready to animate.
        try {
            if (folder.ready)
                await folder.ready;
        }
        catch { }
        if (folder.isOpen)
            return;
        // Ã¢Ëœâ€¦ CRITICAL FIX: PREVENT FREEZE
        // Replaced dangerous while-loop with safe polling or direct await
        if (typeof folder.openAsync === "function") {
            try {
                await folder.openAsync();
            }
            catch (e) {
                console.warn("Folder open failed", e);
            }
        }
        else {
            try {
                folder.open?.();
            }
            catch { }
            // Safer poll: check every 50ms, max 3 seconds (60 attempts)
            // This yields to the main thread properly, unlike the tight rAF loop.
            let attempts = 0;
            while (!folder.isOpen && attempts < 60) {
                await new Promise(r => setTimeout(r, 50));
                attempts++;
            }
        }
    }
    async closeFolderAt(index) {
        try {
            this.#ensureDetailedAssets(index);
        }
        catch { }
        const c = this.#cards[index];
        const folder = c?.docFolder;
        if (!folder)
            return;
        try {
            if (folder.ready)
                await folder.ready;
        }
        catch { }
        if (!folder.isOpen)
            return;
        if (typeof folder.closeAsync === "function") {
            await Promise.race([
                folder.closeAsync(false),
                new Promise((resolve) => setTimeout(resolve, 6000)),
            ]);
        }
        else {
            try {
                folder.close?.(false);
            }
            catch { }
            // Safer poll
            let attempts = 0;
            while (folder.isOpen && attempts < 60) {
                await new Promise(r => setTimeout(r, 50));
                attempts++;
            }
        }
    }
    /** True when a given index is a Projects card (folder + dock exist there). */
    hasFolderAt(index) {
        const it = this.#items[index];
        return !!it && String(it.section ?? "") === "projects" && !this.#isMoreMenuCard(it);
    }
    /** Returns the folder screen object for a given index (Projects only). */
    getFolderScreenAt(index) {
        try {
            this.#ensureDetailedAssets(index);
        }
        catch { }
        const folder = this.#cards[index]?.docFolder;
        return folder?.screen ?? null;
    }
    /** Convenience: folder screen for the currently focused card. */
    getActiveFolderScreen() {
        return this.getFolderScreenAt(this.getFocusedIndex());
    }
    isTypingAt(index) {
        const c = this.#cards[index];
        // JamOSFolder -> screen (JamOSProjectFolderScreen) exposes typing state.
        return !!(c?.docFolder?.screen?.isTyping ?? c?.docFolder?.screen?.isTypingActive ?? c?.docFolder?.screen?.typingActive);
    }
    // ---------------------------------------------------------------------------
    // Internal helper: returns combined view of the focused item + its rendered pieces.
    getFocusedCard() {
        const i = this.getFocusedIndex();
        const it = this.#items[i];
        const c = this.#cards[i];
        // If the agent queries dock/folder helpers immediately after navigation, assets may not exist yet.
        // Ensure Projects assets are built on-demand for the focused card.
        if (it && it.section === 'projects' && !this.#isMoreMenuCard(it)) {
            try {
                this.#ensureDetailedAssets(i);
            }
            catch { }
        }
        if (!it || !c)
            return null;
        // Provide friendly aliases used by agent-facing helpers.
        const title = String(it.label ?? "").trim();
        const desc = String(it.desc ?? "").trim();
        return { ...it, ...c, title, desc };
    }
    // Agent helpers (title/body split + typing visibility)
    // ---------------------------------------------------------------------------
    getActiveTitleText() {
        const c = this.getFocusedCard();
        return c?.title ?? null;
    }
    /** Full (final) black-box body text (not budget-clipped). */
    getActiveBodyFullText() {
        const c = this.getFocusedCard();
        return c?.desc ?? null;
    }
    /** Visible (currently typed) portion of the black-box body text. */
    getActiveBodyVisibleText() {
        const c = this.getFocusedCard();
        if (!c)
            return null;
        const full = c.desc ?? "";
        if (!full)
            return null;
        // Typewriter progress drives "budget" (visible char count).
        const prog = Math.max(0, Math.min(1, c.typeProg ?? 1));
        const budget = Math.floor(full.length * prog);
        if (budget <= 0)
            return "";
        return sliceToBudget(full, budget);
    }
    /** Full (final) black-box body text for the focused card. */
    getActiveRailBodyText() {
        const c = this.getFocusedCard();
        const full = c?.desc ?? "";
        return full ? String(full) : null;
    }
    restartFocusedDescription(index = this.getFocusedIndex()) {
        const card = this.#cards[index];
        if (!card?.descSprite || !this.#items[index]?.desc) return;
        card.typeProg = 0;
        card.lastTypeChars = -1;
        card.lastTypeRedraw = 0;
    }
    /** Title text for the focused card. */
    getActiveRailTitleText() {
        const i = this.getFocusedIndex();
        const it = this.#items[i];
        const t = it ? String(it.label ?? "").trim() : "";
        return t || null;
    }
    /**
     * Agent-visible typed slice for the black-box body text.
     * IMPORTANT: raw slice only (NO ellipsis), and do NOT trim so trailing spaces
     * can act as a word-boundary signal.
     */
    getActiveRailBodyVisibleText() {
        const c = this.getFocusedCard();
        if (!c)
            return null;
        const full = String(c.desc ?? "");
        if (!full)
            return null;
        const prog = Math.max(0, Math.min(1, c.typeProg ?? 1));
        const budget = Math.floor(full.length * prog);
        if (budget <= 0)
            return "";
        return full.slice(0, Math.min(full.length, budget));
    }
    /** Whether the focused card's black-box body is currently typing in. */
    isActiveRailBodyTyping() {
        return this.isActiveBodyTyping();
    }
    /**
     * Folder typing stream text for TRUE-SYNC or agent-driven narration.
     * Returns the most appropriate "stream" text from the active folder screen if available.
     */
    getActiveFolderTypingStreamText() {
        const screen = this.getActiveFolderScreen();
        if (!screen)
            return null;
        try {
            if (typeof screen.getAgentTypingStreamText === "function")
                return String(screen.getAgentTypingStreamText() ?? "");
        }
        catch { }
        try {
            if (typeof screen.getActiveBodyVisibleText === "function")
                return String(screen.getActiveBodyVisibleText() ?? "");
        }
        catch { }
        try {
            if (typeof screen.getActiveBody === "function")
                return String(screen.getActiveBody() ?? "");
        }
        catch { }
        return null;
    }
    isActiveBodyTyping() {
        const c = this.getFocusedCard();
        if (!c)
            return false;
        // While folder open, typeProg targets 0 (hides); we only consider typing when revealing.
        const isFolderOpen = !!(c.docFolder && c.docFolder.isOpen);
        if (isFolderOpen)
            return false;
        return (c.typeProg ?? 1) < 0.999;
    }
    // ---------------------------------------------------------------------------
    // Dock helpers (agent fake-hover)
    // ---------------------------------------------------------------------------
    setReverseDockElevatorState(index, state) {
        const c = this.#cards[index];
        const it = this.#items[index];
        if (!c || !it || it.section !== "projects" || this.#isMoreMenuCard(it))
            return;
        c.reverseDockOffsetY = Number.isFinite(state?.dockOffsetY) ? Number(state?.dockOffsetY) : 0;
        c.reverseDescScaleY = Number.isFinite(state?.descScaleY) ? Math.max(0.01, Number(state?.descScaleY)) : 1.0;
        c.reverseDescTextScaleY = Number.isFinite(state?.descTextScaleY) ? Math.max(0.01, Number(state?.descTextScaleY)) : c.reverseDescScaleY;
        c.reverseTypeProgOverride = typeof state?.typeProgOverride === "number"
            ? clamp01(state.typeProgOverride)
            : null;
    }
    clearReverseDockElevatorState(index) {
        this.setReverseDockElevatorState(index, {
            dockOffsetY: 0,
            descScaleY: 1,
            descTextScaleY: 1,
            typeProgOverride: null,
        });
    }
    getActiveDockIconCount() {
        const c = this.getFocusedCard();
        const dock = c?.jamosDock;
        try {
            return dock?.getIconCount?.() ?? 0;
        }
        catch {
            return 0;
        }
    }
    getActiveDockIconLabel(index) {
        const c = this.getFocusedCard();
        const dock = c?.jamosDock;
        try {
            return dock?.getIconLabelAt?.(index) ?? null;
        }
        catch {
            return null;
        }
    }
    setActiveDockAgentHoverIndex(index) {
        const c = this.getFocusedCard();
        const dock = c?.jamosDock;
        try {
            dock?.setAgentHoverIndex?.(index);
        }
        catch { }
    }
    clearActiveDockAgentHover() {
        const c = this.getFocusedCard();
        const dock = c?.jamosDock;
        try {
            dock?.clearAgentHover?.();
        }
        catch { }
    }
    getActiveDockFolderIconIndex() {
        const c = this.getFocusedCard();
        const dock = c?.jamosDock;
        try {
            const v = dock?.getFolderIconIndex?.();
            return (typeof v === "number" && Number.isFinite(v)) ? v : null;
        }
        catch {
            return null;
        }
    }
    getActiveDockIconXAt(index) {
        const c = this.getFocusedCard();
        const dock = c?.jamosDock;
        try {
            const v = dock?.getIconXAt?.(index);
            return (typeof v === "number" && Number.isFinite(v)) ? v : null;
        }
        catch {
            return null;
        }
    }
    getActiveSpeechText() {
        const i = this.getFocusedIndex();
        const it = this.#items[i];
        if (!it)
            return null;
        const title = String(it.label ?? "").trim();
        const body = String(it.desc ?? "").trim();
        const base = [title, body].filter(Boolean).join(". ");
        const c = this.#cards[i];
        const screen = c?.docFolder?.screen;
        const isFolderOpen = !!c?.docFolder?.isOpen;
        if (screen && isFolderOpen) {
            const folderTitle = typeof screen.getActiveTitle === "function" ? String(screen.getActiveTitle() ?? "").trim() : "";
            const folderBody = typeof screen.getActiveBody === "function"
                ? String(screen.getActiveBody() ?? "").trim()
                : typeof screen.getFocusedSpeechText === "function"
                    ? String(screen.getFocusedSpeechText() ?? "").trim()
                    : "";
            const folder = [folderTitle, folderBody].filter(Boolean).join(". ");
            const combined = [base, folder].filter(Boolean).join(". ");
            return combined || null;
        }
        return base || null;
    }
    // -------------------------------------------------------------------------
    // Accessibility helpers
    // -------------------------------------------------------------------------
    a11yIsHoverPipelineActive() {
        if (window.__AUTO_AGENT_ACTIVE__)
            return false;
        return !!window.__A11Y_ENABLED__;
    }
    a11yGetCanvasRect() {
        // IMPORTANT: This MUST be the actual Three.js renderer canvas rect.
        // Do NOT fall back to '#app' (usually a DIV) because it breaks NDC->screen projection.
        const w = window;
        const preferred = w.__JAMOS_CANVAS__;
        if (preferred && preferred instanceof HTMLCanvasElement) {
            const r = preferred.getBoundingClientRect();
            if (r && r.width > 0 && r.height > 0)
                return r;
        }
        const c = document.querySelector("canvas");
        if (c instanceof HTMLCanvasElement) {
            const r = c.getBoundingClientRect();
            if (r && r.width > 0 && r.height > 0)
                return r;
        }
        return new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    }
    a11yProjectToPage(camera, world, canvasRect) {
        this._a11yTmpNdc.copy(world).project(camera);
        return {
            x: canvasRect.left + (this._a11yTmpNdc.x * 0.5 + 0.5) * canvasRect.width,
            y: canvasRect.top + (-this._a11yTmpNdc.y * 0.5 + 0.5) * canvasRect.height
        };
    }
    a11yGetTextMeasureCtx() {
        if (typeof document === "undefined")
            return null;
        if (!this._a11yTextMeasureCanvas) {
            try {
                this._a11yTextMeasureCanvas = document.createElement("canvas");
            }
            catch {
                this._a11yTextMeasureCanvas = null;
            }
        }
        if (this._a11yTextMeasureCanvas && !this._a11yTextMeasureCtx) {
            try {
                this._a11yTextMeasureCtx = this._a11yTextMeasureCanvas.getContext("2d");
            }
            catch {
                this._a11yTextMeasureCtx = null;
            }
        }
        return this._a11yTextMeasureCtx;
    }
    // Computes a tight UV-rect around the *drawn text* inside drawTextTextureFit()'s canvas.
    // This is used to make the Title highlight match the real text bounds (not the padded texture plane).
    a11yGetCenteredTextUvRect(text, isSub, basePx, maxWidthPx) {
        const t = String(text ?? "");
        const key = `${isSub ? "sub" : "title"}|${basePx}|${Math.round(maxWidthPx)}|${t}`;
        const cached = this._a11yTitleUvCache.get(key);
        if (cached)
            return cached;
        const ctx = this.a11yGetTextMeasureCtx();
        if (!ctx) {
            const full = { u0: 0, v0: 0, u1: 1, v1: 1 };
            this._a11yTitleUvCache.set(key, full);
            return full;
        }
        // Keep this in sync with drawTextTextureFit()
        const PAD = 140;
        const W = Math.max(1024, Math.floor(maxWidthPx + PAD * 2));
        const H = isSub ? 300 : 420;
        const weight = isSub ? 600 : 800;
        let px = basePx;
        const setFont = () => { ctx.font = `${weight} ${px}px ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial`; };
        setFont();
        // Fit width
        while (ctx.measureText(t).width > maxWidthPx && px > 42) {
            px -= 4;
            setFont();
        }
        // Ellipsis clamp
        let draw = t;
        while (ctx.measureText(draw).width > maxWidthPx && draw.length > 4) {
            draw = draw.slice(0, draw.length - 2) + "…";
        }
        const w = Math.max(1, ctx.measureText(draw).width);
        // Approx text height. We intentionally keep it tight; the DOM highlight adds its own padding.
        const textH = Math.max(1, px * 1.10);
        // Small in-text pad (in canvas px) to avoid clipping on very thin glyphs.
        const padPx = 6;
        const w2 = w + padPx * 2;
        const h2 = textH + padPx * 2;
        let u0 = (W * 0.5 - w2 * 0.5) / W;
        let u1 = (W * 0.5 + w2 * 0.5) / W;
        let v0 = (H * 0.5 - h2 * 0.5) / H;
        let v1 = (H * 0.5 + h2 * 0.5) / H;
        // Clamp
        u0 = Math.max(0, Math.min(1, u0));
        u1 = Math.max(0, Math.min(1, u1));
        v0 = Math.max(0, Math.min(1, v0));
        v1 = Math.max(0, Math.min(1, v1));
        // Ensure ordering
        const out = { u0: Math.min(u0, u1), v0: Math.min(v0, v1), u1: Math.max(u0, u1), v1: Math.max(v0, v1) };
        this._a11yTitleUvCache.set(key, out);
        return out;
    }
    a11yGetTitleTextUvRect(title) {
        const maxLabelW = this.#opts.cardWidth * 0.86 * 512;
        return this.a11yGetCenteredTextUvRect(title, false, 128, maxLabelW);
    }
    a11yDispatchManualHover(action, detail) {
        try {
            window.dispatchEvent(new CustomEvent("a11y:manual-hover", { detail: { action, ...detail } }));
        }
        catch { }
    }
    _dispatchA11yCardSession(detail) {
        try {
            window.dispatchEvent(new CustomEvent("jamos:a11y-card-session", { detail }));
        }
        catch { }
    }
    _dispatchA11yCardSessionCancel() {
        if (this._a11yHoveredCardIndex < 0)
            return;
        try {
            window.dispatchEvent(new CustomEvent("jamos:a11y-card-session-cancel", { detail: { token: this._a11yCardSessionToken } }));
        }
        catch { }
    }
    a11ySlots() {
        return CardRail._A11Y_SLOTS;
    }
    a11yLeaveSlot(slot) {
        const lastId = this._a11yLastIdBySlot[slot] ?? null;
        if (!lastId)
            return;
        const ctx = this._a11yLastContextBySlot[slot] || "ui";
        this.a11yDispatchManualHover("leave", { id: lastId, context: ctx, slot });
        this._a11yLastIdBySlot[slot] = null;
        delete this._a11yLastContextBySlot[slot];
    }
    a11yLeaveAll() {
        this._a11yWasTitleHit = false;
        for (const s of this.a11ySlots())
            this.a11yLeaveSlot(s);
    }
    a11yFinalizeSlots(active) {
        for (const s of this.a11ySlots()) {
            if (!active.has(s))
                this.a11yLeaveSlot(s);
        }
    }
    // Backwards compatibility for older callers
    a11yLeaveIfNeeded() {
        this.a11yLeaveAll();
    }
    a11yFindFolderScreenRefFromObject(obj) {
        let cur = obj;
        while (cur) {
            const ud = cur.userData;
            const ref = ud?.__jamosFolderScreenRef ?? ud?.__folderScreenRef ?? null;
            if (ref)
                return ref;
            if (cur === this.object3d)
                break;
            cur = cur.parent;
        }
        return null;
    }
    // Ã¢Ëœâ€¦ PUBLIC A11Y HOVER ENTRY POINT (Called by Main Loop)
    // Ã¢Ëœâ€¦ PUBLIC A11Y HOVER ENTRY POINT (Called by Main Loop)
    updateA11yHover(raycaster) {
        if (!this.a11yIsHoverPipelineActive()) {
            this._dispatchA11yCardSessionCancel();
            this.a11yLeaveAll();
            this._a11yHoveredCardIndex = -1;
            return;
        }
        const hits = raycaster.intersectObjects(this.object3d.children, true);
        if (hits.length === 0) {
            this._dispatchA11yCardSessionCancel();
            this.a11yLeaveAll();
            this._a11yHoveredCardIndex = -1;
            return;
        }
        const closest = hits[0];
        const obj = closest.object;
        // Identify Card Owner (Traverse up to find which card group we are in)
        let cardIndex = -1;
        let curr = obj;
        while (curr) {
            const ud = curr.userData;
            if (typeof ud?._cardIndex === "number") {
                cardIndex = ud._cardIndex;
                break;
            }
            if (typeof ud?.cardIndex === "number") {
                cardIndex = ud.cardIndex;
                break;
            } // descBg uses this
            if (curr.parent === this.object3d) {
                const name = curr.name || "";
                if (name.startsWith("Card_")) {
                    const n = parseInt(name.split("_")[1]);
                    if (Number.isFinite(n))
                        cardIndex = n;
                }
                break;
            }
            curr = curr.parent;
        }
        if (cardIndex === -1) {
            // Fallback: folder screen meshes may not carry _cardIndex. If we can find a screenRef,
            // map it back to the owning card so we don't reset hover sessions.
            const ref = this.a11yFindFolderScreenRefFromObject(obj);
            if (ref) {
                for (let i = 0; i < this.#cards.length; i++) {
                    const sc = this.getFolderScreenAt(i) || this.#cards[i]?.docFolder?.screen || null;
                    if (sc === ref) {
                        cardIndex = i;
                        break;
                    }
                }
            }
            if (cardIndex === -1) {
                this._dispatchA11yCardSessionCancel();
                this.a11yLeaveAll();
                this._a11yHoveredCardIndex = -1;
                return;
            }
        }
        const c = this.#cards[cardIndex];
        const item = this.#items[cardIndex];
        const cam = raycaster.camera;
        const canvasRect = this.a11yGetCanvasRect();
        // New hover session begins when we enter a card (anywhere on the card frame)
        const isNewCardSession = (this._a11yHoveredCardIndex !== cardIndex);
        if (isNewCardSession) {
            this._dispatchA11yCardSessionCancel();
            this.a11yLeaveAll();
            this._a11yHoveredCardIndex = cardIndex;
            this._a11yCardSessionToken++;
            // Build rects for the session payload (title + body) even if user is hovering only the frame.
            let titleRect = { x: 0, y: 0, w: 1, h: 1 };
            let bodyRect = { x: 0, y: 0, w: 1, h: 1 };
            const labelObj = c?.label;
            if (labelObj && item) {
                const uvRect = this.a11yGetTitleTextUvRect(String(item.label || ""));
                titleRect = this._calcScreenRectFromObjectUVRect(labelObj, cam, canvasRect, uvRect);
            }
            else {
                const t = c?.plane || obj;
                titleRect = this._calcScreenRectFromObject(t, cam, canvasRect);
            }
            if (c?.descBg) {
                bodyRect = this._calcScreenRectFromObject(c.descBg, cam, canvasRect);
            }
            else {
                bodyRect = titleRect;
            }
            const plane = c?.plane;
            let frameRect = null;
            if (plane) {
                const minSide = Math.max(1e-3, Math.min(this.#opts.cardWidth, this.#opts.cardHeight));
                const cornerRel = THREE.MathUtils.clamp((this.#opts.cornerRadius / minSide), 0.0, 0.45);
                const uvRect = { u0: cornerRel, v0: cornerRel, u1: 1 - cornerRel, v1: 1 - cornerRel };
                frameRect = this._calcScreenRectFromObjectUVRect(plane, cam, canvasRect, uvRect);
            }
            this._dispatchA11yCardSession({
                cardIndex,
                token: this._a11yCardSessionToken,
                titleText: String(item?.label ?? ""),
                bodyText: String(item?.desc ?? ""),
                titleRect,
                bodyRect,
                frameRect: frameRect || undefined,
            });
        }
        const active = new Set();
        // Helper: is the ray actually over the title mesh?
        let isTitleHit = false;
        if (c && c.label) {
            let t = obj;
            const labelObj = c.label;
            while (t) {
                if (t === labelObj) {
                    isTitleHit = true;
                    break;
                }
                if (t === this.object3d)
                    break;
                t = t.parent;
            }
        }
        // Helper: is the ray actually over the cyan description box mesh?
        let isDescHit = false;
        if (c && c.descBg) {
            let t = obj;
            const descObj = c.descBg;
            while (t) {
                if (t === descObj) {
                    isDescHit = true;
                    break;
                }
                if (t === this.object3d)
                    break;
                t = t.parent;
            }
        }
        // 1) Always show Card Frame (silent, concurrent context)
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        if (c && c.plane) {
            const plane = c.plane;
            const { uvRect, cornerRel } = this._a11yCardFrameUvAndCornerRel();
            // Compute a tight rect that matches the rendered card border stroke (ignores glow/texture padding).
            const box = this._calcScreenRectFromObjectUVRect(plane, cam, canvasRect, uvRect);
            // Provide a screen-space corner radius so the DOM highlight matches the shader-rounded frame.
            const cornerRadiusPx = Math.max(0, cornerRel * Math.min(box.w, box.h / Math.max(1, plane.scale.y)));
            this._fireA11yEvent(`card_frame_${cardIndex}`, "", box, "rail", "card", "rect", { cornerRadiusPx });
            active.add("card");
        }
        const docFolder = c?.docFolder ?? null;
        const isFolderOpen = !!docFolder && (!!docFolder.isOpen || !!docFolder.isClosing || (typeof c.folderOpenFactor === "number" && c.folderOpenFactor > 0.02));
        // Track per-card folder open transitions (used to auto-read folder content once).
        const wasFolderOpen = !!this._a11yFolderWasOpen[cardIndex];
        const becameFolderOpen = isFolderOpen && !wasFolderOpen;
        this._a11yFolderWasOpen[cardIndex] = !!isFolderOpen;
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // 2) Precise Folder Screen Hits (icons/rows inside the folder)
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        let preciseFolderItemFired = false;
        const screenRef = this.a11yFindFolderScreenRefFromObject(obj);
        if (screenRef && typeof screenRef.getA11yHitFromUV === "function" && closest.uv) {
            const a11yHit = screenRef.getA11yHitFromUV(closest.uv);
            if (a11yHit && a11yHit.uvRect) {
                // If this is the folder content region, speak the folder/body typing text (NOT the project title).
                const hitId = String(a11yHit.id ?? "");
                if (hitId === "folder:content") {
                    const screenAny = screenRef;
                    const body = this._a11yGetFolderContentText(screenAny);
                    if (body)
                        a11yHit.label = body;
                }
                const fired = this._dispatchFolderScreenHit(screenRef, a11yHit, cam, canvasRect);
                if (fired) {
                    active.add("folderItem");
                    preciseFolderItemFired = true;
                }
            }
        }
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // 3) Auto Folder Window Highlight (silent) + Auto Folder Focus Speech
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        if (isFolderOpen) {
            const screen = this.getFolderScreenAt(cardIndex) || c?.docFolder?.screen || null;
            // 3a) Always highlight the folder chrome/window while open (silent).
            if (screen && typeof screen.getA11yWindowUVRect === "function") {
                const chrome = screen.getA11yWindowUVRect();
                const hit = { id: `folder:chrome:auto:${cardIndex}`, label: "", shape: "rect", uvRect: chrome, context: "folder" };
                const fired = this._dispatchFolderScreenHit(screen, hit, cam, canvasRect, "folderWindow", "");
                if (fired)
                    active.add("folderWindow");
            }
            else {
                // Fallback: approximate with the folder mesh bounds.
                const folderMesh = c.docFolder || c.plane;
                if (folderMesh) {
                    const box = this._calcScreenRectFromObject(folderMesh, cam, canvasRect);
                    this._fireA11yEvent(`folder_auto_${cardIndex}`, "", box, "folder", "folderWindow", "rect");
                    active.add("folderWindow");
                }
            }
            // 3b) Auto-read folder typing/body text ON OPEN, and re-read on re-enter hover of the content region.
            // We never speak the project title here.
            const nowMs = (typeof performance !== "undefined" && typeof performance.now === "function") ? performance.now() : Date.now();
            const shouldAutoSpeakFolderBody = (becameFolderOpen ||
                (this._a11yForceFolderAutoSpeakCardIndex === cardIndex && nowMs >= (this._a11yForceFolderAutoSpeakAtMs + 50)));
            if (shouldAutoSpeakFolderBody && screen) {
                const body = this._a11yGetFolderContentText(screen);
                // If we have body text, target the folder content region. Otherwise, fall back to focused item if available.
                if (body) {
                    const uvRect = this._a11yProbeFolderContentUVRect(screen) ||
                        (typeof screen.getA11yWindowUVRect === "function" ? screen.getA11yWindowUVRect() : null) ||
                        { u0: 0.06, u1: 0.94, v0: 0.10, v1: 0.90 };
                    // Force an "enter" so AccessibilityManager speaks immediately, even if IDs match.
                    this._a11yLastIdBySlot["folderItem"] = null;
                    const hit = { id: `folder:content:auto:${cardIndex}`, label: body, shape: "rect", uvRect, context: "folder" };
                    const fired = this._dispatchFolderScreenHit(screen, hit, cam, canvasRect, "folderItem");
                    if (fired)
                        active.add("folderItem");
                }
                else if (!preciseFolderItemFired && typeof screen.getA11yFocusedItem === "function") {
                    const focus = screen.getA11yFocusedItem();
                    if (focus && focus.uvRect) {
                        // Force enter so it speaks once on open.
                        this._a11yLastIdBySlot["folderItem"] = null;
                        const fired = this._dispatchFolderScreenHit(screen, focus, cam, canvasRect, "folderItem");
                        if (fired)
                            active.add("folderItem");
                    }
                }
                // Clear pending flag after attempting the auto-read.
                if (this._a11yForceFolderAutoSpeakCardIndex === cardIndex) {
                    this._a11yForceFolderAutoSpeakCardIndex = -1;
                    this._a11yForceFolderAutoSpeakAtMs = 0;
                }
            }
        }
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // 4) Cyan Description Box (ONLY when explicitly hovered; suppressed while folder is open)
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        if (!isFolderOpen && isDescHit && c && c.descBg && item?.desc) {
            const box = this._calcScreenRectFromObject(c.descBg, cam, canvasRect);
            this._fireA11yEvent(`desc_${cardIndex}`, String(item.desc), box, "rail", "doc");
            active.add("doc");
        }
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        // 5) Card Title (ONLY when explicitly hovered; suppressed while folder is open)
        // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
        if (!isFolderOpen && isTitleHit && c && item) {
            const titleEdge = !!isTitleHit && !this._a11yWasTitleHit;
            // When explicitly re-hovering the title mesh, force an "enter" so AccessibilityManager speaks again.
            if (titleEdge)
                this._a11yLastIdBySlot["primary"] = null;
            const labelObj = c.label;
            let box;
            if (labelObj) {
                const uvRect = this.a11yGetTitleTextUvRect(String(item.label || ""));
                box = this._calcScreenRectFromObjectUVRect(labelObj, cam, canvasRect, uvRect);
            }
            else {
                const titleTarget = c.plane || obj;
                box = this._calcScreenRectFromObject(titleTarget, cam, canvasRect);
            }
            this._fireA11yEvent(`card_title_${cardIndex}`, String(item.label || "Card"), box, "rail", "primary");
            active.add("primary");
        }
        // Track title-hit edge so explicit re-hover can re-speak.
        this._a11yWasTitleHit = !!isTitleHit;
        // Clear any slots that were active last frame but not this frame.
        this.a11yFinalizeSlots(active);
    }
    _a11yGetFolderContentText(screen) {
        if (!screen)
            return "";
        // Prefer visible (typing) text when available.
        const tryCall = (fnName) => {
            try {
                const fn = screen[fnName];
                if (typeof fn === "function") {
                    const v = fn.call(screen);
                    if (typeof v === "string")
                        return v.trim();
                }
            }
            catch { }
            return "";
        };
        // Most important: current visible typewriter/body text.
        let t = tryCall("getActiveBodyVisibleText");
        if (t)
            return t;
        // Fallbacks used by some builds.
        t = tryCall("getAgentTypingStreamText");
        if (t)
            return t;
        t = tryCall("getActiveBodyFullText");
        if (t)
            return t;
        t = tryCall("getA11yContentText");
        if (t)
            return t;
        return "";
    }
    _a11yProbeFolderContentUVRect(screen) {
        if (!screen || typeof screen.getA11yHitFromUV !== "function")
            return null;
        // Try a few UVs that are very likely to land in the content region (avoids top chrome buttons).
        const probes = [
            this._a11yProbeUv0,
            this._a11yProbeUv1,
            this._a11yProbeUv2,
            this._a11yProbeUv3,
            this._a11yProbeUv4,
        ];
        for (let i = 0; i < probes.length; i++) {
            const hit = screen.getA11yHitFromUV(probes[i]);
            if (!hit || !hit.uvRect)
                continue;
            const id = String(hit.id ?? "");
            // We only accept the content/chrome/window regions (not buttons, not grid icons).
            if (id === "folder:content" || id === "folder:chrome" || id === "folder:window") {
                return hit.uvRect;
            }
        }
        return null;
    }
    _dispatchFolderScreenHit(screenRef, a11yHit, cam, canvasRect, slot = "folderItem", overrideText) {
        const { u0, v0, u1, v1 } = a11yHit.uvRect;
        const p0 = screenRef.getWorldPointFromFullUV(u0, v0, this._a11yTmpW0);
        const p1 = screenRef.getWorldPointFromFullUV(u1, v0, this._a11yTmpW1);
        const p2 = screenRef.getWorldPointFromFullUV(u1, v1, this._a11yTmpW2);
        const p3 = screenRef.getWorldPointFromFullUV(u0, v1, this._a11yTmpW3);
        if (p0 && p1 && p2 && p3) {
            const s0 = this.a11yProjectToPage(cam, p0, canvasRect);
            const s1 = this.a11yProjectToPage(cam, p1, canvasRect);
            const s2 = this.a11yProjectToPage(cam, p2, canvasRect);
            const s3 = this.a11yProjectToPage(cam, p3, canvasRect);
            const minX = Math.min(s0.x, s1.x, s2.x, s3.x);
            const maxX = Math.max(s0.x, s1.x, s2.x, s3.x);
            const minY = Math.min(s0.y, s1.y, s2.y, s3.y);
            const maxY = Math.max(s0.y, s1.y, s2.y, s3.y);
            const label = (overrideText !== undefined) ? String(overrideText) : String(a11yHit.label ?? "");
            const shapeRaw = String(a11yHit.shape ?? "rect").toLowerCase();
            const shape = (shapeRaw === "circle") ? "circle" : (shapeRaw === "pill") ? "pill" : "rect";
            this._fireA11yEvent(String(a11yHit.id), label, { x: minX, y: minY, w: maxX - minX, h: maxY - minY }, "folder", slot, shape);
            return true;
        }
        return false;
    }
    _calcScreenRectFromObject(obj, cam, canvasRect) {
        if (!obj.geometry.boundingBox)
            obj.geometry.computeBoundingBox();
        const bb = obj.geometry.boundingBox;
        const corners = [
            new THREE.Vector3(bb.min.x, bb.min.y, 0).applyMatrix4(obj.matrixWorld),
            new THREE.Vector3(bb.max.x, bb.min.y, 0).applyMatrix4(obj.matrixWorld),
            new THREE.Vector3(bb.max.x, bb.max.y, 0).applyMatrix4(obj.matrixWorld),
            new THREE.Vector3(bb.min.x, bb.max.y, 0).applyMatrix4(obj.matrixWorld)
        ];
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const p of corners) {
            const s = this.a11yProjectToPage(cam, p, canvasRect);
            minX = Math.min(minX, s.x);
            maxX = Math.max(maxX, s.x);
            minY = Math.min(minY, s.y);
            maxY = Math.max(maxY, s.y);
        }
        return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    }
    _calcScreenRectFromObjectUVRect(obj, cam, canvasRect, uvRect) {
        const mesh = obj;
        const geom = mesh.geometry;
        if (!geom)
            return this._calcScreenRectFromObject(obj, cam, canvasRect);
        if (!geom.boundingBox)
            geom.computeBoundingBox();
        const bb = geom.boundingBox;
        if (!bb)
            return this._calcScreenRectFromObject(obj, cam, canvasRect);
        const min = bb.min;
        const max = bb.max;
        const lerp = (a, b, t) => a + (b - a) * t;
        const pLocal = this._tmpUvLocal;
        const pWorld = this._tmpUvWorld;
        const project = (u, v) => {
            pLocal.set(lerp(min.x, max.x, u), lerp(min.y, max.y, v), 0);
            pWorld.copy(pLocal).applyMatrix4(obj.matrixWorld);
            return this.a11yProjectToPage(cam, pWorld, canvasRect);
        };
        const u0 = Math.min(uvRect.u0, uvRect.u1);
        const u1 = Math.max(uvRect.u0, uvRect.u1);
        const v0 = Math.min(uvRect.v0, uvRect.v1);
        const v1 = Math.max(uvRect.v0, uvRect.v1);
        const pts = [project(u0, v0), project(u1, v0), project(u1, v1), project(u0, v1)];
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const p of pts) {
            minX = Math.min(minX, p.x);
            maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y);
            maxY = Math.max(maxY, p.y);
        }
        return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    }
    _a11yCardFrameUvAndCornerRel() {
        // ── CACHED (invalidated per frame) ──
        if (this._cA11yFrameUv)
            return this._cA11yFrameUv;
        return (this._cA11yFrameUv = this._a11yCardFrameUvAndCornerRelImpl());
    }
    _a11yCardFrameUvAndCornerRelImpl() {
        const { fw, fh } = this.#frameDims();
        const safeW = Math.max(0.1, fw);
        const safeH = Math.max(0.1, fh);
        // Mirror drawRoundedCardTexture() sizing logic.
        const ch = 1024;
        const cw = Math.max(64, Math.round(ch * (safeW / safeH)));
        const minDim = Math.min(cw, ch);
        const glowPx = Math.max(8, this.#opts.cardGlow * 0.18 * minDim) *
            Math.max(0.2, this.#opts.glowGain);
        // drawRoundedCardTexture() renders the visible border stroke at an inset of (glowPx + 10).
        const insetPx = glowPx + 10;
        const uPad = Math.min(0.45, Math.max(0, insetPx / cw));
        const vPad = Math.min(0.45, Math.max(0, insetPx / ch));
        let rr = 4;
        if (this.#opts.roundedCorners) {
            const radius = this.#opts.cornerRadius;
            if (radius > 10)
                rr = radius * (ch / 1024);
            else
                rr = ((radius * 2.0) / Math.max(safeW, safeH)) * minDim;
            rr = Math.max(6, Math.min(rr, minDim * 0.5));
        }
        const cornerRel = Math.max(0, Math.min(0.5, rr / minDim));
        return { uvRect: { u0: uPad, v0: vPad, u1: 1 - uPad, v1: 1 - vPad }, cornerRel };
    }
    _a11yCardInnerFillUvAndCornerRel() {
        if (this._cA11yInnerUv)
            return this._cA11yInnerUv;
        return (this._cA11yInnerUv = this._a11yCardInnerFillUvAndCornerRelImpl());
    }
    _a11yCardInnerFillUvAndCornerRelImpl() {
        const { fw, fh } = this.#frameDims();
        const safeW = Math.max(0.1, fw);
        const safeH = Math.max(0.1, fh);
        const ch = 1024;
        const cw = Math.max(64, Math.round(ch * (safeW / safeH)));
        const minDim = Math.min(cw, ch);
        const glowPx = Math.max(8, this.#opts.cardGlow * 0.18 * minDim) *
            Math.max(0.2, this.#opts.glowGain);
        const bw = Math.max(2, this.#opts.borderWidth * minDim);
        const outerInsetPx = glowPx + 10;
        const innerInsetPx = outerInsetPx + bw;
        const uPad = Math.min(0.48, Math.max(0, innerInsetPx / cw));
        const vPad = Math.min(0.48, Math.max(0, innerInsetPx / ch));
        let rr = 4;
        if (this.#opts.roundedCorners) {
            const radius = this.#opts.cornerRadius;
            if (radius > 10)
                rr = radius * (ch / 1024);
            else
                rr = ((radius * 2.0) / Math.max(safeW, safeH)) * minDim;
            rr = Math.max(6, Math.min(rr, minDim * 0.5));
        }
        const innerCornerPx = Math.max(0, rr - bw);
        const cornerRel = Math.max(0, Math.min(0.5, innerCornerPx / minDim));
        return { uvRect: { u0: uPad, v0: vPad, u1: 1 - uPad, v1: 1 - vPad }, cornerRel };
    }
    a11yPriorityForSlot(slot) {
        // Must align with AccessibilityManager.getPriorityForSlot()
        switch (slot) {
            case "dockFolder": return 420;
            case "dockHover": return 400;
            case "doc": return 300;
            case "folderItem": return 360;
            case "folderWindow": return 340;
            case "primary": return 320;
            case "playlistHover": return 290;
            case "subsectionIcon": return 210;
            case "card": return 0;
            default: return 0;
        }
    }
    _fireA11yEvent(id, text, rect, context, slot = "primary", shape, extra) {
        const last = this._a11yLastIdBySlot[slot] ?? null;
        const action = (last === id) ? "move" : "enter";
        this._a11yLastIdBySlot[slot] = id;
        this._a11yLastContextBySlot[slot] = context;
        const priority = this.a11yPriorityForSlot(slot);
        this.a11yDispatchManualHover(action, { id, text, rect, context, slot, priority, shape, ...(extra ?? {}) });
    }
    // Keeping this for backwards compatibility if legacy code calls it directly.
    // Public so TS doesn't flag it as unused (it may be invoked by older builds / reflection).
    a11yHandleFolderScreenHit(_raycaster, _hit) {
        // Legacy no-op: logic moved to updateA11yHover().
    }
    // --------------------------------------------------------------------------
    // Agent / Mutex Support: expose projected rects so the Autonomous Agent can
    // "borrow" the orange A11Y highlight pipeline with PERFECT sizing.
    // --------------------------------------------------------------------------
    /** UV-rect of the *visible* card frame inside the padded card texture. */
    getCardFrameUvRect() {
        return this._a11yCardFrameUvAndCornerRel().uvRect;
    }
    getWebBrowsingPoseState(index) {
        const card = this.#cards[index];
        const group = card?.group;
        const railMode = this.layout === "rail";
        const row = Math.floor(index / this.gridCols);
        const expectedY = railMode ? 0 : this.gridYOffset - row * this.getGridStrideY();
        const expectedZ = railMode || this._portraitProfile ? 0 : -row * this.gridZStep;
        const expectedScale = (railMode ? Math.max(0.45, this.#opts.scale) : this.gridScale * this.#opts.scale)
            * (this._portraitProfile?.factor ?? this.getAboutWebPresentationFactor());
        const zenith = this.isZenithExpanded() || (group?.userData?.__zenithT ?? 0) > .001;
        const focusAtRest = !railMode || (Math.abs(this.index - index) < .015 && Math.abs(this.targetIndex - index) < .015);
        const poseAtRest = group && Math.abs(group.position.y - expectedY) < .015
            && Math.abs(group.position.z - expectedZ) < .015 && Math.abs(group.scale.x - expectedScale) < .015
            && Math.abs(card.plane.scale.y - (this._portraitProfile?.frameY ?? 1)) < .003;
        return zenith ? "zenith" : focusAtRest && poseAtRest ? "settled" : "animating";
    }

    /** Tight page-rect of the visible card frame (matches the rendered border stroke). */
    getCardFramePageRect(cardIndex, camera, layoutViewport = null) {
        const idx = Math.floor(cardIndex);
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return null;
        const cam = camera || window.__JAMOS_CAMERA__ || null;
        if (!cam)
            return null;
        const c = this.#cards[idx];
        const plane = c?.plane;
        if (!plane)
            return null;
        try {
            plane.updateWorldMatrix?.(true, false);
        }
        catch { }
        try {
            cam.updateMatrixWorld?.(true);
        }
        catch { }
        const canvasRect = layoutViewport ?? this.a11yGetCanvasRect();
        const { uvRect, cornerRel } = this._a11yCardFrameUvAndCornerRel();
        const box = this._calcScreenRectFromObjectUVRect(plane, cam, canvasRect, uvRect);
        const cornerRadiusPx = Math.max(0, cornerRel * Math.min(box.w, box.h / Math.max(1, plane.scale.y)));
        return { rect: box, cornerRadiusPx };
    }
    /** Tight page-rect of the inner card fill (matches the frosted fill footprint inside the blue stroke). */
    getCardInnerFillPageRect(cardIndex, camera) {
        const idx = Math.floor(cardIndex);
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return null;
        const cam = camera || window.__JAMOS_CAMERA__ || null;
        if (!cam)
            return null;
        const c = this.#cards[idx];
        const plane = c?.plane;
        if (!plane)
            return null;
        try {
            plane.updateWorldMatrix?.(true, false);
        }
        catch { }
        try {
            cam.updateMatrixWorld?.(true);
        }
        catch { }
        const canvasRect = this.a11yGetCanvasRect();
        const { uvRect, cornerRel } = this._a11yCardInnerFillUvAndCornerRel();
        const outer = this.getCardFrameUvRect();
        const frameY = Math.max(1, plane.scale.y);
        const physicalV0 = outer.v0 + (uvRect.v0 - outer.v0) / frameY;
        const box = this._calcScreenRectFromObjectUVRect(plane, cam, canvasRect,
            frameY === 1 ? uvRect : { ...uvRect, v0:physicalV0, v1:1-physicalV0 });
        const cornerRadiusPx = Math.max(0, cornerRel * Math.min(box.w, box.h / Math.max(1, plane.scale.y)));
        return { rect: box, cornerRadiusPx };
    }
    /** Tight page-rect for the Title label text (matches your existing A11Y title highlight sizing). */
    getCardTitlePageRect(cardIndex, camera) {
        const idx = Math.floor(cardIndex);
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return null;
        const cam = camera || window.__JAMOS_CAMERA__ || null;
        if (!cam)
            return null;
        const c = this.#cards[idx];
        const item = this.#items?.[idx];
        const labelObj = c?.label;
        if (!labelObj)
            return null;
        try {
            labelObj.updateWorldMatrix?.(true, false);
        }
        catch { }
        try {
            cam.updateMatrixWorld?.(true);
        }
        catch { }
        const canvasRect = this.a11yGetCanvasRect();
        const uvRect = this.a11yGetTitleTextUvRect(String(item?.label ?? ""));
        return this._calcScreenRectFromObjectUVRect(labelObj, cam, canvasRect, uvRect);
    }
    /** Page-rect for the Cyan Description box background (matches your existing A11Y cyan highlight). */
    getCardDescPageRect(cardIndex, camera) {
        const idx = Math.floor(cardIndex);
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return null;
        const cam = camera || window.__JAMOS_CAMERA__ || null;
        if (!cam)
            return null;
        const c = this.#cards[idx];
        const bg = c?.descBg;
        if (!bg)
            return null;
        try {
            bg.updateWorldMatrix?.(true, false);
        }
        catch { }
        try {
            cam.updateMatrixWorld?.(true);
        }
        catch { }
        const canvasRect = this.a11yGetCanvasRect();
        return this._calcScreenRectFromObject(bg, cam, canvasRect);
    }
    /** AgentScanningShield support: expose the live card plane for attachment. */
    getCardPlane(cardIndex) {
        const idx = Math.floor(cardIndex);
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return null;
        return this.#cards[idx]?.plane || null;
    }
    /** AgentScanningShield support: expose the live card group for attachment. */
    getCardGroup(cardIndex) {
        const idx = Math.floor(cardIndex);
        if (!Number.isFinite(idx) || idx < 0 || idx >= this.#cards.length)
            return null;
        return this.#cards[idx]?.group || null;
    }
    // #region Portrait contents. The existing host owns animation and lazy assets.
    #syncPortraitFrameBands(c) {
        const frameY = c.plane.scale.y;
        switch (frameY === 1) {
            case true:
                c.__portraitFrameGeometry?.dispose();
                c.__portraitFrameGeometry && (c.plane.geometry = this._sharedGeo, c.depthOccluder.geometry = this._sharedGeo,
                    delete c.__portraitFrameGeometry, delete c.__portraitFrameBandKey);
                return;
        }
        const { width, height } = this._sharedGeo.parameters;
        const { uvRect, cornerRel } = this._a11yCardFrameUvAndCornerRel();
        const cornerBand = cornerRel * Math.min(width, height) / height;
        const key = [frameY, width, height, uvRect.v0, cornerBand].join("|");
        switch (key === c.__portraitFrameBandKey && c.plane.geometry === c.__portraitFrameGeometry) { case true: return; }
        const old = c.__portraitFrameGeometry;
        const geo = old?.parameters.width === width && old?.parameters.height === height ? old : new THREE.PlaneGeometry(width, height, 1, 5);
        old !== geo && old?.dispose();
        const bands = resolvePortraitFrameBands(uvRect.v0, cornerBand, frameY);
        const pos = geo.attributes.position, uv = geo.attributes.uv;
        bands.source.forEach((v, row) => {
            const y = (bands.target[row] - .5) * height;
            const a = (5 - row) * 2;
            pos.setY(a, y); pos.setY(a + 1, y);
            uv.setY(a, v); uv.setY(a + 1, v);
        });
        pos.needsUpdate = true; uv.needsUpdate = true;
        c.__portraitFrameGeometry = geo;
        c.__portraitFrameBandKey = key;
        c.plane.geometry = geo;
        c.depthOccluder.geometry = geo;
    }
    #resolvePortraitInterior(c) {
        const p = this._portraitProfile;
        switch (p === null) { case true: return null; }
        const dims = c.plane.geometry.parameters, outer = this.getCardFrameUvRect();
        const uv = this._a11yCardInnerFillUvAndCornerRel().uvRect;
        const width = dims.width * Math.abs(uv.u1 - uv.u0);
        const border = dims.height * (uv.v0 - outer.v0);
        const top = dims.height * (outer.v1 - .5) * c.plane.scale.y - border;
        const bottom = dims.height * (outer.v0 - .5) * c.plane.scale.y + border;
        return resolvePortraitInterior({width, top, bottom,
            labelHeight: c.label?.geometry.parameters.height ?? .18,
            titleSideReserve: width * .12 * (c.group.userData.__zenithT ?? 0),
            labelInkWidth: (c.label?.geometry.parameters.width ?? 0) * Number(c.labelTex?.image?.dataset?.inkWidth ?? c.labelTex?.image?.width ?? 1) / Math.max(1, c.labelTex?.image?.width ?? 1),
            subtitleHeight: c.sub?.geometry.parameters.height ?? 0,
            iconCount: c.jamosDock && getProjectOverlayIcons() === 'hidden' ? 0 : c.iconSprites?.length ?? 0, iconSize: c.iconH ?? .26,
            mediaWidth: c.mediaPlane?.geometry.parameters.width ?? width,
            mediaHeight: c.mediaPlane?._stackH ?? 1,
            contentWidth: this.#opts.cardWidth * .90 + .1,
            descriptionHeight: Math.max(c.descSprite?.geometry.parameters.height ?? 0, c.descBg?.geometry.parameters.height ?? 0),
            descriptionWidth: Math.max(c.descSprite?.geometry.parameters.width ?? 0, c.descBg?.geometry.parameters.width ?? 0),
            dockHeight: c.jamosDock?.geometry.parameters.height ?? 0,
            folderProgress: c.folderOpenFactor});
    }
    #applyPortraitInterior(c, dt, active = false) {
        switch (this._portraitProfile === null && c.__portraitContentPose == null) { case true: return; }
        const interior = this.#resolvePortraitInterior(c);
        // Keep tweened root ownership explicit when a resize retires portrait.
        const dock = c.jamosDock;
        const folder = c.docFolder;
        const density = interior?.dockScale ?? c.__legacyDockDensity ?? 1;
        const dockPose = dock ? c.__portraitDockPose ??= {y: dock.position.y, density: dock.scale.y} : null;
        const placeDock = y => {
            switch (dockPose === null) { case true: return; }
            dockPose.y = damp(dockPose.y, y, 14, dt);
            dockPose.density = damp(dockPose.density, density, 14, dt);
            Math.abs(dockPose.density - density) < .0001 && (dockPose.density = density);
            dock.position.y = dockPose.y;
            dock.setCardPresentationDensity(dockPose.density);
            active && interior && dock.tick(dt);
            c.dockIcon && (c.dockIcon.position.y = dock.position.y, c.dockIcon.scale.setScalar(dockPose.density));
        };
        const folderPose = folder ? c.__portraitFolderPose ??= {y: folder.position.y, scale: folder.scale.y, aspectY: 1} : null;
        const placeFolder = (y, scale, aspectY = 1) => {
            switch (folderPose === null) { case true: return; }
            folderPose.y = damp(folderPose.y, y, 14, dt);
            folderPose.scale = damp(folderPose.scale, scale, 14, dt);
            folder.position.y = folderPose.y;
            folderPose.aspectY = damp(folderPose.aspectY, aspectY, 14, dt);
            folder.setCardPresentationScale(folderPose.scale, folderPose.aspectY);
        };
        const media = c.mediaPlane;
        const mediaPose = media ? c.__portraitMediaPose ??= {y: media.position.y, scale: media.scale.x} : null;
        const animateMedia = (y, scale) => {
            switch (mediaPose === null) { case true: return; }
            mediaPose.y = damp(mediaPose.y, y, 12, dt);
            mediaPose.scale = damp(mediaPose.scale, scale, 12, dt);
            media.position.y = mediaPose.y;
            media.scale.setScalar(mediaPose.scale);
        };
        const authored = c.__portraitContentPose ?? new Map();
        switch (interior === null && authored.size === 0) { case true: return; }
        c.__portraitContentPose = authored;
        const place = (node, y, scale = 1) => {
            switch (node == null) { case true: return; }
            const original = authored.get(node) ?? {y: node.position.y, scale: node.scale.x, scaleY: node.scale.y, scaleZ: node.scale.z, liveY: node.position.y, liveX: node.scale.x, liveScaleY: node.scale.y, liveZ: node.scale.z};
            authored.set(node, original);
            const description = node === c.descSprite || node === c.descBg;
            const more = node === c.moreMenu?.group;
            const legacyY = description ? this.#bottomHeaderCenterY() : original.y;
            const legacyScale = more ? THREE.MathUtils.lerp(.92, 1, c.moreMenu.progress) : description ? 1 : original.scale;
            const legacyScaleY = more ? legacyScale : description
                ? Math.max(.01, Number((node === c.descSprite ? c.reverseDescTextScaleY : c.reverseDescScaleY) ?? 1))
                : original.scaleY;
            const legacyScaleZ = more || description ? legacyScale : original.scaleZ;
            original.targetY = interior ? y : legacyY;
            const boundedScale = interior && node !== c.label && !description ? Math.min(scale, interior.innerWidth / Math.max(.001, node.geometry?.parameters?.width ?? 0.001)) : scale;
            original.targetX = interior ? boundedScale : legacyScale;
            original.targetScaleY = interior ? boundedScale : legacyScaleY;
            original.targetZ = interior ? boundedScale : legacyScaleZ;
            const targetY = original.targetY;
            const targetScale = original.targetX;
            original.liveY = damp(original.liveY, targetY, 12, dt);
            original.liveX = damp(original.liveX, targetScale, 12, dt);
            original.liveScaleY = damp(original.liveScaleY, original.targetScaleY, 12, dt);
            original.liveZ = damp(original.liveZ, original.targetZ, 12, dt);
            node.position.y = original.liveY;
            node.scale.set(original.liveX, original.liveScaleY, original.liveZ);
        };
        place(c.label, interior?.titleY, interior?.titleScale);
        place(c.sub, interior?.subtitleY, interior?.chromeScale);
        c.iconSprites?.forEach(icon => place(icon, interior?.iconsY, interior?.chromeScale));
        const descriptionY = interior?.descriptionY;
        (interior === null || !dock) && (place(c.descSprite, descriptionY, interior?.descriptionScale), place(c.descBg, descriptionY, interior?.descriptionScale));
        // The More chooser uses the same available content band, preserving its
        // own child animations and hit objects.
        place(c.moreMenu?.group, interior ? (interior.mediaTop + interior.mediaBottom) / 2 : 0,
            interior ? Math.max(.15, Math.min(1.25, (interior.mediaTop - interior.mediaBottom) / Math.max(.01, this.#frameHeight() * .6))) : 1);
        switch (interior === null) {
            case true:
                const legacyDockY = c.__legacyDockY ?? dock?.position.y ?? 0;
                placeDock(legacyDockY);
                const legacyFolder = c.__legacyFolderPose;
                legacyFolder && placeFolder(legacyFolder.y, legacyFolder.scale, legacyFolder.aspectY ?? 1);
                const folderSettled = !legacyFolder || (Math.abs(folderPose.y - legacyFolder.y) < .0001 && Math.abs(folderPose.scale - legacyFolder.scale) < .0001 && Math.abs(folderPose.aspectY - (legacyFolder.aspectY ?? 1)) < .0001);
                const handheld = this.#handheldProjectSurface() === "mobile-landscape";
                switch (handheld && folderPose !== null && c.folderOpenFactor > .02) {
                    case true: {
                        const bounds = this.#projectLandscapeBounds(c, c.plane.scale.y);
                        const visualHeight = 1.8 * folderPose.scale * folderPose.aspectY;
                        const fitScale = Math.min(folderPose.scale, bounds.width / 5,
                            Math.max(.001, bounds.top - bounds.bottom) / (1.8 * folderPose.aspectY));
                        folderPose.scale = fitScale;
                        folderPose.y = Math.min(bounds.top, Math.max(bounds.bottom + Math.min(visualHeight, 1.8 * fitScale * folderPose.aspectY), folderPose.y));
                        folder.position.y = folderPose.y;
                        folder.setCardPresentationScale(fitScale, folderPose.aspectY);
                        this.#applyLandscapeFolderTypography(c, Math.max(fitScale, legacyFolder?.scale ?? fitScale), folderPose.aspectY);
                        break;
                    }
                    default:
                        !handheld && folderSettled && folder?.setCardPresentationScale(null);
                        !handheld && folder?.screen?.setPortraitTypography(null, folderPose?.aspectY ?? 1);
                }
                c.descSprite && (c.descSprite.material.opacity = 1);
                const legacyY = media?.position.y ?? 0, legacyScale = media?.scale.x ?? 1;
                animateMedia(legacyY, legacyScale);
                const mediaSettled = mediaPose === null || (Math.abs(mediaPose.y - legacyY) < .0001 && Math.abs(mediaPose.scale - legacyScale) < .0001);
                mediaSettled && folderSettled && (dockPose === null || dockPose.density === density && Math.abs(dockPose.y - (c.__legacyDockY ?? dockPose.y)) < .001) && [...authored.entries()].every(([node, pose]) =>
                    Math.abs(node.position.y - pose.targetY) < .0001 && Math.abs(node.scale.x - pose.targetX) < .0001
                    && Math.abs(node.scale.y - pose.targetScaleY) < .0001 && Math.abs(node.scale.z - pose.targetZ) < .0001)
                    && (authored.forEach((pose, node) => {node.position.y = pose.targetY;node.scale.set(pose.targetX, pose.targetScaleY, pose.targetZ);}), delete c.__portraitContentPose, delete c.__portraitMediaPose, delete c.__portraitDockPose, delete c.__portraitFolderPose);
                return;
        }
        // Active folder choreography already owns the media and dock at open.
        // Its closed endpoint is now the portrait interior, so no two owners fight.
        const progress = c.folderOpenFactor;
        const frameTop = interior.mediaTop, frameBottom = interior.bottom + interior.gap;
        const portraitCompactness = 1 - THREE.MathUtils.clamp(c.group.userData.__zenithT ?? 0, 0, 1);
        const open = c.docFolder && resolveProjectOverlayLayout({viewportKind: "mobile-portrait",
            portraitCompactness, cardWidth: interior.innerWidth, cardHeight: frameTop - frameBottom,
            frameTopY: frameTop, frameBottomY: frameBottom,
            folderBaseWidth: 5, folderBaseHeight: .9, folderOpenVisualHeightMultiplier: 2,
            dockHeight: interior.dockHeight,
            videoBaseWidth: c.mediaPlane?.geometry.parameters.width ?? 1,
            videoBaseHeight: c.mediaPlane?._stackH ?? 1});
        const mediaScale = THREE.MathUtils.lerp(interior.mediaScale, open?.videoOpenScale ?? interior.mediaScale, progress);
        animateMedia(THREE.MathUtils.lerp(interior.mediaY, open?.videoOpenCenterY ?? interior.mediaY, progress), mediaScale);
        const closedDockY = interior.mediaY - (media?._stackH ?? 0) * interior.mediaScale / 2 - interior.gap - interior.dockHeight / 2;
        placeDock(THREE.MathUtils.lerp(dock ? closedDockY : interior.dockY, open?.dockOpenCenterY ?? interior.dockY, progress));
        // The description is adjacent to the dock when closed and yields its
        // band to the document while open. Preserve the existing typing data.
        c.descSprite && (c.descSprite.material.opacity = 1 - progress);
        c.descBg && (c.descBg.material.opacity *= 1 - progress);
        dock && [c.descSprite, c.descBg].forEach(node => {
            node && place(node, closedDockY - interior.dockHeight / 2 - interior.gap
                - interior.descriptionHeight / 2, interior.descriptionScale);
        });
        switch (folder == null || dock == null) { case true: return; }
        const start = (c.dockIconSize ?? .12) / 2 * density;
        const end = open?.folderOpenScale ?? start;
        const scale = THREE.MathUtils.lerp(start, end, progress);
        placeFolder(THREE.MathUtils.lerp(dock.position.y + (c.docFolderOffsetY ?? 0), open?.folderOpenRootY ?? dock.position.y, progress), scale, THREE.MathUtils.lerp(1, open?.folderAspectY ?? 1, progress));
        // Evaluate typography against the intended open width, not the tiny
        // intermediate hinge pose. A bucket change invalidates only text layout.
        const profile = this._portraitProfile;
        const projectedWidth = 4.85 * end * c.group.scale.x * profile.pixelsPerUnit
            * profile.cameraDistance / Math.max(.1, profile.cameraDistance - c.group.position.z);
        progress > .02 && folder.screen?.setHandheldTypography(projectedWidth, folderPose.aspectY,
            portraitCompactness > .5 ? "portrait-compact" : "portrait");
        lastProjectOverlayLayoutSnapshot = open;
    }
    // #endregion
    // #region Portrait Zenith: absolute projective fit, independent of live group scale
    #computePortraitZenithTarget(i, base, cam) {
        const dimensions = this.#cards[i].plane.geometry.parameters;
        const uv = this.getCardFrameUvRect();
        const bounds = resolvePortraitZenithFrame(this._portraitProfile,
            dimensions.width * Math.abs(uv.u1 - uv.u0), dimensions.height * Math.abs(uv.v1 - uv.v0));
        const zLift = .035, z = base.z + zLift;
        this.object3d.updateWorldMatrix(true, false);
        cam.updateMatrixWorld(true);
        const matrix = this._aboutZenithMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
            .multiply(this.object3d.matrixWorld);
        const key = [i, this.layout, bounds.width, bounds.height, bounds.top, bounds.bottom,
            dimensions.width, dimensions.height, bounds.frameY, z].join("|");
        const previous = this._portraitZenithCache;
        const solve = () => {
            const inverse = this._aboutZenithInverse.copy(matrix).invert();
            const nx = bounds.cx * 2 / bounds.width - 1, ny = 1 - bounds.cy * 2 / bounds.height;
            const near = this._aboutZenithNear.set(nx, ny, -1).applyMatrix4(inverse);
            const far = this._aboutZenithFar.set(nx, ny, 1).applyMatrix4(inverse);
            const t = (z - near.z) / (far.z - near.z);
            const pos = new THREE.Vector3(near.x + (far.x - near.x) * t, near.y + (far.y - near.y) * t, z);
            const center = new THREE.Vector4(pos.x, pos.y, z, 1).applyMatrix4(matrix);
            const directions = [uv.u0, uv.u1].flatMap(u => [uv.v0, uv.v1].map(v =>
                new THREE.Vector4((u - .5) * dimensions.width,
                    (v - .5) * dimensions.height * bounds.frameY, 0, 0).applyMatrix4(matrix)));
            return { key, matrix: matrix.clone(), pos, maximum: fitAboutZenithScale({center, directions, bounds}), bounds };
        };
        const cached = previous?.key === key && previous.matrix.equals(matrix) ? previous : solve();
        this._portraitZenithCache = cached;
        this._aboutZenithProfile && (this._aboutZenithMaskIndex = i);
        const authored = Math.max(.0001, base.scale);
        this._zenithDefaultScaleMul = cached.maximum * bounds.fraction / authored;
        const custom = this.layout === "rail" ? this._zenithCustomScaleMul : 1;
        const scale = Math.min(cached.maximum, cached.maximum * bounds.fraction * Math.max(1, custom));
        return { pos: cached.pos, scaleMul: scale / authored, zLift, frameY: bounds.frameY };
    }
    // #endregion
    #computeZenithTargetLocal(i, baseTarget, gridStrideX) {
        if (i !== this.#getZenithActiveIndex())
            return null;
        const g = this.#cards[i]?.group;
        if (!g)
            return null;
        const fit = this._zenithFitRect;
        const cam = this._zenithCamera || window.__JAMOS_CAMERA__ || null;
        if (this._portraitProfile && cam) return this.#computePortraitZenithTarget(i, baseTarget, cam);
        if (fit?.constraint === 'peek' && cam)
            return this.#computePeekZenithTarget(i, baseTarget, cam, fit);
        if (this._aboutZenithProfile && cam)
            return this.#computeAboutZenithTarget(i, baseTarget, cam);
        const mobileLike = this.#isTouchLikeDevice();
        const isRailMode = this.layout === "rail";
        // Rail mode gets MUCH bigger scaling; grid mode keeps current sizing.
        const inversePresentation = 1 / (this._portraitProfile?.factor ?? this.getAboutWebPresentationFactor());
        const maxScaleMul = (isRailMode
            ? (mobileLike ? 2.10 : 3.60)
            : (mobileLike ? 1.58 : 2.34)) * inversePresentation;
        const minScaleMul = (isRailMode
            ? (mobileLike ? 1.50 : 2.20)
            : (mobileLike ? 1.18 : 1.76)) * inversePresentation;
        let scaleMul = (isRailMode
            ? (mobileLike ? 1.80 : 2.90)
            : (mobileLike ? 1.34 : 1.94)) * inversePresentation;
        // Card stays in its natural rail/grid flow position Ã¢â‚¬â€ no viewport recentering.
        let targetX = baseTarget.x;
        let targetY = baseTarget.y;
        if (!isRailMode) {
            const cols = Math.max(1, this.gridCols || 1);
            const centerCol = Math.floor((cols - 1) * 0.5);
            const col = i % cols;
            const inwardDir = Math.sign(centerCol - col);
            // For left/right grid columns, bias the maximized card inward toward the center column.
            // This makes the gap tighten during the maximize animation and naturally relax back on minimize.
            if (inwardDir !== 0) {
                const visualW = (this.#opts.cardWidth * this.#opts.frameScaleX) * Math.max(0.0001, baseTarget.scale);
                const minGapX = 0.12;
                // Use the same natural grid stride for the maximize animation.
                // Counterpie retains its original spacing calculation.
                const strideX = this.layout === "grid"
                    ? gridStrideX
                    : Math.max(visualW + minGapX, this.gridGapX);
                const inwardShift = strideX * (mobileLike ? 0.16 : 0.22);
                targetX += inwardDir * inwardShift;
            }
        }
        if (fit && cam) {
            const frameInfo = this.getCardFramePageRect(i, cam);
            if (frameInfo?.rect) {
                const current = frameInfo.rect;
                const fitScale = Math.min(fit.w / Math.max(1, current.w), fit.h / Math.max(1, current.h));
                scaleMul = THREE.MathUtils.clamp(fitScale, minScaleMul, maxScaleMul);
            }
        }
        // Store the computed default maximized scale (before custom resize)
        const defaultScaleMul = scaleMul;
        this._zenithDefaultScaleMul = defaultScaleMul;
        // Apply custom resize scale (rail mode only, from drag-to-resize)
        if (isRailMode && this._zenithCustomScaleMul > 1.0) {
            if (this._zenithConstrainedResizeMode) {
                // Default mode: hard-clamped expansion relative to the fitted maximize size.
                // No rubber-band overshoot and no viewport push-back jitter.
                const clampedCustom = Math.min(Math.max(1.0, this._zenithCustomScaleMul), Math.max(1.0, this._zenithConstrainedResizeMaxMul));
                this._zenithCustomScaleMul = clampedCustom;
                scaleMul = defaultScaleMul * clampedCustom;
            }
            else {
                // Legacy free-resize mode with large apex cap + bottom-edge containment.
                const APEX_CAP = 2.5;
                const clampedCustom = Math.min(this._zenithCustomScaleMul, APEX_CAP);
                scaleMul = defaultScaleMul * clampedCustom;
                if (cam) {
                    try {
                        const frameInfo = this.getCardFramePageRect(i, cam);
                        if (frameInfo?.rect) {
                            const rect = frameInfo.rect;
                            const currentBottom = rect.y + rect.h;
                            const bottomMargin = 28;
                            const maxBottom = window.innerHeight - bottomMargin;
                            if (currentBottom > maxBottom && rect.h > 10) {
                                const overflow = currentBottom - maxBottom;
                                const reductionRatio = Math.max(0.5, 1.0 - (overflow / Math.max(1, rect.h)));
                                scaleMul = Math.max(defaultScaleMul, scaleMul * reductionRatio);
                                this._zenithCustomScaleMul = Math.max(1.0, scaleMul / Math.max(0.01, defaultScaleMul));
                            }
                        }
                    }
                    catch { }
                }
            }
            // Never go below default maximized size
            scaleMul = Math.max(scaleMul, defaultScaleMul);
        }
        // Keep Z emphasis subtle; scale should do the real work.
        const zLift = THREE.MathUtils.clamp((scaleMul - 1.0) * (mobileLike ? 0.03 : 0.04), 0.01, mobileLike ? 0.06 : 0.08);
        return { pos: new THREE.Vector3(targetX, targetY, baseTarget.z), scaleMul, zLift };
    }
}
