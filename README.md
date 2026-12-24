# `ytb-book` (v4) — Multi-Genre Vietnamese Animated Book Storytelling & Analysis Studio Skill

Skill chuẩn hóa quy trình sản xuất phim hoạt hình kể chuyện & phân tích sách tiếng Việt **1080p @ 30fps** (từ hook 30s đến phim dài linh hoạt **15–45 phút**) cho **mọi thể loại sách**.

## Nguyên tắc v4: mỗi cuốn sách là một dự án độc lập
- Skill **không đi kèm dàn nhân vật, mascot hay helper riêng của bất kỳ cuốn sách nào**. Skill chỉ chứa engine chung (`actor_engine.js`, `scene_kit.js`, `literary_cast.js`), 16 archetype chung, schema/mẫu và CLI.
- Tạo dự án mới bằng `ytb_book_cli.py init --slug <ten_sach>`. Lệnh này tạo thư mục dự án chứa:
  - bản sao engine (đóng băng theo dự án, update skill không làm hỏng dự án cũ),
  - `cast.json` **rỗng** để thiết kế dàn nhân vật mới cho riêng cuốn sách,
  - `project_kit.js` (stub) cho mascot/host, bìa sách 3D, sơ đồ, world helper riêng của dự án.

## Có gì mới ở v4
- **Nhân vật data-driven:** `actor_engine.js` + `cast.json` (`extends` từ 16 archetype), 13 kiểu trang phục.
- **17 `POSE_PRESETS`** (hết lỗi "tay zombie") + **7 `LIGHTING_PRESETS`** (màu môi trường, rim light, bóng tiếp xúc 2 lớp).
- **`scene_kit.js`:** camera 3 cỡ cảnh (wide/medium/closeup), hạt khí quyển (embers/smoke/rain/dust/snow), vignette.
- **CLI:** `init` (scaffold dự án), `tts --glossary` (pronunciation_map), `mix --sfx-dir` (Foley thật + ambience), `qa` (phiên âm, khớp lời–cảnh kể cả `stage_cue`, góc tay, dàn hàng ngang, camera, ánh sáng, vai chưa khai báo trong cast), `assemble`.
- Engine cảnh báo `console.warn` khi gặp vai chưa đăng ký hoặc `extends` sai, thay vì lặng lẽ thay bằng `scholar_host`.

## Cấu trúc thư mục
```text
ytb-book/
├── SKILL.md
├── README.md
├── references/
│   ├── script-craft.md       # Kịch bản 2 chế độ, Phiếu Duyệt 60s, pronunciation_map & stage_cue, blacklist văn AI
│   ├── director-rules.md     # 3 cỡ cảnh, pose, ánh sáng, nhạc theo Hồi, render chống OOM, cổng QA, cô lập dự án
│   └── character-system.md   # actor_engine.js, cast.json, 16 archetype, 17 pose, 7 lighting, project_kit.js
├── templates/
│   ├── cast.schema.json
│   ├── cast.example.json     # Mẫu định dạng (placeholder chung, không phải nhân vật có sẵn)
│   ├── script.example.json
│   └── cues.example.json
└── scripts/
    ├── actor_engine.js
    ├── literary_cast.js      # Wrapper re-export actor_engine.js
    ├── scene_kit.js
    └── ytb_book_cli.py       # init · tts · mix · qa · assemble
```

## Lưu ý tương thích
- Các dự án cũ (v3) dùng bản sao `literary_cast.js` / `mascot.js` riêng nên vẫn chạy bình thường.
- Nếu muốn chuyển một cảnh v3 sang engine v4: chép engine vào dự án (`init --force`), khai báo các vai cũ trong `cast.json`, gọi `registerCast(...)`, đổi `frontArm/backArm` thô sang `pose`, thêm `lighting`.
