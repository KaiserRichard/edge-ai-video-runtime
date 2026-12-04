---
title: "Session 2 — C. Kết quả và bằng chứng kỹ thuật"
course: CN
session: 2
part: C
---
# Session 2 — C. Kết quả và bằng chứng kỹ thuật

**25–30 phút phần chính.** Sau 2B, ta đã biết đường đi của frame. Bây giờ hãy dùng số liệu để trả lời: mất gì, chậm ở đâu, cải tiến cơ chế nào và có bằng chứng gì?

| Nhãn | Ý nghĩa |
|---|---|
| MEASURED | Đo trên hệ Pi–laptop, có netem ở các test tương ứng; bảng tổng hợp 5 run/cấu hình |
| SIMULATED | Kết quả SimEvents v2 đã lưu; Stage B seed 1, Stage C seed 11 |
| CALCULATED | Tính từ công thức hoặc số liệu; không phải lần chạy mới |

Nguồn: `cn/rtp/report/hw_tables.md`, `stage_B_results.csv`, `stage_C_results.csv`, [`SIMEVENTS_V2_REPORT.md`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/sim/study_simevents_v2/SIMEVENTS_V2_REPORT.md). Không chạy lại hardware/MATLAB trong bài này.

## C1. Mất packet khác mất frame — T3 (4 phút)

![Đồ thị gốc T3 bên trái, T5 bên phải](../assets/fig/plots/05_netem_frame_loss.png)

Đọc **panel trái**: một frame cần đủ các RTP fragment; thiếu một mảnh có thể mất cả frame. Trục phần trăm packet và frame có mẫu số khác nhau.

| Profile | Sequence loss HW | Frame loss HW | Frame loss sim |
|---|---:|---:|---:|
| loss1 | 1.0% | 4.9% | 4.78% |
| loss5 | 5.2% | 24.0% | 21.91% |
| loss10 | 10% | 41.5% | 40.93% |
| GE burst | 5.3% | 8.8% | 10.34% |

CALCULATED: với mất độc lập, mỗi frame gồm đúng $N$ gói, xác suất mất frame là $1-(1-p)^N$. Dùng mean $N=5.106$ và loss đo $p=0.052$ của loss5 chỉ là xấp xỉ: $1-0.948^{5.106}\approx23.9\%$, gần 24.0% đo được. Với N biến thiên cần lấy kỳ vọng theo phân bố N. GE loss tương quan, không áp trực tiếp công thức độc lập.

<!-- Shared widget: framesuccess -->
<div class="widget" data-widget="framesuccess" data-title="Thay p và so sánh số mảnh cần nhận"></div>

Thử p=15%, so sánh N=6 và N=2: xác suất đủ mảnh lần lượt 37.7% và 72.25%. Giảm số mảnh là một cơ chế giúp AIMD ở C2.

## C2. AIMD: giảm tải, không sửa kênh — Stage B (6 phút)

![Trace size scale trích từ B_adaptive1.mat, nền cam là loss 15%](../assets/fig/revisions/cn2c_aimd_trace.svg)

**SIMULATED:** 15 FPS, link 100 Mb/s, depth 50 ms, service AI 12.5 ms; 50 s capture, warmup 2 s. Đọc từ trên xuống: loss cấu hình 0→15→0% tại 15 và 35 s; scale tăng khi RR sạch, giảm nhân 0.8 khi RR báo mất cao. Giảm lần đầu 16.009 s, tới floor 0.15 ở 25.014 s. Sau khi hết impairment, tăng lại ở 38.013 s; scale cuối capture 0.35 (0.40 ở 50.011 s thuộc drain).

| Loss-step | Fixed | AIMD |
|---|---:|---:|
| Packet gửi (toàn run) | 4557 | 2730 |
| On-time frame | 73.16% | 87.07% |
| AI results (toàn run) | 557 | 657 |
| Mean AoI (ms) | 147.70 | 111.87 |
| Capture→result P95 (ms) | 62.70 | 62.70 |

