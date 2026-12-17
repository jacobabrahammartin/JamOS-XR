/*──────────────────────────────────────────────────────────────────────────────
  TetrisGateway.ts • THE CIRCUITRY & DATA BUILD v13.1 (Lifecycle Fix)
  
  UPDATES:
  - ★ FIXED RE-ENTRY BUG: cleanup() now HIDES the canvas instead of destroying it.
      This allows you to open/close the game multiple times without refreshing.
  - ★ Z-INDEX STACKING: Overlay Canvas (200000) -> Toasts (200001).
  - ★ ROBUST START: start() ensures the canvas is attached to the DOM.
──────────────────────────────────────────────────────────────────────────────*/
import * as THREE from "three";
// --- CONFIG ---
const BOARD_W = 10;
const BOARD_H = 20;
const WIN_LINES = 10;
const MAX_JETRIS_HOLES = 5;
const HEADER_SAFE_ZONE_PX = 120;
const BOARD_MARGIN_PCT = 0.10;
const DEFAULT_SPEED_MS = 800;
// ─────────────────────────────────────────────────────────────
const setTimeout = window.setTimeout.bind(window);
// Neon Palette
const COLORS = {
    I: 0x00f0ff, O: 0xfff000, T: 0xa000ff, S: 0x00ff00,
    Z: 0xff0000, J: 0x0000ff, L: 0xffa500, Ghost: 0x222222,
    Verify: 0xffffff,
    DataBeam: 0x00ccff, // Cyan-Blue for Data Stream
    Circuit: 0x00ffff // Bright Cyan for Circuitry
};
const SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    O: [[0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    T: [[0, 1, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    S: [[0, 1, 1, 0], [1, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    Z: [[1, 1, 0, 0], [0, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    J: [[1, 0, 0, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
    L: [[0, 0, 1, 0], [1, 1, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0]]
};
const SHAPE_KEYS = Object.keys(SHAPES);
let GLOBAL_SESSION_COUNT = 0;
export class TetrisGateway {
    active = false;
    // ★ INTERNAL RENDERER FOR OVERLAY
    renderer;
    uiScene;
    uiCamera;
    root;
    boardGroup;
    holdGroup;
    holdMeshes = [];
    borderMesh = null;
    bgMesh = null;
    codeCanvas;
    codeCtx;
    codeTexture;
    codeOverlay = null;
    isLMBDown = false;
    lastMouseX = 0;
    dragThreshold = 25;
    xrControllerLeft = null;
    xrControllerRight = null;
    isXRDragging = false;
    lastXRX = 0;
    // Shadow Grid
    logicalGrid = [];
    grid = [];
    currentPiece = null;
    nextPieceType = "I";
    heldPieceType = null;
    canHold = true;
    linesCleared = 0;
    gameOver = false;
    gameMode = "JETRIS";
    hasInteractionStarted = false;
    isExploding = false;
    isUploading = false;
    isCollapsing = false;
    activeDebris = [];
    // Animation Systems
    activePulses = [];
    activeFX = [];
    borderPulse = 0;
    autoPilot = false;
    aiTickTimer = 0;
    dropInterval = DEFAULT_SPEED_MS;
    dropCounter = 0;
    onWin;
    onExit;
    matLitCache = {};
    matGlossyCache = {};
    matGlass;
    matBreach;
    matSuccess;
    matFailure;
    matBorder;
    matVerify;
    matDataBeam;
    matCircuitry;
    currentToast = null;
    constructor(onWin, onExit) {
        this.onWin = onWin;
        this.onExit = onExit;
        // ─────────────────────────────────────────────────────────────
        // ★ 1. CREATE DEDICATED OVERLAY RENDERER
        // ─────────────────────────────────────────────────────────────
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            powerPreference: "high-performance",
            alpha: false // Solid background covers the app
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        // High Z-Index to sit on top of everything
        this.renderer.domElement.id = "tetris-gateway-canvas";
        this.renderer.domElement.style.cssText = `
        position: fixed; 
        top: 0; 
        left: 0; 
        width: 100%; 
        height: 100%; 
        z-index: 200000; 
        outline: none;
        display: none; /* Hidden by default */
    `;
        // We append immediately, but hide it.
        document.body.appendChild(this.renderer.domElement);
        // ─────────────────────────────────────────────────────────────
        this.uiScene = new THREE.Scene();
        this.uiScene.background = new THREE.Color(0x050a14);
        this.uiScene.fog = new THREE.FogExp2(0x050a14, 0.02);
        const aspect = window.innerWidth / window.innerHeight;
        this.uiCamera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
        this.uiCamera.position.set(0, 0, 0);
        this.uiCamera.lookAt(0, 0, -1);
        const ambient = new THREE.AmbientLight(0xffffff, 0.7);
        const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
        dirLight.position.set(5, 10, 5);
        this.uiScene.add(ambient, dirLight);
        this.root = new THREE.Group();
        this.uiScene.add(this.root);
        this.boardGroup = new THREE.Group();
        this.root.add(this.boardGroup);
        this.holdGroup = new THREE.Group();
        this.holdGroup.position.set(-4.5, BOARD_H / 2 + 1.0, 0.5);
        this.boardGroup.add(this.holdGroup);
        this.codeCanvas = document.createElement('canvas');
        this.codeCanvas.width = 256;
        this.codeCanvas.height = 512;
        this.codeCtx = this.codeCanvas.getContext('2d');
        this.codeTexture = new THREE.CanvasTexture(this.codeCanvas);
        this.codeTexture.wrapS = THREE.RepeatWrapping;
        this.codeTexture.wrapT = THREE.RepeatWrapping;
        for (let y = 0; y < BOARD_H; y++) {
            this.grid[y] = Array(BOARD_W).fill(null);
            this.logicalGrid.push(Array(BOARD_W).fill(0));
        }
        this.matBreach = new THREE.MeshStandardMaterial({
            color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 3.0, roughness: 0.0, metalness: 0.8
        });
        this.matSuccess = new THREE.MeshStandardMaterial({
            color: 0x00ff00, emissive: 0x00ff00, emissiveIntensity: 2.0, roughness: 0.1, metalness: 0.1
        });
        this.matFailure = new THREE.MeshStandardMaterial({
            color: 0x550000, emissive: 0xff0000, emissiveIntensity: 1.5, roughness: 0.3, metalness: 0.5
        });
        this.matVerify = new THREE.MeshStandardMaterial({
            color: COLORS.Verify, emissive: COLORS.Verify, emissiveIntensity: 2.0, roughness: 0.1, metalness: 0.8
        });
        this.matGlass = new THREE.MeshPhysicalMaterial({
            color: 0x050b14, roughness: 0.1, metalness: 0.1, transmission: 0.5, thickness: 0.5, transparent: true, opacity: 0.90
        });
        this.matBorder = new THREE.LineBasicMaterial({
            color: 0x00f0ff, transparent: true, opacity: 0.4
        });
        this.matDataBeam = new THREE.MeshBasicMaterial({
            map: this.codeTexture,
            color: COLORS.DataBeam,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthTest: false
        });
        this.matCircuitry = new THREE.LineBasicMaterial({
            color: COLORS.Circuit,
            transparent: true,
            opacity: 1.0,
            blending: THREE.AdditiveBlending,
            depthTest: false
        });
    }
    setupXR(renderer) {
        this.xrControllerLeft = renderer.xr.getController(0);
        this.xrControllerRight = renderer.xr.getController(1);
        const onSelectStart = (e) => {
            if (!this.active)
                return;
            this.isXRDragging = true;
            this.lastXRX = e.target.position.x;
        };
        const onSelectEnd = () => { this.isXRDragging = false; };
        const ctrls = [this.xrControllerLeft, this.xrControllerRight];
        ctrls.forEach(c => {
            if (!c)
                return;
            c.addEventListener('selectstart', onSelectStart);
            c.addEventListener('selectend', onSelectEnd);
            c.addEventListener('squeezestart', () => this.performHold());
        });
    }
    start() {
        this.active = true;
        // ★ FIX: Ensure canvas is in DOM and Visible
        if (this.renderer && this.renderer.domElement) {
            if (!document.body.contains(this.renderer.domElement)) {
                document.body.appendChild(this.renderer.domElement);
            }
            this.renderer.domElement.style.display = 'block';
        }
        this.gameOver = false;
        this.isExploding = false;
        this.isUploading = false;
        this.isCollapsing = false;
        this.activeDebris = [];
        this.activePulses = [];
        this.activeFX = [];
        this.hasInteractionStarted = false;
        this.dropInterval = DEFAULT_SPEED_MS;
        this.heldPieceType = null;
        this.canHold = true;
        this.updateHoldDisplay();
        GLOBAL_SESSION_COUNT++;
        const randomSeed = Math.random();
        this.gameMode = randomSeed < 0.2 ? "TETRIS" : "JETRIS";
        this.logicalGrid = [];
        for (let y = 0; y < BOARD_H; y++)
            this.logicalGrid.push(Array(BOARD_W).fill(0));
        this.nextPieceType = SHAPE_KEYS[Math.floor(Math.random() * SHAPE_KEYS.length)];
        const startColor = this.gameMode === "TETRIS" ? 0x00f0ff : 0xff4400;
        this.matBorder.color.setHex(startColor);
        this.matBorder.opacity = 0.4;
        this.matGlass.opacity = 0.90;
        if (this.borderMesh) {
            this.borderMesh.position.set(0, 0, 0);
            this.borderMesh.rotation.set(0, 0, 0);
            this.borderMesh.scale.set(1, 1, 1);
            this.borderMesh.material = this.matBorder;
        }
        if (this.bgMesh) {
            this.bgMesh.visible = true;
            this.bgMesh.material = this.matGlass;
        }
        this.recalculateLayout();
        this.spawnPiece();
        window.addEventListener("keydown", this.handleKey);
        window.addEventListener("mousedown", this.handleMouseDown);
        window.addEventListener("mousemove", this.handleMouseMove);
        window.addEventListener("mouseup", this.handleMouseUp);
        window.addEventListener("wheel", this.handleWheel, { passive: false });
        window.addEventListener("contextmenu", this.handleContextMenu);
        window.addEventListener("resize", this.handleResize);
        if (this.gameMode === "TETRIS") {
            this.showToast(`SECURITY CHECK: CLEAR ${WIN_LINES} LINES`, false);
        }
        else {
            this.showToast(`"Information is alienated experience." - J.L.`, false);
        }
    }
    handleResize = () => {
        // Resize internal renderer
        if (this.renderer) {
            this.renderer.setSize(window.innerWidth, window.innerHeight);
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        }
        if (this.active)
            this.recalculateLayout();
    };
    updateCodeEffect(color) {
        const ctx = this.codeCtx;
        const w = this.codeCanvas.width;
        const h = this.codeCanvas.height;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = color;
        ctx.font = '12px monospace';
        const chars = "0123456789ABCDEF<>[]{}*&$#@!%".split("");
        for (let i = 0; i < 15; i++) {
            const char = chars[Math.floor(Math.random() * chars.length)];
            const x = Math.random() * w;
            const y = Math.random() * h;
            ctx.fillText(char, x, y);
        }
        this.codeTexture.needsUpdate = true;
    }
    handleMouseDown = (e) => {
        if (!this.active || this.gameOver)
            return;
        if (e.button === 0) {
            this.isLMBDown = true;
            this.lastMouseX = e.clientX;
        }
        if (e.button === 2) {
            this.performHold();
        }
    };
    handleMouseMove = (e) => {
        if (!this.active || !this.isLMBDown || !this.currentPiece)
            return;
        const deltaX = e.clientX - this.lastMouseX;
        if (Math.abs(deltaX) > this.dragThreshold) {
            const direction = deltaX > 0 ? 1 : -1;
            if (!this.checkCollision(direction, 0, this.currentPiece.shape)) {
                this.currentPiece.x += direction;
                this.updateMeshPositions();
                this.lastMouseX = e.clientX;
            }
        }
    };
    handleMouseUp = (e) => {
        if (e.button === 0)
            this.isLMBDown = false;
    };
    handleWheel = (e) => {
        if (!this.active || !this.currentPiece)
            return;
        e.preventDefault();
        if (this.isLMBDown) {
            if (e.deltaY > 0) {
                if (!this.checkCollision(0, -1, this.currentPiece.shape)) {
                    this.currentPiece.y--;
                    this.updateMeshPositions();
                }
            }
        }
        else {
            this.rotate();
        }
    };
    handleContextMenu = (e) => {
        if (this.active)
            e.preventDefault();
    };
    handleXRInput(dt, renderer) {
        if (!this.active || !this.currentPiece)
            return;
        const session = renderer.xr.getSession();
        if (!session)
            return;
        for (const source of session.inputSources) {
            if (!source.gamepad)
                continue;
            const axes = source.gamepad.axes;
            const thumbX = axes[2] || axes[0];
            const thumbY = axes[3] || axes[1];
            if (Math.abs(thumbX) > 0.5) {
                this.aiTickTimer += dt;
                if (this.aiTickTimer > 0.15) {
                    const dir = thumbX > 0 ? 1 : -1;
                    if (!this.checkCollision(dir, 0, this.currentPiece.shape)) {
                        this.currentPiece.x += dir;
                        this.updateMeshPositions();
                    }
                    this.aiTickTimer = 0;
                }
            }
            if (thumbY < -0.7) {
                this.aiTickTimer += dt;
                if (this.aiTickTimer > 0.2) {
                    this.rotate();
                    this.aiTickTimer = 0;
                }
            }
            if (this.isXRDragging && thumbY > 0.5) {
                if (!this.checkCollision(0, -1, this.currentPiece.shape)) {
                    this.currentPiece.y--;
                    this.updateMeshPositions();
                }
            }
        }
        const activeController = this.xrControllerRight || this.xrControllerLeft;
        if (this.isXRDragging && activeController) {
            const currentX = activeController.position.x;
            const diff = currentX - this.lastXRX;
            if (Math.abs(diff) > 0.1) {
                const dir = diff > 0 ? 1 : -1;
                if (!this.checkCollision(dir, 0, this.currentPiece.shape)) {
                    this.currentPiece.x += dir;
                    this.updateMeshPositions();
                    this.lastXRX = currentX;
                }
            }
        }
    }
    render(externalRenderer) {
        // If in XR, we MUST use the external renderer to render to the headset
        if (externalRenderer.xr.isPresenting) {
            externalRenderer.autoClear = false;
            externalRenderer.clearDepth();
            externalRenderer.render(this.uiScene, this.uiCamera);
            externalRenderer.autoClear = true;
        }
        else {
            // Desktop/Mobile: Use Overlay Canvas
            // Only render if active (saves GPU when overlay is hidden)
            if (this.active) {
                this.renderer.render(this.uiScene, this.uiCamera);
            }
        }
    }
    recalculateLayout() {
        this.uiCamera.aspect = window.innerWidth / window.innerHeight;
        this.uiCamera.updateProjectionMatrix();
        const distance = 5;
        const vFOV = THREE.MathUtils.degToRad(this.uiCamera.fov);
        const visibleHeight = 2 * Math.tan(vFOV / 2) * distance;
        const visibleWidth = visibleHeight * this.uiCamera.aspect;
        const screenH = window.innerHeight;
        const availableH_px = screenH - HEADER_SAFE_ZONE_PX;
        const availableH_units = (availableH_px / screenH) * visibleHeight;
        let scale = availableH_units / BOARD_H;
        const maxW_units = visibleWidth * (1 - BOARD_MARGIN_PCT * 2);
        if ((BOARD_W * scale) > maxW_units)
            scale = maxW_units / BOARD_W;
        this.root.position.set(0, 0, -distance);
        const bottomOfScreenY = -visibleHeight / 2;
        const boardHeight = BOARD_H * scale;
        const targetCenterY = bottomOfScreenY + (boardHeight / 2);
        this.boardGroup.position.y = targetCenterY;
        this.boardGroup.scale.setScalar(scale);
        this.buildBackground();
    }
    buildBackground() {
        const old = this.boardGroup.getObjectByName("bg_panel");
        if (old)
            this.boardGroup.remove(old);
        const w = BOARD_W, h = BOARD_H;
        const frame = new THREE.Group();
        frame.name = "bg_panel";
        const bgGeo = new THREE.PlaneGeometry(w + 1, h + 1);
        this.bgMesh = new THREE.Mesh(bgGeo, this.matGlass);
        this.bgMesh.position.z = -0.5;
        frame.add(this.bgMesh);
        const codeGeo = new THREE.PlaneGeometry(w, h);
        const codeMat = new THREE.MeshBasicMaterial({ map: this.codeTexture, transparent: true, opacity: 0 });
        this.codeOverlay = new THREE.Mesh(codeGeo, codeMat);
        this.codeOverlay.position.z = -0.45;
        frame.add(this.codeOverlay);
        const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, 1));
        this.borderMesh = new THREE.LineSegments(edges, this.matBorder);
        frame.add(this.borderMesh);
        this.boardGroup.add(frame);
        this.boardGroup.add(this.holdGroup);
    }
    updateHoldDisplay() {
        // Cast meshes as any to allow LineSegments into the array temporarily
        this.holdMeshes.forEach(m => { this.holdGroup.remove(m); m.geometry.dispose(); });
        this.holdMeshes = [];
        const boxGeo = new THREE.BoxGeometry(2.2, 2.2, 0.2);
        const boxEdge = new THREE.EdgesGeometry(boxGeo);
        const box = new THREE.LineSegments(boxEdge, this.matBorder);
        this.holdGroup.add(box);
        this.holdMeshes.push(box);
        if (!this.heldPieceType)
            return;
        const shape = SHAPES[this.heldPieceType];
        const colorHex = COLORS[this.heldPieceType];
        const mat = this.getLitMaterial(colorHex);
        const geo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
        const offsetX = -0.9;
        const offsetY = -0.9;
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (shape[r][c]) {
                    const m = new THREE.Mesh(geo, mat);
                    m.position.set((c * 0.5) + offsetX, ((3 - r) * 0.5) + offsetY, 0);
                    this.holdGroup.add(m);
                    this.holdMeshes.push(m);
                }
            }
        }
    }
    runAI() {
        try {
            if (!this.currentPiece)
                return;
            const resultKeep = this.evaluatePiece(this.currentPiece.type);
            if (!this.canHold) {
                this.executeMove(resultKeep.move);
                return;
            }
            const SAFETY_THRESHOLD = -50000;
            let shouldSwap = false;
            if (resultKeep.score < SAFETY_THRESHOLD) {
                const pieceToSwap = this.heldPieceType ? this.heldPieceType : this.nextPieceType;
                const resultSwap = this.evaluatePiece(pieceToSwap);
                if (resultSwap.score > resultKeep.score) {
                    shouldSwap = true;
                }
            }
            if (this.gameMode === "TETRIS" && resultKeep.score < 100) {
                const pieceToSwap = this.heldPieceType ? this.heldPieceType : this.nextPieceType;
                const resultSwap = this.evaluatePiece(pieceToSwap);
                if (resultSwap.score > resultKeep.score + 50)
                    shouldSwap = true;
            }
            if (shouldSwap) {
                this.performHold();
            }
            else {
                this.executeMove(resultKeep.move);
            }
        }
        catch (e) {
            console.warn("AI Calculation Skipped (Safety Net):", e);
            if (this.currentPiece)
                this.currentPiece.y--;
        }
    }
    spawnPiece(force = false, specificType = null) {
        if ((this.isExploding || this.isUploading || this.isCollapsing) && !force)
            return;
        let type = specificType || this.nextPieceType;
        if (!specificType && this.gameMode === "JETRIS") {
            let candidates = [type];
            let minH = BOARD_H, maxH = 0;
            let colHeights = new Array(BOARD_W).fill(0);
            for (let c = 0; c < BOARD_W; c++) {
                for (let r = BOARD_H - 1; r >= 0; r--) {
                    if (this.logicalGrid[r][c] === 1) {
                        colHeights[c] = r + 1;
                        break;
                    }
                }
                if (colHeights[c] < minH)
                    minH = colHeights[c];
                if (colHeights[c] > maxH)
                    maxH = colHeights[c];
            }
            const valleyWidth = colHeights.filter(h => h === minH).length;
            if (valleyWidth >= 4)
                candidates.push("I");
            else if (valleyWidth === 2)
                candidates.push("O");
            else if (valleyWidth === 3)
                candidates.push("T", "L", "J");
            else
                candidates.push("Z", "S");
            while (candidates.length < 3)
                candidates.push(SHAPE_KEYS[Math.floor(Math.random() * SHAPE_KEYS.length)]);
            let bestCandidate = candidates[0];
            let maxScore = -Infinity;
            for (const cand of candidates) {
                const analysis = this.evaluatePiece(cand);
                if (analysis.score > maxScore) {
                    maxScore = analysis.score;
                    bestCandidate = cand;
                }
            }
            const FATAL_SCORE = -100000;
            if (maxScore < FATAL_SCORE) {
                for (const key of SHAPE_KEYS) {
                    const analysis = this.evaluatePiece(key);
                    if (analysis.score > maxScore) {
                        maxScore = analysis.score;
                        bestCandidate = key;
                    }
                }
            }
            type = bestCandidate;
        }
        if (!specificType) {
            this.nextPieceType = SHAPE_KEYS[Math.floor(Math.random() * SHAPE_KEYS.length)];
        }
        const shape = SHAPES[type];
        const startX = Math.floor(BOARD_W / 2) - 2;
        let startY = BOARD_H - 1;
        if (this.checkCollisionInternal(startX, startY, shape)) {
            startY += 1;
        }
        const colorHex = COLORS[type];
        const glossMat = this.getGlossyMaterial(colorHex);
        const meshes = [];
        const geo = new THREE.BoxGeometry(0.9, 0.9, 0.9);
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (shape[r][c]) {
                    const m = new THREE.Mesh(geo, glossMat);
                    this.boardGroup.add(m);
                    meshes.push(m);
                }
            }
        }
        this.currentPiece = { shape, type, x: startX, y: startY, meshes };
        this.updateMeshPositions();
        if (this.checkCollision(0, 0, shape)) {
            this.triggerCollapseAnimation("BUFFER OVERFLOW");
        }
    }
    calculateSurvivalRating(colHeights) {
        let variance = 0;
        for (let i = 0; i < colHeights.length - 1; i++) {
            variance += Math.abs(colHeights[i] - colHeights[i + 1]);
        }
        return (20 - variance) * 1000;
    }
    evaluatePiece(pType) {
        const originalShape = SHAPES[pType];
        let bestScore = -Infinity;
        let bestMove = { x: 0, rot: 0 };
        for (let r = 0; r < 4; r++) {
            let shape = originalShape;
            for (let k = 0; k < r; k++)
                shape = this.rotateMatrix(shape);
            for (let tx = -2; tx < BOARD_W; tx++) {
                const startY = this.currentPiece ? this.currentPiece.y : BOARD_H - 1;
                let simY = startY;
                if (this.checkCollisionInternal(tx, startY, shape))
                    simY += 1;
                if (this.checkCollisionInternal(tx, simY, shape))
                    continue;
                let ty = simY;
                while (!this.checkCollisionInternal(tx, ty - 1, shape))
                    ty--;
                const score = this.calculateHeuristicScore(tx, ty, shape) + (Math.random() * 0.5);
                if (score > bestScore) {
                    bestScore = score;
                    bestMove = { x: tx, rot: r };
                }
            }
        }
        return { score: bestScore, move: bestMove };
    }
    executeMove(move) {
        if (!this.currentPiece)
            return;
        for (let i = 0; i < move.rot; i++)
            this.rotate();
        this.currentPiece.x = move.x;
        while (!this.checkCollision(0, -1, this.currentPiece.shape))
            this.currentPiece.y--;
        this.updateMeshPositions();
        this.lockPiece();
    }
    calculateHeuristicScore(x, y, shape) {
        let aggregateHeight = 0, holes = 0, bumpiness = 0, linesCleared = 0;
        let maxColHeight = 0;
        let deepHoles = 0;
        let contactArea = 0;
        const colHeights = new Array(BOARD_W).fill(0);
        const getVirtualCell = (r, c) => {
            if (r < 0 || c < 0 || c >= BOARD_W || r >= BOARD_H)
                return 1;
            if (this.logicalGrid[r][c] === 1)
                return 1;
            const localR = 3 - (r - y);
            const localC = c - x;
            if (localR >= 0 && localR < 4 && localC >= 0 && localC < 4) {
                if (shape[localR][localC])
                    return 1;
            }
            return 0;
        };
        for (let c = 0; c < BOARD_W; c++) {
            let colTopFound = false;
            for (let r = BOARD_H - 1; r >= 0; r--) {
                const val = getVirtualCell(r, c);
                if (val === 1) {
                    if (!colTopFound) {
                        colHeights[c] = r + 1;
                        colTopFound = true;
                    }
                }
                else {
                    if (colTopFound) {
                        holes++;
                        if (r < colHeights[c] - 2)
                            deepHoles++;
                    }
                }
            }
            aggregateHeight += colHeights[c];
            if (colHeights[c] > maxColHeight)
                maxColHeight = colHeights[c];
        }
        for (let r = 0; r < BOARD_H; r++) {
            let full = true;
            for (let c = 0; c < BOARD_W; c++) {
                if (getVirtualCell(r, c) === 0) {
                    full = false;
                    break;
                }
            }
            if (full)
                linesCleared++;
        }
        for (let c = 0; c < BOARD_W - 1; c++) {
            bumpiness += Math.abs(colHeights[c] - colHeights[c + 1]);
        }
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (shape[r][c]) {
                    const bx = x + c;
                    const by = y + (3 - r);
                    if (by >= 0 && by < BOARD_H) {
                        if (bx > 0 && this.logicalGrid[by][bx - 1])
                            contactArea++;
                        if (bx < BOARD_W - 1 && this.logicalGrid[by][bx + 1])
                            contactArea++;
                    }
                    if (by > 0 && by <= BOARD_H) {
                        if (this.logicalGrid[by - 1] && this.logicalGrid[by - 1][bx])
                            contactArea++;
                    }
                }
            }
        }
        let heightScore = 0;
        let wHoles = -1000000;
        let wFlatness = -500;
        if (this.gameMode === "JETRIS") {
            const fillRatio = (aggregateHeight / (BOARD_W * BOARD_H));
            const desperation = Math.max(0, Math.min(1, (fillRatio - 0.5) * 2));
            if (maxColHeight > 15) {
                heightScore = aggregateHeight * 50;
                wFlatness = -10;
                wHoles = -1000;
            }
            else {
                wFlatness = -500 + (desperation * 200);
                heightScore = -Math.pow(maxColHeight - 10, 2) * (1 - desperation);
            }
        }
        else {
            if (maxColHeight > 16)
                heightScore = -100000;
            wFlatness = -2.5;
            wHoles = -10.5;
        }
        let overflowDeath = 0;
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (shape[r][c] && y + (3 - r) >= BOARD_H)
                    overflowDeath = 1000000;
            }
        }
        return ((linesCleared * 1000.0) +
            (wHoles * (holes > 0 ? 1 : 0)) +
            (wHoles * 0.5 * deepHoles) +
            (wFlatness * bumpiness) +
            (contactArea * 50.0) +
            heightScore +
            (this.calculateSurvivalRating(colHeights) * 0.1) -
            overflowDeath);
    }
    rotateMatrix(m) {
        const N = 4;
        const r = Array.from({ length: N }, () => Array(N).fill(0));
        for (let i = 0; i < N; i++)
            for (let j = 0; j < N; j++)
                r[j][N - 1 - i] = m[i][j];
        return r;
    }
    checkCollisionInternal(tx, ty, shape) {
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (shape[r][c]) {
                    const bx = tx + c, by = ty + (3 - r);
                    if (bx < 0 || bx >= BOARD_W || by < 0)
                        return true;
                    if (by < BOARD_H && this.logicalGrid[by][bx] === 1)
                        return true;
                }
            }
        }
        return false;
    }
    getGlossyMaterial(hex) {
        const key = hex.toString();
        if (!this.matGlossyCache[key]) {
            this.matGlossyCache[key] = new THREE.MeshStandardMaterial({
                color: hex, roughness: 0.2, metalness: 0.1, emissive: 0x000000, transparent: false, opacity: 1.0
            });
        }
        return this.matGlossyCache[key];
    }
    getLitMaterial(hex) {
        const key = hex.toString();
        if (!this.matLitCache[key]) {
            this.matLitCache[key] = new THREE.MeshStandardMaterial({
                color: hex, emissive: hex, emissiveIntensity: 2.0, roughness: 0.1, metalness: 0.1
            });
        }
        return this.matLitCache[key];
    }
    performHold() {
        if (!this.canHold || !this.currentPiece)
            return;
        this.currentPiece.meshes.forEach(m => {
            this.boardGroup.remove(m);
            m.geometry.dispose();
        });
        const currentType = this.currentPiece.type;
        if (this.heldPieceType === null) {
            this.heldPieceType = currentType;
            this.spawnPiece(true);
        }
        else {
            const temp = this.heldPieceType;
            this.heldPieceType = currentType;
            this.spawnPiece(true, temp);
        }
        this.canHold = false;
        this.updateHoldDisplay();
    }
    updateMeshPositions() {
        if (!this.currentPiece)
            return;
        const { shape, x, y, meshes } = this.currentPiece;
        const offX = -BOARD_W / 2 + 0.5;
        const offY = -BOARD_H / 2 + 0.5;
        let i = 0;
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (shape[r][c]) {
                    const m = meshes[i++];
                    m.position.set(x + c + offX, y + (3 - r) + offY, 0.8);
                }
            }
        }
    }
    checkCollision(dx, dy, newShape) {
        if (!this.currentPiece)
            return false;
        return this.checkCollisionInternal(this.currentPiece.x + dx, this.currentPiece.y + dy, newShape);
    }
    lockPiece() {
        if (!this.currentPiece)
            return;
        const { shape, x, y, type, meshes } = this.currentPiece;
        const colorHex = COLORS[type];
        const litMat = this.getLitMaterial(colorHex);
        this.matBorder.color.setHex(colorHex);
        this.matBorder.opacity = 1.0;
        this.borderPulse = 1.0;
        let i = 0;
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                if (shape[r][c]) {
                    const boardX = x + c;
                    const boardY = y + (3 - r);
                    if (boardY >= 0 && boardY < BOARD_H) {
                        const m = meshes[i];
                        m.material = litMat;
                        const offX = -BOARD_W / 2 + 0.5;
                        const offY = -BOARD_H / 2 + 0.5;
                        m.position.set(boardX + offX, boardY + offY, 0.8);
                        this.grid[boardY][boardX] = m;
                        this.logicalGrid[boardY][boardX] = 1;
                    }
                    i++;
                }
            }
        }
        this.canHold = true;
        this.checkLines();
        let won = false;
        if (this.gameMode === "TETRIS") {
            if (this.linesCleared >= WIN_LINES) {
                won = true;
                this.triggerUploadAnimation();
            }
        }
        else {
            let holes = 0;
            for (let c = 0; c < BOARD_W; c++) {
                let t = false;
                for (let r = BOARD_H - 1; r >= 0; r--) {
                    if (this.logicalGrid[r][c] === 1)
                        t = true;
                    else if (t)
                        holes++;
                }
            }
            if (holes > MAX_JETRIS_HOLES) {
                this.triggerCollapseAnimation("STRUCTURAL FAILURE");
                return;
            }
            if (this.isBoardCompletelyFull()) {
                won = true;
                this.triggerBreachAnimation();
            }
        }
        if (won)
            return;
        this.spawnPiece();
    }
    isBoardCompletelyFull() {
        for (let y = 0; y < BOARD_H; y++) {
            for (let x = 0; x < BOARD_W; x++) {
                if (this.logicalGrid[y][x] === 0)
                    return false;
            }
        }
        return true;
    }
    collectDebris(group) {
        group.children.forEach((obj) => {
            if (obj === this.codeOverlay)
                return;
            if (obj === this.bgMesh)
                return;
            if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
                if (this.holdMeshes.includes(obj))
                    return;
                this.activeDebris.push(obj);
            }
            if (obj instanceof THREE.Group) {
                this.collectDebris(obj);
            }
        });
    }
    triggerCollapseAnimation(reason) {
        this.isCollapsing = true;
        this.gameOver = true;
        this.showToast(reason, true);
        if (this.codeOverlay)
            this.codeOverlay.material.opacity = 0.8;
        this.activeDebris = [];
        this.collectDebris(this.boardGroup);
        this.activeDebris.forEach(obj => {
            if (obj instanceof THREE.Mesh)
                obj.material = this.matFailure;
            obj.userData = {
                vel: { x: (Math.random() - 0.5) * 0.05, y: -0.1 - Math.random() * 0.1, z: 0 },
                rot: { x: Math.random() * 0.05, z: Math.random() * 0.05 }
            };
        });
        setTimeout(() => { this.cleanup(); this.onExit(); }, 3000);
    }
    triggerBreachAnimation() {
        this.isExploding = true;
        this.showToast("SYSTEM BREACH DETECTED: FIREWALL COLLAPSE", true);
        if (this.codeOverlay)
            this.codeOverlay.material.opacity = 0.6;
        this.activeDebris = [];
        this.collectDebris(this.boardGroup);
        this.activeDebris.forEach(obj => {
            if (obj instanceof THREE.Mesh)
                obj.material = this.matBreach;
            obj.userData = {
                vel: { x: obj.position.x * 0.04, y: obj.position.y * 0.04, z: Math.random() * 0.2 + 0.05 },
                rot: { x: Math.random() * 0.1, z: Math.random() * 0.1 }
            };
        });
        setTimeout(() => { this.cleanup(); this.onWin(); }, 2000);
    }
    triggerUploadAnimation() {
        this.isUploading = true;
        this.showToast("IDENTITY CONFIRMED: UPLOADING CREDENTIALS...", true);
        if (this.codeOverlay)
            this.codeOverlay.material.opacity = 0.6;
        this.activeDebris = [];
        for (let y = 0; y < BOARD_H; y++) {
            for (let x = 0; x < BOARD_W; x++) {
                const m = this.grid[y][x];
                if (m) {
                    m.material = this.matSuccess;
                    this.activeDebris.push(m);
                }
            }
        }
        if (this.borderMesh)
            this.activeDebris.push(this.borderMesh);
        setTimeout(() => { this.cleanup(); this.onWin(); }, 1500);
    }
    // ★ CHECK LINES: TRIGGERS VISUAL FX (BEAMS / CIRCUITS)
    checkLines() {
        let lines = [];
        for (let y = 0; y < BOARD_H; y++) {
            if (this.logicalGrid[y].every(cell => cell === 1))
                lines.push(y);
        }
        if (lines.length === 0)
            return;
        // ★ VISUAL FX TRIGGER: Create FX Objects
        const isQuad = lines.length >= 4;
        lines.forEach(y => {
            // Visual Logic: Center of the row in 3D space
            const yPos = y - BOARD_H / 2 + 0.5;
            if (isQuad) {
                // ★ CIRCUITRY EFFECT (Wireframes)
                this.grid[y].forEach(m => {
                    if (m) {
                        const edges = new THREE.EdgesGeometry(m.geometry);
                        const line = new THREE.LineSegments(edges, this.matCircuitry);
                        line.position.copy(m.position);
                        line.scale.set(1.05, 1.05, 1.05); // Slightly larger
                        this.boardGroup.add(line);
                        this.activeFX.push({ type: 'circuit', obj: line, timer: 1.0 });
                    }
                });
            }
            else {
                // ★ DATA BEAM EFFECT (Holographic Bar)
                const beamGeo = new THREE.BoxGeometry(BOARD_W, 1, 1.2);
                const beam = new THREE.Mesh(beamGeo, this.matDataBeam.clone()); // Clone for independent UVs
                beam.position.set(0, yPos, 0);
                this.boardGroup.add(beam);
                this.activeFX.push({ type: 'beam', obj: beam, timer: 1.0, mat: beam.material });
            }
        });
        if (this.gameMode === "JETRIS") {
            this.linesCleared += lines.length;
            const rowEffect = { timer: 1.0, meshes: [] };
            lines.forEach(y => {
                this.grid[y].forEach(m => {
                    if (m) {
                        // ★ TYPE SAFE FIX: Cast to single Material
                        rowEffect.meshes.push({ mesh: m, originalMat: m.material });
                        m.material = this.matVerify;
                        m.scale.set(1.2, 1.2, 1.2);
                    }
                });
            });
            this.activePulses.push(rowEffect);
            if (lines.length >= 4) {
                this.showToast(">>> SYSTEM INTEGRITY VERIFIED: BLOCK SECURE <<<", true);
            }
            return;
        }
        if (this.gameMode === "TETRIS") {
            this.linesCleared += lines.length;
            this.showToast(`LINES: ${this.linesCleared} / ${WIN_LINES}`, false);
            lines.forEach(y => {
                this.grid[y].forEach(m => { if (m) {
                    this.boardGroup.remove(m);
                    m.geometry.dispose();
                } });
                this.grid[y].fill(null);
                this.logicalGrid[y].fill(0);
            });
            for (let i = lines.length - 1; i >= 0; i--) {
                for (let y = lines[i]; y < BOARD_H - 1; y++) {
                    this.grid[y] = this.grid[y + 1];
                    this.logicalGrid[y] = this.logicalGrid[y + 1];
                    this.grid[y].forEach(m => { if (m)
                        m.position.y = y - BOARD_H / 2 + 0.5; });
                }
                this.grid[BOARD_H - 1] = Array(BOARD_W).fill(null);
                this.logicalGrid[BOARD_H - 1] = Array(BOARD_W).fill(0);
            }
        }
    }
    rotate() {
        if (!this.currentPiece)
            return;
        const rot = this.rotateMatrix(this.currentPiece.shape);
        if (!this.checkCollision(0, 0, rot))
            this.currentPiece.shape = rot;
        else if (!this.checkCollision(-1, 0, rot)) {
            this.currentPiece.x--;
            this.currentPiece.shape = rot;
        }
        else if (!this.checkCollision(1, 0, rot)) {
            this.currentPiece.x++;
            this.currentPiece.shape = rot;
        }
        this.updateMeshPositions();
    }
    handleKey = (e) => {
        if (!this.active || this.autoPilot || this.isExploding || this.isUploading || this.isCollapsing)
            return;
        if (!this.hasInteractionStarted) {
            this.hasInteractionStarted = true;
            this.showToast(this.gameMode, false);
        }
        if (e.shiftKey && e.key.toLowerCase() === 'w') {
            this.autoPilot = true;
            this.showToast("⚡ AUTO-PILOT ENGAGED ⚡", true);
            return;
        }
        if (e.key.toLowerCase() === 's') {
            this.performHold();
            return;
        }
        if (e.key === "ArrowLeft" && !this.checkCollision(-1, 0, this.currentPiece.shape)) {
            this.currentPiece.x--;
            this.updateMeshPositions();
        }
        else if (e.key === "ArrowRight" && !this.checkCollision(1, 0, this.currentPiece.shape)) {
            this.currentPiece.x++;
            this.updateMeshPositions();
        }
        else if (e.key === "ArrowUp") {
            this.rotate();
        }
        else if (e.key === "ArrowDown" && !this.checkCollision(0, -1, this.currentPiece.shape)) {
            this.currentPiece.y--;
            this.updateMeshPositions();
        }
    };
    processAnimations(dt) {
        if (this.matGlass.opacity > 0)
            this.matGlass.opacity -= dt;
        this.activeDebris.forEach(obj => {
            if (this.isCollapsing) {
                if (obj.userData.vel) {
                    obj.position.y += obj.userData.vel.y;
                    obj.userData.vel.y -= 0.01;
                    obj.rotation.x += obj.userData.rot.x;
                    obj.rotation.z += obj.userData.rot.z;
                }
            }
            else if (this.isExploding) {
                if (obj.userData.vel) {
                    obj.position.x += obj.userData.vel.x;
                    obj.position.y += obj.userData.vel.y;
                    obj.position.z += obj.userData.vel.z;
                    obj.rotation.x += obj.userData.rot.x;
                    obj.rotation.z += obj.userData.rot.z;
                }
            }
            else if (this.isUploading) {
                obj.position.y += 0.4;
                obj.scale.x *= 0.98;
                obj.scale.z *= 0.98;
                obj.rotation.y += 0.2;
            }
        });
    }
    update(dt, renderer) {
        if (this.isCollapsing || this.isExploding || this.isUploading) {
            this.updateCodeEffect(this.isCollapsing ? '#ff0000' : (this.isExploding ? '#ffa500' : '#00f0ff'));
            this.processAnimations(dt);
            return;
        }
        if (!this.active || this.gameOver)
            return;
        // ★ UPDATE PULSE SYSTEM
        for (let i = this.activePulses.length - 1; i >= 0; i--) {
            const pulse = this.activePulses[i];
            pulse.timer -= dt * 2.0;
            if (pulse.timer <= 0) {
                pulse.meshes.forEach(data => {
                    data.mesh.material = data.originalMat;
                    data.mesh.scale.set(1, 1, 1);
                });
                this.activePulses.splice(i, 1);
            }
            else {
                const s = 1.0 + (pulse.timer * 0.2);
                pulse.meshes.forEach(data => {
                    data.mesh.scale.set(s, s, s);
                });
            }
        }
        // ★ UPDATE VISUAL FX (BEAMS / CIRCUITS)
        for (let i = this.activeFX.length - 1; i >= 0; i--) {
            const fx = this.activeFX[i];
            fx.timer -= dt * 1.5; // FX fade speed
            if (fx.type === 'beam' && fx.mat && fx.mat.map) {
                // Scroll texture
                fx.mat.map.offset.x += dt * 2.0;
            }
            if (fx.timer <= 0) {
                this.boardGroup.remove(fx.obj);
                // Dispose geometries/materials to prevent leaks
                if (fx.obj.geometry)
                    fx.obj.geometry.dispose();
                if (fx.obj.material)
                    fx.obj.material.dispose();
                this.activeFX.splice(i, 1);
            }
            else {
                // Fade out
                if (fx.obj.material) {
                    fx.obj.material.opacity = fx.timer;
                }
            }
        }
        if (this.borderPulse > 0) {
            this.borderPulse -= dt * 2.0;
            if (this.borderPulse < 0)
                this.borderPulse = 0;
            this.matBorder.opacity = 0.4 + (this.borderPulse * 0.6);
        }
        if (renderer && renderer.xr.isPresenting) {
            this.handleXRInput(dt, renderer);
        }
        if (this.autoPilot) {
            this.aiTickTimer += dt * 1000;
            if (this.aiTickTimer > 60) {
                this.runAI();
                this.aiTickTimer = 0;
            }
            return;
        }
        this.dropCounter += dt * 1000;
        if (this.dropCounter > this.dropInterval) {
            if (!this.checkCollision(0, -1, this.currentPiece.shape)) {
                this.currentPiece.y--;
                this.updateMeshPositions();
            }
            else {
                this.lockPiece();
            }
            this.dropCounter = 0;
        }
    }
    showToast(msg, isTemporary) {
        if (this.currentToast)
            this.currentToast.remove();
        const t = document.createElement('div');
        t.textContent = msg;
        t.style.cssText = `
        position: fixed; top: 110px; left: 50%; transform: translateX(-50%);
        background: rgba(5,11,20,0.9); color: #00f0ff; 
        border: 1px solid #00f0ff; border-radius: 4px;
        padding: 8px 16px; font-family: ui-monospace, monospace; 
        font-weight: 700; font-size: 14px; 
        z-index: 200001; /* ★ FIX: Higher than canvas (200000) */
        pointer-events: none; box-shadow: 0 0 15px rgba(0,240,255,0.4);
    `;
        document.body.appendChild(t);
        this.currentToast = t;
        if (isTemporary) {
            setTimeout(() => {
                if (this.currentToast === t) {
                    t.remove();
                    this.currentToast = null;
                }
            }, 2500);
        }
    }
    cleanup() {
        this.active = false;
        // ★ FIX: HIDE CANVASES DO NOT REMOVE THEM
        // This keeps the WebGL Context alive so you can re-enter the game later.
        if (this.renderer && this.renderer.domElement) {
            this.renderer.domElement.style.display = 'none';
        }
        this.root.clear();
        this.boardGroup.clear();
        window.removeEventListener("keydown", this.handleKey);
        window.removeEventListener("mousedown", this.handleMouseDown);
        window.removeEventListener("mousemove", this.handleMouseMove);
        window.removeEventListener("mouseup", this.handleMouseUp);
        window.removeEventListener("wheel", this.handleWheel);
        window.removeEventListener("contextmenu", this.handleContextMenu);
        window.removeEventListener("resize", this.handleResize);
        this.grid.forEach(row => row.forEach(m => { if (m)
            m.geometry.dispose(); }));
        this.grid = [];
        this.logicalGrid = [];
        this.activeDebris = [];
        this.activePulses = [];
        this.activeFX = [];
        if (this.currentToast)
            this.currentToast.remove();
    }
}
