---
title: "Session 3 — C. Đọc bằng chứng Linux và độ mới dữ liệu"
course: OS
session: 3
part: C
prerequisites: ["03-A-linux-theory", "03-B-linux-pipeline"]
---
# SESSION 3 — PART C: Thí nghiệm và kết quả Linux

**25–30 phút phần chính** · 27 phút theo C1–C6. Các note là phần tra cứu tùy chọn.

## C1. Đọc đúng đại lượng trước khi so số (4 phút)

![Ranh giới các phép đo Linux](../assets/fig/os_report/os3c_metric_boundaries.svg)

**CONCEPTUAL —** Hình trên tách phép đo timer khỏi đường đi của một frame. Mũi tên chỉ ranh giới đo, không biểu diễn độ dài theo tỷ lệ thời gian.

| Metric | Đo từ đâu đến đâu? |
|---|---|
| Wake-up latency | Deadline timer → luồng được chạy. |
| Model-call latency | Bắt đầu → kết thúc lời gọi model đồng bộ. |
| Pipeline service | Input → inference hoàn thành, gồm cả chờ. |
| Delivery latency | Input → endpoint nhận kết quả; phải ghi PTY hay MCU. |
| Reception age | Tuổi kết quả tại thời điểm nhận; một mẫu theo sự kiện. |
| Held-value AoI | Tuổi thông tin mới nhất đang giữ, tăng cả khi không nhận thêm. |

P50 là trung vị; P99 mô tả đuôi cao của phân bố. Max là giá trị lớn nhất quan sát, không phải giới hạn trường hợp xấu nhất. Khi đọc một bảng, hãy xác định đơn vị (µs hay ms), ranh giới đo và cách tổng hợp qua các lần chạy. Ví dụ 60 ms service không có nghĩa model mất đúng 60 ms: frame có thể đã chờ trước khi bắt đầu xử lý. PTY là endpoint phần mềm, không có đường UART vật lý hay MCU.

Một cách tự kiểm tra: nếu đổi receiver từ PTY sang MCU, đoạn input → inference done vẫn có cùng định nghĩa, nhưng đoạn input → RX thay đổi cả cơ chế truyền và miền clock. Phải kiểm tra đồng bộ trước khi trừ timestamp hai thiết bị.

**Chốt:** cùng tên latency nhưng khác ranh giới thì không so trực tiếp, càng không cộng các P99 để suy ra P99 toàn hệ thống.

??? note "Tra cứu — percentile và tập mẫu"
    Với nearest rank, sắp xếp n mẫu và chọn vị trí \(\lceil pn\rceil\), với p là tỷ lệ từ 0 đến 1. Benchmark inference dùng nội suy tuyến tính theo README, không phải mọi phép đo đều dùng nearest rank. Bảng stage report thường lấy trung vị của các percentile theo lần chạy và max lớn nhất qua các lần. Không gộp percentile bằng cách lấy trung bình tùy ý. Đừng so histogram gộp frame với percentile trung vị qua run như thể chúng là một thống kê.

## C2. Timer wake-up và inference riêng (5 phút)

![So sánh P99 cyclictest theo tải](../assets/fig/os_report/os3c_cyclictest_p99.svg)

**MEASURED —** Biểu đồ dựng lại từ bảng cyclictest trong stage report; đơn vị µs. P0 dùng SCHED_OTHER, P1 dùng SCHED_FIFO priority 50; luồng đo CPU 0, chu kỳ 1 ms, ba lần/cell, 120 s/lần (30/30 hợp lệ theo v1). P1 giảm độ trễ đánh thức trong các tải đã đo, nhưng tải memrate vẫn tạo đuôi lớn.

| Phép đo | Kết quả chọn lọc (MEASURED) | Đọc thế nào? |
|---|---|---|
| Cyclictest idle | P99 57 → 9 µs; max 2659 → 92 µs | Đổi profile P0 → P1, không đo AI. |
| Cyclictest memrate | P99 613 → 239 µs; max 5170 → 1094 µs | Tải bộ nhớ vẫn ảnh hưởng luồng ưu tiên. |
| Baseline inference idle | 1 → 2 threads: P50 44.0 → 31.1 ms | Model riêng, governor ondemand. |
| Baseline inference CPU stress | 2 → 4 threads: P99 46.1 → 100.5 ms | Thêm luồng không bảo đảm giảm đuôi trễ. |

**CALCULATED:** 44.0/31.1 ≈ 1.41 lần; không phải nhanh gấp đôi. 2659/92 ≈ 28.9 là tỷ số hai max quan sát của cyclictest, không phải tốc độ Linux tăng 29 lần. Timer slack có thể góp phần (INFERRED); chưa cô lập từng cơ chế.

OS-T1 đo khoảng cách sensor timestamp, OS-T2 đo model theo số luồng dưới governor performance. Hai phép đo sau này không được nhập chung với baseline ondemand (21/24 lần hợp lệ). Hình và bảng đầy đủ ở note dưới.

