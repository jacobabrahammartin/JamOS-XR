/* src/TypewriterTitle.ts */
// ─────────────────────────────────────────────────────────────
// ★ FIX: Timer Binding
// ─────────────────────────────────────────────────────────────
const setTimeout = window.setTimeout.bind(window);
export default class TypewriterTitle {
    element;
    textSpan;
    cursorSpan;
    typeSpeed = 45;
    deleteSpeed = 20;
    cursorChar = "▌";
    currentPromise = Promise.resolve();
    transitionToken = 0;
    _isAnimating = false;
    get isTyping() { return this._isAnimating; }
    get isQuarantined() {
        try {
            return window.__JAMOS_DOM_TYPEWRITER_QUARANTINED__ === true;
        }
        catch {
            return false;
        }
    }
    constructor(element) {
        this.element = element;
        this.element.innerHTML = "";
        this.textSpan = document.createElement("span");
        this.cursorSpan = document.createElement("span");
        this.cursorSpan.textContent = this.cursorChar;
        this.cursorSpan.style.display = "none";
        this.cursorSpan.style.marginLeft = "4px";
        const style = document.createElement("style");
        style.textContent = `
      .tw-cursor-active { opacity: 1; }
      .tw-cursor-blink { animation: tw-blink 1s step-end infinite; }
      @keyframes tw-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
    `;
        document.head.appendChild(style);
        this.element.appendChild(this.textSpan);
        this.element.appendChild(this.cursorSpan);
    }
    async setRouteTitle(newText) {
        if (this.isQuarantined) {
            this.cancel("immersive-dom-typewriter-quarantine");
            return Promise.resolve();
        }
        const token = ++this.transitionToken;
        this.currentPromise = this.currentPromise.then(() => this.performTransition(newText, token));
        return this.currentPromise;
    }
    cancel(_reason = "cancelled") {
        this.transitionToken++;
        this.currentPromise = Promise.resolve();
        this._isAnimating = false;
        this.showCursor(false);
    }
    async performTransition(targetText, token) {
        if (this.isQuarantined || token !== this.transitionToken)
            return;
        const currentText = this.textSpan.textContent || "";
        if (currentText === targetText)
            return;
        this._isAnimating = true;
        this.showCursor(true);
        if (currentText.length > 0) {
            await this.deleteLoop(token);
        }
        if (this.isQuarantined || token !== this.transitionToken) {
            this._isAnimating = false;
            this.showCursor(false);
            return;
        }
        await this.typeLoop(targetText, token);
        if (token === this.transitionToken && !this.isQuarantined)
            this.showCursor(false);
        this._isAnimating = false;
    }
    showCursor(visible) {
        this.cursorSpan.style.display = visible ? "inline-block" : "none";
        if (visible) {
            this.cursorSpan.className = "tw-cursor-active";
        }
    }
    deleteLoop(token) {
        return new Promise(resolve => {
            const tick = () => {
                if (this.isQuarantined || token !== this.transitionToken) {
                    resolve();
                    return;
                }
                const cur = this.textSpan.textContent || "";
                if (cur.length === 0) {
                    resolve();
                    return;
                }
                this.textSpan.textContent = cur.substring(0, cur.length - 1);
                setTimeout(tick, this.deleteSpeed);
            };
            tick();
        });
    }
    typeLoop(target, token) {
        return new Promise(resolve => {
            let i = 0;
            const tick = () => {
                if (this.isQuarantined || token !== this.transitionToken) {
                    resolve();
                    return;
                }
                if (i >= target.length) {
                    resolve();
                    return;
                }
                this.textSpan.textContent = target.substring(0, i + 1);
                i++;
                setTimeout(tick, this.typeSpeed);
            };
            tick();
        });
    }
    adoptCurrentDomText() {
        const domText = (this.element.textContent || "").replace(/▌$/, "");
        this.textSpan.textContent = domText;
        this.cursorSpan.textContent = this.cursorChar;
        this.showCursor(false);
        this._isAnimating = false;
    }
    setTextImmediate(newText) {
        this.transitionToken++;
        this.textSpan.textContent = String(newText ?? "");
        this.cursorSpan.textContent = this.cursorChar;
        this.showCursor(false);
        this._isAnimating = false;
    }
    resetToText(newText) {
        this.setTextImmediate(newText);
    }
}
