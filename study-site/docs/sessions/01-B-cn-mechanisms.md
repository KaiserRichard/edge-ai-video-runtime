---
title: "Session 1 — B. Từ gói tin RTP đến kết quả AI"
course: CN
session: 1
part: B
---
# Session 1 — Phần B. Từ gói tin RTP đến kết quả AI

**Lộ trình chính: 25–30 phút (ước tính)**, gồm ba widget chính và một câu kiểm tra sau mỗi cơ chế. Các phần mở rộng, toàn bộ quiz và luyện bảo vệ có thể học sau.

Ở 1A, camera đã tạo ảnh JPEG. Bây giờ hãy theo dõi một ảnh: liệu nó có được ghép đủ, đến đúng hạn và còn đủ mới khi AI xử lý không?

```mermaid
flowchart LR
  S[Pi: JPEG] --> P[RTP / UDP] --> N[Mạng] --> R[Ghép ảnh] --> D[Playout] --> Q[Queue] --> I[AI]
  R -. RTCP RR .-> S
  I -. Kết quả .-> S
```

**Mục tiêu:** giải thích lựa chọn UDP, đọc RTP header, tính số mảnh, phân biệt mất gói/muộn ảnh, hiểu RTCP và giải thích vì sao latest-value giảm AoI mà không tăng tốc AI.

## B1. UDP và RTP — gửi dữ liệu mới thay vì chờ ảnh cũ

Nếu dữ liệu của ảnh trước bị mất, TCP có thể trì hoãn việc giao các byte tiếp theo cho ứng dụng cho tới khi khôi phục thứ tự. UDP cho phép các datagram sau tiếp tục đến ứng dụng; đổi lại không tự đảm bảo giao đủ hay đúng thứ tự. Nhóm chọn UDP vì video cần thông tin mới, không phải vì UDP luôn nhanh hơn TCP. Ứng dụng vẫn phải quản lý mất gói và tải mạng.

UDP chỉ cung cấp datagram. Receiver cần biết mỗi mảnh thuộc ảnh nào và đặt ở đâu. RTP cung cấp thứ tự, thời điểm media và định danh nguồn; fragment header riêng của nhóm cung cấp vị trí byte.

![Header RTP cơ bản](../assets/fig/plots/rtp_header.svg)

| Trường | Ý nghĩa trong sản phẩm |
|---|---|
| Sequence (16 bit) | Tăng theo packet; 65535 → 0. Khoảng trống có thể do mất hoặc đến muộn. |
| Timestamp (32 bit) | Các mảnh cùng ảnh có chung thời điểm media; không phải đồng hồ đến của receiver. |
| Marker | Mảnh cuối; không chứng minh đã đủ ảnh. |
| SSRC | Định danh nguồn RTP; reassembly dùng cặp SSRC và timestamp. |

