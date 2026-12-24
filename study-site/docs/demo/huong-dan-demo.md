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
| Cửa sổ MATLAB | Không có | Mô hình Simulink, năm đồ thị và nhật ký |
| Bảng, đồ thị, cách giải thích | Như nhau | Như nhau |

## Chia phần

|  | Mạnh | Trường |
| --- | --- | --- |
| Giải thích phần nào của bảng | Chiều đi: Tạo ảnh, Hàng đợi gửi, Chia gói RTP, Phát lên dây, Kênh truyền, Bên nhận | Chiều về: Báo cáo RTCP, Điều khiển AIMD, Suy luận AI |
| Đồ thị và nhật ký bên dưới | Dòng thông số, trạng thái; đồ thị mất gói và mất ảnh; đồ thị ảnh muộn và jitter | Đồ thị hệ số cỡ ảnh; đồ thị độ trễ và AoI; dòng kết quả cuối; cửa sổ MATLAB |
| Bấm ở slide 13 (khoảng 2 phút) | "Mất gói" | "AIMD bật" |
| Khi thầy muốn xem thêm | "Cơ sở", "Bộ đệm ngắn", "Bộ đệm dài" | "AIMD tắt", kết quả cuối |

Mạnh nói trước rồi đổi chỗ cho Trường. Nên luyện cả phần của nhau. Cuối tài liệu có các câu thầy có thể hỏi về phần phụ trách của từng bạn.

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

**Trường giải thích chiều về**

| Khối | Giải thích bằng lời của mình | Con số cần chỉ |
| --- | --- | --- |
| Báo cáo RTCP | Mỗi giây bên nhận gửi về một báo cáo: mất bao nhiêu gói, jitter bao nhiêu. Báo cáo cũng có thể mất trên đường. | Số báo cáo nhận / gửi |
| Điều khiển AIMD | Mất trên 2 % thì nhân cỡ ảnh với 0,8. Ba báo cáo tốt liên tiếp thì chỉ cộng 0,05. Vì vậy giảm nhanh, tăng chậm. | Hệ số, ví dụ 0,36× |
| Suy luận AI | Chỉ nhận ảnh đủ gói và đúng hạn. Thời gian xử lý cố định 12,5 ms thay cho mạng nơ-ron. | Độ trễ ảnh (ms) |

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

**Nói:** Từ giây 8 mạng mất 15 % số gói. Mỗi giây bên nhận gửi một báo cáo RTCP về bên gửi, theo mũi tên nét đứt. Thấy mất trên 2 %, AIMD nhân cỡ ảnh với 0,8, lặp lại sau mỗi báo cáo. Ảnh nhỏ dần nên số gói mỗi ảnh giảm từ sáu xuống có lúc chỉ còn một, và ảnh khó hỏng hơn.

### Bước 8. "AIMD bật": sau khi hết mất gói

**Trường:** Dùng ở slide 13. Cuộn xuống để thấy hai đồ thị, chờ đến sau giây 20. Nét đứt luôn là lượt chạy ngay trước: trong hình là "AIMD tắt", còn ở slide 13 là "Mất gói" của Mạnh. Lúc đó bấm nút "Nét đứt" để ẩn đi cho dễ nhìn.

![Bước 8. "AIMD bật": sau khi hết mất gói](../assets/demo-cn/d2_up.png)

**Nói:** Sau giây 20 mạng tốt lại. Đường tím cho thấy hệ số xuống nhanh nhưng lên chậm, vì phải có ba báo cáo tốt liên tiếp mới tăng thêm 0,05. Cả lượt chỉ mất 10,5 % số ảnh, so với 16,0 % khi AIMD tắt. Đổi lại, ảnh nhỏ hơn. Mời bạn Vinh trình bày tiếp.

### Bước 9. Đọc kết quả cuối

**Trường:** Chờ lượt chạy hết rồi chỉ vào khung kết quả.

![Bước 9. Đọc kết quả cuối](../assets/demo-cn/d2_end.png)

**Nói:** Hai lượt AIMD tắt và bật mất số gói gần như nhau, khoảng 4,4 và 4,6 %. AIMD không làm mạng tốt lên, nó làm mỗi ảnh cần ít gói hơn nên ít ảnh bị mất hơn.

### Bước 10. Giải thích từng khối khi thầy hỏi

