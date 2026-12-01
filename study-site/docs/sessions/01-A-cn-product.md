---
title: "Session 1 — A. Kiến trúc hệ thống, camera và nguồn dữ liệu"
course: CN
session: 1
part: A
---
# Session 1 — Phần A. Kiến trúc hệ thống, camera và nguồn dữ liệu

**Mục tiêu:** Hiểu đường đi của một frame, lý do nén JPEG, cách tính bitrate và cách đọc kết quả CN-T2/T5. Dành khoảng 20–30 phút cho nội dung chính và thao tác widget; phần đọc thêm và bảo vệ có thể học sau.

## A1. Một ảnh đi qua hệ thống như thế nào?

Giả sử ta muốn camera trên Raspberry Pi gửi ảnh liên tục sang laptop để nhận dạng. Nếu đường truyền chậm hoặc laptop xử lý không kịp, kết quả AI có thể đến khi vật thể đã di chuyển sang vị trí khác. Vậy bài toán không chỉ là **gửi được ảnh**, mà còn là nhận đủ ảnh, đúng hạn và sử dụng thông tin còn mới.

![Sơ đồ khái niệm hệ thống](../assets/img/cn_pipeline_overview.jpg)

*CONCEPTUAL — Đường đi của dữ liệu; dashboard và phản hồi không được thể hiện đầy đủ trong hình.*

| Thành phần | Nhiệm vụ |
|---|---|
| Nguồn ảnh + Raspberry Pi | Tạo/đọc JPEG, chia frame thành các gói RTP và gửi bằng UDP. |
| Laptop (receiver) | Nhận gói, ghép lại ảnh (reassembly), kiểm tra thời hạn và đưa ảnh hợp lệ vào AI nếu bật. |
| Phản hồi RTCP | Báo tình trạng tiếp nhận về sender; có thể dùng làm đầu vào cho điều chỉnh bitrate. |
| Dashboard | Hiển thị telemetry và kết quả, không quyết định trực tiếp việc nhận hay loại ảnh. |

![Minh họa packetization](../assets/img/cn_packetization.jpg)

*CONCEPTUAL — Sender chia **chuỗi byte JPEG** thành các mảnh, không cắt ảnh thành từng vùng không gian như hình minh họa. Mất mảnh bắt buộc có thể khiến cả frame không ghép được.*

Ở Phần A, ta tìm hiểu dữ liệu trước khi gửi. Phần B sẽ giải thích RTP, UDP, RTCP, jitter và hàng đợi. Session 2 dùng SimEvents v2 để nghiên cứu những cơ chế này bằng thực thể mô phỏng, không xử lý từng pixel thật.

## A2. Camera tạo bao nhiêu dữ liệu?

Video là chuỗi ảnh (frame). Tốc độ khung hình \(f\) tính bằng FPS (frame/s). Với cấu hình CN-T2 là 15 FPS, khoảng cách danh định giữa hai frame là:

\[T_f=\frac{1}{f}=\frac{1}{15}\,\text{s}=66.67\,\text{ms}.\]

Đây là lịch lý tưởng, không phải cam kết về thời gian lấy ảnh thực tế.

<!-- WIDGET: frame-generation-clock -->