Khi xem OS-T1, đếm số khoảng giữa timestamp liên tiếp, không đếm số lần callback đúng hạn. Với OS-T2, đọc cả P50 và P99 thay vì chọn số threads chỉ theo trung vị; hai luồng là lựa chọn được đánh dấu trong hình gốc.

**Chốt:** đánh thức đúng hạn và model chạy nhanh là hai điều kiện khác nhau; cả hai chưa đủ để bảo đảm pipeline đúng hạn.

??? note "Tra cứu — cyclictest, OS-T1/T2 và baseline inference"
    **Câu hỏi:** đặt một luồng đo thức dậy định kỳ; khi deadline tới, OS cho luồng chạy trễ bao lâu?

    \[
    L_k=t_{wake,k}-t_{target,k}.
    \]

    SOURCE/MEASURED theo [`STAGE_REPORT.md`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/docs/STAGE_REPORT.md), Timer wake-up diagnostic: kernel stock `6.8.0-1064-raspi` PREEMPT_DYNAMIC, governor performance, khóa bộ nhớ, CPU 0, chu kỳ 1 ms; P0 SCHED_OTHER, P1 SCHED_FIFO priority 50. Ba lần/cell, 120 s/lần, 30/30 được chấp nhận theo v1.

    **MEASURED — µs; P50/P99/P99.9 là trung vị qua các lần, max là max quan sát.**

    | Tải | P0 P50 / P99 / P99.9 / max | P1 P50 / P99 / P99.9 / max |
    |---|---:|---:|
    | Idle | 53 / 57 / 678 / 2659 | 3 / 9 / 15 / 92 |
    | CPU 2–3 | 54 / 68 / 914 / 2636 | 3 / 11 / 17 / 73 |
    | Stream CPU 2 | 56 / 300 / 1573 / 3565 | 5 / 39 / 51 / 211 |
    | Cache 2M CPU 2 | 54 / 203 / 1463 / 4780 | 3 / 35 / 52 / 233 |
    | Memrate CPU 2–3 | 55 / 613 / 2092 / 5170 | 5 / 239 / 588 / 1094 |

    CALCULATED: idle max P0/P1 ≈ 2659/92 = 28.9. Không nói "Linux nhanh hơn 29 lần". Chỉ tỷ số giữa hai observed maxima của phép đo đánh thức. P1 memrate max vẫn cao hơn P1 idle. Timer slack mặc định của P0 có thể góp phần vào chênh lệch trung vị (INFERRED trong báo cáo). Không quy toàn bộ chênh lệch cho scheduler.

    **Biểu đồ cyclictest mới được dựng từ bảng gốc; archive không có hình cyclictest gốc**
    Bảng trên lấy từ stage report. Không dùng `os_t3_p0_p1.png` làm histogram cyclictest: nó là latency camera → inference, đơn vị ms khác µs.

    **Baseline model riêng và OS-T1/T2**

    ![Khoảng cách frame camera](../assets/fig/os_report/os_t1_frame_intervals.png)

    **Cách đọc hình**
    X là sai lệch khoảng cách sensor timestamp (ms) so với chu kỳ danh định; Y là số khoảng. Đọc độ rộng và vị trí so với đường đứt tại zero. Hình OS-T1 không đo callback latency hoặc UART. MEASURED theo hình: 8999 khoảng tại 30 FPS và 2999 tại 10 FPS.

    ![OS-T2: các percentile theo số luồng](../assets/fig/os_report/os_t2_latency_threads.png)

    **Cách đọc hình**
    X là số luồng inference; Y là latency ms; ba kiểu cột là P50, P95, P99. Hình governor performance đánh dấu chọn hai luồng, tỷ số P99/P50 ghi dưới nhóm là 1.27 (MEASURED theo hình). Bốn luồng có P50 gần hai luồng nhưng P99 cao hơn. Đây là chiến dịch OS-T2, không phải bảng baseline governor ondemand dưới đây.

    Stage report, Inference workload alone: đo 1000 lần gọi sau 50 warm-up (SOURCE), ảnh xác định, governor ondemand, CPU 0–3. 21/24 run hợp lệ (MEASURED/CALCULATED theo báo cáo). Kết quả **MEASURED ms**, percentile trung vị qua các lần hợp lệ:

    | Tải | ORT threads | Run hợp lệ | P50 | P99 | Max |
    |---|---:|---:|---:|---:|---:|
    | Idle | 1 | 3 | 44.0 | 48.0 | 57.0 |
    | Idle | 2 | 3 | 31.1 | 42.9 | 51.8 |
    | Idle | 3 | 3 | 29.4 | 38.5 | 52.8 |
    | Idle | 4 | 1 | 31.4 | 70.7 | 94.1 |
    | CPU 2–3 | 1 | 3 | 45.1 | 53.7 | 65.5 |
    | CPU 2–3 | 2 | 3 | 33.2 | 46.1 | 105.5 |
    | CPU 2–3 | 3 | 3 | 45.5 | 77.6 | 91.1 |
    | CPU 2–3 | 4 | 2 | 60.3 | 100.5 | 150.3 |

    CALCULATED idle speedup trung vị từ một sang hai luồng: 44.0/31.1 ≈ 1.41, không phải nhân đôi. Nhiều luồng tăng overhead, chia cache/băng thông; dữ liệu ở đây không cô lập được nguyên nhân. Số run hợp lệ không đều. Không điền P95 baseline từ hình OS-T2 vào bảng này.

