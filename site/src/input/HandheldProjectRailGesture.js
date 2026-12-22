// Handheld Projects Rail: a pointer owns precisely one semantic tap or one
// axis-directed drag. Classification takes place only on input events.
const SLOP = 10;
const AXIS_RATIO = 1.2;
const SAMPLE_MS = 90;
const SENSITIVITY = .030;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const projectRailHitKey = hit => hit == null ? null :
    JSON.stringify([hit.kind, hit.cardIndex, hit.action ?? null, hit.iconIndex ?? null, hit.key ?? null]);

export class HandheldProjectRailGesture {
    constructor(event, orientation, hit, epoch) {
        this.pointerId = event.pointerId;
        this.orientation = orientation;
        this.hitKey = projectRailHitKey(hit);
        this.epoch = epoch;
        this.phase = "pending";
        this.origin = this.coordinates(event);
        this.last = this.origin.axis;
        this.travel = 0;
        this.samples = [{axis: this.last, time: event.timeStamp}];
    }
    coordinates(event) {
        return this.orientation === "portrait"
            ? {axis: event.clientY, cross: event.clientX}
            : {axis: -event.clientX, cross: event.clientY};
    }
    move(event) {
        switch (event.pointerId !== this.pointerId) { case true: return {kind: "ignore", offset: 0}; }
        const point = this.coordinates(event);
        const along = point.axis - this.origin.axis, across = point.cross - this.origin.cross;
        this.travel = Math.max(this.travel, Math.hypot(along, across));
        const sample = {axis: point.axis, time: event.timeStamp};
        this.samples = [...this.samples.filter(s => sample.time - s.time <= SAMPLE_MS), sample];
        switch (this.phase) {
            case "pending":
                switch (true) {
                    case Math.abs(along) >= SLOP && Math.abs(along) >= Math.abs(across) * AXIS_RATIO:
                        this.phase = "rail";
                        this.last = point.axis;
                        return {kind: "claim", offset: (along - Math.sign(along) * SLOP) * SENSITIVITY};
                    case Math.abs(across) >= SLOP && Math.abs(across) > Math.abs(along) * AXIS_RATIO:
                        this.phase = "cancelled";
                        break;
                }
                return {kind: this.phase, offset: 0};
            case "rail": {
                const offset = (point.axis - this.last) * SENSITIVITY;
                this.last = point.axis;
                return {kind: "drag", offset};
            }
            default: return {kind: this.phase, offset: 0};
        }
    }
    releaseTarget(index, length) {
        const first = this.samples[0], last = this.samples.at(-1);
        const elapsed = last.time - first.time;
        const velocity = elapsed >= 12 ? (last.axis - first.axis) * SENSITIVITY * 1000 / elapsed : 0;
        const projected = clamp(velocity * .14, -1.25, 1.25);
        return clamp(Math.round(index + projected), 0, Math.max(0, length - 1));
    }
    matchesTap(hit, epoch) {
        return this.phase === "pending" && this.travel < SLOP
            && this.epoch === epoch && this.hitKey === projectRailHitKey(hit);
    }
}
