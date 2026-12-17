# PASS69.486 Quest headset test

Test in one continuous immersive session.

1. Start with two hands. Verify existing PASS69.485 pointing/pinch/direct interaction.
2. Pick up the right controller. Left hand must remain uninterrupted; right hand presentation/input yields locally. Right controller must not activate until trigger/grip/stick are neutral once.
3. Use left hand and right controller simultaneously on different eligible targets.
4. Put the right controller down. Right hand may return, but must begin neutral; a pinch already held during reacquisition must not fire.
5. Repeat on the left side.
6. While left hand owns a capture, pick up/put down the right controller. Left capture must remain intact.
7. While right controller owns a capture, remove it. Only right controller ownership must cancel.
8. Verify a retracted/extended hand pointer preference on the opposite side survives source changes.
9. Verify one hand + opposite controller does not qualify bilateral Back; restore two hands and verify bilateral Back still works.
10. Repeat hand -> controller -> hand -> controller several times per side to expose sticky hover/press/grab state.