## C3. E1/E2 và OS-T3: contention còn ở đâu? (5 phút)

![P50 và P99 OS-T3 theo profile và tải](../assets/fig/plots/08_contention_summary.png)

**MEASURED —** OS-T3, camera → inference hoàn thành, đơn vị ms. Hai panel là P0/P1; đọc cùng tải theo chiều ngang, rồi so idle với memrate. Các giá trị là trung vị percentile qua lần chạy, không phải tất cả frame được gộp lại.

| OS-T3, P99 service (ms) | P0 | P1 |
|---|---:|---:|
| Idle | 59.89 | 59.61 |
| Stream | 355.3 | 355.4 |
| Memrate | 408.2 | 421.9 |

Chiến dịch E1 trước đó dùng pipeline PTY: giữ P0, đổi tải. P50 service từ 44.25 ms (idle) lên 6626 ms (memrate). CALCULATED: khoảng 149.7 lần. Đây là tuổi công việc gồm cả chờ, không phải một lần gọi model kéo dài 6.626 s. E2 đổi profile: ở memrate, P99 từ 13260 xuống 12890 ms; ở cache 2M lại từ 73.10 lên 96.58 ms (MEASURED theo v1).

Nếu công việc tới nhanh hơn khả năng xử lý, hàng đợi tích dần. Priority và pinning thay đổi cơ hội được chạy, không tự tạo thêm băng thông bộ nhớ hay loại bỏ backlog. OS-T3 có tải và cấu hình riêng; không lấy các số ở bảng mới thay cho E2. Chưa có counter phần cứng đủ để định lượng chính xác nguyên nhân của contention.

Thử đọc theo hai hướng: giữ tải memrate để so P0 với P1, sau đó giữ P1 để so memrate với idle. Hướng thứ nhất kiểm tra tác động của profile trong cùng điều kiện; hướng thứ hai cho thấy contention còn tồn tại dù đã đổi profile.

**Chốt:** P1 tốt ở phép đo timer nhưng không chữa được mọi nút thắt của pipeline.

??? note "Tra cứu — bảng E1/E2 và histogram OS-T3"
    Mục tiêu: giữ workload và profile P0, đổi tải nền. Ranh giới đo là Pi input đến inference done và Pi receiver (PTY). Không có MCU hay truyền serial vật lý. SOURCE: báo cáo E1–E2, 3 run hợp lệ mỗi cell theo v1; nominal source window 60 s.

    **MEASURED ms, P50/P99/max.**

    | Tải E1 P0 | Service | Delivery |
    |---|---:|---:|
    | Idle | 44.25 / 48.28 / 56.31 | 44.37 / 48.47 / 56.47 |
    | CPU 2–3 | 45.20 / 48.13 / 80.74 | 45.41 / 48.30 / 80.98 |
    | Stream CPU 2 | 76.46 / 88.50 / 202.80 | 76.99 / 89.02 / 203.40 |
    | Cache 2M CPU 2 | 67.58 / 97.30 / 121.60 | 68.00 / 98.83 / 121.80 |
    | Memrate CPU 2–3 | 6626 / 13980 / 15120 | 6626 / 13980 / 15120 |

    CALCULATED: P50 service memrate/idle ≈ 149.7. Điều đó không có nghĩa model-call mất 6.626 s. Service bắt đầu từ input, bao gồm thời gian chờ. Khi đầu vào nhanh hơn đầu ra, tuổi của công việc tăng dần dù mỗi inference vẫn hoàn thành.

    **E2 — ưu tiên và pinning**

    **MEASURED ms, service P50/P99/max, 3 valid repeats/cell (v1).**

    | Tải | P0 | P1 |
    |---|---:|---:|
    | Idle | 43.90 / 49.15 / 58.33 | 43.94 / 48.81 / 56.24 |
    | Memrate | 6506 / 13260 / 13410 | 6000 / 12890 / 14070 |
    | Cache 2M | 66.36 / 73.10 / 108.80 | 69.80 / 96.58 / 135.70 |

    P1 giúp cấu trúc lịch chạy source/bridge nhưng không loại bỏ hàng đợi tích tụ. P99 cache còn cao hơn trong mẫu đo P1. Không tuyên bố P1 luôn tốt hơn.

    **C5.1. Đọc chiến dịch OS-T3 sau này (không nhập chung E2)**

    ![OS-T3 P0/P1](../assets/fig/os_report/os_t3_p0_p1.png)

    ![P50 và P99 của OS-T3](../assets/fig/plots/08_contention_summary.png)

    **Cách đọc hình**
    Hình OS-T3 đầu tiên chỉ so P99 camera → inference hoàn tất (ms), trung vị các lần. Hình thứ hai tách P0/P1 thành hai panel, có P50 và P99. Trục X là nhóm tải nền. MEASURED theo số ghi trên cột: cả hai profile idle 58/60 ms; stream 321/355 ms; memrate P0 363/408 ms và P1 371/422 ms. Số của chiến dịch camera này không thay cho E2 PTY trước đó.

    ![Histogram OS-T3](../assets/fig/plots/08_service_histogram.png)

    **Cách đọc hình**
    X: service latency (ms), Y: số frame. Hình gộp frame từ ba lượt theo nhãn; idle tập trung gần 60 ms còn memrate quanh vài trăm ms. Đây là phân bố, không phải đường thời gian; không biết frame nào đến trước. Chênh lệch số mẫu khiến không được dùng chiều cao đỉnh như tỷ lệ mất frame.

    Kết luận chung của hai chiến dịch: lịch ưu tiên không giải quyết mọi contention. Chưa có counter phần cứng để quy chính xác phần trễ cho bus bộ nhớ.

