---
title: "Session 4 — B. Firmware và mô hình Stateflow"
course: OS
session: 4
part: B
prerequisites: ["04-A-rtos-theory"]
---
# SESSION 4 — PART B: Bộ giám sát STM32 thực tế

**25–30 phút phần chính** · 27 phút cho B1–B6; trắc nghiệm và phụ lục tự chọn.

Mục tiêu: giải thích đường UART → supervisor → GPIO, phân biệt liveness/freshness, đọc Stateflow và bảo vệ ranh giới giữa mô hình với firmware thực.

## B1. Firmware: từ byte đến quyết định (4 phút)

![Sơ đồ kiến trúc OS](../assets/fig/os_report/Hinh_3_1_System_architecture.png)

**SOURCE — đọc từ trái sang phải.** Pi gửi heartbeat và kết quả AI qua UART. STM32 nhận byte, kiểm tra frame, đặt sự kiện vào queue; supervisor quyết định trạng thái rồi cập nhật GPIO. Hình báo cáo ghi UART ISR, nhưng RX mặc định hiện tại là circular DMA; IRQ từng byte chỉ là fallback.

| Task | Ưu tiên | Trách nhiệm |
| --- | ---: | --- |
| `supervisor` | 3 | Kiểm tra hết hạn, xử lý sự kiện, quyết định state và GPIO. |
| `rx` | 2 | Đọc DMA, ghép frame, ghi receipt/generation, đưa vào queue. |
| `status_tx` | 1 | Gửi STATE_EVENT, INF_RX, echo và status về Pi. |

Vì sao không gộp cả ba? Quyết định an toàn không nên chờ UART TX ghi log. Supervisor là chủ duy nhất cập nhật state, đánh giá expiry trước rồi xử lý tối đa 8 frame mỗi release. RX không tự đặt FRESH khi nhận byte hợp lệ. Cả ba task tạo tĩnh, queue frame có 8 phần tử; stack mỗi task là 512 phần tử StackType_t, không phải 512 byte. Nếu supervisor overrun, việc có priority cao không bảo đảm RX/TX vẫn kịp chạy. Idle task thuộc kernel, không tính vào ba task ứng dụng.

**Hai đồng hồ, hai nhiệm vụ:** SysTick 1 kHz lập lịch/chờ task (chu kỳ danh định 1 ms); TIM2 đếm 1 MHz, dùng timestamp và tính tuổi theo µs. Clock Pi RAW là miền thời gian khác. Tick 1 ms không biến mọi timestamp thành độ phân giải 1 ms, và TIM2 cũng không tự bảo đảm task chạy đúng hạn.

**Chốt:** tách đường nhận, quyết định và telemetry để kiểm soát trách nhiệm; priority và chu kỳ danh định chưa phải chứng minh WCET hoặc deadline vật lý.

??? note "Tra cứu SOURCE — sơ đồ task, stack, queue và clock"
    ```mermaid
    flowchart TB
      U[USART1] --> D[Circular DMA vào RAM]
      D --> R[rx task]
      R -->|Frame, receipt, generation| Q[(frames queue)]
      Q --> S[supervisor task]
      S --> O[GPIO PA5 và PB5]
      S --> E[(STATE_EVENT và INF_RX)]
      E --> T[status_tx task]
      R -->|Echo request| EQ[(echo queue)] --> T
      T -->|UART TX| U
      K[SysTick] -.-> S
      M[TIM2 microsecond] -.-> R
      M -.-> S
      M -.-> T
    ```

    SOURCE: `os/stm32/firmware/main.c:main`, `supervisor_task`, `rx_task`, `status_task`; [`FreeRTOSConfig.h`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/FreeRTOSConfig.h).

    | Task | Priority (SOURCE) | Công việc | Điều kiện đánh thức |
    |---|---:|---|---|
    | `supervisor` | 3 | Chủ duy nhất cập nhật supervisor; expiry, nhận frame, state, GPIO | Định kỳ một tick |
    | `rx` | 2 | Đọc DMA, parser, đóng sự kiện vào queue, chuẩn bị echo | IDLE notification hoặc chờ một tick (DMA); stream buffer ở fallback |
    | `status_tx` | 1 | Chủ duy nhất UART TX; event, INF_RX, echo, status | Notification hoặc poll một tick |

    Tất cả task ứng dụng tạo tĩnh; stack mỗi task `APP_STACK=512` phần tử `StackType_t` (SOURCE, không nhầm 512 byte). `frames` và `echoes` có `FRAME_DEPTH=8` phần tử. Có idle task do kernel quản lý, nên "ba task" chỉ là ba task ứng dụng.



    **B2.1. Supervisor task — ưu tiên quyết định, không ưu tiên ghi log**

    Mỗi release: kiểm tra thời gian hiện tại trước khi xử lý frame; xử lý batch tối đa `FRAME_DEPTH`; cập nhật GPIO; báo task status nếu có event. `vTaskDelayUntil(&release, 1)` giữ lịch tuyệt đối. Nếu task overrun, không bảo đảm có đủ thời gian cho các task thấp hơn. RX và TX không tự quyết định FRESH.

    ??? note "Mã nguồn (tuỳ chọn)"
        [`os/stm32/firmware/main.c`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/main.c), `supervisor_task`, dòng 429–436:

        ```c
        supervisor_update(&supervisor, NULL, now_task());
        /* Bounded batch prevents traffic from extending one release forever. */
        for (unsigned i = 0; i < FRAME_DEPTH; ++i) {
            frame_event_t event;
            if (xQueueReceive(frames, &event, 0) != pdPASS) break;
            supervisor_receive_frame(&supervisor, &event.frame, event.generation,
                                     event.receipt, now_task());
        }
        ```

    **B2.2. Tick kernel không phải clock timestamp**

    | Clock | Nguồn / cấu hình SOURCE | Vai trò |
    |---|---|---|
    | SysTick | Kernel tick 1 kHz | Quản lý wait, release supervisor, periodic status |
    | TIM2 | Bộ đếm nominal 1 MHz, 32 bit | Timestamp nhận, tuổi kết quả, event và echo |
    | Pi RAW | Clock monotonic raw trên Pi, ns | Thời gian input/done/send, t1/t4 |

    SOURCE: [`clock_config.h`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/clock_config.h): HSE MCO 8 MHz hoặc HSI fallback 16 MHz, cấu hình PLL nominal core 84 MHz. APB1 42 MHz, clock timer nhân đôi thành 84 MHz. `main.c:board_init` cấu hình TIM2 prescaler = HEA_TIM2_HZ/1000000 − 1. CALCULATED prescaler 83, chu kỳ count 1 µs danh định. Tick 1 ms không đủ để phân biệt timestamp microsecond; TIM2 không thay chức năng lập lịch của SysTick.

    !!! tip "Nói đơn giản"
        Một đồng hồ báo giờ để nhắc kiểm tra đều đặn. Một đồng hồ bấm giờ đo xem đã trôi qua bao lâu. Hai chức năng không giống nhau, dù cả hai đều đo thời gian.

    ??? info "Chi tiết nâng cao — wrap và kiểm tra clock"
        CALCULATED: TIM2 raw 32 bit wrap sau \(2^{32}/10^6\approx4294.97\) s (71.58 phút); nửa vòng 35.79 phút. `supervisor_extend_mcu_us` dùng hiệu unsigned 32 bit và từ chối delta từ nửa vòng trở lên; mở rộng thành 64 bit nếu lấy mẫu đủ thường xuyên. HSE/HSI đều nominal 84 MHz sau PLL nhưng độ chính xác thực khác nhau. Tick diagnostic so sánh SysTick và TIM2, không phải hiệu chuẩn độc lập. MEASURED F5 r5: −8 ppm trong 1000 ms (stage report); không có bằng chứng lỗi tick giải thích mốc HOLD. [`CLOCK_SYNC.md`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/protocol/CLOCK_SYNC.md) và stage report phân biệt drift, offset, RMS phần dư. Không dùng timestamp Pi trừ trực tiếp MCU.