<div id="s1a-frame-clock">
  <style>
    #s1a-frame-clock { border: 1px solid currentColor; border-radius: 12px; padding: 18px; margin: 20px 0; color: inherit; }
    #s1a-frame-clock input { width: 100%; accent-color: #14b8a6; }
    #s1a-frame-clock .s1af-metrics { display: flex; flex-wrap: wrap; gap: 24px; margin: 16px 0; }
    #s1a-frame-clock .s1af-value { font-size: 1.6em; font-weight: 700; }
    #s1a-frame-clock svg { width: 100%; height: auto; }
  </style>
  <h3>Thử thay đổi FPS</h3>
  <label>
    Tốc độ camera:
    <strong class="s1af-fps">15</strong> FPS
    <input class="s1af-slider" type="range" min="5" max="30" step="5" value="15">
  </label>
  <div class="s1af-metrics">
    <div>
      Chu kỳ khung hình
      <div class="s1af-value s1af-period"></div>
    </div>
    <div>
      Số ảnh trong 1 giây
      <div class="s1af-value s1af-count"></div>
    </div>
  </div>
  <svg class="s1af-timeline" viewBox="0 0 600 125" role="img" aria-label="Timeline các khung hình"></svg>
  <small>CALCULATED — Lịch tạo ảnh lý tưởng.</small>
  <script>
    (() => {
      const root = document.getElementById("s1a-frame-clock");
      const slider = root.querySelector(".s1af-slider");
      const svg = root.querySelector(".s1af-timeline");
      function render() {
        const fps = Number(slider.value);
        root.querySelector(".s1af-fps").textContent = fps;
        root.querySelector(".s1af-period").textContent = (1000 / fps).toFixed(2) + " ms";
        root.querySelector(".s1af-count").textContent = fps;
        let html = '<path d="M25 75 H575" stroke="currentColor" fill="none"/>';
        for (let i = 0; i < fps; i++) {
          const x = 25 + i * 550 / fps;
          const w = Math.min(35, 500 / fps);
          html += `<rect x="${x}" y="20" width="${w}" height="42" rx="3" fill="#14b8a6" fill-opacity=".28" stroke="#14b8a6"/>`;
          html += `<path d="M${x} 62 V75" stroke="#14b8a6"/>`;
        }
        for (const t of [0, 250, 500, 750, 1000]) {
          const x = 25 + t * .55;
          html += `<text x="${x}" y="98" text-anchor="middle" font-size="12" fill="currentColor">${t}</text>`;
        }
        html += '<text x="300" y="120" text-anchor="middle" font-size="13" fill="currentColor">Thời gian (ms)</text>';
        svg.innerHTML = html;
      }
      slider.addEventListener("input", render);
      render();
    })();
  </script>
</div>

Thử tăng từ 15 lên 30 FPS: chu kỳ giảm một nửa, nhưng số ảnh phải phục vụ trong một giây tăng gấp đôi.

**Một frame lớn đến mức nào?** Với ảnh RGB888, mỗi pixel có 3 kênh màu, mỗi kênh 8 bit. Nếu độ phân giải là 640 × 480:

\[S_{\mathrm{raw}}=640\times480\times3=921600\,\text{B}=921.6\,\text{kB}.\]

*CALCULATED — Dữ liệu pixel chưa nén; B là byte, kB dùng hệ thập phân.*

Ta mới tính một ảnh. Nếu truyền 15 ảnh mỗi giây, đường truyền sẽ phải phục vụ bao nhiêu bit?

## A3. Vì sao nén JPEG? Quality ảnh hưởng bitrate ra sao?

\[R_{\mathrm{raw}}=921600\times15\times8=110.592\,\text{Mb/s}.\]

Đây là tốc độ dữ liệu RGB chưa nén, chưa tính overhead giao thức. Nhóm chọn JPEG để giảm lượng dữ liệu phải truyền, **không phải vì đã đo được đường Ethernet chỉ có 100 Mb/s**. Tốc độ link thực tế không được xác định trong bảng CN-T2/T5.

JPEG giảm kích thước ảnh bằng cách khai thác cấu trúc ảnh và lượng tử hóa thông tin. `quality` điều chỉnh mức nén, không phải phần trăm số pixel được giữ lại. Hai ảnh cùng quality vẫn có thể có kích thước khác nhau.

Nếu kích thước JPEG trung bình là \(\overline S\) byte/frame, bitrate dữ liệu ảnh là:

\[R_{\mathrm{image}}=8\overline S f\quad(\text{bit/s}).\]

<!-- WIDGET: image-bitrate-calculator -->

