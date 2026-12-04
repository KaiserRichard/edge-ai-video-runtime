---
title: "Session 2 — A. Nền tảng SimEvents"
course: CN
session: 2
part: A
---
# Session 2 — Phần A. Nền tảng mô phỏng SimEvents

**Lộ trình chính: 25–30 phút (ước tính).** Học bằng hình MATLAB thật và một thí nghiệm tương tác; bảng tra cứu, quiz tổng hợp và luyện bảo vệ có thể học sau.

Ở Session 1, Pi gửi ảnh JPEG, laptop ghép ảnh và xử lý AI. Nếu giảm băng thông hoặc tăng loss, kết quả sẽ thay đổi vì cả mạng, hàng đợi lẫn nội dung ảnh. Làm sao tách riêng từng nguyên nhân? Session 2 dùng SimEvents v2 để kiểm soát điều kiện: A hiểu công cụ, B đi qua mô hình, C đọc kết quả, D tổng hợp và bảo vệ.

## A1. Từ sản phẩm thật đến mô hình

[![Mô hình CN SimEvents v2 gốc](../assets/fig/simevents/CN_simevents_v2.png)](../assets/fig/simevents/CN_simevents_v2.png)

**SOURCE — Hình xuất từ `CN_simevents_v2.slx`.** Bấm hình để phóng to. Đọc ba vùng màu:

- Xanh: Frames → Sender Queue → RTP Packetizer → Serialization → Channel → Receiver → Inference.
- Vàng: RTCP Reverse Path đưa RR từ Receiver trở lại phía sender; báo cáo cũng có thể mất hoặc trễ.
- Tím: Observations lấy thông tin, Stateflow AIMD tính hệ số kích thước, Feedback tick chuyển hệ số về Frames; Dashboard hiển thị metric.

Ở mô hình, một ảnh không cần chứa pixel thật. Chỉ cần giữ thuộc tính như `size` (byte), `frame` (ID), `capture` (giây), `rtpTimestamp` (tick) và `count` (số mảnh). Các đối tượng này gọi là **entity (thực thể)**. Đây là abstraction: giữ dữ liệu cần cho bài toán loss, delay, queue và freshness, không giả lập màu sắc từng pixel.

Ví dụ ảnh 6960 B với payload 1200 B cần 6 mảnh. Một packet đầy có thêm 48 B overhead theo quy ước SimEvents v2. Tại tốc độ giả định 100 Mb/s:

\[
T_{ser}=\frac{8(1200+48)}{100\times10^6}=99.84\;\mu s.
\]

**CALCULATED.** Không cần biết nội dung ảnh để tính thời gian phát bit. 100 Mb/s là tham số mô hình, không phải kết quả đo tốc độ Ethernet của Pi. Python ở Session 1 có fragment header bên trong giới hạn RTP payload; không dùng công thức đếm mảnh Python thay cho SimEvents.

**Tự kiểm tra:** Mô phỏng này có đánh giá được độ chính xác MobileNetV2 không? Không, ảnh và inference được trừu tượng hóa.

## A2. Discrete-event simulation — đồng hồ nhảy theo sự kiện

Giả sử camera tạo frame tại 0, 40, 80 ms. Inference cần 50 ms/frame. Tại 0 ms, F1 bắt đầu xử lý, bộ mô phỏng lập lịch hoàn thành lúc 50 ms. F2 đến ở 40 ms phải chờ; lúc 50 ms server lấy F2 và lập lịch hoàn thành ở 100 ms. F3 đến 80 ms phải đợi đến 100 ms.

| Frame | Arrival | Bắt đầu | Hoàn thành | Chờ |
|---|---:|---:|---:|---:|
| F1 | 0 | 0 | 50 | 0 |
| F2 | 40 | 50 | 100 | 10 |
| F3 | 80 | 100 | 150 | 20 |

**CALCULATED — đơn vị ms, một server FIFO, handoff tức thời.** Event calendar (lịch sự kiện) giữ các mốc đến và hoàn thành. Khi xử lý một event, lịch có thể được bổ sung event mới. Thời gian rời rạc ở đây là các lần xảy ra riêng biệt, không phải thời gian bị làm tròn thành số nguyên ms.