## C4. E3: freshness phải xử lý đúng hàng đợi (4 phút)

![Răng cưa AoI từ log OS-T4](../assets/fig/plots/09_measured_sawtooth.png)

**MEASURED —** X là thời gian tương đối trong cửa sổ 10–11 s, Y là held-value AoI (ms). Tuổi tăng theo thời gian ngay cả khi không có kết quả mới; giảm khi nhận thông tin mới hơn. Panel latest nằm thấp hơn. Để tính mean AoI, phải lấy diện tích dưới đường chia cho thời gian đã khởi tạo, không chỉ trung bình các đáy.

\[
A(t)=t-u(t),\qquad \bar A=\frac{1}{T_1-T_0}\int_{T_0}^{T_1}A(t)\,dt.
\]

Trong đó u(t) là timestamp sinh của thông tin mới nhất đã nhận; T0 đến T1 là cửa sổ đã khởi tạo. E3 giữ input FIFO, chỉ đổi policy ở bridge.

| E3 (MEASURED PTY, v1) | Mean AoI (ms) | Peak (ms) | Bridge replaced |
|---|---:|---:|---:|
| Idle FIFO | 94.69 | 158 | 0 |
| Idle latest | 94.59 | 156 | 0 |
| Memrate FIFO | 6660 | 13660 | 0 |
| Memrate latest | 6958 | 14170 | 0 |

Bridge không thay kết quả nào trong các phép đo này. Input sinh mỗi 100 ms (ASSUMED theo stage report) nhưng các lần hoàn thành inference memrate cách nhau khoảng 122–130 ms (MEASURED, các median theo run). INFERRED: backlog nằm trước inference, bridge có thể gửi nhanh nhưng dữ liệu đã cũ. Đổi policy sau inference không thể lấy lại thời gian chờ trước inference.

CALCULATED — ví dụ minh họa: nếu kết quả vừa nhận có tuổi 80 ms và 100 ms sau mới có kết quả mới, đoạn tuổi tăng tới 180 ms. Mean của riêng đoạn đó là 130 ms, không phải 80 ms. Đây không phải số đo mới.

**Chốt:** latest-value không phải phép tăng tốc model; nó hữu ích khi đặt ở nơi công việc cũ đang tích tụ.

