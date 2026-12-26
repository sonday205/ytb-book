# Script Craft, Pacing, SFX & Audio Discipline

All cadence, speech-rate, pause, and loudness targets below are calibrated directly from reference Vietnamese literary animation videos.

## 1. Two Automatic Modes

- **`STORY` (90/10)** — Novels, classics, historical epics, short stories:
  - 90% continuous narrative momentum (never stop mid-plot for textbook lectures).
  - 10% distilled thematic resonance at turning points and the closing 30–90 seconds.
- **`ANALYSIS` (70/30)** — Non-fiction, psychology, finance, habits, philosophy:
  - 70% clear mental models illustrated with visual metaphors (`drawBalanceScale`, `drawThoughtBubble`, `drawShatterCracks`, `drawCalendarCard`).
  - 30% concrete human vignettes starring 1–2 recurring paper-doll characters.

## 2. Calibrated Vietnamese Runtime & Beat Cadence

Vietnamese counts each monosyllable as one word, so real narration speed is significantly higher than English WPM (`155 wpm` causes 30–40% runtime shortfall):

| Format | Target Length | Speaking Pace (Vietnamese) | Word Count Target | Visual Beats | Scene Cuts |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Shorts / TikTok (9:16)** | 2.5 – 5.0 min | `240 – 275 wpm` | 650 – 1,300 words | Every `1.6 – 2.2s` | Every `4.2 – 5.0s` |
| **Compact YouTube (16:9)** | 10 – 15 min | `200 – 230 wpm` | 2,100 – 3,300 words | Every `1.8 – 2.5s` | Every `4.5 – 5.5s` |
| **Full YouTube Film (16:9)** | 20 – 35 min | `200 – 225 wpm` | 4,100 – 7,600 words | Every `2.0 – 2.8s` | Every `4.5 – 6.0s` |

- **Two-Layer Pacing Rule:**
  1. **Scene Cut (`4.4–5.0s`):** Change background plate or dramatic framing. Use `0.30–0.45s` `crossfade` transitions on **60–75%** of cuts and crisp hard cuts on shocking/ironic turns.
  2. **Visual Beat (`1.6–2.3s`):** Within each scene, trigger at least one micro-event every clause: pose/expression swap, top kinetic headline change, eyebrow kicker update, symbolic icon pop-in, subtle camera zoom step (`1.0x → 1.18x`), or beat SFX.

## 3. Opening Hook Formula (First 10 Seconds)

Open immediately with a concrete moral paradox, sharp contrast, or personal dilemma — never a cliché introduction:
- Good: *"Chỉ vì ăn cắp một ổ bánh mì để nuôi bảy đứa cháu đang đói, một người đàn ông đã phải trả giá bằng mười chín năm tù khổ sai."*
- Good: *"Nếu một người hoàn toàn tốt bụng, ngây thơ, không biết nói dối bước vào xã hội hiện đại ngày nay, bạn nghĩ người ta sẽ yêu quý anh ta, hay sẽ xé nát anh ta?"*
- Avoid: *"Trong dòng chảy bất tận của văn học nhân loại..."*, *"Một kiệt tác vượt thời gian..."*

## 4. Vietnamese TTS, Pauses & Pronunciation (`VieNeu-TTS v3 Turbo`)

- **Mandatory `pronunciation_map`:** Map every foreign proper noun, city, or title to natural Vietnamese phonetics inside `cast.json` or `script.json` (e.g., `"Jean Valjean": "Giăng Van-giăng"`, `"Javert": "Gia-ve"`, `"Victor Hugo": "Vích-to Huy-gô"`, `"Dostoevsky": "Đốt-xtôi-ép-xki"`). Headlines, name badges, and subtitles always keep original spelling.
- **Tight Pause Rhythm:** Keep active narration around `68%–73%` of total duration. Set standard clause `gap_after: 0.32–0.40s` and dramatic turning-point pauses to `0.55–0.75s`. Avoid dead air > `1.0s` except at Act endings.
- **Numbers & Symbols:** Spell key spoken numbers in Vietnamese words inside `text` (*"mười chín năm"*, *"thế kỷ mười chín"*) while keeping crisp digits (`"19 năm"`) in on-screen `headline`.

## 5. Audio Mix, Ducking & SFX Density

Calibrated directly from `ebur128` and RMS envelope measurements of the 3 reference videos:
- **Loudness Target:** **`-14.5 LUFS`**, LRA `2–4 LU`, True Peak **`-1.5 dBTP`** (`48kHz stereo WAV`).
- **Voice-to-BGM Ratio:** Keep chamber BGM warmly prominent underneath storytelling — music bed sits at **`-7.5 dB`** relative to voice during pauses (`--bgm-bed-db -7.5`) and ducks smoothly **`-4.5 dB`** under speech (`--duck-db -4.5`), swelling naturally between clauses while preserving crystal-clear Vietnamese narration.
- **SFX Cadence (~1 SFX every 5–7s / 8–12 per minute):** Tag key beats in `script.json` with `stage_cue.sfx` supported natively by `scripts/post_pipeline.py mix`:
  - `pop` / `badge`: name card, icon, or thought bubble entry
  - `whoosh` / `slide`: scene transitions and camera swoops
  - `bars` / `clank`: prison, chains, judgment, authority
  - `shatter` / `crack`: glass breaking, worldview collapsing, heartbreak
  - `slam` / `door` / `boom`: closed doors, rejection stamp `X`, shocking reveal
  - `chime` / `sparkle`: book reveal, kindness, redemption, hope
  - `paper` / `calendar`: letter card, passport, time skip
