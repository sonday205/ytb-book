---
name: ytb-book
description: >-
  End-to-end Vietnamese YouTube animated book-storytelling & deep-analysis video studio
  (30s hooks up to flexible 15–45 minute long-form films). Automatically adapts between
  two modes based on the book: STORY mode (90% immersive full-story narration + 10%
  subtle emotional/thematic resonance for novels, epics & sci-fi like Les Misérables,
  Don Quixote, Dune) and ANALYSIS mode (70% concept/framework breakdown + 30% stories
  for non-fiction/self-help like Atomic Habits, Rich Dad Poor Dad). Combines rich,
  non-repetitive location-specific backgrounds (12–18+ bespoke painterly plates OR true
  5-layer hand-crafted Canvas worlds — zero lazy polygon overlays), Artisan HTML5 Canvas
  principal & supporting ensemble characters (`literary_cast.js` + `drawSupportingEnsemble`,
  first-appearance Character Intro Plates, smooth 30fps lip-sync, zero bowling-pin blobs),
  VieNeu-TTS v3 Turbo narration ("Xuân Vĩnh" by default), subtle cinema-ducked multi-Act
  soundtracks (external per-Act tracks with continuous offset OR 10 evolving classical
  themes at -14 LUFS), low-RAM desktop-safe chapter rendering & lossless FFmpeg concat,
  and mandatory visual QA.
---

# `ytb-book` v3 — Vietnamese Animated Book Storytelling & Analysis Studio