## B2. Nhận UART và kiểm tra frame (5 phút)

![Frame v3](../assets/fig/os_report/Hinh_3_2_UART_frame.png)

**SOURCE.** RX lấy snapshot vị trí ghi trong DMA; nếu nghi ngờ mất vòng hoặc quá margin, bỏ phần dữ liệu không tin cậy và đưa parser về tìm SOF. Sau SOF, parser đọc header, payload và CRC. Chỉ frame hợp lệ được đưa vào queue; queue đầy ghi drop, không chờ vô hạn.

| Thành phần frame v3 | Byte | Ý nghĩa |
| --- | ---: | --- |
| SOF / Version / Type | 2 / 1 / 1 | A5 5A; version; loại message |
| Seq / Len | 2 / 1 | Wire sequence; payload dài 0–64 B |
| Payload | Len | Metadata little-endian |
| CRC | 2 | CRC-16/CCITT-FALSE từ version đến payload |

Overhead 9 B. Heartbeat v3 có payload 16 B (send timestamp và session ID), tổng 25 B; inference v3 payload 26 B, tổng 35 B. Inference mang input timestamp, done timestamp, input sequence, class, confidence và age-at-send. **Wire sequence là thứ tự bản tin; input sequence là thứ tự dữ liệu nguồn.** Hai số này không thay thế nhau.

CRC đúng chưa đủ: supervisor còn kiểm semantic (type/length, confidence, done ≥ input, age hợp lý), generation/epoch, receipt, session và sequence. Ví dụ CALCULATED: wire sequence từ 65535 về 0 là mới theo modulo 16 bit; lặp input không làm mới result dù wire sequence mới. ECHO không làm mới heartbeat hay result. Đổi session không tự mở FAILSAFE. Một kết quả bị gửi lại có thể có số thứ tự wire mới nhưng vẫn là dữ liệu của input cũ; chỉ watermark wire tiến, không cập nhật tuổi. Generation là token nội bộ để loại sự kiện đã xếp hàng trước khi đổi epoch; session ID thuộc lần chạy của Pi.

Receipt trong chế độ DMA là lúc RX task xử lý byte CRC cuối, không phải timestamp cạnh UART vật lý. IRQ fallback khác ở chỗ timestamp khi nhận RXNE. Do đó không dùng sơ đồ hoặc thời điểm log để khẳng định độ trễ one-way hay GPIO.

**Chốt:** frame hợp lệ về truyền thông vẫn có thể chứa thông tin cũ; bảo vệ freshness cần thêm kiểm tra ngữ nghĩa.