Bấm Next event lần lượt; xem đồng hồ, hàng đợi và server. Sau đó đổi chu kỳ frame hoặc service time để kiểm tra khi nào bắt đầu có thời gian chờ.

<!-- WIDGET: discrete-event-calendar -->

<div id="s2a-events">
<style>
#s2a-events{border:1px solid currentColor;border-radius:12px;padding:16px;margin:20px 0;color:inherit}
#s2a-events button{color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px;padding:8px 14px;cursor:pointer}
#s2a-events button:disabled{opacity:.4;cursor:default}
#s2a-events .s2ae-flow{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) minmax(0,1fr);gap:8px;margin:16px 0}
#s2a-events .s2ae-block{border:1px solid currentColor;border-radius:7px;padding:10px 4px;text-align:center;overflow-wrap:anywhere}
#s2a-events .s2ae-queue{background:rgba(245,158,11,.1)}
#s2a-events .s2ae-server{background:rgba(20,184,166,.1)}
#s2a-events .s2ae-clock{font-size:1.8em;font-weight:700}
</style>
<h3>Bộ mô phỏng sự kiện rời rạc</h3>
<p>Ba frame xuất hiện cách nhau một chu kỳ. Một server xử lý từng frame, FIFO không giới hạn trong ví dụ nhỏ này.</p>
<p><label>Chu kỳ frame: <output class="s2ae-period-val">40</output> ms<br><input class="s2ae-period" type="range" min="20" max="100" step="10" value="40" style="width:100%"></label></p>
<p><label>Service time: <output class="s2ae-service-val">50</output> ms<br><input class="s2ae-service" type="range" min="10" max="120" step="10" value="50" style="width:100%"></label></p>
<p><small>Đổi tham số sẽ chạy lại từ đầu; nếu trùng mốc, xử lý hoàn thành trước, sau đó arrival (theo quy tắc của widget, không phải cam kết thứ tự của MATLAB).</small></p>
<div class="s2ae-clock" aria-live="polite"></div>
<div class="s2ae-flow">
  <div class="s2ae-block"><strong>Generator</strong><div>3 frame</div></div>
  <div class="s2ae-block s2ae-queue"><strong>Queue</strong><div class="s2ae-waiting"></div></div>
  <div class="s2ae-block s2ae-server"><strong>Server</strong><div class="s2ae-busy"></div></div>
</div>
<p>Đã hoàn thành: <strong class="s2ae-done"></strong></p>
<p class="s2ae-event" aria-live="polite"></p>
<strong>Event calendar</strong>
<ol class="s2ae-calendar"></ol>
<button type="button" class="s2ae-next">Next event</button>
<button type="button" class="s2ae-reset">Reset</button>
<p><small>CALCULATED — Ví dụ FIFO đơn giản, không phải kết quả chạy MATLAB.</small></p>
<script>
(()=>{
 const root=document.getElementById("s2a-events");
 let time,calendar,queue,busy,done,message,service;
 const order=(a,b)=>a.t-b.t || Number(a.type!=="finish")-Number(b.type!=="finish");
 function reset(){
  time=0;
  const period=Number(root.querySelector(".s2ae-period").value);
  service=Number(root.querySelector(".s2ae-service").value);
  root.querySelector(".s2ae-period-val").textContent=period;
  root.querySelector(".s2ae-service-val").textContent=service;
  calendar=[0,period,2*period].map((t,i)=>({t,type:"arrival",id:"F"+(i+1)}));
  queue=[];busy=null;done=[];message="Chưa bắt đầu";
  draw();
 }
 function start(){
  if(!busy&&queue.length){
   busy=queue.shift();
   calendar.push({t:time+service,type:"finish",id:busy});
  }
 }
 function next(){
  if(!calendar.length)return;
  calendar.sort(order);
  const e=calendar.shift();
  time=e.t;
  if(e.type==="arrival"){
   queue.push(e.id);
   message=e.id+" xuất hiện";
   if(busy)message+=", vào hàng đợi";
  }else{
   done.push(e.id);busy=null;
   message=e.id+" hoàn thành";
  }
  const wasIdle=!busy;
  start();
  if(wasIdle&&busy)message+="; bắt đầu xử lý "+busy;
  draw();
 }
 function draw(){
  const text=(cls,val)=>root.querySelector(cls).textContent=val;
  text(".s2ae-clock",time+" ms");
  text(".s2ae-waiting",queue.join(" → ")||"Trống");
  text(".s2ae-busy",busy||"Rảnh");
  text(".s2ae-done",done.join(", ")||"Chưa có");
  text(".s2ae-event",message);
  const list=root.querySelector(".s2ae-calendar");
  list.replaceChildren();
  [...calendar].sort(order).forEach(e=>{
   const li=document.createElement("li");
   li.textContent=e.t+" ms — "+e.id+(e.type==="arrival"?" xuất hiện":" hoàn thành");
   list.appendChild(li);
  });
  if(!calendar.length){
   const li=document.createElement("li");
   li.textContent="Không còn sự kiện";
   list.appendChild(li);
  }
  root.querySelector(".s2ae-next").disabled=calendar.length===0;
 }
 root.querySelector(".s2ae-next").onclick=next;
 root.querySelector(".s2ae-reset").onclick=reset;
 root.querySelector(".s2ae-period").oninput=reset;
 root.querySelector(".s2ae-service").oninput=reset;
 reset();
})();
</script>
</div>

