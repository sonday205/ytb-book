# `ytb-book` v2 — Cẩm nang Kịch bản 2 Chế độ (`STORY` 90/10 & `ANALYSIS` 70/30 · Linh hoạt 15–45 Phút)

Designed so the channel owner **NEVER has to read or manually edit 3,000–7,000 words of raw script**, while guaranteeing faithful storytelling, gripping spoken prose for `Xuân Vĩnh`, and high YouTube retention across **15 to 45 minutes**.

---

## 1. Bước 0 · Tự động Phân loại Chế độ & Thời lượng từ Tên Tác phẩm

Every book immediately maps to one of two production modes (confirmed in the 60-Second Executive Blueprint):

### Mode 1 · `STORY` (`90% Kể trọn câu chuyện / 10% Chạm chiều sâu`)
- **Áp dụng cho:** Tiểu thuyết kinh điển Châu Âu, tiểu thuyết sử thi, khoa học viễn tưởng, trinh thám, truyện dài có cốt truyện hoàn chỉnh (*Những Người Khốn Khổ, Don Quixote, Xứ Cát / Dune, Bá Tước Monte Cristo, Tội Ác & Trừng Phạt, Đồi Gió Hú, Nhà Giả Kim, Chiến Tranh & Hòa Bình...*).
- **Nguyên tắc vàng 90/10:**
  - **90% kể trọn vẹn mạch truyện từ đầu đến cuối** như một bộ phim điện ảnh liền mạch — không bao giờ cắt mạch giữa chừng để mở một "hồi giảng bài phân tích dài 5–10 phút" làm tụt cảm xúc khán giả!
  - **10% chạm chiều sâu lồng khéo:** Chỉ chậm lại **1–2 câu rất đắt** ngay tại những khoảnh khắc đỉnh điểm cảm xúc trong truyện, và dành **1–2 phút cuối video (Dư âm)** để khép lại thông điệp lớn của tác phẩm.
- **Mốc giới thiệu nhân vật (`Character Intro Tag`):** Đánh dấu rõ lần xuất hiện đầu tiên của từng **nhân vật quan trọng** (ví dụ `[INTRO: JEAN VALJEAN | Tù nhân khổ sai số 24601]`) để bước dựng HTML hiển thị bảng giới thiệu `drawCharacterIntroCard` giúp người xem dễ theo dõi dàn nhân vật lớn. Không giới thiệu nhân vật quần chúng/đám đông.

### Mode 2 · `ANALYSIS` (`70% Giải mã Tư duy & Mô hình / 30% Câu chuyện Minh họa`)
- **Áp dụng cho:** Sách kỹ năng, thói quen, tài chính, kinh doanh, tâm lý học, triết học, lịch sử–khoa học (*Atomic Habits, Cha Giàu Cha Nghèo, Đắc Nhân Tâm, Tâm Lý Học Về Tiền, Sapiens, Tư Duy Nhanh và Chậm...*).
- **Nguyên tắc vàng 70/30:**
  - **70% bóc tách hệ thống tư duy, mô hình, nguyên lý cốt lõi** bằng ẩn dụ vật lý trực quan & ví dụ đời thực.
  - **30% kể ngắn gọn các câu chuyện điển hình** từ sách để minh họa cho từng luận điểm.

*(Với tác phẩm giao thoa như **Hoàng Tử Bé** hoặc **Trại Súc Vật**, đề xuất chế độ phù hợp nhất trên Phiếu Duyệt 60 Giây và cho phép user đổi chỉ bằng 1 câu.)*

---

## 2. Thời lượng Linh hoạt theo Độ dày Tác phẩm (`15 – 45 Phút`)
Do NOT force every book into a fixed 20–30 min box. Size the runtime organically so no masterpiece feels rushed and no compact book feels padded:

| Nhóm tác phẩm | Thời lượng đề xuất | Số chương (35–45s/chương) | Khối lượng chữ (~155 từ/phút) | Ví dụ |
| :--- | :---: | :---: | :---: | :--- |
| **Gọn / Truyện vừa / Sách kỹ năng cô đọng** | **15 – 22 phút** | 22 – 32 chương | 2,300 – 3,400 từ | *Hoàng Tử Bé, Trại Súc Vật, Ông Già & Biển Cả, Nhà Giả Kim, Atomic Habits* |
| **Tiểu thuyết & Sách tiêu chuẩn** | **22 – 32 phút** | 32 – 48 chương | 3,400 – 5,000 từ | *Tội Ác & Trừng Phạt, Đồi Gió Hú, Frankenstein, Madame Bovary, Đắc Nhân Tâm* |
| **Đại sử thi / Tiểu thuyết đồ sộ nhiều tuyến** | **32 – 45 phút** | 48 – 68 chương | 5,000 – 7,000 từ | *Những Người Khốn Khổ, Don Quixote, Xứ Cát (Dune), Bá Tước Monte Cristo, Chiến Tranh & Hòa Bình* |

---

