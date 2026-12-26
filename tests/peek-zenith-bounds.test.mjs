import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MobileZenithExpander } from '../site/src/MobileZenithExpander.js';
import { DesktopZenithExpander } from '../site/src/DesktopZenithExpander.js';

const mobileOpts = {
    expandedInsetLeftPx: 10, expandedInsetRightPx: 10,
    expandedInsetTopPx: 16, expandedInsetBottomPx: 2,
    maxExpandedWidthPx: Number.MAX_SAFE_INTEGER,
    maxExpandedHeightPx: Number.MAX_SAFE_INTEGER,
    mobileExpandedWidthFrac: 1, mobileExpandedHeightFrac: 1,
    mobileRailMaximizeLiftPx: 0,
};
const desktopOpts = {
    expandedInsetLeftPx: 24, expandedInsetRightPx: 24,
    expandedInsetTopPx: 22, expandedInsetBottomPx: 22,
    maxExpandedWidthPx: 1180, maxExpandedHeightPx: 860,
};

test('landscape Peek bounds constrain both existing maximizers while ordinary expansion stays full size', () => {
    const originalWindow = globalThis.window;
    globalThis.window = { innerWidth: 1536, innerHeight: 768 };
    try {
        const mobile = { rail: { getPortraitProfile: () => null }, mobileOpts,
            opts: { getPeekMaximizeBounds: () => null } };
        const desktop = { desktopOpts, opts: { getPeekMaximizeBounds: () => null } };
        const normalMobile = MobileZenithExpander.prototype.computeExpandedRect.call(mobile);
        const normalDesktop = DesktopZenithExpander.prototype.computeExpandedRect.call(desktop);
        assert.equal(normalMobile.constraint, undefined);
        assert.equal(normalDesktop.constraint, undefined);
        assert(normalMobile.height > 700);
        assert(normalDesktop.height > 700);

        const bounds = { top: 220, bottom: 420 };
        mobile.opts.getPeekMaximizeBounds = () => bounds;
        desktop.opts.getPeekMaximizeBounds = () => bounds;
        for (const rect of [MobileZenithExpander.prototype.computeExpandedRect.call(mobile),
            DesktopZenithExpander.prototype.computeExpandedRect.call(desktop)]) {
            assert.equal(rect.constraint, 'peek');
            assert(rect.y >= bounds.top);
            assert(rect.y + rect.height <= bounds.bottom);
            assert(rect.width > 0);
        }
        assert.equal(MobileZenithExpander.prototype.computeExpandedRect.call(mobile).height, 200);
        const desktopFit = { getCurrentLayoutMode: () => 'rail',
            opts: { getPeekMaximizeBounds: () => null } };
        const normalFit = DesktopZenithExpander.prototype.computeDesktopZenithFitRect.call(desktopFit);
        assert.equal(normalFit.constraint, undefined);
        desktopFit.opts.getPeekMaximizeBounds = () => bounds;
        const fit = DesktopZenithExpander.prototype.computeDesktopZenithFitRect.call(desktopFit);
        assert.equal(fit.constraint, 'peek');
        assert(fit.y >= bounds.top);
        assert(fit.y + fit.height <= bounds.bottom);
        assert.equal(fit.height, 200);
    } finally {
        globalThis.window = originalWindow;
    }
});

test('portrait retains its authored expanded rectangle even if Peek bounds are supplied', () => {
    const mobile = {
        rail: { getPortraitProfile: () => ({ top: 170, bottom: 1100, viewportWidth: 720 }) },
        mobileOpts, opts: { getPeekMaximizeBounds: () => { throw Error('portrait must not read landscape bounds'); } },
    };
    const rect = MobileZenithExpander.prototype.computeExpandedRect.call(mobile);
    assert.equal(rect.constraint, undefined);
    assert.equal(rect.height, 958);
});
