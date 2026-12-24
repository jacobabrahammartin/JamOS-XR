import * as THREE from 'three';
import { RoundedVideoMaterial } from '../RoundedVideoMaterial.js';
import { createGLTFLoader } from '../gltf/createGLTFLoader.js';
import { homeCardPreferences, resolveHomeGraphicMotion, smoothUnit, clampUnit } from './HomeCardPreferences.js';
import { GEAR_MASTER_SIZE, GEAR_CENTER, GEAR_JOINTS, GEAR_PIECES, gearPiecePose } from './HomeCardGearGeometry.js';
import { HOME_GRAPHIC_VERTEX, PORTRAIT_WAVE_FRAGMENT, GEAR_PIECE_FRAGMENT, CIRCUIT_VERTEX, CIRCUIT_FRAGMENT } from './HomeCardGraphicsShaders.js';

const asset = name => new URL(`../../assets/home-card-graphics/${name}`, import.meta.url).href;
const noop = () => {};
const EMPTY_VISUAL = Object.freeze({ update: noop, fit: noop, dispose: noop, meshes: Object.freeze([]) });

// #region Owned resources and asynchronous admission
class ResourceScope {
    state = 'open';
    resources = new Set();
    own(resource) {
        ({ open: () => this.resources.add(resource), closed: () => resource.dispose?.() })[this.state]();
        return resource;
    }
    dispose = () => {
        this.state = 'closed';
        this.resources.forEach(resource => resource.dispose?.());
        this.resources.clear();
    };
    texture(name) {
        return new THREE.TextureLoader().loadAsync(asset(name)).then(texture => {
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = 2;
            return this.own(texture);
        });
    }
}
const shaderMaterial = (scope, fragmentShader, uniforms, vertexShader = HOME_GRAPHIC_VERTEX) => scope.own(new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: `uniform float uHomeGraphicOpacity;\n${fragmentShader}`.replace('#include <colorspace_fragment>', 'gl_FragColor.a *= uHomeGraphicOpacity;\n#include <colorspace_fragment>'),
    uniforms: { ...uniforms, uHomeGraphicOpacity: { value: 1 } },
    transparent: Boolean(1), depthWrite: Boolean(0), toneMapped: Boolean(0),
    side: THREE.DoubleSide, forceSinglePass: Boolean(1),
}));
const plane = (scope, material, width = 1, height = 1) => new THREE.Mesh(scope.own(new THREE.PlaneGeometry(width, height)), material);
const basic = (scope, color, opacity = 1) => scope.own(new THREE.MeshBasicMaterial({ color, opacity, transparent: Boolean(1), depthWrite: Boolean(0), toneMapped: Boolean(0) }));

function makeVisual(root, meshes, update = noop, aspect = 1, dispose = noop) {
    const fit = (width, height) => {
        const scale = Math.min(width / aspect, height);
        root.scale.setScalar(scale);
    };
    return { root, meshes, update, fit, dispose };
}
// #endregion

// #region About Me: supplied portrait textures; alpha-confined reveal
async function createPortrait(scope) {
    const [natural, wireframe, background, border] = await Promise.all([
        scope.texture('portrait-natural.png'), scope.texture('portrait-wireframe.png'),
        scope.texture('portrait-background.png'), scope.texture('portrait-border.png'),
    ]);
    const uniforms = {
        uNatural: { value: natural }, uWireframe: { value: wireframe },
        uTime: { value: 0 }, uMotion: { value: 0 }, uSpectrum: { value: 0 },
        // Registration is independent of device orientation and card transforms.
        uWireUv: { value: new THREE.Vector4(1.03, 1.0, -.012, -.008) },
    };
    const material = shaderMaterial(scope, PORTRAIT_WAVE_FRAGMENT, uniforms);
    const mesh = plane(scope, material);
    const root = new THREE.Group();
    const layers = [background,border].map(texture => plane(scope, scope.own(new THREE.MeshBasicMaterial({map:texture,transparent:Boolean(1),depthWrite:Boolean(0),toneMapped:Boolean(0)}))));
    layers[0].position.z = -.002;
    layers[1].position.z = .002;
    root.add(layers[0],mesh,layers[1]);
    return makeVisual(root, [layers[0],mesh,layers[1]], frame => {
        uniforms.uTime.value = frame.time;
        uniforms.uMotion.value = frame.motion;
        uniforms.uSpectrum.value = Number(frame.palette === 'spectrum');
    });
}
// #endregion

