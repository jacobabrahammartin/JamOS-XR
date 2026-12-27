// @ts-check
// #region Deterministic, offline shape-writing recognition
// This dictionary is a starter lexicon, NOT the JamOS card/search index. Unknown
// words remain typeable using the original keys; swipes never fabricate letters.

const BASE_WORDS = `
the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us
hello world water liquid glass keyboard keyboards jamos xr jamosxr developer develop development developed developers design designer designing graphic graphics graphics layout layouts card cards search searching navigate navigation result results index indexing home about skills projects contact settings system configuration configure config
swipe swiping swiped typing typed type text texting touch tapping tap tapped gesture gestures hybrid composition recognition recognize recognized recognizing recognizer recognize word words sentence sentences phrase phrases vocabulary dictionary language languages english letters letter lettered symbol symbols character characters characterizing predictions predictive predict suggestion suggestions
original subtle clear blurred transparent transparency translucent visual visuals screen effects effect ripple ripples rippling wave waves waving fluid fluids viscosity elastic elasticity dynamic optics optical refraction refractive reflection reflect material materials shader shaders three javascript typescript webgl webxr pwa preview performance optimization optimized performance fast faster memory cpu gpu smooth smoothness
is are am was were been being has had having does did doing done should could would might must need needed needs available enable enabled disable disabled disabled independently independent together collaboration collaborate combination combine combined combined yes no
hello goodbye welcome good morning afternoon evening night happy birthday christmas merry new year please thank thanks thanks sorry excuse okay ok yes true false right wrong left forward reverse backspace enter escape space cursor arrow position point pointer pressure press hold held long longpress short shortcuts shortcut delete deleted deletion edit editing undo redo copy cut paste select selected selection all
phone mobile android windows desktop laptop computer software application app browser devices device meta quest questbrowser headset reality virtual mixed immersive spatial three dimensional realtime real time user users userinterface interface input output interface keyboard
what where who when why how which whatever whoever whenever wherever question questions answer answers help helpful happy excited excited nice great excellent perfect magnificent marvelous awesome beautiful wonderful amazing amazing good best better greatest great great idea ideas
there here everywhere nowhere somewhere anyone everyone everything nothing something someone somebody anybody already again always never sometimes often occasionally rarely usually maybe certainly likely apparently probably basically absolutely definitely 
today tomorrow yesterday monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december
one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million
quick brown fox jumps jump jumped jumping over lazy dog cat mouse fish bird birds person people persons family friend friends family home house car cars travel traveled traveling time times new old young little large big small medium smaller smallest larger largest
can cannot can't won't don't doesn't didn't wasn't weren't aren't isn't i'll i've i'd we're you're they're that's let's what's who's it's here's there's should've couldn't wouldn't
project projects programming programmer program developed development engineer engineering architecture architect architectural design create created creating creativity creative original originality 
animation animate animated transition transitions movement moves moving motion press pressure button buttons icon icons image images video videos music audio visual sound sounds volume color colours colors cyan blue green red yellow purple orange pink white black gray grey dark light theme themes sunlight sunny moon moonlight
geometry geometric geometries curvature curve curves surface surfaces texture textures object objects model models modelling modeling mesh meshes asset assets material materials shape shapes form forms glassy blurry refraction distortion deformation deform deforming physical physics physically 
stronger strongly strength stronger confidence confident ambiguous ambiguity uncertain uncertainty accuracy accurate precisely precision exact correctness correct correction corrections autocorrect automatically automatic auto automatically intelligent intelligence
run running walk walking ride riding drive driving work working works worker words word processing processes function functions functionality feature features functionality abilities capable capability reliable reliability durable sophisticated expert expertise senior professional advanced enhancements enhance enhanced enhancing improvement improve improvements
custom customize customized customization settings setting toggle toggleable enabled disabled preference preferences persist persistent persistence saved save store storage reset restore default defaults revert switch switched switching choose chosen selection
hello how are you doing today my name is jam i love to create amazing experiences in virtual reality
apple banana cherry grape orange lemon lime strawberry blueberry blackberry raspberry peach pear pineapple watermelon coconut avocado tomato potato pepper carrot cucumber lettuce onion garlic bread cheese milk coffee tea water beer food meal breakfast lunch dinner sandwich pizza pasta rice hamburger burgers burger chicken beef fish
unity csharp cs unreal blender github git gitlab webgl threejs typescript html css glsl shaders javascript json api url email account login profile portfolio resume job search contact skill skills about
read reading write writing written open opening opened close closing closed start starting started stop stopping stopped play playing played pause paused pressing keyboard typing tap touch press keyboard
spartanburg greenville woodruff asheville carolina north south east west york boston chicago california florida texas canada american united states america england london paris france germany berlin tokyo japan china india australia brazil mexico spain italy
test tests testing tested fixture fixtures regression regressions audit auditing review reviewed reviewing validated validate validation integrated integrate integration implementation implement implemented
under above through though thought thoughts those this that them they their there these then than between behind beyond below across around away alongside inside outside before after until while whenever wherever whether
move moves moving moved horizontal vertical diagonal portrait landscape compact full grid rail arch mode modes panel panels fold folding folded hinge wing wings workspace window viewport display responsive
cursor scrubbing scrub spacebar punctuation comma period question exclamation mark apostrophe contractions prefix suffix root morphology morphological frequency ranked ranking rank candidate candidates confidence calibrated calibration
hello developer develop development developing developer development developer design designer designed designs
`;
const WORDS = Object.freeze([...new Set(BASE_WORDS.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [])].filter(word => word.length >= 2 && !word.includes("'")));
const PAIRS = Object.freeze({
    hello: ['world', 'there', 'everyone'], good: ['morning', 'night', 'afternoon'],
    thank: ['you'], how: ['are', 'do', 'much'], liquid: ['glass', 'water'],
    swipe: ['typing', 'gesture'], welcome: ['to'], nice: ['to'],
    happy: ['birthday'], merry: ['christmas'], quick: ['brown'],
    brown: ['fox'], fox: ['jumps'], lazy: ['dog'],
    jamos: ['xr', 'keyboard'], web: ['xr', 'browser'], virtual: ['reality'],
    the: ['keyboard', 'world', 'system'], i: ['am', 'have', 'want'],
});

