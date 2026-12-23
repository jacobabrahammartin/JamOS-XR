/*──────────────────────────────────────────────────────────────────────────────
  sections.ts • Section specs + items. Projects include videos & descriptions.
──────────────────────────────────────────────────────────────────────────────*/
/* #endregion */
export const SECTIONS = {
    /* #region HOME */
    home: {
        title: "Home",
        items: [
            { label: "About Me", sub: "Welcome to my portfolio", homeCardId: "about" },
            // Embedded showreel preview on Home (no modal here)
            {
                label: "Projects",
                homeCardId: "projects",
                video: {
                    // ★ OPTIMIZATION: Removed leading '/' for relative path safety
                    src: "videos/General%20Project%20Showreel.mp4",
                    loop: true, muted: true, autoplay: true, playsInline: true, modal: false,
                    role: "display-only-preview"
                }
            },
            { label: "Skills", sub: "Unity • Three.js • Shaders", homeCardId: "skills" },
            { label: "Contact", sub: "Let’s build something", homeCardId: "contact" },
            // Settings Card
            { label: "Settings", sub: "System Configuration", homeCardId: "settings" },
        ],
        gridColors: ["#1e6aa8", "#0d3b5f"],
    },
    /* #endregion */
    /* #region ABOUT */
    about: {
        title: "About Me",
        items: [
            {
                label: "Who I Am",
                sub: "XR Developer • 3D Artist",
                descInMedia: true,
                desc: "I build interactive XR experiences end-to-end: design the flow, prototype fast, and polish the moment-to-moment feel. " +
                    "Lean stack, strong performance instincts, and a bias toward clarity and delight."
            },
            {
                label: "How I Work",
                sub: "Systems + Craft",
                descInMedia: true,
                desc: "Tight iteration loops with measurable goals. Keep inputs simple, surface smart defaults, and remove friction. " +
                    "I document as I go, automate regressions, and ship improvements in thin vertical slices."
            },
            {
                label: "Pipeline",
                sub: "From idea → shippable",
                descInMedia: true,
                desc: "Rapid graybox → visual language → interaction tuning → content pass → lighting & post → perf sweep. " +
                    "Source control, reproducible builds, and platform-specific testing for VR/AR and WebXR."
            },
            {
                label: "XR Stack",
                sub: "Comfort & Accessibility",
                descInMedia: true,
                desc: "Locomotion presets (snap/continuous), vignette & turn options, seated/standing calibration, haptics gating, and clean tooltips. " +
                    "I treat comfort as a first-class requirement, not an afterthought."
            },
        ],
        gridColors: ["#5ed1ff", "#1a6da8"],
    },
    /* #endregion */
    /* #region PROJECTS */
    projects: {
        title: "Projects",
        items: [
            {
                section: "projects",
                label: "General Project Showreel",
                desc: "A fast-cut compilation of recent XR, graphics, and UX work. Captures interaction feel, motion systems, and neon UI polish.",
                video: {
                    src: "videos/General%20Project%20Showreel.mp4",
                    loop: true, muted: true, autoplay: false, playsInline: true, modal: true
                },
                techIcons: [
                    "UnityLogo.png",
                    "TreeJSLogo.png",
                    "BlenderLogo.png",
                    "FigmaLogo.png",
                    "ProcreateLogo.png",
                    "CanvaLogo.png"
                ],
                leftIcons: [
                    "unity.png",
                    "C_sharp.png",
                    "xrit.png",
                    "vrif.png",
                    "meta_building_blocks.png",
                    "procreate.png",
                    "blender.png",
                    "nomad_sculpt.png",
                    "canva.png"
                ],
                rightIcons: [
                    "solo_project.png",
                    "collaborative_project.png",
                    "xr_bootcamp.png"
                ]
            },
            {
                section: "projects",
                label: "Arturnia",
                desc: "XR vignette exploring touch-based shader painting with dynamic color grading and haptics.",
                video: { src: "videos/Arturnia.mp4", loop: true, muted: true, autoplay: false, playsInline: true },
                techIcons: [
                    "UnityLogo.png",
                    "XRITLogo.png",
                    "ProcreateLogo.png",
                    "BlenderLogo.png"
                ],
                leftIcons: [
                    "unity.png",
                    "C_sharp.png",
                    "xrit.png",
                    "vrif.png",
                    "blender.png",
                    "nomad_sculpt.png",
                    "canva.png"
                ],
                rightIcons: [
                    "solo_project.png",
                    "xr_bootcamp.png"
                ]
            },
            {
                section: "projects",
                label: "Cube Vortex Experiments",
                desc: "GPU-driven instancing with time-warped fields, volumetric trails, and scene-linked audio reactivity.",
                video: { src: "videos/Cube%20Vortex%20Experiments.mp4", loop: true, muted: true, autoplay: false, playsInline: true },
                techIcons: [
                    "TreeJSLogo.png",
                    "FigmaLogo.png"
                ],
                leftIcons: [
                    "unity.png",
                    "C_sharp.png"
                ],
                rightIcons: [
                    "solo_project.png"
                ]
            },
            {
                section: "projects",
                label: "J.A.M OS XR",
                desc: "Concept XR shell — window manager, radial menus, and neon panels with hover-magnify grid.",
                video: { src: "videos/J.A.M%20OS%20XR.mp4", loop: true, muted: true, autoplay: false, playsInline: true },
                techIcons: [
                    "UnityLogo.png",
                    "XRITLogo.png",
                    "VRIFLogo.png",
                    "FigmaLogo.png"
                ],
                leftIcons: [
                    "unity.png",
                    "C_sharp.png",
                    "xrit.png",
                    "meta_building_blocks.png",
                    "procreate.png",
                    "canva.png",
                    "nomad_sculpt.png",
                    "blender.png"
                ],
                rightIcons: [
                    "solo_project.png"
                ]
            },
            {
                section: "projects",
                label: "M.R. Roboto",
                desc: "Inverse-kinematics robot arm controls with multi-target spline paths and live safety envelopes.",
                video: { src: "videos/M.R.Roboto.mp4", loop: true, muted: true, autoplay: false, playsInline: true },
                techIcons: [
                    "UnityLogo.png",
                    "XRITLogo.png",
                    "BlenderLogo.png"
                ],
                leftIcons: [
                    "unity.png",
                    "C_sharp.png",
                    "xrit.png"
                ],
                rightIcons: [
                    "collaborative_project.png",
                    "xr_bootcamp.png"
                ]
            },
            {
                section: "projects",
                label: "FTPXR",
                desc: "Full-touchpoint XR locomotion & interaction sandbox: precision grabbing, one-hand & two-hand affordances, and comfort-first movement.",
                video: { src: "videos/FTPXR.mp4", loop: true, muted: true, autoplay: false, playsInline: true },
                techIcons: [
                    "UnityLogo.png",
                    "XRITLogo.png",
                    "VRIFLogo.png",
                    "Meta Building BlocksLogo.png"
                ],
                leftIcons: [
                    "unity.png",
                    "C_sharp.png",
                    "meta_building_blocks.png"
                ],
                rightIcons: [
                    "solo_project.png"
                ]
            },
            {
                section: "projects",
                label: "CompTIA XR",
                desc: "Instructional XR modules aligned to CompTIA content: spatial quizzing, guided assembly, and skill validation with analytics.",
                video: { src: "videos/CompTIA%20XR.mp4", loop: true, muted: true, autoplay: false, playsInline: true },
                techIcons: [
                    "UnityLogo.png",
                    "Meta Building BlocksLogo.png",
                    "FigmaLogo.png"
                ],
                leftIcons: [
                    "unity.png",
                    "C_sharp.png",
                    "canva.png",
                    "nomad_sculpt.png"
                ],
                rightIcons: [
                    "solo_project.png",
                    "xr_bootcamp.png"
                ]
            },
            {
                section: "projects",
                label: "Anti-Gravity Bowling",
                desc: "Physics toy meets XR: magnet lanes, zero-G gutters, and adaptive audio that reacts to velocity fields and impacts.",
                video: { src: "videos/Anti-Gravity%20Bowling.mp4", loop: true, muted: true, autoplay: false, playsInline: true },
                techIcons: [
                    "UnityLogo.png",
                    "BlenderLogo.png"
                ],
                leftIcons: [
                    "unity.png",
                    "C_sharp.png",
                    "blender.png",
                    "canva.png"
                ],
                rightIcons: [
                    "solo_project.png",
                    "xr_bootcamp.png"
                ]
            },
            {
                section: "projects",
                label: "Laser Eyes XR",
                desc: "Eye-driven targeting & beam synthesis with safety gating; includes UX for dwell timing and visual feedback on gaze confidence.",
                video: { src: "videos/Laser%20Eyes%20XR.mp4", loop: true, muted: true, autoplay: false, playsInline: true },
                techIcons: [
                    "UnityLogo.png",
                    "XRITLogo.png",
                    "Meta Building BlocksLogo.png"
                ],
                leftIcons: [
                    "unity.png",
                    "C_sharp.png",
                    "xrit.png",
                    "meta_building_blocks.png"
                ],
                rightIcons: [
                    "collaborative_project.png",
                    "xr_bootcamp.png"
                ]
            },
            {
                section: "projects",
                label: "More…",
                desc: "Additional case studies and prototypes coming soon.",
                moreMenu: true,
                moreMenuIcons: [
                    new URL("../projects_subdirs/_menu_icons/unity.png", import.meta.url).href,
                    new URL("../projects_subdirs/_menu_icons/ux.png", import.meta.url).href,
                    new URL("../projects_subdirs/_menu_icons/3d.png", import.meta.url).href,
                    new URL("../projects_subdirs/_menu_icons/curriculum.png", import.meta.url).href
                ]
            }
        ],
        gridColors: ["#5ed1ff", "#1a6da8"],
    },
    /* #endregion */
    /* #region SKILLS */
    skills: {
        title: "Skills",
        items: [
            {
                label: "Unity / C#",
                sub: "XR Interaction • DOTS",
                descInMedia: true,
                desc: "XR Interaction Toolkit, Input System, Timeline/Cinemachine, Addressables, async content flows, URP/HDRP. " +
                    "Profiler, Frame Debugger, GPU Instancing, burst jobs when warranted. Platform: Quest/PCVR/mobile."
            },
            {
                label: "Three.js / TypeScript",
                sub: "WebXR • Shaders • PostFX",
                descInMedia: true,
                desc: "Custom shader materials, instanced meshes, post-processing chains (bloom, silhouettes), WebGL performance budgeting, " +
                    "router/HUD/GUI wiring, and smooth camera/input systems."
            },
            {
                label: "Shaders",
                sub: "HLSL • GLSL • VFX Graph",
                descInMedia: true,
                desc: "Stylized neon & toon ramps, SDF/trim-sheet techniques, screen-space effects, UV animations, dissolve/outline, and mobile-safe variants."
            },
            {
                label: "UX / Systems",
                sub: "Flows • Input • Haptics",
                descInMedia: true,
                desc: "Comfort presets (locomotion/turn/vignette), interaction affordances, progressive disclosure, accessible color/contrast, " +
                    "and haptic & audio feedback tuned to intent."
            },
            {
                label: "3D Modeling • Blender",
                sub: "Hard-surface + organic",
                descInMedia: true,
                desc: "Block-out → retopo → UVs → baking → PBR texturing. Modifiers & Geometry Nodes for procedural kits, " +
                    "LOD planning, clean normals, and export pipelines for game-ready assets."
            },
            {
                label: "3D Modeling • Nomad Sculpt",
                sub: "Tablet workflow",
                descInMedia: true,
                desc: "Fast concept sculpting for characters/props, voxel remesh, dynamic topology, and export to Blender for retopo/UVs. " +
                    "Great for stylized forms and rapid iteration."
            },
        ],
        gridColors: ["#78c8ff", "#125786"],
    },
    /* #endregion */
    /* #region CONTACT */
    contact: {
        title: "Contact",
        items: [
            { label: "Email", sub: "jacobabrahammartin@gmail.com", href: "mailto:jacobabrahammartin@gmail.com", external: false },
            { label: "LinkedIn", sub: "linkedin.com/in/jacob-m-236a2888", href: "https://www.linkedin.com/in/jacob-m-236a2888/", external: true, snapshotId: "linkedin" },
            { label: "GitHub", sub: "github.com/jacobabrahammartin", href: "https://github.com/jacobabrahammartin", external: true, snapshotId: "github" },
            { label: "Portfolio Ver 1.5", sub: "Previous Version of J.A.M OS", href: "https://orogamexrovert.my.canva.site/jam-os-1point5-jacob-martin-portfolio", external: true, snapshotId: "portfolio-v15" },
        ],
        gridColors: ["#78c8ff", "#125786"],
    },
    /* #endregion */
    /* #region SETTINGS */
    settings: {
        title: "System Config",
        items: [
            {
                label: "OS Settings",
                sub: "Graphics • Audio • Performance",
                descInMedia: true,
                desc: "Adjust global volume, rendering resolution, bloom intensity, and interface preferences. Toggle Grid/Rail layouts."
            },
            {
                label: "Accessibility",
                sub: "Motion • Contrast • Text",
                descInMedia: true,
                desc: "Enable Reduced Motion, High Contrast modes, or review the control scheme instructions."
            },
            {
                label: "System Overview",
                sub: "DOM • Code • Cards",
                descInMedia: true,
                desc: "A live 3D snapshot of JamOS storage layers: DOM stacks, code footprint, and card stack depth."
            },
            // ★ UPDATED: Added 'hidden: true'
            {
                label: "Developer Tools",
                sub: "Debug • Logs • Performance",
                descInMedia: true,
                desc: "Advanced metrics and scene introspection. [LOCKED] Requires Badge Authentication to unlock.",
                hidden: true
            }
        ],
        gridColors: ["#2d3e50", "#1a2633"],
    },
    /* #endregion */
};
