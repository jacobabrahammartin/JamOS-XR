import { clampUnit, smoothUnit } from './HomeCardPreferences.js';

// #region Shared mating edges
// One master contour supplies BOTH sides of every puzzle joint. Coordinates
// are authored in the original 1536-square gear artwork's coordinate space.
// A traced contour is an artwork registration, not an involute gear certificate.
export const GEAR_MASTER_SIZE = 1536;
export const GEAR_CENTER = Object.freeze([768, 768]);
export const GEAR_JOINTS = Object.freeze([
    'M768 145 L768 466 C768 482 777 492 790 487 C875 451 931 505 923 549 C917 594 860 623 803 589 C782 577 768 590 768 610 L768 648',
    'M1387 768 L1068 768 C1048 768 1039 780 1048 800 C1081 871 1049 923 1005 925 C954 926 923 872 950 807 C959 785 948 768 929 768 L891 768',
    'M768 1387 L768 1066 C768 1045 754 1037 735 1048 C670 1083 615 1050 613 1008 C609 960 660 929 729 953 C750 961 768 951 768 932 L768 887',
    'M149 768 L466 768 C487 768 498 752 486 732 C454 669 482 615 527 614 C577 612 608 661 583 729 C575 750 588 768 607 768 L648 768',
]);

export const GEAR_PIECES = Object.freeze([
    Object.freeze({ id: 'cyan', color: '#38cddd', pivot: Object.freeze([-.23, .23]), angle: .72 }),
    Object.freeze({ id: 'red', color: '#eb6a70', pivot: Object.freeze([.23, .23]), angle: -.72 }),
    Object.freeze({ id: 'amber', color: '#f2b44e', pivot: Object.freeze([.23, -.23]), angle: .72 }),
    Object.freeze({ id: 'violet', color: '#9b87e4', pivot: Object.freeze([-.23, -.23]), angle: -.72 }),
]);

// Texture UV is kept in master coordinates. At s=1 every component's matrix
// is exactly identity; no incremental rotation or accumulated translation.
export function gearPiecePose(index, progress, target = {}) {
    const piece = GEAR_PIECES[index];
    const s = smoothUnit(progress);
    const angle = piece.angle * (1 - s) || 0;
    const c = Math.cos(angle), n = Math.sin(angle);
    const [px, py] = piece.pivot;
    const clearance = .32 * Math.sin(Math.PI * (1 - s)) + .1 * (1 - s);
    target.angle = angle;
    target.x = (px - (c * px - n * py) + Math.sign(px) * clearance) || 0;
    target.y = (py - (n * px + c * py) + Math.sign(py) * clearance) || 0;
    // Separate alternating pieces in depth while rotating. At rest the shared
    // master plane is restored exactly. Swept-volume validation is still required
    // before claiming mechanically meshing external teeth for the raster asset.
    target.z = (index % 2 * 2 - 1) * .12 * Math.sin(Math.PI * (1 - s)) || 0;
    return target;
}

export function selectionCircuitPulse(elapsed) {
    const age = Math.max(0, Number(elapsed) || 0);
    return age < .65 ? Math.sin(Math.PI * clampUnit(age / .65)) : 0;
}
// #endregion