??? note "Tra cứu SOURCE — RX parser, bản tin và sequence"
    SOURCE: `main.c:rx_task`, `USART1_Handler`, [`uart_budget.h`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/uart_budget.h), [`rx_dma_cursor.h`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/include/rx_dma_cursor.h).

    - DMA nhận byte vào vòng RAM. `NDTR` là số transfer còn lại; chỉ số write `(size-ndtr)%size`. Hai giá trị chỉ số bằng nhau có thể là rỗng hoặc đã ghi hết vòng.
    - RX task lấy snapshot write index, kiểm tra lỗi và thời gian kể từ lần lấy mẫu. Nếu có khả năng mất vòng hoặc vượt margin RX, bỏ phần nghi ngờ, quay parser về tìm SOF. Không timestamp cũ thành dữ liệu mới giả tạo.
    - Parser xử lý byte từ SOF qua header/payload đến CRC. Frame hợp lệ mới tạo `frame_event_t` cùng timestamp receipt và generation. Queue đầy ghi lỗi drop, không chờ vô hạn.
    - `record.raw_us` trong DMA là lúc task đọc byte. Timestamp receipt của frame là lúc xử lý byte CRC cuối, không phải timestamp vật lý của cạnh UART. IRQ fallback dùng timestamp RXNE từng byte.

    ```mermaid
    flowchart TD
      A[Byte trong DMA] --> B{Snapshot còn tin cậy?}
      B -->|Không| C[Bỏ dữ liệu nghi ngờ, reset parser]
      B -->|Có| D[SOF rồi header và payload]
      D --> E{Length, CRC và version hợp lệ?}
      E -->|Không| C
      E -->|Có| F[Đóng frame cùng receipt và generation]
      F --> G{Queue còn chỗ?}
      G -->|Không| H[Ghi queue drop]
      G -->|Có| I[Supervisor kiểm tra ngữ nghĩa]
    ```

    Đây là sơ đồ khái niệm của luồng xử lý, không tái hiện từng nhánh code. Parser sau CRC sai bắt đầu tìm SOF từ byte tiếp theo, không quét lại candidate; một frame tốt nằm trong candidate lỗi có thể mất. `hea_uart_feed` giới hạn thời gian ghép tính từ SOF đầu, không từ byte cuối; traffic nhỏ giọt không thể giữ candidate cũ vô hạn.

    ![Frame v3](../assets/fig/os_report/Hinh_3_2_UART_frame.png)

    | Trường | Byte (SOURCE) | Ý nghĩa |
    |---|---:|---|
    | SOF | 2 | A5 5A |
    | Version | 1 | Encoder v3; decoder nhận v1/v2/v3 |
    | Type | 1 | HEARTBEAT, INFERENCE, ECHO... |
    | Seq | 2 | Wire sequence mỗi chiều |
    | Len | 1 | Payload 0–64 B |
    | Payload | Len | Dữ liệu bản tin little-endian |
    | CRC | 2 | CRC-16/CCITT-FALSE từ version đến payload |

    SOURCE: [`os/protocol/PROTOCOL.md`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/protocol/PROTOCOL.md), [`hea_proto.h`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/protocol/include/hea_proto.h), [`hea_proto.c`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/protocol/src/hea_proto.c). Tổng overhead 9 B.

    | Message | Payload SOURCE | Tổng frame CALCULATED |
    |---|---|---:|
    | HEARTBEAT v3 (0x01) | `linux_send_ns` u64, `session_id` u64 | 25 B |
    | INFERENCE v3 (0x02) | input_ns u64, done_ns u64, input_seq u32, class_id u8, confidence u8, age_at_send_us u32 | 35 B |
    | ECHO_REQ (0x03) | T1 Pi ns u64 | 17 B |
    | ECHO_RESP (0x83) | T1 u64, T2 u32, T3 u32 | 25 B |
    | STATE_EVENT (0x85) | MCU time, old/new, reason, last HB/INF receipt, lost count | 40 B |
    | INF_RX (0x86) | wire seq, MCU age, MCU receipt, state, lost count | 32 B |

    MCU_STATUS (0x84) có base và extension tùy version/length. Không nhầm v3 session ID trên wire 64 bit với `new_session()` hiện tại của C bridge tạo giá trị random 32 bit rồi đưa vào trường 64 bit. Session ID là định danh lần chạy, không phải timestamp. Sequence wire khác frame ID input.



    SOURCE: `os/stm32/src/supervisor_protocol.c:supervisor_receive_frame`, `os/stm32/src/supervisor.c:accept`, `supervisor_seq_compare16`, `supervisor_seq_compare`.

    | Lớp kiểm tra | Điều kiện / lý do |
    |---|---|
    | Parser | SOF, length, CRC, version hợp lệ |
    | Semantic | Unpack đúng type/length; confidence trong miền hợp lệ; done ≥ input; age không nhỏ hơn thời gian input→done (v2/v3, trừ saturation) |
    | Generation | Frame đến từ epoch/generation đang xử lý |
    | Receipt | Không tương lai, không trước epoch, không đi lùi so với last receipt cùng loại |
    | Session | V3 HB mới hoặc đổi session thiết lập lại lịch sử; legacy không được downgrade session đã biết |
    | Wire sequence | Bản tin phải mới hơn watermark |
    | Input sequence | Kết quả phải thuộc input mới; frame wire mới không đủ |

    Heartbeat cập nhật `last_heartbeat_ticks`; result mới cập nhật `last_result_ticks` và age-at-send. ECHO là loại OTHER, không tự làm mới hai timer này. Wire frame hợp lệ mới có thể tiến watermark dù input sequence bị lặp. Lặp input không cập nhật freshness. Session change có thể đưa trạng thái về INIT nhưng không tự xóa FAILSAFE đã latch.

    **B5.1. Sequence wrap**

    Với wire sequence 16 bit, SOURCE logic unsigned modulo:

    \[
    \Delta=(s_{new}-s_{last})\bmod65536.
    \]

    CALCULATED: nếu last=65535 và new=0, delta=1, nghĩa là mới. Nếu last=new, delta=0 là lặp. Delta 32768 (nửa vòng) mơ hồ nên không chấp nhận mới; delta lớn hơn nửa vòng được xem là cũ. Input sequence dùng quy tắc tương tự với 32 bit. Đây là ví dụ toán học từ miền của kiểu dữ liệu, không phải packet capture.

    ??? note "Mã nguồn (tuỳ chọn)"
        [`os/stm32/src/supervisor.c`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/src/supervisor.c), `supervisor_seq_compare16`, dòng 30–34:

        ```c
        uint16_t delta = (uint16_t)(current - last);
        if (delta == 0u) return SUPERVISOR_SEQ_DUPLICATE;
        if (delta < UINT16_C(0x8000)) return SUPERVISOR_SEQ_NEWER;
        if (delta == UINT16_C(0x8000)) return SUPERVISOR_SEQ_AMBIGUOUS;
        return SUPERVISOR_SEQ_OLDER;
        ```

    Generation là token nội bộ giúp loại event đã xếp hàng trước khi đổi session/re-arm. Session ID do Pi sinh; generation do supervisor quản lý. Hai thứ không thay CRC và không xác thực bảo mật.