On-time tăng **13.91 điểm phần trăm**, AoI giảm **24.3%** (CALCULATED). P95 của result thành công không đổi, nhưng result mới đến thường xuyên hơn. Ratio/latency theo cửa sổ quan sát, khác số đếm toàn run. Không kết luận AIMD thay đổi p cấu hình hay giữ nguyên accuracy.

<!-- Shared widget: aimd -->
<div class="widget" data-widget="aimd" data-title="Thử phản hồi RR sạch và RR báo loss"></div>

Thử loss cao hai lần liên tiếp, rồi ba RR sạch: giảm nhanh, tăng chậm. Widget là minh họa luật cập nhật, không phải trace Stage B.

**Bottleneck 0.55 Mb/s:** Stage B capture 20 s, warmup 10 s, drain 15 s, loss 5%. Tải ảnh danh nghĩa $15(6.08-0.2)1200\times8=0.84672$ Mb/s, chưa tính header; lớn hơn capacity. Scale 0.5 còn khoảng 0.42336 Mb/s tải ảnh. Phải cộng header trước khi so capacity.

| SIMULATED | Fixed | AIMD |
|---|---:|---:|
| On-time | 0% | 96.64% |
| Mean jitter (ms) | 22.93 | 2.54 |
| AI results (toàn run) | 0 | 170 |
| Mean AoI (ms) | NaN | 116.97 |

Không có result thì AoI ở run fixed không xác định, không phải 0 ms. Giảm tải giúp serializer bớt backlog. Đây là bottleneck trong mô hình, không phải phép đo link vật lý.

## C3. Chọn playout depth — T4 (4 phút)

![T4: tỷ lệ trễ hạn và latency theo depth](../assets/fig/plots/03_playout_tradeoff.png)

Netem `delay 20ms 20ms distribution normal`, không loss. Tăng depth cho các mảnh nhiều thời gian hơn để đến đủ; đổi lại kết quả cũ hơn.

| Depth (ms) | Late HW | Late sim | P50 HW (ms) | P50 sim (ms) |
|---:|---:|---:|---:|---:|
| 20 | 93.5% | 91.10% | 37.91 | 38.82 |
| 50 | 14.3% | 16.24% | 75.32 | 68.82 |
| 100 | 0% | 0% | 117.68 | 118.82 |
| 200 | 0% | 0% | 216.61 | 218.82 |

100 ms đã hết late quan sát được; 200 ms không cải thiện thêm continuity trong profile này. Jitter receiver vẫn khoảng 15–17 ms; buffer không xóa jitter trên mạng. Với profile d20j5, cả bốn depth đều đạt 100% on-time đo được.

<!-- Shared widget: deadline -->
<div class="widget" data-widget="deadline" data-title="Tăng depth dịch deadline theo lịch media"></div>

Giữ FPS=15, đổi B từ 20→100 ms: deadline mỗi frame dịch thêm 80 ms. Widget tính deadline, không dự đoán tỷ lệ late của T4. Chọn B nhỏ nhất thỏa yêu cầu continuity và latency trên profile cần dùng.

## C4. Packet size, MTU và quality — T5 (4 phút)

Quay lại **panel phải** hình T3/T5 ở C1. Packet nhỏ làm tăng số mảnh/frame; quá lớn có thể gây IP fragmentation. Đừng đồng nhất payload ảnh của SimEvents với RTP payload gồm header riêng trong Python.

| Payload setting | Packet/frame HW | Loss packet HW | Frame loss HW | Frame loss sim |
|---:|---:|---:|---:|---:|
| 500 B | 12.307 | 1.9% | 21.2% | 22.47% |
| 1200 B | 5.232 | 2.0% | 9.8% | 9.90% |
| 1400 B | 5.002 | 2.0% | 9.7% | 9.68% |
| 3000 B | 2.318 | 4.8% | 10.7% | 11.12% |

