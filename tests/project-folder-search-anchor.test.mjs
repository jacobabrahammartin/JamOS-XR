import test from 'node:test';
import assert from 'node:assert/strict';
import { JamOSWebSearchCardRail } from '../site/src/web/search-card-rail/JamOSWebSearchCardRail.js';
import { resolveProjectOverlayLayout } from '../site/src/projects/ProjectOverlayLayoutResolver.js';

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
