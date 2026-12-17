import * as THREE from 'three';
import { sharedXRMeshTypefaceGlyphCache } from './XRMeshTypefaceGlyphCache.js';
export class XRMeshTextLinePresenter {
    root = new THREE.Group();
    text = '';
    pending = 0;
    constructor(name = 'XRMeshTextLinePresenter') {
        this.root.name = name;
        this.root.userData.jamosXRSemanticRole = 'mesh-text-line';
        this.root.userData.jamosXRVisualOwner = 'XRMeshTextLinePresenter';
    }
    setText(text, opts = {}) {
        const next = String(text ?? '');
        if (next === this.text)
            return;
        this.text = next;
        const token = ++this.pending;
        void sharedXRMeshTypefaceGlyphCache.createTextLine(next, { ...opts, name: `${this.root.name}_Line` }).then((line) => {
            if (token !== this.pending)
                return;
            this.root.clear();
            this.root.add(line);
        });
    }
}