Thử hai cấu hình: 40/50 ms (tạo nhanh hơn xử lý) và 80/50 ms (server có thời gian rảnh). So sánh lịch hoàn thành và queue. Widget chỉ là mô hình FIFO ba frame; không tái tạo thứ tự sự kiện, giới hạn bộ nhớ hoặc toàn bộ SimEvents v2.

**Tự kiểm tra:** Tại 40 ms trong cấu hình mặc định, F2 đã bắt đầu inference chưa? Chưa, F1 vẫn đang chạy.

## A3. Entity, Attribute, Event, Signal — đọc các khối thật

Một frame đang chờ là **entity**; kích thước và capture time là **attribute (thuộc tính)**; việc frame đến hoặc rời queue là **event (sự kiện)**. Hệ số kích thước AIMD là **signal (tín hiệu số học)**, không phải một packet đi qua mạng.

[![RTP Packetizer gốc](../assets/fig/simevents/CN_simevents_v2__RTP_Packetizer.png)](../assets/fig/simevents/CN_simevents_v2__RTP_Packetizer.png)

**SOURCE — subsystem RTP Packetizer.** Đọc từ trái sang phải:

1. `Count fragments` tính `entity.count = ceil(entity.size / payload)` và gán RTP timestamp.
2. `Make N copies` tạo N entity bản sao; entity gốc đi vào `Original frame record` và kết thúc. Các bản sao vào `Fragment line`.
3. `Stamp RTP header` gán fragment index, sequence, size và marker cho từng bản sao. Với 6960 B, 5 mảnh đầu 1200 B, mảnh cuối 960 B.

Đây là ví dụ **event action**: mã MATLAB nhỏ chạy khi entity vào một block. Hai server tính metadata có service time bằng 0 trong mô hình; điều này không chứng minh code Python thật chạy mất 0 giây.

| Khối native | Vai trò trong mô hình |
|---|---|
| Entity Generator | Sinh frame hoặc RR theo lịch |
| Entity Queue | Giữ entity chờ downstream nhận |
| Entity Server | Giữ entity trong service time, ví dụ serializer hoặc inference |
| Entity Replicator | Tạo N bản sao từ frame |
| Entity Output Switch | Chọn nhánh, ví dụ drop/pass |
| Entity Terminator | Kết thúc entity; có thể là packet mất hoặc kết quả AI đã ghi |
| Entity Transport Delay | Mô hình thời gian vận chuyển, ví dụ phần delay bảo đảm trong Channel |

Queue capacity là số vị trí **chờ**, server capacity là số entity có thể được phục vụ đồng thời. Ba frame chờ và một frame đang xử lý là bốn frame chưa hoàn thành. Queue đầy có thể gây blocking hoặc drop/overwrite tùy cấu hình; không mặc định mọi queue đều bỏ gói.

**Tự kiểm tra:** Tạo 6 entity packet từ 1 entity frame là nhiệm vụ của block nào? Entity Replicator; server sau đó gán metadata riêng.

