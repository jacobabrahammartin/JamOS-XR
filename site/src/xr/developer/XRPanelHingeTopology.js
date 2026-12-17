const MIN_PANEL_COUNT = 1;
const MAX_PANEL_COUNT = 9;

function freezeRecord(record) {
    return Object.freeze(record);
}

/**
 * Pure ordered-list topology resolver for the XR developer-panel hinge rig.
 *
 * This module deliberately has no Three.js dependency. It determines only the
 * neutral center region, side, rotation step, immediate inward neighbor, and
 * physical gap-hinge ownership for panel counts 1..9.
 */
export function resolvePanelHingeTopology(panelCount) {
    const count = Number(panelCount);
    if (!Number.isInteger(count) || count < MIN_PANEL_COUNT || count > MAX_PANEL_COUNT) {
        throw new RangeError(`XR panel hinge topology supports integer panel counts ${MIN_PANEL_COUNT}..${MAX_PANEL_COUNT}; received ${panelCount}`);
    }

    const centerLeft = Math.floor((count - 1) / 2);
    const centerRight = Math.floor(count / 2);
    const hingeCount = Math.max(0, count - 1);
    const panels = new Array(count);
    const ownerByHinge = new Array(hingeCount).fill(null);

    for (let panelIndex = 0; panelIndex < count; panelIndex += 1) {
        if (panelIndex < centerLeft) {
            const hingeIndex = panelIndex;
            const record = freezeRecord({
                panelIndex,
                side: 'left',
                stepIndex: centerLeft - panelIndex,
                hingeIndex,
                inwardNeighborIndex: panelIndex + 1,
            });
            panels[panelIndex] = record;
            ownerByHinge[hingeIndex] = record;
            continue;
        }

        if (panelIndex > centerRight) {
            const hingeIndex = panelIndex - 1;
            const record = freezeRecord({
                panelIndex,
                side: 'right',
                stepIndex: panelIndex - centerRight,
                hingeIndex,
                inwardNeighborIndex: panelIndex - 1,
            });
            panels[panelIndex] = record;
            ownerByHinge[hingeIndex] = record;
            continue;
        }

        panels[panelIndex] = freezeRecord({
            panelIndex,
            side: 'center',
            stepIndex: 0,
            hingeIndex: null,
            inwardNeighborIndex: null,
        });
    }

    const hinges = new Array(hingeCount);
    for (let gapIndex = 0; gapIndex < hingeCount; gapIndex += 1) {
        const owner = ownerByHinge[gapIndex];
        hinges[gapIndex] = freezeRecord({
            gapIndex,
            leftPanelIndex: gapIndex,
            rightPanelIndex: gapIndex + 1,
            role: owner === null
                ? freezeRecord({ kind: 'neutral' })
                : freezeRecord({
                    kind: owner.side,
                    controlledPanelIndex: owner.panelIndex,
                    stepIndex: owner.stepIndex,
                }),
        });
    }

    return Object.freeze({
        panelCount: count,
        hingeCount,
        centerLeft,
        centerRight,
        centerKind: centerLeft === centerRight ? 'single-panel' : 'center-pair',
        maxStep: Math.floor((count - 1) / 2),
        panels: Object.freeze(panels),
        hinges: Object.freeze(hinges),
        terminalPanels: freezeRecord({ left: 0, right: count - 1 }),
    });
}

export function formatPanelHingeClassification(topology) {
    return topology.panels.map((panel) => {
        if (panel.side === 'center')
            return 'C';
        return `${panel.side === 'left' ? 'L' : 'R'}${panel.stepIndex}`;
    }).join(' ');
}
