---
title: "Session 1 — C. Chạy demo, đọc log và đánh giá hệ thống"
course: CN
session: 1
part: C
---
# Session 1 — Phần C. Chạy demo, đọc log và đánh giá hệ thống

**Lộ trình chính: 25–30 phút (ước tính)**, chưa tính cài đặt, chạy thí nghiệm phần cứng hoặc phần mở rộng. Sau 1A–1B, ta đã biết vì sao cần JPEG, RTP, playout và latest-value. Bây giờ hãy kiểm tra chúng trên sản phẩm: chạy gì, thấy gì và kết luận được gì?

## C1. Chọn đúng chế độ demo

```mermaid
flowchart LR
  S["Sender"] -- "RTP UDP 5004" --> R["Receiver"]
  R -- "RTCP phản hồi" --> S
  S -- "Telemetry 5006" --> D["Dashboard"]
  R -- "Telemetry 5007" --> D
  L["CSV đã lưu"] -. "Replay" .-> D
  D -- "HTTP 8080" --> B["Browser"]
```

| Chế độ | Dữ liệu | Chứng minh được gì? |
|---|---|---|
| Loopback | RTP thật, synthetic JPEG, localhost | Chức năng sender/receiver trên một máy |
| Replay | Log đã ghi | Diễn giải lần chạy cũ, không phải đo mới |
| Live | Telemetry của chương trình đang chạy | Quan sát hiện tại, chưa thay thế log |
| Hardware | Pi + camera + laptop | Chỉ các điều kiện vật lý thực sự đã thử |

RTP/RTCP mặc định ở receiver là UDP 5004/5005; sender có cặp port cục bộ riêng. Dashboard nhận telemetry 5006/5007 và phục vụ HTTP 8080. `127.0.0.1` là localhost, không đi qua mạng vật lý. `--bind` chọn nơi lắng nghe, `--host` chọn đích gửi.

Tự kiểm tra: Replay chạy tốt có chứng minh camera đang chạy không? **Không.**

## C2. Chạy loopback trước, rồi xem kết quả

Từ thư mục gốc repo, dùng Linux/WSL có Python, Pillow; Python cho dashboard từ 3.11. Với E2E cần dependencies phân tích (NumPy, pandas và các module trong repo). Kiểm tra commit, môi trường và thư mục trước khi chạy. Dùng Python venv thực tế, không cài vào môi trường hệ thống nếu không cần.

```bash
git rev-parse --short HEAD
python3 --version
python3 -c 'import PIL; print(PIL.__version__)'
```

**Bước 1 — Loopback không mất gói**

```bash
PYTHON="$PWD/.venv/bin/python" bash cn/rtp/scripts/loopback_demo.sh
```

Thay đường dẫn `PYTHON` nếu venv ở nơi khác. Script bật receiver, đợi `READY`, chạy sender 15 FPS × 10 s rồi drain và kiểm tra CSV.

| Câu hỏi | Trả lời |
|---|---|
| Làm gì? | Truyền RTP synthetic, AI off |
| Thành công? | 150 frame gửi, đủ số dòng packet dự kiến, 150 frame `ok`, ít nhất một RR có RTT |
| Chứng minh? | Kiểm thử truyền thông nội bộ đạt tiêu chí script |
| Lỗi dễ gặp? | Sai interpreter/Pillow hoặc port bị chiếm; đọc `receiver.log` và `sender.log` |

**Bước 2 — End-to-end với mất gói**

```bash
PYTHON="$PWD/.venv/bin/python" bash cn/rtp/scripts/e2e_loopback.sh
```

| Câu hỏi | Trả lời |
|---|---|
| Làm gì? | 20 s, 15 FPS, drop 5% tại sender, seed 7, synthetic AI 30 ms, latest |
| Thành công? | Có frame gửi, có AIRS trả về, tính được capture-to-AI P50/P95 không âm |
| Chứng minh? | Pipeline vẫn tạo được kết quả khi mất gói nhân tạo trong cấu hình này |
| Lỗi dễ gặp? | Thiếu thư viện phân tích; hoặc không có AIRS, cần đọc `ai.csv` và log |

SOURCE — hai script trong `cn/rtp/scripts/`. Số đo của lần chạy mới phải lấy từ output thật. Không dùng 5% làm kết quả loss đã đo, không dùng synthetic AI để kết luận độ chính xác neural network.