## A4. Ba nhịp thời gian và vòng phản hồi

Nhìn lại mô hình A1: dữ liệu đi theo sự kiện; AIMD đọc báo cáo theo signal. Có ba lịch khác nhau:

| Lịch | Giá trị cơ sở | Ý nghĩa |
|---|---|---|
| Frame clock | 15 FPS → 66,67 ms | Tạo ảnh |
| Packet events | Không có chu kỳ chung | Phụ thuộc size, serialization, queue, channel |
| Feedback tick / RR | 1 ms / 1 s | Lấy mẫu điều khiển / sinh báo cáo |

<svg viewBox="0 0 640 200" role="img" aria-label="Ba nhịp thời gian trong một giây" style="width:100%;max-width:640px;height:auto;color:inherit">
<g fill="currentColor" font-size="12">
<text x="10" y="35">Frame clock (66.67 ms)</text>
<text x="10" y="95">Feedback tick (1 ms)</text>
<text x="10" y="155">RR (1 s)</text>
<text x="170" y="190">0 s</text><text x="590" y="190">1 s</text>
</g>
<g stroke="currentColor" opacity=".35"><line x1="180" y1="40" x2="610" y2="40"/><line x1="180" y1="100" x2="610" y2="100"/><line x1="180" y1="160" x2="610" y2="160"/></g>
<rect x="180" y="88" width="420" height="12" fill="#b45309" opacity=".55"/>
<text x="390" y="83" fill="currentColor" font-size="11" text-anchor="middle">1000 lần lấy mẫu dày đặc</text>
<circle cx="180" cy="160" r="7" fill="#14b8a6"/><circle cx="600" cy="160" r="7" fill="#14b8a6"/>
<g fill="#4389d8"><rect x="178" y="26" width="4" height="14"/><rect x="206" y="26" width="4" height="14"/><rect x="234" y="26" width="4" height="14"/><rect x="262" y="26" width="4" height="14"/><rect x="290" y="26" width="4" height="14"/><rect x="318" y="26" width="4" height="14"/><rect x="346" y="26" width="4" height="14"/><rect x="374" y="26" width="4" height="14"/><rect x="402" y="26" width="4" height="14"/><rect x="430" y="26" width="4" height="14"/><rect x="458" y="26" width="4" height="14"/><rect x="486" y="26" width="4" height="14"/><rect x="514" y="26" width="4" height="14"/><rect x="542" y="26" width="4" height="14"/><rect x="570" y="26" width="4" height="14"/><rect x="598" y="26" width="4" height="14"/></g>
</svg>

**SOURCE/CALCULATED — các nhịp danh định, không phải trace.** RR đến sender còn phụ thuộc reverse path. `CNSE2Monitor` xuất một RR đang chờ mỗi tick khi có báo cáo mới; nếu không có thì xuất vector 0 (valid=0). Stateflow chỉ xử lý luật AIMD khi RR hợp lệ và adaptive được bật. Vì vậy 1000 tick/s không có nghĩa 1000 lần thay đổi rate/s từ một RR.

`Feedback tick` là Unit Delay với sample time 1 ms, initial condition 1:

\[
r_{out}[k]=r_{in}[k-1].
\]

Nếu AIMD đổi 1 → 0,8 tại tick k, tín hiệu qua Unit Delay nhận 0,8 tại k+1. Đây là trễ của **signal scale**, không phải buffer 1 ms cho RTP. Khối này đưa giá trị mẫu trước vào vòng phản hồi. Khi adaptive tắt từ đầu, scale giữ ở 1 theo cấu hình Fixed.

**Tự kiểm tra:** Packet mất 99,84 µs serialization có bị làm tròn thành 1 ms vì AIMD không? Không, hai cơ chế thời gian khác nhau.

## A5. Thiết lập thí nghiệm — vì sao phải lưu seed và cửa sổ đo?

Thay vì vẽ lại model, nhóm thay cấu hình. Giá trị cơ sở trong `+course/defaults.m`: FPS 15, payload 1200 B, link rate 100 Mb/s, loss/delay/jitter 0, playout depth 50 ms, latest, FIFO capacity 8 nếu chọn FIFO, inference service 12,5 ms, adaptive false. Các chiến dịch A/B/C ghi đè tham số theo câu hỏi.

