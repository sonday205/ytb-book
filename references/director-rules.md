# `ytb-book` v3 Director & Art Direction Rules — 2-Mode Studio (`STORY` 90/10 & `ANALYSIS` 70/30 · 15–45 Min)

## 1. Book Title Naming Convention
| Category | Rule | Examples |
|---|---|---|
| Iconic Localized Classics & Novels | **Use iconic Vietnamese title** (optional subtle original title in italics on cover) | `NHỮNG NGƯỜI KHỐN KHỔ` (*Les Misérables*), `TỘI ÁC VÀ TRỪNG PHẠT`, `BÁ TƯỚC MONTE CRISTO`, `XỨ CÁT` (*Dune*), `ĐẮC NHÂN TÂM`, `CHA GIÀU CHA NGHÈO`, `NHÀ GIẢ KIM` |
| Iconic Original / Proper-Name Titles | **Keep iconic original title** | `DON QUIXOTE`, `FAUST`, `ANNA KARENINA`, `MADAME BOVARY`, `ATOMIC HABITS`, `DEEP WORK`, `SAPIENS` |

## 2. Mode-Matched Visual Balance (`STORY` vs `ANALYSIS`)
- **Mode 1 · `STORY` (`90/10`, 15–45 min):**
  - **~85–90% Cinematic Story Scenes:** Full-screen atmospheric environments with book characters (`literary_cast.js`) acting out the narrative continuously (walking, confronting, reacting, carrying key props).
  - **~10–15% Brand Host Presence:** Host appears cleanly in the Opening Hook, 2–4 brief atmospheric Act Transitions (5–10s), and the Closing Reflection beside the embossed hardcover book — never interrupting dramatic climax beats!
- **Mode 2 · `ANALYSIS` (`70/30`, 15–30 min):**
  - **~55–65% Host + Physical Metaphors / Editorial Book-Plates:** Host guides concepts beside tactile visual metaphors (gears, scales, maps, illustrated plates, cause-and-effect objects).
  - **~35–45% Illustrative Micro-Stories:** Brief animated vignettes bringing real-world examples from the book to life.

## 3. Living Cast, Ensemble Staging & Character Intro Cards (CRITICAL!)
- **First-Appearance Character Intro Plate (`drawCharacterIntroCard`):**
  - Whenever a **key character** makes their first important appearance in `STORY` mode, display a refined diegetic plaque (`Name` + concise 1-line `Role`, optional `Era/House` tag) cleanly to one side of the character for **2.5 – 3.5 seconds** (smooth fade-in/out).
  - NEVER cover the character's face or reuse the intro card once the audience already knows the character.
  - **Do NOT display Intro Cards for unnamed extras/crowds** — Intro Cards are strictly for named principal roles.
- **TRUE GROUP & SUPPORTING CAST STAGING (ZERO LAZY 1-PERSON SCENES!):**
  - **HARD BAN on "Bowling-Pin Blobs":** NEVER draw crude `circle + half-ellipse` black silhouettes to fake a crowd, barricade defenders, courtroom audience, or soldiers!
  - **Mandatory Multi-Character Ensemble for Group Scenes:** Whenever the narration describes a **group of friends, revolutionary rally, barricade battle, courtroom trial, factory floor, tavern, wedding, funeral, or market**, the frame **MUST stage 3–7 properly illustrated characters** — NEVER put 1 solitary actor alone in a scene about a group!
  - Use **`drawSupportingEnsemble`** from `literary_cast.js` (with built-in period roles: `student_rebel`, `student_rebel_alt`, `soldier_guard`, `factory_worker`, `townsperson_man`, `townsperson_woman`, `court_judge`, `tavern_patron` + custom book supporting roles) at varied depth scales (`0.60–0.85×`) and subtle `depthVeil` (`0.18–0.32`) behind the principal actors so the world feels truly alive while preserving clear visual focus on the leads!
  - **Single-Actor Staging** is ONLY permitted when the story beat is genuinely solitary (exile, confession, quiet bedroom reflection, solo journey, host monologue).

## 4. Non-Repetitive Location Backgrounds (12–18+ Unique Environments — ZERO Lazy Overlays!)
- **HARD BAN on "Fake Overlay Shortcuts":** NEVER paste flat unshaded Canvas polygons, grey `fillRect` brick stacks, or flat solid-color rectangle flags on top of a recycled street/room plate to pretend it is a different location (e.g., never paste grey rectangles onto a street image to fake a barricade or prison!).
- **Mandatory Location Diversity Quota:**
  - **15–22 min films:** Minimum **8–12 unique backgrounds** (at least 2–3 distinct locations per Act).
  - **22–45 min films:** Minimum **12–18 unique backgrounds** (at least **3–4 distinct locations per Act**).
  - Every iconic setting mentioned in the script (prison, factory, courtroom, forest, tavern, convent, garden, barricade, sewers, bridge, bedroom, cemetery, desert palace, etc.) **MUST have its own dedicated, authentic environment**. Never recycle the exact same background plate across >2 consecutive chapters unless the story stays in the exact same room.