??? note "Mở rộng: chạy sender/receiver thủ công trên Windows"

    Mở hai PowerShell từ root repo, dùng venv đúng. Receiver trước:

    ```powershell
    $env:PYTHONPATH = "$PWD\cn\rtp"
    .\.venv\Scripts\python.exe -m rtp receiver --bind 127.0.0.1 --port 5004 --duration 30 --exit-on-bye --out-dir runs\manual-rx --rtcp-csv receiver_rtcp.csv
    ```

    Sau `READY RTP=5004 RTCP=5005`, chạy sender:

    ```powershell
    $env:PYTHONPATH = "$PWD\cn\rtp"
    .\.venv\Scripts\python.exe -m rtp sender --host 127.0.0.1 --port 5004 --source synthetic --fps 15 --duration 10 --out-dir runs\manual-tx --rtcp-csv sender_rtcp.csv
    ```

    Dùng thư mục mới cho mỗi lượt. `READY` mới chứng minh receiver đã sẵn sàng, chưa chứng minh nhận ảnh. Kiểm tra CSV bằng tiêu chí ở Bước 1; chạy thủ công không tự thực hiện mọi assertion của script.

Tự kiểm tra: 150 frame có đồng nghĩa 150 packet? **Không.**

## C3. Dashboard — xem đúng loại dữ liệu

**Bước 3 — Replay trước để tập đọc chỉ số.** Từ thư mục `dashboard/`, dùng Python đúng môi trường:

```bash
python -m dashboard --mode replay --replay samples/cn-loss5 --loop
```

