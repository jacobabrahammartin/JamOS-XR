/*
 * PASS 66 — BrowserAnimationOwnershipGate
 * Centralized RAF ownership guard for browser/DOM presenters that must
 * relinquish computation during immersive xr-vr / xr-ar ownership.
 */
import { getDOMPresenterEventOwner, isOfficialDOMPresenterPauseResumeEvent, reportBlockedDOMPresenterPauseResumeEvent } from './DOMPresenterEventGuard.js';
const OWNER_ALIASES = new Map([
    ['cursor', 'dom-cursor-system'], ['water-ripple', 'dom-water-ripple'], ['settings', 'dom-settings-overlay'],
    ['accessibility', 'dom-accessibility-overlay'], ['tutorial', 'dom-section-tutorial'], ['autonomous', 'dom-autonomous-agent'],
    ['system-overview', 'dom-system-overview-overlay'], ['storage', 'dom-storage-visuals'], ['video-modal', 'dom-video-modal-system'],
    ['playlist', 'dom-playlist-ui'], ['folder', 'dom-folder'], ['dock', 'dom-dock'],
]);
export const PASS66_BROWSER_ANIMATION_OWNER_NAMES = [
    'dom-cardrail', 'dom-typewriter-title', 'dom-timeline-overlay', 'dom-section-visuals', 'dom-skills-backdrop', 'dom-cursor-system', 'dom-water-ripple',
    'dom-magnifying-cursor', 'dom-settings-overlay', 'dom-dev-settings-ui', 'dom-accessibility-overlay', 'dom-operating-instructions',
    'dom-section-tutorial', 'dom-autonomous-agent', 'dom-agent-presenter', 'dom-guidance-presenter', 'dom-tts-orb-overlay',
    'dom-system-overview-overlay', 'dom-storage-visuals', 'dom-main-code-storage', 'dom-dom-stack-storage', 'dom-card-stack-storage',
    'dom-folder', 'dom-dock', 'dom-video-modal-system', 'dom-video-modal-controls', 'dom-media-player', 'dom-playlist-ui',
    'dom-system-performance-monitor', 'dom-debug-panels',
];
function normalize(ownerName) { const raw = String(ownerName || '').trim(); return OWNER_ALIASES.get(raw) ?? raw; }
class BrowserAnimationOwnershipGate {
    owners = new Map();
    installed = false;
    constructor() { this.installGlobalBridge(); }
    state(ownerName) {
        const name = normalize(ownerName);
        let s = this.owners.get(name);
        if (!s) {
            s = { name, paused: false, reason: '', frames: new Set(), scheduledFrameCount: 0, canceledFrameCount: 0 };
            this.owners.set(name, s);
        }
        return s;
    }
    requestFrame(ownerName, callback) {
        const s = this.state(ownerName);
        if (s.paused || typeof requestAnimationFrame !== 'function')
            return null;
        let id = 0;
        const wrapped = (time) => { s.frames.delete(id); if (s.paused)
            return; callback(time); };
        id = requestAnimationFrame(wrapped);
        s.frames.add(id);
        s.scheduledFrameCount += 1;
        return id;
    }
    cancelFrame(ownerName, frameId) {
        if (frameId == null || !Number.isFinite(frameId))
            return;
        const s = this.state(ownerName);
        try {
            cancelAnimationFrame(frameId);
        }
        catch { }
        s.frames.delete(frameId);
        s.canceledFrameCount += 1;
    }
    cancelOwnerFrames(ownerName, reason = 'cancel-owner-frames') {
        const s = this.state(ownerName);
        const frames = Array.from(s.frames);
        for (const id of frames) {
            try {
                cancelAnimationFrame(id);
            }
            catch { }
            ;
            s.canceledFrameCount += 1;
        }
        s.frames.clear();
        try {
            if (frames.length)
                console.debug('[BrowserAnimationGate] canceled frame(s)', { owner: s.name, count: frames.length, reason });
        }
        catch { }
    }
    pauseOwner(ownerName, reason = 'paused') { const s = this.state(ownerName); s.paused = true; s.reason = reason; this.cancelOwnerFrames(s.name, reason); try {
        console.debug('[BrowserAnimationGate] paused owner', s.name, reason);
    }
    catch { } }
    resumeOwner(ownerName, reason = 'resumed') { const s = this.state(ownerName); if (!s.paused)
        return; s.paused = false; s.reason = reason; try {
        console.debug('[BrowserAnimationGate] resumed owner', s.name, reason);
    }
    catch { } }
    isOwnerPaused(ownerName) { return this.state(ownerName).paused; }
    assertOwnerCanRun(ownerName) { return !this.isOwnerPaused(ownerName); }
    getOwnerState(ownerName) { const s = this.state(ownerName); return { name: s.name, paused: s.paused, reason: s.reason, activeFrameCount: s.frames.size, scheduledFrameCount: s.scheduledFrameCount, canceledFrameCount: s.canceledFrameCount }; }
    getAllOwnerStates() { return Array.from(this.owners.values()).map(s => this.getOwnerState(s.name)); }
    getReadOnlyDiagnostics() {
        return {
            isOwnerPaused: this.isOwnerPaused.bind(this),
            getOwnerState: this.getOwnerState.bind(this),
            getAllOwnerStates: this.getAllOwnerStates.bind(this),
        };
    }
    installGlobalBridge() {
        if (this.installed || typeof window === 'undefined')
            return;
        this.installed = true;
        for (const name of PASS66_BROWSER_ANIMATION_OWNER_NAMES)
            this.state(name);
        window.addEventListener('jamos:dom-presenter-pause', ((event) => {
            if (!isOfficialDOMPresenterPauseResumeEvent(event)) {
                reportBlockedDOMPresenterPauseResumeEvent('pause', event);
                return;
            }
            const owner = getDOMPresenterEventOwner(event);
            const d = event.detail ?? {};
            if (owner)
                this.pauseOwner(owner, String(d.reason ?? 'official-dom-presenter-pause'));
        }));
        window.addEventListener('jamos:dom-presenter-resume', ((event) => {
            if (!isOfficialDOMPresenterPauseResumeEvent(event)) {
                reportBlockedDOMPresenterPauseResumeEvent('resume', event);
                return;
            }
            const owner = getDOMPresenterEventOwner(event);
            const d = event.detail ?? {};
            if (owner)
                this.resumeOwner(owner, String(d.reason ?? 'official-dom-presenter-resume'));
        }));
        try {
            window.__jamosBrowserAnimationGate = this.getReadOnlyDiagnostics();
        }
        catch { }
    }
}
export const browserAnimationOwnershipGate = new BrowserAnimationOwnershipGate();
export const requestBrowserAnimationFrame = (ownerName, cb) => browserAnimationOwnershipGate.requestFrame(ownerName, cb);
export const cancelBrowserAnimationFrame = (ownerName, id) => browserAnimationOwnershipGate.cancelFrame(ownerName, id);
export const pauseBrowserAnimationOwner = (ownerName, reason) => browserAnimationOwnershipGate.pauseOwner(ownerName, reason);
export const resumeBrowserAnimationOwner = (ownerName, reason) => browserAnimationOwnershipGate.resumeOwner(ownerName, reason);
export const cancelBrowserAnimationOwnerFrames = (ownerName, reason) => browserAnimationOwnershipGate.cancelOwnerFrames(ownerName, reason);
export const isBrowserAnimationOwnerPaused = (ownerName) => browserAnimationOwnershipGate.isOwnerPaused(ownerName);
export const getReadOnlyBrowserAnimationGateDiagnostics = () => browserAnimationOwnershipGate.getReadOnlyDiagnostics();
