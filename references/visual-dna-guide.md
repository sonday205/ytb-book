# Visual DNA Guide: 100% Hand-Inked Vintage Storybook Style

Built to reproduce the exact cohesive hand-drawn pen-and-ink craft, lively character expressions, and tactile book-page surface of classic 2D literary storytelling videos—without AI style drift or static cutouts.

## 1. Shared Hand-Inked Brush Grammar (`scripts/ink_engine.js`)

- **Organic Ink Outlines:** Never draw sterile ruler-straight digital rectangles. Trace contours with `inkLine`, `inkPoly`, `inkRect`, and `inkEllipse` (`#1A1512`, `3.8–4.5px` outer contour, `2.2–3.0px` interior details, deterministic slight hand wobble `0.9–1.4px`, round caps/joins).
- **Matte Gouache + Directional Cross-Hatching:** Every wall, coat, hill, cloud, tree trunk, and cheekbone uses a low-saturation matte fill + hard cel shadow block + fine parallel ink hatching (`drawInkHatching`) clipped inside the shadow region.
- **3 Signature Unifying Surface Passes (`drawCinematicGrade`):**
  - `horizontal`: Brushed horizontal woodgrain/etching lines (`alpha 0.10–0.13`) — social realism, outdoor journeys, warm interiors.
  - `diagonal_hatch`: Fine 45° diagonal pen-hatching over aged sepia paper — psychological introspection, moral dilemmas.
  - `torn_frame`: Subtle horizontal grain + jagged hand-torn dark proscenium top/bottom borders + twinkling 4-point star sparkles (`drawSparkles`) — nocturnal reflection and dreams.

## 2. Expressive Articulated Puppets (`scripts/puppet_actor.js`)

- **Proportions:** Classic `1:3.8` to `1:4.2` storybook paper-doll ratio (readable rounded head, stubby mitten hands, structured A-line coats/vests/cloaks/dresses with lapels, belts, scarves, satchels, and dark boots).
- **10 Live Facial Expressions + Auto-Blink + Synced Speech Mouth:**
  `neutral`, `happy`, `sad`, `weeping` (animated rolling tears), `shocked` (wide sclera + O-mouth), `angry` (slanted V-brows), `thoughtful`, `dizzy`, `wonder`, `peaceful`.
- **11 Articulated Poses (2-Segment Shoulder/Elbow Arms + Striding Legs):**
  `idle`, `speak_gesture`, `hold_head` (both elbows bent clutching temples), `sad_slump`, `shocked`, `hold_prop` (cradling hand-inked `book`, `staff`, `stones_urim`, `gold_chest`, `lantern`, `coin_pouch`), `arms_raised`, `point_up`, `hand_heart`, `walk` (true striding gait), `kneel`.

## 3. Rich Layered Scenery (Zero Empty Stages)

Every scene must compose 4 active depth layers so a 16:9 frame never feels hollow:
1. **Sky & Horizon:** Atmospheric muted gradient + hand-inked hatched clouds (`drawStorybookCloud`) + sun/moon glow or twinkling stars.
2. **Midground Architecture & Landmarks:** Framing buildings/arches/cliffs/pyramids left and right, glowing warm yellow rectangular/arched windows (`drawGlowingWindow`, `#F3C862`), wrought-iron streetlamps (`drawStreetLamp`).
3. **Perspective Stage Floor:** Converging hand-inked cobblestones (`drawCobblestoneFloor`), wooden planks, or sweeping hatched desert dunes.
4. **Living Environmental Props:** Grazing bobbing sheep (`drawGrazingSheep`), swaying gnarled trees (`drawGnarledTree`), sailing wooden ships (`drawSailingShip`), gliding birds, drifting dust/embers/sparkles.

## 4. Clean Full-Bleed Layouts (No Top Headlines, No Book Card — Bottom Karaoke Sub Only)

Keep the upper 84% of the frame 100% pure visual storytelling: **do NOT draw top headlines (`drawKineticHeadline` OFF by default), book cards (`drawBookCard` OFF), or third-party watermarks.** Render only clean, box-free progressive bottom karaoke subtitles (`drawKaraokeSubtitle`: 1 short line of 4–6 words at a time, `#FAF7F0` spoken words + `#F4C861` active word, bold 800 sans-serif with crisp dark outline/shadow over a gentle bottom fade).

| Element | `16:9` YouTube (Default) | `9:16` Shorts/TikTok |
| :--- | :--- | :--- |
| **Top Zone** | **100% Clean Art** (sky, clouds, architecture, sunbursts—zero text clutter) | **100% Clean Art** (zero text clutter) |
| **Stage & Characters** | Full clean canvas (`baseY=84.5%`, `actorHeight=56%`); cut freely between `wide`, `medium`, and dramatic face `closeup` | `baseY=80%`, `actorHeight=44%` |
| **Character Name Badge** | Shown cleanly near feet (`y=86.5%`) for 2.5–3.5s on first appearance | Near feet (`y=82.5%`) |
| **Bottom Karaoke Subtitles** | **ON** (`y=93.2%`, `fontSize=4.6% H`, box-free progressive 5–6 word line: white `#FAF7F0` + active gold `#F4C861`) | **ON** (`y=88.5%`, `fontSize=5.6% W`, box-free progressive line) |
