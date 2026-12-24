// JamOSProjectFolderScreen.ts
// Three.js + TypeScript • JamOS "Retro Futurism Folder"
// OPTIMIZED: Per-Project Intro States + Global Text Caching + Garbage Collection Fixes
import * as THREE from "three";
// #region --- 🎨 SKIN CONFIGURATION ---
const CURRENT_THEME = "jamos";
const DrawFunctions = {
    laboratory: (ctx, w, h, c) => {
        ctx.fillStyle = c.backgroundBase;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = c.backgroundDetail;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < w; i += 80) {
            ctx.moveTo(i, 0);
            ctx.lineTo(i, h);
        }
        for (let i = 0; i < h; i += 80) {
            ctx.moveTo(0, i);
            ctx.lineTo(w, i);
        }
        ctx.stroke();
        ctx.fillStyle = "rgba(0, 100, 200, 0.15)";
        ctx.font = "bold 40px 'Courier New'";
        // Binary noise
        const symbols = ["{", "}", "<", ">", "0", "1", ";", "//", "$", "_", "■"];
        for (let i = 0; i < 60; i++) {
            const char = symbols[Math.floor(Math.random() * symbols.length)];
            const x = Math.random() * w;
            const y = Math.random() * h;
            const scale = 0.5 + Math.random();
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(scale, scale);
            ctx.fillText(char, 0, 0);
            ctx.restore();
        }
    },
    jamos: (ctx, w, h, c) => {
        // Optimized Gradient: Only create if dimensions change (usually static per screen)
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "#000814");
        grad.addColorStop(0.5, "#001a33");
        grad.addColorStop(1, "#002a4d");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        const p = 15;
        const r = 60;
        ctx.shadowColor = "#0066FF";
        ctx.shadowBlur = 30;
        ctx.strokeStyle = "#0088FF";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(p + r, p);
        ctx.lineTo(w - p - r, p);
        ctx.quadraticCurveTo(w - p, p, w - p, p + r);
        ctx.lineTo(w - p, h - p - r);
        ctx.quadraticCurveTo(w - p, h - p, w - p - r, h - p);
        ctx.lineTo(p + r, h - p);
        ctx.quadraticCurveTo(p, h - p, p, h - p - r);
        ctx.lineTo(p, p + r);
        ctx.quadraticCurveTo(p, p, p + r, p);
        ctx.closePath();
        ctx.stroke();
        // Header Line Animation
        const offset = c.headerOffset || 0;
        const lineBaseY = 200;
        const lineTargetY = 120;
        const currentLineY = lineBaseY - (offset * (lineBaseY - lineTargetY));
        ctx.shadowBlur = 0;
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(0, 100, 255, 0.5)";
        ctx.beginPath();
        ctx.moveTo(p, currentLineY);
        ctx.lineTo(w - p, currentLineY);
        ctx.stroke();
    },
    terminal: (ctx, w, h, c) => {
        ctx.fillStyle = c.backgroundBase;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "rgba(0, 255, 50, 0.03)";
        for (let i = 0; i < h; i += 4) {
            ctx.fillRect(0, i, w, 2);
        }
        const grad = ctx.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, w);
        grad.addColorStop(0, "rgba(0, 50, 0, 0)");
        grad.addColorStop(1, "rgba(0, 20, 0, 0.6)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
    },
    blueprint: (ctx, w, h, c) => {
        ctx.fillStyle = c.backgroundBase;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = c.backgroundDetail;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        for (let i = 0; i < w; i += 100) {
            ctx.moveTo(i, 0);
            ctx.lineTo(i, h);
        }
        for (let i = 0; i < h; i += 100) {
            ctx.moveTo(0, i);
            ctx.lineTo(w, i);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath();
        for (let i = 0; i < w; i += 100) {
            for (let j = 0; j < h; j += 100) {
                ctx.moveTo(i - 10, j);
                ctx.lineTo(i + 10, j);
                ctx.moveTo(i, j - 10);
                ctx.lineTo(i, j + 10);
            }
        }
        ctx.stroke();
    },
    vaporwave: (ctx, w, h, c) => {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "#2b003b");
        grad.addColorStop(1, "#590055");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = c.backgroundDetail;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < w; i += 80) {
            ctx.moveTo(w / 2, -h);
            ctx.lineTo(i, h);
        }
        for (let i = 0; i < h; i += 60) {
            ctx.moveTo(0, i);
            ctx.lineTo(w, i);
        }
        ctx.stroke();
    },
    noir: (ctx, w, h, c) => {
        ctx.fillStyle = c.backgroundBase;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 5000; i++) {
            ctx.fillStyle = `rgba(255,255,255, ${Math.random() * 0.05})`;
            const x = Math.random() * w;
            const y = Math.random() * h;
            const s = Math.random() * 3;
            ctx.fillRect(x, y, s, s);
        }
        ctx.strokeStyle = c.textHighlight;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(40, 220);
        ctx.lineTo(w - 40, 220);
        ctx.stroke();
    },
    zen: (ctx, w, h, c) => {
        ctx.fillStyle = c.backgroundBase;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(100, 90, 80, 0.1)";
        ctx.beginPath();
        for (let i = 0; i < 500; i++) {
            const x = Math.random() * w;
            const y = Math.random() * h;
            ctx.moveTo(x, y);
            ctx.lineTo(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30);
        }
        ctx.stroke();
    },
    cyber_mecha: (ctx, w, h, c) => {
        ctx.fillStyle = c.backgroundBase;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = c.backgroundDetail;
        ctx.lineWidth = 2;
        const drawGlobe = (cx, cy, r) => {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(cx, cy, r, r * 0.4, Math.PI / 4, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(cx, cy, r, r * 0.4, -Math.PI / 4, 0, Math.PI * 2);
            ctx.stroke();
        };
        drawGlobe(w * 0.7, h * 0.5, h * 0.6);
        drawGlobe(w * 0.3, h * 0.8, h * 0.4);
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#E6007E";
        ctx.beginPath();
        ctx.moveTo(0, 100);
        ctx.lineTo(w, 100);
        ctx.stroke();
    },
    hitech_robotics: (ctx, w, h, c) => {
        ctx.fillStyle = c.backgroundBase;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = c.backgroundDetail;
        const spacing = 40;
        for (let x = 0; x < w; x += spacing) {
            for (let y = 0; y < h; y += spacing) {
                ctx.beginPath();
                ctx.arc(x, y, 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.strokeStyle = c.textHighlight;
        ctx.lineWidth = 4;
        const b = 40;
        ctx.beginPath();
        ctx.moveTo(b + 50, b);
        ctx.lineTo(b, b);
        ctx.lineTo(b, b + 50);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w - b - 50, h - b);
        ctx.lineTo(w - b, h - b);
        ctx.lineTo(w - b, h - b - 50);
        ctx.stroke();
    },
};
const THEMES = {
    laboratory: { name: "Laboratory", backgroundBase: "#DDDDDD", backgroundDetail: "#CCCCCC", textTitle: "#111111", textBody: "#222222", textHighlight: "#0066FF", fontTitle: "bold 80px 'Segoe UI', sans-serif", fontBody: "40px 'Courier New', monospace", brightnessCap: 0.85, drawBackground: DrawFunctions.laboratory },
    jamos: { name: "JamOS Native", backgroundBase: "#000814", backgroundDetail: "#0066FF", textTitle: "#FFFFFF", textBody: "#00DDFF", textHighlight: "#0066FF", fontTitle: "bold 80px 'Segoe UI', 'Roboto', sans-serif", fontBody: "40px 'Segoe UI', 'Roboto', sans-serif", brightnessCap: 1.2, drawBackground: DrawFunctions.jamos },
    terminal: { name: "Terminal", backgroundBase: "#050a05", backgroundDetail: "transparent", textTitle: "#00FF33", textBody: "#00CC22", textHighlight: "#00FF33", fontTitle: "bold 80px 'Courier New', monospace", fontBody: "40px 'Lucida Console', monospace", brightnessCap: 1.5, drawBackground: DrawFunctions.terminal },
    blueprint: { name: "Blueprint", backgroundBase: "#003366", backgroundDetail: "rgba(255,255,255,0.2)", textTitle: "#FFFFFF", textBody: "#EEEEEE", textHighlight: "#FFCC00", fontTitle: "bold 80px 'Trebuchet MS', sans-serif", fontBody: "italic 40px 'Segoe UI', sans-serif", brightnessCap: 0.9, drawBackground: DrawFunctions.blueprint },
    vaporwave: { name: "Vaporwave", backgroundBase: "#2b003b", backgroundDetail: "rgba(0, 255, 255, 0.3)", textTitle: "#FF00FF", textBody: "#00FFFF", textHighlight: "#FFFFFF", fontTitle: "bold italic 80px 'Impact', sans-serif", fontBody: "40px 'Verdana', sans-serif", brightnessCap: 1.2, drawBackground: DrawFunctions.vaporwave },
    noir: { name: "Noir", backgroundBase: "#1a1a1a", backgroundDetail: "transparent", textTitle: "#FFAA00", textBody: "#FFCC99", textHighlight: "#FF5500", fontTitle: "bold 80px 'Times New Roman', serif", fontBody: "40px 'Courier New', monospace", brightnessCap: 1.1, drawBackground: DrawFunctions.noir },
    zen: { name: "Zen", backgroundBase: "#F5F0E6", backgroundDetail: "transparent", textTitle: "#2F2F2F", textBody: "#4A4A4A", textHighlight: "#CC4444", fontTitle: "bold 80px 'Georgia', serif", fontBody: "40px 'Georgia', serif", brightnessCap: 0.8, drawBackground: DrawFunctions.zen },
    cyber_mecha: { name: "Cyber Mecha", backgroundBase: "#080808", backgroundDetail: "rgba(0, 110, 255, 0.4)", textTitle: "#FFEE00", textBody: "#00CCFF", textHighlight: "#E6007E", fontTitle: "90px 'Russo One', 'Arial Black', sans-serif", fontBody: "bold 40px 'Orbitron', 'Segoe UI', sans-serif", brightnessCap: 1.3, drawBackground: DrawFunctions.cyber_mecha },
    hitech_robotics: { name: "Hitech Robotics", backgroundBase: "#050505", backgroundDetail: "#333333", textTitle: "#00FFFF", textBody: "#AAFFFF", textHighlight: "#FFFFFF", fontTitle: "100px 'Orbitron', 'Verdana', sans-serif", fontBody: "300 40px 'Orbitron', 'Arial', sans-serif", brightnessCap: 1.2, drawBackground: DrawFunctions.hitech_robotics }
};
// ★ DATA UPDATE: Regular-case Titles & Categories (TTS-friendly)
export const PORTFOLIO_DATA = {
    /* #region PASS69.516 - Web folder content */
    "XR Bootcamp - Tic-Tac-Toe": {"title": "XR Bootcamp - Tic-Tac-Toe", "category": "Playable coursework", "description": "A Unity Tic-Tac-Toe game with player-versus-AI play, win and draw detection, replay controls and a custom neon visual treatment.\n\nThe demonstration compares the standard game and its customized visual version. The project showcases game-state management, interaction design and C# development."},
    "Toy Rocket & Emoji Animations": {"title": "Toy Rocket & Emoji Animations", "category": "Animation showcase", "description": "A Unity animation showcase combining a toy rocket scene and expressive animated emoji characters.\n\nThe recording presents the rocket and robot composition alongside character animation studies. The showcase demonstrates real-time scene composition, lighting and animation."},
    "Jaron Lanier - Glass Sculpture": {"title": "Jaron Lanier - Glass Sculpture", "category": "Digital sculpture", "description": "A glass-inspired digital sculpture using faceted geometry, translucent surfaces and chromatic material presentation.\n\nA portrait-centered sculptural artwork presented in Unity. The video demonstrates material appearance, geometric composition and real-time visualization."},
    "MazeBot Experiment": {"title": "MazeBot Experiment", "category": "Technical prototype", "description": "A Unity technical prototype exploring a three-dimensional maze environment and runtime behavior.\n\nAn editor-based demonstration of spatial scene construction and iterative technical experimentation; not presented as a shipped game."},
    "Block Tower Experiment": {"title": "Block Tower Experiment", "category": "Technical prototype", "description": "A Unity development prototype exploring modular block-based scene construction and runtime experimentation.\n\nThe recording captures foundational 3D development and iterative testing in Unity; not presented as a shipped game."},
    "UX Design Portfolio": {"title": "UX Design Portfolio", "category": "Interactive portfolio", "description": "A folder-inspired professional UX portfolio featuring color-coded information architecture, accordion navigation and progressive disclosure.\n\nDemonstrates structured professional content, interaction design and visual hierarchy across a responsive portfolio interface. Figma design work is part of the project history. "},
    "IT Support Portfolio": {"title": "IT Support Portfolio", "category": "Professional portfolio", "description": "A dedicated IT support portfolio presenting endpoint troubleshooting, hardware and software diagnostics, networking, technical documentation and professional certifications.\n\nThe recording demonstrates theme switching, professional navigation, case-study links, and organized technical competencies. The website is a separate professional deliverable."},
    "ALIVE Performance Studio": {"title": "ALIVE Performance Studio", "category": "Interactive performance application", "description": "An interactive digital performance environment combining audiovisual presentation, creative interaction and recording in a browser-based studio.\n\nThe recording demonstrates the performance presentation. This is an independent application family; internal concert director and performance subsystems are not listed as separate projects."},
    "Virtual Espresso Lab": {"title": "Virtual Espresso Lab", "category": "Interactive coffee experience", "description": "An interactive virtual coffee experience combining coffee craftsmanship, digital product presentation and responsive 3D interaction.\n\nThe demonstration connects professional coffee experience with interactive software and visual presentation. The complete video is retained in a web-compatible playback encode."},
    "Gucci Gundam Suit": {"title": "Gucci Gundam Suit", "category": "Hard-surface concept artwork", "description": "A fashion-inspired mechanical armor concept combining modular hard-surface geometry, metallic materials and futuristic character design.\n\nThe video presents individual armor components and assembled configurations. Independent concept artwork; no official brand collaboration is implied."},
    "Baby Dragons": {"title": "Baby Dragons", "category": "Organic creature artwork", "description": "A stylized 3D creature collection featuring expressive dragon characters, organic forms and contrasting material palettes.\n\nThe recording presents red and blue character variations, including distinctive horns, wings and facial features. This artistic deliverable is distinct from instructional course content."},
    "Lava Lamp Lab": {"title": "Lava Lamp Lab", "category": "Procedural visualization", "description": "An interactive real-time visualization exploring organic liquid motion, dynamic materials, lighting and procedural animation.\n\nThe application demonstrates creative software and real-time visual experimentation through an interactive lava lamp presentation."},
    "MentorMe Collective - UX Track Lead": {"title": "MentorMe Collective - UX Track Lead", "category": "Instructional curriculum", "description": "UX instructional curriculum covering human-centered design, user research, design thinking, usability evaluation and persona development.\n\nCreated during volunteer UX Track Lead work. The presentation demonstrates structured learning objectives, educational communication and design methodology."},
    "Skillademia - Nomad Sculpt": {"title": "Skillademia - Nomad Sculpt", "category": "Professional instructional course", "description": "Practical digital sculpting instruction covering brushes, geometry manipulation, hard-surface modeling, organic sculpting and stylized character development.\n\nDeveloped as a contracted 3D instructor. The demonstration uses Nomad Sculpt and practical project-based learning, with visible input and tool demonstrations."},
    /* #endregion */
    "Project Showreel": {
        title: "Project Showreel",
        category: "Highlights",
        description: "A fast-paced visual compilation demonstrating core competencies in XR development.\n\n• Advanced Unity Shader Graph implementations including volumetric lighting and holographic projection effects.\n• Cross-platform spatial UI systems scaling from mobile AR (iOS/Android) to high-end VR (Quest 3/Vision Pro).\n• Performance-critical optimization techniques: occlusion culling, texture atlasing, and batching strategies.\n\n[LINK: View Full Breakdown]",
    },
    "General Project Showreel": {
        title: "Project Showreel",
        category: "Highlights",
        description: "A fast-paced visual compilation demonstrating core competencies in XR development.\n\n• Advanced Unity Shader Graph implementations including volumetric lighting and holographic projection effects.\n• Cross-platform spatial UI systems scaling from mobile AR (iOS/Android) to high-end VR (Quest 3/Vision Pro).\n• Performance-critical optimization techniques: occlusion culling, texture atlasing, and batching strategies.\n\n[LINK: View Full Breakdown]",
    },
    "Arturnia": {
        title: "Arturnia",
        category: "Retro UI / Game",
        description: "A stylized retro-futuristic flight simulator blending 80s wireframe aesthetics with modern physics.\n\n• Engineered a custom CRT emulation pipeline with chromatic aberration, scanline jitter, and phosphor persistence.\n• Developed a diegetic cockpit UI system where all instrumentation exists as physical 3D objects in the scene.\n• Implemented a custom vector-based font rendering engine to ensure text remains crisp at any viewing angle.\n\n[LINK: Source Code]",
    },
    "Cube Vortex": {
        title: "Cube Vortex",
        category: "VFX Experiment",
        description: "A massive-scale particle simulation pushing the boundaries of WebGL and WebXR performance.\n\n• Simulates 50,000+ physics-reactive cubes utilizing GPU hardware instancing and compute shaders for position updates.\n• Features complex velocity field calculations that react to user hand-tracking data with sub-millisecond latency.\n• Optimized with dynamic frustum culling and Level of Detail (LOD) systems to maintain stable 90Hz on mobile chipsets.\n\n[LINK: Live Demo]",
    },
    "Cube Vortex Experiments": {
        title: "Cube Vortex",
        category: "VFX Experiment",
        description: "A massive-scale particle simulation pushing the boundaries of WebGL and WebXR performance.\n\n• Simulates 50,000+ physics-reactive cubes utilizing GPU hardware instancing and compute shaders for position updates.\n• Features complex velocity field calculations that react to user hand-tracking data with sub-millisecond latency.\n• Optimized with dynamic frustum culling and Level of Detail (LOD) systems to maintain stable 90Hz on mobile chipsets.\n\n[LINK: Live Demo]",
    },
    "JamOS XR": {
        title: "J.A.M. OS XR",
        category: "Operating System",
        description: "The architectural foundation for a next-generation spatial computing workspace.\n\n• Features a robust window management system supporting 6DoF spatial anchoring and fluid window resizing.\n• Implements an intelligent multi-tasking layout engine that procedurally adapts content to the user's physical environment.\n• Utilizes a custom gesture recognition neural network for intuitive 'Minority Report' style air-gesture controls.\n\n[LINK: Documentation]",
    },
    "J.A.M. OS XR": {
        title: "J.A.M. OS XR",
        category: "Operating System",
        description: "The architectural foundation for a next-generation spatial computing workspace.\n\n• Features a robust window management system supporting 6DoF spatial anchoring and fluid window resizing.\n• Implements an intelligent multi-tasking layout engine that procedurally adapts content to the user's physical environment.\n• Utilizes a custom gesture recognition neural network for intuitive 'Minority Report' style air-gesture controls.\n\n[LINK: Documentation]",
    },
    "J.A.M OS XR": {
        title: "J.A.M. OS XR",
        category: "Operating System",
        description: "The architectural foundation for a next-generation spatial computing workspace.\n\n• Features a robust window management system supporting 6DoF spatial anchoring and fluid window resizing.\n• Implements an intelligent multi-tasking layout engine that procedurally adapts content to the user's physical environment.\n• Utilizes a custom gesture recognition neural network for intuitive 'Minority Report' style air-gesture controls.\n\n[LINK: Documentation]",
    },
    "Anti-Gravity Bowling": {
        title: "Anti-Gravity Bowling",
        category: "VR Physics",
        description: "A non-Euclidean physics playground that reimagines classic arcade mechanics.\n\n• Features dynamic gravity wells and black holes that warp ball trajectories in real-time based on player input.\n• Built upon a custom deterministic physics solver tailored for orbital mechanics and elastic collision stability.\n• Includes robust networked multiplayer support via Photon PUN2 for synchronized, chaotic competitive play.",
    },
    "Laser Eyes XR": {
        title: "Laser Eyes XR",
        category: "AR Prototype",
        description: "An Augmented Reality combat prototype focusing on high-precision gaze interaction.\n\n• Integrates eye-tracking raycasts to trigger interactions and targeting systems with millisecond accuracy.\n• Features real-time mesh destruction and particle collision systems overlaid seamlessly onto the real world.\n• Utilizes the Depth API for real-time occlusion, allowing virtual lasers to hide behind physical furniture.",
    },
    "FTPXR": {
        title: "FTPXR",
        category: "Network Tool",
        description: "A spatial file transfer client that transforms data management into a tactile experience.\n\n• Visualizes remote server directories as interactive, physical floating filing cabinets in 3D space.\n• Supports intuitive drag-and-drop file management between local and remote systems using hand tracking.\n• Implements secure SSH tunneling and SFTP protocols for encrypted, enterprise-grade data transfer within VR.",
    },
    "M.R. Roboto": {
        title: "M.R. Roboto",
        category: "AI Companion",
        description: "An LLM-powered dashboard assistant providing contextual help and companionship.\n\n• Features context-aware voice command recognition for hands-free system control and query resolution.\n• Performs real-time sentiment analysis on user input to adjust the avatar's facial expressions and tone dynamically.\n• Integrated directly into the OS shell for seamless access to system documentation, scheduling, and tools.",
    },
    "CompTIA XR": {
        title: "CompTIA XR",
        category: "Certification",
        description: "An interactive immersive learning module designed for IT certification training.\n\n• Visualizes complex network topologies and signal flows in 3D space to aid in conceptual understanding.\n• Simulates PC hardware assembly with physics-based component slotting, validation, and error reporting.\n• Provides real-time quiz feedback and detailed progress tracking via a spatial learning management system (LMS).",
    },
};
// #region --- SHADERS ---
// 1. BASE PLANE SHADER (Materialize/Dissolve)
const BASE_SHADER = {
    vertex: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragment: `
    uniform sampler2D uMap; uniform float uProgress; uniform float uTime; uniform float uBrightness; uniform vec3 uLaserColor; uniform float uErrorMode;
    varying vec2 vUv;
    float random(vec2 st) { return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123); }
    void main() {
      vec4 texColor = texture2D(uMap, vUv);
      vec3 cleanLook = texColor.rgb * uBrightness;
      float noise = random(floor(vUv * 60.0)); 
      if (step(noise, uProgress) < 0.1) discard;
      float isEdge = step(uProgress - 0.05, noise) * step(noise, uProgress) * (1.0 - step(1.0, uProgress));
      float blink = step(0.0, sin(mod(uTime, 2.0) * 15.0)) * step(mod(uTime, 2.0), 0.5) * uErrorMode;
      vec3 finalColor = mix(cleanLook, mix(uLaserColor, vec3(1.0), blink), isEdge);
      finalColor += (cleanLook * blink * 0.3);
      gl_FragColor = vec4(finalColor, 1.0);
    }
  `
};
// 2. GLASS TEXT SHADER (Blur + Fade)
const GLASS_TEXT_SHADER = {
    vertex: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragment: `
    uniform sampler2D uMap; 
    uniform float uBlur;   // 0.0 = Sharp, 1.0 = Blurry
    uniform float uOpacity; 
    varying vec2 vUv;

    void main() {
      vec4 color = vec4(0.0);
      float spread = uBlur * 0.005; // Offset amount

      // Simple 5-tap blur for performance
      color += texture2D(uMap, vUv) * 0.4;
      color += texture2D(uMap, vUv + vec2(spread, 0.0)) * 0.15;
      color += texture2D(uMap, vUv - vec2(spread, 0.0)) * 0.15;
      color += texture2D(uMap, vUv + vec2(0.0, spread)) * 0.15;
      color += texture2D(uMap, vUv - vec2(0.0, spread)) * 0.15;

      // Alpha fade
      gl_FragColor = vec4(color.rgb, color.a * uOpacity);
    }
  `
};
export class JamOSProjectFolderScreen extends THREE.Object3D {
    // Canvases
    baseCanvas;
    baseCtx;
    baseTexture;
    glassCanvas;
    glassCtx;
    glassTexture;
    // Materials
    baseShaderMat;
    glassShaderMat;
    _targetProgress = 0;
    _currentProgress = 0;
    _fullData = null;
    // ★ OPTIMIZATION: Pre-calculated text lines
    _precalculatedLines = [];
    // Agent-only view of the same lines (case-normalized for TTS, same lengths)
    _agentPrecalculatedLines = [];
    // Text Buffers (Reduced to indices)
    _displayTitle = "";
    _typeState = 'IDLE';
    // Agent synchronization: resolves when TYPING_IN completes (state -> IDLE).
    _typingCompleteWaiters = [];
    // ★ OPTIMIZATION: Integer counters instead of string concatenation
    _charIndex = 0;
    _typeTimer = 0;
    _typeSpeed = 0.020;
    _headerAnimProgress = 0;
    // ★ NEW: Track played projects individually by KEY, not global boolean
    _playedProjectKeys = new Set();
    // ★ NEW: Global Static Cache for text layout (Performance Win)
    // Shared across ALL instances of JamOSProjectFolderScreen
    static _staticLayoutCache = new Map();
    static _staticLayoutCacheAgent = new Map();
    _activeTheme;
    _activeProjectKey = null;
    _boundSpotlightHandler;
    // ★ PUBLIC GROUPS (To hold the pair of meshes)
    topGroup;
    bottomGroup;
    // -------------------------------------------------------------------------
    // Accessibility regions & surfaces (UV-space -> screen-space projection)
    // -------------------------------------------------------------------------
    _a11yTopSurface;
    _a11yBottomSurface;
    _a11yPlaneWidth = 0;
    _a11yPlaneHalfHeight = 0;
    _viewMode = "project";
    _folderItems = [];
    _a11yGridCache = [];
    _a11yLastFocusedItem = null;
    get currentKey() { return this._activeProjectKey; }
    // Static Cache
    static _geoCacheTop = new Map();
    static _geoCacheBottom = new Map();
    static _masterBaseShader = null;
    static _masterGlassShader = null;
    constructor(config = {}) {
        super();
        const w = config.width ?? 3.0;
        const h = config.height ?? 1.6;
        // A11Y: store plane dimensions for UV->world mapping
        this._a11yPlaneWidth = w;
        this._a11yPlaneHalfHeight = h / 2;
        const tagA11y = (mesh, part, layer) => {
            mesh.userData.__jamosFolderScreen = true;
            mesh.userData.__jamosFolderScreenPart = part;
            mesh.userData.__jamosFolderScreenLayer = layer;
            mesh.userData.__jamosFolderScreenRef = this;
        };
        const baseRes = config.resolution ?? 2048;
        // 1. SETUP TWIN CANVASES
        this.baseCanvas = document.createElement("canvas");
        this.baseCanvas.width = baseRes;
        this.baseCanvas.height = Math.floor(baseRes * (h / w));
        this.baseCtx = this.baseCanvas.getContext("2d");
        this.glassCanvas = document.createElement("canvas");
        this.glassCanvas.width = baseRes;
        this.glassCanvas.height = Math.floor(baseRes * (h / w));
        this.glassCtx = this.glassCanvas.getContext("2d");
        const theme = THEMES[CURRENT_THEME] || THEMES.laboratory;
        this._activeTheme = theme;
        // 2. SETUP TEXTURES
        this.baseTexture = new THREE.CanvasTexture(this.baseCanvas);
        this.baseTexture.colorSpace = THREE.SRGBColorSpace;
        this.baseTexture.anisotropy = 4;
        this.glassTexture = new THREE.CanvasTexture(this.glassCanvas);
        this.glassTexture.colorSpace = THREE.SRGBColorSpace;
        this.glassTexture.anisotropy = 4;
        // 3. SETUP MATERIALS (Cloned from Masters)
        if (!JamOSProjectFolderScreen._masterBaseShader) {
            JamOSProjectFolderScreen._masterBaseShader = new THREE.ShaderMaterial({
                vertexShader: BASE_SHADER.vertex, fragmentShader: BASE_SHADER.fragment,
                uniforms: { uMap: { value: null }, uProgress: { value: 0.0 }, uTime: { value: 0.0 }, uBrightness: { value: 1.0 }, uLaserColor: { value: new THREE.Color(0xffffff) }, uErrorMode: { value: 0.0 } },
                transparent: true, side: THREE.DoubleSide
            });
        }
        if (!JamOSProjectFolderScreen._masterGlassShader) {
            JamOSProjectFolderScreen._masterGlassShader = new THREE.ShaderMaterial({
                vertexShader: GLASS_TEXT_SHADER.vertex, fragmentShader: GLASS_TEXT_SHADER.fragment,
                uniforms: { uMap: { value: null }, uBlur: { value: 1.0 }, uOpacity: { value: 0.0 } },
                transparent: true, side: THREE.DoubleSide, depthWrite: false // Glass should not write depth
            });
        }
        this.baseShaderMat = JamOSProjectFolderScreen._masterBaseShader.clone();
        this.baseShaderMat.uniforms.uMap.value = this.baseTexture;
        this.baseShaderMat.uniforms.uBrightness.value = theme.brightnessCap;
        this.baseShaderMat.uniforms.uLaserColor.value = new THREE.Color(theme.textHighlight);
        this.glassShaderMat = JamOSProjectFolderScreen._masterGlassShader.clone();
        this.glassShaderMat.uniforms.uMap.value = this.glassTexture;
        // 4. SETUP GEOMETRY (Cached)
        const geoKey = `${w.toFixed(3)}_${h.toFixed(3)}`;
        let topGeo = JamOSProjectFolderScreen._geoCacheTop.get(geoKey);
        if (!topGeo) {
            topGeo = new THREE.PlaneGeometry(w, h / 2);
            const uv = topGeo.attributes.uv;
            for (let i = 0; i < uv.count; i++)
                uv.setY(i, uv.getY(i) * 0.5 + 0.5);
            topGeo.attributes.uv.needsUpdate = true;
            JamOSProjectFolderScreen._geoCacheTop.set(geoKey, topGeo);
        }
        let botGeo = JamOSProjectFolderScreen._geoCacheBottom.get(geoKey);
        if (!botGeo) {
            botGeo = new THREE.PlaneGeometry(w, h / 2);
            const uv = botGeo.attributes.uv;
            for (let i = 0; i < uv.count; i++)
                uv.setY(i, uv.getY(i) * 0.5);
            botGeo.attributes.uv.needsUpdate = true;
            JamOSProjectFolderScreen._geoCacheBottom.set(geoKey, botGeo);
        }
        // 5. BUILD SCENE GRAPH (Groups holding screen halves)
        // XR fix: both halves need stable visibility and deterministic render order.
        const configureScreenRenderable = (mesh, renderOrder) => {
            mesh.frustumCulled = false;
            mesh.renderOrder = renderOrder;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of mats) {
                if (!mat)
                    continue;
                try {
                    mat.depthWrite = false;
                }
                catch { }
                try {
                    mat.transparent = true;
                }
                catch { }
                try {
                    mat.needsUpdate = true;
                }
                catch { }
            }
        };
        this.topGroup = new THREE.Group();
        this.topGroup.position.y = (h / 4);
        this.topGroup.position.z = 0.04;
        // Top Base
        const topBaseMesh = new THREE.Mesh(topGeo, this.baseShaderMat);
        configureScreenRenderable(topBaseMesh, 530);
        // Top Glass (slightly above base to avoid z-fighting)
        const topGlassMesh = new THREE.Mesh(topGeo, this.glassShaderMat);
        topGlassMesh.position.z = 0.005;
        configureScreenRenderable(topGlassMesh, 531);
        tagA11y(topBaseMesh, "top", "base");
        tagA11y(topGlassMesh, "top", "glass");
        this._a11yTopSurface = topGlassMesh;
        this.topGroup.frustumCulled = false;
        this.topGroup.renderOrder = 530;
        this.topGroup.add(topBaseMesh);
        this.topGroup.add(topGlassMesh);
        this.bottomGroup = new THREE.Group();
        this.bottomGroup.position.y = -(h / 4);
        this.bottomGroup.position.z = 0.04;
        // Bottom Base
        const botBaseMesh = new THREE.Mesh(botGeo, this.baseShaderMat);
        configureScreenRenderable(botBaseMesh, 530);
        // Bottom Glass
        const botGlassMesh = new THREE.Mesh(botGeo, this.glassShaderMat);
        botGlassMesh.position.z = 0.005;
        configureScreenRenderable(botGlassMesh, 531);
        tagA11y(botBaseMesh, "bottom", "base");
        tagA11y(botGlassMesh, "bottom", "glass");
        this._a11yBottomSurface = botGlassMesh;
        this.bottomGroup.frustumCulled = false;
        this.bottomGroup.renderOrder = 530;
        this.bottomGroup.add(botBaseMesh);
        this.bottomGroup.add(botGlassMesh);
        // Initial State - Initialize empty array to prevent blank screen error
        this._precalculatedLines = ["ESTABLISHING UPLINK..."];
        this._agentPrecalculatedLines = this._precalculatedLines.map((l) => this.normalizeCapsForAgent(l));
        this.showLoading();
        this._boundSpotlightHandler = this.handleSpotlightEvent.bind(this);
        window.addEventListener("jamos-project-spotlight", this._boundSpotlightHandler);
    }
    handleSpotlightEvent(e) {
        const detail = e.detail;
        if (detail?.label && detail.label !== this._activeProjectKey) {
            this.showProject(detail.label);
        }
    }
    // ---------------------------------------------------------------------------
    // Agent text normalization (keeps visuals ALL-CAPS, but makes TTS read words)
    // ---------------------------------------------------------------------------
    _agentKeepCaps = new Set([
        "XR", "VR", "AR", "OS", "APX", "AI", "IT", "PC", "GPU", "CPU", "UI", "UX", "LLM", "API", "SDK", "SFTP", "SSH", "FTP", "LOD", "VFX", "CRT"
    ]);
    normalizeCapsForAgent(s) {
        let str = String(s ?? "");
        if (!str)
            return "";
        // Make common UI separators more speech-friendly (titles/categories often use these).
        // Examples: NET_UPLINK -> NET UPLINK, UI/UX -> UI UX, "A & B" -> "A and B"
        str = str.replace(/([A-Za-z])_+([A-Za-z])/g, "$1 $2");
        str = str.replace(/([A-Za-z])\/([A-Za-z])/g, "$1 $2");
        str = str.replace(/\s+\/\s+/g, " ");
        str = str.replace(/\s*&\s*/g, " and ");
        // Convert most ALL-CAPS tokens into Title Case so the TTS reads them as words.
        // Keep known acronyms in caps so AgentTTS can do fast-letter speech for those.
        return str.replace(/\b([A-Z]{2,})\b/g, (full, w) => {
            const upper = String(w ?? "");
            if (!upper)
                return full;
            if (this._agentKeepCaps.has(upper))
                return upper;
            // For common short all-caps words (IN/ON/TO/OF/AND/etc), Title Case still reads naturally.
            return upper.charAt(0) + upper.slice(1).toLowerCase();
        });
    }
    // ---------------------------------------------------------------------------
    // Agent-facing typing synchronization (deterministic)
    // ---------------------------------------------------------------------------
    get isTyping() {
        // Includes the whole "typing in" pipeline so the agent can await a stable IDLE.
        return (this._typeState === 'MATERIALIZING' ||
            this._typeState === 'CLEARING_PRELOAD' ||
            this._typeState === 'WAIT_ON_TITLE' ||
            this._typeState === 'UNTYPING_TITLE' ||
            this._typeState === 'MOVING_HEADER' ||
            this._typeState === 'TYPING_IN');
    }
    /** Agent sync: returns the exact character stream used by the typewriter (line-wrapped, no newlines). */
    getAgentTypingStreamText() {
        const lines = (this._agentPrecalculatedLines && this._agentPrecalculatedLines.length)
            ? this._agentPrecalculatedLines
            : this._precalculatedLines;
        if (!Array.isArray(lines) || lines.length === 0) {
            // Fallback to the full body (agent-normalized) if layout isn't ready yet.
            return String(this.getActiveBodyFullText() ?? "");
        }
        // IMPORTANT: This is the SAME stream `_charIndex` counts over: concatenation of wrapped lines with their trailing spaces.
        return lines.map((l) => String(l ?? "")).join("");
    }
    /** Agent sync: total characters in the typewriter stream. */
    getAgentTypingStreamTotalChars() {
        const lines = (this._agentPrecalculatedLines && this._agentPrecalculatedLines.length)
            ? this._agentPrecalculatedLines
            : this._precalculatedLines;
        if (!Array.isArray(lines) || lines.length === 0)
            return Math.max(0, String(this.getAgentTypingStreamText() ?? "").length);
        let total = 0;
        for (let i = 0; i < lines.length; i++)
            total += String(lines[i] ?? "").length;
        return total;
    }
    // ---------------------------------------------------------------------------
    // Agent helpers (title/body visibility + typing)
    // ---------------------------------------------------------------------------
    getActiveTitleText() {
        const d = this._fullData;
        const t = d?.title ?? this._displayTitle ?? null;
        if (!t)
            return null;
        return this.normalizeCapsForAgent(String(t));
    }
    getActiveBodyFullText() {
        const d = this._fullData;
        const body = d?.description ?? null;
        if (!body)
            return null;
        return this.normalizeCapsForAgent(String(body));
    }
    /** Visible portion while the folder canvas is typing in. */
    getActiveBodyVisibleText() {
        const body = this.getActiveBodyFullText() ?? "";
        if (!body)
            return "";
        // The folder screen types line-by-line using _precalculatedLines and _charIndex.
        // Use agent-normalized lines so TTS reads words (not ALL-CAPS spelling).
        const lines = ((this._agentPrecalculatedLines && this._agentPrecalculatedLines.length) ? this._agentPrecalculatedLines : this._precalculatedLines) ?? [];
        if (!Array.isArray(lines) || lines.length === 0) {
            // Fallback: approximate by raw char index over the full body.
            const budget = Math.max(0, Math.floor(this._charIndex ?? 0));
            return budget <= 0 ? "" : body.slice(0, Math.min(body.length, budget));
        }
        const charBudget = Math.max(0, Math.floor(this._charIndex ?? 0));
        // Recreate the same "partial lines" visibility used by drawCanvas()
        let used = 0;
        const out = [];
        for (let i = 0; i < lines.length; i++) {
            const line = String(lines[i] ?? "");
            const remaining = charBudget - used;
            if (remaining <= 0)
                break;
            if (remaining >= line.length) {
                out.push(line);
                used += line.length;
            }
            else {
                out.push(line.slice(0, remaining));
                used += remaining;
                break;
            }
        }
        // IMPORTANT: Do NOT trim here. Trailing space is the "word finished" signal for the agent.
        return out.join(" ").replace(/\s+/g, " ");
    }
    get isTypingActive() { return this.isTyping; }
    get typingActive() { return this.isTyping; }
    /** Agent/UI pacing: adjust typing speed (seconds per character). */
    setTypingSpeedSecondsPerChar(seconds) {
        const s = Number(seconds);
        if (!Number.isFinite(s))
            return;
        // Clamp: 10ms..140ms per character.
        this._typeSpeed = Math.min(0.14, Math.max(0.01, s));
    }
    getTypingSpeedSecondsPerChar() {
        return this._typeSpeed;
    }
    waitForTypingComplete() {
        if (this._typeState === 'IDLE')
            return Promise.resolve();
        return new Promise((resolve) => {
            this._typingCompleteWaiters.push(resolve);
        });
    }
    flushTypingCompleteWaiters() {
        if (this._typingCompleteWaiters.length === 0)
            return;
        const list = this._typingCompleteWaiters;
        this._typingCompleteWaiters = [];
        for (const fn of list) {
            try {
                fn();
            }
            catch { }
        }
    }
    dispose() {
        window.removeEventListener("jamos-project-spotlight", this._boundSpotlightHandler);
        this.baseShaderMat.dispose();
        this.glassShaderMat.dispose();
        this.baseTexture.dispose();
        this.glassTexture.dispose();
    }
    showProject(key) {
        this._viewMode = "project";
        this._activeProjectKey = key;
        const data = PORTFOLIO_DATA[key];
        if (!data) {
            this.showLoading();
            return;
        }
        this._fullData = data;
        this._charIndex = 0;
        // ★ OPTIMIZATION: Check Global Cache or Calculate Once
        this.layoutText(data.description, key);
        // ★ CRITICAL LOGIC FIX: Check per-project history instead of global boolean
        // Ensure key exists to prevent logic errors
        const isFirstTime = key && !this._playedProjectKeys.has(key);
        // ★ SMART SEQUENCE LOGIC (Reset all buffers)
        if (!isFirstTime) {
            // FAST PATH: Skip Title & Header Animation
            this._displayTitle = "";
            this._headerAnimProgress = 1.0; // Header already up
            this._typeState = 'TYPING_IN'; // Go straight to typing
        }
        else {
            // FULL INTRO: Show Title (First time only for this card)
            this._precalculatedLines = [`CONFIGURING ${data.title} DATA MANIFEST...`];
            this._agentPrecalculatedLines = this._precalculatedLines.map((l) => this.normalizeCapsForAgent(l));
            this._displayTitle = data.title.toUpperCase();
            this._headerAnimProgress = 0.0; // Header starts down
            this._typeState = 'MATERIALIZING';
            // Mark as played
            this._playedProjectKeys.add(key);
        }
        // Reset Shaders
        this.baseShaderMat.uniforms.uErrorMode.value = 0.0;
        this.baseShaderMat.uniforms.uLaserColor.value = new THREE.Color(this._activeTheme.textHighlight);
        this.glassShaderMat.uniforms.uBlur.value = 1.0;
        this.glassShaderMat.uniforms.uOpacity.value = 0.0;
        this.drawCanvas(true);
        this.materialize();
    }
    showLoading() {
        this._activeProjectKey = null;
        this._fullData = { title: "INITIALIZING...", category: "NET_UPLINK", description: "Establishing secure connection to JamOS Mainframe..." };
        this._precalculatedLines = ["ESTABLISHING UPLINK..."];
        this._agentPrecalculatedLines = this._precalculatedLines.map((l) => this.normalizeCapsForAgent(l));
        this._displayTitle = "INITIALIZING...";
        this._charIndex = 0;
        this._typeState = 'MATERIALIZING';
        this._headerAnimProgress = 0;
        this.baseShaderMat.uniforms.uErrorMode.value = 0.0;
        this.baseShaderMat.uniforms.uLaserColor.value = new THREE.Color(this._activeTheme.textHighlight);
        this.glassShaderMat.uniforms.uBlur.value = 1.0;
        this.glassShaderMat.uniforms.uOpacity.value = 0.0;
        this.drawCanvas(true);
        this.materialize();
    }
    triggerErrorPattern() {
        this.materialize();
        this.baseShaderMat.uniforms.uErrorMode.value = 1.0;
        this.baseShaderMat.uniforms.uLaserColor.value = new THREE.Color(1.0, 0.0, 0.0);
        this._fullData = { title: "SYSTEM ERROR", category: "CRITICAL", description: "Access Denied." };
        this._precalculatedLines = [this._fullData.description];
        this._agentPrecalculatedLines = this._precalculatedLines.map((l) => this.normalizeCapsForAgent(l));
        this._displayTitle = "SYSTEM ERROR";
        this.drawCanvas(true);
    }
    hideProject() {
        this._typeState = 'TYPING_OUT';
        this.dematerialize();
    }
    materialize() { this._targetProgress = 1.0; }
    dematerialize() { this._targetProgress = 0.0; }
    // ★ NEW: Global Caching for Layouts
    // #region Handheld text composition — fit text in the existing two flap texture.
    _portraitTextBucket = null;
    _portraitBodyFont = null;
    _portraitBodyBaseline = null;
    _portraitLineHeight = 50;
    _portraitAspectY = 1;
    _handheldTypographyMode = "portrait";
    setPortraitTypography(projectedWidth, aspectY = 1) {
        this.setHandheldTypography(projectedWidth, aspectY, "portrait");
    }
    setHandheldTypography(projectedWidth, aspectY = 1, mode = "landscape") {
        const aspect = Math.max(mode === "landscape" ? .45 : .90, Math.round(aspectY * 20) / 20);
        const bucket = projectedWidth === null ? (aspect > 1 ? this._portraitTextBucket : null)
            : Math.max(128, Math.round(projectedWidth / 24) * 24);
        switch (bucket === this._portraitTextBucket && aspect === this._portraitAspectY && mode === this._handheldTypographyMode) { case true: return; }
        this._handheldTypographyMode = mode;
        this._portraitTextBucket = bucket;
        this._portraitAspectY = aspect;
        // Counter-scale the text drawing coordinates to keep glyph proportions
        // during the folder's physical aspect morph. Keep existing GPU textures.
        this.glassCtx.setTransform(1, 0, 0, 1 / aspect, 0, 0);
        this._a11yGridCache.length = 0;
        const text = this._fullData?.description;
        const state = this._typeState;
        switch (text != null && ["TYPING_IN", "IDLE", "TYPING_OUT"].includes(state)) {
            case true: {
                const previousLength = this._precalculatedLines.reduce((sum, line) => sum + line.length, 0);
                const reveal = Math.min(1, this._charIndex / Math.max(1, previousLength));
                this.layoutText(text, this._activeProjectKey);
                const nextLength = this._precalculatedLines.reduce((sum, line) => sum + line.length, 0);
                this._charIndex = Math.round(nextLength * reveal);
                break;
            }
        }
        this.drawCanvas(true);
    }
    _portraitChromeMetrics(width, height) {
        const font = Math.min(this._handheldTypographyMode === "landscape" ? 80 : 88, Math.max(48, Math.round(width * (this._handheldTypographyMode === "landscape" ? 16 : 13) / Math.max(128, this._portraitTextBucket))));
        const compact = this._handheldTypographyMode === "portrait-compact";
        const landscape = this._handheldTypographyMode === "landscape";
        const pillH = Math.min(height * (compact ? .18 : .20), Math.max(landscape ? 68 : 76, font * (landscape ? 1.18 : 1.45)));
        return { font, pad: 48, pillW: Math.max(230, font * 4.6), pillY: 14, pillH,
            barH: pillH + (landscape ? 20 : 28), bodyY: pillH + (landscape ? 48 : 92),
            lineBottom: height - (landscape ? 8 : compact ? 18 : 25) };
    }
    _layoutPortraitText(text) {
        const width = this.glassCanvas.width, height = this.glassCanvas.height * this._portraitAspectY;
        const metrics = this._portraitChromeMetrics(width, height);
        const ctx = this.glassCtx;
        const compact = this._handheldTypographyMode === "portrait-compact";
        const landscape = this._handheldTypographyMode === "landscape";
        const usableWidth = width - (landscape ? 96 : compact ? 96 : 120);
        const preferred = Math.min(compact ? 128 : 112, Math.max(52,
            Math.round(width * (landscape ? 18 : compact ? 16 : 14) / this._portraitTextBucket)));
        const sizes = landscape ? Array.from({length: preferred - 19}, (_, i) => preferred - i)
            : (compact ? Array.from({length: 19}, (_, i) => 1 - i * .04)
            : [1, .94, .88, .82, .76, .70, .64, .58, .52, .46, .40])
            .map(f => Math.max(20, Math.floor(preferred * f)));
        const compose = px => {
            const baseFont = this._activeTheme.fontBody.replace(/\d+px/, `${px}px`);
            const font = landscape ? `700 ${baseFont.replace(/\b(?:normal|bold|[1-9]00)\s+/g, '')}` : baseFont;
            ctx.font = font;
            const ink = ctx.measureText('Mg');
            const lines = String(text).split(/\n+/).filter(line => line.trim().length).flatMap(paragraph => {
                const words = paragraph.trim().split(/\s+/);
                const wrapped = words.reduce((out, word) => {
                    const last = out.at(-1) ?? "";
                    const next = last + (last ? " " : "") + word;
                    ctx.measureText(next).width <= usableWidth
                        ? (out[out.length - 1] = next) : out.push(word);
                    return out;
                }, [""]);
                return wrapped.filter(line => line.length).map(line => line + " ");
            });
            return {font, lines, lineHeight: landscape
                    ? Math.max(px * 1.02, (ink.actualBoundingBoxAscent ?? px * .88) + (ink.actualBoundingBoxDescent ?? px * .24) + 4)
                    : px * (compact ? 1.14 : 1.19),
                baseline: landscape ? metrics.barH + 12 + (ink.actualBoundingBoxAscent ?? px * .88)
                    : compact ? metrics.barH + px * .88 + 8 : metrics.bodyY,
                descent: landscape ? (ink.actualBoundingBoxDescent ?? px * .24) : compact ? px * .24 : 0};
        };
        const titleAllowance = this._displayTitle ? 58 : 0;
        let fit = null;
        sizes.some(px => {
            fit = compose(px);
            return fit.baseline + titleAllowance + Math.max(0, fit.lines.length - 1) * fit.lineHeight
                + fit.descent <= metrics.lineBottom;
        });
        this._portraitBodyFont = fit.font;
        this._portraitBodyBaseline = fit.baseline;
        this._portraitLineHeight = fit.lineHeight;
        this._precalculatedLines = fit.lines;
        this._agentPrecalculatedLines = fit.lines.map(line => this.normalizeCapsForAgent(line));
    }
    // #endregion
    layoutText(text, cacheKey) {
        switch (this._portraitTextBucket !== null) { case true: this._layoutPortraitText(text); return; }
        // 1. Check Global Cache (draw + agent-normalized)
        if (cacheKey &&
            JamOSProjectFolderScreen._staticLayoutCache.has(cacheKey) &&
            JamOSProjectFolderScreen._staticLayoutCacheAgent.has(cacheKey)) {
            this._precalculatedLines = [...JamOSProjectFolderScreen._staticLayoutCache.get(cacheKey)];
            this._agentPrecalculatedLines = [...JamOSProjectFolderScreen._staticLayoutCacheAgent.get(cacheKey)];
            return;
        }
        const ctx = this.glassCtx;
        const theme = this._activeTheme;
        const padding = 60;
        const width = this.glassCanvas.width;
        const maxTextWidth = Math.min(width - (padding * 2), 1200);
        ctx.font = theme.fontBody;
        const paragraphs = text.split('\n');
        const resultLines = [];
        for (const paragraph of paragraphs) {
            const isBullet = paragraph.trim().startsWith('•') || paragraph.trim().startsWith('-');
            if (isBullet) {
                resultLines.push(paragraph.trim());
            }
            else {
                const words = paragraph.split(' ');
                let line = '';
                for (let n = 0; n < words.length; n++) {
                    const testLine = line + words[n] + ' ';
                    const metrics = ctx.measureText(testLine);
                    if (metrics.width > maxTextWidth && n > 0) {
                        resultLines.push(line);
                        line = words[n] + ' ';
                    }
                    else {
                        line = testLine;
                    }
                }
                resultLines.push(line);
            }
        }
        this._precalculatedLines = resultLines;
        this._agentPrecalculatedLines = resultLines.map((l) => this.normalizeCapsForAgent(l));
        // 2. Save to Global Cache
        if (cacheKey) {
            JamOSProjectFolderScreen._staticLayoutCache.set(cacheKey, [...resultLines]);
            JamOSProjectFolderScreen._staticLayoutCacheAgent.set(cacheKey, [...this._agentPrecalculatedLines]);
        }
    }
    drawCanvas(forceRedraw = false) {
        if (!this._fullData && this._viewMode !== "home")
            return;
        // ★ OPTIMIZATION: Only update if visual state actually changed (controlled by ticker)
        const width = this.baseCanvas.width, height = this.baseCanvas.height * this._portraitAspectY;
        const theme = this._activeTheme;
        const padding = 60;
        // --- 1. DRAW BASE LAYER (Background Only) ---
        if (this._headerAnimProgress > 0 && this._headerAnimProgress < 1 || forceRedraw) {
            theme.drawBackground(this.baseCtx, width, this.baseCanvas.height, { ...theme, headerOffset: this._headerAnimProgress });
            this.baseTexture.needsUpdate = true;
        }
        // --- 2. DRAW GLASS LAYER (Text Only) ---
        this.glassCtx.clearRect(0, 0, width, height);
        // A11Y: Window chrome + buttons (always drawn)
        this.drawChromeBar(width, height, padding);
        // Folder Home Grid (optional)
        if (this._viewMode === "home") {
            this.drawFolderHome(width, height, padding);
            this.glassTexture.needsUpdate = true;
            return;
        }
        switch (this._portraitTextBucket !== null) {
            case true: {
                const m = this._portraitChromeMetrics(width, height);
                const ctx = this.glassCtx;
                const title = this._displayTitle;
                const badge = String(this._fullData?.category ?? "").toUpperCase();
                ctx.fillStyle = theme.textTitle;
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.font = `bold ${m.font}px 'Segoe UI', sans-serif`;
                ctx.fillText(badge, width / 2, m.pillY + m.pillH / 2, Math.max(1, width - (m.pillW + m.pad) * 2 - 36));
                ctx.textBaseline = "alphabetic";
                ctx.textAlign = "left";
                ctx.font = `bold ${Math.min(72, m.font * 1.22)}px 'Segoe UI', sans-serif`;
                title && ctx.fillText(title, padding, m.barH + 62, width - padding * 2);
                const compact = this._handheldTypographyMode === "portrait-compact";
                this.renderTextLines(compact ? 48 : padding,
                    (compact || this._handheldTypographyMode === "landscape" ? this._portraitBodyBaseline ?? m.bodyY : m.bodyY) + (title ? 58 : 0), this._portraitLineHeight);
                this.glassTexture.needsUpdate = true;
                return;
            }
        }
        // A. Title
        if (this._displayTitle.length > 0) {
            this.glassCtx.fillStyle = theme.textTitle;
            this.glassCtx.textAlign = "left";
            this.glassCtx.font = theme.fontTitle;
            this.glassCtx.fillText(this._displayTitle, padding, 120);
        }
        // B. Header Badge
        // Check typeState to keep badge visible during relevant phases
        if (this._headerAnimProgress > 0.01 || this._typeState === 'WAIT_ON_TITLE' || this._typeState === 'UNTYPING_TITLE' || this._typeState === 'TYPING_IN' || this._typeState === 'IDLE') {
            const startY = 150;
            const endY = 80;
            const currentHeaderY = startY - (this._headerAnimProgress * (startY - endY));
            const badgeTextRaw = this._fullData?.category;
            const badgeText = (badgeTextRaw ? String(badgeTextRaw) : "").toUpperCase();
            if (!badgeText) {
                // Nothing to draw.
            }
            else {
                this.glassCtx.font = "bold 24px 'Segoe UI', sans-serif";
                const badgeW = Math.max(200, this.glassCtx.measureText(badgeText).width + 40);
                this.glassCtx.fillStyle = theme.textHighlight;
                this.glassCtx.fillRect(padding, currentHeaderY, badgeW, 40);
                this.glassCtx.fillStyle = (theme.name === "Laboratory" || theme.name === "Zen") ? "#FFFFFF" : "#000000";
                this.glassCtx.fillText(badgeText, padding + 10, currentHeaderY + 28);
            }
        }
        // C. Body Text (The Optimized Part)
        this.renderTextLines(padding, 260, 50);
        this.glassTexture.needsUpdate = true;
    }
    // ★ NEW: Renders pre-calculated lines based on global char index
    renderTextLines(x, y, lineHeight) {
        if (!this._precalculatedLines.length)
            return;
        const theme = this._activeTheme;
        const bodyColor = this._portraitTextBucket !== null && theme.name === "JamOS Native" ? "#8CEFFF" : theme.textBody;
        this.glassCtx.fillStyle = bodyColor;
        this.glassCtx.font = this._portraitTextBucket !== null ? this._portraitBodyFont ?? theme.fontBody : theme.fontBody;
        let charsToDraw = this._charIndex;
        let currentY = y;
        let cursorVisible = (this._typeState === 'TYPING_IN') && (Math.floor(performance.now() / 500) % 2 === 0);
        for (let i = 0; i < this._precalculatedLines.length; i++) {
            const line = this._precalculatedLines[i];
            const len = line.length;
            if (charsToDraw >= len) {
                // Draw full line
                this.glassCtx.fillText(line, x, currentY);
                charsToDraw -= len; // Subtract line length + 1 virtual newline cost if desired
            }
            else if (charsToDraw > 0) {
                // Draw partial line
                this.glassCtx.fillText(line.substring(0, charsToDraw), x, currentY);
                // Draw cursor at end of partial
                if (cursorVisible) {
                    const partialW = this.glassCtx.measureText(line.substring(0, charsToDraw)).width;
                    this.glassCtx.fillStyle = theme.textHighlight;
                    this.glassCtx.fillRect(x + partialW + 2, currentY - 30, 15, 40);
                    this.glassCtx.fillStyle = bodyColor; // Restore
                }
                charsToDraw = 0;
            }
            else {
                // Chars exhausted
                break;
            }
            currentY += lineHeight;
        }
        // Cursor at very end if complete
        if (charsToDraw > 0 && cursorVisible && this._typeState === 'TYPING_IN') {
            // We are fully done, put cursor at end of last line
            const lastLine = this._precalculatedLines[this._precalculatedLines.length - 1];
            const w = this.glassCtx.measureText(lastLine).width;
            this.glassCtx.fillStyle = theme.textHighlight;
            this.glassCtx.fillRect(x + w + 2, currentY - lineHeight - 30, 15, 40);
        }
    }
    tick(dt) {
        this.baseShaderMat.uniforms.uTime.value += dt;
        // Optional runtime override (agent pacing)
        try {
            const v = window.__JAMOS_FOLDER_TYPE_SPEED_SEC__;
            if (typeof v === "number" && Number.isFinite(v)) {
                this._typeSpeed = Math.min(0.14, Math.max(0.01, v));
            }
        }
        catch { }
        // --- 1. BASE MATERIALIZATION ---
        const dissolveSpeed = 2.0;
        if (Math.abs(this._currentProgress - this._targetProgress) > 0.001) {
            const dir = Math.sign(this._targetProgress - this._currentProgress);
            this._currentProgress += dir * dt * dissolveSpeed;
            if (dir > 0 && this._currentProgress > this._targetProgress)
                this._currentProgress = this._targetProgress;
            if (dir < 0 && this._currentProgress < this._targetProgress)
                this._currentProgress = this._targetProgress;
            this.baseShaderMat.uniforms.uProgress.value = this._currentProgress;
        }
        // --- 2. GLASS FADE LOGIC ---
        let targetGlassOpacity = 0.0;
        let targetGlassBlur = 1.0;
        if (this._typeState === 'TYPING_OUT') {
            targetGlassOpacity = 0.0;
            targetGlassBlur = 1.0;
        }
        else if (this._currentProgress > 0.5) {
            targetGlassOpacity = 1.0;
            targetGlassBlur = 0.0;
        }
        const glassUniforms = this.glassShaderMat.uniforms;
        glassUniforms.uOpacity.value = THREE.MathUtils.lerp(glassUniforms.uOpacity.value, targetGlassOpacity, dt * 5.0);
        glassUniforms.uBlur.value = THREE.MathUtils.lerp(glassUniforms.uBlur.value, targetGlassBlur, dt * 4.0);
        // --- 3. VISIBILITY CULLING ---
        if (this._currentProgress <= 0.001 && this._targetProgress === 0) {
            this.topGroup.visible = false;
            this.bottomGroup.visible = false;
        }
        else {
            this.topGroup.visible = true;
            this.bottomGroup.visible = true;
        }
        // --- 4. STATE MACHINE ---
        if (this._fullData) {
            this._typeTimer += dt;
            switch (this._typeState) {
                case 'MATERIALIZING':
                    if (this._currentProgress >= 0.98) {
                        this._typeState = 'CLEARING_PRELOAD';
                        this._typeTimer = 0;
                    }
                    break;
                case 'CLEARING_PRELOAD':
                    if (this._typeTimer > 0.004) {
                        this._typeTimer = 0;
                        if (this._precalculatedLines.length > 0 && this._precalculatedLines[0].length > 0) {
                            // Quick erase simulation for preload text
                            this._precalculatedLines[0] = this._precalculatedLines[0].slice(0, -1);
                            if (this._precalculatedLines[0].length === 0) {
                                this._precalculatedLines = [];
                                this._agentPrecalculatedLines = [];
                            }
                            this.drawCanvas();
                        }
                        else {
                            // ★ BRANCHING LOGIC
                            // NOTE: We check the Set here indirectly via the initial showProject logic setup
                            if (this._displayTitle === "") {
                                // FAST PATH (No title was set)
                                this._typeState = 'TYPING_IN';
                                this._charIndex = 0;
                                // Re-layout proper text now that preload is cleared
                                this.layoutText(this._fullData.description, this._activeProjectKey);
                            }
                            else {
                                // FULL INTRO PATH
                                this._typeState = 'WAIT_ON_TITLE';
                                this._precalculatedLines = [];
                                this._agentPrecalculatedLines = [];
                                // Clear for title wait
                                this._charIndex = 0;
                            }
                        }
                    }
                    break;
                case 'WAIT_ON_TITLE':
                    if (this._typeTimer > 1.2) {
                        this._typeState = 'UNTYPING_TITLE';
                        this._typeTimer = 0;
                    }
                    break;
                case 'UNTYPING_TITLE':
                    if (this._typeTimer > 0.03) {
                        this._typeTimer = 0;
                        if (this._displayTitle.length > 0) {
                            this._displayTitle = this._displayTitle.slice(0, -1);
                            this.drawCanvas();
                        }
                        else {
                            this._typeState = 'MOVING_HEADER';
                        }
                    }
                    break;
                case 'MOVING_HEADER':
                    this._headerAnimProgress += dt * 2.5;
                    if (this._headerAnimProgress >= 1) {
                        this._headerAnimProgress = 1;
                        this._typeState = 'TYPING_IN';
                        // Layout real text for typing
                        this.layoutText(this._fullData.description, this._activeProjectKey);
                    }
                    this.drawCanvas();
                    break;
                case 'TYPING_IN': {
                    // ------------------------------------------------------------------
                    // TRUE SYNC MODE (Agent-driven):
                    // When enabled, the folder typewriter cursor follows the agent's TTS cursor
                    // so visuals cannot outrun speech.
                    // ------------------------------------------------------------------
                    const syncActive = !!window.__JAMOS_FOLDER_SYNC_ACTIVE__;
                    // Total chars in the current wrapped layout (this is what `_charIndex` counts over).
                    const totalChars = this._precalculatedLines.reduce((acc, line) => acc + String(line ?? "").length, 0);
                    if (syncActive) {
                        let syncChar = Number(window.__JAMOS_FOLDER_SYNC_CHAR__);
                        if (!Number.isFinite(syncChar))
                            syncChar = this._charIndex;
                        const clamped = Math.max(0, Math.min(totalChars, Math.floor(syncChar)));
                        if (clamped !== this._charIndex) {
                            this._charIndex = clamped;
                            this.drawCanvas();
                        }
                        if (this._charIndex >= totalChars) {
                            this._typeState = 'IDLE';
                            this.flushTypingCompleteWaiters();
                        }
                        break;
                    }
                    // Fallback: time-based typing (non-synced)
                    if (this._typeTimer > this._typeSpeed) {
                        this._typeTimer = 0;
                        if (this._charIndex < totalChars) {
                            this._charIndex++;
                            this.drawCanvas();
                        }
                        else {
                            this._typeState = 'IDLE';
                            this.flushTypingCompleteWaiters();
                        }
                    }
                    break;
                }
                case 'TYPING_OUT':
                    if (this._typeTimer > 0.003) {
                        this._typeTimer = 0;
                        let dirty = false;
                        // White Text (Title)
                        if (this._displayTitle.length > 0) {
                            this._displayTitle = this._displayTitle.slice(0, -4);
                            dirty = true;
                        }
                        // Green Text (Body) - Decrease char index
                        if (this._charIndex > 0) {
                            this._charIndex = Math.max(0, this._charIndex - 4);
                            dirty = true;
                        }
                        if (dirty)
                            this.drawCanvas();
                    }
                    break;
            }
        }
    }
    // -------------------------------------------------------------------------
    // Folder Home (Grid) API
    // -------------------------------------------------------------------------
    setA11yGridItems(items) {
        if (!Array.isArray(items))
            return;
        if (items.length && typeof items[0] === "string") {
            const ids = items.map(s => String(s));
            const mapped = ids.map((id) => ({ id, title: PORTFOLIO_DATA[id]?.title ?? id }));
            this.setFolderItems(mapped);
            return;
        }
        this.setFolderItems(items);
    }
    setFolderItems(items) {
        this._folderItems = Array.isArray(items) ? items.slice() : [];
        this._a11yGridCache.length = 0;
        this.drawCanvas(true);
    }
    showFolderHome() {
        this._viewMode = "home";
        this._a11yGridCache.length = 0;
        this.drawCanvas(true);
    }
    // -------------------------------------------------------------------------
    // Accessibility Regions (UV-space)
    // -------------------------------------------------------------------------
    buildChromeRegions(width, height) {
        // Canvas Y=0 is TOP, UV v=1 is TOP.
        const pxToV = (yPx) => 1 - (yPx / height);
        const pxToU = (xPx) => xPx / width;
        const m = this._portraitTextBucket === null ? null : this._portraitChromeMetrics(width, height);
        const chromeTop = m ? 0 : 18;
        const chromeBottom = m?.barH ?? 120;
        const btnTop = m?.pillY ?? 34;
        const btnBottom = m ? m.pillY + m.pillH : 98;
        const btnW = m?.pillW ?? 190;
        const chrome = { u0: 0.02, u1: 0.98, v0: pxToV(chromeBottom), v1: pxToV(chromeTop) };
        const back = { u0: pxToU(48), u1: pxToU(48 + btnW), v0: pxToV(btnBottom), v1: pxToV(btnTop) };
        const close = { u0: pxToU(width - 48 - btnW), u1: pxToU(width - 48), v0: pxToV(btnBottom), v1: pxToV(btnTop) };
        const contentTop = m?.barH ?? 140;
        const contentBottom = height - (m ? 25 : 54);
        const content = { u0: 0.03, u1: 0.97, v0: pxToV(contentBottom), v1: pxToV(contentTop) };
        return { chrome, back, close, content };
    }
    // -------------------------------------------------------------------------
    // Accessibility: convenience rect getters (UV-space)
    // -------------------------------------------------------------------------
    /** Returns the UV-rect for the folder window chrome (top bar) in full-UV space. */
    getA11yWindowUVRect() {
        const w = this.baseCanvas?.width ?? 1024;
        const h = (this.baseCanvas?.height ?? 768) * this._portraitAspectY;
        return this.buildChromeRegions(w, h).chrome;
    }
    _portraitHomeGrid(width, height) {
        const m = this._portraitChromeMetrics(width, height);
        const startY = m.barH + 72;
        const rows = Math.max(1, Math.min(3, Math.ceil(this._folderItems.length / 3)));
        const cellH = Math.max(1, (height - startY - 18) / rows);
        const cellW = (width - 120) / 3;
        const iconSize = Math.min(cellH * .57, cellW * .45);
        return {startY, cellH, cellW, iconSize, font: Math.min(m.font, cellH * .25)};
    }
    buildGridCacheIfNeeded(width, height) {
        if (this._a11yGridCache.length > 0)
            return;
        if (!this._folderItems.length)
            return;
        switch (this._portraitTextBucket !== null) {
            case true: {
                const g = this._portraitHomeGrid(width, height);
                this._a11yGridCache = this._folderItems.slice(0, 9).map((item, index) => {
                    const x = 60 + (index % 3) * g.cellW, y = g.startY + Math.floor(index / 3) * g.cellH;
                    return {id: item.id, title: item.title, uvRect: {u0:x/width,u1:(x+g.cellW)/width,
                        v0:1-(y+g.cellH)/height,v1:1-y/height}};
                });
                return;
            }
        }
        const cols = 3;
        const iconSize = 160;
        const gutterX = 70;
        const gutterY = 70;
        const padding = 90;
        const maxRows = 3;
        const totalW = cols * iconSize + (cols - 1) * gutterX;
        const totalH = maxRows * iconSize + (maxRows - 1) * gutterY;
        const startX = Math.max(padding, (width - totalW) * 0.5);
        const startY = Math.max(220, Math.min(height - totalH - padding, 260));
        const pxToV = (yPx) => 1 - (yPx / height);
        const pxToU = (xPx) => xPx / width;
        let idx = 0;
        for (let r = 0; r < maxRows; r++) {
            for (let c = 0; c < cols; c++) {
                if (idx >= this._folderItems.length)
                    return;
                const x = startX + c * (iconSize + gutterX);
                const y = startY + r * (iconSize + gutterY);
                const u0 = pxToU(x);
                const u1 = pxToU(x + iconSize);
                const v1 = pxToV(y); // top
                const v0 = pxToV(y + iconSize); // bottom
                const item = this._folderItems[idx++];
                this._a11yGridCache.push({ id: item.id, title: item.title, uvRect: { u0, u1, v0, v1 } });
            }
        }
    }
    getA11yHitFromUV(uv) {
        if (!uv)
            return null;
        const width = this.baseCanvas.width, height = this.baseCanvas.height * this._portraitAspectY;
        const { chrome, back, close, content } = this.buildChromeRegions(width, height);
        const inside = (r) => uv.x >= r.u0 && uv.x <= r.u1 && uv.y >= r.v0 && uv.y <= r.v1;
        // Buttons take priority
        if (inside(back))
            return { id: "folder:back", label: "Back", shape: "pill", uvRect: back, context: "folder" };
        if (inside(close))
            return { id: "folder:close", label: "Close", shape: "pill", uvRect: close, context: "folder" };
        // Home grid items (circle)
        if (this._viewMode === "home") {
            this.buildGridCacheIfNeeded(width, height);
            for (let i = 0; i < this._a11yGridCache.length; i++) {
                const it = this._a11yGridCache[i];
                if (inside(it.uvRect)) {
                    const hit = { id: `folder:item:${it.id}`, label: it.title, shape: "circle", uvRect: it.uvRect, context: "folder" };
                    this._a11yLastFocusedItem = hit;
                    return hit;
                }
            }
        }
        if (inside(chrome))
            return { id: "folder:chrome", label: "Folder Window", shape: "rect", uvRect: chrome, context: "folder" };
        // Content area (fallback). Use current project title if available.
        if (inside(content)) {
            const title = this._fullData?.title || (this._viewMode === "home" ? "Folder Contents" : "Folder Content");
            {
                const hit = { id: "folder:content", label: title, shape: "rect", uvRect: content, context: "folder" };
                this._a11yLastFocusedItem = hit;
                return hit;
            }
        }
        return { id: "folder:window", label: "Folder Window", shape: "rect", uvRect: { u0: 0.02, u1: 0.98, v0: 0.02, v1: 0.98 }, context: "folder" };
    }
    /** Returns the last focused a11y hit (used for auto-reading while the folder is open). */
    getA11yFocusedItem() {
        return this._a11yLastFocusedItem;
    }
    // -------------------------------------------------------------------------
    // World mapping helpers (full UV in [0..1], v=0 bottom, v=1 top)
    // -------------------------------------------------------------------------
    getWorldPointFromFullUV(u, v, out) {
        const mesh = (v >= 0.5) ? this._a11yTopSurface : this._a11yBottomSurface;
        if (!mesh)
            return null;
        const w = this._a11yPlaneWidth;
        const hh = this._a11yPlaneHalfHeight;
        const vLocal = (v >= 0.5) ? (v - 0.5) * 2.0 : v * 2.0;
        const xLocal = (u - 0.5) * w;
        const yLocal = (vLocal - 0.5) * hh;
        out.set(xLocal, yLocal, 0);
        mesh.localToWorld(out);
        return out;
    }
    // -------------------------------------------------------------------------
    // Draw chrome + home UI (kept lightweight; visual fidelity can iterate later)
    // -------------------------------------------------------------------------
    drawChromeBar(width, height, padding) {
        const ctx = this.glassCtx;
        const theme = this._activeTheme;
        // Top chrome strip
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = theme.textHighlight;
        const m = this._portraitTextBucket === null ? null : this._portraitChromeMetrics(width, height);
        const topY = m ? 0 : Math.max(0, Math.min(18, Math.round(padding * 0.2)));
        const barH = m?.barH ?? Math.max(64, Math.min(120, Math.round(height * 0.16)));
        ctx.fillRect(0, topY, width, Math.min(barH, Math.max(0, height - topY)));
        ctx.globalAlpha = 1;
        // Back + Close pills
        const pillH = m?.pillH ?? 64;
        const pillY = m?.pillY ?? 34;
        const pillW = m?.pillW ?? 190;
        const drawPill = (x, label) => {
            ctx.fillStyle = (theme.name === "Laboratory" || theme.name === "Zen") ? "#FFFFFF" : "#000000";
            // pill bg (subtle inverted)
            ctx.globalAlpha = 0.12;
            ctx.fillRect(x, pillY, pillW, pillH);
            ctx.globalAlpha = 1;
            ctx.font = m ? `bold ${m.font}px 'Segoe UI', sans-serif` : "bold 26px 'Segoe UI', sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = m && theme.name === "JamOS Native" ? "#8CEFFF" : theme.textBody;
            ctx.fillText(label, x + pillW / 2, pillY + pillH / 2 + 2);
        };
        drawPill(48, "Back");
        drawPill(width - 48 - pillW, "Close");
        ctx.restore();
    }
    drawFolderHome(width, height, padding) {
        const ctx = this.glassCtx;
        const theme = this._activeTheme;
        ctx.save();
        ctx.fillStyle = theme.textTitle;
        ctx.font = "bold 44px 'Segoe UI', sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        switch (this._portraitTextBucket !== null) {
            case true: {
                const g = this._portraitHomeGrid(width, height);
                ctx.font = `bold ${Math.max(44, g.font)}px 'Segoe UI', sans-serif`;
                ctx.fillText("Projects", padding, g.startY - 14);
                this._folderItems.slice(0, 9).forEach((item, index) => {
                    const x = 60 + (index % 3 + .5) * g.cellW;
                    const y = g.startY + Math.floor(index / 3) * g.cellH;
                    ctx.fillStyle = theme.textHighlight;
                    ctx.globalAlpha = .4; ctx.beginPath();
                    ctx.arc(x, y + g.iconSize / 2, g.iconSize / 2, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
                    ctx.fillStyle = theme.textBody;
                    ctx.font = `${g.font}px 'Segoe UI', sans-serif`;
                    ctx.textAlign = "center"; ctx.textBaseline = "top";
                    ctx.fillText(item.title, x, y + g.iconSize + 8, g.cellW - 16);
                });
                ctx.restore();
                return;
            }
        }
        ctx.fillText("Projects", padding, 190);
        const cols = 3;
        const iconSize = 160;
        const gutterX = 70;
        const gutterY = 70;
        const maxRows = 3;
        // Responsive grid placement (uses width/height so layout adapts and TS doesn't flag unused params).
        const totalW = cols * iconSize + (cols - 1) * gutterX;
        const totalH = maxRows * iconSize + (maxRows - 1) * gutterY;
        const startX = Math.max(padding, (width - totalW) * 0.5);
        const startY = Math.max(220, Math.min(height - totalH - padding, 260));
        const items = this._folderItems.length ? this._folderItems : Object.keys(PORTFOLIO_DATA).slice(0, cols * maxRows).map((k) => ({ id: k, title: PORTFOLIO_DATA[k].title, category: PORTFOLIO_DATA[k].category }));
        let idx = 0;
        for (let r = 0; r < maxRows; r++) {
            for (let c = 0; c < cols; c++) {
                if (idx >= items.length)
                    break;
                const it = items[idx++];
                const x = startX + c * (iconSize + gutterX);
                const y = startY + r * (iconSize + gutterY);
                // icon circle
                ctx.save();
                ctx.globalAlpha = 0.18;
                ctx.fillStyle = theme.textHighlight;
                ctx.beginPath();
                ctx.arc(x + iconSize / 2, y + iconSize / 2, iconSize / 2, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                // label
                ctx.fillStyle = theme.textBody;
                ctx.font = "20px 'Segoe UI', sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                ctx.fillText(it.title, x + iconSize / 2, y + iconSize + 14);
            }
        }
        ctx.restore();
    }
}