/**
 * Optional predictive UI; never involved in mandatory swipe recognition.
 * @param {string} precedingWord
 * @returns {readonly string[]}
 */
export function getKeyboardNextWordCandidates(precedingWord) {
    return Object.freeze((PAIRS[String(precedingWord).toLowerCase()] ?? []).slice(0, 3));
}

/**
 * Optional, conservative spelling correction at an explicit word boundary.
 * A single unambiguous edit-distance-one match is required.
 * Unknown names and technical tokens are not modified by default.
 * @param {string} input
 * @returns {string|null}
 */
export function getKeyboardLiteralCorrection(input) {
    const word = String(input).toLowerCase();
    if (!/^[a-z]{4,}$/.test(word) || WORDS.includes(word)) return null;
    let result = null;
    for (const candidate of WORDS) {
        if (Math.abs(candidate.length - word.length) > 1) continue;
        let i = 0, j = 0, edits = 0;
        while (i < word.length && j < candidate.length && edits < 2) {
            if (word[i] === candidate[j]) { i++; j++; continue; }
            edits++;
            if (word.length > candidate.length) i++;
            else if (candidate.length > word.length) j++;
            else { i++; j++; }
        }
        edits += (word.length - i) + (candidate.length - j);
        if (edits !== 1) continue;
        if (result !== null) return null; // Ambiguous: preserve literal input.
        result = candidate;
    }
    return result;
}