## B3. Hai tuổi dữ liệu và ngưỡng supervisor (5 phút)

![Sơ đồ tuổi dữ liệu — minh hoạ](../assets/fig/os_report/os4b_age_concept.svg)

**CONCEPTUAL — đọc từ nguồn tới MCU.** Pi ghi tuổi kết quả lúc gửi, gồm thời gian chờ và xử lý từ input đến send. MCU không đặt tuổi về zero khi nhận; nó cộng allowance truyền và phần thời gian đã trôi qua từ receipt. Gọi \(t\) là thời điểm đánh giá của MCU, \(r_H,r_I\) là receipt của HB và inference đã chấp nhận cuối, \(a_s\) là age-at-send (đổi cùng đơn vị):

\[
h(t)=t-r_H,\qquad a(t)=a_s+B_{transit}+(t-r_I).
\]

| Tham số | SOURCE / CALCULATED | Cách dùng |
| --- | ---: | --- |
| Heartbeat timeout | 100 ms | Kiểm tra liveness |
| Result HOLD | 200 ms | Hạn sử dụng kết quả bình thường |
| Result FAILSAFE | 500 ms | Tuổi source hết hạn |
| Healthy re-arm | 1000 ms | Cần healthy liên tục và yêu cầu re-arm |
| Transit allowance | 5 ms lịch sử / 5.793 ms mặc định hiện tại | Cộng vào tuổi source |

CALCULATED: với frame tối đa 73 B, UART 8N1 ở 921600 baud cần làm tròn lên 793 µs để truyền. Cộng 2000 µs write budget và 3000 µs RX margin cho 5793 µs. Đây là budget phần mềm, không phải cận vật lý đã đo. Công thức đầy đủ nằm trong phụ lục. Healthy cần cả HB và result, \(h<100\) ms và \(a<200\) ms theo cấu hình nominal. V1 thiếu age-at-send nên fallback sang receipt silence, không đồng nghĩa tuổi nguồn bằng 0. C dùng cộng bão hòa để tránh overflow. Công thức dùng hai **khoảng thời gian**, không lấy timestamp Pi trừ timestamp MCU trực tiếp.

**MEASURED — F5 r4:** HOLD sau 175.596 ms, FAILSAFE sau 475.596 ms tính từ inference được chấp nhận cuối; tại HOLD, HB age chỉ 18.336 ms. CALCULATED: tuổi ước lượng đã có lúc receipt xấp xỉ 200 − 175.596 = 24.404 ms. Đây là suy ngược gần ngưỡng, không phải age-at-send đo trực tiếp. Mốc 500 ms là tuổi source, không phải thời gian chờ 500 ms kể từ receipt.

**Chốt:** alive ≠ fresh. Heartbeat tốt không bù được inference cũ; đọc dữ liệu lịch sử bằng allowance lịch sử, không thay ngược bằng cấu hình mới.

??? note "Tra cứu SOURCE/CALCULATED — UART budget hiện tại và lịch sử"
    **B4.1. Transit allowance hiện tại và lịch sử**

    SOURCE: [`uart_budget.h`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/uart_budget.h), frame tối đa 73 B, write budget 2000 µs, RX margin 3000 µs. CALCULATED từ 921600 baud:

    \[
    T_{max,line}=\left\lceil\frac{73\times10\times10^6}{921600}\right\rceil=793\,\mu s,
    \]
    \[
    B_{assembly}=793+2000=2793\,\mu s,\qquad B_{transit}=2793+3000=5793\,\mu s.
    \]

    Đây là budget chung current source mặc định; không phải measured physical bound. Kiểm tra code có cơ chế từ chối frame quá budget, không đảm bảo đầy đủ mọi delay vật lý. Trong report lịch sử và Stateflow, allowance là **5 ms (SOURCE/ASSUMED)**; khi đọc F2/F5 phải dùng allowance lịch sử, không sửa ngược số đo.

## B4. State, expiry và re-arm (5 phút)

![Stateflow chart gốc](../assets/fig/stateflow/stateflow_chart.png)

**SOURCE — chart bốn trạng thái.** Đọc guard đi vào HOLD/FAILSAFE trước, rồi đường hồi phục. Trong FRESH/HOLD, C kiểm heartbeat hết hạn trước, rồi source expiry, rồi HOLD; dấu bằng (≥) thuộc phía hết hạn. INIT đợi dữ liệu đủ mới nhưng result v2/v3 quá cũ vẫn có thể latch FAILSAFE.

| State | Ý nghĩa | GPIO PA5/PB5 (SOURCE) |
| --- | --- | --- |
| INIT (0) | Chờ đủ dữ liệu healthy | 00 |
| FRESH (1) | Liveness và freshness đạt | 11 |
| HOLD (2) | Hạn chế output mới, còn grace | 01 |
| FAILSAFE (3) | Trạng thái bị chốt | 00 |

Thứ tự xử lý quan trọng: **evaluate → accept → evaluate**. Nếu heartbeat đến đúng deadline, trạng thái cũ đã hết hạn trước khi bản tin mới được accept. Nếu accept trước, heartbeat mới có thể che timeout vừa xảy ra. Reason 3 là HB timeout, 9 là source age HOLD, 10 là source age timeout (khi có age-at-send); lỗi config/clock cũng có thể đưa đến FAILSAFE.

