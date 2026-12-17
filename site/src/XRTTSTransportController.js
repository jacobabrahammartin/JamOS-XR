export class XRTTSTransportController {
    state = "idle";
    owner = null;
    activeText = "";
    muted = false;
    synth = typeof window !== "undefined" ? window.speechSynthesis : null;
    active = null;
    speak(request) {
        this.owner = request.owner;
        this.activeText = request.text;
        if (this.muted || !this.synth) {
            this.state = this.muted ? "muted" : "idle";
            return Promise.resolve();
        }
        this.stop();
        this.state = "speaking";
        return new Promise((resolve) => {
            const utterance = new SpeechSynthesisUtterance(request.text);
            utterance.rate = request.rate ?? 1.02;
            utterance.pitch = request.pitch ?? 1.0;
            utterance.volume = request.volume ?? 1.0;
            utterance.onend = () => {
                if (this.active === utterance)
                    this.active = null;
                this.state = this.muted ? "muted" : "idle";
                resolve();
            };
            utterance.onerror = () => {
                if (this.active === utterance)
                    this.active = null;
                this.state = this.muted ? "muted" : "idle";
                resolve();
            };
            this.active = utterance;
            this.synth?.speak(utterance);
        });
    }
    pause() {
        if (!this.synth || this.state !== "speaking")
            return;
        this.synth.pause();
        this.state = "paused";
    }
    resume() {
        if (!this.synth || this.state !== "paused")
            return;
        this.synth.resume();
        this.state = "speaking";
    }
    stop() {
        this.synth?.cancel();
        this.active = null;
        this.state = this.muted ? "muted" : "idle";
    }
    setMuted(muted) {
        this.muted = muted;
        if (muted)
            this.stop();
        this.state = muted ? "muted" : "idle";
    }
    getSnapshot() {
        return { owner: this.owner, state: this.state, text: this.activeText };
    }
}
