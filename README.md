# Night Courier: Blackout Run

![Night Courier · Project House](assets/project-house-game-hero.webp)

**[Play Blackout Run](https://night-courier.benclawbot.chatgpt.site/)** · [Replay Classic](https://night-courier.benclawbot.chatgpt.site/classic.html) · [Source](https://github.com/benclawbot/night-courier)

Your flight trail is a getaway tool. Take three pieces of gold and leave, or turn back, draw a loop around the whole cache and catch the pursuit drones inside it.

## Your first heist

1. **Drag anywhere** to steer. Start by flying up through the first three pieces of gold. The exit lights up. No clock runs until you move.
2. **Cross your own trail** to take everything inside the loop. Each trapped drone is worth one more cargo. Make the loop before your trail runs out.
3. **Fly into the lit exit** to secure your haul. Each cargo is worth $100 before bonuses. Six unlocks **×2** and ten unlocks **×3** on the whole load. These are game points.
4. **Choose one of three perks** for the next vault. Build a longer trail, add a shield or boost your pickup range. Later offers can include a hull repair, extra speed, a stun pulse or a bonus on looped gold.

Stay too long and the heat rises. A drone collision costs a hull point and scatters some cargo. You can pick the gold back up, but dropping below three closes the exit. At zero hull the run ends. Only banked cargo counts toward your record.

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Start | Start run | Enter or Space |
| Steer | Drag in any direction; lift to stop | WASD or arrows |
| Pick a perk | Tap its card | 1, 2 or 3 |
| Pause / resume | Pause, then Resume | P or Escape |
| Mute | Speaker on title or pause screen | Tab to speaker and activate |

Blackout Run and Classic keep separate best scores in this browser. The sound setting is shared. Scores do not sync across devices. Haptics depend on the browser and are off when muted or when reduced motion is enabled.

## Classic · Orbital delivery

[![Night Courier Classic: hold to orbit, release on gold](dist/assets/night-courier-banner.svg)](https://night-courier.benclawbot.chatgpt.site/classic.html)

[The original game](https://night-courier.benclawbot.chatgpt.site/classic.html) is still here. Hold anywhere or hold Space to orbit. Release on gold to launch along the tangent. Deliver through 15 postal rings across three sectors. Thread the center or collect three postage sparks to build your combo. P or Escape pauses.

## Develop and test

The game runs directly from `dist/` with no build step, dependencies or external samples. Serve the ES modules over HTTP:

```sh
python3 -m http.server 8080 --directory dist
```

Open [Blackout Run](http://localhost:8080/) or [Classic](http://localhost:8080/classic.html). From the repository root, run the automated checks with modern Node.js:

```sh
node --test test/*.test.mjs
```

The suite covers scoring routes, drone captures, perks, interruption handling, Classic mechanics and local module loading. For a hands-on check, steer through a cache, draw a loop, bank, pick a card, switch tabs during a drag, then resume and retry. Test portrait and landscape. Check sound and haptics on hardware.

- [Simulation](dist/blackout-engine.mjs): fixed-step movement, contour detection, heat and randomized perks.
- [Canvas art](dist/blackout-art.mjs): vault scenery, glow, flight trails, drones and capture effects.
- [Sound](dist/blackout-audio.mjs): synthesized Web Audio cues and a reactive score.
- [Browser shell](dist/blackout-ui.mjs): relative touch input, keyboard controls, HUD, local records and lifecycle.
- [Classic](dist/classic.html): original orbit mode and its [flight engine](dist/engine.mjs).