??? note "Tra cứu — E3 và cách tích phân AoI"
    ![Hàng đợi bridge](../assets/fig/os_report/Hinh_3_3_Queue_policies.png)

    Giữ input FIFO, thay policy bridge. **MEASURED PTY, theo v1; AoI ms, số đếm là trung vị theo run, peak lớn nhất.**

    | Tải / bridge | Mean AoI | Peak AoI | Generated/delivered/missing | Replaced |
    |---|---:|---:|---|---:|
    | Idle FIFO | 94.69 | 158 | 602/602/0 | 0 |
    | Idle latest | 94.59 | 156 | 602/602/0 | 0 |
    | Memrate FIFO | 6660 | 13660 | 605/480/125 | 0 |
    | Memrate latest | 6958 | 14170 | 605/472/132 | 0 |

    Bridge không thay kết quả nào dưới tải. Khoảng hoàn thành median qua các run memrate FIFO là 121.72, 125.89, 127.99 ms; latest là 129.07, 123.32, 130.49 ms (MEASURED). Source cấu hình 100 ms (ASSUMED theo stage report). **INFERRED:** backlog tích trước inference; bridge nhận kết quả rời rạc và có thể gửi kịp, nhưng kết quả đã cũ. Đây là bài học tìm đúng nút thắt, không phải chứng minh latest vô ích.

    **C6.1. Công thức AoI**

    Gọi \(u(t)\) là thời điểm sinh của thông tin mới nhất đã nhận tới t:

    \[
    A(t)=t-u(t),\qquad \bar A=\frac{1}{T_1-T_0}\int_{T_0}^{T_1}A(t)\,dt.
    \]

    ![Răng cưa dựng từ log thật OS-T4](../assets/fig/plots/09_measured_sawtooth.png)

    **Cách đọc hình**
    Trục X: thời gian tương đối trong cửa sổ một giây (nhãn hình: 10–11 s sau đầu cửa sổ đo); Y: held-value AoI ms. Tuổi tăng giữa hai lần nhận. Tuổi giảm khi thông tin mới hơn đến. Panel latest nằm thấp hơn. Diện tích dưới đường chia cho thời gian mới là trung bình theo thời gian, không lấy trung bình các điểm đáy.

    Trong khoảng giữa hai lần nhận, nếu tuổi bắt đầu là \(a_i\), độ dài khoảng là \(h_i\), diện tích đoạn là \(a_i h_i+h_i^2/2\). Tính cả đuôi tới cuối cửa sổ. Trước lần nhận có thông tin đầu tiên, AoI chưa xác định. E3 tính trên khoảng đã khởi tạo; không tự đặt tuổi bằng zero lúc chưa có dữ liệu.

## C5. OS-T4: latest input giảm AoI, chưa chứng minh real UART (5 phút)

![OS-T4 mean và peak AoI idle](../assets/fig/plots/09_input_policy_aoi.png)

**MEASURED —** OS-T4, PTY, bridge latest cố định; đổi input FIFO → latest. Panel trái là mean theo thời gian, panel phải là peak lớn nhất qua các run. Mỗi cell có ba lượt hợp lệ, chưa đạt gate năm lượt của deck. Nguồn tổng hợp xác định source period 100 ms và phép đo bằng timestamp phần mềm.

| OS-T4 | Input FIFO | Input latest |
|---|---:|---:|
| Idle mean AoI (ms) | 192.0 | 92.8 |
| Memrate mean AoI (ms) | 334.7 | 223.5 |
| Idle reception P99 (ms) | 186.8 | 87.94 |
| Memrate reception P99 (ms) | 300.6 | 198.5 |
| Idle skipped (median) | 0 | 399 |
| Memrate skipped (median) | 0 | 1319 |

**CALCULATED:** mean AoI giảm khoảng 51.7% khi idle và 33.2% khi memrate. Đổi mới dữ liệu phải đánh đổi bằng việc bỏ frame cũ; skip không đồng nghĩa mất packet. Dưới memrate, latest vẫn còn 409/488 reception vượt 150 ms (MEASURED, các số đếm trung vị qua run), nên không tuyên bố đã bảo đảm deadline.

E3b trước đó có 3/12 hợp lệ, mọi run memrate bị loại do power. E3 real UART có 0/18 hợp lệ: **FLAGGED**, dù một số raw age thấp hơn rõ rệt. Không dùng các quan sát này làm so sánh clean. Age theo MCU có allowance, mapped age phụ thuộc clock fit; không nhầm hai đại lượng. Không suy từ mẫu vượt ngưỡng sang thời gian ở HOLD nếu thiếu state event.

Đọc riêng hai hàng mean và P99: mean theo thời gian phản ánh cả lúc chờ kết quả, P99 reception chỉ xét các lần nhận. Không coi số frame bị skip là số reception trễ hạn; frame đã bỏ trước inference không tạo ra một reception tương ứng.

**Chốt:** hiệu quả freshness có bằng chứng PTY; mức cải thiện clean trên MCU và actuator vẫn UNKNOWN.