!!! warning "Hai biến rate"
    `c.rate` là tốc độ link (bit/s); `rate` của AIMD là hệ số không đơn vị nhân kích thước frame. Không nhầm hai đại lượng.

Giả sử cấu hình mất gói 5%. Mỗi lần chạy hữu hạn không nhất thiết mất đúng 5%. Mô hình dùng seed riêng cho kích thước frame (+100), loss (+200), delay (+300), reverse loss (+600) và reverse delay (+700). Cùng seed và cùng cấu hình giúp lặp lại thí nghiệm; thay đổi packet count có thể thay đổi thứ tự sử dụng mẫu ngẫu nhiên.


<svg viewBox="0 0 640 220" role="img" aria-label="Sequence loss của ba seed: 4,33%, 6,09%, 4,20%" style="width:100%;height:auto;max-width:640px">
<g fill="currentColor" font-size="13"><text x="12" y="18" font-weight="bold">Sequence loss (%) — Stage A</text><text x="48" y="194" text-anchor="end">0</text><line x1="56" y1="190" x2="620" y2="190" stroke="currentColor" opacity=".2"/><text x="48" y="154" text-anchor="end">2</text><line x1="56" y1="150" x2="620" y2="150" stroke="currentColor" opacity=".2"/><text x="48" y="114" text-anchor="end">4</text><line x1="56" y1="110" x2="620" y2="110" stroke="currentColor" opacity=".2"/><text x="48" y="74" text-anchor="end">6</text><line x1="56" y1="70" x2="620" y2="70" stroke="currentColor" opacity=".2"/></g>
<line x1="56" y1="90" x2="620" y2="90" stroke="#b45309" stroke-dasharray="5 4"/><text x="616" y="84" fill="#b45309" font-size="12" text-anchor="end">5% cấu hình</text>
<rect x="114" y="103.467" width="72" height="86.533" fill="#4389d8"/><text x="150" y="95.467" fill="currentColor" text-anchor="middle" font-size="13">4.33%</text><text x="150" y="210" fill="currentColor" font-size="13" text-anchor="middle">Seed 1</text><rect x="294" y="68.271" width="72" height="121.729" fill="#4389d8"/><text x="330" y="60.271" fill="currentColor" text-anchor="middle" font-size="13">6.09%</text><text x="330" y="210" fill="currentColor" font-size="13" text-anchor="middle">Seed 17</text><rect x="474" y="105.905" width="72" height="84.095" fill="#4389d8"/><text x="510" y="97.905" fill="currentColor" text-anchor="middle" font-size="13">4.20%</text><text x="510" y="210" fill="currentColor" font-size="13" text-anchor="middle">Seed 903</text></svg>

| Seed | Packet gửi | Sequence loss | On-time |
|---|---:|---:|---:|
| 1 | 1823 | 4,33% | 73,61% |
| 17 | 1828 | 6,09% | 54,65% |
| 903 | 1823 | 4,20% | 61,34% |

**SIMULATED — `stage_A_results.csv`, A_seed1/17/903.** Cùng loss cấu hình 5%, delay cơ sở 20 ms, tham số jitter 20 ms, depth 50 ms, duration 20 s; khác seed. Sequence loss và on-time là hai metric khác nhau; không quy toàn bộ chênh lệch on-time cho loss vì delay cũng ngẫu nhiên. Phần C sẽ phân tích sâu metric và bằng chứng.

Ngoài seed, phải ghi thời gian sinh ảnh (duration), warm-up và drain. Stage B loss-step dùng duration 50 s, warm-up 2 s, drain 2 s. Sau 50 s ngừng tạo ảnh, mô phỏng có thể xử lý việc còn lại đến 52 s. Warm-up là mốc lọc đối với các metric cần loại ảnh hưởng khởi tạo, không phải mọi bộ đếm được reset tại 2 s. Khi đọc kết quả, kiểm tra cửa sổ tính của từng metric; không tự chia hai số đếm khác phạm vi.

**Tự kiểm tra:** Hai seed có kết quả khác nhau dù cùng loss cấu hình có chứng minh mô hình sai không? Không.

## A6. Đọc Dashboard, mở model và chuẩn bị Phần B