HOLD có thể trở về FRESH khi healthy; FAILSAFE thì không. Portable C có `supervisor_rearm`: chỉ cho phép khi healthy liên tục đủ 1000 ms và có lời gọi re-arm, sau đó về INIT, epoch/generation mới, cần HB và result mới. Traffic trở lại chưa đủ để bỏ latch.

**Ranh giới bằng chứng:** Stateflow mô phỏng re-arm có điều kiện; portable C có hàm và test source; firmware main chưa gọi hàm đó. Runner hiện mặc định reset STM32. UNKNOWN: re-arm có điều kiện trên board; không đồng nhất reset với re-arm. GPIO là output prototype, không phải mô-men hay hành vi actuator đã được xác nhận. Đặc biệt, INIT và FAILSAFE đều có output 00; chỉ nhìn hai bit không phân biệt được lý do. Khi đọc log cần state và reason, không suy ra trạng thái chỉ từ LED.

**Chốt:** điều kiện hết hạn và quyền phục hồi là hai chính sách riêng; không tuyên bố hệ thống đã có re-arm phần cứng chỉ từ chart.

??? note "Tra cứu SOURCE — transition, lỗi và re-arm"
    ```mermaid
    stateDiagram-v2
      [*] --> INIT
      INIT --> FRESH: Đủ HB và result mới, healthy
      INIT --> FAILSAFE: Source age hết hạn
      FRESH --> HOLD: Source age đạt HOLD, HB còn tốt
      FRESH --> FAILSAFE: HB timeout hoặc source hết hạn
      HOLD --> FRESH: Healthy trở lại
      HOLD --> FAILSAFE: HB timeout hoặc source hết hạn
      FAILSAFE --> INIT: Re-arm có điều kiện
    ```

    Sơ đồ khái niệm không liệt kê đường INIT do đổi session hay FAILSAFE do lỗi clock/config. Trong FRESH/HOLD, C ưu tiên HB timeout (reason 3), rồi source expiry (reason 10 nếu age có mặt), sau đó HOLD (reason 9). Nếu cùng hết hạn, HB timeout được ưu tiên. INIT không đòi ngay một HB tại lúc vừa khởi động; chờ đủ dữ liệu, nhưng result v2/v3 quá cũ có thể latch FAILSAFE. Lỗi config hoặc thời gian MCU đi lùi cũng có thể FAILSAFE.

    | State | Ý nghĩa | GPIO PA5/PB5 hiện tại (SOURCE `main.c:output`) |
    |---|---|---|
    | INIT (0) | Chờ dữ liệu đủ mới | 00 |
    | FRESH (1) | Cả liveness và freshness đạt | 11 |
    | HOLD (2) | Hạn chế output mới, còn grace | 01 |
    | FAILSAFE (3) | Trạng thái bị chốt, output an toàn theo prototype | 00 |

    Không nhầm GPIO hai bit này với các kênh D4/D5/D6/D9 trong mô phỏng. Không có actuator thật trên prototype. HOLD không đồng nghĩa giữ mô-men hay ra lệnh giảm tốc đã được kiểm chứng.



    **Latch (chốt trạng thái):** FAILSAFE không tự biến thành FRESH khi dữ liệu trở lại. Task vẫn có thể nhận dữ liệu tốt để theo dõi khoảng healthy.

    SOURCE: `supervisor.c:supervisor_rearm`: chỉ thành công khi đang FAILSAFE, generation không hết miền, healthy liên tục đủ 1000 ms và có lời gọi re-arm; kiểm tra lại update trước. Thành công chuyển INIT, tăng generation, xóa has_heartbeat/has_result, thiết lập epoch mới. Phải nhận lại dữ liệu mới trước khi FRESH.

    ![Trạng thái FAILSAFE trong chart](../assets/fig/stateflow/state_FAILSAFE.png)

    !!! note "Cách đọc hình"
        Entry ghi state_id=3 và LED logic FAILSAFE. Reason được xác lập trên transition tương ứng, không phải mọi FAILSAFE đều do heartbeat. Đường ra trên chart tổng chỉ có re-arm đủ điều kiện.

    ```mermaid
    flowchart LR
      A[FAILSAFE] --> B{Traffic healthy liên tục đủ khoảng và có re-arm?}
      B -->|Không| A
      B -->|Có| C[INIT và epoch mới]
      C --> D{Đủ HB và inference mới?}
      D -->|Không| C
      D -->|Có| E[FRESH]
    ```

    **Ba mức bằng chứng không được gộp:** portable C có `supervisor_rearm` và test source; Stateflow có input re-arm và timeline; [`main.c`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/main.c) hiện không gọi `supervisor_rearm`. Runner [`os/tools/experiments/e4_campaign.py`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/tools/experiments/e4_campaign.py) mặc định `--rearm-command` chạy [`scripts/stm32/reset.sh`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/scripts/stm32/reset.sh) (SOURCE). Reset khởi động lại firmware; không chứng minh đã kiểm tra healthy liên tục đủ khoảng trước re-arm. Không tự claim chức năng re-arm vật lý đã triển khai đầy đủ.

## B5. Native Stateflow và cách đọc timeline (3 phút)

![Model top level](../assets/fig/stateflow/model_top_level.png)

**SOURCE.** `Accepted_UART` cấp vector u cho `Supervisor_1kHz`; `Limits_ms` cấp vector lim. Chart chạy với bước mô phỏng 1 ms. Hãy nhìn điểm bắt đầu của model: metadata đã được chấp nhận, không phải bit UART. Vì vậy model kiểm tra chính sách giám sát chứ không kiểm chứng CRC, DMA, scheduler hay logic sequence/generation của C.

