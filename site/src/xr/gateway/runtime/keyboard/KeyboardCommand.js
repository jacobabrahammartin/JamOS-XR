export const SECRET_AUTOPLAY_COMMAND = "W";
/**
 * The hidden command intentionally requires an uppercase W produced while the
 * keyboard's Shift state was active. Typing a lowercase w or supplying an
 * uppercase W without Shift does not arm autoplay.
 */
export function isStrictWinAutoplayCommand(command) {
    return command.text === SECRET_AUTOPLAY_COMMAND && command.usedShift;
}