Observations xuất năm signal. Dashboard của mô phỏng không phải dashboard đo phần cứng Session 1.

| Signal | Cách hiểu |
|---|---|
| Target payload (Mb/s) | Bitrate mục tiêu tính từ scale, FPS, kích thước trung bình cấu hình; không phải bitrate trên dây |
| Channel loss (fraction) | Tỷ lệ packet bị channel loại tính tích lũy |
| RFC jitter (ms) | Estimate jitter hiện tại |
| Playout occupancy (frames) | Số frame đã ghép đủ đúng hạn đang chờ release |
| AI-result AoI (ms) | Thời gian từ capture mới nhất đã có kết quả đến thời điểm hiện tại |

**SOURCE — `cnse2_runtime.m`, `poll`.** Loss tích lũy = số packet channel drop / max(1, số packet đã xét tại channel). Khi loss cấu hình trở về 0, đường tích lũy không lập tức về 0. Khi chưa có kết quả AI, AoI là `NaN`, không phải 0 ms.

Khi mở MATLAB model đã có (không cần dựng lại):

| Bước | Làm gì | Thành công | Chứng minh gì | Lỗi hay gặp |
|---|---|---|---|---|
| Mở `CN_simevents_v2.slx` | Nhìn top-level | Có ba vùng A1 | Mở được cấu trúc model | Thiếu toolbox/data dictionary |
| Mở RTP Packetizer | Xem ba khối A3 | Tìm được Count, Copies, Stamp | Hiểu cơ chế chia entity | Mở nhầm subsystem |
| Xem Event actions | Đọc công thức | Tìm được phép ceil | Biết metadata được tính ở đâu | Nhầm action với service time |

Chỉ là hướng dẫn quan sát khi có MATLAB/toolbox phù hợp; chưa chạy lại MATLAB trong lần sửa bài này. Không chạy script build trên bản gốc chỉ để xem cấu trúc, vì nó tạo/lưu model và dictionary.

**Tự kiểm tra:** Dashboard báo NaN AoI khi chưa có AI result. Có phải latency bằng 0 không? Không, chưa có thông tin để tính tuổi.

**Kết luận:** Hiểu đối tượng → lịch sự kiện → block → feedback → metric. Phần B sẽ mở từng subsystem, từ Frames đến AIMD; Phần C sẽ đối chiếu các kết quả lưu sẵn. CN-T8 phần cứng mới vẫn UNKNOWN cho đến khi có output thực.

??? note "Tra cứu file MATLAB và kết quả lưu sẵn"

    | File                                                 | Nhiệm vụ                                               |
    | ---------------------------------------------------- | ------------------------------------------------------ |
    | `sim/generated/CN_simevents_v2.slx`                  | Mô hình Simulink/SimEvents                             |
    | `sim/generated/CN_simevents_v2.sldd`                 | Data Dictionary chứa cấu trúc entity                   |
    | `sim/study_simevents_v2/build_cn_simevents_v2.m`     | Script xây dựng mô hình                                |
    | `sim/study_simevents_v2/cnse2_runtime.m`             | Tạo kích thước, sinh ngẫu nhiên, thống kê và ghi trace |
    | `sim/study_simevents_v2/CNSE2Monitor.m`              | Lấy mẫu các thông tin quan sát                         |
    | `sim/study_simevents_v2/cnse2_run.m`                 | Chạy mô hình với một cấu hình                          |
    | `sim/study_simevents_v2/run_cn_simevents_v2_study.m` | Chạy các nhóm thí nghiệm                               |
    | `sim/study_simevents_v2/stage_A_results.csv`         | Kết quả nhóm thí nghiệm A                              |
    | `sim/study_simevents_v2/stage_B_results.csv`         | Kết quả nhóm thí nghiệm B                              |
    | `sim/study_simevents_v2/stage_C_results.csv`         | Kết quả nhóm thí nghiệm C                              |
    | `sim/study_simevents_v2/figures/`                    | Hình xuất từ mô hình                                   |

??? question "Tại sao cần SimEvents khi đã có sản phẩm Python thật?"

    Dạ, sản phẩm thật giúp xác nhận khả năng triển khai. SimEvents giúp kiểm soát các tham số loss, delay, băng thông, hàng đợi và thời gian inference. Nhóm có thể khảo sát từng cơ chế mà không cần thực sự truyền hoặc xử lý toàn bộ pixel của ảnh.

