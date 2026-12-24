# `ytb-book` v4 Director & Art Direction Rules — 2-Mode Multi-Genre Studio

## 1. Book Title Naming Convention
| Category | Rule | Examples |
|---|---|---|
| Iconic Localized Classics & Novels | **Use iconic Vietnamese title** (optional subtle original title in italics on cover) | `NHỮNG NGƯỜI KHỐN KHỔ` (*Les Misérables*), `TỘI ÁC VÀ TRỪNG PHẠT`, `BÁ TƯỚC MONTE CRISTO`, `XỨ CÁT` (*Dune*), `ĐẮC NHÂN TÂM`, `CHA GIÀU CHA NGHÈO`, `NHÀ GIẢ KIM` |
| Iconic Original / Proper-Name Titles | **Keep iconic original title** | `DON QUIXOTE`, `FAUST`, `ANNA KARENINA`, `ATOMIC HABITS`, `DEEP WORK`, `SAPIENS` |

## 2. Mode-Matched Visual Balance (`STORY` vs `ANALYSIS`)
- **Mode 1 · `STORY` (`90/10`, 15–45 min):** ~85–90% cinematic story scenes using `actor_engine.js` + project `cast.json`; ~10–15% Brand Host (a project-defined role extending `scholar_host` / `essayist_host`) in Opening Hook, brief Act Transitions (5–10s), and Closing Reflection.
- **Mode 2 · `ANALYSIS` (`70/30`, 15–30 min):** ~55–65% Host + tactile visual metaphors / editorial diagrams; ~35–45% modern illustrative vignettes (`modern_protagonist`, `modern_mentor`, `modern_woman`).

## 3. Staging, Semantic Poses & Scene Lighting (CRITICAL!)
- **Zero Zombie Arms:** ALWAYS select a semantic `pose` from `POSE_PRESETS` (`idle_relaxed`, `walk_natural`, `hold_rifle_ready`, `hold_torch`, `cheer_raise`, `arms_crossed`, etc.) that matches the narration beat. Never leave default raw arm angles sticking horizontally.
- **Narration-to-Stage Alignment:** Whenever the narration describes an object, movement, or emotion (*cầm súng, cầm đuốc, cười vang, hành quân tiến sát*), the character MUST visibly hold that `prop`, display that `mood`, or move with `walkAmp > 0`.
- **Depth-Staggered Ensemble (Zero Flat Lineups):** Group scenes require **3–7 illustrated characters** staged across **at least 2–3 distinct depth planes** (varying both `y` and `scale`, e.g. background `y: 900, scale: 1.25` vs foreground `y: 1050, scale: 1.85` with `depthVeil: 0.20–0.32`). Never line everyone up at the same `y` coordinate.
- **Unified Scene Lighting:** Pass a matching `lighting` preset (`night_torch`, `cold_dawn`, `warm_indoor`, `daylight_soft`, `dramatic_noir`, `desert_sun`) to all actors in the scene so skin/wardrobe brightness, rim light direction, and dual-layer contact shadows integrate with the background plate.

## 4. Cinematic 3-Shot Framing & Live Atmosphere (`scripts/scene_kit.js`)
- **Mandatory Shot Variety (Every 3.0–5.0 Seconds):** NEVER hold a single static wide shot across a 30–45s chapter! Alternate purposefully across:
  1. **Wide Shot (`SHOT_PRESETS.wide`):** Establish location and full group geometry.
  2. **Medium Shot (`SHOT_PRESETS.medium` or `waistUp: true`):** Focus on 1–2 characters acting, gesturing, or exchanging props.
  3. **Close-Up (`SHOT_PRESETS.closeup`):** Emphasize emotional expressions (`joy`, `haunted`, `resolute`, `tears`), lip-sync, or dramatic confrontation.
- **Camera Motion & Atmosphere:** Use `applyCamera` + `blendCamera` for subtle 3–6% slow push-in/pan, and layer `drawAtmosphereFX` (`embers`, `smoke`, `rain`, `dust`, `snow`) + `drawCinematicGrade` over the frame to unify background plates and 2D actors.

## 5. Non-Repetitive Location Backgrounds (12–18+ Unique Settings)
- **HARD BAN:** Never paste flat unshaded Canvas polygons, grey `fillRect` bricks, or solid rectangle flags onto a recycled plate.
- **Quota:** 8–12 unique settings for 15–22m films; **12–18 unique settings** for 22–45m films (3–4 distinct settings per Act).
- **Track A (Recommended):** Cohesive AI painterly location suite locked to **Style 1 · Chiaroscuro Oil** (`#121A2A`, `#E3A857`, `#8C2430`, `#EAE0CC`, `#2C1E16`) or **Style 3 · Ligne Claire Watercolor** (`#C8B092`, `#49637A`, `#E59F52`, `#2C4A3E`, `#A83A3A`).
- **Track B:** Full 5-layer hand-crafted Canvas worlds (sky → horizon haze → shaded midground → perspective ground/props → foreground framing + light/weather).

