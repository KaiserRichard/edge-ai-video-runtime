---
title: "Session 2 — B. Đi qua mô hình SimEvents v2 thực tế"
course: CN
session: 2
part: B
---
# Session 2 — B. Đi qua mô hình SimEvents v2 thực tế

**25–30 phút phần chính.** Mục tiêu: lần theo một ảnh từ camera đến kết quả AI, giải thích từng subsystem và chỉ ra vòng phản hồi điều chỉnh tải mạng. Nối tiếp [2A — lịch sự kiện](02-A-simevents-theory.md) và [1B — RTP trong sản phẩm](01-B-cn-mechanisms.md).

## B1. Bản đồ mô hình: ảnh đi đâu, báo cáo về đâu?

![Mô hình CN SimEvents v2 thực tế](../assets/fig/simevents/CN_simevents_v2.png)

*SOURCE — `CN_simevents_v2.slx`. Bấm phóng to hình. Đọc hàng trên từ trái sang phải; hàng giữa từ phải sang trái.*

- **RTP thuận:** Frames → Sender Queue → RTP Packetizer → Serialization → Channel → Receiver → Inference.
- **RTCP ngược:** Receiver sinh RR mỗi giây; RR qua kênh ngược về máy gửi.
- **Điều khiển:** Observations đọc RR mới → Stateflow AIMD → Feedback tick → Frames. Dashboard chỉ quan sát.

Dây entity (nét đôi) mang đối tượng theo sự kiện; dây signal (nét đơn) mang giá trị như hệ số `rate`. Không phải mọi khối đều chạy mỗi 1 ms: gói tin di chuyển theo lịch sự kiện, còn vòng điều khiển lấy mẫu 1 ms.

Mô hình không mang pixel JPEG hay chạy mạng neural thật. `CNSE2Entity` chứa metadata đủ để tính kích thước, thời gian, mất mảnh và độ tươi thông tin. Cùng một kiểu entity được dùng cho frame, packet và RR.

??? note "Đào sâu — 18 trường entity (SOURCE)"
    | Nhóm | Trường |
    |---|---|
    | Frame | `frame`, `size`, `capture` |
    | RTP | `seq`, `rtpTimestamp`, `SSRC` |
    | Phân mảnh | `fragment`, `count`, `marker` |
    | Thời gian | `sentAt`, `forwardDelay`, `arrival`, `deadline` |
    | Receiver | `jitterMs`, `complete` |
    | Routing và RR | `route`, `rr`, `reverseDelay` |

    Tất cả kiểu double; `rr` là vector 1×7. `size` ban đầu là byte ảnh, sau packetizer là byte payload từng mảnh. `complete` chỉ bằng 1 ở thực thể làm bộ đếm vừa đủ mảnh. `route` chọn cổng ra. Mã xây dựng model: `build_cn_simevents_v2.m`.

## B2. Từ ảnh đến hàng đợi máy gửi

![Frames — nguồn ảnh theo đồng hồ và scale AIMD](../assets/fig/simevents/CN_simevents_v2__Frames.png)

**Frames** sinh ảnh theo chu kỳ `1/c.fps`. Mặc định SOURCE: 15 FPS, payload ảnh 1200 B, `meanPackets=6.080`, `rate=1`, capture 65 s rồi drain 2 s. Kích thước thay đổi theo seed; AIMD thay đổi kích thước ảnh tương lai chứ không đổi FPS.

Với một lần bốc được 6 mảnh tương đương, đuôi bằng 0,8 payload: kích thước gốc là \(5\times1200+960=6960\) B. Với scale \(r=0.5\), còn 3480 B. Không phải mọi frame mặc định đều có 6960 B.

<!-- WIDGET: framesize -->
<div class="widget" data-widget="framesize" data-base="6960" data-payload="1200" data-title="Thử giảm byte ảnh, giữ FPS"></div>

Đặt r = 0,5 rồi dự đoán số gói: 3 thay vì 6. Điều này giảm tải và số mảnh phải sống sót.

![Sender Queue — admission, hàng đợi và service](../assets/fig/simevents/CN_simevents_v2__Sender_Queue.png)