**Mạnh và Trường:** Dùng khi thầy hỏi "khối này làm gì". Mạnh trả lời về các khối ở chiều đi; Trường trả lời về Báo cáo RTCP, AIMD và Suy luận AI. Đồ thị thì theo phần chia ở dưới. Có thể bấm cả khi mô phỏng đang chạy.

![Bước 10. Giải thích từng khối khi thầy hỏi](../assets/demo-cn/d2_key.png)

## Đọc đồ thị và nhật ký bên dưới

Khối ở trên cho biết hệ thống hoạt động thế nào. Đồ thị và nhật ký ở dưới là bằng chứng: chúng cho thấy con số thay đổi ra sao theo thời gian. Mỗi đồ thị nên nói theo ba ý: trục ngang là thời gian mô phỏng (giây), từng màu là đại lượng gì, và chỗ nào cần chú ý.

### Dòng thông số

**Mạnh:** Đọc trước khi giải thích, để thầy biết đang chạy trường hợp nào.

![Dòng thông số](../assets/demo-cn/d3_top.png)

**Nói:** Đây là các thông số của lượt này: 15 ảnh mỗi giây, trễ 20 ms, bộ đệm 100 ms. Riêng mức mất gói thay đổi theo thời gian: 0 %, rồi 15 % từ giây 8, rồi lại 0 % từ giây 20.

### Đồ thị khi mất gói

**Mạnh:** Bấm "Mất gói", chạy được ít nhất 10 giây rồi cuộn xuống. Nói về đồ thị 1 và 4.

![Đồ thị khi mất gói](../assets/demo-cn/d3_loss.png)

**Nói:** Đồ thị 1: đường xám là mức đang cài 5 %, đường xanh là tỉ lệ gói mất đo được, đường đỏ là tỉ lệ ảnh mất. Lúc đầu các đường nhảy mạnh vì mới có ít gói, sau đó ổn định. Đường đỏ cao hơn đường xanh khoảng bốn lần vì thiếu một trong năm gói là mất ảnh. Đồ thị 4: ảnh muộn vẫn bằng 0, tức là ảnh hỏng do thiếu gói chứ không phải do đến chậm.

### Đồ thị khi bộ đệm ngắn

**Mạnh:** Bấm "Bộ đệm ngắn", cuộn xuống hai đồ thị dưới.

![Đồ thị khi bộ đệm ngắn](../assets/demo-cn/d3_short.png)

**Nói:** Đường đỏ đếm số ảnh muộn, tăng đều suốt lượt vì cứ khoảng mười ảnh lại có bảy ảnh đến sau hạn. Đường xanh lá là jitter, khoảng 16 ms, lớn so với bộ đệm 20 ms. Độ trễ chỉ 47 ms nhưng AI thường phải dùng kết quả cũ, nên AoI vọt cao.

### Đồ thị khi AIMD bật

**Trường:** Bấm "AIMD bật", chờ sau giây 20 rồi cuộn xuống. Trong hình, lượt trước là "AIMD tắt" nên nét đứt là AIMD tắt.

![Đồ thị khi AIMD bật](../assets/demo-cn/d3_aimd.png)

**Nói:** Đồ thị 2 là hệ số cỡ ảnh. Trước giây 8 mạng tốt nên hệ số tăng nhẹ lên 1,10. Khi mất gói, mỗi báo cáo làm hệ số nhân 0,8, xuống tới mức thấp nhất 0,15. Sau giây 20, cứ ba báo cáo tốt mới tăng 0,05, nên hết lượt mới tới 0,45. Đồ thị 3: độ trễ nằm ngang ở 131 ms, phần lớn là 100 ms chờ trong bộ đệm. AoI hình răng cưa vì nó tăng dần tới khi có kết quả mới; mất ảnh liên tiếp thì răng cưa nhọn cao.

**Dễ nhầm:** Tỉ lệ mất gói và mất ảnh được tính từ đầu lượt. Vì vậy sau giây 20, mạng hết mất gói ngay (đường xám về 0) nhưng đường đỏ và xanh chỉ giảm từ từ. Đó là do cách tính trung bình, không phải mạng còn mất gói.

### Dòng trạng thái và kết quả cuối

**Trường:** Chờ hiện ĐÃ CHẠY XONG rồi đọc khung kết quả.

