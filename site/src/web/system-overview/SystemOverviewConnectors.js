/* #region Rectangle-edge connectors */
export function writeReadoutConnector(out, labelX, labelY, halfWidth, halfHeight, anchorX, anchorY) {
    const dx=anchorX-labelX, dy=anchorY-labelY;
    const extent=Math.max(Math.abs(dx)/Math.max(1,halfWidth),Math.abs(dy)/Math.max(1,halfHeight),1);
    out[0]=labelX+dx/extent;
    out[1]=labelY+dy/extent;
    out[2]=anchorX;
    out[3]=anchorY;
    return out;
}
/* #endregion */
export function resolveAnimatedLabelEdge(center, width, side, translation = 0, scale = 1) {
    return center + translation + side * width * scale * .5;
}