// #region Projects: one decoder, poster in static mode
async function createProjects(scope) {
    const poster = await scope.texture('projects-poster.webp');
    const material = scope.own(new RoundedVideoMaterial(poster, .1));
    // One rounded surface owns poster and video; preserve the host's opacity
    // and the existing basic material's output color conversion.
    material.uniforms.uHomeGraphicOpacity = material.uniforms.opacity;
    Object.defineProperty(material, 'map', { get: () => material.uniforms.map.value });
    material.fragmentShader = material.fragmentShader
        .replace('vec4 finalColor =', `${THREE.ShaderChunk.map_fragment.replaceAll('vMapUv', 'vUv')
            .replace('diffuseColor *= sampledDiffuseColor;', 'texColor = sampledDiffuseColor;')}\nvec4 finalColor =`)
        .replace('gl_FragColor = finalColor;', 'gl_FragColor = finalColor;\n#include <colorspace_fragment>');
    material.uniforms.aspect.value = 16 / 9;
    const mesh = plane(scope, material, 16 / 9, 1);
    let video = null, videoTexture = null, playback = 'poster';
    let playRevision = 0;
    const stop = () => {
        playRevision += 1;
        video?.pause();
        playback = 'poster';
        material.setTexture(poster);
        material.uniforms.aspect.value = 16 / 9;
        material.needsUpdate = Boolean(1);
    };
    const release = () => {
        stop();
        video?.removeAttribute('src');
        video?.load();
        video = null;
        videoTexture = null;
    };
    const start = () => {
        video ??= Object.assign(document.createElement('video'), { muted: Boolean(1), loop: Boolean(1), playsInline: Boolean(1), preload: 'none' });
        video.getAttribute('src') || video.setAttribute('src', asset('projects-collage.mp4'));
        videoTexture ??= scope.own(new THREE.VideoTexture(video));
        videoTexture.colorSpace = THREE.SRGBColorSpace;
        playback = 'pending';
        const revision = ++playRevision;
        video.play().then(() => {
            (scope.state === 'open' && playback === 'pending' && revision === playRevision) ? (() => {
                material.setTexture(videoTexture);
                material.uniforms.aspect.value = 16 / 9;
                material.needsUpdate = Boolean(1);
                playback = 'playing';
            })() : video?.pause();
        }).catch(() => { revision === playRevision && (playback = 'blocked'); });
    };
    const transitions = {
        'poster:play': start, 'blocked:play': noop, 'pending:play': noop, 'playing:play': noop,
        'poster:stop': noop, 'blocked:stop': stop, 'pending:stop': stop, 'playing:stop': stop,
    };
    return makeVisual(mesh, [mesh], frame => transitions[`${playback}:${frame.motion > 0 ? 'play' : 'stop'}`](), 16 / 9, release);
}
// #endregion

