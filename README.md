# `ytb-book` (v4.6) — Multi-Genre Vietnamese Animated Book Storytelling & Analysis Studio Skill (Local + Colab A100)

Skill chuẩn hóa quy trình sản xuất phim hoạt hình kể chuyện & phân tích sách tiếng Việt **1080p @ 30fps** (từ hook 30s / Shorts 9:16 đến phim dài linh hoạt **15–45 phút 16:9**) cho **mọi thể loại sách**.

## Nguyên tắc v4.5: mỗi cuốn sách là một dự án độc lập
- Skill **không đi kèm dàn nhân vật, mascot hay helper riêng của bất kỳ cuốn sách nào**. Skill chỉ chứa engine chung (`actor_engine.js`, `sprite_actor.js`, `scene_kit.js`, `literary_cast.js`), 16 archetype chung, schema/mẫu và CLI.
- Tạo dự án mới bằng `ytb_book_cli.py init --slug <ten_sach>`. Lệnh này tạo thư mục dự án chứa:
  - bản sao engine (đóng băng theo dự án, gồm cả `sprite_actor.js`, update skill không làm hỏng dự án cũ),
  - `assets/sprites/` sẵn sàng cho ảnh pose đã cắt,
  - `cast.json` **rỗng** để thiết kế dàn nhân vật mới cho riêng cuốn sách (`renderMode`: `sprite` / `canvas` / `hybrid`),
  - `project_kit.js` (stub) cho mascot/host, bìa sách 3D, sơ đồ, world helper riêng của dự án.

## Có gì mới ở v4.6 (Tăng tốc Google Colab A100/L4 qua `colab` CLI)
- **Lệnh `ytb_book_cli.py colab` + `scripts/colab_a100_worker.py`:** Tự động đóng gói dữ liệu, cấp máy **Colab A100** (có fallback `L4` nếu A100 tạm 503), chạy gộp **4 công đoạn nặng VRAM trong 1 lần bật máy**, tải kết quả về dự án và **tự động `colab stop`** ngay khi xong để tiết kiệm Compute Units:
  1. `tts`: Batch **VieNeu-TTS v3 Turbo** trên PyTorch CUDA (nạp model đúng 1 lần cho cả 40–60 chương, nhanh hơn CPU ONNX 10×–25×).
  2. `images`: Sinh hàng loạt **12–18 nền + Sprite Sheet 12 pose** bằng FLUX.1 / SDXL (`bfloat16`) theo `assets/a100_images.json`.
  3. `music`: Sinh **4–5 bản nhạc nền theo Hồi** 48kHz stereo WAV bằng MusicGen-Stereo-Large theo `assets/a100_music.json`.
  4. `i2v`: Sinh **clip AI video động** (LTX-Video) cho hook 30s hoặc cao trào theo `assets/a100_i2v.json`.
- **Tài liệu mới:** `references/colab-a100-pipeline.md` + 3 file mẫu `templates/a100_{images,music,i2v}.example.json`. (Giữ `slice-sheet`, `mix`, `qa`, `assemble` tại local vì A100 không có NVENC.)

## Có gì mới ở v4.5 (Hybrid Sprite 2.5D)
- **`scripts/sprite_actor.js`:** Nhân vật Hybrid Sprite 2.5D (8–12 pose) với crossfade đàn hồi `0.22s`, nhịp thở/nảy theo giọng đọc, bước đi 2 khung `walk_a`/`walk_b`, **silhouette-locked `ambientTint` + directional `rimColor`**, và tự động fallback sang `actor_engine.js`.
- **`ytb_book_cli.py slice-sheet`:** Hỗ trợ cả `--mode grid` và `--mode auto` (connected-component tránh cắt tay/đạo cụ lấn ô), flood-fill tách nền giữ nguyên nét mực & vùng trắng bên trong, chuẩn hóa chiều cao, căn trục gót chân (`anchorY = 0.98`), xuất `manifest.json` và `preview_contact_sheet.png`.
- **`scripts/scene_kit.js`:** Thêm hiệu ứng storybook (`drawWaterReflections`, `drawSunburstRays`, `drawThoughtBubble`, `drawFloatingIcon`) và `drawPaperGrainOverlay` nhanh (cache `CanvasPattern`, `source-over`).
- **Tài liệu mới:** `references/storybook-sprite-pipeline.md` (prompt khóa nét mực 12 tư thế + nền đồng bộ) và định tuyến nền theo mode (`STORY` → AI 2D + parallax 2.5D; `ANALYSIS` → Canvas 5 lớp) trong `director-rules.md`.

## Cấu trúc thư mục
```text
ytb-book/
├── SKILL.md
├── README.md
├── references/
│   ├── colab-a100-pipeline.md        # [MỚI v4.6] Định tuyến A100 vs L4 vs Local & workflow 4 tác vụ GPU
│   ├── storybook-sprite-pipeline.md  # Quy trình Hybrid Sprite 12 pose, prompt khóa nét mực & slice-sheet
│   ├── script-craft.md               # Kịch bản 2 chế độ, Phiếu Duyệt 60s, pronunciation_map & stage_cue, blacklist văn AI
│   ├── director-rules.md             # Định tuyến nền theo mode, 3 cỡ cảnh, pose, ánh sáng, nhạc theo Hồi, chống OOM, QA
│   └── character-system.md           # actor_engine.js, cast.json, 16 archetype, 17 pose, 7 lighting, project_kit.js
├── templates/
│   ├── cast.schema.json              # Hỗ trợ storybook_gouache, renderMode & spriteManifest
│   ├── cast.example.json             # Mẫu định dạng (placeholder chung, không phải nhân vật có sẵn)
│   ├── script.example.json
│   ├── cues.example.json
│   ├── a100_images.example.json      # [MỚI v4.6] Mẫu batch 12–18 nền + sprite sheet FLUX/SDXL
│   ├── a100_music.example.json       # [MỚI v4.6] Mẫu sinh nhạc theo Hồi MusicGen
│   └── a100_i2v.example.json         # [MỚI v4.6] Mẫu sinh clip động I2V LTX-Video
└── scripts/
    ├── colab_a100_worker.py          # [MỚI v4.6] Worker chạy từ xa trên Colab A100 (tts/images/music/i2v)
    ├── sprite_actor.js               # Hybrid Sprite 2.5D (crossfade 0.22s, tint/rim, walk physics)
    ├── actor_engine.js
    ├── literary_cast.js              # Wrapper re-export actor_engine.js
    ├── scene_kit.js
    └── ytb_book_cli.py               # init · colab · slice-sheet · tts · mix · qa · assemble
```

## Lưu ý tương thích
- Các dự án cũ (v3/v4) dùng bản sao engine riêng nên vẫn chạy bình thường.
- Cần cài `pillow` (có sẵn trong `.venv`) để dùng `slice-sheet`.