## 6. Voice-First Audio, Pronunciation & Soundscape (`-14 LUFS`)
- **Pronunciation Fidelity:** Maintain `pronunciation_map` in `<project>/cast.json` so `Xuân Vĩnh` reads foreign names naturally in Vietnamese without corrupting on-screen spelling.
- **Music Must NEVER Compete With `Xuân Vĩnh`:** Voice is king. Keep `bgm_gain=0.16`, `duck_db=-14.5 dB` under speech, a warm low-pass speech pocket around `2.4–3.2 kHz`, and let music swell only in silent beats and Act transitions.
- **Per-Act Musical Diversity (min 4–5 distinct themes per film, zero monotonous 4-bar loops):**
  - **Preferred — one dedicated track per Act:** generate (Gemini API / Lyria) or curate a CC0 instrumental piece per Act and pass `music_track` + **incremental `music_offset`** across consecutive chapters of that Act (offset = sum of previous chapter durations in the Act) so the score flows continuously instead of restarting every 40s.
  - **Offline procedural fallback:** assign distinct moods per Act from the 10 built-in themes (`chamber_strings`, `nocturne_piano`, `baroque_lute`, `tragic_elegy`, `pastoral_waltz`, `tension_ostinato`, `barricade_march`, `sacred_choir_pad`, `desert_odyssey`, `epic_finale`) AND vary `variation` (`0..7`) per chapter.
- **Living Soundscape:** Pair every dramatic scene with a soft `ambience` bed (`night_fire`, `evening_rain`, `city_wind`, `crowd_murmur`, or real `.wav`) and timed `sfx` (prefers real Foley `.wav` in `assets/sfx/` with automatic DSP fallback).

## 7. Desktop-Safe Rendering (Anti-OOM)
- Render chapters with `concurrency=1` (max `2` on ≥16 GB RAM) under `nice -n 15`.
- **NEVER overlap Chromium rendering with FFmpeg assembly** — finish all chapter renders first, then assemble.
- Assemble with lossless concat (`--xfade 0`, <50 MB RAM, seconds, zero re-encode). Only use `--xfade 0.35 --threads 4` (RAM-safe 3-input chunked crossfade) when a soft transition is truly needed.

## 8. Automated Pre-Render & Visual QA Gate
Before rendering and assembling, EVERY chapter MUST pass:
1. `ytb_book_cli.py qa --script ... --cast ... --cues ... --html ...` (`passed: true`, resolve actionable warnings; `[CAST]` issues mean a role is missing from the project's `cast.json` or `registerCast` was not called).
2. `readcheck.mjs` (`passed: true`, `issues: []`).
3. Keyframe PNG grid per Act (via `ffmpeg`) and verify:
   - Zero primitive-block actors, **zero bowling-pin (`circle + half-ellipse`) crowd blobs**, zero flat unshaded polygon/brick overlays on recycled plates.
   - Every group/crowd scene has **3–7 illustrated characters** on 2–3 depth planes; natural semantic poses; grounded contact shadows & matched lighting.
   - Location diversity quota met (no plate reused across >2 consecutive chapters unless the plot stays there).
   - Fine `1.2–1.55px` ink contours, neck behind collar, smooth simplified lip-sync, gravity-locked props, zero prop duplication, auto-sized legible Intro Plates/plaques, 3-shot variety, zero subtitles.
   - Audio `-14 LUFS / -1.5 dBTP`, `Xuân Vĩnh` clearly above subtle per-Act music, natural foreign-name pronunciation.

## 9. Project Isolation — No Built-In Book Casts
- The skill ships only **generic** engines (`actor_engine.js`, `scene_kit.js`, `literary_cast.js`) and 16 generic archetypes. It contains **no named book characters, no mascot, no book-specific helpers**.
- Every book is a self-contained project created with `ytb_book_cli.py init`: its own `cast.json` (roles + `pronunciation_map`), its own `project_kit.js` (brand host/mascot, book cover, diagrams, world helpers — designed fresh per book), and frozen copies of the engines.
- Never copy another project's cast or helpers verbatim; derive new palettes, silhouettes, hair/outfit combos so every film looks distinct.