const SAMPLE_COUNT = 28;
const MIN_CONFIDENT_COST = 1.28;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** @param {readonly {x: number, y: number}[]} path */
export function resampleGesture(path, count = SAMPLE_COUNT) {
    if (path.length === 0) return [];
    if (path.length === 1) return Array.from({ length: count }, () => ({ ...path[0] }));
    const lengths = new Float32Array(path.length);
    for (let i = 1; i < path.length; i++) lengths[i] = lengths[i - 1] + distance(path[i], path[i - 1]);
    const total = lengths[lengths.length - 1];
    let index = 1;
    return Array.from({ length: count }, (_, n) => {
        const target = total * n / (count - 1);
        while (index < lengths.length - 1 && lengths[index] < target) index++;
        const span = Math.max(.0001, lengths[index] - lengths[index - 1]);
        const weight = clamp((target - lengths[index - 1]) / span, 0, 1);
        return {
            x: path[index - 1].x + (path[index].x - path[index - 1].x) * weight,
            y: path[index - 1].y + (path[index].y - path[index - 1].y) * weight,
        };
    });
}

/** @param {readonly {x: number, y: number}[]} points */
function pathDistance(points) {
    let total = 0;
    for (let i = 1; i < points.length; i++) total += distance(points[i], points[i - 1]);
    return total;
}

/**
 * @param {readonly {x: number, y: number}[]} observed
 * @param {readonly {x: number, y: number}[]} expected
 * @param {number} scale
 */
export function bandedGestureDistance(observed, expected, scale) {
    const n = observed.length, m = expected.length;
    if (!n || !m) return Infinity;
    const cols = m + 1;
    const matrix = new Float32Array((n + 1) * cols);
    matrix.fill(Infinity);
    matrix[0] = 0;
    const band = Math.max(6, Math.abs(n - m));
    for (let row = 1; row <= n; row++) {
        const first = Math.max(1, row - band), last = Math.min(m, row + band);
        for (let col = first; col <= last; col++) {
            const current = row * cols + col;
            matrix[current] = distance(observed[row - 1], expected[col - 1]) / scale +
                Math.min(matrix[current - cols], matrix[current - 1], matrix[current - cols - 1]);
        }
    }
    return matrix[n * cols + m] / Math.max(1, Math.max(n, m));
}

/**
 * Derive actual screen-space glyph centers from the visible JamOS keyboard
 * profile. Never infer the bespoke segmented/folding layout from QWERTY rows.
 * @param {HTMLElement} keyboardRoot
 * @returns {Map<string, {x:number, y:number}>}
 */
