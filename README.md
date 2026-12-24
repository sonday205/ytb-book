# `ytb-book` (v3) — Vietnamese Animated Book Storytelling & Analysis Studio Skill

Skill chuẩn hóa quy trình sản xuất phim hoạt hình kể chuyện & phân tích sách tiếng Việt **1080p @ 30fps** (từ hook 30s đến phim dài linh hoạt **15–45 phút**) cho Antigravity / Gemini CLI.

## Tính năng cốt lõi (v3)
- **Tự động phân loại 2 chế độ:**
  - **`STORY` (90/10):** Tiểu thuyết, văn học kinh điển, sử thi, khoa học viễn tưởng (*Những Người Khốn Khổ, Don Quixote, Xứ Cát / Dune...*) — 90% kể trọn mạch truyện liền mạch + 10% lắng đọng cảm xúc.
  - **`ANALYSIS` (70/30):** Sách kỹ năng, tài chính, tâm lý, triết học (*Atomic Habits, Cha Giàu Cha Nghèo...*) — 70% giải mã tư duy/mô hình + 30% câu chuyện minh họa.
- **Giọng đọc mặc định `Xuân Vĩnh` (VieNeu-TTS v3 Turbo)** kèm xuất tự động `mouth_open_30fps` mượt (không giật cằm).
- **Nhạc nền tinh tế theo từng Hồi lớn (`scripts/ytb_book_cli.py`):**
  - Mức nền nhẹ mặc định (`bgm_gain=0.16`, sidechain `duck_db=-14.5 dB`, low-pass speech pocket) bảo đảm giọng đọc luôn rõ nét ở `-14 LUFS`.
  - Hỗ trợ nạp track nhạc riêng từng Hồi (`music_track` + `music_offset` nối mạch) hoặc 10 chủ đề cổ điển đa tiết tấu có `variation`.
- **Dàn nhân vật chính & nhân vật phụ HTML5 Canvas (`scripts/literary_cast.js`):**
  - 14 vai diễn chính + 8 mẫu nhân vật phụ tái sử dụng (`student_rebel`, `soldier_guard`, `factory_worker`, `townsperson_man/woman`, `court_judge`, `tavern_patron`) cùng hàm `drawSupportingEnsemble` cho cảnh đông người (cấm bóng "chai bowling").
  - Thẻ giới thiệu nhân vật chính (`drawCharacterIntroCard`) ở lần xuất hiện đầu tiên.
- **Định mức bối cảnh độc lập (12–18 bối cảnh/phim dài):** Tạo bộ tranh nền AI đồng nhất phong cách hoặc dựng đủ 5 lớp Canvas có đổ bóng thật — cấm dán khối phẳng đè lên nền cũ.
- **An toàn RAM cho máy desktop:** Render tuần tự/1–2 worker (`nice -n 15`) và ghép lossless concat `<50 MB RAM` (`--xfade 0`) hoặc chunked 3-clip `--threads 4`.

## Cấu trúc thư mục
```text
ytb-book/
├── SKILL.md                     # Quy chuẩn & workflow 5 bước chính
├── references/
│   ├── script-craft.md          # Kịch bản 2 chế độ, Phiếu Duyệt 60 Giây, kiểm duyệt 2 vòng
│   ├── director-rules.md        # Luật đạo diễn, định mức bối cảnh, âm nhạc, ensemble, Visual QA
│   └── brand-mascot.md          # Quy chuẩn nhân vật chính, nhân vật phụ & Thẻ Giới Thiệu
└── scripts/
    ├── ytb_book_cli.py          # CLI: tts (Xuân Vĩnh + 30fps lip-sync), mix (-14 LUFS), assemble (lossless/low-RAM)
    ├── literary_cast.js         # Engine nhân vật HTML5 Canvas + drawSupportingEnsemble + drawCharacterIntroCard
    └── mascot.js                # Legacy reference (đã thay thế bằng literary_cast.js)
```

## Cài đặt & Cập nhật
```bash
# Cài đặt vào thư mục skill local
git clone https://github.com/sonday205/ytb-book.git ~/.gemini/config/skills/ytb-book

# Kéo bản cập nhật mới nhất sau này
cd ~/.gemini/config/skills/ytb-book && git pull origin main
```
