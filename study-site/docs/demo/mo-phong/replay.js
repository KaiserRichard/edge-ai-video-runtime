/* Phát lại sáu lượt mô phỏng đã lưu ngay trong trình duyệt. Trang này không nối với MATLAB. */
(() => {
  const CASES = ["baseline", "loss", "playout_short", "playout_long", "aimd_fixed", "aimd_on"];
  const PARTNER = { playout_long: "playout_short", aimd_on: "aimd_fixed" };
  const realFetch = window.fetch.bind(window), cache = {};
  const blank = () => ({ session: "", scenario: "", params: {}, samples: [], last: {}, t_sim: null, started_at: null });
  let current = blank(), previous = null, paused = false, events = [], next = 0, clock = 0, mark = 0, wall = null, count = 0, turn = 0, failed = false;

  async function run(id) {
    if (!cache[id]) {
      const r = await realFetch(`data/${id}.jsonl`);
      if (!r.ok) throw Error(r.status);
      cache[id] = (await r.text()).split("\n").filter(Boolean).map(JSON.parse);
    }
    return cache[id];
  }
  function add(s, e) {
    if (e.kind === "start") { s.samples = []; s.last = {}; s.params = e.data; s.started_at = Date.now() / 1000; }
    else if (e.kind === "sample") { s.samples.push({ t_sim: e.t_sim, data: e.data }); s.last = e.data; }
    else s.last = e.data;
    s.session = e.session; s.scenario = e.scenario; s.t_sim = e.t_sim;
  }
  function advance() {
    const now = performance.now();
    if (!paused) clock += (now - mark) / 1000;
    mark = now;
    while (next < events.length && events[next].t_sim - events[0].t_sim <= clock) { add(current, events[next++]); count++; wall = Date.now() / 1000; }
  }
  async function choose(id) {
    const mine = ++turn;
    let main, other;
    try { main = await run(id); other = PARTNER[id] ? await run(PARTNER[id]) : null; } catch (e) { failed = true; return; }
    if (mine !== turn) return;
    failed = false;
    if (other) { previous = blank(); other.forEach(e => add(previous, e)); }
    else if (current.samples.length) previous = current;
    current = blank(); events = main; next = 0; clock = 0; mark = performance.now(); paused = false; advance();
  }
  const two = n => String(n).padStart(2, "0");
  function state() {
    advance();
    const d = new Date();
    return { mode: "replay", paused, failed, last_wall: wall, stats: { accepted: count, refused: 0 }, current, previous,
      wall_clock: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`,
      control: { online: true, state: "replay", scenario: current.scenario, wanted: null } };
  }
  window.fetch = async (url, options) => {
    const u = String(url);
    if (!u.startsWith("/api/")) return realFetch(url, options);
    if (u === "/api/pause") { advance(); paused = !paused; }
    else if (u.startsWith("/api/run/") && CASES.includes(u.slice(9))) await choose(u.slice(9));
    const s = state();
    return { ok: true, json: async () => s };
  };
})();