??? question "Entity và signal khác nhau thế nào?"

    Dạ, entity là đối tượng riêng biệt như frame, packet hoặc RR, có các thuộc tính và đi qua các khối. Signal là giá trị số học, chẳng hạn hệ số AIMD, có thể điều chỉnh cách entity mới được tạo.

??? question "Mô phỏng thành công có chứng minh phần cứng hoạt động tốt không?"

    Dạ chưa. Mô phỏng chỉ xác nhận hành vi trong những giả thiết và điều kiện đã cấu hình. Các kết luận về hiệu năng phần cứng, chất lượng ảnh và độ chính xác AI cần bằng chứng thực nghiệm phù hợp.

<details markdown="1">
<summary>Kiểm tra tổng hợp — 6 câu (tùy chọn)</summary>

<div class="quiz" markdown>
<p class="quiz-q">Tại sao mô hình không cần lưu toàn bộ pixel ảnh JPEG?</p>

- [ ] Vì RTP không truyền dữ liệu ảnh
- [ ] Vì mọi JPEG có cùng kích thước
- [x] Vì loss, timing và queue chỉ cần metadata phù hợp
- [ ] Vì mô hình tự nhận dạng được ảnh

<div class="quiz-why" markdown>
Kích thước, ID và timestamp đủ cho các cơ chế mạng đã mô hình hóa, nhưng không đủ để đánh giá chất lượng ảnh.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Frame F1 tồn tại trong queue từ 20 đến 50 ms. Frame F1 là gì?</p>

- [x] Entity
- [ ] Event
- [ ] Signal
- [ ] Random seed

<div class="quiz-why" markdown>
Frame là một thực thể. Việc nó vào hoặc rời queue là những sự kiện xảy ra tại các thời điểm cụ thể.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Khối nào tạo nhiều bản sao của một entity?</p>

- [ ] Entity Queue
- [x] Entity Replicator
- [ ] Entity Terminator
- [ ] Unit Delay

<div class="quiz-why" markdown>
Replicator tạo bản sao. Stamp RTP header tiếp tục gán các thuộc tính riêng cho từng packet.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Có ba frame đang chờ và một frame đang xử lý. Có bao nhiêu frame chưa hoàn thành?</p>

- [ ] 1
- [ ] 2
- [ ] 3
- [x] 4

<div class="quiz-why" markdown>
Queue chứa ba frame chờ. Server đang giữ một frame. Tổng cộng có bốn frame chưa hoàn thành.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">AIMD lấy mẫu mỗi 1 ms, còn RR sinh mỗi 1 s. Điều nào đúng?</p>

- [ ] AIMD điều chỉnh rate 1000 lần từ mỗi RR
- [ ] Packet bắt buộc đến đúng mốc 1 ms
- [x] Khi bật adaptive, AIMD chỉ cập nhật theo luật khi có RR mới hợp lệ
- [ ] Camera bắt buộc chạy 1000 FPS

<div class="quiz-why" markdown>
Chu kỳ lấy mẫu khác chu kỳ tạo báo cáo. Cờ valid giúp AIMD không xử lý lặp một RR cũ.
</div>
</div>

<div class="quiz" markdown>
<p class="quiz-q">Cùng loss cấu hình 5% nhưng khác seed, kết quả loss có thể khác nhau không?</p>

- [ ] Không, chắc chắn mô hình sai
- [x] Có, do các mẫu mất gói ngẫu nhiên hữu hạn
- [ ] Không, loss cấu hình phải bằng loss quan sát
- [ ] Có, nhưng chỉ khi FPS thay đổi

<div class="quiz-why" markdown>
Xác suất mất 5% không bắt buộc đúng 5% packet phải bị mất trong mỗi lần chạy hữu hạn.
</div>
</div>

</details>