<div id="s1a-bitrate">
  <style>
    #s1a-bitrate { border: 1px solid currentColor; border-radius: 12px; padding: 18px; margin: 20px 0; color: inherit; }
    #s1a-bitrate input { width: 100%; accent-color: #14b8a6; }
    #s1a-bitrate .s1ab-row { margin: 15px 0; }
    #s1a-bitrate .s1ab-track { height: 25px; border: 1px solid currentColor; border-radius: 5px; overflow: hidden; }
    #s1a-bitrate .s1ab-fill { height: 100%; transition: width .15s; }
    #s1a-bitrate .s1ab-result { font-size: 1.6em; font-weight: bold; }
  </style>
  <h3>Tính bitrate của dữ liệu ảnh</h3>
  <label>
    FPS: <strong class="s1ab-fps-label">15</strong>
    <input class="s1ab-fps" type="range" min="5" max="30" step="1" value="15">
  </label>
  <label>
    Kích thước JPEG trung bình:
    <strong class="s1ab-size-label">5650</strong> byte
    <input class="s1ab-size" type="range" min="1000" max="20000" step="50" value="5650">
  </label>
  <div class="s1ab-row">
    JPEG bitrate
    <div class="s1ab-result s1ab-jpeg-value"></div>
  </div>
  <div class="s1ab-row">
    RGB chưa nén, 640 × 480:
    <strong class="s1ab-raw-value"></strong>
    <div class="s1ab-track">
      <div class="s1ab-fill" style="width:100%;background:#64748b"></div>
    </div>
  </div>
  <div class="s1ab-row">
    JPEG:
    <strong class="s1ab-small-value"></strong>
    <div class="s1ab-track">
      <div class="s1ab-fill s1ab-jpeg-bar" style="background:#14b8a6"></div>
    </div>
  </div>
  <small>CALCULATED — Không bao gồm overhead giao thức. RGB dùng 3 byte/pixel.</small>
  <script>
    (() => {
      const root = document.getElementById("s1a-bitrate");
      const fpsInput = root.querySelector(".s1ab-fps");
      const sizeInput = root.querySelector(".s1ab-size");
      function render() {
        const fps = Number(fpsInput.value);
        const size = Number(sizeInput.value);
        const jpeg = size * fps * 8 / 1e6;
        const raw = 640 * 480 * 3 * fps * 8 / 1e6;
        root.querySelector(".s1ab-fps-label").textContent = fps;
        root.querySelector(".s1ab-size-label").textContent = size;
        root.querySelector(".s1ab-jpeg-value").textContent = jpeg.toFixed(3) + " Mb/s";
        root.querySelector(".s1ab-small-value").textContent = jpeg.toFixed(3) + " Mb/s";
        root.querySelector(".s1ab-raw-value").textContent = raw.toFixed(3) + " Mb/s";
        root.querySelector(".s1ab-jpeg-bar").style.width = (100 * jpeg / raw) + "%";
      }
      fpsInput.addEventListener("input", render);
      sizeInput.addEventListener("input", render);
      render();
    })();
  </script>
</div>

Thử tăng FPS hoặc kích thước JPEG gấp đôi; bitrate tăng gấp đôi nếu đại lượng còn lại không đổi. Widget chỉ tính dữ liệu ảnh, chưa cộng header; kích thước mặc định 5650 B là giá trị minh họa gần mức đo, không phải byte JPEG thuần đã đo.

**Nhóm đã đo như thế nào?** CN-T5 thay đổi quality, giữ payload 1200 B trong ba cấu hình q30/q60/q90 và đo lượng dữ liệu gửi.

![CN-T5 — bitrate và kích thước gói](../assets/fig/plots/06_quality_bitrate.png)

*MEASURED — CN-T5, mỗi cấu hình quality có 5 lần chạy. Trái: bitrate sender. Phải: histogram kích thước gói nhận trong q30/run1, không phải kích thước toàn bộ frame.*

| Quality | Byte RTP/frame trung bình | Bitrate sender |
|---:|---:|---:|
| 30 | 5650.4 | 0.679 Mb/s |
| 60 | 5777.2 | 0.694 Mb/s |
| 90 | 10537.4 | 1.266 Mb/s |

Cột byte/frame trong `hw_tables.md` mang tên “Mean JPEG bytes/frame”, nhưng được tính từ tổng byte RTP trong `sender.csv`, gồm cả header RTP và header mảnh. Bitrate sender cũng không phải toàn bộ lưu lượng Ethernet trên dây.

<!-- WIDGET: measured-quality-comparison -->