// #region Skills: optimized existing model and a local-coordinate energy wave
async function createSkills(scope) {
    const gltf = await createGLTFLoader().loadAsync(asset('skills-dna.glb'));
    const model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    model.position.sub(center);
    const root = new THREE.Group();
    const turntable = new THREE.Group();
    const holder = new THREE.Group();
    holder.add(model);
    holder.scale.setScalar(1 / Math.max(size.y, size.x, size.z, .001));
    turntable.add(holder);
    root.add(turntable);
    const meshes = [];
    const shared = new Map();
    const uniforms = { uHomeDnaTime: { value: 0 }, uHomeDnaMotion: { value: 0 } };
    model.traverse(node => {
        node.geometry && (() => {
            scope.own(node.geometry);
            const source = node.material;
            const material = shared.get(source) ?? (() => {
                // Vertex colors in the supplied asset carry its actual cyan/metal
                // appearance. An unlit derivative avoids requiring extra lights.
                const next = scope.own(new THREE.MeshBasicMaterial({
                    color: source.color ?? 0xffffff, vertexColors: Boolean(node.geometry.attributes.color),
                    transparent: Boolean(1), opacity: source.opacity,
                    depthWrite: Boolean(0), side: THREE.DoubleSide, forceSinglePass: Boolean(1),
                    toneMapped: Boolean(0),
                }));
                next.onBeforeCompile = shader => {
                    Object.assign(shader.uniforms, uniforms);
                    shader.vertexShader = `varying float vHomeDnaY;\n${shader.vertexShader}`
                        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHomeDnaY = position.y;');
                    shader.fragmentShader = `varying float vHomeDnaY;\nuniform float uHomeDnaTime;\nuniform float uHomeDnaMotion;\n${shader.fragmentShader}`
                        .replace('#include <opaque_fragment>', `float wave = pow(.5 + .5 * sin(vHomeDnaY * 1.6 - uHomeDnaTime * 1.3), 12.);\noutgoingLight += vec3(.04,.16,.2) * wave * uHomeDnaMotion;\n#include <opaque_fragment>`);
                };
                next.customProgramCacheKey = () => 'home-dna-wave-v1';
                shared.set(source, next);
                scope.own(source);
                return next;
            })();
            node.material = material;
            meshes.push(node);
        })();
    });
    // Register even a late GLB load with its closed scope, disposing every owned
    // geometry/material rather than allowing an abandoned promise to retain it.
    return makeVisual(root, meshes, frame => {
        turntable.rotation.y = frame.time * .19;
        uniforms.uHomeDnaTime.value = frame.time;
        uniforms.uHomeDnaMotion.value = frame.motion;
    });
}
// #endregion

// #region Contact: human connection, stable symbols and routed circuit energy
function circuitLine(scope, points, color) {
    const distances = [0];
    points.slice(1).forEach((point, index) => distances.push(distances.at(-1) + point.distanceTo(points[index])));
    const total = distances.at(-1) || 1;
    const geometry = scope.own(new THREE.BufferGeometry().setFromPoints(points));
    geometry.setAttribute('pathDistance', new THREE.Float32BufferAttribute(distances.map(value => value / total), 1));
    const uniforms = { uTime: { value: 0 }, uMotion: { value: 0 }, uFocus: { value: 0 }, uActivation: { value: 0 }, uColor: { value: new THREE.Color(color) } };
    const material = shaderMaterial(scope, CIRCUIT_FRAGMENT, uniforms, CIRCUIT_VERTEX);
    return { mesh: new THREE.Line(geometry, material), uniforms };
}

function contactSymbols(scope) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#9beeff';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const path = data => ctx.stroke(new Path2D(data));
    // Handshake, envelope, LinkedIn, GitHub and telephone stay decorative.
    path('M413 305 L437 267 L468 284 L443 329 Z M611 305 L587 267 L556 284 L581 329 Z M456 287 L489 281 L517 274 L573 301 L582 325 L541 367 L518 374 L451 324 M493 283 L477 307 Q477 324 493 315 L516 300 L571 336 M483 333 L518 370 M501 327 L537 361 M519 320 L552 347');
    path('M181 190 V135 H259 V190 Z M181 135 L220 165 L259 135');
    ctx.fillStyle = '#9beeff';
    ctx.textAlign = 'center';
    ctx.font = '700 66px sans-serif';
    ctx.fillText('in', 804, 184);
    path('M200 511 V493 Q166 489 166 460 Q166 443 179 435 L177 411 L199 424 H224 L246 411 L244 435 Q257 442 257 460 Q257 490 224 493 V511 M200 498 Q172 504 166 486');
    path('M777 429 Q804 415 831 429 L837 447 H816 L811 436 H797 L792 447 H771 Z M785 452 H823 L832 497 H776 Z');
    ctx.beginPath(); ctx.arc(804, 473, 10, 0, Math.PI * 2); ctx.stroke();
    const texture = scope.own(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    return plane(scope, scope.own(new THREE.MeshBasicMaterial({ map: texture, transparent: Boolean(1), depthWrite: Boolean(0), toneMapped: Boolean(0) })), 1.6, 1);
}

