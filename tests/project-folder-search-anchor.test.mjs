import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JamOSWebSearchCardRail } from '../site/src/web/search-card-rail/JamOSWebSearchCardRail.js';
import { resolveProjectOverlayLayout } from '../site/src/projects/ProjectOverlayLayoutResolver.js';

test('landscape folder reclaims the visible dock gap while holding width and bottom fixed', () => {
    const input = { viewportKind: 'mobile-landscape', cardWidth: 3.6, innerWidth: 3.4, dockWidth: 3.2,
        frameTopY: .8, frameBottomY: -.95, dockHeight: .3, videoBaseWidth: 3.24, videoBaseHeight: 1.8225,
        folderBaseWidth: 5, folderBaseHeight: .9, folderOpenVisualHeightMultiplier: 2 };
    const reserved = resolveProjectOverlayLayout(input);
    const visible = resolveProjectOverlayLayout({ ...input, dockSurfaceHeight: .2 });
    assert.equal(visible.folderOpenScale, reserved.folderOpenScale);
    assert.equal(visible.videoOpenScale, reserved.videoOpenScale);
    assert.equal(visible.dockOpenCenterY, reserved.dockOpenCenterY);
    assert(Math.abs(visible.folderBottomTargetY - reserved.folderBottomTargetY) < 1e-10);
    assert(visible.folderOpenRootY > reserved.folderOpenRootY);
    assert(visible.folderOpenRootY < visible.dockOpenCenterY - .1);
});

test('bold landscape glyphs start below the header and stay inside the document', () => {
    const source = readFileSync(new URL('../site/src/JamOSProjectFolderScreen.js', import.meta.url), 'utf8');
    const start = source.indexOf('    _portraitChromeMetrics(width, height) {');
    const end = source.indexOf('    // #endregion', start);
    const View = new Function(`return class {${source.slice(start, end)}}`)();
    const view = new View();
    const ctx = { font: '', measureText(text) {
        const px = Number(this.font.match(/(\d+)px/)[1]);
        return { width: text.length * px * .6, actualBoundingBoxAscent: px * .9, actualBoundingBoxDescent: px * .22 };
    } };
    Object.assign(view, { glassCanvas: { width: 2048, height: 654 }, glassCtx: ctx,
        _portraitTextBucket: 640, _portraitAspectY: .9, _handheldTypographyMode: 'landscape',
        _activeTheme: { fontBody: '40px sans-serif' }, _displayTitle: '', normalizeCapsForAgent: s => s });
    view._layoutPortraitText('A complete project description with readable bold text. '.repeat(10));
    const px = Number(view._portraitBodyFont.match(/(\d+)px/)[1]);
    const m = view._portraitChromeMetrics(2048, 654 * .9);
    assert.match(view._portraitBodyFont, /^700 /);
    assert(view._portraitBodyBaseline - px * .9 >= m.barH + 12 - 1e-10);
    assert(view._portraitBodyBaseline + (view._precalculatedLines.length - 1) * view._portraitLineHeight + px * .22 <= m.lineBottom);
});

test('landscape folder matches dock width and spends remaining height below the dock', () => {
    [1.4, 1.8, 2.4].forEach(height => {
        const p = resolveProjectOverlayLayout({ viewportKind: 'mobile-landscape', cardWidth: 3.6,
            innerWidth: 3.4, dockWidth: 3.2, frameTopY: height / 2, frameBottomY: -height / 2,
            dockHeight: .3, videoBaseWidth: 3.24, videoBaseHeight: 1.8225,
            folderBaseWidth: 5, folderBaseHeight: .9, folderOpenVisualHeightMultiplier: 2 });
        assert.equal(p.folderOpenScale * 5, 3.2);
        assert(p.folderBottomTargetY >= -height / 2);
        assert(p.folderOpenRootY < p.dockOpenCenterY - .15);
        assert(Math.abs(p.debug.folderOpenVisualHeight - p.folderAspectY * p.folderOpenScale * 1.8) < 1e-10);
    });
});

test('search follows the card control row throughout expansion and collapse in both orientations', () => {
    [[805, 400], [412, 915]].forEach(([width, height]) => {
        let frame;
        const view = Object.create(JamOSWebSearchCardRail.prototype);
        Object.assign(view, { activatorAnchor: {}, getLayoutViewport: () => ({ width, height }),
            getActivatorCardFrame: () => frame,
            activator: { offsetWidth: 38, style: {}, dataset: {} } });
        Array.from({ length: 121 }, (_, i) => i <= 60 ? i / 60 : (120 - i) / 60).forEach(t => {
            frame = { x: 15 + 40 * (1 - t), y: 105 + 30 * (1 - t), w: width - 110 + 60 * t,
                control: { left: width - 110 + 30 * t, top: 113 + 30 * (1 - t), width: 44, height: 44 } };
            const p = view.syncActivatorAnchor();
            assert.equal(p.centerX + 19 + 8, frame.control.left);
            assert.equal(p.top + 19, frame.control.top + 22);
            assert.equal(view.activator.dataset.anchor, 'card');
        });
    });
});