export function resolveKeyboardLetterGeometry(keyboardRoot) {
    const geometry = new Map();
    keyboardRoot.querySelectorAll('.jamos-search-key[data-code^="Key"]').forEach(button => {
        if (!(button instanceof HTMLElement) || !button.getClientRects().length) return;
        const code = button.dataset.code ?? '';
        if (!/^Key[A-Z]$/.test(code)) return;
        const rect = button.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const key = code.slice(3).toLowerCase();
        geometry.set(key, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    });
    return geometry;
}

/**
 * Resolve a physical swipe to the ordered key centers it actually crossed.
 * This is the deterministic literal path used when dictionary recognition is
 * inconclusive. It never invents a character: every emitted letter belongs to
 * a visible keyboard key and consecutive duplicates are collapsed.
 * @param {readonly {x:number,y:number}[]} points
 * @param {Map<string,{x:number,y:number}>} geometry
 * @returns {string}
 */
export function resolveKeyboardGestureLiteral(points, geometry) {
    if (!Array.isArray(points) || points.length === 0 || !(geometry instanceof Map) || geometry.size === 0)
        return '';
    const centers = [...geometry.entries()];
    const spacing = resolveGeometrySpacing(centers);
    const simplified = simplifyGesture(points, Math.max(8, Math.min(24, spacing * .28)));
    const destinations = resolveDestinationPoints(simplified, spacing);
    let text = '', previous = '';
    for (const point of destinations) {
        let key = '', nearest = Infinity;
        for (const [candidate, center] of centers) {
            const distance = Math.hypot(point.x - center.x, point.y - center.y);
            if (distance < nearest) {
                nearest = distance;
                key = candidate;
            }
        }
        if (key && key !== previous) {
            text += key;
            previous = key;
        }
    }
    return text;
}

function resolveDestinationPoints(points, spacing) {
    if (points.length < 3) return points;
    const destinations = [points[0]];
    const turnThreshold = Math.PI / 6;
    for (let index = 1; index < points.length - 1; index++) {
        const previous = points[index - 1], current = points[index], next = points[index + 1];
        const incoming = Math.hypot(current.x - previous.x, current.y - previous.y);
        const outgoing = Math.hypot(next.x - current.x, next.y - current.y);
        if (incoming < spacing * .28 || outgoing < spacing * .28) continue;
        const cosine = ((current.x - previous.x) * (next.x - current.x) +
            (current.y - previous.y) * (next.y - current.y)) / (incoming * outgoing);
        if (Math.acos(Math.max(-1, Math.min(1, cosine))) >= turnThreshold)
            destinations.push(current);
    }
    destinations.push(points.at(-1));
    return destinations;
}

function resolveGeometrySpacing(centers) {
    const neighbors = [];
    for (let index = 0; index < centers.length; index++) {
        let nearest = Infinity;
        for (let next = 0; next < centers.length; next++) {
            if (index === next) continue;
            const distance = Math.hypot(centers[index][1].x - centers[next][1].x,
                centers[index][1].y - centers[next][1].y);
            if (distance > 3 && distance < nearest) nearest = distance;
        }
        if (Number.isFinite(nearest)) neighbors.push(nearest);
    }
    neighbors.sort((a, b) => a - b);
    return neighbors.length ? neighbors[Math.floor(neighbors.length / 2)] : 32;
}

function perpendicularDistance(point, start, end) {
    const dx = end.x - start.x, dy = end.y - start.y;
    if (Math.abs(dx) < .001 && Math.abs(dy) < .001) return Math.hypot(point.x - start.x, point.y - start.y);
    return Math.abs(dy * point.x - dx * point.y + end.x * start.y - end.y * start.x) /
        Math.hypot(dx, dy);
}

function simplifyGesture(points, tolerance) {
    if (points.length < 3) return points;
    const keep = new Uint8Array(points.length);
    keep[0] = 1;
    keep[points.length - 1] = 1;
    const pending = [[0, points.length - 1]];
    while (pending.length) {
        const [startIndex, endIndex] = pending.pop();
        let furthest = -1, distance = tolerance;
        for (let index = startIndex + 1; index < endIndex; index++) {
            const candidate = perpendicularDistance(points[index], points[startIndex], points[endIndex]);
            if (candidate > distance) {
                distance = candidate;
                furthest = index;
            }
        }
        if (furthest < 0) continue;
        keep[furthest] = 1;
        pending.push([startIndex, furthest], [furthest, endIndex]);
    }
    return points.filter((_, index) => keep[index] === 1);
}

/**
 * Resolve mixed tap/swipe composition without consulting the dictionary.
 * Adjacent segments that share a boundary key are joined once.
 * @param {readonly ({kind:'tap',text:string}|{kind:'swipe',points:readonly {x:number,y:number}[]})[]} segments
 * @param {Map<string,{x:number,y:number}>} geometry
 * @returns {string}
 */
export function resolveKeyboardCompositionLiteral(segments, geometry) {
    if (!Array.isArray(segments)) return '';
    let text = '';
    for (const segment of segments) {
        const next = segment?.kind === 'tap'
            ? String(segment.text ?? '').toLowerCase().replace(/[^a-z]/g, '')
            : segment?.kind === 'swipe'
                ? resolveKeyboardGestureLiteral(segment.points, geometry)
                : '';
        if (!next) continue;
        text += text && text.at(-1) === next[0] ? next.slice(1) : next;
    }
    return text;
}

export class JamOSSwipeDecoder {
    #signature = '';
    #models = [];
    #spacing = 32;

    /** @param {Map<string, {x:number, y:number}>} geometry */
    setGeometry(geometry) {
        const signature = [...geometry].sort(([a], [b]) => a.localeCompare(b))
            .map(([key, center]) => `${key}:${Math.round(center.x)}:${Math.round(center.y)}`).join('|');
        if (this.#signature === signature) return;
        this.#signature = signature;
        // A single unusually close pair of keys is not representative of a
        // segmented keyboard's touch scale. That used to shrink every endpoint
        // tolerance, silently rejecting otherwise legible phone swipes.
        const pts = [...geometry.values()];
        const neighbors = [];
        for (let i = 0; i < pts.length; i++) {
            let nearest = Infinity;
            for (let j = 0; j < pts.length; j++) {
                if (i === j) continue;
                const d = distance(pts[i], pts[j]);
                if (d > 3 && d < nearest) nearest = d;
            }
            if (Number.isFinite(nearest)) neighbors.push(nearest);
        }
        neighbors.sort((a, b) => a - b);
        const median = neighbors.length
            ? neighbors[Math.floor(neighbors.length / 2)] : 32;
        this.#spacing = clamp(median, 20, 72);
        this.#models = WORDS.map((word, rank) => {
            const coords = [...word.replace(/(.)\1+/g, '$1')].map(key => geometry.get(key));
            if (coords.some(point => !point)) return null;
            return { word, rank, points: coords, samples: resampleGesture(coords), length: pathDistance(coords) };
        }).filter(Boolean);
    }

    /**
     * @param {readonly {x: number, y: number, t?: number}[]} points
     * @param {{prefix?: string, precedingWord?: string}} options
     */
    decode(points, options = {}) {
        const prefix = String(options.prefix ?? '').toLowerCase();
        const precedingWord = String(options.precedingWord ?? '').toLowerCase();
        if (points.length < 2 || this.#models.length === 0) {
            return Object.freeze({ word: null, confidence: 0, disposition: 'unknown', candidates: Object.freeze([]) });
        }
        const measured = resampleGesture(points);
        const scale = this.#spacing;
        const first = points[0], last = points[points.length - 1];
        const length = pathDistance(points);
        const ranked = [];
        for (const model of this.#models) {
            if (prefix && (!model.word.startsWith(prefix) || model.word.length <= prefix.length)) continue;
            const fragment = prefix ? model.word.slice(prefix.length) : model.word;
            const subset = prefix ? [...fragment.replace(/(.)\1+/g, '$1')].map(letter => this.#lookup(letter)) : model.points;
            if (!subset.length || subset.some(point => !point)) continue;
            const begin = distance(first, subset[0]) / scale;
            const end = distance(last, subset[subset.length - 1]) / scale;
            if (begin > 1.65 || end > 1.85) continue;
            const ideal = prefix ? resampleGesture(subset) : model.samples;
            let geometricCost = 0, directionCost = 0;
            for (let i = 0; i < measured.length; i++) {
                geometricCost += distance(measured[i], ideal[i]) / scale;
                if (i > 0) {
                    const dx = measured[i].x - measured[i - 1].x;
                    const dy = measured[i].y - measured[i - 1].y;
                    const ux = ideal[i].x - ideal[i - 1].x;
                    const uy = ideal[i].y - ideal[i - 1].y;
                    directionCost += 1 - clamp((dx*ux+dy*uy)/Math.max(.001, Math.hypot(dx,dy)*Math.hypot(ux,uy)), -1, 1);
                }
            }
            geometricCost /= measured.length;
            directionCost /= Math.max(1, measured.length - 1);
            const sequenceCost = 0; // Refined only for the bounded shortlist.
            const expectedLength = prefix ? pathDistance(subset) : model.length;
            const lengthCost = Math.abs(Math.log((length + scale) / (expectedLength + scale)));
            const languageCost = Math.log2(model.rank + 2) * .009 -
                ((PAIRS[precedingWord] ?? []).includes(model.word) ? .22 : 0);
            const score = geometricCost * .80 + sequenceCost * .65 +
                directionCost * .20 + lengthCost * .29 + begin * .27 + end * .60 + languageCost;
            ranked.push({ word: model.word, score, geometricCost, sequenceCost, languageCost, ideal });
        }
        ranked.sort((a, b) => a.score - b.score || a.word.localeCompare(b.word));
        // Two-stage decode: run the costlier elastic alignment on a fixed-size
        // geometric shortlist, never on the entire vocabulary per gesture.
        const shortlist = ranked.slice(0, 36);
        shortlist.forEach(candidate => {
            candidate.sequenceCost = bandedGestureDistance(measured, candidate.ideal, scale);
            candidate.score += candidate.sequenceCost * .65;
        });
        shortlist.sort((a, b) => a.score - b.score || a.word.localeCompare(b.word));
        const top = shortlist.slice(0, 3).map(({ideal, ...candidate}) => candidate);
        const best = top[0];
        if (!best || best.score > MIN_CONFIDENT_COST) {
            return Object.freeze({ word: null, confidence: 0, disposition: 'unknown', candidates: Object.freeze(top) });
        }
        const margin = (top[1]?.score ?? best.score + 1) - best.score;
        const confidence = clamp(1 - best.score / (MIN_CONFIDENT_COST * 2) + margin * .25, 0, 1);
        return Object.freeze({
            word: best.word,
            confidence,
            disposition: margin < .10 ? 'ambiguous' : 'confident',
            candidates: Object.freeze(top),
        });
    }


    // #region Segment-aware multi-stroke composition
    /**
     * Match arbitrary ordered taps and swipe segments against the same offline
     * lexicon as decode(). Taps are exact evidence, not speculative key crossings.
     * Adjacent strokes can share a boundary letter without duplicating it.
     *
     * @param {readonly (
     *  {kind:'tap', text:string} |
     *  {kind:'swipe', points:readonly {x:number,y:number,t?:number}[]}
     * )[]} segments
     * @param {{precedingWord?:string}} options
     */
    decodeComposition(segments, options = {}) {
        const unknown = () => Object.freeze({
            word: null, confidence: 0, disposition: 'unknown',
            candidates: Object.freeze([]),
        });
        if (!Array.isArray(segments) || segments.length === 0 ||
            segments.length > 12 || this.#models.length === 0) return unknown();

        const valid = [];
        let strokes = 0;
        for (const segment of segments) {
            if (segment.kind === 'tap') {
                const text = String(segment.text ?? '').toLowerCase();
                if (!/^[a-z]+$/.test(text)) return unknown();
                const previous = valid[valid.length - 1];
                if (previous?.kind === 'tap') previous.text += text;
                else valid.push({ kind: 'tap', text });
            } else if (segment.kind === 'swipe') {
                if (!Array.isArray(segment.points) || segment.points.length < 2) return unknown();
                const points = segment.points.slice(0, 160).filter(
                    point => Number.isFinite(point.x) && Number.isFinite(point.y));
                if (points.length < 2) return unknown();
                valid.push({
                    kind: 'swipe',
                    points,
                    measured: resampleGesture(points),
                    length: pathDistance(points),
                });
                strokes++;
            } else return unknown();
        }
        if (!strokes || valid.length > 12) return unknown();

        const leading = valid[0].kind === 'tap' ? valid[0].text : '';
        const trailing = valid[valid.length - 1].kind === 'tap'
            ? valid[valid.length - 1].text : '';
        const context = String(options.precedingWord ?? '').toLowerCase();
        const scale = Math.max(12, this.#spacing);
        const ranked = [];
        // Compute exact remaining-character constraints once per gesture.
        const reservedAfter = new Uint16Array(valid.length);
        let remaining = 0;
        for (let i = valid.length - 1; i >= 0; i--) {
            reservedAfter[i] = remaining;
            remaining += valid[i].kind === 'tap' ? valid[i].text.length : 2;
        }

        for (const model of this.#models) {
            const word = model.word;
            if (leading && !word.startsWith(leading)) continue;
            if (trailing && !word.endsWith(trailing)) continue;
            if (word.length < remaining) continue;

            // A small dynamic program explores where each stroke starts and
            // ends in this candidate word. Only the best path per offset lives.
            let states = new Map([[0, { cost: 0, parts: [] }]]);
            for (let step = 0; step < valid.length && states.size; step++) {
                const part = valid[step], next = new Map();
                for (const [index, state] of states) {
                    if (part.kind === 'tap') {
                        if (!word.startsWith(part.text, index)) continue;
                        const end = index + part.text.length;
                        const previous = next.get(end);
                        if (!previous || state.cost < previous.cost)
                            next.set(end, state);
                        continue;
                    }

                    const maxEnd = word.length - reservedAfter[step];
                    for (let end = index + 2; end <= maxEnd; end++) {
                        for (const overlap of [0, 1]) {
                            // Overlap one previously typed/touched boundary
                            // letter without consuming it a second time.
                            if (overlap && index === 0) continue;
                            const fragment = word.slice(index - overlap, end)
                                .replace(/(.)\1+/g, '$1');
                            const anchors = [...fragment].map(letter => this.#geometry.get(letter));
                            if (anchors.length < 2 || anchors.some(point => !point)) continue;
                            const first = distance(part.points[0], anchors[0]) / scale;
                            const last = distance(part.points[part.points.length - 1], anchors[anchors.length - 1]) / scale;
                            if (first > 1.55 || last > 1.75) continue;
                            const ideal = resampleGesture(anchors);
                            let shape = 0, direction = 0;
                            for (let i = 0; i < part.measured.length; i++) {
                                shape += distance(part.measured[i], ideal[i]) / scale;
                                if (i) {
                                    const a = part.measured[i], b = part.measured[i-1];
                                    const c = ideal[i], d = ideal[i-1];
                                    const dot = (a.x-b.x)*(c.x-d.x) + (a.y-b.y)*(c.y-d.y);
                                    const magnitude = Math.max(.001,
                                        Math.hypot(a.x-b.x,a.y-b.y)*Math.hypot(c.x-d.x,c.y-d.y));
                                    direction += 1 - clamp(dot / magnitude, -1, 1);
                                }
                            }
                            shape /= part.measured.length;
                            direction /= Math.max(1, part.measured.length - 1);
                            const relativeLength = Math.abs(Math.log(
                                (part.length + scale) / (pathDistance(anchors) + scale)));
                            const cost = state.cost + shape * .78 + direction * .16 +
                                relativeLength * .24 + first * .24 + last * .45 + overlap * .035;
                            if (cost > 5 * strokes) continue;
                            const previous = next.get(end);
                            if (!previous || cost < previous.cost) {
                                next.set(end, { cost, parts: state.parts.concat({
                                    measured: part.measured, ideal,
                                }) });
                            }
                        }
                    }
                }
                states = next;
            }

            const finished = states.get(word.length);
            if (!finished) continue;
            const geometryCost = finished.cost / strokes;
            const languageCost = Math.log2(model.rank + 2) * .009 -
                ((PAIRS[context] ?? []).includes(word) ? .22 : 0);
            ranked.push({
                word, geometricCost: geometryCost, languageCost,
                score: geometryCost + languageCost, parts: finished.parts,
            });
        }
        ranked.sort((a, b) => a.score - b.score || a.word.localeCompare(b.word));

        // Elastic alignment only runs on a fixed, small finalist shortlist.
        const shortlist = ranked.slice(0, 24);
        for (const candidate of shortlist) {
            let sequenceCost = 0;
            for (const part of candidate.parts)
                sequenceCost += bandedGestureDistance(part.measured, part.ideal, scale);
            candidate.sequenceCost = sequenceCost / strokes;
            candidate.score += candidate.sequenceCost * .55;
        }
        shortlist.sort((a, b) => a.score - b.score || a.word.localeCompare(b.word));
        const best = shortlist[0];
        const candidates = Object.freeze(shortlist.slice(0, 3).map(
            ({ parts, ...candidate }) => Object.freeze(candidate)));
        if (!best || best.score > 1.28) return Object.freeze({
            word: null, confidence: 0, disposition: 'unknown', candidates,
        });
        const margin = (shortlist[1]?.score ?? best.score + 1) - best.score;
        const confidence = clamp(1 - best.score / 2.56 + margin * .25, 0, 1);
        return Object.freeze({
            word: best.word,
            confidence,
            disposition: margin < .10 ? 'ambiguous' : 'confident',
            candidates,
        });
    }
    // #endregion

    // Cached geometry is used when decoding a prefix-specific suffix.
    /** @param {string} key */
    #lookup(key) { return this.#geometry.get(key); }
    #geometry = new Map();

    /** @param {Map<string, {x:number,y:number}>} geometry */
    updateGeometry(geometry) {
        this.#geometry = geometry;
        this.setGeometry(geometry);
    }
}

// #endregion