| Interface | Ý nghĩa |
| --- | --- |
| u | now_ms, HB timestamp hoặc −1, result timestamp hoặc −1, age_at_send_ms, rearm |
| lim | [100 200 500 1000 5 20] ms: HB, HOLD, FAILSAFE, re-arm, allowance, activity |
| state_id / reason | State 0–3 và mã nguyên nhân |
| leds / ages_ms | D4 FRESH, D5 HOLD, D6 FAILSAFE, D9 activity; HB silence và source age |

Khi đọc timeline: panel trên là state rời rạc; panel giữa là LED logic (được xếp lệch cho dễ đọc); panel dưới là hai tuổi và các ngưỡng. Trục X là clock supervisor, không phải source age. Mốc injection trên trục X không phải mốc timeout; hãy theo dõi tuổi kể từ lần nhận dữ liệu hợp lệ cuối.

LED mô phỏng khác hai bit GPIO trong firmware. Chart và C cùng minh họa chính sách nhưng không có bằng chứng tương đương bit-for-bit. Log event C có timestamp lúc đổi state, status task gửi sau; cần đọc lost counter trước khi diễn giải dữ liệu. MCU_STATUS nominal 100 ms, không thay thế log transition; echo dùng cho ánh xạ clock chứ không đo one-way tuyệt đối. Ví dụ khi đọc một transition FRESH → HOLD, hãy lấy timestamp MCU của event trừ receipt inference cuối trong cùng miền MCU. Không dùng thời điểm Pi nhận CSV: status task có thể gửi muộn, hoặc event mất khi vòng log đầy.

**Chốt:** chart trả lời “chính sách có chuyển trạng thái đúng trong kịch bản đã thiết kế không?”, không trả lời “board có đáp ứng mọi deadline vật lý không?”.

??? note "Tra cứu SOURCE — telemetry và entry action của chart"
    SOURCE: `main.c:status_task`; `supervisor.c:transition`, `supervisor_pop_transition`, `supervisor_pop_inf_rx`.

    - Mỗi transition ghi old/new, reason, timestamp MCU, last HB/INF và lost counter vào vòng event.
    - `status_tx` drain các event theo batch, INF_RX và echo; gửi MCU_STATUS định kỳ 100 ms (SOURCE), có thể bị trễ thực tế.
    - Event được timestamp lúc đổi state, không phải lúc CSV xuất hiện trên Pi. Log UART TX có thể bị trễ; mất event phải đọc lost counter.
    - Echo T3 lấy khi đường TX trước đã hoàn tất. Echo cho phép ước lượng clock, không đo one-way tuyệt đối.

    [`CHART_INVENTORY.md`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/sim/os_supervisor/figures/CHART_INVENTORY.md) gọi phần tử cuối `u` là activity flag trong đoạn mô tả, nhưng native top-level ghi `rearm` và guard dùng `u(5)>0`; bài này theo nhãn native và guard. Chart entry của INIT xóa hasHB/hasResult; guard INIT→FRESH đòi `lastHB>epoch && lastResult>epoch` và healthy. C firmware có kiểm tra epoch/generation riêng; không tuyên bố tương đương bit-for-bit.

    | Hình state gốc | Entry action quan trọng |
    |---|---|
    | ![INIT](../assets/fig/stateflow/state_INIT.png) | Xóa cờ healthy; epoch mới; state 0 |
    | ![FRESH](../assets/fig/stateflow/state_FRESH.png) | state 1, reason 1, LED FRESH |
    | ![HOLD](../assets/fig/stateflow/state_HOLD.png) | state 2, reason 9, LED HOLD |
    | ![FAILSAFE](../assets/fig/stateflow/state_FAILSAFE.png) | state 3, LED FAILSAFE; reason từ transition |

## B6. Tám kịch bản: đọc kết quả, không học thuộc hình (5 phút)

![Stale result failsafe rearm](../assets/fig/stateflow/stale_result_failsafe_rearm_timeline.png)

**SIMULATED — đọc hình gốc.** Inference ngừng ở khoảng 200 ms trên trục X; source age tăng, HB vẫn thấp. HOLD khoảng 325 ms, FAILSAFE khoảng 625 ms. Traffic trở lại 700 ms nhưng latch còn. Pulse re-arm khoảng 900 ms bị từ chối; khoảng 1700 ms mới về INIT, rồi FRESH khoảng 1750 ms. Các mốc đọc xấp xỉ từ hình, không phải log đo mới.

| Kịch bản | Dấu hiệu cần tìm |
| --- | --- |
| Healthy | INIT → FRESH; hai tuổi luôn dưới ngưỡng khi đã healthy. |
| Single missed heartbeat | Lỡ một HB nhưng còn trong timeout, FRESH giữ nguyên. |
| Missed heartbeat recovery | FAILSAFE; có traffic vẫn latch, re-arm sớm bị từ chối. |
| Late within timeout | HB muộn nhưng chưa hết hạn, không đổi state. |
| Late heartbeat at deadline | Đúng biên ≥ timeout: FAILSAFE trước khi nhận mới. |
| Heartbeat priority | Source cũ gây HOLD, sau đó HB timeout gây FAILSAFE; xem reason_log. |
| Degrade and recover | FRESH → HOLD → FRESH khi source mới kịp trở lại. |
| Stale result failsafe rearm | HB khỏe nhưng source cũ gây FAILSAFE; cần healthy + re-arm. |

Để tự kiểm tra, mở hình từng kịch bản trong phụ lục: xác định đường HB/source nào chạm ngưỡng trước, dự đoán state và đối chiếu panel trên. Với HOLD, hỏi liệu result mới có về trước FAILSAFE không. Với FAILSAFE, hỏi thêm điều kiện mở latch và dữ liệu mới sau INIT. Đây là ba câu hỏi đủ để giải thích cả tám timeline.