async function createContact(scope) {
    const root = new THREE.Group();
    const meshes = [];
    const lines = [];
    const positions = [[-.456, .25], [.456, .25], [-.456, -.24], [.456, -.24]];
    const symbol = contactSymbols(scope);
    symbol.position.z = .004;
    root.add(symbol); meshes.push(symbol);
    const ringGeometry = scope.own(new THREE.RingGeometry(.135, .14, 64));
    const ringMaterial = basic(scope, '#48bdd9', .7);
    positions.forEach(([x,y]) => {
        const ring = new THREE.Mesh(ringGeometry, ringMaterial);
        ring.position.set(x,y,0);
        root.add(ring); meshes.push(ring);
        const sign = Math.sign(x);
        const circuit = circuitLine(scope, [new THREE.Vector3(sign * .18, y * .25, .002), new THREE.Vector3(sign * .26,y*.25,.002), new THREE.Vector3(sign * .34,y,.002), new THREE.Vector3(x-sign*.14,y,.002)], '#73dfff');
        root.add(circuit.mesh); meshes.push(circuit.mesh); lines.push(circuit);
    });
    const core = new THREE.Mesh(scope.own(new THREE.RingGeometry(.18,.188,96)), basic(scope,'#7ce5f5'));
    root.add(core); meshes.push(core);
    return makeVisual(root, meshes, frame => lines.forEach(line => {
        line.uniforms.uTime.value = frame.time;
        line.uniforms.uMotion.value = frame.motion;
        line.uniforms.uFocus.value = frame.focus;
    }), 1.6);
}
// #endregion

