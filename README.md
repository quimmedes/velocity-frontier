# VELOCITY FRONTIER

A high-speed third-person 3D action-platformer in the spirit of Sonic Adventure 2,
built entirely from scratch with Three.js (WebGL2). No downloaded models, textures,
music, or audio — every mesh, rig, texture, shader, particle and note is generated
procedurally in code.

## Run

```bash
npm install            # installs three (already vendored in node_modules)
python -m http.server 8765
# open http://127.0.0.1:8765/
```

## What's inside

- **6 handcrafted stages** — Sunset Metropolis (speed), Emerald Jungle Downhill
  (snowboard), Pyramid of the Sleeping Sun (treasure hunt + Chaos Emerald radar),
  Magma Forge (collapsing bridges, moving platforms, lava pits), Orbital Fortress
  (mech combat + Void Titan boss above a rendered Earth), Neon Highway Rival Race.
- **Two original heroes** — Zephyr and Onyx: procedurally sculpted, rigged
  characters with articulated fingers, quills, ears and secondary animation,
  plus procedural run / spin / homing / glide / board animation.
- **Momentum gameplay** — slope acceleration, spin-dash charging, rolling,
  homing attacks with chaining, rail grinding with junctions, wall-running,
  full 360° loops, springs, launch pads, boarding, gliding, digging.
- **Mech combat** — lock-on multi-missile barrages, hover, destructible drones,
  a multi-phase boss with homing volleys.
- **Presentation** — ACES tone mapping, bloom, dynamic FOV, speed streaks,
  shockwaves, dust/sparks, cinematic stage intros, synthesized punk/rock/
  electronic soundtrack and full SFX via WebAudio.
- **Progression** — ranks E–A, best-score saves, stage unlocks, lives,
  checkpoints, combos, and a Chao Garden (feed, train, breed, race).

## Controls

| Key | Action |
|---|---|
| WASD / Arrows | Run (camera-relative) |
| Shift | Boost |
| Space | Jump (hold in air in treasure stages to glide) |
| X | Spin / homing attack; hold on ground to charge Spin Dash |
| C | Snowboard toggle / mech hover |
| Z | Dig, aerial tricks |
| P | Pause · R restart · M mute |

Touch controls (virtual stick + buttons) appear on touch devices.