![Dòng trạng thái và kết quả cuối](../assets/demo-cn/d3_fin.png)

**Nói:** Cả lượt mất 4,6 % số gói và 10,5 % số ảnh, không có ảnh muộn, 89,5 % số ảnh đúng hạn. Độ trễ P95 là 131 ms, nghĩa là 95 % số ảnh có độ trễ không quá mức đó.

- Kết quả cuối bỏ 2 giây đầu, nên có thể lệch một chút so với số đang hiện trong khối.
- "Kiểm tra mô hình: 24/24 đạt" là 24 phép kiểm tra: tính lại jitter, hạn phát, mất gói, AIMD... bằng đoạn mã khác rồi so với kết quả của mô hình. Nó không có nghĩa là mô hình giống hệt mạng thật.
- Dòng cuối trang ghi số bản tin trang đã nhận từ MATLAB. "Từ chối 0" nghĩa là không có bản tin sai định dạng.

### Cửa sổ MATLAB (chỉ có lúc bảo vệ)

**Trường:** Trang luyện tập không có phần này. Cửa sổ tên Dashboard của Simulink có năm đồ thị, vẽ cùng dữ liệu với trang web. Trường chỉ vào đây nếu thầy hỏi MATLAB có đang chạy thật không: hai bên thay đổi cùng lúc.

![Cửa sổ MATLAB (chỉ có lúc bảo vệ)](../assets/demo-cn/d3_scope.png)

Trong Command Window, mỗi lượt in ra vài dòng nhật ký:

| Dòng nhật ký | Ý nghĩa |
| --- | --- |
| Case from the page: loss | MATLAB đã nhận nút vừa bấm trên trang |
| SIMULATED  loss: ... | Tên và mô tả trường hợp đang chạy |
| session ..., seed 1, 31 s of simulation time, pacing 1 | Tên lượt, hạt giống ngẫu nhiên, độ dài lượt; pacing 1 là chạy theo tốc độ thời gian thực |
| stopped at ... s: another case was chosen | Lượt dừng sớm vì đã bấm nút khác, không phải lỗi |
| trace: ... | Tệp lưu toàn bộ số liệu của lượt |
| UDP datagrams: ... sent, 0 failed | Số bản tin MATLAB gửi sang trang web, không phải gói RTP của mô hình |
| checks passed 24/24 | Đạt đủ 24 phép tính lại để kiểm tra mô hình |
| sequence\_loss, frame\_loss, on\_time, late | Mất gói, mất ảnh, đúng hạn, muộn; ghi dạng số thập phân, 0,19 là 19 % |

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

Các câu về trang demo:

| Thầy hỏi | Trả lời |
| --- | --- |
| Đây có phải mạng thật không? | Không, demo này là mô hình mô phỏng trong MATLAB SimEvents. (Demo dự phòng dùng gói RTP thật nhưng trên cùng một laptop, việc mất gói do chương trình gửi chủ động tạo.) Số đo giữa Raspberry Pi và máy tính nằm trong báo cáo. |
| Ảnh và AI có thật không? | Không. Mô hình chỉ tính cỡ ảnh và thời gian xử lý cố định 12,5 ms. (Demo dự phòng dùng ảnh sọc màu do chương trình vẽ, AI giả lập 20 ms.) |
| Đặt 5 % sao chỉ mất 4,3 %? | 5 % là xác suất của từng gói. Một lượt ngắn lệch đi một ít là bình thường. |
| AIMD có làm giảm mất gói không? | Ở đây thì không, vì gói bị bỏ ngẫu nhiên chứ không do nghẽn. Ảnh nhỏ hơn cần ít gói hơn, nên ít ảnh hỏng hơn. |
| Hết mất gói rồi sao đồ thị chưa về 0? | Vì tỉ lệ được tính từ đầu lượt. Số gói mất không tăng nữa, chỉ có tổng số gói tăng nên đường giảm dần. |
| Vì sao AoI hình răng cưa? | AoI là tuổi của kết quả AI mới nhất. Nó tăng theo thời gian, có kết quả mới thì tụt xuống. Mất ảnh thì phải đợi lâu hơn nên nhọn cao hơn. |
| Vì sao độ trễ nằm ngang dù có jitter? | Bộ đệm phát giữ ảnh tới đúng hạn rồi mới đưa đi, nên che được dao động trễ. Đó là mục đích của bộ đệm. |
| Gói chạy trên trang có đúng tốc độ không? | Không. Hình gói được chiếu chậm để dễ nhìn. Các con số và đồ thị mới là kết quả của mô hình. |