**Sender Queue** tách producer (camera) khỏi consumer (xử lý phía gửi). Nếu 30 FPS, mỗi ảnh cần 50 ms xử lý, năng lực chỉ \(\mu=1/0.05=20\) ảnh/s, tải \(\rho=\lambda/\mu=1.5\). Không thể xử lý đủ mọi ảnh trong chế độ này.

| Chính sách trong v2 | Khi có ảnh mới và hàng đợi đầy |
|---|---|
| FIFO | Admission loại ảnh mới; giữ thứ tự ảnh đã chờ; capacity mặc định 8 ảnh chờ |
| Latest-value | Một chỗ chờ, ghi đè ảnh đang chờ bằng ảnh mới |

Cả hai không hủy ảnh đang được service. Capacity không tính ảnh đang xử lý. `Sender processing` dùng `c.senderService` (mặc định 0 s; Stage B có case 50 ms). **Mất do hàng đợi khác mất do mạng.**

??? note "Mở thêm: tải hàng đợi và mã sinh ảnh"
    <!-- WIDGET: queue -->
    <div class="widget" data-widget="queue" data-title="Thử tải λ/μ"></div>

    Widget chỉ tính tải. ρ = 1 là biên, không bảo đảm hàng đợi ổn định khi có biến động; FIFO hữu hạn sẽ loại ảnh khi đầy, không tăng vô hạn.

    ![sizeScale đọc dây feedback](../assets/fig/simevents/CN_simevents_v2__Frames__sizeScale_reads_the_AIMD_wire.png)

    `cnse2_runtime('frame',scale)` bốc `n=floor(meanPackets)+(rand<mod(meanPackets,1))` (ký hiệu rút gọn từ mã gốc). Tail mặc định 0,8 payload; nếu có `meanBytes` thì tính tail từ cấu hình. Byte ảnh là `max(1,round(((n-1)*payload+clampedTail)*rate))`. Tail được chặn trong [1,payload].

## B3. Packetizer, serializer và kênh mạng

![RTP Packetizer — Count fragments, Make N copies, Stamp RTP header](../assets/fig/simevents/CN_simevents_v2__RTP_Packetizer.png)

**RTP Packetizer** biến một entity ảnh thành nhiều entity packet. Với 6960 B và payload ảnh \(P=1200\) B:

\[
N=\left\lceil\frac{6960}{1200}\right\rceil=6,\qquad L_k=\min(P,6960-(k-1)P).
\]

| Mảnh | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|---:|
| Byte ảnh | 1200 | 1200 | 1200 | 1200 | 1200 | 960 |
| Seq (ví dụ) | 0 | 1 | 2 | 3 | 4 | 5 |
| Marker | 0 | 0 | 0 | 0 | 0 | 1 |

`Count fragments` tính N và timestamp; `Make N copies` nhân entity, bản gốc đi Terminator; `Stamp RTP header` gán seq, size, marker. Seq quay vòng 65536, SSRC = 20261119. Timestamp chung của một ảnh là `mod(round(capture*90000),2^32)`. 15 FPS cho khoảng 6000 tick giữa hai ảnh liên tiếp; timestamp không phải giờ gói tới.

!!! warning "Hai quy ước payload khác nhau"
    SimEvents: 1200 B **dữ liệu ảnh** mỗi mảnh, cộng 48 B khi tính serialization. Python RTP ở 1B dùng giới hạn RTP payload gồm cả header phân mảnh. Không lấy số mảnh của một quy ước áp vào quy ước kia.

![Hai gói nối tiếp trên link, nhiều gói cùng truyền lan](../assets/fig/simevents/cn2b_link_timespace.svg)

*CALCULATED — hai gói 1200 B + 48 B overhead trên link 1 Mb/s, trễ truyền lan giả định 20 ms. Trục thời gian đi xuống. Hai mép hình bình hành là bit đầu và bit cuối. Đây là hình vật lý minh họa, không phải trace SimEvents mới.*

**Serialization** trả lời mất bao lâu để đẩy hết bit lên link:

\[
t_{ser}=\frac{8(L_k+48)}{C}.
\]

Ở 100 Mb/s, một gói đầy mất 0,09984 ms; sáu gói của ảnh trên mất \(8(6960+6\times48)/10^8=0.57984\) ms. Ở 0,55 Mb/s, riêng một gói đầy mất 18,15 ms. Trễ này khác trễ truyền lan trong Channel.

<!-- WIDGET: serialization -->
<div class="widget" data-widget="serialization" data-title="Thử thay bitrate link"></div>

![Serialization — Packet FIFO và Link serializer](../assets/fig/simevents/CN_simevents_v2__Serialization.png)

`Packet FIFO` vô hạn, `Link serializer` capacity 1. Gói sau chờ gói trước rời serializer; nhiều gói đã rời serializer có thể cùng nằm trên kênh. Hàng đợi vô hạn là giả định mô hình, không phải NIC thật.

![Channel — bốc loss và delay, chia trễ nền với trễ dư](../assets/fig/simevents/CN_simevents_v2__Channel.png)

**Channel:** `Seeded loss draw` chọn đi tiếp hoặc `Netem drops`; gói sống sót được bốc delay. `Entity Transport Delay` giữ phần trễ nền bảo đảm; `Per-packet delay remainder` (capacity Inf) giữ phần còn lại. Công thức service còn lại là `max(0,forwardDelay-(t-sentAt))`. `sentAt` ở đây là thời điểm **sau serializer**, không phải giờ capture. Có thể đảo thứ tự nếu delay khác nhau (`preserveOrder=false` mặc định).

Nếu mất độc lập với xác suất p trên từng gói và cần tất cả N mảnh, \(P(\text{đủ mảnh})=(1-p)^N\). Với p=15%, 6 mảnh cho 37,7%, 2 mảnh cho 72,25%. Đây là xác suất đủ mảnh, chưa xét deadline.

??? note "Đào sâu — mô hình ngẫu nhiên SOURCE"
    `course.Loss`: Bernoulli hoặc Gilbert–Elliott (good không mất, bad mất, chuyển trạng thái sau khi phát kết quả). Với \(p_{GB},p_{BG}\), xác suất trạng thái bad dừng là \(p_{GB}/(p_{GB}+p_{BG})\). Không áp dụng công thức mất độc lập cho burst loss.

    `lossDraw` thực hiện `ceil((size+28)/1480)` lần bốc mất theo mảnh IP xấp xỉ; payload 1200 B tương ứng một lần bốc. Đây không phải công thức overhead +48 của serializer. `lossSteps` đổi p theo thời điểm trong chế độ Bernoulli; GE dùng xác suất chuyển trạng thái.

    `course.Delay` lấy `max(0,base+jitter*z)`, z chuẩn hoặc uniform [-1,1]. `preserveOrder` tùy cấu hình chặn đảo thứ tự. `transportFloor=1e-6` s nên trễ vật lý mô hình có sàn nhỏ; không coi mọi delay bằng 0 tuyệt đối. Seed camera +100, loss +200, delay +300; loss ngược +600, delay ngược +700. Tách chuỗi giúp tái lập, không thay cho kiểm chứng trên mạng thật.

## B4. Receiver — đủ mảnh chưa, có kịp hạn không?

![Receiver native — Arrival, deadline, buffer, reassembly và đồng hồ RR](../assets/fig/simevents/CN_simevents_v2__Receiver.png)

`Arrival` chạy khi packet tới, gọi ba hàm native: `rfcJitter`, `playoutDeadline`, `fragmentCounter`. Kết quả quyết định packet có thể vào playout buffer hay bị loại. Ba bài toán khác nhau: đo nhịp đến, đặt lịch phát và xác nhận đủ mảnh.

**1. Jitter:** nếu media cách nhau 66,67 ms nhưng gói quan sát tới cách nhau 76,67 ms, chênh lệch D = 10 ms. Với J trước bằng 0 thì J mới = 0,625 ms. Công thức RFC 3550 trong code tính bằng tick 90 kHz rồi đổi ms:

\[
D=(t_j-t_i)90000-\Delta TS,\qquad J\leftarrow J+\frac{|D|-J}{16}.
\]

\(\Delta TS\) có xử lý wrap 32 bit. J không phải latency, cũng không phải độ lệch chuẩn; các packet cùng ảnh có timestamp bằng nhau nhưng vẫn có khoảng đến khác 0.

**2. Deadline:** neo theo packet đầu tiên thực sự tới, không đặt lại theo từng gói mới. Giả sử anchor = 20 ms, depth = 50 ms, FPS=15. Hai ảnh liên tiếp có deadline 70 và 136,67 ms.

\[
d_i=t_{anchor}+\frac{TS_i-TS_0}{90000}+B.
\]

<!-- WIDGET: deadline -->
<div class="widget" data-widget="deadline" data-title="Đổi depth và lịch phát media"></div>

**3. Đủ mảnh:** marker chỉ báo mảnh cuối theo thứ tự gửi, không xác nhận các mảnh khác đã tới. Native `fragmentCounter` tăng bộ đếm theo frame và gán `complete=1` ở mảnh làm bộ đếm vừa bằng N. Mô hình không tạo bản sao gói mạng; đây là bộ đếm đơn giản, không phải bộ ghép byte JPEG chịu duplicate/restart tổng quát.

![Đường đi thời gian của hai mảnh và mốc phát](../assets/fig/simevents/cn2b_playout_timespace.svg)

*CALCULATED — ví dụ hai mảnh, anchor 20 ms, depth 50 ms, deadline 70 ms. Trường hợp trái: mảnh cuối đến 45 ms; trường hợp phải: đến 80 ms. Cả hai dùng cùng lịch phát.*

Khi đến muộn hơn deadline (có dung sai số 1e-12 s), mảnh đi `Late fragments`. Mảnh đúng hạn chờ đến deadline trong `Playout buffer` vô hạn. Chỉ entity có `complete=1` được qua `Frame complete?` tới `Frame to AI`; các entity khác đi `Merged or incomplete`. Vì thế một frame đủ và đúng hạn tạo đúng một lượt AI; thiếu mảnh hoặc mảnh hoàn thành đến muộn thì không có lượt AI cho frame đó.

<!-- WIDGET: fragments -->
<div class="widget" data-widget="fragments" data-count="6" data-title="Giữ marker nhưng bỏ một mảnh khác"></div>

Thử bật P6 ★ rồi tắt P2. Cờ đủ mảnh vẫn bằng 0. Widget này chỉ thử đủ mảnh (★ đánh dấu vị trí marker, không tự xác nhận marker đã tới), chưa tính deadline; đối chiếu hình trên để hiểu điều kiện thứ hai.

??? note "Đào sâu — ba hàm Simulink và jitter filter"
    ![rfcJitter native](../assets/fig/simevents/CN_simevents_v2__Receiver__RFC_3550_jitter.png)
    ![playoutDeadline native](../assets/fig/simevents/CN_simevents_v2__Receiver__Playout_deadline.png)
    ![fragmentCounter native](../assets/fig/simevents/CN_simevents_v2__Receiver__Fragment_counter.png)

    <!-- WIDGET: jitter -->
    <div class="widget" data-widget="jitter" data-title="Thử đáp ứng jitter với |D| cố định"></div>

    Code `got(mod(frame,65536)+1)` dùng bộ đếm persistent; không deduplicate tại hàm native. `cnse2_runtime('receive')` còn ghi trace và đối chiếu với thư viện Depacketizer. Mô hình hữu hạn, một nguồn, không nhằm bao phủ mọi trường hợp RTP thật.

## B5. Inference — kết quả mới có thực sự tươi?

![Inference — AI admission, waiting frames, service, result](../assets/fig/simevents/CN_simevents_v2__Inference.png)

Khi frame đã phát đúng hạn, nó vẫn phải chờ AI. `Inference service` có service time cố định `c.samples(1)`; mặc định 12,5 ms, Stage B queue dùng 50 ms. Cùng luật FIFO/latest với Sender Queue; không hủy service đang chạy.