??? note "Tra cứu — E3b FLAGGED, OS-T4 và E3 real UART"
    SOURCE: `infer_server.py:receive_input` vét input và log skip. Giữ bridge latest, đổi input FIFO → latest. **FLAGGED — mọi run tải memrate sau đây đều không hợp lệ do power; số tính từ raw timestamp được báo cáo, không phải cải thiện đã kiểm chứng dưới nguồn sạch.**

    | Policy input / repeat | Receipts | P50 age ms | P99 age ms | Skips |
    |---|---:|---:|---:|---:|
    | FIFO r1 | 455 | 8676.0 | 15891.0 | 0 |
    | FIFO r2 | 475 | 6527.4 | 13821.6 | 0 |
    | FIFO r3 | 457 | 7193.5 | 15579.1 | 0 |
    | Latest r1 | 435 | 189.3 | 254.0 | 171 |
    | Latest r2 | 435 | 190.3 | 256.0 | 172 |
    | Latest r3 | 432 | 190.7 | 267.9 | 173 |

    Đây là reception age percentile, không phải held-value mean AoI. Xu hướng chẩn đoán ủng hộ việc chọn frame mới trước inference; không được dùng làm kết quả causal sạch. Tổng E3b hợp lệ 3/12, tất cả tải đều bị loại (CALCULATED theo validity records).

    **C7.1. OS-T4, bằng chứng PTY sau này**

    ![AoI mean và peak OS-T4 idle](../assets/fig/plots/09_input_policy_aoi.png)

    **Cách đọc hình**
    Panel trái là time-average AoI, panel phải peak lớn nhất qua các lượt. X là input policy; Y là ms. MEASURED theo hình: idle mean 192.0 → 92.8 ms, peak 236.6 → 135.3 ms. Không nhầm peak với P99.

    ![OS-T4 percentile AoI tại RX](../assets/fig/os_report/os_t4_fifo_latest.png)

    **Cách đọc hình**
    Trục X idle/memory bandwidth; Y AoI tại RX (ms). Bốn cột phân biệt P50/P99 của FIFO/latest, theo trung vị ba lượt. Đây là thống kê khác time-average AoI; không lấy độ cao cột thay cho số mean ở hình trước.

    Theo `OSCN_DEMO_REVIEW.md`, OS-T4 ngày 30 Oct, bridge latest, PTY, 3 valid repeats; gate deck yêu cầu 5, chưa đạt. **MEASURED:** time-average AoI idle 192.0 → 92.8 ms; memrate 334.7 → 223.5 ms. CALCULATED: giảm tương ứng 51.7% và 33.2%. Đây là bằng chứng thích hợp để trình bày hiệu quả của input policy, trong phạm vi PTY và workload đã đo. Không khẳng định MCU hay actuator có cùng mức cải thiện.

    **C7.2. E3 real UART: không có clean comparison**

    **FLAGGED 0/18 hợp lệ.** Ví dụ memrate r1 ([`STAGE_REPORT.md`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/docs/STAGE_REPORT.md), E3 real UART), CALCULATED từ raw đã báo cáo:

    | Input / bridge | MCU age P50/P99 ms | Mapped age P50/P99 ms |
    |---|---:|---:|
    | FIFO/FIFO | 9412.861 / 17995.587 | 9408.471 / 17991.042 |
    | FIFO/latest | 9380.214 / 18520.423 | 9375.129 / 18515.654 |
    | Latest/latest | 189.510 / 253.305 | 184.895 / 248.357 |

    MCU age gồm allowance; mapped age dùng fit clock, không phải cùng đại lượng. Tất cả các run latest/latest có tải báo FAILSAFE tại mọi reception, thiếu state events. Không tuyên bố đo được HOLD gián đoạn chỉ vì age có mẫu vượt 200 ms. Không lấy phần trăm mẫu vượt ngưỡng làm thời gian occupancy HOLD.

## C6. E4 và validity: giữ phạm vi kết luận (4 phút)

![F5: stale inference nhưng heartbeat còn sống](../assets/fig/plots/10_f5_measured.png)

**MEASURED/CALCULATED —** F5 giữ heartbeat hoạt động nhưng ngừng cung cấp inference mới. Panel trái tính thời gian HOLD/FAILSAFE từ inference cuối theo clock MCU; panel phải là tuổi heartbeat lúc HOLD, khoảng 17–19 ms, dưới ngưỡng 100 ms. Session 4 sẽ phân tích ngưỡng và reason chính xác. F1–F4 là các fault khác, gồm kill bridge, suspend bridge/inference và FIFO hog priority 99.

| Chiến dịch | Chấp nhận theo report | Phạm vi |
|---|---:|---|
| Cyclictest v1 | 30/30 | Timer wake-up |
| E1/E2/E3 v1 | 15/15, 18/18, 12/12 | PTY |
| E3b | 3/12 | Không có loaded clean |
| E3 real UART | 0/18 | FLAGGED |
| E4 gốc | 17/25 | Gồm F5 chưa thực hiện |
| F5 riêng / F4 bổ sung | 5/5 / 5/9 | Transition cửa sổ ngắn |

Runner ghi config, lệnh, power, liveness, clock fit và raw log trước khi tổng hợp. Validity không phụ thuộc trend đẹp hay xấu. Với E3 real, 16/18 có live power flags, 9 memrate vượt RMS 200 µs, 14/18 thiếu STATE_EVENT; các nhóm lỗi chồng lấp, không cộng lại. Rule v2 cần thêm bằng chứng nên replay không xác nhận E1–E3 (0/45) và chỉ xác nhận 3/15 cyclictest mỗi profile. Điều đó không chứng minh phép đo v1 sai.

Phân biệt MEASURED (đã đo, ghi phạm vi), CALCULATED (tính từ dữ liệu), SIMULATED (mô phỏng, học Session 4), SOURCE (cấu hình/mã nguồn), FLAGGED (đã đo nhưng không đạt rule) và UNKNOWN (chưa có bằng chứng thích hợp). Chưa có clean comparison real UART, chưa chứng minh worst-case latency, độ tin cậy dài hạn hay thời gian GPIO vật lý từ các chiến dịch trên.

