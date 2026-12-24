---
hide:
  - footer
---

# Hướng dẫn demo CN từng bước

[Tải bản Word](../assets/demo-cn/HUONG_DAN_DEMO.docx){ .md-button } [Mở trang luyện tập](mo-phong/index.html){ .md-button .md-button--primary }

Dành cho Mạnh và Trường. Chạy trên một laptop của Khánh, không cần mạng và không cần Raspberry Pi.

Demo chính ở slide 13 là mô phỏng MATLAB xem trên bảng theo dõi. Bấm nút chỉ mất một giây. Phần quan trọng là hai bạn giải thích được những gì đang hiện trên bảng: từng khối làm gì, con số nào thay đổi và vì sao.

## Lúc luyện và lúc bảo vệ giống nhau

Luyện trên trang web này, máy tính nào cũng mở được:

[https://kaiserrichard.github.io/edge-ai-video-runtime/demo/mo-phong/](https://kaiserrichard.github.io/edge-ai-video-runtime/demo/mo-phong/)

Lúc bảo vệ vẫn là bảng đó, sáu nút đó, lời giải thích đó. Khác biệt duy nhất về cách chạy: bấm nút trên trang thì MATLAB tự chạy mô hình và gửi số liệu về bảng, còn trang luyện tập phát lại lượt đã lưu. Hiểu và nói được trên trang luyện tập thì lúc bảo vệ làm y như vậy.

|  | Trang luyện tập | Lúc bảo vệ |
| --- | --- | --- |
| Bấm một nút | Phát lại lượt đã lưu, hiện ngay | MATLAB tự chạy, chờ vài giây |
| Nhãn góc trên | PHÁT LẠI · MÔ PHỎNG | MÔ PHỎNG · MATLAB SimEvents |
| Bên trái màn hình | Không có gì | Mô hình Simulink đang chạy |
| Cách giải thích | Như nhau | Như nhau |

## Chia phần

|  | Mạnh | Trường |
| --- | --- | --- |
| Giải thích phần nào của bảng | Chiều đi: Tạo ảnh, Hàng đợi gửi, Chia gói RTP, Phát lên dây, Kênh truyền, Bên nhận | Chiều về và kết quả: Báo cáo RTCP, Điều khiển AIMD, Suy luận AI, các đồ thị |
| Bấm ở slide 13 (khoảng 2 phút) | "Mất gói" | "AIMD bật" |
| Khi thầy muốn xem thêm | "Cơ sở", "Bộ đệm ngắn", "Bộ đệm dài" | "AIMD tắt", kết quả cuối |

Mạnh nói trước rồi đổi chỗ cho Trường. Nên luyện cả phần của nhau để trả lời được khi thầy hỏi bất kỳ bạn nào.

## Chuẩn bị trước giờ bảo vệ (khoảng 10 phút)

- Khởi động lại máy, cắm sạc, tắt các chương trình nặng, tắt chế độ tự ngủ và thông báo.
- Mở bảng theo dõi và MATLAB theo Bước 1, bấm "Cơ sở" chạy hết một lượt cho MATLAB sẵn sàng.
- Cỡ chữ trên máy chiếu nhỏ thì nhấn Ctrl và + trong trình duyệt.

## DEMO CHÍNH: MÔ PHỎNG MATLAB (slide 13)

Mở thư mục SimEvents\_v2\_Visual\_Atlas\\demo. Bên trái màn hình là mô hình Simulink, bên phải là trang web. Hai tệp dưới đây mở trước giờ bảo vệ; lúc trình bày chỉ còn bấm nút trên trang.

| Ai | Bấm đúp | Chờ thấy gì |
| --- | --- | --- |
| Trường | dashboard\\START\_LIVE.bat | Trình duyệt mở http://127.0.0.1:8090. Giữ nguyên cửa sổ đen. |
| Mạnh | RUN\_SIM\_DEMO.bat | MATLAB và Simulink mở, khoảng 30 giây đến 1 phút |

### Bước 1. Mở trang và chờ MATLAB

**Mạnh và Trường:** Làm trước khi trình bày. Đặt Simulink bên trái, trình duyệt bên phải.

![Bước 1. Mở trang và chờ MATLAB](../assets/demo-cn/d2_open.png)

### Bảng theo dõi nói gì

Hàng trên là chiều đi của video, từ trái sang phải. Hàng dưới là chiều về, từ phải sang trái. Hai chiều tạo thành một vòng: bên nhận báo tình trạng mạng, bên gửi đổi cỡ ảnh theo báo cáo đó.

**Mạnh giải thích chiều đi**

| Khối | Giải thích bằng lời của mình | Con số cần chỉ |
| --- | --- | --- |
| Tạo ảnh | Camera giả lập tạo 15 ảnh mỗi giây. AIMD có thể làm ảnh nhỏ lại. | Cỡ một ảnh (kB) |
| Hàng đợi gửi | Ảnh chờ ở đây trước khi gửi. Chỉ có một chỗ, ảnh mới thay ảnh cũ nên dữ liệu luôn mới. | 1 chỗ |
| Chia gói RTP | Một ảnh lớn hơn một gói nên phải cắt ra. Mỗi gói có số thứ tự; các gói của cùng ảnh có chung dấu thời gian. | Số gói mỗi ảnh |
| Phát lên dây | Các gói rời đi lần lượt, mỗi gói tốn một ít thời gian để phát. | 0,10 ms mỗi gói |
| Kênh truyền | Gói có thể mất (dấu × đỏ) hoặc đến chậm. Mỗi gói chậm một kiểu, đó là jitter. | Gói bị mất (%), độ trễ |
| Bên nhận | Khối quan trọng nhất. Gom gói theo số thứ tự và chờ tới hạn phát (vạch đỏ). Đủ gói thì có ảnh, thiếu một gói thì bỏ cả ảnh, đến sau vạch là ảnh muộn. | Ảnh bị mất (%), ảnh muộn |

**Trường giải thích chiều về và kết quả**

| Khối | Giải thích bằng lời của mình | Con số cần chỉ |
| --- | --- | --- |
| Báo cáo RTCP | Mỗi giây bên nhận gửi về một báo cáo: mất bao nhiêu gói, jitter bao nhiêu. Báo cáo cũng có thể mất trên đường. | Số báo cáo nhận / gửi |
| Điều khiển AIMD | Mất trên 2 % thì nhân cỡ ảnh với 0,8. Ba báo cáo tốt liên tiếp thì chỉ cộng 0,05. Vì vậy giảm nhanh, tăng chậm. | Hệ số, ví dụ 0,36× |
| Suy luận AI | Chỉ nhận ảnh đủ gói và đúng hạn. Thời gian xử lý cố định 12,5 ms thay cho mạng nơ-ron. | Độ trễ ảnh (ms) |
| Đồ thị mất gói và mất ảnh | Đường đỏ là mất ảnh, đường xanh là mất gói. Đường đỏ cao hơn vì một ảnh cần nhiều gói. | Khoảng cách hai đường |
| Đồ thị hệ số cỡ ảnh | Đường tím đi xuống từng bậc khi mạng xấu, đi lên từng chút khi mạng tốt lại. | Từ giây 8 đến sau giây 20 |
| Hai đồ thị còn lại | Độ trễ và tuổi thông tin (kết quả AI mới nhất đã cũ bao lâu); số ảnh muộn và jitter. | Chỉ khi thầy hỏi |

Ở slide 13 chỉ chạy Bước 3 và Bước 7, 8. Các bước khác để thầy hỏi thêm.

### Bước 2. Bấm "Cơ sở"

**Mạnh:** Bấm nút rồi chờ vài giây; lượt đầu tiên chậm hơn, khoảng 10 đến 20 giây.

![Bước 2. Bấm "Cơ sở"](../assets/demo-cn/d2_base.png)

**Nói:** Camera tạo 15 ảnh mỗi giây. Mỗi ảnh được cắt thành năm gói có số thứ tự, lần lượt đi qua kênh truyền. Bên nhận gom gói và chờ tới vạch đỏ là hạn phát. Đủ năm gói thì ghép thành ảnh và đưa sang AI. Ở đây không mất gói nên mọi ảnh đều đúng hạn, độ trễ khoảng 131 ms.

### Bước 3. Bấm "Mất gói"

**Mạnh:** Dùng ở slide 13. Bấm nút, MATLAB tự chạy. Trong lúc chờ vài giây thì bắt đầu giải thích từ bên trái sang.

![Bước 3. Bấm "Mất gói"](../assets/demo-cn/d2_loss.png)

**Nói:** Mỗi ảnh được cắt thành năm gói đi qua kênh truyền. Dấu × đỏ là gói bị mất. Bên nhận chờ tới hạn phát mà vẫn thiếu gói thì phải bỏ cả ảnh. Vì vậy chỉ hơn 4 % số gói bị mất nhưng khoảng 19 % số ảnh bị mất. Vậy muốn cứu ảnh thì làm cho mỗi ảnh cần ít gói hơn. Mời bạn Trường nói tiếp.

### Bước 4. Bấm "Bộ đệm ngắn"

**Mạnh:** Chỉ vào gói màu vàng và số ảnh muộn.

![Bước 4. Bấm "Bộ đệm ngắn"](../assets/demo-cn/d2_short.png)

**Nói:** Kênh truyền không mất gói nào, nhưng độ trễ của các gói dao động mạnh, đó là jitter. Bộ đệm chỉ chờ 20 ms nên gói màu vàng đến sau hạn phát. Ảnh đó đủ gói nhưng đã muộn, không dùng được. Cả lượt có 71,6 % số ảnh bị muộn.

### Bước 5. Bấm "Bộ đệm dài"

**Mạnh:** So hai con số được khoanh với bước trước.

![Bước 5. Bấm "Bộ đệm dài"](../assets/demo-cn/d2_long.png)

**Nói:** Mạng vẫn như trước, chỉ tăng bộ đệm lên 200 ms. Các gói chậm nay đến kịp nên không còn ảnh muộn, nhưng ảnh nào cũng phải chờ lâu hơn: độ trễ tăng từ 47 lên 227 ms. Chọn độ sâu bộ đệm là đánh đổi giữa ảnh muộn và độ trễ.

### Bước 6. Bấm "AIMD tắt"

**Trường:** Bấm nút, chờ đến sau giây 8 của mô phỏng, lúc bắt đầu mất 15 % số gói.

![Bước 6. Bấm "AIMD tắt"](../assets/demo-cn/d2_fixed.png)

**Nói:** Từ giây 8 mạng mất 15 % số gói. Bên nhận vẫn báo về mỗi giây, nhưng AIMD tắt nên hệ số giữ nguyên 1,00. Mỗi ảnh vẫn cần năm gói, nên rất nhiều ảnh bị mất.

### Bước 7. Bấm "AIMD bật": lúc mất gói

**Trường:** Dùng ở slide 13. Bấm nút ngay, không cần chờ lượt trước chạy hết. Trước giây 8 thì giải thích chiều về; sau giây 8 chỉ vào ô Điều khiển AIMD.

![Bước 7. Bấm "AIMD bật": lúc mất gói](../assets/demo-cn/d2_down.png)

**Nói:** Từ giây 8 mạng mất 15 % số gói. Mỗi giây bên nhận gửi một báo cáo RTCP về bên gửi, theo mũi tên nét đứt. Thấy mất trên 2 %, AIMD nhân cỡ ảnh với 0,8, lặp lại sau mỗi báo cáo. Ảnh nhỏ dần nên từ năm gói chỉ còn hai gói mỗi ảnh, và ảnh khó hỏng hơn.

### Bước 8. "AIMD bật": sau khi hết mất gói

**Trường:** Dùng ở slide 13. Cuộn xuống để thấy hai đồ thị, chờ đến sau giây 20.

![Bước 8. "AIMD bật": sau khi hết mất gói](../assets/demo-cn/d2_up.png)

**Nói:** Sau giây 20 mạng tốt lại. Đường tím cho thấy hệ số xuống nhanh nhưng lên chậm, vì phải có ba báo cáo tốt liên tiếp mới tăng thêm 0,05. Nét đứt là lượt AIMD tắt. Cả lượt chỉ mất 10,5 % số ảnh, so với 16,0 % khi AIMD tắt. Đổi lại, ảnh nhỏ hơn. Mời bạn Vinh trình bày tiếp.

### Bước 9. Đọc kết quả cuối

**Trường:** Chờ lượt chạy hết rồi chỉ vào khung kết quả.

![Bước 9. Đọc kết quả cuối](../assets/demo-cn/d2_end.png)

**Nói:** Hai lượt AIMD tắt và bật mất số gói gần như nhau, khoảng 4,4 và 4,6 %. AIMD không làm mạng tốt lên, nó làm mỗi ảnh cần ít gói hơn nên ít ảnh bị mất hơn.

### Bước 10. Giải thích từng khối khi thầy hỏi

**Mạnh và Trường:** Dùng khi thầy hỏi "khối này làm gì". Mạnh trả lời về các khối ở chiều đi; Trường trả lời về Báo cáo RTCP, AIMD, Suy luận AI và đồ thị. Có thể bấm cả khi mô phỏng đang chạy.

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

Mỗi lượt dài khoảng 30 giây, hai lượt AIMD dài 40 giây.

### Khi demo chính gặp sự cố

- Trang báo đang chờ MATLAB hoặc các nút bị mờ: chờ MATLAB mở xong rồi bấm lại.
- Trang không mở: vào http://127.0.0.1:8090 hoặc bấm lại START\_LIVE.bat.
- MATLAB không chạy được: đóng cửa sổ đen của START\_LIVE, bấm đúp dashboard\\START\_REPLAY.bat, gõ một số từ 1 đến 6 rồi Enter. Bấm và giải thích y như cũ, chỉ nói thêm đây là phát lại lượt mô phỏng đã lưu.
- Khi đóng MATLAB, nếu được hỏi lưu mô hình thì chọn No.

## DEMO DỰ PHÒNG: CHƯƠNG TRÌNH THẬT

Chỉ dùng khi MATLAB không chạy được hoặc thầy muốn xem gói RTP thật. Bên gửi và bên nhận là hai chương trình chạy trên cùng một laptop, truyền gói cho nhau qua UDP. Mạnh làm bước 1 đến 3, Trường làm bước 4 và 5.

Mở thư mục DEMO\_TRUC\_TIEP. Các tệp được đánh số theo thứ tự bấm.

| Ai | Bấm đúp | Chờ thấy gì |
| --- | --- | --- |
| Mạnh | 1\_BANG\_THEO\_DOI | Trình duyệt mở bảng theo dõi. Giữ nguyên cửa sổ đen, không đóng. |
| Mạnh | 2\_BEN\_NHAN | Cửa sổ chương trình nhận hiện dòng READY |
| Mạnh | 3\_BEN\_GUI, trong vòng 90 giây sau READY | Chuyển ngay sang trình duyệt; mỗi lượt dài 20 giây |
| Trường | 4\_XEM\_KET\_QUA, sau khi cửa sổ bên nhận báo BEN NHAN DA XONG | Bảng kết quả từng 5 giây |

### Bước 1. Mở bảng theo dõi

**Mạnh:** Làm trước khi trình bày. Bấm đúp 1\_BANG\_THEO\_DOI, chờ trang mở rồi làm theo hình.

![Bước 1. Mở bảng theo dõi](../assets/demo-cn/d1_open.png)

### Bước 2. Chạy bên nhận rồi bên gửi: 5 giây đầu, chưa mất gói

**Mạnh:** Nói câu giới thiệu trước: "Nhóm chạy thử trên một laptop. Bên gửi và bên nhận là hai chương trình riêng, truyền gói RTP cho nhau qua UDP. Ảnh sọc màu do chương trình tạo ra, khối AI là giả lập." Sau đó bấm 2\_BEN\_NHAN, chờ READY, bấm 3\_BEN\_GUI rồi chuyển ngay sang trình duyệt. Cuộn trang để thấy cả ô video và ô vạch gói như hình.

![Bước 2. Chạy bên nhận rồi bên gửi: 5 giây đầu, chưa mất gói](../assets/demo-cn/d1_run.png)

**Nói:** Bên trái là ảnh bên nhận vừa phát, bên phải mỗi vạch là một gói RTP. Đoạn đầu chưa mất gói nên mọi ảnh đều đúng hạn.

### Bước 3. Giây 5 đến 15: bỏ 5 % rồi 15 % số gói

**Mạnh:** Không cần bấm gì. Chỉ vào vạch đỏ, rồi chỉ ô On-time frames.

![Bước 3. Giây 5 đến 15: bỏ 5 % rồi 15 % số gói](../assets/demo-cn/d1_loss.png)

**Nói:** Bên gửi cố ý bỏ gói. Vạch đỏ là gói mất. Tỉ lệ ảnh đúng hạn giảm mạnh hơn tỉ lệ mất gói, vì thiếu một gói là hỏng cả ảnh. Mời bạn Trường nói tiếp về cách bên gửi phản ứng.

### Bước 4. Cuối lượt: xem AIMD phản ứng

**Trường:** Đổi người sau khi lượt chạy 20 giây kết thúc, hình vẫn còn trên trang. Cuộn xuống hai ô như hình.

![Bước 4. Cuối lượt: xem AIMD phản ứng](../assets/demo-cn/d1_aimd.png)

**Nói:** Khi mất gói, bên gửi tự giảm chất lượng JPEG để mỗi ảnh cần ít gói hơn. Hết mất gói thì ảnh lại đủ, còn chất lượng chỉ tăng lại từng bước nhỏ.

### Bước 5. Xem bảng kết quả

**Trường:** Khi cửa sổ bên nhận báo BEN NHAN DA XONG, bấm đúp 4\_XEM\_KET\_QUA. Bảng dưới là kết quả một lượt chạy thử; mỗi lượt lệch nhau một ít vì gói bị bỏ ngẫu nhiên.

| Khoảng (s) | Mất gói (%) | Ảnh gửi | Đúng hạn | Mất ảnh (%) | Chất lượng JPEG |
| --- | --- | --- | --- | --- | --- |
| 0–5 | 0,0 | 75 | 75 | 0,0 | 75–80 |
| 5–10 | 5,0 | 75 | 58 | 22,7 | 56–80 |
| 10–15 | 13,6 | 75 | 48 | 36,0 | 20–39 |
| 15–20 | 0,0 | 75 | 75 | 0,0 | 20–25 |

**Nói:** Đoạn mất nhiều gói nhất cũng là đoạn mất nhiều ảnh nhất. Khi hết mất gói, ảnh lại đến đủ. Lúc đó vẫn phải chọn ảnh nào cho AI, mời bạn Vinh trình bày tiếp.

### Khi demo dự phòng gặp sự cố

- Bên nhận hoặc bên gửi báo lỗi: đóng cửa sổ 2 và 3, chờ vài giây, bấm lại từ 2\_BEN\_NHAN.
- Bảng theo dõi không mở: vào http://127.0.0.1:8080/ hoặc đóng cửa sổ 1 rồi bấm lại.
- Vẫn không chạy: bấm DU\_PHONG\_PHAT\_LAI và nói rõ đây là phát lại dữ liệu của một lượt đo thật với 5 % mất gói; bản này không có hình video.

## NÓI ĐÚNG KHI THẦY HỎI

| Thầy hỏi | Trả lời |
| --- | --- |
| Đây có phải mạng thật không? | Không, demo này là mô hình mô phỏng trong MATLAB SimEvents. (Demo dự phòng dùng gói RTP thật nhưng trên cùng một laptop, việc mất gói do chương trình gửi chủ động tạo.) Số đo giữa Raspberry Pi và máy tính nằm trong báo cáo. |
| Ảnh và AI có thật không? | Không. Mô hình chỉ tính cỡ ảnh và thời gian xử lý cố định 12,5 ms. (Demo dự phòng dùng ảnh sọc màu do chương trình vẽ, AI giả lập 20 ms.) |
| Đặt 5 % sao chỉ mất 4,3 %? | 5 % là xác suất của từng gói. Một lượt ngắn lệch đi một ít là bình thường. |
| AIMD có làm giảm mất gói không? | Ở đây thì không, vì gói bị bỏ ngẫu nhiên chứ không do nghẽn. Ảnh nhỏ hơn cần ít gói hơn, nên ít ảnh hỏng hơn. |
| Gói chạy trên trang có đúng tốc độ không? | Không. Hình gói được chiếu chậm để dễ nhìn. Các con số và đồ thị mới là kết quả của mô hình. |