Mở [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Nếu thiếu sample, dùng log thật được repo hỗ trợ hoặc các hình đã đóng gói. `--speed 2` chỉ đổi tốc độ hiển thị. Dừng bằng Ctrl+C.

| Câu hỏi | Trả lời |
|---|---|
| Làm gì? | Đọc lại CSV và hiển thị chỉ số |
| Thành công? | Trang mở, đúng nguồn replay, biểu đồ cập nhật |
| Chứng minh? | Đường đọc dữ liệu/hiển thị hoạt động |
| Lỗi dễ gặp? | Sai mode, thiếu sample, port 8080 bị chiếm |

**Bước 4 — Live.** Ba terminal từ root repo (Windows PowerShell, venv đã có). Khởi động dashboard, receiver, rồi sender; thực hiện receiver/sender liên tiếp.

??? example "Lệnh chạy live (mở khi thực hành)"

    Terminal 1:

    ```powershell
    $env:PYTHONPATH = "$PWD\dashboard;$PWD\cn\rtp"
    .\.venv\Scripts\python.exe -m dashboard --mode live
    ```

    Terminal 2:

    ```powershell
    $env:PYTHONPATH = "$PWD\cn\rtp"
    .\.venv\Scripts\python.exe -m rtp receiver --out-dir runs\rx --duration 30 --telemetry 127.0.0.1 --telemetry-session demo
    ```

    Terminal 3 (sau READY):

    ```powershell
    $env:PYTHONPATH = "$PWD\cn\rtp"
    .\.venv\Scripts\python.exe -m rtp sender --host 127.0.0.1 --port 5004 --source synthetic --duration 8 --out-dir runs\tx --telemetry 127.0.0.1 --telemetry-session demo
    ```

| Câu hỏi | Trả lời |
|---|---|
| Làm gì? | Quan sát telemetry trong lúc RTP đang chạy |
| Thành công? | Có dữ liệu mới của đúng session, CSV xác nhận nhận packet/frame |
| Chứng minh? | Giám sát live và truyền synthetic trong lần chạy này |
| Lỗi dễ gặp? | Sai session/host/port, hết duration, hoặc preview bị giới hạn |

Đọc theo thứ tự: bitrate → packet loss/jitter → frame `ok/late/lost` → RR → kết quả AI (nếu bật AI). Preview mặc định tối đa 5 FPS, không đồng nghĩa tốc độ RTP. Telemetry có queue hữu hạn và giới hạn kích thước; thiếu preview không tự chứng minh mất RTP. AI mặc định off trong demo live trên.

Tự kiểm tra: dashboard chỉ có 5 FPS preview có chứng minh sender chỉ gửi 5 FPS không? **Không.**

## C4. Đọc CSV — từ packet đến frame và feedback

| File | Một dòng là gì? | Cột cần xem trước |
|---|---|---|
| `sender.csv` | Frame được xử lý để gửi | `frame_id`, `n_pkts`, `bytes`, `quality` |
| `receiver.csv` | RTP packet hợp lệ | `seq`, `rtp_ts`, `frame_id`, `marker`, `bytes`, `t_arrival_rx_ns` |
| `frames_rx.csv` | Frame được theo dõi/phân loại | `complete`, `status`, `t_complete_rx_ns`, `t_playout_rx_ns` |
| `sender_rtcp.csv`, `receiver_rtcp.csv` (hoặc `rtcp.csv`) | Sự kiện điều khiển | `dir`, `type`, `fraction_lost`, `jitter`, `rtt_ms` |
| `ai.csv` | Công việc AI | `status`, `t_enqueue_rx_ns`, `t_start_rx_ns`, `t_done_rx_ns` |
| `results_tx.csv` | Kết quả nhận lại tại sender | `frame_id`, `t_capture_mono_ns`, `t_result_rx_mono_ns` |

**Bước 5 — Theo dõi frame thật.** Mở log CN-T3 `ge5_b4/run1/receiver.csv` trong archive: sáu packet đầu đều thuộc frame 0, chung timestamp 3506605502, sequence 40396–40401. Năm packet 1212 B, cuối 178 B. Dùng widget chọn P1 → P6.

<div id="s1c-packet-log">
<style>
#s1c-packet-log{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0}
#s1c-packet-log .s1cl-buttons{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
#s1c-packet-log button{border:1px solid currentColor;border-radius:6px;background:transparent;color:inherit;padding:8px;cursor:pointer}
#s1c-packet-log button[aria-pressed=true]{border:2px solid #14b8a6;background:rgba(20,184,166,.12)}
#s1c-packet-log svg{width:100%;height:auto}
#s1c-packet-log .s1cl-formula{font-family:monospace;overflow-wrap:anywhere}
</style>
<h3>Đọc packet thật từ receiver.csv</h3>
<p>MEASURED — CN-T3 ge5_b4 run1, frame 0, RTP timestamp 3506605502.</p>
<div class="s1cl-buttons"></div>
<svg class="s1cl-svg" viewBox="0 0 600 120" role="img" aria-label="Timeline sáu RTP packet"></svg>
<div class="s1cl-details" aria-live="polite"></div>
<p class="s1cl-formula"></p>
<script>
(()=>{
 const root=document.getElementById("s1c-packet-log");
 const rows=[
  [40396,1212,0,0,0,0],
  [40397,1212,0,.411834,37,2.3125],
  [40398,1212,0,.554849,50,2.98046875],
  [40399,1212,0,.679559,61,3.481689453125],
  [40400,1212,0,.790655,71,3.8890838623046875],
  [40401,178,1,.899846,81,4.2710161209106445]
 ];
 let selected=1;
 function draw(){
  const [seq,bytes,marker,arrival,transit,j]=rows[selected];
  root.querySelector(".s1cl-details").innerHTML=
   `<p><strong>Sequence:</strong> ${seq}<br>
   <strong>RTP bytes:</strong> ${bytes} B<br>
   <strong>Marker:</strong> ${marker}<br>
   <strong>Arrival:</strong> ${arrival.toFixed(6)} ms từ P1<br>
   <strong>Jitter:</strong> ${(j/90).toFixed(5)} ms</p>`;
  root.querySelector(".s1cl-formula").textContent=
   selected===0?"Packet đầu tiên: khởi tạo J = 0.":
   `D = ${transit-rows[selected-1][4]} ticks; `+
   `J = ${rows[selected-1][5].toFixed(4)} + (`+
   `${Math.abs(transit-rows[selected-1][4])} - `+
   `${rows[selected-1][5].toFixed(4)})/16 = `+
   `${j.toFixed(4)} ticks.`;
  const x=t=>25+550*t;
  let svg='<path d="M25 70 H575" stroke="currentColor"/>';
  rows.forEach((row,i)=>{
   const px=x(row[3]),c=i===selected?"#14b8a6":"#4389d8";
   svg+=`<path d="M${px} 35 V70" stroke="${c}" stroke-width="2"/>
   <circle cx="${px}" cy="35" r="5" fill="${c}"/>
   <text x="${px}" y="22" fill="currentColor" text-anchor="middle" font-size="11">P${i+1}</text>`;
  });
  for(const t of [0,.25,.5,.75,1]){
   svg+=`<text x="${x(t)}" y="90" text-anchor="middle" fill="currentColor" font-size="11">${t}</text>`;
  }
  svg+='<text x="300" y="115" text-anchor="middle" fill="currentColor">Thời gian (ms)</text>';
  root.querySelector(".s1cl-svg").innerHTML=svg;
  root.querySelectorAll("[data-i]").forEach(b=>
   b.setAttribute("aria-pressed",String(+b.dataset.i===selected)));
 }
 root.querySelector(".s1cl-buttons").innerHTML=rows.map((r,i)=>
  `<button type="button" data-i="${i}">P${i+1}<br>${r[0]}</button>`
 ).join("");
 root.querySelectorAll("[data-i]").forEach(b=>
  b.onclick=()=>{selected=+b.dataset.i;draw()});
 draw();
})();
</script>
</div>

MEASURED/CALCULATED: khoảng nhận giữa P1 và P2 là 0,411834 ms; jitter P2 = 2,3125 ticks ≈ 0,02569 ms. Đây là khoảng nhận tại receiver, không phải one-way delay. Tất cả sáu packet đến trong khoảng 0,9 ms, khác chu kỳ frame 66,67 ms. Marker không đủ chứng minh ghép ảnh; kiểm tra `frames_rx.csv`.

??? note "Đọc byte và sequence chi tiết"

    Ví dụ CALCULATED: JPEG 6000 B ở 1B tạo 6 packet, tổng RTP bytes = 6000 + 6×20 + 4 = 6124 B. Không tính UDP/IP/Ethernet. Trong sender có drop nhân tạo, `n_pkts` và `bytes` đếm packet attempts trước drop, không phải mọi packet thật sự lên mạng. `sendto()` thành công cũng không phải đo từng bit trên dây.

    Trong log thật nói trên, sequence 40469 → 40473 tạo gap ba số. Cần kiểm tra cả run và sender trước khi kết luận mất packet, vì có thể đến sai thứ tự. Frame mất toàn bộ packet có thể không xuất hiện ở receiver.

**Bước 6 — Tính đúng mẫu số.** Với run ngắn, một SSRC, sequence không lặp qua cả vòng, đối chiếu đúng tập packet gửi/nhận:

\[
p_{packet}=1-\frac{N_{rx,unique}}{\sum n_{pkts}},\qquad r_{on-time}=\frac{N_{ok}}{N_{sent\ frames}}.
\]

Ví dụ CALCULATED: 950/1000 packet → mất 5%. Cùng mất sáu trong 60 packet, nhưng số frame mất phụ thuộc chúng thuộc những ảnh nào.

<details markdown="1">
<summary>Thử phân bố mất gói (mở rộng)</summary>

<div id="s1c-loss-lab">
<style>
#s1c-loss-lab{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0}
#s1c-loss-lab .s1cl-controls{display:flex;flex-wrap:wrap;gap:6px}
#s1c-loss-lab button{color:inherit;background:transparent;border:1px solid currentColor;border-radius:5px;padding:4px 0;min-width:0;cursor:pointer}
#s1c-loss-lab .s1cl-row{display:grid;grid-template-columns:25px repeat(6,minmax(0,1fr)) 29px;gap:2px;align-items:center;margin:5px 0}
#s1c-loss-lab .s1cl-packet{background:#4389d8;border-color:#4389d8;color:white}
#s1c-loss-lab .s1cl-lost{background:#dc2626;border-color:#dc2626}
#s1c-loss-lab .s1cl-summary{font-weight:700;margin:15px 0}
</style>
<h3>Packet loss và frame loss</h3>
<p>Bấm vào packet để bật/tắt trạng thái mất gói.</p>
<div class="s1cl-controls">
<button type="button" data-mode="spread">Mất rải rác 6 gói</button>
<button type="button" data-mode="one">Mất 6 gói cùng ảnh</button>
<button type="button" data-mode="reset">Reset</button>
</div>
<div class="s1cl-frames"></div>
<p class="s1cl-summary" aria-live="polite"></p>
<small>CALCULATED — 10 frame, mỗi frame cần đủ 6 packet.</small>
<script>
(()=>{
 const root=document.getElementById("s1c-loss-lab");
 let lost=Array.from({length:60},(_,i)=>i%6===0&&i<36);
 function draw(){
  let framesLost=0,html="";
  for(let f=0;f<10;f++){
   const bad=lost.slice(f*6,f*6+6).some(Boolean);
   if(bad)framesLost++;
   html+=`<div class="s1cl-row"><span>F${f+1}</span>`;
   for(let k=0;k<6;k++){
    const i=f*6+k;
    html+=`<button type="button" data-packet="${i}"
    aria-label="Frame ${f+1}, packet ${k+1}"
    aria-pressed="${lost[i]}"
    class="s1cl-packet ${lost[i]?"s1cl-lost":""}">
    ${lost[i]?"×":k+1}</button>`;
   }
   html+=`<span>${bad?"Mất":"Đủ"}</span></div>`;
  }
  const n=lost.filter(Boolean).length;
  root.querySelector(".s1cl-frames").innerHTML=html;
  root.querySelector(".s1cl-summary").textContent=
   `Packet loss: ${(100*n/60).toFixed(1)}% (${n}/60) — `+
   `Frame loss: ${framesLost*10}% (${framesLost}/10)`;
  root.querySelectorAll("[data-packet]").forEach(b=>
   b.onclick=()=>{const i=+b.dataset.packet;lost[i]=!lost[i];draw()});
 }
 root.querySelectorAll("[data-mode]").forEach(b=>
  b.onclick=()=>{
   const mode=b.dataset.mode;
   lost=Array.from({length:60},(_,i)=>
    mode==="spread"?i%6===0&&i<36:mode==="one"?i<6:false);
   draw();
  });
 draw();
})();
</script>
</div>

</details>

![Packet loss và frame loss CN-T3, CN-T5](../assets/fig/plots/05_netem_frame_loss.png)

MEASURED — CN-T3, panel trái, 5 lần/cấu hình: loss5 đo 5,2% packet và 24% frame loss theo bảng; ge5_b4 đo 5,3% packet và 8,8% frame loss. Không suy rộng mọi kiểu mất gói; panel phải thuộc CN-T5. Session 2 phân tích mô hình xác suất và payload.

!!! warning "Mẫu số và frame vắng mặt"
    Archive `hw_tables.py` tính `lost`/số frame gửi (nếu có sender log), `ok`/số frame gửi; frame mất toàn bộ mà không có dòng `lost` không tự được cộng vào tử số. `metrics.py` tính frame loss theo các dòng receiver có mặt (`~complete`). Do đó phải ghi rõ định nghĩa; nếu muốn tỷ lệ mọi frame không hoàn chỉnh, cần đối chiếu cả ID không có ở receiver. Không tự sửa số lịch sử hoặc giả định mọi tỷ lệ cộng thành 100%.

RR: `fraction_lost=13` → 13/256 ≈ 5,08%; `jitter=18` ticks → 18/90 = 0,2 ms. Đây là ví dụ CALCULATED, không phải dòng đo. RTT không phải one-way delay.

<details markdown="1">
<summary>Xem đồ thị RTCP thực nghiệm (mở rộng)</summary>

![RTCP loss theo kỳ báo cáo](../assets/fig/plots/04_rtcp_loss.png)

MEASURED — trái: tổng hợp 5 lượt/cấu hình CN-T3; phải: loss5/run1, mỗi kỳ RR dao động quanh mức cấu hình 5%. Không lấy một RR thay cho toàn bộ run.

</details>

**Thành công** của bước đọc log là truy được một frame, giải thích đơn vị, clock và mẫu số; **chứng minh** cách tính metric có thể kiểm tra lại; lỗi phổ biến là nhầm dòng packet với dòng frame, hoặc trộn hai run.

Tự kiểm tra: Có marker nhưng thiếu mảnh giữa thì đã ghép đủ chưa? **Chưa.**

## C5. Đo latency mà không trộn hai đồng hồ

Giả sử Pi gửi ảnh và laptop trả AIRS. Ta không trừ arrival của laptop với capture của Pi. Thay vào đó, đo toàn hành trình ở sender và các thành phần xử lý ở receiver.

<div id="s1c-latency">
<style>
#s1c-latency{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0}
#s1c-latency input{width:100%;accent-color:#14b8a6}
#s1c-latency .s1ct-row{margin:10px 0}
#s1c-latency .s1ct-bar{display:flex;height:32px;border-radius:6px;overflow:hidden;margin:12px 0}
#s1c-latency .s1ct-segment{display:flex;align-items:center;justify-content:center;color:white;font-size:.8em;overflow:hidden}
#s1c-latency .s1ct-key{display:inline-block;width:12px;height:12px;border-radius:2px;margin-right:8px}
</style>
<h3>Phân tách độ trễ toàn hành trình</h3>
<div class="s1ct-controls"></div>
<p>Tổng latency: <strong class="s1ct-total"></strong></p>
<svg class="s1ct-timeline" viewBox="0 0 340 420" role="img" aria-label="Time-space diagram of capture to AI result" style="width:100%;height:auto"></svg>
<div class="s1ct-legend"></div>
<small>CALCULATED — Mô hình nối tiếp đơn giản, giả định các thành phần không chồng lấn; không phải phép đo CN-T9.</small>
<script>
(()=>{
 const root=document.getElementById("s1c-latency");
 const parts=[
  ["Chuẩn bị ảnh",2,0,20,1,"#64748b"],
  ["Truyền đi",8,0,50,1,"#4389d8"],
  ["Playout wait",50,0,200,5,"#0d9488"],
  ["AI queue wait",20,0,450,5,"#b45309"],
  ["Inference",13,1,100,1,"#7c3aed"],
  ["Trả kết quả",4,0,50,1,"#4389d8"]
 ];
 root.querySelector(".s1ct-controls").innerHTML=parts.map((p,i)=>
  `<div class="s1ct-row"><label>${p[0]}:
   <strong data-value="${i}"></strong>
   <input type="range" data-index="${i}" value="${p[1]}"
    min="${p[2]}" max="${p[3]}" step="${p[4]}">
   </label></div>`
 ).join("");
 const inputs=[...root.querySelectorAll("[data-index]")];
 function draw(){
  const v=inputs.map(e=>Number(e.value));
  const total=v.reduce((a,b)=>a+b,0);
  v.forEach((n,i)=>{
   root.querySelector(`[data-value="${i}"]`).textContent=n+" ms";
  });
  root.querySelector(".s1ct-total").textContent=total+" ms";
  const y=t=>45+320*t/total;
  const times=[0];v.forEach(n=>times.push(times[times.length-1]+n));
  const X=[90,90,250,250,250,250,90];
  let svg='<defs><marker id="s1c-time-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7Z" fill="#4389d8"/></marker></defs>';
  svg+='<g fill="currentColor" font-size="12" text-anchor="middle"><text x="90" y="20">Sender</text><text x="250" y="20">Receiver</text></g><g stroke="currentColor" opacity=".45"><path d="M90 32V385 M250 32V385 M20 45V365" fill="none"/><path d="M16 357L20 365L24 357" fill="none"/></g>';
  for(const t of [0,total/4,total/2,3*total/4,total]){svg+=`<path d="M25 ${y(t)}H320" stroke="currentColor" opacity=".18" stroke-dasharray="3 4"/><text x="15" y="${y(t)+3}" font-size="9" fill="currentColor" text-anchor="end">${Math.round(t)}</text>`;}
  for(let i=0;i<6;i++){const a=y(times[i]),b=y(times[i+1]);if(X[i]!==X[i+1])svg+=`<path d="M${X[i]} ${a}L${X[i+1]} ${b}" stroke="#4389d8" stroke-width="2" marker-end="url(#s1c-time-arrow)"/>`;else if(v[i]>0)svg+=`<rect x="${X[i]-7}" y="${a}" width="14" height="${b-a}" fill="${parts[i][5]}" rx="2"/>`;}
  svg+=`<circle cx="90" cy="45" r="4" fill="#4389d8"/><circle cx="90" cy="365" r="4" fill="#4389d8"/><g font-size="10" fill="currentColor"><text x="101" y="39">Capture</text><text x="101" y="380">Result receipt</text><text x="170" y="408" text-anchor="middle">Thời gian tương đối (ms), đi xuống</text></g>`;
  root.querySelector(".s1ct-timeline").innerHTML=svg;
  root.querySelector(".s1ct-legend").innerHTML=v.map((n,i)=>
   `<div><span class="s1ct-key" style="background:${parts[i][5]}"></span>
    ${parts[i][0]}: ${n} ms (${(100*n/total).toFixed(1)}%)</div>`
  ).join("");
 }
 inputs.forEach(e=>e.oninput=draw);draw();
})();
</script>
</div>

Thử tăng queue wait 20 → 440 ms rồi giảm xuống 15 ms, giữ inference không đổi. Diagram dùng trục thời gian vật lý giả định chung, không phải đồng bộ hai máy. Các mũi tên là độ trễ hiệu dụng giả định (không phải propagation thuần).

Tại Pi, với cùng frame:

\[
L_{total}=t_{receipt}-t_{capture}=L_{prepare}+L_{send\to result}.
\]

Tại laptop, \(L_{queue}=t_{start}-t_{enqueue}\), \(L_{AI}=t_{done}-t_{start}\). Đổi ns sang ms bằng chia \(10^6\). Chỉ dùng các frame có timestamp hợp lệ; `skipped` không phải inference thành công.

| CN-T9 — P50 (ms) | No loss | Loss 5% |
|---|---:|---:|
| Pi capture → first send | 0,07 | 0,07 |
| Pi first send → result receipt | 67,84 | 67,93 |
| Pi capture → result receipt | 67,91 | 68,01 |
| Laptop playout wait | 50,26 | 50,16 |
| Laptop queue wait | 0,12 | 0,12 |
| Laptop inference | 12,51 | 12,52 |

MEASURED — `hw_tables.md`, CN-T9, playout depth 50 ms, trung bình P50 của 5 run/cấu hình. Playout chiếm khoảng thời gian đáng kể; không lấy tổng các P50 hoặc phần dư để suy ra one-way delay. Đẳng thức trên kiểm tra từng frame cùng clock, sai số tuyệt đối cực đại báo cáo 0,000 ms. Không phải kết quả mới.

Tự kiểm tra: Muốn đo capture-to-result không đồng bộ hai máy thì dùng cặp mốc nào? **Capture và receipt trên Pi.**

## C6. Chuẩn bị hardware CN-T8 và kết luận

**Bước 7 — Chỉ chạy khi bench sẵn sàng.** Demo nội bộ thành công chưa chứng minh được camera thật hay mạng thật. CN-T8 kiểm tra AIMD khi mức mất gói thay đổi, so với Fixed Q90. Cấu hình mới ở `finish/demo-prep`, commit `6f0a7ce` (nhóm đã đối chiếu mã; hardware chưa có output).

```mermaid
flowchart LR
  C["Camera / Pi"] --> S["Pi: shm:hea_cam / RTP sender + AIMD"] --> N["Netem theo step"] --> R["Laptop receiver"]
  R -- "RTCP RR" --> S
```

AIMD nằm trong sender trên Pi. Laptop chạy receiver và test runner; runner không phải thuật toán AIMD nhận RR.

| Việc cần làm | Thành công | Chứng minh | Lỗi dễ gặp |
|---|---|---|---|
| Kiểm tra Pi, camera, mạng bench riêng, `vcgencmd get_throttled` | `0x0`, camera shared memory đúng tên, kết nối đúng IP | Điều kiện chuẩn bị đạt, chưa chứng minh T8 | Throttle, sai interface hoặc tên shm |
| Chuẩn bị `cn/rtp/configs/CN-T8-hw.yaml` và `CN-T8-hw-fixed.yaml` | `PI_SSH`, `LAPTOP_IP`, interface đã điền; quyền sudo không mật khẩu cho tc/tcpdump trên Pi | Runner có cấu hình để thử | SSH/quyền sudo; netem nhầm interface |
| Chạy AIMD và Fixed riêng theo runner hiện tại | Có thư mục log và `steps.csv` cho hai chế độ | Có dữ liệu để phân tích, chưa chắc PASS | Receiver chưa sẵn sàng, thiếu log hoặc cleanup qdisc |
| Phân tích từ `cn/rtp` | Chạy được lệnh dưới đây; đọc verdict và lưu hình | Kiểm tra các tiêu chí T8 trên dữ liệu thực | Sai root results, thiếu một chế độ hoặc file |

Lệnh theo `cn/rtp/README.md` (chạy trong thư mục `cn/rtp`, trên laptop). Dry-run trước; kiểm tra interface, SSH, tên shared memory, sudo không mật khẩu và mạng bench riêng:

```bash
python runner/run_scenario.py configs/CN-T8-hw-fixed.yaml --output-dir /tmp/cn_t8 --dry-run --repetitions 1
python runner/run_scenario.py configs/CN-T8-hw.yaml --output-dir /tmp/cn_t8 --dry-run --repetitions 1
```

Chỉ khi hardware sẵn sàng và chủ dự án đồng ý:

```bash
python runner/run_scenario.py configs/CN-T8-hw-fixed.yaml --output-dir /tmp/cn_t8
python runner/run_scenario.py configs/CN-T8-hw.yaml --output-dir /tmp/cn_t8
python analysis/t8.py /tmp/cn_t8/T8 --plot /tmp/cn_t8/t8.png
python analysis/hw_tables.py /tmp/cn_t8 --output /tmp/cn_t8/hw_tables.md
```

Dry-run chỉ kiểm tra lệnh dự kiến, không chứng minh hiệu năng vật lý. `--output-dir` phải tồn tại cùng đường dẫn trên cả hai máy. Không chỉnh netem trên mạng chung; lưu trạng thái qdisc và khôi phục sau test. Mọi kết quả hardware mới vẫn UNKNOWN cho tới khi có log.

**Cách tránh trộn clock:** áp offset `steps.csv` riêng trên sender first capture và receiver first arrival. Sai số anchor do startup và trễ truyền, ASSUMED nhỏ so với step 20 s; không phải đồng bộ tuyệt đối. Reaction time: từ onset ước lượng tới lần đổi quality đầu tiên trên clock sender. On-time và recovery tính ở receiver. Recovery: cửa sổ 1 s đầu tiên trong step 0% cuối đạt goodput ≥90% step đầu (ngưỡng ASSUMED, không từ TEST_SCENARIOS).

**PASS** chỉ khi on-time ABR ≥ Fixed ở step 15% **và** recovery ≤5 s. Kết quả hiện **UNKNOWN**. Nếu FAIL, ghi FAIL vào báo cáo. Không có số hardware mới để trình bày; IMU/LCD/buzzer/LED không thuộc demo này.

Tự kiểm tra: ABR có on-time tốt hơn Fixed nhưng recovery 6 s, verdict là gì? **FAIL** theo tiêu chí đã nêu.

!!! note "Điều kiện cần kiểm tra với nhóm trước hardware day"
    `hea_cam` mặc định publish tên `hea_camera`; các runner OS khởi động nó với `--shm hea_cam`. Tên `shm:` của sender phải trùng tên publisher đã cấu hình. Không cần sửa các lệnh demo cũ chỉ vì chuỗi khác nhau; chỉ cần hai đầu khớp nhau trong cùng một lần chạy.

**Kết luận:** demo cho biết hệ thống có hoạt động trong cấu hình thử hay không; experiment cho biết thay đổi điều kiện ảnh hưởng metric thế nào. Lưu commit, FPS/quality/payload, playout, AI/policy, cấu hình mạng, log và tiêu chí chấp nhận. Session 2 sẽ nối các cơ chế này với SimEvents v2 và bằng chứng thực nghiệm.

??? question "Bảo vệ: Không có camera vẫn demo được không?"
    Dạ có, loopback synthetic vẫn truyền RTP/RTCP thật trên cùng máy. Nó không xác nhận camera hoặc mạng vật lý.

??? question "Bảo vệ: Phân biệt frame mất và frame muộn thế nào?"
    Dạ, ghép đủ trước deadline là ok; ghép đủ sau deadline trong late window là late; không đủ khi hết cửa sổ theo dõi là lost. Đối chiếu sender để phát hiện frame mất toàn bộ packet.

??? question "Bảo vệ: Hai đồng hồ khác nhau thì đo latency thế nào?"
    Dạ, capture và nhận kết quả ở sender cho latency toàn hành trình; queue và inference tính riêng ở receiver. Không trừ timestamp thô giữa hai máy.

<details markdown="1">
<summary>Kiểm tra tổng hợp (6 câu, tùy chọn)</summary>

<div class="quiz" markdown>
<p class="quiz-q">Loopback chạy thành công với 150 frame chứng minh điều gì?</p>

- [ ] Camera vật lý chắc chắn hoạt động
- [x] Sender và receiver vượt qua kiểm thử truyền thông nội bộ
- [ ] Mọi mạng Ethernet đều không mất gói
- [ ] CN-T8 đã hoàn thành

<div class="quiz-why" markdown>
Loopback kiểm tra phần mềm truyền thông trên cùng máy. Nó không xác nhận camera hoặc đường truyền vật lý.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Một ảnh chia thành sáu packet và receiver nhận đủ. receiver.csv có bao nhiêu dòng tương ứng?</p>

- [ ] 1
- [ ] 2
- [x] 6
- [ ] 12

<div class="quiz-why" markdown>
receiver.csv ghi theo packet. frames_rx.csv ghi theo frame được phân loại.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">sender.csv có n_pkts = 6 và bytes = 6124. JPEG ban đầu chứa bao nhiêu byte theo định dạng Python hiện tại?</p>

- [ ] 6124 B
- [x] 6000 B
- [ ] 6052 B
- [ ] 6248 B

<div class="quiz-why" markdown>
Trừ 6 × 20 B header và 4 B bổ sung ở mảnh đầu. Kết quả là 6000 B dữ liệu JPEG.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">RR có fraction_lost = 13 và jitter = 18 ticks. Kết quả giải mã là gì?</p>

- [ ] 13% và 18 ms
- [ ] 5.08% và 18 ms
- [x] 5.08% và 0.2 ms
- [ ] 13% và 0.2 ms

<div class="quiz-why" markdown>
Loss bằng 13/256. Jitter bằng 18/90 ms.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Mất sáu trong 60 packet, mỗi packet mất thuộc một trong sáu frame khác nhau. Tổng cộng có 10 frame. Frame loss bằng bao nhiêu?</p>

- [ ] 10%
- [x] 60%
- [ ] 6%
- [ ] 0%

<div class="quiz-why" markdown>
Sáu frame khác nhau đều thiếu dữ liệu bắt buộc. Vì vậy mất sáu trong mười frame.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Muốn tính capture-to-result latency mà không đồng bộ hai đồng hồ, nên dùng dữ liệu nào?</p>

- [ ] Arrival receiver trừ capture sender bất kỳ
- [ ] RTP timestamp trừ arrival timestamp
- [x] Result receipt trừ capture, cùng đồng hồ sender
- [ ] Jitter cộng RTT

<div class="quiz-why" markdown>
Hai timestamp cùng đồng hồ sender cho phép tính khoảng thời gian toàn hành trình trực tiếp.
</div>
</div>

</details>

**Nguồn:** SOURCE — archive `02_COMPUTER_NETWORKS/source/coursework/cn/rtp/` (`scripts/loopback_demo.sh`, `scripts/e2e_loopback.sh`, `rtp/sender.py`, `rtp/receiver.py`, `rtp/playout.py`, `rtp/edge_ai.py`, `analysis/metrics.py`, `analysis/hw_tables.py`), `dashboard/README.md` và `dashboard/dashboard/__main__.py`. MEASURED — `02_COMPUTER_NETWORKS/data/hardware/T3/ge5_b4/run1/receiver.csv`, `cn/rtp/report/hw_tables.md` (T3/T9). CN-T8 — cập nhật nhóm 01/12/2026 và xác nhận đối chiếu commit `6f0a7ce` của Claude; chưa có dữ liệu hardware mới. Các lệnh trên dựa vào snapshot/ghi chú; chưa chạy phần cứng khi soạn.