SOURCE: `cnse2_runtime.m` dùng `ceil((e.size+28)/1480)` lần draw loss cho datagram. Với payload 3000 B, mô hình ước lượng 3 IP fragment; mất độc lập 2%/fragment → mất datagram $1-0.98^3=5.88\%$. Đây là xấp xỉ của mô hình, không phải quy tắc đầy đủ cho mọi header. 1200 B là lựa chọn thận trọng, chưa chứng minh tối ưu toàn cục.

??? info "JPEG quality và bitrate (đọc thêm)"

    ![T5: JPEG quality và bitrate đo được](../assets/fig/plots/06_quality_bitrate.png)

    Quality 30/60/90 cho 5650.4/5777.2/10537.4 B/frame, bitrate 0.679/0.694/1.266 Mb/s (MEASURED). Quan hệ không tuyến tính; scale SimEvents điều khiển byte trực tiếp, Python điều chỉnh quality/resolution. Chưa có số accuracy tương ứng.

## C5. Latest-value: freshness thay vì throughput — T7 (5 phút)

![T7: so sánh FIFO và latest-value trên phần cứng](../assets/fig/plots/07_fifo_latest.png)

| MEASURED | FIFO | Latest |
|---|---:|---:|
| Mean AoI (ms) | 623 | 204 |
| Queue wait P50 (ms) | 440.20 | 16.48 |
| Capture→result P95 (ms) | 621.20 | 191.67 |
| Results/s | 17.63 | 17.52 |

AoI giảm **67.3%** trong khi throughput gần như không đổi. Latest thay frame cũ đang chờ; không hủy inference đang chạy, không làm AI nhanh hơn. T7 dùng synthetic service time trên hardware, không phải ONNX benchmark.

| Evidence | FIFO AoI | Latest AoI | Giảm tương đối |
|---|---:|---:|---:|
| MEASURED T7 | 623 ms | 204 ms | 67.3% |
| SIMULATED Stage C | 566.867 ms | 200.201 ms | 64.7% |

Hardware tính tới khi result về Pi; SimEvents tính khi inference hoàn thành. Cùng xu hướng không đồng nghĩa cùng endpoint hoặc từng giá trị bằng nhau.

<!-- Shared widget: aoi -->
<div class="widget" data-widget="aoi" data-title="AoI khi latency hoặc chu kỳ kết quả thay đổi"></div>

Giữ chu kỳ 100 ms, đổi latency 150→50 ms: AoI lý tưởng 200→100 ms. Đây là công thức kết quả đều đặn, không phải replay T7.

## C6. Đọc latency đúng clock — T9 (3 phút)

<!-- Shared widget: clocks -->
<div class="widget" data-widget="clocks" data-title="CN-T9: chọn clock, cấu hình và percentile"></div>

MEASURED, `noloss_D50` (trung bình per-run percentile):

| Thành phần | P50/P95 (ms) | Clock |
|---|---:|---|
| Capture→first send | 0.07 / 0.09 | Pi |
| First send→result receipt | 67.84 / 72.95 | Pi |
| Tổng capture→result receipt | 67.91 / 73.03 | Pi |
| Playout wait | 50.26 / 50.54 | Laptop |
| AI queue wait | 0.12 / 0.13 | Laptop |
| Inference | 12.51 / 12.93 | Laptop |

Bấm P95 và mũi tên mạng: không đo riêng one-way khi hai clock chưa đồng bộ. Kiểm tra tổng Pi theo từng frame, sai số tối đa 0.000 ms theo độ chính xác bảng; không cộng/trừ percentile để suy ra delay một chiều. Các đoạn nhỏ trong widget không theo tỷ lệ tuyệt đối.