// #region Settings: shared master masks, exact endpoint transforms
function gearMask(scope, index) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = GEAR_MASTER_SIZE;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    const rects = [[0,0,768,768],[768,0,768,768],[768,768,768,768],[0,768,768,768]];
    ctx.fillRect(...rects[index]);
    ctx.fill(new Path2D(`${GEAR_JOINTS[index]} Z`));
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill(new Path2D(`${GEAR_JOINTS[(index + 3) % 4]} Z`));
    ctx.beginPath(); ctx.arc(...GEAR_CENTER, 116, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.beginPath(); ctx.arc(...GEAR_CENTER, 626, 0, Math.PI * 2); ctx.fill();
    const texture = scope.own(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
}

function gearCoreMask(scope) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = GEAR_MASTER_SIZE;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(...GEAR_CENTER,116,0,Math.PI*2); ctx.fill();
    const texture = scope.own(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
}

async function createSettings(scope) {
    const artwork = await scope.texture('settings-gear.webp');
    const root = new THREE.Group();
    const pieces = GEAR_PIECES.map((_piece, index) => {
        const uniforms = { uArtwork: { value: artwork }, uMask: { value: gearMask(scope,index) }, uFocus: { value: 0 }, uActivation: { value: 0 } };
        const mesh = plane(scope, shaderMaterial(scope, GEAR_PIECE_FRAGMENT, uniforms));
        root.add(mesh);
        return { mesh, uniforms, pose: {} };
    });
    const centerUniforms = { uArtwork:{value:artwork},uMask:{value:gearCoreMask(scope)},uFocus:{value:0},uActivation:{value:0} };
    const centerArtwork = plane(scope,shaderMaterial(scope,GEAR_PIECE_FRAGMENT,centerUniforms));
    root.add(centerArtwork);
    const core = new THREE.Mesh(scope.own(new THREE.RingGeometry(.05,.065,64)), basic(scope,'#68d9ed'));
    core.position.z = .003;
    root.add(core);
    const lines = GEAR_PIECES.map(piece => {
        const [x,y] = piece.pivot;
        const line = circuitLine(scope, [new THREE.Vector3(x*.27,y*.27,.014), new THREE.Vector3(x*.7,y*.27,.014), new THREE.Vector3(x,y*.7,.014), new THREE.Vector3(x*1.4,y*.7,.014)], piece.color);
        root.add(line.mesh);
        return line;
    });
    const meshes = [...pieces.map(piece => piece.mesh), centerArtwork, core, ...lines.map(line => line.mesh)];
    let fitScale = 1;
    const visual = makeVisual(root, meshes, frame => {
        const assembly = frame.motionMode === 'static' ? 1 : frame.focus;
        root.scale.setScalar(fitScale / (1.55 - .55 * assembly));
        pieces.forEach((piece,index) => {
            gearPiecePose(index,assembly,piece.pose);
            piece.mesh.position.set(piece.pose.x,piece.pose.y,piece.pose.z);
            piece.mesh.rotation.z = piece.pose.angle;
            piece.uniforms.uFocus.value = frame.focus;
            piece.uniforms.uActivation.value = frame.activation;
        });
        lines.forEach(line => {
            line.mesh.visible = frame.focus > .995;
            line.uniforms.uTime.value = frame.time;
            line.uniforms.uMotion.value = frame.motion;
            line.uniforms.uFocus.value = frame.focus;
            line.uniforms.uActivation.value = frame.activationProgress;
        });
        const intensity = .45 + frame.focus * .4 + frame.activation * .15;
        core.material.color.setRGB(.15 * intensity,.65 * intensity,.8 * intensity);
        centerUniforms.uFocus.value = frame.focus;
        centerUniforms.uActivation.value = frame.activation;
    }, 1.55);
    // Make room for each piece's rotated silhouette without changing card geometry.
    visual.fit = (width,height) => { fitScale = Math.min(width,height); root.scale.setScalar(fitScale / 1.55); };
    return visual;
}
// #endregion

const FACTORIES = Object.freeze({ about: createPortrait, projects: createProjects, skills: createSkills, contact: createContact, settings: createSettings });
const FOCUS_CYCLE_SECONDS = Object.freeze({ about: 7, projects: 12, skills: 4, contact: 4, settings: .65 });

// #region Card-owned lifecycle; host supplies frames, focus, layout and ordering
export class HomeCardGraphicSlot {
    root = new THREE.Group();
    state = 'original';
    generation = 0;
    scope = null;
    visual = EMPTY_VISUAL;
    opacityMaterials = new Map();
    opacity = 1;
    appliedOpacity = -1;
    frame = { time: 0, focus: 0, motion: 0, motionMode: 'static', activation: 0, activationProgress: 0, palette: 'cyan' };
    width = 1;
    height = 1;
    bounds = {};
    clock = 0;
    focusElapsed = 0;
    selectedAt = -10;
    lastFrameKey = '';
    admission = 'waiting';
    constructor(id, parent, originalMedia = null, store = homeCardPreferences, onInvalidate = noop) {
        this.id = id;
        this.originalMedia = originalMedia;
        this.store = store;
        this.onInvalidate = onInvalidate;
        this.root.name = `HomeCardGraphic_${id}`;
        this.root.userData.homeCardGraphic = id;
        parent.add(this.root);
        this.unsubscribe = store.subscribe(this.reconcile);
        this.mediaQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
        this.mediaQuery?.addEventListener('change', this.invalidate);
        globalThis.document?.addEventListener('visibilitychange',this.handleVisibility);
    }
    invalidate = () => { this.lastFrameKey = ''; this.onInvalidate?.(); };
    reconcile = () => {
        const presentation = this.store.getSnapshot().cards[this.id] ?? 'original';
        presentation === 'original' && this.release();
        this.invalidate();
    };
    setBounds(width,height,centerY) {
        this.root.position.set(0,centerY,.016);
        (width !== this.width || height !== this.height) && (() => {
            this.width = width;
            this.height = height;
            this.visual.fit(width,height);
            this.invalidate();
        })();
    }
    setRenderOrder(order) {
        this.root.renderOrder = order;
        this.visual.meshes.forEach(mesh => { mesh.renderOrder = order; });
    }
    setOpacity(opacity) {
        const value = clampUnit(opacity);
        this.opacity = value;
        value !== this.appliedOpacity && (() => {
            this.opacityMaterials.forEach((base,material) => {
                material.uniforms?.uHomeGraphicOpacity
                    ? (material.uniforms.uHomeGraphicOpacity.value = value)
                    : (material.opacity = base * value);
            });
            this.appliedOpacity = value;
        })();
    }
    select() {
        this.selectedAt = this.clock;
        this.invalidate();
    }
    ownsOriginalMedia() { return this.state === 'ready' && this.store.getSnapshot().cards[this.id] === 'enhanced'; }
    hasActiveWork() { return this.lastFrameKey === '' || this.frame.motion > 0 || this.frame.activation > 0; }
    allowsOriginalPlayback() {
        return resolveHomeGraphicMotion(this.store.getSnapshot(), this.store.getMotionOverride(), this.mediaQuery?.matches) !== 'static' && globalThis.document?.visibilityState !== 'hidden';
    }
    handleVisibility = () => { globalThis.document?.visibilityState === 'hidden' ? this.suspend() : this.invalidate(); };
    suspend() {
        this.frame.motion = 0;
        this.visual.update(this.frame);
        this.root.visible = Boolean(0);
        this.invalidate();
    }
    release() {
        this.generation += 1;
        this.visual.dispose();
        this.scope?.dispose();
        this.scope = null;
        this.root.clear();
        this.visual = EMPTY_VISUAL;
        this.opacityMaterials.clear();
        this.state = 'original';
        this.originalMedia && (this.originalMedia.visible = Boolean(1));
        this.invalidate();
    }
    prepare() {
        this.state = 'loading';
        const generation = ++this.generation;
        const scope = new ResourceScope();
        this.scope = scope;
        FACTORIES[this.id](scope).then(visual => {
            const current = this.generation === generation && scope.state === 'open';
            current ? (() => {
                this.visual = visual;
                this.root.add(visual.root);
                visual.fit(this.width,this.height);
                this.visual.meshes.forEach(mesh => { mesh.renderOrder = this.root.renderOrder; });
                this.visual.meshes.forEach(mesh => this.opacityMaterials.set(mesh.material,mesh.material.opacity));
                this.appliedOpacity = -1;
                this.setOpacity(this.opacity);
                this.state = 'ready';
                this.originalMedia && (this.originalMedia.visible = Boolean(0));
                this.originalVideo?.pause();
                this.invalidate();
            })() : (() => { visual.dispose(); scope.dispose(); })();
        }).catch(error => {
            scope.dispose();
            this.generation === generation && (() => {
                this.state = 'failed';
                this.root.userData.loadError = String(error?.message ?? error);
            })();
        });
    }
    // Called by the owning browser/XR presenter. No RAF, timer, renderer or camera.
    update(dt, focus, visibility, activity = 'active') {
        const snapshot = this.store.getSnapshot();
        const wanted = snapshot.cards[this.id] === 'enhanced';
        const visible = visibility === 'visible' && activity === 'active' && globalThis.document?.visibilityState !== 'hidden';
        const admitted = wanted && visible;
        admitted && this.state === 'original' && this.prepare();
        const motionMode = resolveHomeGraphicMotion(snapshot,this.store.getMotionOverride(),this.mediaQuery?.matches);
        const nextFocus = clampUnit(focus);
        const focused = admitted && nextFocus > .001;
        this.focusElapsed = focused ? this.focusElapsed + Math.max(0,Number(dt)||0) : 0;
        const finiteCycle = FOCUS_CYCLE_SECONDS[this.id];
        const running = focused && motionMode !== 'static' && (motionMode === 'animated' || this.focusElapsed < finiteCycle);
        this.clock += Math.max(0,Number(dt)||0);
        this.frame.time = motionMode === 'focus-driven' ? Math.min(this.focusElapsed,finiteCycle) : this.frame.time + Math.max(0,Number(dt)||0) * Number(running);
        this.frame.focus = smoothUnit(nextFocus);
        this.frame.motion = Number(running);
        this.frame.motionMode = motionMode;
        this.frame.palette = snapshot.portraitPalette;
        const age = this.clock - this.selectedAt;
        this.frame.activationProgress = age < .65 && admitted && motionMode !== 'static' ? clampUnit(age/.65) : 0;
        this.frame.activation = Math.sin(this.frame.activationProgress*Math.PI);
        const key = `${this.state}|${this.frame.focus}|${Number(visible)}|${motionMode}|${this.frame.palette}`;
        const dirty = key !== this.lastFrameKey || running || this.frame.activation > 0;
        dirty && this.visual.update(this.frame);
        this.root.visible = Boolean(admitted && this.state === 'ready');
        this.lastFrameKey = key;
    }
    dispose() {
        this.unsubscribe();
        this.mediaQuery?.removeEventListener('change',this.invalidate);
        globalThis.document?.removeEventListener('visibilitychange',this.handleVisibility);
        this.release();
        this.root.removeFromParent();
    }
    report() {
        return { id:this.id,state:this.state,generation:this.generation,ownedResources:this.scope?.resources.size??0,focus:this.frame.focus,motion:this.frame.motionMode,animationTime:this.frame.time,originalPlayback:this.originalVideo?.paused === Boolean(0) ? 'playing' : 'paused',loadError:this.root.userData.loadError??null };
    }
}
// #endregion
