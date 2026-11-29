/** Poker: chấm tay bài, vòng cược No-Limit, pot phụ, chia hoà, ẩn bài, máy chơi nhiều ván không mất / sinh chip */
import { test } from "node:test";
import assert from "node:assert/strict";
import { act, bestHand, buildPots, canDeal, eval5, handName, legal, nextButton, score7, shuffled, startHand, viewOf, type PKState } from "../_lib/game";
import { botAction, equity, type PKBotLevel } from "../_lib/bot";

let seed = 11;
const rng = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
const R = "23456789TJQKA";
const S = "scdh";
/** "As Kd 10h" -> id */
const c = (t: string) => {
  const r = t.length === 3 ? 8 : R.indexOf(t[0]);
  return r * 4 + S.indexOf(t[t.length - 1]);
};
const cs = (t: string) => t.split(" ").map(c);
const ok = (r: ReturnType<typeof act>): PKState => {
  assert.ok(r.ok, r.ok ? "" : r.error);
  return (r as { state: PKState }).state;
};
const err = (r: ReturnType<typeof act>) => (r.ok ? "ok" : r.error);

test("chấm tay bài: thứ tự nhóm, sảnh A-2-3-4-5, so kicker, tên tiếng Việt", () => {
  const v = (t: string) => bestHand(cs(t));
  assert.equal(handName(v("As Ks Qs Js 10s 2d 3c")), "Thùng phá sảnh lớn");
  assert.equal(handName(v("5h 4h 3h 2h Ah Kd Kc")), "Thùng phá sảnh tới 5");
  assert.equal(handName(v("9c 9d 9h 9s 2c 3d 4h")), "Tứ quý 9");
  assert.equal(handName(v("Kc Kd Kh 2s 2c 7d 8h")), "Cù lũ K đôi 2");
  assert.equal(handName(v("Ac 9c 7c 4c 2c Kd Kh")), "Thùng tới A");
  assert.equal(handName(v("Ad 2c 3h 4s 5d 9c Jh")), "Sảnh tới 5");
  assert.equal(handName(v("7d 7c 7h As Kd 2c 4h")), "Bộ ba 7");
  assert.equal(handName(v("Jd Jc 4h 4s Ad 2c 9h")), "Hai đôi J và 4");
  assert.equal(handName(v("Qd Qc 4h 7s Ad 2c 9h")), "Đôi Q");
  assert.equal(handName(v("Ad Jc 4h 7s 9d 2c 3h")), "Mậu thầu A");
  // thứ tự: sảnh A-5 thua sảnh 2-6; thùng thắng sảnh; cù lũ thắng thùng
  assert.ok(v("Ad 2c 3h 4s 5d").score < v("2d 3c 4h 5s 6d").score);
  assert.ok(v("2c 5c 7c 9c Jc").score > v("9d 10c Jh Qs Kd").score);
  assert.ok(v("2c 2d 2h 3s 3d").score > v("Ac Kc Qc Jc 9c").score);
  // kicker
  assert.ok(v("Ad Ac Kh 7s 2d").score > v("As Ah Qh 7d 2c").score);
  assert.equal(eval5(cs("Ad Ac Kh 7s 2d")).score, eval5(cs("As Ah Kd 7c 2h")).score);
  assert.equal(bestHand(cs("As Ks Qs Js 10s 2d 3c")).best.length, 5);
});

test("score7 (tính nhanh) cho cùng điểm với bestHand trên 20.000 tay 7 lá ngẫu nhiên", () => {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let k = 0; k < 20000; k++) {
    const seven = shuffled(deck, rng).slice(0, 7);
    assert.equal(score7(seven), bestHand(seven).score, seven.join(","));
  }
  // các trường hợp dễ sai: 2 bộ ba, ba đôi, thùng + sảnh khác chất, sảnh A-5 + đôi
  for (const t of ["Kc Kd Kh 2s 2c 2d 8h", "Jd Jc 4h 4s 9d 9c Ah", "2h 5h 7h 9h Jh 10c 8d", "Ad 2c 3h 4s 5d 5c Kh", "Ah Kh Qh Jh 9h 10d 2c"]) assert.equal(score7(cs(t)), bestHand(cs(t)).score, t);
});

test("mù, thứ tự hành động: nhiều người (UTG đi trước), hai người (nút = mù nhỏ đi trước preflop)", () => {
  let s = startHand([1000, 1000, 1000, 1000], 0, { sb: 10, bb: 20 }, 1, rng);
  assert.equal(s.sbSeat, 1);
  assert.equal(s.bbSeat, 2);
  assert.equal(s.toAct, 3);
  assert.deepEqual(s.bets, [0, 10, 20, 0]);
  assert.ok(s.hole.every((h) => h.length === 2));
  // mọi người theo, mù lớn được quyền xem / tố
  s = ok(act(s, 3, { kind: "call" }));
  s = ok(act(s, 0, { kind: "call" }));
  s = ok(act(s, 1, { kind: "call" }));
  assert.equal(s.toAct, 2);
  assert.equal(s.street, "preflop");
  assert.ok(legal(s)!.canCheck && legal(s)!.raise);
  s = ok(act(s, 2, { kind: "check" }));
  assert.equal(s.street, "flop");
  assert.equal(s.board.length, 3);
  assert.equal(s.toAct, 1, "sau flop: mù nhỏ đi trước");
  // hai người
  let h = startHand([500, 500], 0, { sb: 5, bb: 10 }, 1, rng);
  assert.equal(h.sbSeat, 0);
  assert.equal(h.bbSeat, 1);
  assert.equal(h.toAct, 0);
  h = ok(act(h, 0, { kind: "call" }));
  h = ok(act(h, 1, { kind: "check" }));
  assert.equal(h.street, "flop");
  assert.equal(h.toAct, 1, "hai người: sau flop mù lớn đi trước");
});

