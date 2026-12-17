import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
const PASS66_OPERATING_INSTRUCTIONS_OWNER = 'dom-operating-instructions';
function pass66OperatingInstructionsPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_OPERATING_INSTRUCTIONS_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_OPERATING_INSTRUCTIONS_OWNER) === true;
}
catch { } return false; }
const DEFAULT_Z = 10035;
const PANEL_TITLE = "Operating Instructions";
const PANEL_SUBTITLE = "Context-aware guidance for the current JamOS section.";
const GLOBAL_STORAGE_KEY = "jamos.operatingInstructions.lastSection.v1";
function titleCase(raw) {
    return String(raw || "")
        .split(/[-_/\s]+/g)
        .filter(Boolean)
        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
        .join(" ");
}
function parseHashRoute() {
    const hash = (window.location.hash || "").trim();
    const noHash = hash.startsWith("#") ? hash.slice(1) : hash;
    const clean = noHash.startsWith("/") ? noHash.slice(1) : noHash;
    return (clean || "home").toLowerCase();
}
function normalizeRoute(route) {
    const clean = String(route || "home").trim().replace(/^#?\/?/, "");
    return (clean || "home").toLowerCase();
}
function resolveSectionId(route) {
    const r = normalizeRoute(route);
    if (!r || r === "home")
        return "home";
    if (r.startsWith("projects"))
        return "projects";
    if (r.startsWith("about"))
        return "about";
    if (r.startsWith("settings/system-overview") || r === "system-overview")
        return "system-overview";
    if (r.startsWith("settings"))
        return "settings";
    if (r.startsWith("timeline"))
        return "timeline";
    if (r.startsWith("general"))
        return "general";
    return "general";
}
function safeArray(input) {
    return Array.isArray(input) ? input.filter((v) => !!String(v || "").trim()) : [];
}
function joinSpeechBlocks(parts) {
    return parts.map((p) => String(p || "").trim()).filter(Boolean).join(" ");
}
function tryStopSpeech(tts) {
    try {
        tts?.stop?.();
    }
    catch { }
    try {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
        }
    }
    catch { }
}
function fallbackSpeak(text) {
    try {
        if (!text || typeof window === "undefined" || !("speechSynthesis" in window))
            return;
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 1;
        u.pitch = 1;
        u.volume = 1;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
    }
    catch { }
}
function emit(name, detail) {
    try {
        window.dispatchEvent(new CustomEvent(name, { detail }));
    }
    catch { }
}
function buttonBaseStyle(btn) {
    btn.type = "button";
    btn.style.appearance = "none";
    btn.style.border = "1px solid rgba(255,255,255,0.14)";
    btn.style.borderRadius = "14px";
    btn.style.padding = "10px 12px";
    btn.style.background = "rgba(255,255,255,0.06)";
    btn.style.color = "#eef6ff";
    btn.style.fontSize = "13px";
    btn.style.fontWeight = "600";
    btn.style.lineHeight = "1.15";
    btn.style.cursor = "pointer";
    btn.style.transition = "transform 140ms ease, background 140ms ease, border-color 140ms ease, opacity 140ms ease";
    btn.onmouseenter = () => {
        btn.style.transform = "translateY(-1px)";
        btn.style.background = "rgba(120,200,255,0.14)";
        btn.style.borderColor = "rgba(120,200,255,0.36)";
    };
    btn.onmouseleave = () => {
        btn.style.transform = "translateY(0px)";
        btn.style.background = btn.dataset.variant === "primary" ? "rgba(120,200,255,0.18)" : "rgba(255,255,255,0.06)";
        btn.style.borderColor = btn.dataset.variant === "primary" ? "rgba(120,200,255,0.46)" : "rgba(255,255,255,0.14)";
    };
}
function deepMergeSection(base, override) {
    if (!override)
        return base;
    return {
        ...base,
        ...override,
        generalInstructions: override.generalInstructions ? safeArray(override.generalInstructions) : base.generalInstructions,
        specificInstructions: override.specificInstructions ? safeArray(override.specificInstructions) : base.specificInstructions,
        controls: override.controls ? safeArray(override.controls) : base.controls,
        tips: override.tips ? safeArray(override.tips) : base.tips,
        modeNotes: { ...(base.modeNotes ?? {}), ...(override.modeNotes ?? {}) },
        howTo: Array.isArray(override.howTo) && override.howTo.length > 0 ? override.howTo : base.howTo,
    };
}
function buildDefaultContent() {
    return {
        home: {
            id: "home",
            title: "Home",
            shortLabel: "Home",
            overview: "This is the main JamOS landing section. Use it to orient yourself, browse major sections, and begin either a manual exploration, a guided tutorial, or an autonomous demonstration.",
            generalInstructions: [
                "Select a section card to move deeper into the system.",
                "Use the back path or section navigation to return to the home state.",
                "Open Operating Instructions at any time for section-specific help.",
            ],
            specificInstructions: [
                "Hovering or focusing a card should clarify what that section is for before you enter it.",
                "This section is best used as a launch point for Projects, About, Settings, Timeline, and other destination views.",
            ],
            controls: [
                "Arrow keys, swipe gestures, or rail navigation move between cards depending on your layout.",
                "The focused card is the clearest target for entering a section.",
                "The Operating Instructions button provides both overview guidance and action-specific help.",
            ],
            tips: [
                "When learning the system for the first time, begin with tutorial mode.",
                "When you want a passive demonstration, use the autonomous option instead of manual walkthroughs.",
            ],
            modeNotes: {
                standard: "In standard mode, this panel explains where to go next without taking control away from you.",
                tutorial: "In tutorial mode, this panel acts as a launch point for step-by-step walkthroughs tied to the current section.",
                autonomous: "In autonomous mode, this panel emphasizes demonstrations that JamOS can perform on your behalf.",
            },
            howTo: [
                {
                    id: "enter-section",
                    label: "Show me how to enter a section",
                    description: "Guides the user to focus a destination card and enter that section cleanly.",
                    tutorialEnabled: true,
                    autonomousEnabled: true,
                },
                {
                    id: "choose-mode",
                    label: "Show me how modes work",
                    description: "Explains the difference between standard, tutorial, and autonomous behavior.",
                    tutorialEnabled: true,
                    autonomousEnabled: false,
                },
            ],
            sectionTutorialEnabled: true,
            sectionAutonomousEnabled: true,
        },
        projects: {
            id: "projects",
            title: "Projects",
            shortLabel: "Projects",
            overview: "This section is for browsing, focusing, and opening project experiences. Depending on layout, you may move through a rail, a grid, or a deeper folder-like view for project details.",
            generalInstructions: [
                "Focus a project card before opening a deeper view whenever possible.",
                "Use layout controls to switch between rail and grid when that comparison helps you.",
                "Use the back action to exit project depth and return to the previous state.",
            ],
            specificInstructions: [
                "Projects often support spotlight or focus states before opening detail content.",
                "Folder or subdirectory views usually represent a more detailed inspection layer for the focused project.",
                "When the rail is active, navigating left and right is typically the fastest path through large project sets.",
            ],
            controls: [
                "Rail navigation moves across project cards.",
                "Grid mode helps compare several items at once.",
                "The back control should return you from a deeper project view to the previous section state.",
            ],
            tips: [
                "Use tutorial guidance if you want a cleaner first-run explanation of focus, open, and back behavior.",
                "Use autonomous demonstration if you want JamOS to showcase project navigation for you.",
            ],
            modeNotes: {
                standard: "In standard mode, this panel explains how to browse projects without starting a forced walkthrough.",
                tutorial: "In tutorial mode, each how-to item is designed to walk you through project focus, layout changes, and project-depth entry.",
                autonomous: "In autonomous mode, the emphasis shifts from manual practice to a guided demonstration performed by JamOS.",
            },
            howTo: [
                {
                    id: "focus-project-card",
                    label: "Show me how to focus a project card",
                    description: "Walks through moving to and focusing the active project card.",
                    tutorialEnabled: true,
                    autonomousEnabled: true,
                },
                {
                    id: "switch-project-layout",
                    label: "Show me how to switch rail and grid",
                    description: "Explains the layout toggle and when each browsing mode is useful.",
                    tutorialEnabled: true,
                    autonomousEnabled: false,
                },
                {
                    id: "open-project-depth",
                    label: "Show me how to open project details",
                    description: "Guides the user from project focus into the deeper folder or subdirectory view.",
                    tutorialEnabled: true,
                    autonomousEnabled: true,
                },
                {
                    id: "return-from-project-depth",
                    label: "Show me how to get back out",
                    description: "Explains how to exit a deeper project view and restore the broader project browsing state.",
                    tutorialEnabled: true,
                    autonomousEnabled: false,
                },
            ],
            sectionTutorialEnabled: true,
            sectionAutonomousEnabled: true,
        },
        about: {
            id: "about",
            title: "About",
            shortLabel: "About",
            overview: "This section is for understanding identity, background, skills, affiliations, and broader narrative context. It is less transactional than Projects and is meant to be explored with more deliberate reading and interpretation.",
            generalInstructions: [
                "Use the focused state to stabilize the current card before reading deeper content.",
                "Explore the section in layers rather than trying to read every surface all at once.",
                "Return to home or another section when you are ready to continue the broader system tour.",
            ],
            specificInstructions: [
                "This section often blends narrative content with visual identity cues.",
                "Skills, affiliations, and personal framing may be organized in separate visual groupings or icon clusters.",
            ],
            controls: [
                "Use normal card focus behavior to enter or stabilize content.",
                "Use hover, focus, or the tutorial layer to understand what each region represents.",
            ],
            tips: [
                "Tutorial mode is helpful here because it can sequence interpretation instead of making the whole section compete at once.",
            ],
            modeNotes: {
                standard: "In standard mode, this panel emphasizes interpretation and orientation rather than mechanical actions.",
                tutorial: "In tutorial mode, the panel can stage the section for slower, clearer explanation.",
                autonomous: "In autonomous mode, JamOS can narrate the section as a presentation rather than as a series of manual steps.",
            },
            howTo: [
                {
                    id: "read-about-layout",
                    label: "Show me how to read this section",
                    description: "Explains how to interpret the major regions and visual groupings in the About section.",
                    tutorialEnabled: true,
                    autonomousEnabled: true,
                },
            ],
            sectionTutorialEnabled: true,
            sectionAutonomousEnabled: true,
        },
        settings: {
            id: "settings",
            title: "Settings",
            shortLabel: "Settings",
            overview: "This section controls system behavior and assistive preferences, including accessibility-related options, presentation behavior, and operational support tools.",
            generalInstructions: [
                "Use Settings when you want to change how JamOS behaves rather than what content it displays.",
                "Accessibility, motion preferences, and instruction-related behaviors should be surfaced here or adjacent to this area.",
                "When you are done changing preferences, return to the experience section you want to explore.",
            ],
            specificInstructions: [
                "Accessibility-related controls should be treated as system-level changes that affect the broader experience.",
                "This section is the right place to understand assistive overlays, narration behavior, and other operational helpers.",
            ],
            controls: [
                "Toggle system options deliberately and verify the visual effect after each change.",
                "Re-open Operating Instructions after changing assistive settings if you want a refreshed explanation.",
            ],
            tips: [
                "If narration feels too noisy, disable speech before continuing deeper tutorials.",
                "If motion feels too strong, reduce motion first, then revisit visual-heavy sections.",
            ],
            modeNotes: {
                standard: "In standard mode, this panel acts as a compact explanation of what system controls are for.",
                tutorial: "In tutorial mode, this section is ideal for onboarding the user into accessibility and operational aids.",
                autonomous: "In autonomous mode, JamOS can demonstrate what changes are available, but system preference changes should still remain explicit and intentional.",
            },
            howTo: [
                {
                    id: "open-accessibility-tools",
                    label: "Show me accessibility tools",
                    description: "Walks through where accessibility-related controls live and what they affect.",
                    tutorialEnabled: true,
                    autonomousEnabled: false,
                },
                {
                    id: "understand-settings-layout",
                    label: "Show me how this settings section works",
                    description: "Provides a guided reading of the major settings groups and why they matter.",
                    tutorialEnabled: true,
                    autonomousEnabled: true,
                },
            ],
            sectionTutorialEnabled: true,
            sectionAutonomousEnabled: true,
        },
        timeline: {
            id: "timeline",
            title: "Timeline",
            shortLabel: "Timeline",
            overview: "This section is for navigating chronology, milestones, and sequence-based context. It is best treated as a guided path through time rather than a flat content grid.",
            generalInstructions: [
                "Move through timeline items in order when you want a clear narrative flow.",
                "Pause on selected nodes long enough to read their associated context.",
                "Use back or section navigation when you are ready to leave the timeline.",
            ],
            specificInstructions: [
                "Selected or focused timeline nodes typically represent the current reading anchor.",
                "This section often works best when explored deliberately rather than rapidly skimmed.",
            ],
            controls: [
                "Use timeline navigation controls or node selection to move through events.",
                "The focused or selected item should determine which event details matter most.",
            ],
            tips: [
                "Tutorial mode is particularly useful when the timeline includes multiple visual layers or node states.",
            ],
            modeNotes: {
                standard: "In standard mode, the panel explains how to navigate the timeline without forcing the pace.",
                tutorial: "In tutorial mode, each timeline action can be explained step by step.",
                autonomous: "In autonomous mode, JamOS can demonstrate the intended progression through the chronology.",
            },
            howTo: [
                {
                    id: "navigate-timeline",
                    label: "Show me how to navigate the timeline",
                    description: "Guides the user across timeline movement and event focus.",
                    tutorialEnabled: true,
                    autonomousEnabled: true,
                },
                {
                    id: "read-timeline-event",
                    label: "Show me how to read a timeline event",
                    description: "Explains how to identify the active node and understand its detail layer.",
                    tutorialEnabled: true,
                    autonomousEnabled: false,
                },
            ],
            sectionTutorialEnabled: true,
            sectionAutonomousEnabled: true,
        },
        "system-overview": {
            id: "system-overview",
            title: "System Overview",
            shortLabel: "System Overview",
            overview: "This section is for reading system-level visuals, layered information, metrics, and structural representations of the JamOS environment. It should feel like a diagnostic or interpretive view rather than a standard content card.",
            generalInstructions: [
                "Treat this area as a reading and interpretation panel, not just a navigation panel.",
                "Look for labels, metric groupings, and layered visuals that explain system state.",
                "Use settings or operating instructions again if you need additional interpretive context.",
            ],
            specificInstructions: [
                "Visual stacks, storage layers, pills, labels, or donut-like metrics usually need to be read as a coordinated whole.",
                "Do not assume every layer is interactive; some are explanatory while others are actionable.",
            ],
            controls: [
                "Hover or focus key regions to understand what each label refers to.",
                "Use the panel's how-to actions when you want a guided explanation of a specific visual cluster.",
            ],
            tips: [
                "If the visualization is dense, replay the overview and then run a narrower how-to item.",
            ],
            modeNotes: {
                standard: "In standard mode, the panel acts like a reading aid for complex system visuals.",
                tutorial: "In tutorial mode, the panel becomes an interpretive guide that can stage the visualization more deliberately.",
                autonomous: "In autonomous mode, JamOS can present the system overview like a narrated demo.",
            },
            howTo: [
                {
                    id: "read-system-overview",
                    label: "Show me how to read this panel",
                    description: "Explains the major metric groups, labels, and visual layers in the system overview.",
                    tutorialEnabled: true,
                    autonomousEnabled: true,
                },
                {
                    id: "understand-system-metrics",
                    label: "Show me what these metrics mean",
                    description: "Guides the user through interpreting the main metric or status groupings.",
                    tutorialEnabled: true,
                    autonomousEnabled: false,
                },
            ],
            sectionTutorialEnabled: true,
            sectionAutonomousEnabled: true,
        },
        general: {
            id: "general",
            title: "General",
            shortLabel: "General",
            overview: "This is the fallback operating guide for any section that does not yet have a dedicated instruction profile. It provides the core JamOS interaction model and the safest next steps.",
            generalInstructions: [
                "Use focused state changes to understand where the system wants your attention.",
                "Use back and layout controls to recover orientation whenever you feel too deep in the interface.",
                "Re-open Operating Instructions after moving to a more specific section for better guidance.",
            ],
            specificInstructions: [
                "When a section has no dedicated instruction profile yet, use the current context label and visible controls to infer intent.",
            ],
            controls: [
                "Most sections support some combination of focus, open, back, layout switching, and contextual help.",
            ],
            tips: [
                "Add a custom content override for this route later if it becomes a major destination.",
            ],
            modeNotes: {
                standard: "In standard mode, this fallback keeps the user oriented without making assumptions.",
                tutorial: "In tutorial mode, fallback guidance should stay concise and only launch clearly mapped walkthroughs.",
                autonomous: "In autonomous mode, fallback guidance should avoid overpromising any demonstration that is not explicitly wired.",
            },
            howTo: [
                {
                    id: "general-orientation",
                    label: "Show me how to orient myself here",
                    description: "Provides the safest general tutorial path for the current section.",
                    tutorialEnabled: true,
                    autonomousEnabled: false,
                },
            ],
            sectionTutorialEnabled: true,
            sectionAutonomousEnabled: false,
        },
    };
}
export class OperatingInstructionsController {
    // #region State
    opts;
    host;
    contentMap;
    overlay;
    panel;
    panelHeaderTitle;
    panelHeaderSubtitle;
    routePill;
    modePill;
    sectionTitle;
    overview;
    generalList;
    specificList;
    controlsList;
    tipsWrap;
    tipsList;
    modeNote;
    topicsWrap;
    footerStatus;
    btnClose;
    btnReplay;
    btnSectionTutorial;
    btnSectionAgent;
    boundOnKeyDown;
    boundOnHashChange;
    boundOnModeChange;
    boundOnAgentModeChange;
    boundOnA11yChange;
    boundOnPointerDownCapture;
    boundOnGlobalClick;
    isOpen = false;
    lastSpokenKey = "";
    currentContext = null;
    xrModeActive = isXRPresentationMode();
    pass66DomPresenterPaused = false;
    pass66OpenRaf = null;
    unbindXRMode = null;
    // #endregion
    // #region Constructor
    constructor(options = {}) {
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.opts = {
            zIndex: options.zIndex ?? DEFAULT_Z,
            openOnButtonSelector: options.openOnButtonSelector ?? "#operating-instructions, #ops-btn, [data-operating-instructions]",
            closeOnOutsidePointer: options.closeOnOutsidePointer ?? true,
            autoSpeakOnOpen: options.autoSpeakOnOpen ?? true,
            autoSpeakOnRefreshWhileOpen: options.autoSpeakOnRefreshWhileOpen ?? false,
            useSpeechSynthesisFallback: options.useSpeechSynthesisFallback ?? true,
            ...options,
        };
        this.host = this.opts.rootHost ?? document.body;
        this.contentMap = this.buildContentMap(this.opts.content);
        this.overlay = document.createElement("div");
        this.overlay.id = "jamos-operating-instructions";
        this.overlay.setAttribute("aria-hidden", "true");
        this.overlay.style.position = "fixed";
        this.overlay.style.inset = "0";
        this.overlay.style.display = "none";
        this.overlay.style.alignItems = "center";
        this.overlay.style.justifyContent = "center";
        this.overlay.style.padding = "20px";
        this.overlay.style.boxSizing = "border-box";
        this.overlay.style.background = "rgba(2, 8, 16, 0.38)";
        this.overlay.style.backdropFilter = "blur(10px) saturate(125%)";
        this.overlay.style.setProperty("-webkit-backdrop-filter", "blur(10px) saturate(125%)");
        this.overlay.style.opacity = "0";
        this.overlay.style.transition = "opacity 180ms ease";
        this.overlay.style.zIndex = String(this.opts.zIndex);
        this.overlay.style.pointerEvents = "none";
        this.overlay.style.visibility = "hidden";
        this.panel = document.createElement("div");
        this.panel.style.position = "relative";
        this.panel.style.width = "min(960px, calc(100vw - 24px))";
        this.panel.style.maxHeight = "min(90vh, 980px)";
        this.panel.style.overflow = "auto";
        this.panel.style.borderRadius = "24px";
        this.panel.style.padding = "20px";
        this.panel.style.boxSizing = "border-box";
        this.panel.style.background = "linear-gradient(180deg, rgba(8,18,30,0.96), rgba(5,12,20,0.94))";
        this.panel.style.border = "1px solid rgba(120,200,255,0.18)";
        this.panel.style.boxShadow = "0 18px 60px rgba(0,0,0,0.42), inset 0 0 0 1px rgba(255,255,255,0.04)";
        this.panel.style.color = "#eef6ff";
        this.panel.style.fontFamily = "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
        const glow = document.createElement("div");
        glow.style.position = "absolute";
        glow.style.left = "-10%";
        glow.style.right = "-10%";
        glow.style.top = "-22%";
        glow.style.height = "32%";
        glow.style.pointerEvents = "none";
        glow.style.background = "radial-gradient(circle at 50% 50%, rgba(120,200,255,0.22), rgba(120,200,255,0.05) 40%, transparent 70%)";
        glow.style.filter = "blur(16px)";
        this.panel.appendChild(glow);
        const header = document.createElement("div");
        header.id = "jamos-operating-instructions-header";
        header.style.position = "relative";
        header.style.display = "grid";
        header.style.gridTemplateColumns = "1fr auto";
        header.style.gap = "16px";
        header.style.alignItems = "start";
        header.style.marginBottom = "18px";
        const headerLeft = document.createElement("div");
        headerLeft.style.display = "grid";
        headerLeft.style.gap = "8px";
        this.panelHeaderTitle = document.createElement("div");
        this.panelHeaderTitle.id = "jamos-operating-instructions-title";
        this.panelHeaderTitle.textContent = PANEL_TITLE;
        this.panelHeaderTitle.style.fontSize = "clamp(22px, 2.5vw, 30px)";
        this.panelHeaderTitle.style.fontWeight = "800";
        this.panelHeaderTitle.style.letterSpacing = "0.02em";
        this.panelHeaderSubtitle = document.createElement("div");
        this.panelHeaderSubtitle.textContent = PANEL_SUBTITLE;
        this.panelHeaderSubtitle.style.fontSize = "14px";
        this.panelHeaderSubtitle.style.opacity = "0.78";
        this.panelHeaderSubtitle.style.maxWidth = "72ch";
        const pillRow = document.createElement("div");
        pillRow.style.display = "flex";
        pillRow.style.flexWrap = "wrap";
        pillRow.style.gap = "8px";
        this.routePill = document.createElement("div");
        this.routePill.style.padding = "7px 10px";
        this.routePill.style.borderRadius = "999px";
        this.routePill.style.background = "rgba(255,255,255,0.06)";
        this.routePill.style.border = "1px solid rgba(255,255,255,0.1)";
        this.routePill.style.fontSize = "12px";
        this.routePill.style.fontWeight = "700";
        this.routePill.style.letterSpacing = "0.04em";
        this.routePill.style.textTransform = "uppercase";
        this.modePill = document.createElement("div");
        this.modePill.style.padding = "7px 10px";
        this.modePill.style.borderRadius = "999px";
        this.modePill.style.background = "rgba(120,200,255,0.14)";
        this.modePill.style.border = "1px solid rgba(120,200,255,0.24)";
        this.modePill.style.fontSize = "12px";
        this.modePill.style.fontWeight = "700";
        this.modePill.style.letterSpacing = "0.04em";
        this.modePill.style.textTransform = "uppercase";
        pillRow.append(this.routePill, this.modePill);
        headerLeft.append(this.panelHeaderTitle, this.panelHeaderSubtitle, pillRow);
        const headerRight = document.createElement("div");
        headerRight.style.display = "flex";
        headerRight.style.flexWrap = "wrap";
        headerRight.style.gap = "8px";
        headerRight.style.justifyContent = "flex-end";
        this.btnReplay = document.createElement("button");
        this.btnReplay.textContent = "Replay overview";
        buttonBaseStyle(this.btnReplay);
        this.btnReplay.onclick = () => this.speakCurrentOverview(true);
        this.btnClose = document.createElement("button");
        this.btnClose.textContent = "Close";
        buttonBaseStyle(this.btnClose);
        this.btnClose.onclick = () => this.close();
        headerRight.append(this.btnReplay, this.btnClose);
        header.append(headerLeft, headerRight);
        this.panel.appendChild(header);
        const body = document.createElement("div");
        body.style.display = "grid";
        body.style.gridTemplateColumns = "minmax(0, 1.2fr) minmax(260px, 0.8fr)";
        body.style.gap = "18px";
        const leftCol = document.createElement("div");
        leftCol.style.display = "grid";
        leftCol.style.gap = "16px";
        const sectionCard = this.makeCard();
        this.sectionTitle = this.makeSectionTitle();
        this.overview = document.createElement("div");
        this.overview.style.fontSize = "15px";
        this.overview.style.lineHeight = "1.6";
        this.overview.style.opacity = "0.96";
        sectionCard.append(this.sectionTitle, this.overview);
        const generalCard = this.makeInstructionListCard("General instructions");
        this.generalList = generalCard.querySelector("ul");
        const specificCard = this.makeInstructionListCard("Section-specific guidance");
        this.specificList = specificCard.querySelector("ul");
        const controlsCard = this.makeInstructionListCard("Controls");
        this.controlsList = controlsCard.querySelector("ul");
        leftCol.append(sectionCard, generalCard, specificCard, controlsCard);
        const rightCol = document.createElement("div");
        rightCol.style.display = "grid";
        rightCol.style.gap = "16px";
        const modeCard = this.makeCard();
        const modeTitle = this.makeMinorHeading("Current mode");
        this.modeNote = document.createElement("div");
        this.modeNote.style.fontSize = "14px";
        this.modeNote.style.lineHeight = "1.55";
        this.modeNote.style.opacity = "0.95";
        const modeActions = document.createElement("div");
        modeActions.style.display = "grid";
        modeActions.style.gridTemplateColumns = "1fr";
        modeActions.style.gap = "8px";
        modeActions.style.marginTop = "10px";
        this.btnSectionTutorial = document.createElement("button");
        this.btnSectionTutorial.textContent = "Show me this section";
        this.btnSectionTutorial.dataset.variant = "primary";
        buttonBaseStyle(this.btnSectionTutorial);
        this.btnSectionTutorial.style.background = "rgba(120,200,255,0.18)";
        this.btnSectionTutorial.style.borderColor = "rgba(120,200,255,0.46)";
        this.btnSectionTutorial.onclick = () => this.runSectionTutorial();
        this.btnSectionAgent = document.createElement("button");
        this.btnSectionAgent.textContent = "Let JamOS demonstrate";
        buttonBaseStyle(this.btnSectionAgent);
        this.btnSectionAgent.onclick = () => this.runSectionAutonomousDemo();
        modeActions.append(this.btnSectionTutorial, this.btnSectionAgent);
        modeCard.append(modeTitle, this.modeNote, modeActions);
        const tipsCard = this.makeInstructionListCard("Tips");
        this.tipsWrap = tipsCard;
        this.tipsList = tipsCard.querySelector("ul");
        const topicsCard = this.makeCard();
        topicsCard.append(this.makeMinorHeading("Show me how"));
        this.topicsWrap = document.createElement("div");
        this.topicsWrap.style.display = "grid";
        this.topicsWrap.style.gap = "10px";
        topicsCard.appendChild(this.topicsWrap);
        rightCol.append(modeCard, tipsCard, topicsCard);
        body.append(leftCol, rightCol);
        this.panel.appendChild(body);
        const footer = document.createElement("div");
        footer.style.display = "flex";
        footer.style.alignItems = "center";
        footer.style.justifyContent = "space-between";
        footer.style.gap = "10px";
        footer.style.marginTop = "16px";
        footer.style.paddingTop = "14px";
        footer.style.borderTop = "1px solid rgba(255,255,255,0.08)";
        this.footerStatus = document.createElement("div");
        this.footerStatus.style.fontSize = "12px";
        this.footerStatus.style.opacity = "0.74";
        const footerHint = document.createElement("div");
        footerHint.textContent = "Esc closes • Section changes can refresh this panel while it remains open.";
        footerHint.style.fontSize = "12px";
        footerHint.style.opacity = "0.66";
        footer.append(this.footerStatus, footerHint);
        this.panel.appendChild(footer);
        this.overlay.appendChild(this.panel);
        this.host.appendChild(this.overlay);
        this.boundOnKeyDown = (e) => {
            if (e.key === "Escape" && this.isOpen) {
                e.preventDefault();
                this.close();
            }
        };
        this.boundOnHashChange = () => {
            if (!this.isOpen)
                return;
            this.refresh(false);
        };
        this.boundOnModeChange = (e) => {
            const m = (e?.detail?.mode || "");
            if (!m)
                return;
            if (!this.isOpen)
                return;
            const nextMode = m === "tutorial" ? "tutorial" : m === "automated" ? "autonomous" : "standard";
            this.opts.onModeResolved?.(nextMode);
            this.refresh(false);
        };
        this.boundOnAgentModeChange = () => {
            if (!this.isOpen)
                return;
            this.refresh(false);
        };
        this.boundOnA11yChange = () => {
            if (!this.isOpen)
                return;
            this.refresh(false);
        };
        this.boundOnPointerDownCapture = (e) => {
            if (!this.isOpen || !this.opts.closeOnOutsidePointer)
                return;
            const target = e.target;
            if (!target)
                return;
            if (this.panel.contains(target))
                return;
            this.close();
        };
        this.boundOnGlobalClick = (e) => {
            const el = e.target;
            if (!el)
                return;
            try {
                const hit = el.closest(this.opts.openOnButtonSelector);
                if (!hit)
                    return;
                e.preventDefault();
                this.toggle();
            }
            catch { }
        };
        window.addEventListener("keydown", this.boundOnKeyDown, { passive: false });
        window.addEventListener("hashchange", this.boundOnHashChange, { passive: true });
        window.addEventListener("popstate", this.boundOnHashChange, { passive: true });
        window.addEventListener("jamos:mode-change", this.boundOnModeChange, { passive: true });
        window.addEventListener("jamos:agent-mode-change", this.boundOnAgentModeChange, { passive: true });
        window.addEventListener("jamos:a11y-enabled-change", this.boundOnA11yChange, { passive: true });
        window.addEventListener("click", this.boundOnGlobalClick, true);
        this.overlay.addEventListener("pointerdown", this.boundOnPointerDownCapture);
        this.refresh(false);
    }
    // #endregion
    // #region Public API
    open(forceSpeak = this.opts.autoSpeakOnOpen) {
        if (this.xrModeActive || this.pass66DomPresenterPaused || pass66OperatingInstructionsPaused())
            return;
        this.refresh(false);
        const ctx = this.currentContext;
        if (!ctx)
            return;
        this.isOpen = true;
        this.overlay.style.display = "flex";
        this.overlay.style.visibility = "visible";
        this.overlay.style.pointerEvents = "auto";
        this.overlay.setAttribute("aria-hidden", "false");
        this.pass66OpenRaf = requestAnimationFrame(() => { this.pass66OpenRaf = null; if (!this.pass66DomPresenterPaused && !pass66OperatingInstructionsPaused())
            this.overlay.style.opacity = "1"; });
        this.opts.onOpen?.(ctx);
        emit("jamos:operating-instructions-open", { context: ctx });
        if (forceSpeak)
            this.speakCurrentOverview(false);
    }
    close() {
        if (!this.isOpen)
            return;
        const ctx = this.currentContext ?? this.resolveContext();
        this.isOpen = false;
        this.overlay.setAttribute("aria-hidden", "true");
        this.overlay.style.pointerEvents = "none";
        this.overlay.style.visibility = "hidden";
        this.overlay.style.opacity = "0";
        try {
            const active = document.activeElement;
            if (active && this.overlay.contains(active))
                active.blur();
        }
        catch { }
        window.setTimeout(() => {
            if (!this.isOpen)
                this.overlay.style.display = "none";
        }, 180);
        tryStopSpeech(this.opts.tts);
        this.opts.onClose?.(ctx);
        emit("jamos:operating-instructions-close", { context: ctx });
    }
    toggle(forceSpeak = this.opts.autoSpeakOnOpen) {
        if (this.xrModeActive || this.pass66DomPresenterPaused || pass66OperatingInstructionsPaused())
            return;
        if (this.isOpen)
            this.close();
        else
            this.open(forceSpeak);
    }
    releaseBrowserPresenterForImmersive(reason = "pass65-immersive-entry") {
        this.pass66DomPresenterPaused = true;
        if (this.pass66OpenRaf !== null) {
            try {
                cancelAnimationFrame(this.pass66OpenRaf);
            }
            catch { }
            this.pass66OpenRaf = null;
        }
        this.close();
        try {
            applyXRDomVisibility(this.overlay, true);
        }
        catch { }
        try {
            this.overlay.setAttribute("data-jamos-presenter-owner", "released-for-immersive");
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:operating-instructions-presenter-released", { detail: { reason } }));
        }
        catch { }
    }
    resumeBrowserPresenterAfterImmersive(reason = "pass65-immersive-exit") {
        this.pass66DomPresenterPaused = false;
        try {
            applyXRDomVisibility(this.overlay, false);
        }
        catch { }
        try {
            this.overlay.setAttribute("data-jamos-presenter-owner", "browser");
        }
        catch { }
        try {
            window.dispatchEvent(new CustomEvent("jamos:operating-instructions-presenter-resumed", { detail: { reason } }));
        }
        catch { }
    }
    refresh(allowAutoSpeak = this.opts.autoSpeakOnRefreshWhileOpen) {
        if (this.pass66DomPresenterPaused || pass66OperatingInstructionsPaused())
            return;
        if (this.xrModeActive) {
            applyXRDomVisibility(this.overlay, true);
            return;
        }
        const ctx = this.resolveContext();
        this.currentContext = ctx;
        this.render(ctx);
        if (allowAutoSpeak && this.isOpen)
            this.speakCurrentOverview(false);
    }
    dispose() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        this.close();
        window.removeEventListener("keydown", this.boundOnKeyDown);
        window.removeEventListener("hashchange", this.boundOnHashChange);
        window.removeEventListener("popstate", this.boundOnHashChange);
        window.removeEventListener("jamos:mode-change", this.boundOnModeChange);
        window.removeEventListener("jamos:agent-mode-change", this.boundOnAgentModeChange);
        window.removeEventListener("jamos:a11y-enabled-change", this.boundOnA11yChange);
        window.removeEventListener("click", this.boundOnGlobalClick, true);
        this.overlay.removeEventListener("pointerdown", this.boundOnPointerDownCapture);
        this.overlay.remove();
    }
    getContext() {
        return this.currentContext ?? this.resolveContext();
    }
    setContentOverride(section, override) {
        const current = this.contentMap[section] ?? this.contentMap.general;
        this.contentMap[section] = deepMergeSection(current, override);
        if (this.currentContext?.section === section)
            this.refresh(false);
    }
    // #endregion
    handleXRModeChanged(active) {
        const wasXR = this.xrModeActive;
        this.xrModeActive = active;
        if (active)
            this.close();
        // ★ FIX: Only apply XR DOM visibility changes when actually transitioning
        // between XR and non-XR.  A spurious "jamos:mode-change" from the tutorial
        // system would otherwise strip display:none and pointer-events:none.
        if (active || wasXR) {
            applyXRDomVisibility(this.overlay, active);
        }
    }
    // #region Rendering
    render(ctx) {
        const content = this.getContentForContext(ctx);
        this.routePill.textContent = normalizeRoute(ctx.route);
        this.modePill.textContent = `${ctx.mode} mode`;
        this.sectionTitle.textContent = content.title;
        this.overview.textContent = content.overview;
        this.modeNote.textContent = content.modeNotes?.[ctx.mode] ?? this.defaultModeNote(ctx.mode, content.title);
        this.fillList(this.generalList, content.generalInstructions);
        this.fillList(this.specificList, content.specificInstructions);
        this.fillList(this.controlsList, content.controls);
        const tips = safeArray(content.tips);
        this.tipsWrap.style.display = tips.length > 0 ? "block" : "none";
        this.fillList(this.tipsList, tips);
        this.btnSectionTutorial.disabled = !content.sectionTutorialEnabled || !this.canLaunchTutorial();
        this.btnSectionTutorial.style.opacity = this.btnSectionTutorial.disabled ? "0.46" : "1";
        this.btnSectionTutorial.style.cursor = this.btnSectionTutorial.disabled ? "default" : "pointer";
        this.btnSectionTutorial.textContent = ctx.mode === "tutorial" ? `Show me ${content.shortLabel ?? content.title}` : `Start ${content.shortLabel ?? content.title} tutorial`;
        this.btnSectionAgent.disabled = !content.sectionAutonomousEnabled || !this.canLaunchAutonomousDemo();
        this.btnSectionAgent.style.opacity = this.btnSectionAgent.disabled ? "0.46" : "1";
        this.btnSectionAgent.style.cursor = this.btnSectionAgent.disabled ? "default" : "pointer";
        this.btnSectionAgent.textContent = `Let JamOS demonstrate ${content.shortLabel ?? content.title}`;
        this.renderTopics(content, ctx);
        const focused = ctx.focusedIndex >= 0 ? `Focused index ${ctx.focusedIndex}` : "No focused card reported";
        const layout = ctx.layoutMode ? `Layout ${ctx.layoutMode}` : "Layout unknown";
        this.footerStatus.textContent = `${focused} • ${layout}`;
        try {
            localStorage.setItem(GLOBAL_STORAGE_KEY, content.id);
        }
        catch { }
    }
    renderTopics(content, ctx) {
        this.topicsWrap.replaceChildren();
        const topics = Array.isArray(content.howTo) ? content.howTo : [];
        if (topics.length === 0) {
            const empty = document.createElement("div");
            empty.textContent = "No action-specific walkthroughs are configured for this section yet.";
            empty.style.fontSize = "13px";
            empty.style.opacity = "0.76";
            this.topicsWrap.appendChild(empty);
            return;
        }
        for (const topic of topics) {
            const card = document.createElement("div");
            card.style.padding = "12px";
            card.style.borderRadius = "16px";
            card.style.border = "1px solid rgba(255,255,255,0.08)";
            card.style.background = "rgba(255,255,255,0.03)";
            card.style.display = "grid";
            card.style.gap = "10px";
            const title = document.createElement("div");
            title.textContent = topic.label;
            title.style.fontSize = "14px";
            title.style.fontWeight = "700";
            const desc = document.createElement("div");
            desc.textContent = topic.description;
            desc.style.fontSize = "13px";
            desc.style.lineHeight = "1.5";
            desc.style.opacity = "0.84";
            const row = document.createElement("div");
            row.style.display = "flex";
            row.style.flexWrap = "wrap";
            row.style.gap = "8px";
            const tutorialBtn = document.createElement("button");
            tutorialBtn.textContent = "Show me how";
            tutorialBtn.dataset.variant = "primary";
            buttonBaseStyle(tutorialBtn);
            tutorialBtn.style.background = "rgba(120,200,255,0.16)";
            tutorialBtn.style.borderColor = "rgba(120,200,255,0.38)";
            tutorialBtn.disabled = !topic.tutorialEnabled || !this.canLaunchTutorial();
            tutorialBtn.style.opacity = tutorialBtn.disabled ? "0.46" : "1";
            tutorialBtn.style.cursor = tutorialBtn.disabled ? "default" : "pointer";
            tutorialBtn.onclick = () => this.runTopicTutorial(topic, ctx);
            const demoBtn = document.createElement("button");
            demoBtn.textContent = "Let JamOS show me";
            buttonBaseStyle(demoBtn);
            demoBtn.disabled = !topic.autonomousEnabled || !this.canLaunchAutonomousDemo();
            demoBtn.style.opacity = demoBtn.disabled ? "0.46" : "1";
            demoBtn.style.cursor = demoBtn.disabled ? "default" : "pointer";
            demoBtn.onclick = () => this.runTopicAutonomousDemo(topic, ctx);
            row.append(tutorialBtn, demoBtn);
            card.append(title, desc, row);
            this.topicsWrap.appendChild(card);
        }
    }
    fillList(list, entries) {
        list.replaceChildren();
        for (const entry of safeArray(entries)) {
            const li = document.createElement("li");
            li.textContent = entry;
            li.style.margin = "0";
            li.style.lineHeight = "1.55";
            li.style.opacity = "0.94";
            list.appendChild(li);
        }
    }
    // #endregion
    // #region Actions
    runSectionTutorial() {
        const ctx = this.currentContext ?? this.resolveContext();
        const content = this.getContentForContext(ctx);
        if (!content.sectionTutorialEnabled || !this.canLaunchTutorial())
            return;
        const request = {
            section: ctx.section,
            topicId: `section-${ctx.section}`,
            topicLabel: `Section tutorial: ${content.title}`,
            mode: ctx.mode,
            source: "section",
        };
        this.close();
        emit("jamos:operating-instructions-run-section-tutorial", { context: ctx, request });
        this.opts.launchTutorial?.(request, ctx);
    }
    runSectionAutonomousDemo() {
        const ctx = this.currentContext ?? this.resolveContext();
        const content = this.getContentForContext(ctx);
        if (!content.sectionAutonomousEnabled || !this.canLaunchAutonomousDemo())
            return;
        const request = {
            section: ctx.section,
            mode: ctx.mode,
        };
        this.close();
        emit("jamos:operating-instructions-run-section-demo", { context: ctx, request });
        this.opts.launchAutonomousDemo?.(request, ctx);
    }
    runTopicTutorial(topic, ctx) {
        if (!topic.tutorialEnabled || !this.canLaunchTutorial())
            return;
        const request = {
            section: ctx.section,
            topicId: topic.id,
            topicLabel: topic.label,
            mode: ctx.mode,
            source: "topic",
            ...topic.tutorialRequest,
        };
        this.close();
        emit("jamos:operating-instructions-run-topic-tutorial", { context: ctx, request });
        this.opts.launchTutorial?.(request, ctx);
    }
    runTopicAutonomousDemo(topic, ctx) {
        if (!topic.autonomousEnabled || !this.canLaunchAutonomousDemo())
            return;
        const request = {
            section: ctx.section,
            topicId: topic.id,
            topicLabel: topic.label,
            mode: ctx.mode,
            ...topic.agentRequest,
        };
        this.close();
        emit("jamos:operating-instructions-run-topic-demo", { context: ctx, request });
        this.opts.launchAutonomousDemo?.(request, ctx);
    }
    speakCurrentOverview(force = false) {
        const ctx = this.currentContext ?? this.resolveContext();
        const content = this.getContentForContext(ctx);
        const speechEnabled = this.isSpeechEnabled();
        if (!force && !speechEnabled)
            return;
        const text = joinSpeechBlocks([
            `${content.title}.`,
            content.overview,
            content.modeNotes?.[ctx.mode] ?? this.defaultModeNote(ctx.mode, content.title),
            content.howTo?.length ? `Available guided actions include ${content.howTo.slice(0, 3).map((t) => t.label).join(", ")}.` : "",
        ]);
        const key = `${ctx.section}|${ctx.mode}|${text}`;
        if (!force && key === this.lastSpokenKey)
            return;
        this.lastSpokenKey = key;
        tryStopSpeech(this.opts.tts);
        try {
            if (speechEnabled && this.opts.tts?.speak) {
                this.opts.tts.speak(text);
            }
            else if (this.opts.useSpeechSynthesisFallback) {
                fallbackSpeak(text);
            }
        }
        catch {
            if (this.opts.useSpeechSynthesisFallback)
                fallbackSpeak(text);
        }
        emit("jamos:operating-instructions-speak", { context: ctx, text });
    }
    // #endregion
    // #region Context Resolution
    resolveContext() {
        const route = normalizeRoute(this.opts.getRoute?.() ?? parseHashRoute());
        const section = resolveSectionId(route);
        const mode = this.resolveMode();
        const rail = this.opts.getRail?.() ?? null;
        const focusedIndex = Number.isFinite(this.opts.getFocusedIndex?.())
            ? Number(this.opts.getFocusedIndex?.())
            : Number.isFinite(rail?.index)
                ? Number(rail.index)
                : -1;
        const sectionTitle = this.opts.getSectionTitle?.(section, route) || this.contentMap[section]?.title || titleCase(section);
        const layoutMode = String(this.opts.getLayoutMode?.() ?? rail?.layoutMode ?? rail?.mode ?? "").trim();
        return {
            route,
            section,
            sectionTitle,
            mode,
            focusedIndex,
            layoutMode,
            rail,
        };
    }
    resolveMode() {
        const explicit = this.opts.getMode?.();
        if (explicit === "tutorial" || explicit === "autonomous" || explicit === "standard")
            return explicit;
        const agentActive = !!window.__AUTO_AGENT_ACTIVE__ || !!window.__AUTO_AGENT_RUNNING__;
        if (agentActive) {
            this.opts.onModeResolved?.("autonomous");
            return "autonomous";
        }
        const stored = (() => {
            try {
                return localStorage.getItem("jamos.sectionTutorial.mode");
            }
            catch {
                return null;
            }
        })();
        const mode = stored === "tutorial"
            ? "tutorial"
            : stored === "automated"
                ? "autonomous"
                : "standard";
        this.opts.onModeResolved?.(mode);
        return mode;
    }
    getContentForContext(ctx) {
        const direct = this.contentMap[ctx.section];
        if (direct)
            return direct;
        return this.contentMap.general;
    }
    // #endregion
    // #region Capability Helpers
    isSpeechEnabled() {
        const a11y = this.opts.accessibilityManager;
        try {
            const baseline = a11y?.getSnapshot?.().baseline ?? a11y?.getBaselineSettings?.();
            if (typeof baseline?.speechEnabled === "boolean")
                return baseline.speechEnabled;
        }
        catch { }
        return true;
    }
    canLaunchTutorial() {
        return typeof this.opts.launchTutorial === "function";
    }
    canLaunchAutonomousDemo() {
        return typeof this.opts.launchAutonomousDemo === "function";
    }
    // #endregion
    // #region DOM Helpers
    makeCard() {
        const card = document.createElement("div");
        card.style.padding = "16px";
        card.style.borderRadius = "18px";
        card.style.background = "rgba(255,255,255,0.035)";
        card.style.border = "1px solid rgba(255,255,255,0.08)";
        card.style.boxShadow = "inset 0 0 0 1px rgba(255,255,255,0.02)";
        return card;
    }
    makeMinorHeading(text) {
        const h = document.createElement("div");
        h.textContent = text;
        h.style.fontSize = "12px";
        h.style.fontWeight = "800";
        h.style.letterSpacing = "0.08em";
        h.style.textTransform = "uppercase";
        h.style.opacity = "0.72";
        h.style.marginBottom = "10px";
        return h;
    }
    makeSectionTitle() {
        const el = document.createElement("div");
        el.style.fontSize = "clamp(18px, 2vw, 24px)";
        el.style.fontWeight = "800";
        el.style.marginBottom = "10px";
        return el;
    }
    makeInstructionListCard(title) {
        const card = this.makeCard();
        card.appendChild(this.makeMinorHeading(title));
        const list = document.createElement("ul");
        list.style.margin = "0";
        list.style.padding = "0 0 0 18px";
        list.style.display = "grid";
        list.style.gap = "8px";
        list.style.fontSize = "14px";
        list.style.lineHeight = "1.5";
        card.appendChild(list);
        return card;
    }
    // #endregion
    // #region Content Helpers
    buildContentMap(overrides) {
        const base = buildDefaultContent();
        if (!overrides)
            return base;
        const out = { ...base };
        Object.keys(base).forEach((key) => {
            out[key] = deepMergeSection(base[key], overrides[key]);
        });
        return out;
    }
    defaultModeNote(mode, sectionTitle) {
        if (mode === "tutorial")
            return `Tutorial mode is active for ${sectionTitle}, so guided learning actions are prioritized.`;
        if (mode === "autonomous")
            return `Autonomous mode is active for ${sectionTitle}, so JamOS demonstrations are prioritized.`;
        return `Standard mode is active for ${sectionTitle}, so this panel will explain the section without forcing a walkthrough.`;
    }
}
