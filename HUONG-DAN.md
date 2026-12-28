# Hội Tết – webgame chơi chung (7 trò)

## Chạy tại nhà (mọi người cùng Wi-Fi)
1. Cài Node.js bản LTS từ nodejs.org
2. Mở cửa sổ lệnh trong thư mục này, gõ:
       npm install
       npm start
3. Máy tính mở http://localhost:3000. Điện thoại mở địa chỉ "http://192.168.x.x:3000" in ra trên màn hình.
   Nếu Windows hỏi tường lửa, chọn cho phép.

## Đưa lên mạng (ai ở xa cũng vào được) – ví dụ Render
1. Đẩy thư mục này lên một kho GitHub (không cần đẩy node_modules).
2. render.com > New > Web Service > chọn kho đó.
3. Build command: npm install   ·   Start command: npm start   ·   Chọn gói Free.
4. Gửi đường link onrender.com cho mọi người.
Gói Free ngủ sau 15 phút không có ai, lần mở sau chờ khoảng 1 phút, và có thể bị khởi động lại bất cứ lúc nào.

## Cập nhật bản mới lên Render
1. Mở kho GitHub > Add file > Upload files, kéo thả toàn bộ nội dung thư mục này (ghi đè tệp cũ) > Commit changes.
2. Render thường tự triển khai lại; nếu không, bấm Manual Deploy > Deploy latest commit.
3. Người chơi tải lại trang. Đừng cập nhật lúc đang chơi.

## Nguồn
- Hình 3D: Fluent Emoji của Microsoft (MIT).
- Nhạc xuân: giai điệu gốc soạn riêng cho game, tạo bằng tools/nhac.py.
- Giọng gọi số tạo bằng Piper, mô hình vi_VN-vais1000-medium (bộ dữ liệu VAIS-1000, giấy phép CC BY 4.0).
- Mã QR: qrcode-generator của Kazuhiko Arase (MIT).
- Bàn cờ cá ngựa, 4 linh vật, bàn và đá ô ăn quan lấy từ ảnh bạn gửi.

## Lưu ý
- Phòng và Lá vàng lưu trong bộ nhớ máy chủ: khởi động lại là mất.
- Ảnh nền riêng: đặt tệp `public/bg.jpg` (dùng ảnh bạn có quyền sử dụng).
- Lá vàng chỉ để giải trí, không quy đổi tiền.

## Luật đã chọn (chỗ bạn chưa ghi rõ)
- Lô tô: hệ thống tự khoanh số và tự báo kinh khi đủ 5 số một hàng; kinh trùng thì chia hũ. Giá mỗi vé = mức cược.
- Cá ngựa: "chân chuồng ×2" = đá ngựa đang ở 2 ô cuối vòng của nó thì người bị đá mất gấp đôi.
- Xì dách: xì bàng > xì dách > ngũ linh > điểm; xì bàng ăn gấp đôi.
- Bầu cua: nhà cái là hệ thống, chủ phòng bấm lắc.
- Bài Màu: luật kiểu Uno; không đỡ +2/+4 (chỉ cộng dồn khi một người hạ nhiều lá cùng lúc).
- Ô ăn quan: quan = 10 điểm, không áp dụng "quan non".

## Thay đổi ở bản 3
- Tiến lên theo tài liệu "Điều chỉnh TLMN": chặt heo/hàng, chặt chồng, thối, cóng, tới trắng, nút Cách chơi. Chủ phòng chỉnh được mức phạt.
- Mức đã chọn (tài liệu để tuỳ cấu hình): heo đen 1×, heo đỏ 2×, 3 đôi thông 3×, tứ quý 4×, 4 đôi thông 6×, cóng 3× mức cược. Tiền thối/cóng trả cho người Nhất.
- Xì dách bàn tròn, mỗi lượt 30 giây. Uno hạ cùng lúc lá giống nhau, hô UNO khi còn 2 lá, mỗi lượt 30 giây.
- Nút 🎵 bật/tắt nhạc, 🔊 bật/tắt tiếng.

## Thay đổi ở bản 2
- Cá ngựa 56 ô. Tiến lên: mỗi lượt 20 giây, hết giờ là bỏ lượt; nếu đang cầm cái thì cái chuyển sang người kế.
- iPhone: nếu không nghe tiếng, chạm vào màn hình một lần, kiểm tra nút 🔊 và công tắc im lặng.

## Kiểm thử
    node test/rules.js
    RATE=1000000 npm start      (cửa sổ 1)
    node test/bots.js           (cửa sổ 2)