test("tố tối thiểu; tất tay thiếu mức tố không mở lại quyền tố", () => {
  let s = startHand([1000, 1000, 130], 0, { sb: 10, bb: 20 }, 1, rng);
  // ghế 0 (UTG khi 3 người: nút là 0 -> mù nhỏ 1, mù lớn 2, ghế 0 đi trước)
  assert.equal(s.toAct, 0);
  assert.equal(err(act(s, 0, { kind: "raise", to: 30 })), "RAISE_TOO_SMALL");
  assert.equal(err(act(s, 0, { kind: "check" })), "CANNOT_CHECK");
  s = ok(act(s, 0, { kind: "raise", to: 100 })); // tố thêm 80
  assert.deepEqual(legal(s)!.raise, { min: 180, max: 1000 });
  s = ok(act(s, 1, { kind: "call" }));
  // ghế 2 tất tay 130 (thêm 30 < 80): không mở lại quyền tố cho ghế 0, 1
  s = ok(act(s, 2, { kind: "raise", to: 130 }));
  assert.equal(s.allIn[2], true);
  assert.equal(s.toAct, 0);
  assert.equal(legal(s)!.raise, null);
  assert.equal(legal(s)!.toCall, 30);
  assert.equal(err(act(s, 0, { kind: "raise", to: 400 })), "CANNOT_RAISE");
  s = ok(act(s, 0, { kind: "call" }));
  s = ok(act(s, 1, { kind: "call" }));
  assert.equal(s.street, "flop");
});

test("pot phụ: 3 người tất tay khác mức; bỏ bài vẫn góp chip; chia hoà chip lẻ", () => {
  const pots = buildPots({ contrib: [50, 200, 200, 120], folded: [false, false, false, true], inHand: [true, true, true, true] });
  assert.deepEqual(pots, [
    { amount: 200, eligible: [0, 1, 2] },
    { amount: 370, eligible: [1, 2] },
  ]);
  // cả bàn tất tay -> chia nốt bài -> lật bài, tổng chip giữ nguyên
  for (let k = 0; k < 50; k++) {
    let s = startHand([100, 300, 600], k % 3, { sb: 5, bb: 10 }, 1, rng);
    while (!s.done) {
      const lg = legal(s)!;
      s = ok(act(s, s.toAct, lg.raise ? { kind: "raise", to: lg.raise.max } : lg.toCall ? { kind: "call" } : { kind: "check" }));
    }
    assert.equal(s.result!.showdown, true);
    assert.equal(s.board.length, 5);
    assert.equal(
      s.stacks.reduce((a, b) => a + b, 0),
      1000,
    );
    assert.equal(
      s.result!.net.reduce((a, b) => a + b, 0),
      0,
    );
    // người góp 100 không thể thắng quá 300
    assert.ok(s.stacks[0] <= 300);
  }
});

test("mọi người bỏ bài: người còn lại ăn pot, không lật bài; bài người khác bị ẩn", () => {
  let s = startHand([1000, 1000, 1000], 0, { sb: 10, bb: 20 }, 1, rng);
  const v = viewOf(s, 0);
  assert.deepEqual(v.hole[0], s.hole[0]);
  assert.equal(v.hole[1], null);
  assert.equal(v.holding[1], true);
  assert.ok(!JSON.stringify(v).includes(JSON.stringify(s.deck)));
  s = ok(act(s, 0, { kind: "fold" }));
  s = ok(act(s, 1, { kind: "fold" }));
  assert.equal(s.done, true);
  assert.equal(s.result!.showdown, false);
  assert.deepEqual(s.stacks, [1000, 990, 1010]);
  assert.equal(viewOf(s, 0).hole[2], null);
});

test("xác suất thắng: AA trước flop ~85% gặp 1 tay, tay đã chắc thắng = 1", () => {
  const aa = equity(cs("As Ad"), [], 1, 2000, rng);
  assert.ok(aa > 0.8 && aa < 0.9, `AA = ${aa}`);
  const nuts = equity(cs("As Ks"), cs("Qs Js 10s 2d 3c"), 3, 200, rng);
  assert.equal(nuts, 1);
});

test("máy chơi 300 ván liền (2–6 người, đổi nút, bị loại): không lỗi, tổng chip không đổi", () => {
  const levels: PKBotLevel[] = ["easy", "normal", "hard"];
  for (let table = 0; table < 6; table++) {
    const n = 2 + (table % 5);
    let stacks = new Array<number>(n).fill(500);
    let dealer = 0;
    for (let hand = 1; hand <= 50 && canDeal(stacks); hand++) {
      let s = startHand(stacks, dealer, { sb: 5, bb: 10 }, hand, rng);
      let steps = 0;
      while (!s.done) {
        const a = botAction(s, s.toAct, levels[s.toAct % 3], rng);
        const r = act(s, s.toAct, a);
        assert.ok(r.ok, `bàn ${table} ván ${hand}: ${!r.ok && r.error} (${JSON.stringify(a)})`);
        s = (r as { state: PKState }).state;
        assert.ok(++steps < 200, "ván không kết thúc");
      }
      assert.equal(
        s.stacks.reduce((a, b) => a + b, 0),
        500 * n,
      );
      assert.ok(s.stacks.every((x) => x >= 0));
      stacks = s.stacks;
      dealer = nextButton(stacks, dealer);
    }
  }
});