Không lấy tám hình này làm tám phép đo board. Các mốc Stateflow là **SIMULATED**; số liệu F5 ở B3 là **MEASURED** từ log đã có. UNKNOWN đối với phép đo phần cứng mới chưa có log, latency cạnh GPIO và re-arm vật lý có điều kiện. Bài 4C sẽ đọc fault-injection evidence riêng.

**Chốt:** cùng một mất dữ liệu có thể gây FRESH, HOLD hoặc FAILSAFE tùy tuổi và lịch sử state; phục hồi traffic không tự phục hồi quyền output.

??? note "Tất cả tám hình Stateflow gốc — mở khi cần đối chiếu"
    Tất cả hình dưới đây là **SIMULATED**, không phải trace board. Trục X chung là clock supervisor (ms); trên là state rời rạc, giữa là LED logic (các đường được xếp lệch cho dễ đọc), dưới là tuổi HB (xanh) và source (cam), cùng các ngưỡng dashed. Các mốc xấp xỉ được đọc trực quan từ hình, không phải log số mới. Tên hình là tên kịch bản gốc. Không nhầm mốc injection trên trục X với tuổi ở trục Y.

    **B10.1. Healthy — điều kiện bình thường**

    ![Healthy timeline](../assets/fig/stateflow/healthy_timeline.png)

    Đọc panel trên: từ INIT sang FRESH và giữ FRESH. Panel dưới: hai tuổi tạo răng cưa nhỏ, giảm mỗi lần nhận metadata mới và không chạm ngưỡng. D4 bật, D5/D6 không bật. **Kết luận:** traffic hợp lệ, đúng hạn duy trì FRESH; không chứng minh không có false trip dài hạn.

    **B10.2. Single missed heartbeat — bỏ một heartbeat**

    ![Single missed heartbeat](../assets/fig/stateflow/single_missed_heartbeat_timeline.png)

    Tại vạch injection có một HB bị lỡ; HB tiếp theo vẫn đến trước timeout. D4 và state không đổi; tuổi HB có khoảng lớn hơn nhưng vẫn nhỏ hơn ngưỡng. **Kết luận:** mất một bản tin không nhất thiết là mất liveness; chính elapsed kể từ HB hợp lệ cuối quyết định.

    **B10.3. Missed heartbeat recovery — mất HB kéo dài và hồi phục**

    ![Missed heartbeat recovery](../assets/fig/stateflow/missed_heartbeat_recovery_timeline.png)

    Panel state đi trực tiếp từ FRESH sang FAILSAFE. Khi traffic trở lại, đường tuổi giảm nhưng state vẫn FAILSAFE. Re-arm pulse sớm không đủ điều kiện; pulse muộn hơn đưa về INIT rồi mới FRESH. **Kết luận:** phục hồi giao tiếp và phục hồi quyền sử dụng output là hai sự kiện khác nhau.

    **B10.4. Late within timeout — tới muộn nhưng còn trong hạn**

    ![Late within timeout](../assets/fig/stateflow/late_within_timeout_timeline.png)

    Vạch injection và traffic returns ở gần đầu timeline; đường activity có khoảng ngắt. State vẫn FRESH, tuổi HB tăng một đoạn nhưng chưa hết timeout. **Kết luận:** có jitter/trễ không đồng nghĩa vi phạm timeout; còn phụ thuộc thời điểm receipt trước đó.

    **B10.5. Late heartbeat at deadline — đúng biên timeout**

    ![Late heartbeat at deadline](../assets/fig/stateflow/late_heartbeat_at_deadline_timeline.png)

    Tại thời điểm quanh 300 ms trên trục X (SIMULATED, đọc xấp xỉ), state nhảy FAILSAFE. Traffic trở lại không xóa latch; pulse re-arm sớm không làm thoát, pulse muộn đưa INIT rồi FRESH. **Kết luận:** deadline được kiểm tra trước khi sự kiện mới che timeout. Dấu bằng thuộc phía hết hạn (`>=`).

    **B10.6. Heartbeat priority — hai điều kiện cùng cần xét**

    ![Heartbeat priority](../assets/fig/stateflow/heartbeat_priority_timeline.png)

    Sau injection, tuổi source tăng trước, state chuyển HOLD. Sau đó HB cũng im lặng; FAILSAFE xuất hiện khi HB timeout. Panel dưới tiếp tục tăng vì không có dữ liệu thay. Hình không có đường phục hồi ở cuối. **Kết luận:** HOLD không vô hiệu hóa kiểm tra heartbeat; nếu HB và source cùng hết hạn, chart ưu tiên guard heartbeat theo thiết kế. Chỉ nhìn state 3 chưa biết reason; cần `reason_log` để kiểm mã nguyên nhân.

    **B10.7. Degrade and recover — suy giảm rồi hồi phục từ HOLD**

    ![Degrade and recover](../assets/fig/stateflow/degrade_and_recover_timeline.png)

    State đi FRESH→HOLD→FRESH; source age tăng tới ngưỡng HOLD rồi giảm khi traffic hồi phục, chưa vượt ngưỡng FAILSAFE. LED D5 chỉ bật trong HOLD. **Kết luận:** HOLD có thể phục hồi tự động khi healthy; latch chỉ áp dụng FAILSAFE.

    **B10.8. Stale result failsafe rearm — HB còn nhưng source cũ**

    ![Stale result failsafe rearm](../assets/fig/stateflow/stale_result_failsafe_rearm_timeline.png)

    Quan sát xấp xỉ: injection ở 200 ms, HOLD khoảng 325 ms, FAILSAFE khoảng 625 ms, traffic returns 700 ms; pulse sớm khoảng 900 ms không đủ, pulse khoảng 1700 ms đưa INIT rồi FRESH khoảng 1750 ms (SIMULATED, đọc hình). Nguồn tuổi cam tăng qua ngưỡng trong khi đường HB thấp. Khi traffic quay lại, dữ liệu khỏe chưa đủ để mở latch ngay. Khoảng healthy cần đạt lim(4) và re-arm; INIT yêu cầu metadata mới sau epoch. **Kết luận:** mô hình xác nhận logic alive ≠ fresh và latching trong kịch bản này; không phải phép đo re-arm vật lý.