**SOURCE:** `cn/rtp/rtp/packet.py`, `payload.py`. Header cơ bản 12 B, PT=96 trong cấu hình dự án. Chuẩn tham khảo: [RFC 3550, mục 5.1](https://www.rfc-editor.org/rfc/rfc3550#section-5.1).

Ở 15 FPS, media clock 90 kHz cho bước timestamp danh định \(90000/15=6000\) tick/frame. Timestamp thực tế tính từ capture nên có thể dao động.

**Tự kiểm tra:** Hai mảnh cùng ảnh có chung sequence hay timestamp? *Timestamp.*

## B2. Packetization — chia ảnh mà không nhầm tầng giao thức

Một ảnh JPEG 6000 B không phù hợp với một IP datagram không phân mảnh nếu giả định IP MTU 1500 B. Hệ thống chủ động chia chuỗi byte JPEG thành mảnh RTP trước khi truyền. Đây là định dạng riêng của nhóm, **không phải RFC 2435**.

<svg viewBox="0 0 600 150" role="img" aria-label="Fragment header của mảnh đầu và các mảnh sau" style="width:100%;max-width:600px;height:auto;color:inherit">
<g fill="currentColor" font-size="13"><text x="5" y="18" font-weight="700">Mảnh đầu tiên</text><text x="5" y="93" font-weight="700">Các mảnh tiếp theo</text></g>
<g stroke="currentColor" fill="#14b8a6" fill-opacity=".25"><rect x="5" y="28" width="120" height="36"/><rect x="125" y="28" width="90" height="36"/><rect x="215" y="28" width="60" height="36"/><rect x="275" y="28" width="120" height="36" fill="#f59e0b"/><rect x="5" y="103" width="120" height="36"/><rect x="125" y="103" width="90" height="36"/><rect x="215" y="103" width="60" height="36"/></g>
<g stroke="currentColor" fill="none"><rect x="395" y="28" width="200" height="36"/><rect x="275" y="103" width="320" height="36"/></g>
<g fill="currentColor" font-size="12" text-anchor="middle"><text x="65" y="50">frame_id 4 B</text><text x="170" y="50">offset 3 B</text><text x="245" y="50">flags 1 B</text><text x="335" y="50">tổng chiều dài 4 B</text><text x="495" y="50">Dữ liệu JPEG</text><text x="65" y="125">frame_id 4 B</text><text x="170" y="125">offset 3 B</text><text x="245" y="125">flags 1 B</text><text x="435" y="125">Dữ liệu JPEG</text></g>
</svg>

**SOURCE —** `payload.py`: frame_id 4 B, offset 3 B, flags 1 B; mảnh đầu thêm tổng chiều dài 4 B. `mtu_payload=1200` giới hạn cả RTP payload, không chỉ JPEG.

Mảnh đầu chứa tối đa \(1200-12=1188\) B; mảnh sau chứa tối đa \(1200-8=1192\) B. Số packet:

\[N=1+\left\lceil\frac{\max(0,6000-1188)}{1192}\right\rceil=6.\]

Một packet đầy có kích thước RTP 1212 B; IPv4 datagram với header cơ bản là \(20+8+12+1200=1240\) B. Chưa tính Ethernet overhead.


<div id="s1b-packetizer">
<style>
#s1b-packetizer{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0}
#s1b-packetizer input[type=range]{width:100%;accent-color:#14b8a6}
#s1b-packetizer select{color:inherit;background:var(--md-default-bg-color,Canvas);padding:5px}
#s1b-packetizer .s1bp-packets{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0}
#s1b-packetizer .s1bp-packet{border:1px solid #4389d8;border-radius:6px;padding:8px;font-size:.85em}
#s1b-packetizer .s1bp-last{border:2px solid #14b8a6}
</style>
<h3>Chia JPEG thành RTP packet</h3>
<label>Kích thước ảnh: <strong class="s1bp-size-value"></strong>
<input class="s1bp-size" type="range" min="500" max="12000" step="100" value="6000">
</label>
<label>Giới hạn RTP payload:
<select class="s1bp-limit">
<option value="500">500 B</option>
<option value="1200" selected>1200 B</option>
<option value="1400">1400 B</option>
</select></label>
<p class="s1bp-result" aria-live="polite"></p>
<div class="s1bp-packets"></div>
<small>CALCULATED — Mảnh đầu có 12 B metadata, mảnh sau có 8 B.</small>
<script>
(()=>{
 const r=document.getElementById("s1b-packetizer");
 const size=r.querySelector(".s1bp-size");
 const limit=r.querySelector(".s1bp-limit");
 function draw(){
  const s=Number(size.value),p=Number(limit.value);
  let parts=[],off=0;
  while(off<s){
   const n=Math.min(s-off,p-8-(off===0?4:0));
   parts.push({off,n,seq:(65533+parts.length)%65536});
   off+=n;
  }
  r.querySelector(".s1bp-size-value").textContent=s+" B";
  r.querySelector(".s1bp-result").textContent=
   parts.length+" packet | Mảnh đầu tối đa "+(p-12)+
   " B | Mảnh sau tối đa "+(p-8)+" B";
  r.querySelector(".s1bp-packets").innerHTML=parts.map((d,i)=>
   `<div class="s1bp-packet ${i===parts.length-1?"s1bp-last":""}">
    <strong>P${i+1}</strong><br>
    JPEG: ${d.n} B<br>Offset: ${d.off}<br>
    Seq: ${d.seq}<br>TS: 90000<br>
    M: ${i===parts.length-1?1:0}
    </div>`).join("");
 }
 size.addEventListener("input",draw);
 limit.addEventListener("change",draw);draw();
})();
</script>
</div>

**Thử:** giữ ảnh 6000 B, chọn payload 500 B rồi 1400 B. Số packet thay đổi, tổng byte JPEG không đổi. Đây là lựa chọn mà CN-T5 khảo sát.

![RTP metadata đo được](../assets/fig/plots/01_rtp_metadata.png)

**MEASURED —** bên trái CN-T3/loss5/run1 có năm RTP packet 1212 B và packet cuối 164 B; bên phải CN-T2/run1 có bước timestamp tập trung gần 6000. Hai panel không thuộc cùng một frame hay run. Ví dụ 6000 B phía trên là CALCULATED, không phải frame đo ở hình.

!!! note "Không trộn Python với SimEvents v2"
    Python tính 1200 B gồm fragment header; SimEvents dùng 1200 B dữ liệu ảnh và 48 B overhead theo mô hình. Với 6000 B, Python tạo 6 packet, mô hình tạo 5. Chi tiết mô hình học ở Session 2.

**Tự kiểm tra:** Tại sao log có 1212 B dù payload giới hạn 1200 B? *Có thêm RTP header 12 B.*

## B3. Reassembly — đủ mảnh mới có ảnh hoàn chỉnh

Receiver lưu mảnh theo byte offset, không cần chúng đến theo thứ tự gửi. `FrameReassembler.add()` kiểm tra tổng chiều dài từ mảnh đầu, marker và dãy offset liên tục. Nhận marker nhưng thiếu mảnh giữa vẫn không đủ ảnh; ghép ảnh là ghép chuỗi byte, không phải ghép các vùng hình học.

![Đường đi của các mảnh RTP](../assets/fig/plots/cn1b_reassembly_timing.svg)

**CONCEPTUAL —** ví dụ cùng ảnh 6000 B với P3 bị mất; thời điểm minh họa, không phải phép đo link.

Nếu mỗi packet mất độc lập với xác suất \(p\), ảnh cần đủ \(N\) packet thì

\[P_{\mathrm{complete}}=(1-p)^N,\qquad P_{\mathrm{loss}}=1-(1-p)^N.\]

Ví dụ 5 packet, \(p=0.05\): mất ảnh khoảng 22,62%, không phải 5%. Đây là CALCULATED, chưa xét deadline hoặc truyền lại. **MEASURED — CN-T3/loss5:** loss packet 5,2%, loss frame 24%, 5,106 packet/frame trung bình (5 lần chạy); mô hình dùng số packet trung bình là xấp xỉ, không phải xác suất chính xác cho mọi kích thước ảnh.


<details markdown="1">
<summary>Thử thiếu mảnh và marker</summary>

<div id="s1b-reassembly">
<style>
#s1b-reassembly{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0}
#s1b-reassembly .s1br-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px}
#s1b-reassembly button{color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px;padding:10px;cursor:pointer}
#s1b-reassembly .s1br-ok{border-color:#14b8a6;background:rgba(20,184,166,.12)}
#s1b-reassembly .s1br-missing{border-color:#ef4444;background:rgba(239,68,68,.12)}
</style>
<h3>Ghép ảnh JPEG từ sáu mảnh</h3>
<div class="s1br-grid"></div>
<p class="s1br-result" aria-live="polite"></p>
<button class="s1br-reset" type="button">Nhận đủ tất cả</button>
<script>
(()=>{
 const r=document.getElementById("s1b-reassembly");
 const sizes=[1188,1192,1192,1192,1192,44];
 let received=[true,true,false,true,true,true];
 function draw(){
  const grid=r.querySelector(".s1br-grid");
  grid.innerHTML=received.map((ok,i)=>
   `<button type="button" data-index="${i}"
    aria-pressed="${ok}" class="${ok?"s1br-ok":"s1br-missing"}">
    <strong>P${i+1}</strong><br>${sizes[i]} B<br>
    M=${i===5?1:0}<br>${ok?"Đã nhận":"Chưa nhận"}
    </button>`).join("");
  grid.querySelectorAll("[data-index]").forEach(b=>
   b.addEventListener("click",()=>{
    const i=Number(b.dataset.index);
    received[i]=!received[i];draw();
   }));
  const bytes=sizes.reduce((sum,n,i)=>sum+(received[i]?n:0),0);
  r.querySelector(".s1br-result").textContent=
   `${bytes}/6000 B — Marker: ${received[5]?"Có":"Chưa"} — `+
   (received.every(Boolean)?"Ghép ảnh thành công":"Chưa đủ dữ liệu để ghép");
 }
 r.querySelector(".s1br-reset").onclick=()=>{
  received=Array(6).fill(true);draw();
 };
 draw();
})();
</script>
</div>

</details>

**Tự kiểm tra:** P6 có marker, P3 bị mất. Có thể ghép đủ không? *Không.*

## B4. Jitter và playout — ghép đủ chưa chắc dùng được

Hai đường truyền có thể có cùng độ trễ trung bình nhưng mức biến thiên khác nhau. Nếu gửi mỗi 100 ms và nhận cách nhau 110 ms, sai lệch khoảng cách là 10 ms. RFC 3550 ước lượng jitter theo từng packet (đổi media time và arrival time về cùng đơn vị):

\[D_k=(R_k-R_{k-1})-(S_k-S_{k-1}),\quad J_k=J_{k-1}+\frac{|D_k|-J_{k-1}}{16}.\]

\(R\) là thời điểm nhận; \(S\) là media time; \(J\) là estimate. Hai mảnh cùng RTP timestamp có thể tạo sai lệch do khoảng cách nhận khác 0. Jitter không phải delay tuyệt đối. Ví dụ từ \(J_0=0\), \(|D|=10\) ms → \(J_1=0.625\) ms.

![Jitter theo thời gian](../assets/fig/plots/02_jitter_time.png)

**MEASURED —** CN-T2/run1 và CN-T3/loss5/run1, trục dọc là jitter estimate (ms). Chú ý hai thang trục dọc khác nhau; một spike không phải kết luận về toàn bộ run.


<details markdown="1">
<summary>Khám phá bộ lọc jitter</summary>

<div id="s1b-jitter">
<style>
#s1b-jitter{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0}
#s1b-jitter input{width:100%;accent-color:#14b8a6}
#s1b-jitter button{color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px;padding:8px;cursor:pointer}
#s1b-jitter svg{width:100%;height:auto}
</style>
<h3>Cập nhật RFC 3550 jitter</h3>
<label>Sai lệch |D|: <strong class="s1bj-dlabel"></strong>
<input class="s1bj-d" type="range" min="0" max="40" value="10">
</label>
<button type="button" class="s1bj-next">Nhận packet tiếp theo</button>
<button type="button" class="s1bj-reset">Reset</button>
<p class="s1bj-value" aria-live="polite"></p>
<svg class="s1bj-chart" viewBox="0 0 600 210" role="img" aria-label="Lịch sử ước lượng jitter"></svg>
<script>
(()=>{
 const r=document.getElementById("s1b-jitter");
 const d=r.querySelector(".s1bj-d");
 let h=[0];
 function draw(){
  const v=Number(d.value),j=h[h.length-1];
  r.querySelector(".s1bj-dlabel").textContent=v+" ms";
  r.querySelector(".s1bj-value").textContent=
   "J hiện tại: "+j.toFixed(3)+" ms | J tiếp theo: "+
   (j+(v-j)/16).toFixed(3)+" ms";
  let s='<path d="M40 10 V175 H580" stroke="currentColor" fill="none"/>';
  for(let y=0;y<=40;y+=10){
   const py=175-y*4;
   s+=`<path d="M40 ${py} H580" stroke="currentColor" opacity=".15"/>
       <text x="32" y="${py+4}" text-anchor="end" fill="currentColor">${y}</text>`;
  }
  const pts=h.map((v,i)=>
   `${40+i*540/Math.max(12,h.length-1)},${175-v*4}`).join(" ");
  s+=`<polyline points="${pts}" fill="none" stroke="#14b8a6" stroke-width="3"/>`;
  s+='<text x="310" y="202" text-anchor="middle" fill="currentColor">Packet updates</text>';
  r.querySelector(".s1bj-chart").innerHTML=s;
 }
 d.oninput=draw;
 r.querySelector(".s1bj-next").onclick=()=>{
  const j=h[h.length-1];
  h.push(j+(Number(d.value)-j)/16);draw();
 };
 r.querySelector(".s1bj-reset").onclick=()=>{h=[0];d.value=10;draw()};
 draw();
})();
</script>
</div>

</details>

Receiver đặt deadline dựa trên anchor đầu tiên \((t_0,TS_0)\) và playout depth \(B\), tính bằng giây:

\[d_i=t_0+\frac{TS_i-TS_0}{90000}+B.\]

Hiệu timestamp đã xử lý wrap-around. Với anchor 20 ms, 15 FPS và depth 50 ms: deadline ảnh thứ hai là \(20+66.67+50=136.67\) ms. Ghép đủ lúc 145 ms là muộn. Không tính deadline bằng arrival mới + depth.

| Trạng thái | Điều kiện | Hành động |
|---|---|---|
| `ok` | Ghép đủ không muộn hơn deadline | Release khi đến lịch phát |
| `late` | Ghép đủ sau deadline, trong late window | Không inference |
| `lost` | Hết cửa sổ theo dõi nhưng chưa đủ | Không inference |

**SOURCE:** `playout.py`. Late window mặc định 1000 ms để phân loại, không kéo dài deadline sử dụng. Frame mất toàn bộ packet không xuất hiện trực tiếp ở receiver; cần đối chiếu sender log.


<div id="s1b-playout">
<style>
#s1b-playout{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0}
#s1b-playout input[type=range]{width:100%;accent-color:#14b8a6}
#s1b-playout svg{width:100%;height:auto}
</style>
<h3>Ảnh có đến kịp deadline?</h3>
<p>Anchor: 20 ms. Frame thứ hai ở 15 FPS.</p>
<label>Playout depth: <strong class="s1bd-blabel"></strong>
<input class="s1bd-b" type="range" min="20" max="200" step="10" value="50">
</label>
<label>Thời điểm ghép đủ: <strong class="s1bd-alabel"></strong>
<input class="s1bd-a" type="range" min="90" max="300" step="5" value="145">
</label>
<label><input class="s1bd-missing" type="checkbox">
 Vẫn thiếu mảnh khi hết late window</label>
<svg class="s1bd-svg" viewBox="0 0 600 130" role="img" aria-label="Timeline deadline và thời điểm ghép ảnh"></svg>
<p class="s1bd-result" aria-live="polite"></p>
<script>
(()=>{
 const r=document.getElementById("s1b-playout");
 const b=r.querySelector(".s1bd-b"),a=r.querySelector(".s1bd-a");
 const missing=r.querySelector(".s1bd-missing");
 function draw(){
  const depth=Number(b.value),arrival=Number(a.value);
  const deadline=20+1000/15+depth;
  const x=t=>25+t*550/300;
  const status=missing.checked?"LOST":arrival<=deadline?"OK":"LATE";
  a.disabled=missing.checked;
  r.querySelector(".s1bd-blabel").textContent=depth+" ms";
  r.querySelector(".s1bd-alabel").textContent=arrival+" ms";
  r.querySelector(".s1bd-result").textContent=
   `Deadline ${deadline.toFixed(2)} ms — ${status}`;
  let s=`<rect x="25" y="45" width="${x(deadline)-25}" height="30" fill="#14b8a6" opacity=".15"/>
  <rect x="${x(deadline)}" y="45" width="${575-x(deadline)}" height="30" fill="#f59e0b" opacity=".15"/>
  <path d="M${x(deadline)} 20 V90" stroke="#f59e0b" stroke-width="2"/>
  <text x="${x(deadline)}" y="14" text-anchor="middle" fill="currentColor">Deadline</text>
  <path d="M25 75 H575" stroke="currentColor"/>`;
  if(!missing.checked)s+=`<circle cx="${x(arrival)}" cy="60" r="7"
  fill="${status==="OK"?"#14b8a6":"#ef4444"}"/>`;
  for(const t of [0,100,200,300])s+=
   `<text x="${x(t)}" y="103" text-anchor="middle" fill="currentColor">${t}</text>`;
  r.querySelector(".s1bd-svg").innerHTML=s;
 }
 [a,b,missing].forEach(e=>e.addEventListener("input",draw));draw();
})();
</script>
</div>

**Thử:** giữ completion 145 ms, đổi depth 50 → 100 ms. Frame chuyển từ LATE sang OK, nhưng phải đợi lâu hơn.

![CN-T4 playout trade-off](../assets/fig/plots/03_playout_tradeoff.png)

**MEASURED — CN-T4**, 5 lần mỗi cấu hình, delay 20 ms + biến thiên normal 20 ms: depth 20 → 100 ms làm late ratio 93,5% → 0%, nhưng capture-to-AI P50 tăng 37,91 → 117,68 ms. Depth 200 ms vẫn 0% late, P50 216,61 ms. Buffer không khôi phục packet mất. Kết quả không phải cam kết deadline mọi điều kiện.

**Tự kiểm tra:** Đã ghép đủ trước hết late window nhưng sau deadline thì có đưa vào inference không? *Không.*

## B5. RTCP và AIMD — phản hồi để sender thích nghi

Sender không tự biết receiver mất bao nhiêu packet. RTCP Receiver Report (RR) cung cấp thống kê theo nguồn: fraction lost, cumulative lost, extended highest sequence, jitter, LSR/DLSR. LSR/DLSR hỗ trợ ước lượng RTT, không suy ra chính xác one-way delay.

Ví dụ trong một kỳ RR: dự kiến 100 packet, nhận 85. Trường fraction lost 8 bit mã hóa \(q=\lfloor256\times0.15\rfloor=38\); giải mã \(38/256=14.84375\%\). Fraction lost của kỳ khác cumulative lost tích lũy; bản sao và packet đến muộn có thể làm thống kê thay đổi. Không nhận RR không có nghĩa loss bằng 0.

![RTCP loss theo kỳ báo cáo](../assets/fig/plots/04_rtcp_loss.png)

**MEASURED — CN-T3:** panel trái so sánh loss cấu hình và thống kê đo; panel phải là từng kỳ RR trong loss5/run1. Fraction lost dao động dù cấu hình không đổi.

Trong chế độ Fixed, tham số ảnh không thích nghi. AIMD sử dụng phản hồi để điều chỉnh JPEG quality và resolution scale. Theo `abr.py` trong archive cũ, khi loss cao thì giảm, khi đủ báo cáo tốt thì tăng dần; tham số encoder không đồng nghĩa với bitrate chính xác. Mô hình SimEvents v2 dùng bộ quy tắc riêng (Session 2).

??? info "CN-T8 — cập nhật chuẩn bị phần cứng (chưa có kết quả)"
    **SOURCE do nhóm cung cấp —** `finish/demo-prep`, `6f0a7ce`; chưa đọc được mã mới trực tiếp. Pi dùng camera `--source shm:hea_cam`, laptop chạy receiver/controller. So sánh AIMD (`CN-T8-hw.yaml`) và Fixed Q90 (`CN-T8-hw-fixed.yaml`). `t8.py` dùng offset `steps.csv` trên hai trục thời gian riêng: first capture của sender và first arrival của receiver. Đây không phải đồng bộ clock; sai số anchor gồm startup/trễ đường truyền, **ASSUMED** nhỏ so với step 20 s. Reaction time tính sender clock, on-time và recovery theo cửa sổ receiver. Recovery là cửa sổ 1 s đầu tiên ở step 0% cuối có goodput ≥90% step đầu (ngưỡng **ASSUMED**). PASS khi on-time ABR ≥ Fixed ở step 15% **và** recovery ≤5 s. Kết quả hiện **UNKNOWN**, không được trình bày là cải thiện đã đo. Nếu FAIL, báo FAIL. Chi tiết lệnh chạy và cách đọc log sẽ ở bài thực hành/evidence.

**Tự kiểm tra:** RR báo mất 15% thì sender có biết chính xác bitrate mới từ quality mới không? *Không, kích thước JPEG còn phụ thuộc nội dung.*

## B6. Inference queue và AoI — mạng tốt vẫn có thể nhận kết quả cũ

Giả sử frame đến 25 FPS (mỗi 40 ms), inference cần 100 ms. Năng lực xử lý \(\mu=1/0.1=10\) frame/s thấp hơn tốc độ đến. Hàng đợi không giới hạn sẽ tích backlog; sản phẩm thực dùng queue hữu hạn.

![FIFO và latest-value trên cùng thang thời gian](../assets/fig/plots/cn1b_queue_timing.svg)

**CALCULATED —** tại 100 ms FIFO lấy F2 (chờ 60 ms), latest lấy F3 (chờ 20 ms), cả hai xử lý 100 ms. Không hủy inference đang chạy. Trong `EdgeAI.submit()` FIFO đầy bỏ frame mới; latest thay frame đang chờ. Đây là queue CN sau playout, không phải toàn bộ pipeline OS.


<div id="s1b-queue">
<style>
#s1b-queue{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0}
#s1b-queue input{width:100%;accent-color:#14b8a6}
#s1b-queue svg{width:100%;height:auto}
#s1b-queue .s1bq-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
#s1b-queue .s1bq-result{border:1px solid currentColor;border-radius:8px;padding:10px}
</style>
<h3>FIFO và Latest-value xử lý cùng một luồng ảnh</h3>
<label>Khoảng cách giữa frame: <strong class="s1bq-period-label"></strong>
<input class="s1bq-period" type="range" min="20" max="100" step="20" value="40">
</label>
<label>Thời gian inference: <strong class="s1bq-service-label"></strong>
<input class="s1bq-service" type="range" min="40" max="160" step="20" value="100">
</label>
<svg class="s1bq-svg" viewBox="0 0 650 190" role="img" aria-label="So sánh timeline xử lý frame"></svg>
<div class="s1bq-results"></div>
<small>CALCULATED — Cửa sổ quan sát 1200 ms, không drain.
Nếu sự kiện trùng thời điểm: hoàn thành, nhận frame, rồi chọn việc mới.</small>
<script>
(()=>{
 const r=document.getElementById("s1b-queue");
 const p=r.querySelector(".s1bq-period"),s=r.querySelector(".s1bq-service");
 const end=1200;
 function simulate(policy,P,S){
  let q=[],job=null,done=[],started=[],drop=0;
  for(let t=0;t<=end;t++){
   if(job&&job.finish===t){done.push(job);job=null}
   if(t<end&&t%P===0){
    const f={id:t/P+1,arrival:t};
    if(policy==="latest"&&q.length){q.pop();drop++}
    if(policy==="fifo"&&q.length>=8)drop++;
    else q.push(f);
   }
   if(!job&&q.length&&t<end){
    job={...q.shift(),start:t,finish:t+S};
    started.push(job);
   }
  }
  return {done,started,drop,waiting:q.length,busy:job?1:0};
 }
 function draw(){
  const P=Number(p.value),S=Number(s.value);
  r.querySelector(".s1bq-period-label").textContent=P+" ms";
  r.querySelector(".s1bq-service-label").textContent=S+" ms";
  const runs=[simulate("fifo",P,S),simulate("latest",P,S)];
  const names=["FIFO","Latest-value"],colors=["#4389d8","#14b8a6"];
  const x=t=>75+t*550/end;
  let svg="";
  runs.forEach((run,i)=>{
   const y=35+i*65;
   svg+=`<text x="5" y="${y+21}" font-size="12" fill="currentColor">${names[i]}</text>`;
   run.started.forEach(j=>{
    const w=x(Math.min(j.finish,end))-x(j.start);
    svg+=`<rect x="${x(j.start)}" y="${y}" width="${w}" height="32"
    fill="${colors[i]}" fill-opacity=".25" stroke="${colors[i]}"/>
    <text x="${x(j.start)+w/2}" y="${y+20}" font-size="10"
    text-anchor="middle" fill="currentColor">F${j.id}</text>`;
   });
  });
  for(let t=0;t<=end;t+=200)svg+=
   `<text x="${x(t)}" y="167" text-anchor="middle" font-size="11" fill="currentColor">${t}</text>`;
  svg+='<text x="350" y="187" text-anchor="middle" font-size="11" fill="currentColor">Thời gian (ms)</text>';
  r.querySelector(".s1bq-svg").innerHTML=svg;
  r.querySelector(".s1bq-results").innerHTML=runs.map((a,i)=>{
   const mean=a.done.length?a.done.reduce((v,j)=>v+j.start-j.arrival,0)/a.done.length:NaN;
   return `<div class="s1bq-result"><strong>${names[i]}</strong>
   <p>Hoàn thành: ${a.done.length}<br>Bỏ qua: ${a.drop}<br>
   Đang chờ: ${a.waiting}<br>Đang xử lý: ${a.busy}<br>
   Chờ trung bình của frame hoàn thành: ${isNaN(mean)?"N/A":mean.toFixed(1)+" ms"}</p></div>`;
  }).join("");
 }
 p.oninput=draw;s.oninput=draw;draw();
})();
</script>
</div>

**Thử:** period 40 → 100 ms, service 100 ms. Quan sát frame chờ, bỏ và hoàn thành. Đây là mô hình đơn giản queue hữu hạn, không phải replay CN-T7.

Latency của một kết quả là khoảng từ capture đến receipt cùng clock. Nhưng thông tin vẫn già đi giữa các lần cập nhật. Gọi \(u(t)\) là thời điểm tạo của thông tin mới nhất đã nhận: \(A(t)=t-u(t)\). Mean AoI là trung bình theo thời gian, không phải trung bình latency:

\[\overline A=\frac{1}{T_1-T_0}\int_{T_0}^{T_1} A(t)\,dt.\]

Nếu latency cố định \(L\), update period đều \(P\), trung bình trên các chu kỳ đầy đủ là \(L+P/2\). Ví dụ 100 ms latency, cập nhật mỗi 150 ms → AoI trung bình 175 ms.


<details markdown="1">
<summary>Thử thay đổi chu kỳ cập nhật</summary>

<div id="s1b-aoi">
<style>
#s1b-aoi{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0}
#s1b-aoi input{width:100%;accent-color:#14b8a6}
#s1b-aoi svg{width:100%;height:auto}
</style>
<h3>Latency và tuổi thông tin</h3>
<label>Chu kỳ kết quả: <strong class="s1ba-ptext"></strong>
<input class="s1ba-p" type="range" min="50" max="300" step="25" value="150">
</label>
<label>Latency mỗi kết quả: <strong class="s1ba-ltext"></strong>
<input class="s1ba-l" type="range" min="20" max="200" step="10" value="100">
</label>
<svg class="s1ba-svg" viewBox="0 0 600 230" role="img" aria-label="Đồ thị tuổi thông tin răng cưa"></svg>
<p class="s1ba-result" aria-live="polite"></p>
<small>CALCULATED — Kết quả định kỳ và latency không đổi.
Mean AoI tính trên các chu kỳ đầy đủ.</small>
<script>
(()=>{
 const r=document.getElementById("s1b-aoi");
 const p=r.querySelector(".s1ba-p"),l=r.querySelector(".s1ba-l");
 function draw(){
  const P=Number(p.value),L=Number(l.value),mean=L+P/2;
  const x=t=>40+.54*t,y=a=>195-.35*a;
  let s='<path d="M40 10 V195 H580" stroke="currentColor" fill="none"/>';
  for(let a=0;a<=500;a+=100)s+=
   `<path d="M40 ${y(a)} H580" stroke="currentColor" opacity=".12"/>
    <text x="33" y="${y(a)+4}" text-anchor="end" fill="currentColor">${a}</text>`;
  let d=`M${x(0)} ${y(L)}`;
  for(let t=0;t<1000;t+=P){
   const next=Math.min(t+P,1000);
   d+=` L${x(next)} ${y(L+next-t)}`;
   if(next<1000)d+=` V${y(L)}`;
  }
  s+=`<path d="${d}" stroke="#14b8a6" stroke-width="2.5" fill="none"/>
  <path d="M40 ${y(mean)} H580" stroke="#f59e0b" stroke-dasharray="5 3"/>`;
  for(const t of [0,250,500,750,1000])s+=
   `<text x="${x(t)}" y="216" text-anchor="middle" fill="currentColor">${t}</text>`;
  r.querySelector(".s1ba-svg").innerHTML=s;
  r.querySelector(".s1ba-ptext").textContent=P+" ms";
  r.querySelector(".s1ba-ltext").textContent=L+" ms";
  r.querySelector(".s1ba-result").textContent=
   `Mean latency: ${L} ms — Mean AoI: ${mean} ms`;
 }
 p.oninput=draw;l.oninput=draw;draw();
})();
</script>
</div>

</details>

![CN-T7 FIFO và latest-value](../assets/fig/plots/07_fifo_latest.png)

| MEASURED — CN-T7 (5 lần/chính sách) | FIFO | Latest-value |
|---|---:|---:|
| Mean held-value AoI tại Pi | 623 ms | 204 ms |
| Queue wait P50 tại laptop | 440,20 ms | 16,48 ms |
| Capture-to-AI P50 tại Pi | 599,90 ms | 175,47 ms |
| Kết quả/s | 17,63 | 17,52 |

AoI giảm khoảng 67,3% (CALCULATED từ bảng). Số kết quả mỗi giây gần như không đổi: chọn việc mới hơn, không tăng năng lực inference. CN-T7 dùng synthetic AI, không chứng minh neural model chính xác hơn. P50 là trung vị, không phải cực đại. Các khoảng thời gian Pi và laptop tính riêng, không trừ timestamp thô giữa hai máy.

**Tự kiểm tra:** Latest-value giảm thời gian tính toán mỗi inference không? *Không, nó giảm tuổi của công việc được chọn.*

---

**Kết luận:** RTP giúp nhận dạng mảnh; reassembly đảm bảo đủ byte; playout quyết định đúng hạn; RTCP giúp thích nghi; queue quyết định thông tin nào được xử lý. Tại mỗi khối cần một metric riêng. Tiếp theo [1C — thực hành và đọc log](01-C-cn-demo.md).

??? question "Luyện bảo vệ: Tại sao RTP trên UDP?"
    Dạ, UDP không có metadata media. RTP bổ sung sequence, timestamp và nguồn; fragment header riêng cho phép ghép đúng byte JPEG. Nhóm chấp nhận bỏ ảnh không kịp hạn thay vì chờ truyền lại.

??? question "Luyện bảo vệ: Tăng playout depth có luôn tốt?"
    Dạ không. CN-T4 cho thấy ít frame muộn hơn nhưng latency tăng. Đệm không khôi phục gói đã mất, nên phải cân bằng deadline và freshness.

??? question "Luyện bảo vệ: Vì sao latest giảm AoI?"
    Dạ, latest thay frame cũ đang chờ, giảm queue wait, không làm phép toán AI nhanh hơn. CN-T7 cho thấy AoI 623 → 204 ms với synthetic AI, throughput gần như không đổi.

### Kiểm tra tổng hợp (tùy chọn)

<div class="quiz" markdown>
<p class="quiz-q">Các packet thuộc cùng một frame thường có trường nào giống nhau?</p>

- [ ] Sequence number
- [x] RTP timestamp
- [ ] Byte offset
- [ ] Marker luôn bằng 1

<div class="quiz-why" markdown>
Các mảnh thuộc cùng thời điểm media. Sequence và offset phân biệt từng mảnh.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">RTP payload Python giới hạn 1200 B. Mảnh đầu chứa tối đa bao nhiêu byte JPEG?</p>

- [ ] 1200 B
- [ ] 1192 B
- [x] 1188 B
- [ ] 1248 B

<div class="quiz-why" markdown>
Mảnh đầu có 8 B fragment header và 4 B tổng chiều dài. Còn lại 1188 B dữ liệu ảnh.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Đã nhận marker nhưng thiếu một mảnh ở giữa. Frame có hoàn chỉnh không?</p>

- [ ] Có, vì đã nhận marker
- [x] Không, vì thiếu dữ liệu
- [ ] Có, vì đã nhận đa số mảnh
- [ ] Có, vì UDP tự truyền lại mảnh thiếu

<div class="quiz-why" markdown>
Marker chỉ đánh dấu mảnh cuối. Receiver vẫn cần đầy đủ các đoạn byte bắt buộc.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Ảnh ghép đủ tại 145 ms, deadline 136.67 ms và vẫn trong late window. Trạng thái là gì?</p>

- [ ] OK
- [x] LATE
- [ ] LOST
- [ ] Không thể phân loại

<div class="quiz-why" markdown>
Ảnh ghép đủ nhưng quá deadline, nên bị phân loại late và không đưa vào inference.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">RR có fraction_lost bằng 38. Loss giải mã là bao nhiêu?</p>

- [ ] 38%
- [ ] 0.38%
- [x] 14.84%
- [ ] 256%

<div class="quiz-why" markdown>
Loss giải mã bằng 38/256, tương đương khoảng 14.84375%.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Vì sao latest-value giảm AoI trong CN-T7?</p>

- [ ] AI tính toán nhanh hơn ba lần
- [ ] Mạng truyền packet nhanh hơn
- [x] AI chọn frame mới hơn, giảm thời gian chờ
- [ ] Mọi frame đều được xử lý

<div class="quiz-why" markdown>
Latest-value thay đổi chính sách hàng đợi, không tăng năng lực xử lý của AI. Kết quả trả về đại diện cho thông tin mới hơn.
</div>
</div>

### Nguồn đối chiếu

- SOURCE: archive `02_COMPUTER_NETWORKS/source/coursework/cn/rtp/rtp/` (`packet.py`, `payload.py`, `playout.py`, `rxstats.py`, `abr.py`, `edge_ai.py`).
- MEASURED: `cn/rtp/report/hw_tables.md`, CN-T2/T3/T4/T7; hình gốc trong `assets/fig/plots/`.
- EXTERNAL SOURCE: [RFC 3550](https://www.rfc-editor.org/rfc/rfc3550), mục 5.1, 6.4.1 và phụ lục A.8.
- CN-T8: cập nhật nhóm ngày 01/12/2026, chưa xác minh source mới/hardware output.
