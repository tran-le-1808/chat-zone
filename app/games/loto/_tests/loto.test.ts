/** Lô tô: tờ dò, rao số, chờ, kinh đúng / sai, chốt & chia hũ, đọc số, cả ván với máy */
import { test } from "node:test";
import assert from "node:assert/strict";
import { callNext, close, colOf, completeRows, deal, findLine, kinh, makeTicket, PENALTY_CALLS, rowNumbers, viewOf, waitingNumbers, type LTState } from "../_lib/game";
import { callLine, viNumber, viShort } from "../_lib/caller";

let seed = 3;
const rng = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
const ok = (r: ReturnType<typeof callNext>): LTState => {
  assert.ok(r.ok, r.ok ? "" : r.error);
  return (r as { state: LTState }).state;
};

test("tờ dò 9×9: mỗi hàng 5 số, mỗi cột 5 số đúng hàng chục, tăng dần, không trùng", () => {
  for (let k = 0; k < 300; k++) {
    const t = makeTicket(rng);
    assert.equal(t.length, 9);
    const all: number[] = [];
    for (let r = 0; r < 9; r++) {
      assert.equal(t[r].length, 9);
      assert.equal(rowNumbers(t, r).length, 5);
      all.push(...rowNumbers(t, r));
    }
    for (let c = 0; c < 9; c++) {
      const col = t.map((row) => row[c]).filter((x): x is number => x !== null);
      assert.equal(col.length, 5);
      assert.ok(col.every((x) => colOf(x) === c));
      assert.deepEqual(
        col,
        col.slice().sort((a, b) => a - b),
      );
    }
    assert.equal(new Set(all).size, 45);
    assert.ok(all.every((x) => x >= 1 && x <= 90));
  }
  assert.equal(colOf(9), 0);
  assert.equal(colOf(10), 1);
  assert.equal(colOf(89), 8);
  assert.equal(colOf(90), 8);
});

test("rao số không trùng; hàng chờ / hàng đủ", () => {
  let s = deal([1, 2], 10, rng);
  assert.equal(s.tickets[1].length, 2);
  const t = s.tickets[0][0];
  const row = rowNumbers(t, 4);
  // ép túi số: rao 4 số đầu của hàng 4
  s.bag = [...s.bag.filter((x) => !row.includes(x)), ...row.slice().reverse()];
  for (let i = 0; i < 4; i++) s = ok(callNext(s));
  assert.deepEqual(waitingNumbers(t, new Set(s.called)), [row[4]]);
  assert.equal(s.waiting[0], true);
  assert.ok(s.events.some((e) => e.kind === "wait" && e.seat === 0));
  s = ok(callNext(s));
  assert.deepEqual(completeRows(t, new Set(s.called)), [4]);
  assert.deepEqual(findLine(s, 0), { ticket: 0, row: 4 });
  assert.equal(new Set(s.called).size, s.called.length);
});

test("kinh sai bị phạt 3 số; kinh đúng mở chốt, người khác kinh kịp thì chia hũ", () => {
  let s = deal([1, 1, 1], 10, rng);
  const r1 = kinh(s, 1);
  assert.equal(r1.ok, false);
  assert.equal(!r1.ok && r1.error, "NO_LINE");
  s = (r1 as { state: LTState }).state;
  assert.equal(s.blocked[1], PENALTY_CALLS);
  assert.equal(!kinh(s, 1).ok && (kinh(s, 1) as { error: string }).error, "BLOCKED");
  // cho ghế 0 và ghế 2 cùng đủ hàng
  const a = rowNumbers(s.tickets[0][0], 0);
  const b = rowNumbers(s.tickets[2][0], 0);
  const need = [...new Set([...a, ...b])];
  s.bag = [...s.bag.filter((x) => !need.includes(x)), ...need];
  while (!findLine(s, 0) || !findLine(s, 2)) s = ok(callNext(s));
  s = ok(kinh(s, 0));
  assert.equal(s.phase, "closing");
  assert.equal(!callNext(s).ok, true);
  assert.equal(!kinh(s, 0).ok && (kinh(s, 0) as { error: string }).error, "ALREADY");
  s = ok(kinh(s, 2));
  s = ok(close(s));
  assert.equal(s.phase, "over");
  assert.deepEqual(s.payouts, [5, -10, 5]);
  assert.equal(
    s.payouts!.reduce((x, y) => x + y, 0),
    0,
  );
  // người xem thấy tờ của người thắng, không thấy tờ người khác
  const v = viewOf(s, 1);
  assert.ok(v.winTickets["0:0"]);
  assert.ok(v.winTickets["2:0"]);
  assert.equal(v.tickets.length, 1);
});