## Trắc nghiệm

<div class="quiz" markdown>
<p class="quiz-q">Trong model top-level, Accepted_UART đã biểu diễn gì?</p>

![Top level](../assets/fig/stateflow/model_top_level.png)

- [ ] Dạng sóng UART từng bit
- [x] Metadata heartbeat và result đã được chấp nhận, cùng thời gian và lệnh re-arm
- [ ] Lịch chạy đầy đủ Linux và DMA
- [ ] Hình ảnh camera gốc

<div class="quiz-why" markdown>
Mô hình bắt đầu sau lớp accept. Không dùng mô hình này để kết luận CRC hoặc scheduler thực tế đạt deadline.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Timeline late heartbeat at deadline vào FAILSAFE rồi traffic trở lại. Vì sao chưa FRESH ngay?</p>

![Deadline](../assets/fig/stateflow/late_heartbeat_at_deadline_timeline.png)

- [ ] Vì CRC không bao giờ khớp nữa
- [ ] Vì clock TIM2 dừng
- [x] Vì timeout được đánh giá trước arrival, FAILSAFE bị latch đến re-arm đủ điều kiện
- [ ] Vì phải tăng baud

<div class="quiz-why" markdown>
Một sự kiện mới không xóa lịch sử timeout đã xảy ra. Latch buộc phân biệt phục hồi traffic với cho phép hoạt động lại.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Trong degrade and recover, tại sao FRESH có thể trở lại mà không có re-arm?</p>

![Degrade and recover](../assets/fig/stateflow/degrade_and_recover_timeline.png)

- [ ] FAILSAFE cũng không cần re-arm
- [ ] LED là bộ định thời chính
- [ ] Source age không được kiểm tra
- [x] Trạng thái mới chỉ là HOLD, và healthy trở lại trước khi FAILSAFE

<div class="quiz-why" markdown>
HOLD là grace state có thể phục hồi. FAILSAFE khác HOLD vì bị chốt.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Tick 1 kHz và TIM2 1 MHz có chức năng nào?</p>

- [x] Tick lập lịch/chờ; TIM2 đo timestamp và tuổi theo microsecond
- [ ] Tick đo bit UART, TIM2 chạy model ONNX
- [ ] Cả hai chỉ dùng LED
- [ ] TIM2 cùng gốc với clock Pi nên lấy hiệu trực tiếp được

<div class="quiz-why" markdown>
Tần số tick và độ phân giải timer phục vụ mục đích khác nhau. Clock Pi và MCU vẫn cần ánh xạ nếu lấy hiệu timestamp.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Frame có CRC hợp lệ, wire sequence mới nhưng input_seq lặp. Điều gì xảy ra?</p>

- [ ] Tự động làm mới last inference
- [ ] Phải reset MCU
- [x] Có thể tiến wire watermark nhưng không cập nhật freshness của result
- [ ] Đổi ngưỡng HOLD

<div class="quiz-why" markdown>
Wire sequence xác định bản tin truyền; input sequence xác định thông tin nguồn. Gửi lại kết quả cũ không làm thông tin mới hơn.
</div>
</div>

## Câu thầy có thể hỏi

??? question "Tại sao nguồn đã cũ ngay khi vừa nhận inference?"
    Age-at-send đã gồm input waiting, xử lý và chờ bridge. MCU cộng thêm allowance truyền và elapsed kể từ receipt. Không xem age bằng zero tại receipt.

??? question "Ba task và hai clock để làm gì?"
    Supervisor ưu tiên cao nhất quyết định trạng thái; RX parser nhận dữ liệu, status ghi log độc lập. SysTick phục vụ lịch RTOS, TIM2 đo timestamp µs. Chưa có chứng minh WCET cứng.

??? question "Re-arm đã chạy được trên board chưa?"
    Portable C và Stateflow có điều kiện healthy và re-arm; main hiện không nối lời gọi đó vào đường firmware. Runner mặc định reset STM32. Không được đồng nhất mô phỏng re-arm với reset thực tế.

## Nguồn đối chiếu

??? note "SOURCE — đường dẫn repo và phạm vi kiểm chứng"
    [`os/stm32/firmware/main.c`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/main.c), `Makefile`, [`FreeRTOSConfig.h`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/FreeRTOSConfig.h), [`clock_config.h`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/clock_config.h), [`uart_budget.h`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/firmware/uart_budget.h); [`os/stm32/src/supervisor.c`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/src/supervisor.c), [`supervisor_protocol.c`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/stm32/src/supervisor_protocol.c); [`os/protocol/PROTOCOL.md`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/protocol/PROTOCOL.md), [`hea_proto.c`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/protocol/src/hea_proto.c); [`os/tools/experiments/e4_campaign.py`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/os/tools/experiments/e4_campaign.py); [`CHART_INVENTORY.md`](https://github.com/KaiserRichard/edge-ai-video-runtime/blob/main/sim/os_supervisor/figures/CHART_INVENTORY.md) từ `OSCN_ChatGPT_pack2.zip`; toàn bộ hình Stateflow gốc. Không có model binary/scenario runner Stateflow trong source ZIP; mô tả timeline theo hình đã mở, không chạy MATLAB.

