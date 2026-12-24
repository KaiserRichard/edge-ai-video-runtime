---
hide:
  - footer
---

# Hướng dẫn demo CN từng bước

[Tải bản Word](../assets/demo-cn/HUONG_DAN_DEMO.docx){ .md-button } [Mở trang luyện tập](mo-phong/index.html){ .md-button .md-button--primary }

Dành cho Mạnh và Trường. Chạy trên laptop của Khánh, không cần mạng và không cần Raspberry Pi.

| Demo | Là gì | Khi nào dùng |
| --- | --- | --- |
| 1. Chương trình thật | Bên gửi và bên nhận là hai chương trình riêng, truyền gói RTP qua UDP trên cùng máy | Slide 13, khi Hiếu nói; khoảng 1 phút 30 giây |
| 2. Mô phỏng MATLAB | Mô hình SimEvents; trang web vẽ lại từng gói đi qua hệ thống | Khi thầy muốn xem mô phỏng hoặc hỏi sâu một cơ chế |

## Luyện tập ở nhà

Demo 2 có bản phát lại trên web, mở được trên máy tính nào cũng được, không cần MATLAB:

[https://kaiserrichard.github.io/edge-ai-video-runtime/demo/mo-phong/](https://kaiserrichard.github.io/edge-ai-video-runtime/demo/mo-phong/)

Sáu nút và cách đọc hình giống hệt trang dùng lúc bảo vệ, chỉ khác là web phát lại các lượt mô phỏng đã lưu, còn lúc bảo vệ thì MATLAB chạy trực tiếp. Hai bạn luyện các bước 2 đến 10 của Demo 2 trên web, rồi chiều thứ Bảy chạy thử cả hai demo trên laptop của Khánh.

## Chuẩn bị trước giờ bảo vệ (khoảng 10 phút)

- Khởi động lại máy, cắm sạc, tắt các chương trình nặng, tắt chế độ tự ngủ và thông báo.
- Mở sẵn cả hai demo theo Bước 1 của từng phần, chạy thử mỗi demo một lượt.
- Cỡ chữ trên máy chiếu nhỏ thì nhấn Ctrl và + trong trình duyệt.

## DEMO 1. CHƯƠNG TRÌNH THẬT (slide 13)

Mở thư mục DEMO\_TRUC\_TIEP. Các tệp được đánh số theo thứ tự bấm.

| Ai | Bấm đúp | Chờ thấy gì |
| --- | --- | --- |
| Mạnh | 1\_BANG\_THEO\_DOI | Trình duyệt mở bảng theo dõi. Giữ nguyên cửa sổ đen, không đóng. |
| Mạnh (bên nhận) | 2\_BEN\_NHAN | Dòng READY |
| Trường (bên gửi) | 3\_BEN\_GUI, trong vòng 90 giây sau READY | Chuyển ngay sang trình duyệt; mỗi lượt dài 20 giây |
| Mạnh | 4\_XEM\_KET\_QUA, sau khi cửa sổ bên nhận báo BEN NHAN DA XONG | Bảng kết quả từng 5 giây |

### Bước 1. Mở bảng theo dõi

**Mạnh:** Làm trước khi trình bày. Bấm đúp 1\_BANG\_THEO\_DOI, chờ trang mở rồi làm theo hình.

![Bước 1. Mở bảng theo dõi](../assets/demo-cn/d1_open.png)

### Bước 2. Chạy bên nhận rồi bên gửi: 5 giây đầu, chưa mất gói

**Mạnh và Trường:** Mạnh bấm 2\_BEN\_NHAN và chờ READY, Trường bấm 3\_BEN\_GUI. Cuộn trang để thấy cả ô video và ô vạch gói như hình.

![Bước 2. Chạy bên nhận rồi bên gửi: 5 giây đầu, chưa mất gói](../assets/demo-cn/d1_run.png)

**Nói:** Bên trái là ảnh bên nhận vừa phát, bên phải mỗi vạch là một gói RTP. Đoạn đầu chưa mất gói nên mọi ảnh đều đúng hạn.

### Bước 3. Giây 5 đến 15: bỏ 5 % rồi 15 % số gói

**Trường:** Không cần bấm gì. Chỉ vào vạch đỏ, rồi chỉ ô On-time frames.

![Bước 3. Giây 5 đến 15: bỏ 5 % rồi 15 % số gói](../assets/demo-cn/d1_loss.png)

**Nói:** Bên gửi cố ý bỏ gói. Vạch đỏ là gói mất. Tỉ lệ ảnh đúng hạn giảm mạnh hơn tỉ lệ mất gói, vì thiếu một gói là hỏng cả ảnh.

### Bước 4. Cuối lượt: xem AIMD phản ứng

**Trường:** Cuộn xuống hai ô như hình. Có thể làm sau khi lượt chạy kết thúc, hình vẫn còn trên trang.

![Bước 4. Cuối lượt: xem AIMD phản ứng](../assets/demo-cn/d1_aimd.png)

**Nói:** Khi mất gói, bên gửi tự giảm chất lượng JPEG để mỗi ảnh cần ít gói hơn. Hết mất gói thì ảnh lại đủ, còn chất lượng chỉ tăng lại từng bước nhỏ.

### Bước 5. Xem bảng kết quả

**Mạnh:** Khi cửa sổ bên nhận báo BEN NHAN DA XONG, bấm đúp 4\_XEM\_KET\_QUA. Bảng dưới là kết quả một lượt chạy thử; mỗi lượt lệch nhau một ít vì gói bị bỏ ngẫu nhiên.

| Khoảng (s) | Mất gói (%) | Ảnh gửi | Đúng hạn | Mất ảnh (%) | Chất lượng JPEG |
| --- | --- | --- | --- | --- | --- |
| 0–5 | 0,0 | 75 | 75 | 0,0 | 75–80 |
| 5–10 | 5,0 | 75 | 58 | 22,7 | 56–80 |
| 10–15 | 13,6 | 75 | 48 | 36,0 | 20–39 |
| 15–20 | 0,0 | 75 | 75 | 0,0 | 20–25 |

### Khi demo 1 gặp sự cố

- Bên nhận hoặc bên gửi báo lỗi: đóng cửa sổ 2 và 3, chờ vài giây, bấm lại từ 2\_BEN\_NHAN.
- Bảng theo dõi không mở: vào http://127.0.0.1:8080/ hoặc đóng cửa sổ 1 rồi bấm lại.
- Vẫn không chạy: bấm DU\_PHONG\_PHAT\_LAI và nói rõ đây là phát lại dữ liệu của một lượt đo thật với 5 % mất gói; bản này không có hình video.

## DEMO 2. MÔ PHỎNG MATLAB

Mở thư mục SimEvents\_v2\_Visual\_Atlas\\demo. Bên trái màn hình là mô hình Simulink, bên phải là trang web. Mạnh bấm nút, Trường chỉ và giải thích.

| Ai | Bấm đúp | Chờ thấy gì |
| --- | --- | --- |
| Trường | dashboard\\START\_LIVE.bat | Trình duyệt mở http://127.0.0.1:8090. Giữ nguyên cửa sổ đen. |
| Mạnh | RUN\_SIM\_DEMO.bat | MATLAB và Simulink mở, khoảng 30 giây đến 1 phút |

### Bước 1. Mở trang và chờ MATLAB

**Mạnh và Trường:** Làm trước khi trình bày. Đặt Simulink bên trái, trình duyệt bên phải.

![Bước 1. Mở trang và chờ MATLAB](../assets/demo-cn/d2_open.png)

### Bước 2. Bấm "Cơ sở"

**Mạnh:** Bấm nút rồi chờ vài giây; lượt đầu tiên chậm hơn, khoảng 10 đến 20 giây.

![Bước 2. Bấm "Cơ sở"](../assets/demo-cn/d2_base.png)

**Nói:** Một ảnh được cắt thành năm gói. Bên nhận chờ đủ năm gói trước hạn phát thì mới đưa ảnh sang AI.

### Bước 3. Bấm "Mất gói"

**Mạnh:** Có thể bấm ngay khi lượt trước đang chạy, MATLAB sẽ chuyển sang trường hợp mới.

![Bước 3. Bấm "Mất gói"](../assets/demo-cn/d2_loss.png)

**Nói:** Chỉ hơn 4 % số gói bị mất nhưng khoảng 19 % số ảnh bị mất, vì một ảnh cần đủ cả năm gói.

### Bước 4. Bấm "Bộ đệm ngắn"

**Mạnh:** Chỉ vào gói màu vàng và số ảnh muộn.

![Bước 4. Bấm "Bộ đệm ngắn"](../assets/demo-cn/d2_short.png)

**Nói:** Không mất gói nào, nhưng bộ đệm chỉ 20 ms nên nhiều gói đến sau hạn. Cả lượt có 71,6 % số ảnh bị muộn.

### Bước 5. Bấm "Bộ đệm dài"

**Mạnh:** So hai con số được khoanh với bước trước.

![Bước 5. Bấm "Bộ đệm dài"](../assets/demo-cn/d2_long.png)

**Nói:** Tăng bộ đệm lên 200 ms thì không còn ảnh muộn, đổi lại độ trễ tăng từ 47 lên 227 ms.

### Bước 6. Bấm "AIMD tắt"

**Mạnh:** Chờ đến sau giây 8 của mô phỏng, lúc bắt đầu mất 15 % số gói.

![Bước 6. Bấm "AIMD tắt"](../assets/demo-cn/d2_fixed.png)

**Nói:** Khi AIMD tắt, ảnh vẫn giữ nguyên cỡ dù mạng xấu đi.

### Bước 7. Bấm "AIMD bật": lúc mất gói

**Mạnh:** Chờ đến sau giây 8, chỉ vào ô Điều khiển AIMD.

![Bước 7. Bấm "AIMD bật": lúc mất gói](../assets/demo-cn/d2_down.png)

**Nói:** Bên nhận báo mất gói qua RTCP. Bên gửi giảm cỡ ảnh, nên mỗi ảnh cần ít gói hơn.

### Bước 8. "AIMD bật": sau khi hết mất gói

**Trường:** Cuộn xuống để thấy hai đồ thị, chờ đến sau giây 20.

![Bước 8. "AIMD bật": sau khi hết mất gói](../assets/demo-cn/d2_up.png)

**Nói:** AIMD giảm nhanh nhưng tăng chậm. Cả lượt mất 10,5 % số ảnh, so với 16,0 % khi AIMD tắt.

### Bước 9. Đọc kết quả cuối

**Trường:** Chờ lượt chạy hết rồi chỉ vào khung kết quả.

![Bước 9. Đọc kết quả cuối](../assets/demo-cn/d2_end.png)

### Bước 10. Giải thích từng khối khi thầy hỏi

**Trường:** Dùng khi thầy hỏi "khối này làm gì". Có thể bấm cả khi mô phỏng đang chạy.

![Bước 10. Giải thích từng khối khi thầy hỏi](../assets/demo-cn/d2_key.png)

### Kết quả của các lượt mô phỏng đã lưu

| Nút | Mất gói (%) | Mất ảnh (%) | Ảnh muộn (%) | Độ trễ ảnh (ms) |
| --- | --- | --- | --- | --- |
| Cơ sở | 0,0 | 0,0 | 0,0 | 131 |
| Mất gói | 4,3 | 19,3 | 0,0 | 131 |
| Bộ đệm ngắn | 0,0 | 0,0 | 71,6 | 47 |
| Bộ đệm dài | 0,0 | 0,0 | 0,0 | 227 |
| AIMD tắt | 4,4 | 16,0 | 0,0 | 131 |
| AIMD bật | 4,6 | 10,5 | 0,0 | 131 |

Mỗi lượt dài khoảng 30 giây, hai lượt AIMD dài 40 giây. Nếu ít thời gian, chỉ chạy "Mất gói" rồi "AIMD bật".

### Khi demo 2 gặp sự cố

- Trang báo đang chờ MATLAB hoặc các nút bị mờ: chờ MATLAB mở xong rồi bấm lại.
- Trang không mở: vào http://127.0.0.1:8090 hoặc bấm lại START\_LIVE.bat.
- MATLAB không chạy được: đóng cửa sổ đen của START\_LIVE, bấm đúp dashboard\\START\_REPLAY.bat, gõ một số từ 1 đến 6 rồi Enter. Nói rõ đây là phát lại lượt mô phỏng đã lưu.
- Khi đóng MATLAB, nếu được hỏi lưu mô hình thì chọn No.

## NÓI ĐÚNG KHI THẦY HỎI

| Thầy hỏi | Trả lời |
| --- | --- |
| Đây có phải mạng thật không? | Demo 1: gói RTP thật qua UDP nhưng trên cùng một máy; việc mất gói do chương trình gửi chủ động tạo. Demo 2: hoàn toàn là mô phỏng. Số đo giữa Raspberry Pi và máy tính nằm trong báo cáo. |
| Ảnh và AI trong demo 1 có thật không? | Ảnh sọc màu do chương trình vẽ. Khối AI là giả lập, mỗi ảnh chờ 20 ms. |
| Đặt 5 % sao chỉ mất 4,3 %? | 5 % là xác suất của từng gói. Một lượt ngắn lệch đi một ít là bình thường. |
| AIMD có làm giảm mất gói không? | Ở đây thì không, vì gói bị bỏ ngẫu nhiên chứ không do nghẽn. Ảnh nhỏ hơn cần ít gói hơn, nên ít ảnh hỏng hơn. |
| Gói chạy trên trang có đúng tốc độ không? | Không. Hình gói được chiếu chậm để dễ nhìn. Các con số và đồ thị mới là kết quả của mô hình. |