<div id="s1a-quality">
  <style>
    #s1a-quality { border: 1px solid currentColor; border-radius: 12px; padding: 18px; margin: 20px 0; color: inherit; }
    #s1a-quality .s1aq-buttons { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
    #s1a-quality button { border: 1px solid currentColor; border-radius: 7px; padding: 8px 12px; color: inherit; background: transparent; cursor: pointer; }
    #s1a-quality button[aria-pressed="true"] { border: 2px solid #14b8a6; font-weight: bold; }
    #s1a-quality .s1aq-track { height: 24px; border: 1px solid currentColor; border-radius: 4px; overflow: hidden; }
    #s1a-quality .s1aq-bar { height: 100%; background: #64748b; }
    #s1a-quality .s1aq-row { margin: 12px 0; }
  </style>
  <h3>JPEG quality — kết quả đo CN-T5</h3>
  <div class="s1aq-buttons">
    <button type="button" data-q="30">Quality 30</button>
    <button type="button" data-q="60">Quality 60</button>
    <button type="button" data-q="90">Quality 90</button>
  </div>
  <p>Byte RTP trung bình/frame: <strong class="s1aq-bytes"></strong></p>
  <p>Số packet/frame trung bình: <strong class="s1aq-packets"></strong></p>
  <div class="s1aq-chart"></div>
  <small>MEASURED — 5 lần chạy mỗi cấu hình. Chỉ hiển thị các điểm đã đo.</small>
  <script>
    (() => {
      const root = document.getElementById("s1a-quality");
      const data = {
        30: { bytes: 5650.4, bitrate: .679, packets: 5.003 },
        60: { bytes: 5777.2, bitrate: .694, packets: 5.024 },
        90: { bytes: 10537.4, bitrate: 1.266, packets: 9.211 }
      };
      const buttons = root.querySelectorAll("[data-q]");
      function render(q) {
        const d = data[q];
        root.querySelector(".s1aq-bytes").textContent = d.bytes.toFixed(1) + " byte";
        root.querySelector(".s1aq-packets").textContent = d.packets.toFixed(3);
        buttons.forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.q) === q)));
        root.querySelector(".s1aq-chart").innerHTML = [30, 60, 90].map(k => {
          const v = data[k].bitrate;
          const color = k === q ? "#14b8a6" : "#64748b";
          return `<div class="s1aq-row">Q${k} — ${v.toFixed(3)} Mb/s
            <div class="s1aq-track"><div class="s1aq-bar" style="width:${100*v/1.4}%;background:${color}"></div></div>
          </div>`;
        }).join("");
      }
      buttons.forEach(b => b.addEventListener("click", () => render(Number(b.dataset.q))));
      render(30);
    })();
  </script>
</div>

Nhìn q30 → q60: quality tăng gấp đôi nhưng bitrate chỉ tăng nhẹ. q90 cần nhiều byte và nhiều gói hơn. So với 110.592 Mb/s của RGB chưa nén trong ví dụ 640 × 480, 15 FPS, mức đo 0.679–1.266 Mb/s cho thấy lợi ích lớn của việc nén. Hai đại lượng khác nhau về overhead; đây là so sánh minh họa, không phải tỷ số nén chính xác hay phép đo tốc độ đường Ethernet.

**Kết luận:** Quality là một tham số điều khiển lượng dữ liệu, nhưng quan hệ không tuyến tính trong tập đo này. CN-T5 chưa đo độ chính xác AI hay chất lượng hình ảnh cảm nhận, cũng chưa chứng minh ABR vòng kín trên phần cứng. Không thể kết luận q30 luôn tốt nhất.

## A4. Không có camera thật thì kiểm thử bằng cách nào?

Sender chỉ cần một frame JPEG và thông tin nhận dạng. Vì vậy nhóm tách nguồn ảnh khỏi phần truyền thông (source abstraction).

| Nguồn (`sources.py`) | Dữ liệu đầu vào | Nén lại tại nguồn |
|---|---|---|
| `synthetic` | Ảnh kiểm thử do Pillow tạo | Có |
| `jpegdir:` | File JPEG có sẵn | Không |
| `mjpeg-pipe` | Luồng JPEG nối tiếp | Không |
| `shm:` | Ảnh RGB từ giao diện camera | Có |

![Ba ảnh kiểm thử từ SyntheticSource](../assets/fig/plots/cn1a_synthetic_source_samples.png)

*SOURCE-derived — ảnh minh họa được tạo bằng chính `SyntheticSource`, quality 75; không phải ảnh camera trong một lần đo CN-T2/T5. Đường đen và số frame thay đổi; kích thước JPEG cũng thay đổi.*

Các nguồn trả về cùng một cấu trúc `CapturedFrame`: `frame_id` (mã ảnh), `jpeg` (chuỗi byte), `t_capture_mono_ns` (thời điểm lấy ảnh trên monotonic clock, ns) và `quality` (nếu biết). Frame ID khác RTP sequence number của từng gói. Với `shm:`, timestamp này là lúc chương trình lấy được bản sao ảnh hợp lệ, không phải thời điểm cảm biến bắt đầu phơi sáng.

Bên nhận cũng có ba chế độ AI: **off** (không inference), **synthetic** (giả lập thời gian phục vụ), **ONNX** (chạy MobileNetV2 thật bằng ONNX Runtime). Synthetic source và synthetic inference độc lập với nhau. Dùng ảnh kiểm thử vẫn có thể gửi UDP thật; dùng AI synthetic không chứng minh hiệu năng mạng neural thật.

