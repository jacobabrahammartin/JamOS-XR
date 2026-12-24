import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getProjectOverlayIcons, setProjectOverlayIcons } from '../site/src/projects/ProjectPresentationPreferences.js';
import { resolveProjectMediaFit } from '../site/src/projects/ProjectOverlayLayoutResolver.js';

const source = readFileSync(new URL('../site/src/CardRail.js', import.meta.url), 'utf8');
const start = source.indexOf('    #fitProjectMediaAboveDock(c, item) {');
const method = source.slice(start, source.indexOf('    // #endregion', start));
const View = new Function('getProjectOverlayIcons', 'resolveProjectMediaFit', 'THREE', `return class {
    #opts = {cardWidth: 3.6};
    _runtimeMode = 'web';
    #handheldProjectSurface() { return 'mobile-landscape'; }
    apply(c) { this.#fitProjectMediaAboveDock(c, {section: 'projects'}); }
    ${method}
}`)(getProjectOverlayIcons, resolveProjectMediaFit, {MathUtils: {lerp: (a,b,t) => a + (b-a)*t}});

test('poster and decoded video use full UVs and at most eight percent aspect adjustment above the moving dock', () => {
    setProjectOverlayIcons('hidden');
    const view = new View();
    [16 / 9, 4 / 3, 9 / 16, 2.4].forEach(aspect => {
        ['poster', 'video'].forEach(kind => {
            Array.from({length: 121}, (_, i) => i <= 60 ? i / 60 : (120 - i) / 60).forEach(t => {
                const image = kind === 'poster' ? {naturalWidth: 1080 * aspect, naturalHeight: 1080}
                    : {videoWidth: 1080 * aspect, videoHeight: 1080};
                const c = {
                    __projectMediaFocus: 1,
                    label: {position: {y: .9}, geometry: {parameters: {height: .2}}, scale: {y: 1}},
                    iconSprites: [{visible: true}],
                    jamosDock: {position: {y: -.7 + t * .9}, geometry: {parameters: {width: 3.2, height: .1}}, scale: {x: 1, y: 1}},
                    mediaPlane: {position: {y: 0}, geometry: {parameters: {width: 3.24, height: 1.8225}},
                        scale: {x: 1, y: 1, z: 1, set(x,y,z) {Object.assign(this,{x,y,z});}}, material: {uniforms: {
                            map: {value: {image}}, containScale: {value: {set(x,y) {Object.assign(this,{x,y});}}}
                        }}}
                };
                view.apply(c);
                const media = c.mediaPlane;
                const w = 3.24 * media.scale.x, h = 1.8225 * media.scale.y;
                assert(w <= 3.2 + 1e-9);
                assert(Math.abs(media.position.y - h / 2 - (c.jamosDock.position.y + .05)) < 1e-9);
                assert(media.position.y + h / 2 <= .86 + 1e-9);
                assert(w / h / aspect >= 1 / 1.08 - 1e-9 && w / h / aspect <= 1.08 + 1e-9);
                assert.equal(c.iconSprites[0].visible, false);
            });
        });
    });
});

test('reclaimed title padding fills the dock width with only a mild optical adjustment', () => {
    const fitted = resolveProjectMediaFit(3.2, 1.7, 16 / 9);
    assert.equal(fitted.width, 3.2);
    assert.equal(fitted.height, 1.7);
    assert(fitted.width / fitted.height / (16 / 9) < 1.08);
    assert.match(source, /texture2D\(map, vUv\)/);
    assert.doesNotMatch(source, /col\.rgb \*= inside/);
});

test('focus interpolation is reversible and converges consistently across frame rates', () => {
    const start = source.indexOf('        c.__projectMediaFocus = damp(');
    const update = source.slice(start, source.indexOf(';', start) + 1);
    const Focus = new Function('damp', `return class {
        #items = [{section: 'projects'}];
        #handheldProjectSurface() { return 'mobile-landscape'; }
        step(c, isHovered, dt) { const i = 0; ${update} }
    }`)((a,b,k,dt) => b + (a-b) * Math.exp(-k*dt));
    [30, 60, 120].forEach(fps => {
        const view = new Focus(), c = {mediaPlane: {}};
        const growth = [];
        Array.from({length: fps}, () => {
            view.step(c, true, 1 / fps);
            growth.push(c.__projectMediaFocus);
        });
        assert(growth.every((t,i) => i === 0 || t > growth[i-1]));
        assert(Math.abs(c.__projectMediaFocus - (1 - Math.exp(-12))) < 1e-12);
        Array.from({length: fps}, () => view.step(c, false, 1 / fps));
        assert(c.__projectMediaFocus < .001);
    });
});

test('overlay icons ship hidden and can be restored independently', () => {
    setProjectOverlayIcons('shown');
    assert.equal(getProjectOverlayIcons(), 'shown');
    setProjectOverlayIcons('invalid');
    assert.equal(getProjectOverlayIcons(), 'hidden');
});