Khi bảo vệ, nói rõ điều kiện được giữ: F5 là phép quan sát transition trong cửa sổ ngắn, không kiểm chứng phục hồi sau fault. Nếu thiếu log về GPIO an toàn, câu trả lời đúng là chưa biết độ trễ từ transition phần mềm tới tác động vật lý.

**Chốt:** kết quả hợp lệ trong một phạm vi không tự trở thành chứng nhận an toàn cho toàn hệ thống.

??? note "Tra cứu — runner, bảng validity và clock fit"
    SOURCE: [`os/tools/experiments/e4_campaign.py`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/tools/experiments/e4_campaign.py) có fault F1 kill bridge, F2 SIGSTOP bridge, F3 SIGSTOP inference, F4 FIFO hog priority 99, F5 suppress inference bằng SIGUSR1. F4 làm bridge có thể mất cơ hội chạy dù hệ thống chưa crash. F5 khác F2: bridge vẫn chạy, heartbeat vẫn gửi; kết quả bị giữ lại.

    ![F5 theo đồng hồ MCU](../assets/fig/plots/10_f5_measured.png)

    **Cách đọc hình**
    Panel trái có HOLD và FAILSAFE tính từ inference cuối, panel phải tuổi HB lúc HOLD. MEASURED/CALCULATED theo F5: tuổi HB quanh 17–19 ms, thấp hơn ngưỡng 100 ms, trong khi source age đã quá cũ. Session 4 giải thích mốc thời gian và reason chính xác.

    **Runner, validity và loại run**

    SOURCE: [`os/tools/timing/cyclictest_campaign.sh`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/tools/timing/cyclictest_campaign.sh), [`os/tools/experiments/e_campaign.py`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/tools/experiments/e_campaign.py), [`e3_real.py`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/tools/experiments/e3_real.py), [`e4_campaign.py`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/tools/experiments/e4_campaign.py), [`os/scripts/pi/run_pipeline.sh`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/scripts/pi/run_pipeline.sh). Runner tạo thư mục riêng, ghi command và config, kiểm tra tiến trình, ghi power/setting/CSV, chạy các điều kiện và tổng hợp. Không chạy lại hoặc cố làm cho số liệu tốt hơn trong bài học.

    ```mermaid
    flowchart TD
      A[Ghi cấu hình và điều kiện] --> B[Kiểm tra readiness, đồng hồ và nguồn]
      B --> C[Chạy workload và stressor]
      C --> D[Thu raw log, applied settings, power]
      D --> E{Đủ bằng chứng và đạt rule của chiến dịch?}
      E -->|Có| F[MEASURED hợp lệ theo rule]
      E -->|Không| G[FLAGGED, ghi lý do]
      F --> H[Tổng hợp đúng ranh giới và tập mẫu]
      G --> I[Giữ raw để chẩn đoán, không gộp clean]
    ```

    | Chiến dịch | Kết quả chấp nhận (MEASURED/CALCULATED theo report) | Phạm vi |
    |---|---|---|
    | Cyclictest v1 | 30/30 | Timer wake-up |
    | E1/E2/E3 v1 | 15/15, 18/18, 12/12 | PTY |
    | E3b | 3/12 | Không có loaded clean |
    | E3 real UART | 0/18 | FLAGGED |
    | E4 gốc | 17/25 | Gồm F5 chưa thực hiện trong đợt gốc |
    | F5 riêng | 5/5 | Cửa sổ ngắn, không qualification recovery |
    | F4 bổ sung | 5/9 | Chỉ transition cửa sổ ngắn |
    | E4 + F5 + F4 bổ sung | 27/34 | Retained attempts theo báo cáo; khác scope, không gộp thành độ tin cậy |

    Nguồn Pi lịch sử 5 V/3 A; rail dưới tải báo 4.66–4.92 V (MEASURED). Power monitor lấy mẫu mỗi 0.5 s ở các chiến dịch mô tả; không chứng minh không có sụt áp giữa các mẫu. Với E3 real, các lý do chồng lấp: 16/18 live power flags, cả 9 memrate RMS vượt 200 µs, 14/18 thiếu STATE_EVENT. Không cộng các nhóm lỗi như số run độc lập.

    **Chi tiết nâng cao — v1/v2 và clock fit**
    Stage report: v1 sử dụng kiểm tra đang áp dụng lúc đo. V2 yêu cầu log power có timestamp RAW phủ cửa sổ, gap tối đa 1.5 s theo mô tả report, liveness stressor, clock fit không cũ quá 5 s. Replay v2 không xác nhận được E1–E3 (0/45) và cyclictest chỉ 3/15 mỗi profile (idle), do thiếu bằng chứng bổ sung, không phải chứng minh số đo sai. E4 gốc vẫn 17/25. `ANALYSIS_READINESS.md` còn ghi bộ kiểm tra E3 real cụ thể chặt hơn (gap 0.75 s, echo gần nhất 2 s, RMS 200 µs); không áp các ngưỡng khác nhau như một rule chung. Các module analysis OS không có đầy đủ trong source ZIP để kiểm lại thực thi. Empty event có thể hợp lệ nếu đã chứng minh steady FRESH, nhưng các run FLAGGED ở đây báo FAILSAFE; không hồi tố sửa verdict.

    **Điều có thể và chưa thể tuyên bố**
    Có bằng chứng lịch sử về contention, chính sách freshness PTY và state transitions trên MCU. Không có clean comparison E3 real; không chứng minh worst-case latency, an toàn của hệ thống điều khiển, độ tin cậy dài hạn hoặc độ trễ GPIO vật lý. Nguồn raw đầy đủ không có trong ZIP; các bảng E dùng stage report, OS-T4 dùng demo review và hình gốc.

