# `ytb-book` v4 — Cẩm nang Kịch bản 2 Chế độ (`STORY` 90/10 & `ANALYSIS` 70/30 · Linh hoạt 15–45 Phút)

Thiết kế để chủ kênh **không cần đọc hay sửa tay 3.000–7.000 từ kịch bản thô**, đồng thời đảm bảo trung thành nguyên tác, phát âm tên riêng chuẩn tự nhiên cho giọng `Xuân Vĩnh`, khớp chặt lời thoại với diễn xuất hình ảnh, và giữ chân người xem suốt **15–45 phút**.

## 1. Tự động Phân loại Chế độ & Thời lượng từ Tên Tác phẩm

### Mode 1 · `STORY` (`90% Kể trọn câu chuyện / 10% Chạm chiều sâu`)
- **Áp dụng:** Tiểu thuyết kinh điển, sử thi, khoa học viễn tưởng, trinh thám (*Những Người Khốn Khổ, Don Quixote, Xứ Cát / Dune, Bá Tước Monte Cristo, Tội Ác & Trừng Phạt, Nhà Giả Kim...*).
- **Nguyên tắc 90/10:** 90% kể liền mạch như phim điện ảnh (không cắt ngang để giảng bài dài); 10% lắng đọng 1–2 câu đắt tại cao trào và 1–2 phút dư âm cuối phim.
- **Thẻ Giới Thiệu (`[INTRO: ...]`):** Chỉ gắn ở lần xuất hiện đầu tiên của nhân vật chính (trùng khớp `displayName`/`introRole` trong `cast.json`).

### Mode 2 · `ANALYSIS` (`70% Giải mã Tư duy & Mô hình / 30% Câu chuyện Minh họa`)
- **Áp dụng:** Sách kỹ năng, thói quen, tài chính, tâm lý, triết học, lịch sử (*Atomic Habits, Cha Giàu Cha Nghèo, Đắc Nhân Tâm, Tâm Lý Học Về Tiền, Sapiens...*).
- **Nguyên tắc 70/30:** 70% bóc tách mô hình/nguyên lý bằng ẩn dụ trực quan; 30% tiểu phẩm minh họa đời thực.

| Nhóm tác phẩm | Thời lượng đề xuất | Số chương (35–45s) | Khối lượng chữ (~155 từ/phút) |
| :--- | :---: | :---: | :---: |
| **Gọn / Truyện vừa / Sách kỹ năng cô đọng** | **15 – 22 phút** | 22 – 32 chương | 2,300 – 3,400 từ |
| **Tiểu thuyết & Sách tiêu chuẩn** | **22 – 32 phút** | 32 – 48 chương | 3,400 – 5,000 từ |
| **Đại sử thi / Tiểu thuyết đồ sộ** | **32 – 45 phút** | 48 – 68 chương | 5,000 – 7,000 từ |

## 2. Quy trình "Phiếu Duyệt 60 Giây" (Executive Blueprint)
Trước khi viết toàn bộ các chương, trình bày ĐÚNG 1 Phiếu Duyệt ngắn gọn gồm:
1. Chế độ (`STORY` / `ANALYSIS`) & thời lượng đề xuất (`15–45 phút`).
2. Tông kể chuyện & phong cách hình (`chiaroscuro` / `ligne_claire`).
3. **Danh sách nhân vật trong `cast.json`** (4–8 vai chính + nhóm vai phụ, **thiết kế mới riêng cho cuốn sách này** — không tái sử dụng dàn nhân vật của dự án khác) kèm **Bảng phiên âm tên riêng (`pronunciation_map`)**.
4. Danh sách bối cảnh độc lập (8–12 hoặc 12–18 địa điểm theo Hồi).
5. Kế hoạch nhạc nền theo Hồi (4–5 bản nhạc/chủ đề) + không gian Foley/Ambience chính.
6. Xương sống 5 Hồi & Hook mở đầu 30 giây nguyên văn (4 câu).

## 3. Quy chuẩn `pronunciation_map` & `stage_cue` trong `script.json` (MỚI ở v4)
- **Bắt buộc có `pronunciation_map` cho tên riêng nước ngoài:** Mọi tên nhân vật, địa danh, thuật ngữ tiếng Pháp/Anh/Nga/Sci-Fi xuất hiện trong kịch bản phải được khai báo phiên âm tiếng Việt tự nhiên trong `<project>/cast.json` (ví dụ: `"Jean Valjean": "Giăng Van-giăng"`, `"Marius": "Ma-ri-uýt"`, `"Paris": "Pa-ri"`). Khi chạy `ytb_book_cli.py tts --glossary cast.json`, công cụ sẽ tự thay thế cho phần đọc TTS mà vẫn giữ nguyên chữ gốc cho thẻ hiển thị.
- **Gắn `stage_cue` theo từng phân đoạn (`segments`):** Mỗi đoạn 3–8 giây nên đính kèm gợi ý đạo diễn ngắn gọn (`shot`: `wide`/`medium`/`closeup`, `lighting`, `poses`, `moods`, `walkAmp`) để bước dựng HTML và cổng `ytb_book_cli.py qa` kiểm tra độ khớp tự động.

## 4. Văn phong "Kể chuyện Đêm khuya" & Danh sách Cấm Văn AI
- **Cấm sáo rỗng (AI Cliché & Textbook Blacklist):**
  - ❌ *"Trong dòng chảy bất tận của văn học nhân loại..."* / *"Một kiệt tác vượt thời gian..."* (ở mở đầu)
  - ❌ *"Tác phẩm đã để lại cho chúng ta nhiều bài học sâu sắc về..."*
  - ❌ *"Không chỉ dừng lại ở đó, mà còn phản ánh bức tranh toàn cảnh..."*
  - ❌ *"Qua hình tượng nhân vật X, tác giả muốn gửi gắm thông điệp..."* (giọng văn mẫu)
  - ❌ *"Hãy cùng nhau khám phá hành trình đầy cảm xúc này nhé!"*
- **Chuẩn giọng `Xuân Vĩnh`:** Kể bằng chi tiết vật lý cụ thể; câu ngắn–dài đan xen 12–28 từ; dùng `…` cho khoảng ngừng cảm xúc, `—` cho cú lật ý; viết chữ cho số & thế kỷ quan trọng (*"mười chín năm"*, *"thế kỷ mười chín"*); gieo Open Loop mỗi 2.5–3.5 phút.

## 5. Cổng Tự Kiểm Duyệt 2 Vòng (Pass 2 Editorial QA)
Trước khi chạy `ytb_book_cli.py tts`, kiểm tra đủ 6 cổng:
1. Chuẩn xác nguyên tác, không bịa chi tiết.
2. Đúng tỷ lệ chế độ (`90/10` hoặc `70/30`).
3. Sạch 100% văn AI sáo rỗng.
4. Nhịp giữ chân đều 85–120 từ/chương, có Open Loop mỗi 2.5–3.5 phút.
5. Đủ `[INTRO: ...]` cho nhân vật chính và đủ mục `pronunciation_map` cho mọi tên riêng nước ngoài.
6. Đủ `stage_cue` (cỡ cảnh, pose, đạo cụ, biểu cảm) để không bị cảnh tĩnh hay lệch pha hình–tiếng.