??? info "Đọc thêm: chi tiết nguồn ảnh, JPEG và mã nguồn"

    - JPEG: biến đổi màu, chia khối, DCT, lượng tử hóa, mã hóa. Lượng tử hóa làm mất thông tin; nhóm dùng encoder có sẵn.
    - `jpegdir:` đọc các file theo thứ tự rồi quay vòng, giữ nguyên byte JPEG; `mjpeg-pipe` tách ảnh theo marker SOI `FF D8` và EOI `FF D9` trong luồng đầu vào của dự án.
    - `ShmSource.read()` chọn frame chưa đọc, sao chép dữ liệu đã kiểm tra, lấy timestamp rồi nén JPEG.
    - `_SyntheticModel` dùng `time.sleep(service_ms / 1000)` để đại diện thời gian phục vụ, không tái tạo mức tranh chấp CPU/bộ nhớ của ONNX.

    | File (dưới `cn/rtp/rtp/`) | Vai trò |
    |---|---|
    | `sources.py`, `sender.py` | Tạo/đọc ảnh, điều khiển gửi |
    | `packet.py`, `payload.py` | Biểu diễn gói, chia/ghép mảnh |
    | `receiver.py`, `rxstats.py`, `playout.py` | Nhận, thống kê, thời hạn |
    | `rtcp.py`, `abr.py` | Phản hồi và điều chỉnh bitrate |
    | `edge_ai.py`, `telemetry.py` | Xử lý AI và giám sát |

    SOURCE — [repository edge-ai-video-runtime](https://github.com/KaiserRichard/edge-ai-video-runtime). Không cần đọc hết code ở phần này.

## A5. Baseline CN-T2: Hệ thống hoạt động tốt đến đâu?

Trước khi tạo mất gói hoặc quá tải, ta cần một cấu hình tham chiếu (baseline). CN-T2 dùng Ethernet, 640 × 480, quality 75, 15 FPS, 5 lần chạy, không cấu hình mất gói chủ động.

| Chỉ số | Kết quả |
|---|---:|
| Packet loss | 0% |
| Frame đúng hạn | 100% |
| Số packet/frame trung bình | 6.080 |
| Jitter | 0.14 ms |
| Capture-to-AI P50 / P95 | 66.62 / 72.20 ms |
| Kết quả AI mỗi giây | 15.01 |

*MEASURED — `hw_tables.md`, CN-T2. Các giá trị tổng hợp từ 5 lần chạy, không phải cam kết cho từng frame.*

P50 là trung vị; P95 là ngưỡng mà khoảng 95% mẫu không vượt quá. Capture-to-AI ở đây đo từ lúc nguồn lấy ảnh đến lúc sender nhận lại kết quả AI trên cùng đồng hồ sender; nó gồm cả đường đi, xử lý và đường về, **không phải riêng thời gian inference**.

![RTP metadata và bước timestamp](../assets/fig/plots/01_rtp_metadata.png)

*MEASURED — hình gốc từ hai lần chạy riêng: CN-T3/loss5/run1 (trái) và CN-T2/run1 (phải).*

Nhìn bên phải: clock RTP 90 kHz, 15 FPS thì bước danh định là \(90000/15=6000\) tick. Các bước timestamp tập trung quanh mốc 6000, phù hợp với nhịp gửi danh định trong lần chạy này. Đây không phải phép đo thời điểm phơi sáng hay jitter một chiều. Bên trái minh họa sáu gói thuộc một frame, cùng timestamp; gói cuối có marker. Phần B sẽ giải thích header chi tiết.

**Kết luận:** Hệ thống hoạt động tốt trong baseline khảo sát. Nhưng nếu mất một gói thì cả ảnh có thể không ghép được; nếu đủ gói nhưng đến muộn, ảnh cũng có thể không còn hữu ích. Ta cần nghiên cứu tiếp các điều kiện mạng xấu hơn, không suy rộng 100% đúng hạn cho mọi đường truyền.

## A6. Kiểm tra hiểu bài và chuẩn bị bảo vệ

Hãy nhớ ba quan hệ: chu kỳ = 1/FPS; dữ liệu RGB888 = rộng × cao × 3 byte; bitrate ảnh = 8 × byte/frame × FPS. Quan trọng hơn là giải thích được **vì sao nhóm dùng JPEG, vì sao nguồn ảnh tách khỏi sender, và baseline chứng minh được đến đâu**.

<div class="quiz" markdown>
<p class="quiz-q">Camera được cấu hình 15 FPS. Chu kỳ danh định giữa hai frame là bao nhiêu?</p>

- [ ] 15 ms
- [x] 66.67 ms
- [ ] 150 ms
- [ ] 1000 ms

<div class="quiz-why" markdown>
Một giây có 1000 ms. Lấy 1000 chia cho 15 được khoảng 66.67 ms.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Ảnh RGB888 chưa nén, độ phân giải 640 × 480, chứa bao nhiêu byte dữ liệu pixel?</p>

- [ ] 307200 B
- [ ] 614400 B
- [x] 921600 B
- [ ] 640 B

<div class="quiz-why" markdown>
Mỗi pixel RGB888 cần ba byte. Kích thước bằng 640 × 480 × 3 = 921600 byte.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Nếu tăng FPS từ 15 lên 30 nhưng giữ nguyên kích thước JPEG trung bình, bitrate ảnh thay đổi thế nào?</p>

- [ ] Giảm một nửa
- [ ] Không thay đổi
- [ ] Tăng gấp bốn
- [x] Tăng gấp đôi

<div class="quiz-why" markdown>
Bitrate ảnh tỷ lệ thuận với FPS khi kích thước trung bình của frame không đổi.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">JPEG quality bằng 75 có ý nghĩa gì?</p>

- [x] Tham số điều chỉnh mức nén của encoder
- [ ] Giữ đúng 75% số pixel
- [ ] AI nhận dạng đúng 75%
- [ ] JPEG chiếm đúng 75% kích thước RGB

<div class="quiz-why" markdown>
Quality là tham số điều khiển quá trình nén. Nó không trực tiếp biểu diễn tỷ lệ kích thước, số pixel hay độ chính xác AI.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Synthetic source gửi ảnh qua mạng. Điều nào sau đây đúng?</p>

- [ ] Không có dữ liệu JPEG thật
- [ ] Toàn bộ mạng chỉ là mô phỏng
- [x] Ảnh kiểm thử có thể được truyền bằng giao thức thật
- [ ] Chắc chắn chứng minh camera thật hoạt động

<div class="quiz-why" markdown>
Synthetic source thay thế cách tạo ảnh. Chương trình vẫn có thể nén JPEG, tạo packet và truyền qua socket thật.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Kết quả CN-T2 có trung bình 6.080 packet/frame. Điều này có nghĩa gì?</p>

- [ ] Mỗi frame chứa đúng 6.08 packet
- [x] Số packet trung bình được tính trên nhiều frame
- [ ] Mỗi frame luôn có 6 packet
- [ ] Có 8% packet bị mất

<div class="quiz-why" markdown>
Packet count của từng frame là số nguyên. Giá trị trung bình của nhiều frame có thể là số thập phân.
</div>
</div>

??? question "Thầy hỏi: Tại sao nhóm dùng JPEG thay vì RGB chưa nén?"

    Dạ, ở 640 × 480, 15 FPS, RGB888 cần khoảng 110.6 Mb/s chỉ tính dữ liệu ảnh. Trong CN-T5, bitrate RTP sender đo được với JPEG chỉ khoảng 0.679–1.266 Mb/s. Nén giúp giảm tải truyền thông; đổi lại có thể mất thông tin ảnh. Nhóm chưa đo độ chính xác AI theo quality và không khẳng định link Ethernet thực tế chỉ có 100 Mb/s.

??? question "Thầy hỏi: Không có camera thật thì có kiểm thử mạng được không?"

    Dạ có. Synthetic source tạo JPEG thật rồi sender vẫn chia gói và gửi UDP thật. Ta kiểm thử được phần truyền thông nhưng chưa xác nhận hoạt động hay timing của camera vật lý. Nếu dùng synthetic inference, ta cũng chưa xác nhận tốc độ AI thật.

??? question "Thầy hỏi: Baseline không mất gói thì cần thí nghiệm thêm làm gì?"

    Dạ, CN-T2 chỉ khảo sát một điều kiện Ethernet. Khi mất gói, jitter hoặc tốc độ xử lý không theo kịp, frame có thể thiếu mảnh, trễ hạn hoặc trở nên cũ. Các phép thử tiếp theo tách từng yếu tố để đánh giá cơ chế cải tiến.

**Tiếp theo:** [Phần B — RTP, RTCP, receiver và inference](01-B-cn-mechanisms.md): một frame JPEG được chia gói như thế nào và vì sao mất gói có thể làm mất cả ảnh?