Một frame có capture c, kết quả tại r thì latency \(L=r-c\). AoI tại thời điểm t là \(A(t)=t-u(t)\), với u(t) là capture mới nhất trong các kết quả đã hoàn thành. AoI tăng khi không có kết quả mới, giảm khi nhận kết quả tươi hơn. Chưa có kết quả thì AoI chưa xác định (NaN trong dashboard). Với kết quả đều, latency cố định L và chu kỳ kết quả T, mean AoI = L+T/2.

<!-- WIDGET: aoi -->
<div class="widget" data-widget="aoi" data-title="Thử độ trễ và khoảng cách giữa kết quả"></div>

Giữ T=100 ms, giảm L từ 150 xuống 50 ms: AoI trung bình từ 200 xuống 100 ms trong ví dụ đều đặn. Công thức này không thay thế tích phân trên trace thực khi có mất hoặc kết quả không đều.

| Stage B (SIMULATED) | FIFO | Latest |
|---|---:|---:|
| P95 capture-to-result | 500,20 ms | 133,53 ms |
| Mean AoI | 516,87 ms | 150,20 ms |
| Kết quả AI (đếm toàn run) | 248 | 241 |
| Frame on-time (Receiver) | 100% | 100% |

Nguồn `B_queue_fifo`, `B_queue_latest`: 30 FPS, service 50 ms, capture 12 s, warm-up 2 s, seed 1. Đây là số lưu trong v2, không phải benchmark AI thật. Latest giảm độ cũ bằng cách thay ảnh chờ, không tăng tốc service. Count toàn run không được chia tùy tiện cho cửa sổ metric để kết luận throughput.

??? note "Đào sâu — sự kiện trùng thời điểm"
    Ở 30 FPS và service 50 ms, một số lần release frame và completion inference trùng thời điểm. Native v2 xử lý completion trước release trong các trace được báo cáo; chính sách tie có thể đổi frame được chọn. Xem SIMEVENTS_V2_REPORT, phép kiểm ±1 ns. Không mặc nhiên áp quy tắc tie đó cho mọi mô hình.

## B6. RTCP và AIMD — đóng vòng điều khiển

![RTCP Reverse Path — loss, propagation và RR at sender](../assets/fig/simevents/CN_simevents_v2__RTCP_Reverse_Path.png)

Receiver sinh RR mỗi 1 s (không sinh tại t=0). RR là metadata 7 số, không phải datagram RTCP thật. `course.ReceiverReport` tính loss theo khoảng giữa hai lần report từ sequence đã quan sát. Với 100 gói expected, 85 received, field `fraction=floor(256*15/100)=38`; phía gửi đọc `38/256≈14,84%`, không phải số 15.

`RTCP Reverse Path` có loss và delay riêng. RR tới `RR at sender` mới được đưa vào pending queue; số RR delivered tăng. `Observations` lấy một RR pending mỗi tick 1 ms nếu có báo cáo mới, còn không trả vector 0. Mất mọi RR thì sender không nhận được thông tin để điều chỉnh.

![AIMD Stateflow native](../assets/fig/simevents/CN_simevents_v2__AIMD.png)

Stateflow khởi tạo rate=1, clean=0. Chỉ cập nhật nếu `enabled>0` và `rr(1)>0`. Luật SOURCE trên tỷ lệ loss **đã lượng tử hóa** \(q=rr(2)/256\):

| Điều kiện | Hành động |
|---|---|
| q > 2% | r = max(0,15; 0,8r), clean=0 |
| q ≤ 0,5% | clean tăng; đủ 3 RR sạch thì r = min(1,5; r+0,05), reset clean |
| Còn lại | Giữ r, reset clean |
| Không có RR hợp lệ | Giữ r và clean |

<!-- WIDGET: aimd -->
<div class="widget" data-widget="aimd" data-title="Gửi từng RR hợp lệ, quan sát hệ số ảnh"></div>

