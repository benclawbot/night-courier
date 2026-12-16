[![Night Courier — orbital delivery arcade](dist/assets/night-courier-banner.svg)](https://night-courier.benclawbot.chatgpt.site/)

# Night Courier

**[Play in your browser](https://night-courier.benclawbot.chatgpt.site/)** · [Source](https://github.com/benclawbot/night-courier)

Fifteen deliveries. Three sectors. One thumb. Swing around a moon and let go just as your flight path lines up with the next postal ring.

## How to fly

| Action | Touch or mouse | Keyboard |
| --- | --- | --- |
| Catch a moon and orbit | Hold on the playfield | Hold Space |
| Launch | Lift your finger or release the mouse | Release Space |
| Pause or resume | Use the on-screen control | P or Escape |

**Watch the gold arc.** Your ship leaves the orbit along a tangent, not straight away from the moon. The first delivery gives you a safe second chance.

- Cross a ring for **100 × combo**. Thread its central third to raise the multiplier for your next delivery.
- Three postage sparks also raise the multiplier, up to **×5**. A close pass by a hazard earns **25 × combo**.
- A missed ring breaks the chain. A collision or a flight too far off course costs one of your three hull points. Finish delivery 15 before you run out.

Your personal best stays in this browser's local storage. Clearing site data resets it; switching devices does not sync scores.

## Run and test

The `dist/` directory is the source of the playable game. No installation, build step, or external audio samples are needed. Serve it over HTTP so the browser can load the ES modules:

```sh
python3 -m http.server 8080 --directory dist
```

Open [localhost:8080](http://localhost:8080/). To run the automated checks from the repository root with a modern Node.js:

```sh
node --test test/*.test.mjs
```

For a hands-on check, try a clean delivery, a miss, and a restart. Pause while holding, switch tabs, then return and resume. Try the same sequence with touch and with Space. Toggle sound mid-orbit and reload to check that the best score persists.

## Inside the game

- [Flight engine](dist/engine.mjs) — orbit, launch, deliveries, combo and hull.
- [Canvas renderer](dist/art.mjs) — original illustrated space atlas and flight cues.
- [Web Audio](dist/audio.mjs) — synthesized paper stamps, pitched chords and a quiet radio hum, unlocked on first interaction.
- [Browser shell](dist/main.mjs) — input, display, pause and local records.