## Câu hỏi thầy có thể hỏi về phần phụ trách

Báo cáo ghi cả nhóm cùng tìm hiểu, nên thầy có thể hỏi bất kỳ ai về cả hệ thống. Bạn nào cũng cần tự nói được đoạn này trong khoảng một phút:

Camera chụp ảnh và nén JPEG. Mỗi ảnh được chia thành khoảng năm gói RTP, gửi bằng UDP. Trên đường, gói có thể mất hoặc đến chậm. Bên nhận ghép gói theo số thứ tự và chờ tới hạn phát: thiếu gói thì ảnh bị mất, đủ gói nhưng đến sau hạn thì ảnh bị muộn. Ảnh đúng hạn vào hàng đợi rồi tới AI. Mỗi giây, bên nhận gửi báo cáo RTCP về tỉ lệ mất gói và jitter. Bên gửi dựa vào đó để chỉnh cỡ ảnh theo quy tắc AIMD.

Câu hỏi ngoài phần mình thì trả lời ý chính, rồi mời bạn phụ trách nói thêm. Không chắc con số thì nói sẽ mở báo cáo để xem, không đoán.

### Mạnh: cần nắm chắc

**Báo cáo ghi:** Nghiên cứu thuật toán bộ đệm phát và ước lượng jitter; mô phỏng mất gói và độ sâu bộ đệm; demo.

**Đọc lại:** Mục 2.2, 2.3, 6.3, 6.4, 6.5 của báo cáo.

- Jitter: d = khoảng cách lúc đến − khoảng cách dấu thời gian của hai gói liên tiếp. Sau đó J mới = J cũ + (độ lớn của d − J cũ) / 16.
- Hạn phát của một ảnh = lúc gói đầu tiên của luồng đến + khoảng cách lúc chụp so với gói đầu đó + độ sâu D.
- Xác suất mất ảnh = 1 − (1 − p)ⁿ, với p là tỉ lệ mất gói và n là số gói mỗi ảnh. Với p = 5 % và n = 5 thì khoảng 23 %.

| Thầy hỏi | Trả lời |
| --- | --- |
| Vì sao chia cho 16? | Để làm mượt. Một gói bất thường chỉ làm J đổi 1/16 phần chênh lệch. Đây là hệ số của RFC 3550. |
| Hai máy lệch đồng hồ thì jitter có sai không? | Không. Công thức chỉ dùng khoảng thời gian trên từng máy, không trừ giờ của máy này cho máy kia. |
| Mất nhiều gói thì jitter có tăng không? | Gần như không. Đo thật: không lỗi là 0,17 ms, mất 10 % số gói vẫn chỉ 0,24 ms. Jitter tăng khi độ trễ dao động: độ lệch chuẩn 20 ms cho jitter 16,09 ms. |
| Chọn độ sâu bộ đệm D thế nào? | Theo mức dao động của trễ. Đo thật với độ lệch chuẩn 20 ms: D = 20, 50, 100, 200 ms cho 93,5; 14,3; 0,02 và 0 % ảnh muộn. Chọn 100 ms, vì 200 ms chỉ làm trễ thêm khoảng 100 ms. Nếu trễ chỉ dao động ± 5 ms thì 20 ms đã đủ. |
| Báo cáo ghi 93,5 % ảnh muộn, sao demo chỉ 71,6 %? | Cùng cài đặt trễ và D = 20 ms, nhưng là hai lượt khác nhau. Hạn phát của cả lượt dựa vào gói đầu tiên. Ở lượt demo, gói đầu đến chậm hơn nên mọi hạn phát lùi lại, ít ảnh muộn hơn. Năm lượt đo thật cũng trải từ 81,6 đến 97,0 %. |
| Phụ thuộc một gói đầu tiên như vậy có ổn không? | Không, đó là điểm yếu nhóm đã ghi trong phần hạn chế. Cách sửa là ước lượng mốc từ nhiều gói và chỉnh D theo jitter. |
| Ảnh mất khác ảnh muộn thế nào? | Ảnh mất là không bao giờ đủ gói. Ảnh muộn là đủ gói nhưng sau hạn phát. Tăng D chỉ cứu được ảnh muộn, không cứu được ảnh mất, vì hệ thống không gửi lại gói. |