## Trắc nghiệm
<div class="quiz" markdown>
<p class="quiz-q">Hai panel OS-T3 nói điều gì về P1?</p>

![Contention](../assets/fig/plots/08_contention_summary.png)

- [ ] P1 xóa toàn bộ contention
- [ ] P1 luôn có P99 thấp hơn P0
- [x] Memrate vẫn có độ trễ cao ở cả hai profile; không có cải thiện đồng nhất
- [ ] Hình đo latency UART vật lý

<div class="quiz-why" markdown>
Hai nhóm memrate vẫn cao hơn idle rõ rệt. Hình là service latency camera/inference, không đo UART.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Muốn tính mean AoI theo thời gian từ đồ thị răng cưa, phải làm gì?</p>

![AoI](../assets/fig/plots/09_measured_sawtooth.png)

- [ ] Chỉ trung bình các đáy
- [x] Lấy diện tích dưới đường chia cho thời gian đã khởi tạo trong cửa sổ đo
- [ ] Lấy peak lớn nhất
- [ ] Lấy nghịch đảo P99

<div class="quiz-why" markdown>
Tuổi tăng ngay cả khi chưa có kết quả mới. Chỉ lấy đáy bỏ mất phần chờ giữa các lần nhận.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Hình OS-T4 mean AoI chứng minh điều gì?</p>

![Mean AoI](../assets/fig/plots/09_input_policy_aoi.png)

- [ ] MCU chắc chắn cải thiện giống hệt
- [ ] Mọi run E3 real đã hợp lệ
- [ ] Mọi kết quả đều giảm latency theo tỷ lệ như nhau
- [x] Latest input làm giảm mean AoI trong phép đo PTY được báo cáo

<div class="quiz-why" markdown>
Đó là kết quả trên endpoint PTY. Không chuyển số liệu này thành thời gian đáp ứng actuator hay kết quả clean real UART.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Run có power flag nhưng age thấp hơn rất nhiều nên được xử lý thế nào?</p>

- [x] Giữ lại làm FLAGGED để chẩn đoán, loại khỏi kết luận clean
- [ ] Đưa vào trung bình nếu trend đẹp
- [ ] Xóa raw log
- [ ] Đổi nhãn sang SIMULATED

<div class="quiz-why" markdown>
Validity phải độc lập với kết quả đẹp hay xấu. Việc bị loại không biến phép đo thành mô phỏng.
</div>
</div>

## Câu thầy có thể hỏi

??? question "Vì sao latest ở bridge không hiệu quả trong E3, nhưng OS-T4 lại cải thiện?"
    E3 cho thấy kết quả đã cũ do backlog trước inference; bridge không thay kết quả nào. OS-T4 chuyển latest tới đúng hàng đợi input, giảm mean AoI PTY idle từ 192.0 xuống 92.8 ms (MEASURED), chỉ trong phạm vi chiến dịch này.

??? question "Tại sao P1 tốt trong cyclictest nhưng chưa giải quyết được E2?"
    Cyclictest đo đánh thức một luồng. Pipeline còn chờ input, tính toán, IPC và bộ nhớ. Priority không cô lập cache/băng thông; P99 memrate vẫn cao.

??? question "Tại sao 0/18 real UART không phủ định mọi kết quả OS?"
    Đó là một tập đo bị loại vì nguồn, fit và thiếu sự kiện. E4 và OS-T4 là chiến dịch khác, có phạm vi hợp lệ riêng. Không gộp hoặc nâng cấp bằng chứng qua các phạm vi.

## Nguồn đối chiếu

**Nguồn:** [`STAGE_REPORT.md`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/docs/STAGE_REPORT.md) (Linux measurements, Freshness, Physical faults, validity rule versions); `OSCN_DEMO_REVIEW.md` mục OS; `ANALYSIS_READINESS.md`; mã runner đã nêu; hình gốc trong `oscn_figures.zip`. Số liệu được giữ theo cách báo cáo, không chạy lại chiến dịch.