## 3. Quy trình "Phiếu Duyệt 60 Giây" (Executive Blueprint — Cổng duyệt duy nhất cho User)
Before writing all chapters, ALWAYS present ONE concise Executive Blueprint:
1. **Chế độ tự nhận diện:** `STORY (90/10)` hoặc `ANALYSIS (70/30)` + lý do 1 dòng.
2. **Thời lượng đề xuất:** (trong khung `15 – 45 phút`, kèm số hồi/chương dự kiến).
3. **Tông kể chuyện & Phong cách hình:** (`bi_trang` / `trao_phung` / `lang_man` / `su_thi_scifi` + Chiaroscuro hoặc Ligne Claire).
4. **Dàn nhân vật chính có Thẻ Giới Thiệu** (4–8 tên nhân vật trụ cột) + **Nhóm nhân vật phụ/quần chúng** cho các cảnh đông người (`drawSupportingEnsemble`).
5. **Danh sách Bối cảnh Độc lập (12–18 địa điểm cho phim dài, 8–12 cho phim gọn):** Liệt kê rõ các bối cảnh riêng biệt theo từng Hồi (chọn hướng tạo bộ tranh nền AI đồng nhất hoặc dựng 5 lớp Canvas thủ công — tuyệt đối không dán hình khối thô lên nền cũ).
6. **Kế hoạch Nhạc nền theo từng Hồi (4–5 bản nhạc/chủ đề riêng):** Chỉ định rõ bản nhạc (`music_track` tạo riêng/tuyển chọn theo Hồi kèm `music_offset` nối mạch, hoặc 10 chủ đề cổ điển có `variation`), trộn nhỏ dịu (`bgm_gain=0.16`, `duck_db=-14.5 dB`) nhường trọn độ rõ cho giọng `Xuân Vĩnh`.
7. **Xương sống 5 Hồi** (5 gạch đầu dòng ngắn gọn + mốc phút).
8. **Hook mở đầu 30 giây (đúng 4 câu nguyên văn)** + tùy chọn tạo file nghe thử 30s giọng `Xuân Vĩnh`.

Once the user approves, run the full 2-Pass Automated Editorial Pipeline autonomously!

---

## 4. Văn phong "Kể chuyện Đêm khuya" & Danh sách Cấm Văn AI Sáo rỗng

### CẤM TUYỆT ĐỐI (AI Cliché & Textbook Blacklist)
- ❌ *"Trong dòng chảy bất tận của văn học nhân loại..."* / *"Một kiệt tác vượt thời gian..."* (ở mở đầu)
- ❌ *"Tác phẩm đã để lại cho chúng ta nhiều bài học sâu sắc về..."*
- ❌ *"Không chỉ dừng lại ở đó, mà còn phản ánh bức tranh toàn cảnh..."*
- ❌ *"Qua hình tượng nhân vật X, tác giả muốn gửi gắm thông điệp..."* (giọng văn mẫu!)
- ❌ *"Hãy cùng nhau khám phá hành trình đầy cảm xúc này nhé!"*

### CHUẨN VĂN PHONG ĐỌC CUỐN CHO GIỌNG `Xuân Vĩnh`
- **Kể bằng cảnh & hành động cụ thể:** Dùng chi tiết vật lý sống động (*ổ bánh mì, tấm giấy thông hành màu vàng, đôi chân đèn bạc, hạt cát phát sáng trên Arrakis*) thay cho tính từ chung chung.
- **Câu ngắn–dài đan xen (12–28 từ/câu):** Tạo nhịp thở tự nhiên; dùng `…` cho khoảng ngừng cảm xúc, `—` cho cú lật ý bất ngờ.
- **Viết chữ cho số & thế kỷ quan trọng:** (*"mười chín năm"*, *"thế kỷ mười chín"*, *"ba mươi phút"*) để TTS phát âm tự nhiên 100%.
- **Câu móc giữ chân (Open Loop) mỗi 2.5 – 3.5 phút:** Gieo một câu hỏi ngầm hoặc dự cảm kịch tính cuối mỗi cụm chương để người nghe muốn nghe tiếp trọn vẹn 15–45 phút.

---

## 5. Cổng Tự Kiểm Duyệt 2 Vòng Bắt Buộc (Writer → Literary & Retention Editor)
Before running `ytb_book_cli.py tts`, ALWAYS execute Pass 2 Editorial QA checking all **6 Pass/Fail Gates**:
1. **Chuẩn xác Nguyên tác:** Đúng tên nhân vật, bối cảnh, quan hệ và diễn biến cốt truyện/luận điểm sách (không bịa chi tiết).
2. **Đúng tỷ lệ Chế độ:** `STORY` giữ chặt mạch truyện 90/10 không lan man giảng bài; `ANALYSIS` đi thẳng vào mô hình & bài học 70/30.
3. **Sạch văn AI & văn mẫu:** Quét bỏ 100% câu sáo rỗng; đọc lên nghe như một người kể chuyện am hiểu đang trò chuyện tự nhiên.
4. **Nhịp giữ chân suốt 15–45 phút:** Hook chạm ngay trong 5 giây đầu; có Open Loop mỗi 2.5–3.5 phút; độ dài mỗi chương ổn định 85–120 từ (35–45s).
5. **Đánh dấu đủ Thẻ Giới Thiệu Nhân Vật (`[INTRO: ...]`)** tại đúng lần xuất hiện đầu tiên của các nhân vật chính trong `STORY` mode.
6. **Gắn sẵn Điểm neo Hình ảnh** cho từng đoạn 3–5 giây để HTML5 Canvas diễn họa mượt mà.