??? note "Phụ lục tra cứu — Native blocks và mã nguồn SimEvents v2"

    **7 loại native block được sử dụng trong mô hình**

    | Block | Vai trò trong model v2 |
    | --- | --- |
    | Entity Generator | Sinh frame theo FPS và bản tin RTCP RR mỗi giây. |
    | Entity Queue | Lưu entity đang chờ, triển khai FIFO hoặc latest-value. |
    | Entity Server | Mô phỏng thời gian xử lý, serialization, playout và inference. |
    | Entity Replicator | Tạo N bản sao của frame để hình thành các RTP packet. |
    | Entity Output Switch | Phân luồng entity theo thuộc tính `route`. |
    | Entity Terminator | Kết thúc vòng đời entity tại điểm drop, merge hoặc hoàn thành xử lý. |
    | Entity Transport Delay | Mô phỏng phần trễ truyền dẫn được bảo đảm trong Channel. |

    Đây là 7 **loại block**, không phải 7 block instance. Model còn sử dụng các khối Simulink Function, Stateflow, MATLAB System và các khối Simulink hỗ trợ.

    **Model và bốn file nguồn chính**

    | Đường dẫn trong repo | Vai trò |
    | --- | --- |
    | `sim/generated/CN_simevents_v2.slx` | Model SimEvents v2. |
    | `sim/study_simevents_v2/build_cn_simevents_v2.m` | Xây dựng model, entity bus, subsystem và event action. |
    | `sim/study_simevents_v2/cnse2_runtime.m` | Quản lý random stream, RTCP counters, event trace và các helper runtime. |
    | `sim/study_simevents_v2/CNSE2Monitor.m` | Cung cấp dữ liệu quan sát cho AIMD và dashboard. |
    | `sim/study_simevents_v2/run_cn_simevents_v2_study.m` | Chạy các nhóm thí nghiệm A/B/C và đối chiếu kết quả với v1. |

    **18 thuộc tính của CNSE2Entity**

    | Nhóm | Thuộc tính | Ý nghĩa |
    | --- | --- | --- |
    | RTP | `seq` | Sequence number. |
    | RTP | `rtpTimestamp` | Timestamp theo clock 90 kHz. |
    | RTP | `size` | Kích thước dữ liệu (byte). |
    | RTP | `SSRC` | Định danh nguồn RTP. |
    | Frame | `frame` | ID của frame. |
    | Frame | `fragment` | Chỉ số mảnh trong frame. |
    | Frame | `count` | Tổng số mảnh của frame. |
    | Frame | `marker` | Cờ đánh dấu mảnh cuối. |
    | Timing | `capture` | Thời điểm capture (s). |
    | Routing | `route` | Chỉ số cổng đầu ra của switch. |
    | RTCP | `rr` | Vector Receiver Report gồm 7 phần tử. |
    | Timing | `reverseDelay` | Độ trễ đường RTCP phản hồi (s). |
    | Timing | `forwardDelay` | Độ trễ đường RTP truyền đi (s). |
    | Timing | `sentAt` | Thời điểm vào khâu truyền dẫn sau serialization (s). |
    | Timing | `arrival` | Thời điểm packet đến receiver (s). |
    | Timing | `deadline` | Hạn playout (s). |
    | Receiver | `jitterMs` | Interarrival jitter (ms). |
    | Receiver | `complete` | Cờ đánh dấu mảnh vừa hoàn tất frame. |

    SOURCE: Định nghĩa bus `CNSE2Entity` trong `build_cn_simevents_v2.m`. Tất cả thuộc tính có kiểu `double`; riêng `rr` có kích thước 1 × 7, các thuộc tính còn lại là scalar. Bus được lưu trong `sim/generated/CN_simevents_v2.sldd`.

## Nguồn đối chiếu

- SOURCE: `sim/+course/defaults.m`, `sim/study_simevents_v2/build_cn_simevents_v2.m`, `cnse2_runtime.m`, `CNSE2Monitor.m`, `run_cn_simevents_v2_study.m`.
- SIMULATED: `sim/study_simevents_v2/stage_A_results.csv`; `SIMEVENTS_V2_REPORT.md`.
- EXTERNAL SOURCE: MathWorks — [Event Calendar](https://www.mathworks.com/help/simevents/ug/event-calendar.html), [Events and Event Actions](https://www.mathworks.com/help/simevents/ug/events-and-event-actions.html), [Queue and Service](https://www.mathworks.com/help/simevents/queuing-and-service.html).