??? info "Bằng chứng bổ sung và giới hạn validation"

    T2 Ethernet: 100% on-time, P50/P95 66.62/72.20 ms; T6 Wi-Fi D50: 96.6%, 102.24/144.72 ms (MEASURED; không phải so sánh kiểm soát riêng loại link).

    Báo cáo v2: 24 trace oracle/run; A 120/120, B 240/240, C 672/672. 31/31 regression tests. Đây là kiểm tra mô hình với tham chiếu, không phải xác nhận mọi hardware metric. Các case B_queue và C_T7 có khác biệt v1/v2 khi event trùng thời điểm; tie check ±1 ns cho 32/32 metric rows trùng. T8 hardware ABR chưa có kết quả trong bộ nguồn này.

## Tự kiểm tra

<div class="quiz" markdown>
<p class="quiz-q">T3 loss5: 5.2% packet loss nhưng 24% frame loss. Vì sao?</p>

- [ ] Hai tỷ lệ phải bằng nhau, bảng sai
- [x] Một frame cần nhiều fragment sống sót
- [ ] Mọi gói đều có 24% xác suất mất

<div class="quiz-why" markdown>
Hai mẫu số khác nhau; nhiều mảnh tạo nhiều cơ hội mất frame.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Stage B: AIMD tăng on-time dù loss cấu hình vẫn 15% trong impairment. Vì sao?</p>

- [x] Giảm số mảnh và offered load
- [ ] Sửa netem từ 15% thành 0%
- [ ] Tăng tốc inference

<div class="quiz-why" markdown>
AIMD giảm size scale; không điều khiển xác suất mất cấu hình.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">T4: tại sao không mặc định depth 200 ms?</p>

- [ ] Buffer luôn làm mất packet
- [ ] 200 ms xóa jitter trên mạng
- [x] 100 ms đã hết late quan sát được; 200 ms thêm latency

<div class="quiz-why" markdown>
Kết quả chỉ áp dụng profile thử; chọn theo latency budget và continuity.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Vì sao 3000 B chưa chắc tốt hơn 1200 B?</p>

- [ ] 3000 B luôn có nhiều RTP packet/frame hơn
- [x] IP fragmentation làm tăng rủi ro mất datagram
- [ ] 1200 B bảo đảm không loss

<div class="quiz-why" markdown>
Mất một IP fragment có thể mất cả datagram; cần phân biệt IP với RTP fragment.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">T7 cho thấy latest-value cải thiện điều gì?</p>

- [x] Freshness, với throughput gần như không đổi
- [ ] Neural network nhanh hơn gấp ba
- [ ] Không còn bỏ frame nào

<div class="quiz-why" markdown>
AoI 623→204 ms, results/s 17.63→17.52. Service time synthetic.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Có thể lấy timestamp nhận ở laptop trừ timestamp gửi ở Pi để đo one-way delay không?</p>

- [ ] Có, miễn cùng đơn vị ms
- [ ] Có, nếu lấy P95
- [x] Không, nếu hai clock chưa được đồng bộ phù hợp

<div class="quiz-why" markdown>
Khoảng cùng clock hợp lệ; phép trừ chéo chứa clock offset và drift.
</div>
</div>

??? question "Ba câu bảo vệ (tự trả lời trước khi mở)"

    **1. Cải tiến nào đã có bằng chứng vật lý?** T7 latest-value giảm AoI 67.3% trong profile thử. Stage B AIMD là SIMULATED, chưa có T8 hardware ABR ở bộ nguồn này.

    **2. Tại sao P95 không đổi mà AoI giảm?** P95 chỉ xét độ trễ result thành công trong cửa sổ; AoI còn phụ thuộc khoảng chờ giữa các result. Không dùng P95 làm đại diện duy nhất cho freshness.

    **3. SimEvents có thay hardware được không?** Không. Nó tái tạo xu hướng T3/T4/T5/T7 và cho phép kiểm tra cơ chế; khác clock endpoint, workload và seed. Cần test phần cứng đúng profile trước khi khẳng định tính tổng quát.

Tiếp theo: Session 2D — tổng hợp và bảo vệ kết quả.
