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

## Lưu ý
- Phòng và Lá vàng lưu trong bộ nhớ máy chủ: khởi động lại là mất.
- Ảnh nền riêng: đặt tệp `public/bg.jpg` (dùng ảnh bạn có quyền sử dụng).
- Lá vàng chỉ để giải trí, không quy đổi tiền.

## Luật đã chọn (chỗ bạn chưa ghi rõ)
- Lô tô: hệ thống tự khoanh số và tự báo kinh khi đủ 5 số một hàng; kinh trùng thì chia hũ. Giá mỗi vé = mức cược.
- Cá ngựa: "chân chuồng ×2" = đá ngựa đang ở 2 ô cuối vòng của nó thì người bị đá mất gấp đôi.
- Tiến lên: nhất ăn bét (×2 nếu từ 3 người), 4 người thì nhì ăn ba; có chặt heo, 3–4 đôi thông, tứ quý, tới trắng.
- Xì dách: xì bàng > xì dách > ngũ linh > điểm; xì bàng ăn gấp đôi.
- Bầu cua: nhà cái là hệ thống, chủ phòng bấm lắc.
- Bài Màu: luật kiểu Uno, không cộng dồn +2/+4.
- Ô ăn quan: quan = 10 điểm, không áp dụng "quan non".

## Kiểm thử
    node test/rules.js
    RATE=1000000 npm start      (cửa sổ 1)
    node test/bots.js           (cửa sổ 2)
