# Official `ytb-book` v3 Artisan HTML5 Canvas Character & Ensemble Specification

All principal AND supporting characters are rendered via **`scripts/literary_cast.js`** (pure HTML5 Canvas 2D) — zero primitive geometric blocks and **zero bowling-pin silhouette blobs**. Every actor uses sculpted 3/4 editorial anatomy, multi-strand hair with wind inertia, fine warm ink linework (`1.2–1.55px`), layered period wardrobes overlapping cleanly over the neck, 2-segment tapered limbs, sculpted 5-finger hands, gravity-locked props, continuous emotion blending, organic blinking/gaze, and smooth 30fps audio-driven lip-sync.

## 1. Official Brand Literary Host (`scholar_host` / `essayist_host`)
Choose the wardrobe variant matching the book's visual preset:
- **`scholar_host` (Chiaroscuro Oil & Candlelight preset)**:
  - Mature 30s European literary scholar: sculpted wavy dark-brown hair, antique round wire spectacles, cream linen shirt with collar wings & rolled forearm sleeves, olive-brown herringbone tweed waistcoat with antique brass buttons and gold pocket-watch chain.
- **`essayist_host` (Ligne Claire & Watercolor preset)**:
  - Refined 30s Vietnamese literary essayist: neat side-parted dark hair, slim round dark spectacles, tailored charcoal wool blazer over dark turtleneck sweater.
- **Outro Cameo**: Always appear beside the embossed classic hardcover edition in the opening/closing frame to anchor channel brand recognition.

## 2. Built-In Literary Cast & Supporting Ensemble Roles (`drawLiteraryActor`)
Ready out of the box in `scripts/literary_cast.js` (and cleanly extensible per book):
- **Principal Classic Roles (14):** `scholar_host`, `essayist_host`, `valjean`, `valjean_mayor`, `valjean_old`, `bishop`, `javert`, `fantine`, `cosette_child`, `cosette_young`, `thenardier`, `marius`, `eponine`, `gavroche`.
- **Reusable Supporting / Crowd Archetypes (8 — Use for ALL Group Scenes!):**
  - `student_rebel`, `student_rebel_alt` *(revolutionary youths / student circles / barricade fighters)*
  - `soldier_guard` *(uniformed guards / infantry / patrols)*
  - `factory_worker` *(working-class laborers / workshop scenes)*
  - `townsperson_man`, `townsperson_woman` *(streets, weddings, markets, town squares)*
  - `court_judge` *(courtroom magistrates / officials)*
  - `tavern_patron` *(taverns, inns, working-class gatherings)*
- Custom roles for new books (e.g. *Don Quixote, Sancho Panza, Paul Atreides, Raskolnikov, Edmond Dantès*) MUST follow the exact same anatomical & garment-layering craft.

## 3. True Group & Ensemble Staging (`drawSupportingEnsemble`)
Whenever a scene involves a **group of friends, barricade, courtroom, factory, tavern, wedding, or street crowd**, ALWAYS stage **2–5 properly illustrated supporting actors** alongside the principal leads using `drawSupportingEnsemble` (NEVER draw black circle+ellipse blobs, and NEVER leave a group scene with only 1 lone character!):
```js
import { drawLiteraryActor, drawSupportingEnsemble, blendMood } from "./literary_cast.js";

// 1. Background / Midground Supporting Ensemble (depth-sorted, subtle atmospheric depth filter)
drawSupportingEnsemble(ctx, [
  { role: "student_rebel",     x: 520,  y: 940, scale: 1.42, facing: 1,  mood: "resolute", depthVeil: 0.25, fArm: { upper: 0.55, elbow: -0.70, hand: "hold_rifle" } },
  { role: "student_rebel_alt", x: 1340, y: 955, scale: 1.46, facing: -1, mood: "fearless", depthVeil: 0.22, fArm: { upper: 0.60, elbow: -0.65, hand: "open_palm" } },
  { role: "townsperson_man",   x: 1560, y: 925, scale: 1.32, facing: -1, mood: "solemn",   depthVeil: 0.30 },
], { t, wind: 0.45 });

// 2. Principal Foreground Leads (full brightness, 30fps lip-sync, active choreography)
drawLiteraryActor(ctx, 880, 1045, 1.92, {
  role: "marius", facing: 1, mood: blendMood("solemn", "resolute", u),
  mouthOpen: 0, frontArm: { upper: 0.55, elbow: -0.68, hand: "hold_rifle" }, t,
});
```

## 4. Available Hand Poses, Props & Mood Presets
- **Hand poses / props:** `"open_palm"`, `"chest_heart"`, `"hold_book"`, `"hold_candlestick"` *(gravity-locked upright!)*, `"hold_lantern"`, `"hold_letter"`, `"hold_rifle"`, `"hold_doll"`, `"hold_bucket"`, `"stern_point"`, `"relaxed"`.
- **Mood presets** (interpolatable via `blendMood(a, b, f)`): `"calm"`, `"warm"`, `"solemn"`, `"empathetic"`, `"haunted"`, `"awe"`, `"stern"`, `"resolute"`, `"joy"`, `"sly"`, `"despair"`, `"fearless"`.

## 5. First-Appearance Character Intro Plate (`drawCharacterIntroCard`)
Display beside newly introduced **principal named characters** for ~2.5–3.5s. **Do NOT show Intro Cards for unnamed supporting/crowd actors** — they belong naturally in the scene via `drawSupportingEnsemble` without name plaques:
```js
import { drawCharacterIntroCard } from "./literary_cast.js";

drawCharacterIntroCard(ctx, 430, 320, {
  name: "JEAN VALJEAN",
  role: "Tù nhân khổ sai số 24601",
  tag: "TOULON · 1815",
  style: "chiaroscuro", // or "ligne_claire"
  alpha: smoothstep(0.4, 0.9, lt) * (1 - smoothstep(3.2, 3.8, lt)),
});
```