Gửi hai RR 15%: r=1→0,8→0,64. Sau đó gửi 3 RR 0%: r=0,69. Mỗi lần bấm là một RR hợp lệ, không phải tick 1 ms. `Feedback tick` là Unit Delay 1 ms, đưa rate về Frames; không phải transport delay của packet. Không sửa kích thước frame đã sinh.

| Dashboard | Ý nghĩa SOURCE |
|---|---|
| Target payload Mb/s | scale × FPS × meanBytes × 8 / 1e6 (tải mục tiêu, không phải goodput) |
| Channel loss | dropped / sent tích lũy từ kênh thuận, không phải fraction loss từng RR |
| RFC jitter ms | J từ receiver |
| Playout occupancy | số frame đủ, đúng hạn, đang chờ phát; không đếm mọi mảnh |
| AI-result AoI ms | thời gian hiện tại − capture mới nhất đã có kết quả |

![Dashboard Stage B đã lưu](../assets/fig/simevents/Stage_B_Dashboard.png)

| Stage B loss-step (SIMULATED) | Fixed | AIMD |
|---|---:|---:|
| On-time | 73,16% | 87,07% |
| Mean AoI | 147,70 ms | 111,87 ms |
| P95 capture-to-result | 62,70 ms | 62,70 ms |

`B_adaptive0/1`: capture 50 s, seed 1, loss 0→15% tại 15 s→0 tại 35 s. AIMD có thể giúp vì ảnh ít mảnh hơn, không phải sửa kênh. Không kết luận ảnh nhỏ hơn vẫn giữ độ chính xác AI: model không đánh giá chất lượng ảnh. Python thật dùng JPEG quality/resolution và guard riêng, không đồng nhất với scalar `rate` trong v2. Sang [2C](02-C-cn-evidence.md) sẽ đọc toàn bộ kết quả.

??? note "Đào sâu — RR và feedback"
    Vector `[valid fraction jitter cumulative highest 0 0]`; jitter ở tick 90 kHz, cumulative loss và highest extended seq. Không có probation/restart đầy đủ, duplicate được đếm trong RFC received count, không thấy các packet mất trước seq đầu hay sau seq cao nhất đã nhận. Nếu chưa có seq nào, RR valid=0. Lịch RR sinh 1 s không bảo đảm RR đến đều 1 s; có thể có nhiều báo cáo pending. `CNSE2Monitor` poll mỗi 1 ms, không dùng lại RR cũ.

    Stage B reverse-all-lost: 8 RR sinh, 0 đến; rate cuối 1 dù kênh thuận loss 15%. Nguồn `B_reverse_all_lost`. Vòng kín cần phản hồi hợp lệ; mô hình không có luật tự giảm khi RR vắng mặt.

---

## Trắc nghiệm — kiểm tra đường đi của ảnh

<div class="quiz" markdown>
<p class="quiz-q">1. Scale r=0,5 cho ảnh gốc 6960 B. Packetizer v2 tạo bao nhiêu gói?</p>

- [ ] 2
- [x] 3
- [ ] 6

<div class="quiz-why" markdown>
3480 B chia thành 1200 + 1200 + 1080 B. Làm tròn lên số mảnh, không nhầm với byte.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">2. Vì sao Link serializer capacity 1, còn Per-packet delay remainder capacity Inf?</p>

- [ ] Link bitrate vô hạn
- [x] Đẩy bit từng gói nối tiếp, nhưng nhiều gói có thể cùng truyền lan
- [ ] Channel không có trễ

<div class="quiz-why" markdown>
Serialization và propagation là hai cơ chế khác nhau. Capacity Inf không có nghĩa bitrate vô hạn.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">3. Năm mảnh đến đúng hạn, mảnh hoàn thành đến sau deadline. Frame đi đâu?</p>

- [ ] Marker cho phép đưa frame sang AI
- [ ] Receiver tự dời deadline
- [x] Mảnh cuối bị loại, năm mảnh còn lại không có complete=1; không phát frame

<div class="quiz-why" markdown>
Đủ mảnh và đúng hạn là hai điều kiện bắt buộc. Deadline không dời theo mảnh muộn.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">4. Vì sao Stateflow chạy 1 kHz nhưng không giảm rate 1000 lần cho một RR xấu?</p>