test("hũ chia lẻ: phần dư cho người kinh trước; nhiều tờ cược nhiều", () => {
  let s = deal([3, 1, 1], 10, rng);
  s.winners = [
    { seat: 1, ticket: 0, row: 0 },
    { seat: 2, ticket: 0, row: 0 },
  ];
  s.phase = "closing";
  s = ok(close(s));
  // hũ 50: chia 25 / 25
  assert.deepEqual(s.payouts, [-30, 15, 15]);
  let t = deal([1, 1, 1], 5, rng);
  t.winners = [
    { seat: 0, ticket: 0, row: 0 },
    { seat: 1, ticket: 0, row: 0 },
  ];
  t.phase = "closing";
  t = ok(close(t));
  // hũ 15: 8 / 7
  assert.deepEqual(t.payouts, [3, 2, -5]);
});

test("đọc số tiếng Việt", () => {
  assert.equal(viNumber(1), "một");
  assert.equal(viNumber(10), "mười");
  assert.equal(viNumber(15), "mười lăm");
  assert.equal(viNumber(21), "hai mươi mốt");
  assert.equal(viNumber(24), "hai mươi tư");
  assert.equal(viNumber(35), "ba mươi lăm");
  assert.equal(viNumber(90), "chín mươi");
  assert.equal(viShort(35), "ba lăm");
  assert.equal(viShort(40), "bốn chục");
  for (let n = 1; n <= 90; n++) assert.ok(callLine(n, rng).text.length > 10);
});

test("cả ván: rao tới khi có người kinh (máy kinh ngay khi đủ), luôn kết thúc trước khi hết 90 số", () => {
  for (let g = 0; g < 200; g++) {
    const n = 2 + (g % 7);
    let s = deal(
      Array.from({ length: n }, (_, i) => 1 + (i % 3)),
      10,
      rng,
    );
    while (s.phase === "playing") {
      s = ok(callNext(s));
      for (let i = 0; i < n; i++) if (s.phase !== "over" && findLine(s, i)) s = ok(kinh(s, i));
    }
    if (s.phase === "closing") s = ok(close(s));
    assert.equal(s.phase, "over");
    assert.ok(s.winners.length >= 1, `ván ${g} không ai thắng`);
    assert.ok(s.called.length < 90);
    assert.equal(
      s.payouts!.reduce((x, y) => x + y, 0),
      0,
    );
  }
});

test("nhịp rao chờ người rao đọc xong: mọi số, mọi tốc độ; có câu chờ thì chờ thêm", async () => {
  const { annotateVoice, nextCallDelay, OPENER_MIN_MS, speechMs, VOICE_LEAD_MS, VOICE_TAIL_MS } = await import("../_lib/pace");
  const { VOICE_MS } = await import("../_lib/voiceClips");
  const { VOICE_LINES } = await import("../_lib/caller");
  const { LT_SPEEDS } = await import("../_lib/game");
  // có đủ giọng thu sẵn cho mọi câu rao
  assert.deepEqual(Object.keys(VOICE_MS).sort(), Object.keys(VOICE_LINES).sort());
  for (const sp of Object.values(LT_SPEEDS)) {
    let s = deal([2, 2, 2], 10, rng);
    while (s.phase === "playing" && s.bag.length) {
      const since = s.evId;
      s = ok(callNext(s));
      const spoken = annotateVoice(s, since, sp.ms, rng);
      const call = s.events.find((e) => e.id > since && e.kind === "call")!;
      assert.equal(call.voice!.at(-1), `num-${call.number}`);
      assert.equal(call.voice!.length, sp.ms >= OPENER_MIN_MS ? 2 : 1);
      const waits = s.events.filter((e) => e.id > since && e.kind === "wait");
      for (const w of waits) assert.match(w.voice![0], /^wait-/);
      assert.ok(spoken >= speechMs(call.voice!) + waits.reduce((a, w) => a + speechMs(w.voice!), 0));
      const delay = nextCallDelay(sp.ms, spoken);
      assert.ok(delay >= sp.ms);
      assert.ok(delay >= VOICE_LEAD_MS + spoken + VOICE_TAIL_MS, "số kế không được rao khi đang đọc");
    }
  }
});
