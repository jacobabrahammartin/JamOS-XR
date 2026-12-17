/*──────────────────────────────────────────────────────────────────────────────
  JamOSExperienceChooserGate.ts — Pass 69.38 Section F

  Single source of truth for the Jam OS "experience chooser" diagnostic gate.

  Historically the chooser enable flag and the forced-mode value were declared
  independently in main.ts AND in SectionTutorialManager.ts. That duplication
  made it possible for the two copies to drift, and meant "force the chooser
  Off" had to be edited in more than one place. This module centralizes both
  switches so the gate is:

    • centralized  — exactly one declaration imported by every consumer
    • reversible   — flip JAMOS_EXPERIENCE_CHOOSER_ENABLED here to re-enable
    • honest       — describeForcedExperienceState() reports the invariants

  The forced-mode constant is intentionally exported as a narrow literal
  ('off') so it remains assignable to every consumer's local experience-mode
  union (which may use 'automated' or 'autonomous' for the non-off members)
  without introducing a type regression in the strict consumers.
──────────────────────────────────────────────────────────────────────────────*/
// Master enable/disable for the entire experience/environment chooser system.
// Pass 69.38.24 restores this path with explicit Off handling and semantic
// input ownership; it must not create head-locked overlays or broad CardRail
// input surfaces.
export const JAMOS_EXPERIENCE_CHOOSER_ENABLED = true;
// The mode the shell is pinned to while the chooser is disabled. Exported as a
// const literal ('off') so it narrows correctly for every importing module.
export const JAMOS_FORCED_EXPERIENCE_MODE = 'off';
// Returns the gate's declared forced state. When the chooser is disabled every
// experience-runtime surface is expected to be inert; this is the canonical
// description of that expectation, sourced from the single gate definition.
export function describeForcedExperienceState() {
    const disabled = JAMOS_EXPERIENCE_CHOOSER_ENABLED === false;
    const mode = JAMOS_FORCED_EXPERIENCE_MODE;
    // Compare against a widened string so re-enabling the chooser (editing the
    // consts above) keeps these checks valid without literal-narrowing errors.
    const modeName = mode;
    return {
        chooserEnabled: JAMOS_EXPERIENCE_CHOOSER_ENABLED,
        forcedMode: mode,
        experiencePromptVisible: disabled ? false : true,
        tutorialRuntimeActive: disabled ? false : modeName === 'tutorial',
        autonomousRuntimeActive: disabled ? false : modeName === 'autonomous',
        modalInputLockActive: disabled ? false : true,
        cursorGhostDrivingActive: disabled ? false : true,
        source: 'JamOSExperienceChooserGate',
    };
}
// True when the chooser is in its forced-off diagnostic state.
export function isExperienceChooserForcedOff() {
    return JAMOS_EXPERIENCE_CHOOSER_ENABLED === false && JAMOS_FORCED_EXPERIENCE_MODE === 'off';
}
