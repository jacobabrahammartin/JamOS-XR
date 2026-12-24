import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getProjectOverlayIcons, setProjectOverlayIcons } from '../site/src/projects/ProjectPresentationPreferences.js';

const source = readFileSync(new URL('../site/src/CardRail.js', import.meta.url), 'utf8');
const start = source.indexOf('    #fitProjectMediaAboveDock(c, item) {');
const method = source.slice(start, source.indexOf('    // #endregion', start));
const View = new Function('getProjectOverlayIcons', `return class {
    #opts = {cardWidth: 3.6};
    _runtimeMode = 'web';
    #handheldProjectSurface() { return 'mobile-landscape'; }
    apply(c) { this.#fitProjectMediaAboveDock(c, {section: 'projects'}); }
    ${method}
}`)(getProjectOverlayIcons);

test('poster and decoded video fit intact above the moving dock at every elevator step', () => {
    setProjectOverlayIcons('hidden');
    const view = new View();
    [16 / 9, 4 / 3, 9 / 16, 2.4].forEach(aspect => {
        ['poster', 'video'].forEach(kind => {
            Array.from({length: 121}, (_, i) => i <= 60 ? i / 60 : (120 - i) / 60).forEach(t => {
                const image = kind === 'poster' ? {naturalWidth: 1080 * aspect, naturalHeight: 1080}
                    : {videoWidth: 1080 * aspect, videoHeight: 1080};
                const c = {
                    label: {position: {y: .9}, geometry: {parameters: {height: .2}}, scale: {y: 1}},
                    iconSprites: [{visible: true}],
                    jamosDock: {position: {y: -.7 + t * .9}, geometry: {parameters: {width: 3.2, height: .1}}, scale: {x: 1, y: 1}},
                    mediaPlane: {position: {}, geometry: {parameters: {width: 3.24, height: 1.8225}},
                        scale: {set(x,y,z) {Object.assign(this,{x,y,z});}}, material: {uniforms: {
                            map: {value: {image}}, containScale: {value: {set(x,y) {Object.assign(this,{x,y});}}}
                        }}}
                };
                view.apply(c);
                const media = c.mediaPlane, fit = media.material.uniforms.containScale.value;
                const w = 3.24 * media.scale.x, h = 1.8225 * media.scale.y;
                assert(Math.abs(w - 3.2) < 1e-9);
                assert(Math.abs(media.position.y - h / 2 - (c.jamosDock.position.y + .05)) < 1e-9);
                assert(media.position.y + h / 2 < .8);
                assert(Math.abs(w * fit.x / (h * fit.y) - aspect) < 1e-9);
                assert(fit.x > 0 && fit.x <= 1 + 1e-9 && fit.y > 0 && fit.y <= 1 + 1e-9);
                assert.equal(c.iconSprites[0].visible, false);
            });
        });
    });
});

test('overlay icons ship hidden and can be restored independently', () => {
    setProjectOverlayIcons('shown');
    assert.equal(getProjectOverlayIcons(), 'shown');
    setProjectOverlayIcons('invalid');
    assert.equal(getProjectOverlayIcons(), 'hidden');
});