Produce broadcast-grade **1080p @ 30fps H.264 MP4** Vietnamese animated book videos (from 30s hooks to **flexible 15–45 minute long-form films** matched to each book's scope) with **zero subtitles**, **artisan HTML5 Canvas principal + supporting ensemble characters**, **rich non-repetitive location-specific backgrounds**, and **subtle voice-first multi-Act mastered audio (`-14 LUFS`)**.

## Dependencies
- **`explainer-video` skill** (`/home/sonnh/.gemini/config/plugins/explainer-video`): Deterministic HTML5 Canvas stage (`ExplainerStage`, `motion.js`), automated QA (`core/render/readcheck.mjs`), and headless 1080p MP4 renderer (`core/render/render-video.mjs`).
- **VieNeu-TTS v3 Turbo (`vieneu`)**: Local Vietnamese + European proper-name 48kHz TTS (`/home/sonnh/Documents/test_iq/.venv/bin/python`, `vieneu`, `soundfile`, `scipy`, `numpy`).
- **Optional Per-Act Music & Painterly Location Generators**: `image-generator` (Nano Banana) for cohesive 12–18 plate location suites; `gemini-api-cli` / Lyria (or curated CC0 orchestral tracks) for rich per-Act soundtracks.
- **FFmpeg & FFprobe**: `-14 LUFS` EBU R128 loudness mastering, keyframe visual QA extraction, and zero-RAM lossless concat assembly.

## Non-Negotiable Creative & Craft Rules
Read [references/script-craft.md](./references/script-craft.md), [references/director-rules.md](./references/director-rules.md), and [references/brand-mascot.md](./references/brand-mascot.md) before writing scripts or authoring scenes:

1. **Automatic 2-Mode Book Classification (`STORY` vs `ANALYSIS`) & Flexible Runtime (15–45 Min)**:
   - **Mode 1 · `STORY` (`90/10`)** — *Novels, European classics, epics, sci-fi, mysteries* (*Những Người Khốn Khổ, Don Quixote, Xứ Cát / Dune, Bá Tước Monte Cristo, Tội Ác & Trừng Phạt, Nhà Giả Kim*): **90% immersive, continuous full-story narration** from opening to ending + **10% subtle emotional/thematic depth** woven into climax beats and a 1–2 min closing resonance.
   - **Mode 2 · `ANALYSIS` (`70/30`)** — *Non-fiction, habits, finance, psychology, philosophy, history* (*Atomic Habits, Cha Giàu Cha Nghèo, Đắc Nhân Tâm, Tâm Lý Học Về Tiền, Sapiens*): **70% structured idea/model/lesson breakdown** + **30% concrete illustrative stories**.
   - **Flexible Length (`15 – 45 minutes`)**: *15–22m* for concise books/novellas; *22–32m* for standard novels; *32–45m* for grand multi-arc epics.
2. **Hands-Off Script Pipeline ("Phiếu Duyệt 60 Giây" + 2-Pass Automated Editorial QA)**:
   - Present a **15-line Executive Blueprint** first (Mode, Runtime 15–45m, Tone Preset, Character Intro roster, Background Location List, Per-Act Music Plan, 5-line Act Map, and verbatim 30s Hook + optional 30s `Xuân Vĩnh` audio sample).
   - Once approved, execute Pass-2 Editorial Audit (factual fidelity, zero AI clichés, Open Loops every 2.5–3.5m, natural spoken cadence for `Xuân Vĩnh`).
3. **Default Voice (`Xuân Vĩnh`) + Smooth 30fps Lip-Sync**:
   - Use VieNeu-TTS v3 Turbo preset **`Xuân Vĩnh`** (`Nam · Bắc · Phong cách tự nhiên`) by default.
   - `ytb_book_cli.py tts` exports smoothed `mouth_open_30fps` in `voice_timeline.json` (zero frame-to-frame jaw chatter).
4. **Artisan Principal & Supporting Ensemble Characters (`scripts/literary_cast.js`)**:
   - NEVER use crude geometric blocks OR **bowling-pin (`circle + half-ellipse`) crowd silhouettes**!
   - Use `drawLiteraryActor`, `blendMood`, `drawSupportingEnsemble`, and `drawCharacterIntroCard` from `scripts/literary_cast.js`.
   - **True Group & Supporting Cast Rule:** Whenever a scene depicts a group, circle of friends, barricade, battle, courtroom, factory, tavern, wedding, or town square, **ALWAYS stage 3–7 properly illustrated characters** (leads + `drawSupportingEnsemble` supporting cast at depth scales `0.60–0.85×` with subtle `depthVeil`). Only use 1 solitary actor when the story beat is genuinely solitary!
   - **First-Appearance Character Intro Plate (`drawCharacterIntroCard`):** Show concise diegetic name/role plaques (~2.5–3.5s) ONLY for **named principal characters** on their first appearance — never pop up name cards for unnamed supporting actors/crowds.
5. **Rich, Non-Repetitive Location Backgrounds (12–18+ Unique Settings · Zero Lazy Overlays!)**:
   - **HARD BAN:** NEVER slap flat unshaded Canvas polygons, grey `fillRect` brick stacks, or solid rectangle flags onto a recycled plate to fake another location!
   - **Location Diversity Quota:** Plan **12–18 unique location backgrounds** for 20–45m films (8–12 for 15–22m; **minimum 3–4 distinct settings per Act**; never repeat the exact same background plate across >2 consecutive chapters unless the plot stays in that room).
   - **Two Approved Workflows:**
     - **Track A (Recommended) · Bespoke AI Painterly Location Suite:** Generate 12–18 cohesive 16:9 plates via `image-generator` (locked to one unified style prompt: **Style 1 · Chiaroscuro Oil** or **Style 3 · Ligne Claire Watercolor**) so every major location (courtroom, tavern, barricade, forest, convent, sewers, palace, etc.) is richly painted and authentic.
     - **Track B · Full 5-Layer Hand-Crafted Canvas Architecture:** If drawing procedural worlds, build all **5 depth layers** (sky/atmosphere → distant horizon haze → shaded midground architecture/foliage → perspective textured ground & shaded hero props → foreground framing + volumetric light & weather particles).
   - **Zero Subtitles:** Diegetic typography only (Character Intro Plates, auto-sized historical plaques, documents, maps, embossed book covers).
6. **Subtle Cinema-Ducked Multi-Act Soundtrack (`-14 LUFS`)**:
   - **Voice-First Mixing:** Keep music softly tucked underneath `Xuân Vĩnh` (`bgm_gain` default **`0.16`**, sidechain **`duck_db=-14.5 dB`** under active speech, warm low-pass speech pocket `2.4–3.2 kHz`) so music enhances emotion without ever competing with narration!
   - **Per-Act Musical Variety (Minimum 4–5 Distinct Tracks/Themes per Film):**
     - **Preferred:** Generate or curate **1 rich instrumental track per major Act** (e.g. via Gemini API / Lyria or CC0 orchestral/chamber music) and pass `music_track` + incremental `music_offset` in each chapter's `cues.json` so music evolves seamlessly across the Act instead of restarting every 40s!
     - **Offline Procedural Fallback:** Choose distinct Act moods from the **10 built-in evolving themes** (`chamber_strings`, `nocturne_piano`, `baroque_lute`, `tragic_elegy`, `pastoral_waltz`, `tension_ostinato`, `barricade_march`, `sacred_choir_pad`, `desert_odyssey`, `epic_finale`) AND vary `variation` (`0..7`) per chapter.

## 5-Step Production Workflow (Per Chapter)

### Step 1 · Classify Book, Present 60s Blueprint (With Location & Music Plan) & Draft Chapters
Confirm the **60-Second Executive Blueprint** (Mode, Runtime 15–45m, Tone, Character Intro Roster, **12–18 Location List**, **Per-Act Music Plan**, Act Map, 30s Hook), then draft 30–45s modular chapters and run Pass-2 Editorial QA.
Save each chapter's narration as `chapters/chXX/script.json`:
```json
{
  "voice": "Xuân Vĩnh",
  "lead_silence": 0.50,
  "segments": [
    {"key": "s1", "text": "Mười chín năm khổ sai… chỉ vì một ổ bánh mì ăn trộm cho đàn cháu đang chết đói.", "gap_after": 0.45}
  ]
}
```

### Step 2 · Audio-First TTS (`Xuân Vĩnh`) + Smooth 30fps Lip-Sync Export
```bash
PY=/home/sonnh/Documents/test_iq/.venv/bin/python
SKILL=/home/sonnh/.gemini/config/skills/ytb-book

"$PY" "$SKILL/scripts/ytb_book_cli.py" tts \
  --script chapters/chXX/script.json \
  --out-dir chapters/chXX/audio
```

### Step 3 · Master Subtle Multi-Act Score & Atmospheric Foley (`-14 LUFS`)
Create `chapters/chXX/audio/cues.json` with either an external per-Act track (`music_track` + continuous `music_offset`) OR one of the 10 procedural moods + chapter `variation` (`bgm_gain` default `0.16`, `duck_db` default `-14.5`):
```json
{
  "duration": 42.5,
  "music_track": "assets/music/act4_barricade_strings.wav",
  "music_offset": 126.0,
  "mood": "barricade_march",
  "variation": 3,
  "bgm_gain": 0.16,
  "duck_db": -14.5,
  "ambience": "evening_rain",
  "sfx": [{"t": 1.2, "type": "church_bell", "gain": 0.45}]
}
```
```bash
"$PY" "$SKILL/scripts/ytb_book_cli.py" mix \
  --cues chapters/chXX/audio/cues.json \
  --voice chapters/chXX/audio/voice_vi.wav \
  --out chapters/chXX/audio/final_mix.wav
```

### Step 4 · Build Location Assets + Ensemble HTML5 Chapters, Automated QA & Low-RAM Render
1. Prepare the full **12–18 location background suite** (`assets/` painterly plates OR full 5-layer hand-crafted Canvas `world.js` — zero lazy overlays!).
2. Copy `scripts/literary_cast.js` into project root; stage principal actors (`drawLiteraryActor`) AND supporting groups (`drawSupportingEnsemble`) in every group/crowd scene.
3. Validate with `readcheck.mjs`, render with **`concurrency=1` (or max `2` on ≥16 GB RAM desktops) + `nice -n 15`** (NEVER overlap Chromium rendering with FFmpeg assembly to prevent desktop OOM/freezes):
```bash
EXPLAINER=/home/sonnh/.gemini/config/plugins/explainer-video
node "$EXPLAINER/core/render/readcheck.mjs" chXX.html --aspect 16:9 --samples 6
nice -n 15 node "$EXPLAINER/core/render/render-video.mjs" chXX.html \
  --aspect 16:9 --fps 30 --duration <DURATION> \
  --audio chapters/chXX/audio/final_mix.wav \
  --out chapters/chXX/chapter.mp4
```
**Mandatory Visual QA Gate**: Extract PNG keyframe grids per Act via `ffmpeg` and verify:
- Zero primitive-block actors, **zero bowling-pin crowd blobs**, **zero flat unshaded polygon/brick overlays** on recycled plates.
- Authentic **3–7 character ensembles** in every group/battle/courtroom/tavern/wedding scene.
- High location diversity (**12–18+ unique settings** across long-form films).
- Neck-behind-collar layering, fine `1.2–1.55px` ink, smooth simplified lip-sync, gravity-locked props, zero prop duplication, auto-sized legible Intro Cards/plaques.

### Step 5 · Assemble Full-Length Film (15–45 Min) & Final Stream Verification
Assemble verified chapters sequentially using **lossless zero-RAM concat (`--xfade 0`, <50 MB RAM, finishes in seconds with zero re-encode loss)** — or optional RAM-safe 3-input chunked crossfade (`--xfade 0.35 --threads 4`):
```bash
"$PY" "$SKILL/scripts/ytb_book_cli.py" assemble \
  --chapters chapters/ch01/chapter.mp4 chapters/ch02/chapter.mp4 ... \
  --xfade 0 \
  --out out/full_book_film.mp4
```
Verify final `1920x1080`, `30fps`, `48kHz stereo`, EBU R128 loudness (`-14 LUFS`, voice clearly dominating subtle music), and inspect keyframes across Act boundaries.