- [x] Observations chỉ đưa mỗi RR pending ra một lần; tick không có RR trả vector 0
- [ ] RTP clock 90 kHz khóa rate
- [ ] Stateflow tự tắt khi rate dưới 1

<div class="quiz-why" markdown>
Điều kiện rr(1)>0 và adaptive enabled chặn cập nhật khi không có báo cáo hợp lệ.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">5. Đổi FIFO sang latest làm AoI giảm bằng cách nào?</p>

- [ ] Tăng năng lực CPU
- [x] Thay frame cũ đang chờ bằng frame mới, không đổi service time
- [ ] Loại bỏ trễ truyền lan

<div class="quiz-why" markdown>
Latest ưu tiên độ tươi thay vì giữ đủ mọi frame; không hủy frame đang xử lý.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">6. Nếu mất toàn bộ RR ở kênh ngược nhưng kênh thuận vẫn mất gói, AIMD v2 làm gì?</p>

- [ ] Luôn tự giảm rate theo loss tại Dashboard
- [x] Không có RR hợp lệ nên giữ rate
- [ ] Tự tăng FPS

<div class="quiz-why" markdown>
Dashboard quan sát loss thực của simulator, còn AIMD chỉ nhận RR đã được chuyển về. Không có cơ chế fallback tự giảm rate trong luật này.
</div>
</div>

## Câu thầy có thể hỏi

??? question "Tại sao cần ba bộ đệm Sender, Playout và AI?"
    Thưa thầy, Sender chờ năng lực xử lý phía gửi; Playout chủ động giữ gói tới lịch phát để hấp thụ jitter; AI chờ tài nguyên tính toán. Chúng phục vụ ba bài toán khác nhau, nên không gộp thành một hàng đợi được. Latest giảm tuổi thông tin nhưng không sửa được packet đã mất.

??? question "Nhận marker cuối nhưng thiếu mảnh thì sao? Nếu mảnh cuối muộn thì sao?"
    Thưa thầy, marker không bảo đảm đã đủ mảnh. Bộ đếm phải đạt N và mảnh hoàn thành phải qua Deadline check. Nếu đến muộn, mảnh đó bị loại; các mảnh còn lại không mang cờ complete nên không phát sang AI.

??? question "AIMD làm tăng tỷ lệ đúng hạn dù loss vẫn 15% bằng cách nào?"
    Thưa thầy, AIMD giảm byte ảnh nên giảm số mảnh phải sống sót; xác suất đủ mảnh tăng theo (1-p)^N trong trường hợp mất độc lập. Nó cũng giảm tải serialization nếu link nghẽn. Đây không phải sửa xác suất mất của kênh hay chứng minh độ chính xác nhận diện AI giữ nguyên.

## Nguồn và bước tiếp theo

- SOURCE: repo `sim/study_simevents_v2/build_cn_simevents_v2.m`, `cnse2_runtime.m`, `CNSE2Monitor.m`, `cnse2_run.m`, `run_cn_simevents_v2_study.m`; `sim/study_simevents/cnse_config.m`, `sim/+course/{defaults,Loss,Delay,ReceiverReport}.m`. Các hình native đã có trong site.
- SIMULATED: [Stage B CSV](../assets/sim/study_simevents_v2/stage_B_results.csv), [SIMEVENTS_V2_REPORT](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/sim/study_simevents_v2/SIMEVENTS_V2_REPORT.md). Không có lần đo phần cứng mới.
- Kiến thức chuẩn: [MathWorks — Entities](https://www.mathworks.com/help/simevents/gs/role-of-entities-in-simevents-models.html), [Entity Replicator](https://www.mathworks.com/help/simevents/ref/entityreplicator.html), [Event actions](https://www.mathworks.com/help/simevents/ug/events-and-event-actions.html), [RFC 3550 §6.4.1](https://www.rfc-editor.org/rfc/rfc3550#section-6.4.1).

Tiếp theo: [2C — Kết quả và bằng chứng kỹ thuật](02-C-cn-evidence.md).