- **Two Approved High-Craft Background Workflows (Choose Track A, Track B, or Clean Hybrid):**
  - **Track A · Bespoke AI Painterly Location Suite (`image-generator` / Nano Banana — RECOMMENDED):** Generate **12–18 cohesive 16:9 plates** locked to ONE unified style anchor (matching palette, brushwork, ink contour, and lighting mood) so every plot location is rich, hand-painted, and zero-artifact (with camera dolly/pan + live Canvas light halos/rain/snow/embers/leaves).
  - **Track B · Full 5-Layer Hand-Crafted HTML5 Canvas Worlds:** When building original procedural environments without AI plates, EVERY scene MUST implement all **5 depth layers with real shading, texture, and architectural geometry**:
    1. *Layer 1 (Sky & Atmosphere):* Multi-stop atmospheric sky gradient, layered clouds/moon/sunlight wash.
    2. *Layer 2 (Distant Horizon):* Detailed far silhouettes/skyline/mountains with aerial perspective haze.
    3. *Layer 3 (Midground Architecture/Nature):* Shaded arches, masonry, lit windows, branching trees, ironwork, wood paneling — never flat single-color boxes.
    4. *Layer 4 (Perspective Ground & Hero Set-Pieces):* Perspective cobblestones/planks/water reflections + finely shaded environmental props (barricade timber/wheels/draped cloth, courtroom oak benches, tavern hearth).
    5. *Layer 5 (Foreground Framing & Volumetric Depth):* Edge framing pillars/foliage/lanterns + volumetric light shafts + live weather/dust particles.
- **Signature Style Presets:**
  - **Style 1 · Chiaroscuro Oil & Candlelight** *(Hugo, Dostoevsky, Balzac, Goethe, Brontë, Dune night/palace)*: Prussian Night (`#121A2A`), Antique Candlelight Gold (`#E3A857`), Bordeaux Crimson (`#8C2430`), Parchment (`#EAE0CC`), Mahogany (`#2C1E16`).
  - **Style 3 · Ligne Claire & Atmospheric Watercolor** *(Cervantes, Dickens, Dumas, Flaubert, Austen, modern non-fiction)*: Warm Sepia Stone (`#C8B092`), Parisian Slate (`#49637A`), Sunset Amber (`#E59F52`), Deep Forest (`#2C4A3E`), Muted Crimson (`#A83A3A`).

## 5. Cinema-Grade Multi-Act Music Scoring & Subtle Voice-First Mixing
- **Music Must NEVER Compete With `Xuân Vĩnh`:**
  - Voice narration is king (`-14 LUFS`). Music bed MUST sit subtly underneath (**`bgm_gain` default `0.16`**, **`duck_db` default `-14.5 dB`** under speech, low-pass warmth carve `2.4–3.2 kHz` so vocal clarity stays razor-sharp, gently swelling only during silent beats and Act transitions).
- **Mandatory Per-Act Musical Diversity (Zero Monotonous 4-Bar Loops!):**
  - Every major Act in a 15–45 minute film **MUST have its own distinct musical theme or dedicated soundtrack piece** (minimum **4–5 distinct musical themes** across a 5-Act film).
  - **Preferred — Dedicated Per-Act Music Tracks (`music_track` + `music_offset`):** Generate or curate 1 rich instrumental piece per Act (e.g. via Gemini API music generation / Lyria or curated royalty-free orchestral/chamber tracks), and pass incremental `music_offset` across consecutive chapters inside that Act so the soundtrack flows continuously like a real movie!
  - **Offline Procedural Fallback (10 Multi-Movement Themes + `variation`):** When scoring offline with `ytb_book_cli.py mix`, assign distinct themes per Act from the 10 built-in moods (`chamber_strings`, `nocturne_piano`, `baroque_lute`, `tragic_elegy`, `pastoral_waltz`, `tension_ostinato`, `barricade_march`, `sacred_choir_pad`, `desert_odyssey`, `epic_finale`) AND vary `variation` (`0..7`) per chapter so harmony, voicing, and arpeggio cadence evolve organically.

## 6. Pacing, Zero Subtitles & Mandatory Visual QA Gate
- **Cut / Action Cadence:** Shift framing, camera focus, lighting beat, or character action every **3.0 – 5.0 seconds**.
- **Zero Subtitles:** Never draw bottom captions or karaoke bars. Only integrate diegetic physical text (Character Intro Plates, historical documents/passports, maps, embossed book covers, auto-sized historical plaques).
- **Mandatory Visual QA Gate (Before Act/Final Assembly):**
  - Zero JS/readcheck errors (`passed: true`, `issues: []`).
  - Zero primitive-block characters, zero bowling-pin crowd blobs, zero crude flat polygon/rectangle overlays on recycled backgrounds.
  - Every group/crowd scene contains **3–7 properly illustrated characters** (`drawLiteraryActor` + `drawSupportingEnsemble`).
  - Location diversity check passes (**12–18+ unique settings** across long-form films; no stale background recycling).
  - Refined `1.2–1.55px` ink contours; neck behind collar; smooth simplified lip-sync; gravity-locked props; zero prop duplication; auto-sized legible plaques/Intro Plates.
  - Audio mastered to `-14 LUFS / -1.5 dBTP` with **`Xuân Vĩnh` crystal clear above subtle, varied per-Act music** (`bgm_gain ~0.16`, `duck_db ~-14.5 dB`).
