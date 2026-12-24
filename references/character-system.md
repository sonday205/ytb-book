# `ytb-book` v4 — Data-Driven Character, Pose & Lighting System (`actor_engine.js` + `scene_kit.js`)

All principal and supporting characters are rendered via **`scripts/actor_engine.js`** (with `scripts/literary_cast.js` kept as a backward-compatible wrapper). **NEVER hardcode book-specific characters into core JS files** — define every book's cast in its own project `<project>/cast.json` (scaffolded by `ytb_book_cli.py init`, format in `templates/cast.example.json` / `templates/cast.schema.json`) and load it with `registerCast(castJson)`. The skill ships **no named book characters** — design a fresh cast for every book. Unknown role ids log `console.warn` and fall back to `scholar_host`, and `ytb_book_cli.py qa --cast` reports them as `[CAST]` issues.

## 1. Built-In Generic Base Archetypes (16 Roles Across Genres)
Every custom character in `cast.json` inherits from one of these 16 archetypes via `"extends"` and overrides only what differs:
- **Brand Hosts (2):** `scholar_host` *(Chiaroscuro / Classics)*, `essayist_host` *(Ligne Claire / Modern Analysis)*.
- **Modern / Non-Fiction (3):** `modern_protagonist` (`modern_casual`), `modern_mentor` (`modern_suit`), `modern_woman` (`blazer`).
- **Classic / Historical Period (9):** `period_noble`, `period_rebel`, `period_rebel_alt`, `period_soldier`, `period_worker`, `period_townsperson_m`, `period_townsperson_f`, `period_judge`, `period_tavern`. *(v3 aliases `student_rebel`, `soldier_guard`, `factory_worker`, `townsperson_man/woman`, `court_judge`, `tavern_patron` remain supported.)*
- **Epic / Philosophy / Sci-Fi (2):** `epic_hero` (`robe_tunic`), `scifi_traveler` (`desert_cloak` + `hood`).

## 2. Semantic Pose Presets (`POSE_PRESETS`) — Zero Zombie Arms!
Because Canvas arms draw along `+X` (`+Math.PI/2` ≈ `1.57` = hanging naturally down), **NEVER guess raw angles like `upper: 0.7` for resting characters**. Always pass `pose`:
- **Resting / Walking:** `"idle_relaxed"`, `"walk_natural"`, `"arms_crossed"`, `"hands_behind_back"`
- **Action / Emotion:** `"point_forward"`, `"cheer_raise"`, `"chest_heart"`, `"plead_open"`
- **Gravity-Locked Props:** `"hold_book"`, `"hold_rifle_ready"`, `"hold_rifle_aim"`, `"hold_torch"`, `"hold_lantern"`, `"hold_candlestick"`, `"hold_letter"`, `"hold_sword"`, `"hold_briefcase"` *(plus `prop: "bucket" | "doll" | "scroll"`)*

## 3. Scene Lighting Presets (`LIGHTING_PRESETS`)
Always pass `lighting` matching the background plate so 2D characters receive unified brightness/saturation grading, directional rim lighting (head + torso), and grounded dual-layer contact shadows:
- `"night_torch"` · `"cold_dawn"` · `"warm_indoor"` · `"daylight_soft"` · `"dramatic_noir"` · `"desert_sun"` · `"neutral"`

## 4. Complete Usage Example (Multi-Book + Camera + Atmosphere)
```js
import { registerCast, drawLiteraryActor, drawSupportingEnsemble, blendMood, drawCharacterIntroCard } from "./actor_engine.js";
import { applyCamera, blendCamera, drawAtmosphereFX, drawCinematicGrade } from "./scene_kit.js";

// Load once at chapter init from the project's own cast.json
registerCast(await fetch("./cast.json").then(r => r.json()));

ctx.save();
// Smooth push-in from wide to medium shot over 4 seconds
applyCamera(ctx, 1920, 1080, blendCamera("wide", "medium", clamp(t / 4.0, 0, 1)));

// 1. Background painterly plate
ctx.drawImage(bgPlate, 0, 0, 1920, 1080);

// 2. Depth-sorted supporting cast (varied y & scale, semantic poses, matched lighting)
drawSupportingEnsemble(ctx, [
  { role: "period_rebel",     x: 460,  y: 915, scale: 1.32, facing: 1,  mood: "resolute", pose: "hold_rifle_ready", depthVeil: 0.25 },
  { role: "period_rebel_alt", x: 1420, y: 945, scale: 1.40, facing: -1, mood: "fearless", pose: "hold_torch",       depthVeil: 0.20 },
], { t, wind: 0.45, lighting: "night_torch" });

// 3. Principal leads
drawLiteraryActor(ctx, 840, 1030, 1.88, {
  role: "protagonist", facing: 1, mood: blendMood("solemn", "resolute", u),
  pose: "hold_rifle_ready", lighting: "night_torch", t,
});
drawLiteraryActor(ctx, 1090, 1055, 1.56, {
  role: "young_ally", facing: -1, mood: "joy",
  pose: "cheer_raise", walkAmp: 0.65, walkCycle: t * 5.2, lighting: "night_torch", t,
});

ctx.restore();

// 4. Live foreground atmosphere & filmic vignette (outside camera transform)
drawAtmosphereFX(ctx, 1920, 1080, t, { type: "embers", intensity: 0.7, wind: 0.35 });
drawCinematicGrade(ctx, 1920, 1080, { vignette: 0.34 });
```

## 5. Character Intro Plate (`drawCharacterIntroCard`)
Display beside newly introduced **named principal characters** for `2.5–3.5s` on their first appearance only. Pull `name` (`displayName`) and `role` (`introRole`) directly from `cast.json` so typography stays 100% consistent across the whole film.

## 6. Project-Specific Helpers (`project_kit.js`)
Anything unique to one book — brand host/mascot drawing, 3D book cover, editorial diagrams and metaphors (ANALYSIS mode), procedural world/location helpers (Track B) — lives in that project's `project_kit.js` (stub created by `init`), **never in the skill**. Design these fresh for each book instead of copying them from earlier projects.