### Trường: cần nắm chắc

**Báo cáo ghi:** Nghiên cứu thuật toán điều khiển tốc độ AIMD và phản hồi RTCP; mô phỏng khi mạng thay đổi; demo.

**Đọc lại:** Mục 2.4, 2.5, 3.4, 7.4 của báo cáo.

- AIMD: mạng tốt thì cộng thêm một lượng nhỏ, mất nhiều thì nhân với hệ số nhỏ hơn 1.
- Báo cáo RR gồm: tỉ lệ mất từ báo cáo trước, tổng số gói mất, số thứ tự lớn nhất, jitter, LSR và DLSR.
- RTT = lúc nhận RR − LSR − DLSR. LSR là lúc bên gửi phát SR, DLSR là thời gian bên nhận giữ trước khi trả lời.

Hai bộ thông số AIMD, dễ bị hỏi nhất:

|  | Chương trình thật (Bảng 2, slide 11) | Mô hình SimEvents (demo) |
| --- | --- | --- |
| Giảm khi | Mất trên 5 % | Mất trên 2 % |
| Mức giảm | Chất lượng JPEG nhân 0,7; kích thước ảnh nhân 0,9 | Hệ số cỡ ảnh nhân 0,8 |
| Tăng khi | Mất dưới 1 % trong 3 báo cáo liên tiếp và jitter không tăng | Mất không quá 0,5 % trong 3 báo cáo liên tiếp |
| Mức tăng | Chất lượng cộng 5; kích thước cộng 0,05 | Hệ số cộng 0,05 |
| Giới hạn | Chất lượng 20–95; kích thước 0,5–1 | Hệ số 0,15–1,5 |

| Thầy hỏi | Trả lời |
| --- | --- |
| Vì sao tăng thì cộng mà giảm thì nhân? | Tăng từ từ để dò xem mạng còn chỗ không. Giảm nhân để bớt tải ngay khi có dấu hiệu xấu. Nhiều luồng dùng chung đường truyền sẽ tiến tới chia đều (Chiu và Jain). |
| Slide 11 ghi mất trên 5 % thì nhân 0,7. Sao demo lại là 2 % và 0,8? | Cùng thuật toán, hai bộ thông số. Slide 11 là chương trình thật, chỉnh chất lượng JPEG; ns-3 dùng cùng ngưỡng này. Demo là mô hình SimEvents, không nén JPEG nên chỉnh thẳng hệ số cỡ ảnh. Không so trực tiếp số của hai bên. |
| Vì sao phải chờ ba báo cáo tốt mới tăng? | Để chắc là mạng đã tốt lại. Ngưỡng tăng cũng thấp hơn ngưỡng giảm, nhờ đó hệ số không nhảy lên xuống liên tục. |
| Vì sao hồi phục chậm? | Mỗi lần tăng cần ba báo cáo, tức khoảng 3 giây, mà chỉ cộng 0,05. Từ 0,15 về lại 1,00 cần 17 lần, khoảng 51 giây. Đây là hạn chế: trong ns-3 nhóm đặt tiêu chí hồi phục trong 5 giây và không đạt. |
| Báo cáo RTCP bị mất thì sao? | RTCP cũng đi bằng UDP nên có thể mất. Khi đó bên gửi giữ nguyên mức đang dùng và chờ báo cáo sau. |
| Mô phỏng khi mạng thay đổi cho kết quả gì? | Trong ns-3, mất gói đổi mỗi 20 giây: 0, 5, 15 rồi 0 %. Ở đoạn 5 %, ảnh đúng hạn tăng từ 55,2 lên 77,7 %. Ở đoạn 15 %, tăng từ 17,8 lên 61,4 %. Đổi lại ảnh nhỏ hơn. Số này khác demo vì ns-3 dùng 11 gói mỗi ảnh và tính riêng từng đoạn, còn demo khoảng 5 gói và tính cả lượt. |
| AIMD đã đo trên mạng thật chưa? | Chưa. Mới có mô phỏng và chạy thử trên một máy. Trong mọi phép đo giữa hai máy thật, AIMD được tắt để tốc độ gửi không đổi. |
