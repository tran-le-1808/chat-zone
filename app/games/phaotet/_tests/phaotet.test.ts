/** Pháo Tết: bộ bài, chia bài, Can, Né / Đùn cộng dồn, gỡ & giấu pháo, các bộ, ẩn thông tin, máy đánh hết ván */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CARDS, classify, deal, draw, give, hide, kindOf, KINDS, pickDiscard, playCan, playCards, resolve, TOTAL_CARDS, viewOf, type Kind, type PTState } from "../_lib/game";
import { botStep, botWantsCan, timeoutStep, type PTBotLevel } from "../_lib/bot";

/** id các lá theo loại, lấy dần */
function pool() {
  const by = new Map<Kind, number[]>(KINDS.map((k) => [k, CARDS.map((c, i) => (c === k ? i : -1)).filter((i) => i >= 0)]));
  return (k: Kind) => {
    const id = by.get(k)!.shift();
    if (id === undefined) throw new Error(`hết lá ${k}`);
    return id;
  };
}

/** Ván dựng sẵn: pile liệt kê từ TRÊN xuống */
function fixed(hands: Kind[][], pileTopDown: Kind[], extra: Partial<PTState> = {}): PTState {
  const take = pool();
  const h = hands.map((x) => x.map(take));
  const pile = pileTopDown.map(take).reverse();
  return {
    n: hands.length,
    hands: h,
    pile,
    discard: [],
    box: [],
    alive: hands.map(() => true),
    turn: 0,
    turns: 1,
    phase: "play",
    pending: null,
    ask: null,
    known: hands.map(() => []),
    winner: null,
    events: [],
    evId: 0,
    reactId: 0,
    ...extra,
  };
}

const ok = (r: ReturnType<typeof draw>): PTState => {
  assert.ok(r.ok, r.ok ? "" : r.error);
  return (r as { state: PTState }).state;
};
const err = (r: ReturnType<typeof draw>) => (r.ok ? "ok" : r.error);
const cardsOf = (s: PTState, seat: number, k: Kind) => s.hands[seat].filter((c) => kindOf(c) === k);

test("bộ 53 lá; chia 2–5 người: 7 lá, mỗi người 1 Cắt Ngòi, chồng bốc có (n−1) pháo", () => {
  assert.equal(TOTAL_CARDS, 53);
  for (let n = 2; n <= 5; n++) {
    const s = deal(n);
    assert.ok(s.hands.every((h) => h.length === 7));
    assert.ok(s.hands.every((h) => h.filter((c) => kindOf(c) === "ngoi").length >= 1));
    assert.ok(s.hands.every((h) => !h.some((c) => kindOf(c) === "phao")));
    assert.equal(s.pile.filter((c) => kindOf(c) === "phao").length, n - 1);
    const extraNgoi = s.pile.filter((c) => kindOf(c) === "ngoi").length;
    assert.equal(extraNgoi, n <= 3 ? 2 : 6 - n);
    assert.equal(s.hands.flat().length + s.pile.length + s.box.length, 53);
  }
  assert.throws(() => deal(1));
  assert.throws(() => deal(6));
});

test("phân loại lá đánh: lá chức năng, đôi, ba, bộ năm; không đánh Pháo / Cắt Ngòi / Can lẻ", () => {
  const t = pool();
  assert.equal(classify([t("ne")]), "ne");
  assert.equal(classify([t("ngoi")]), null);
  assert.equal(classify([t("can")]), null);
  assert.equal(classify([t("mut")]), null);
  assert.equal(classify([t("mut"), t("mut")]), "pair");
  assert.equal(classify([t("ne"), t("ne")]), "pair");
  assert.equal(classify([t("hoamai"), t("hoamai"), t("hoamai")]), "triple");
  const u = pool();
  assert.equal(classify([u("banhchung"), u("mut"), u("duahau"), u("hoamai"), u("caudoi")]), "five");
  assert.equal(classify([u("banhchung"), u("mut"), u("duahau"), u("caudoi"), u("boi")]), null);
  assert.equal(classify([u("mut"), u("duahau")]), null);
  const c = u("caudoi");
  assert.equal(classify([c, c]), null);
});

test("Can đảo qua lại; chỉ thực hiện khi hết thời gian can", () => {
  let s = fixed([["ne", "mut"], ["can", "mut"], ["can", "duahau"]], ["mut", "mut", "phao"], { n: 3 });
  s = ok(playCards(s, 0, cardsOf(s, 0, "ne")));
  assert.equal(s.phase, "react");
  const r0 = s.reactId;
  s = ok(playCan(s, 1));
  assert.equal(s.pending!.cancelled, true);
  assert.ok(s.reactId > r0);
  assert.equal(err(playCan(s, 1)), "NO_CAN");
  s = ok(playCan(s, 2));
  assert.equal(s.pending!.cancelled, false);
  assert.equal(err(draw(s, 0)), "WRONG_PHASE");
  s = ok(resolve(s));
  // Né có hiệu lực: sang ghế 1, không bốc
  assert.equal(s.turn, 1);
  assert.equal(s.hands[0].length, 1);
  // bị can thì không có tác dụng
  let t = fixed([["xao", "boi"], ["can"]], ["mut", "phao", "duahau"]);
  t = ok(playCards(t, 0, cardsOf(t, 0, "boi")));
  t = ok(playCan(t, 1));
  t = ok(resolve(t));
  assert.equal(t.turn, 0);
  assert.deepEqual(t.known[0], []);
  assert.equal(t.events.at(-1)!.kind, "nullified");
});

test("Né trừ 1 lượt; Đùn cộng dồn: 1 lượt → người kế 2, đang 2 lượt → người kế 3", () => {
  let s = fixed([["dun", "ne"], ["dun", "ne"], ["mut"]], ["mut", "mut", "mut", "duahau", "phao", "phao"]);
  s = ok(resolve(ok(playCards(s, 0, cardsOf(s, 0, "dun")))));
  assert.equal(s.turn, 1);
  assert.equal(s.turns, 2);
  s = ok(resolve(ok(playCards(s, 1, cardsOf(s, 1, "ne")))));
  assert.equal(s.turn, 1);
  assert.equal(s.turns, 1);
  s = ok(resolve(ok(playCards(s, 1, cardsOf(s, 1, "dun")))));
  assert.equal(s.turn, 2);
  assert.equal(s.turns, 2);
  s = ok(draw(s, 2));
  assert.equal(s.turn, 2);
  s = ok(draw(s, 2));
  assert.equal(s.turn, 0);
  // đang phải đi 2 lượt mà Đùn tiếp: người kế 3 lượt
  let t = fixed([["dun"], ["mut"]], ["mut", "phao"], { turns: 2 });
  t = ok(resolve(ok(playCards(t, 0, cardsOf(t, 0, "dun")))));
  assert.equal(t.turn, 1);
  assert.equal(t.turns, 3);
});

test("bốc trúng pháo: có Cắt Ngòi thì gỡ và giấu đúng vị trí; ghế giấu nhớ chỗ", () => {
  let s = fixed([["ngoi", "mut"], ["duahau"]], ["phao", "mut", "mut", "duahau"]);
  s = ok(draw(s, 0));
  assert.equal(s.phase, "ask");
  assert.equal(s.ask!.kind, "hide");
  assert.equal(cardsOf(s, 0, "ngoi").length, 0);
  assert.equal(err(hide(s, 0, 4)), "BAD_DEPTH");
  assert.equal(err(hide(s, 1, 0)), "NOT_YOUR_TURN");
  const bomb = (s.ask as { card: number }).card;
  s = ok(hide(s, 0, 2));
  assert.equal(s.pile[s.pile.length - 1 - 2], bomb);
  assert.equal(s.known[0][2], bomb);
  assert.equal(s.turn, 1);
  // đáy chồng và trên cùng
  let t = fixed([["ngoi"], ["mut"]], ["phao", "mut", "mut"]);
  t = ok(draw(t, 0));
  const b2 = (t.ask as { card: number }).card;
  assert.equal(ok(hide(t, 0, 2)).pile[0], b2);
  assert.equal(ok(hide(t, 0, 0)).pile.at(-1), b2);
});

test("bốc trúng pháo không có Cắt Ngòi: bị loại, bài ra chồng đánh; còn 1 người là thắng", () => {
  let s = fixed([["mut"], ["ngoi"], ["duahau"]], ["phao", "mut", "phao"]);
  s = ok(draw(s, 0));
  assert.equal(s.alive[0], false);
  assert.equal(s.hands[0].length, 0);
  assert.equal(s.turn, 1);
  assert.equal(err(draw(s, 0)), "ELIMINATED");
  s = ok(draw(s, 1));
  s = ok(draw(s, 2));
  assert.equal(s.phase, "over");
  assert.equal(s.winner, 1);
});

test("Lì Xì, đôi, ba, bộ năm", () => {
  // Lì Xì: người bị chọn tự chọn lá
  let s = fixed([["lixi"], ["boi", "mut"]], ["mut", "phao"]);
  assert.equal(err(playCards(s, 0, cardsOf(s, 0, "lixi"))), "NEED_TARGET");
  assert.equal(err(playCards(s, 0, cardsOf(s, 0, "lixi"), { target: 0 })), "BAD_TARGET");
  s = ok(resolve(ok(playCards(s, 0, cardsOf(s, 0, "lixi"), { target: 1 }))));
  assert.deepEqual(s.ask, { kind: "give", seat: 1, to: 0 });
  const boi = cardsOf(s, 1, "boi")[0];
  assert.equal(err(give(s, 0, boi)), "NOT_YOUR_TURN");
  s = ok(give(s, 1, boi));
  assert.ok(s.hands[0].includes(boi));
  // đôi: rút ngẫu nhiên
  let p = fixed([["mut", "mut"], ["ngoi"]], ["duahau", "phao"]);
  p = ok(resolve(ok(playCards(p, 0, cardsOf(p, 0, "mut"), { target: 1 }))));
  assert.equal(cardsOf(p, 0, "ngoi").length, 1);
  assert.equal(p.hands[1].length, 0);
  // ba: gọi tên — có thì lấy, không thì thôi
  let t = fixed([["hoamai", "hoamai", "hoamai", "caudoi", "caudoi", "caudoi"], ["ngoi", "ne"]], ["duahau", "phao"]);
  assert.equal(err(playCards(t, 0, cardsOf(t, 0, "hoamai"), { target: 1 })), "NEED_NAME");
  t = ok(resolve(ok(playCards(t, 0, cardsOf(t, 0, "hoamai"), { target: 1, named: "ngoi" }))));
  assert.equal(cardsOf(t, 0, "ngoi").length, 1);
  t = ok(resolve(ok(playCards(t, 0, cardsOf(t, 0, "caudoi"), { target: 1, named: "dun" }))));
  assert.equal(t.events.at(-1)!.kind, "miss");
  assert.equal(t.hands[1].length, 1);
  // bộ năm: nhặt lá trong chồng đã đánh (không nhặt pháo)
  let f = fixed([["banhchung", "mut", "duahau", "hoamai", "caudoi"], ["mut"]], ["duahau", "phao"]);
  const take = pool();
  f.discard = [CARDS.findIndex((k) => k === "phao"), take("ngoi")].map((x) => x);
  f = ok(resolve(ok(playCards(f, 0, f.hands[0].slice()))));
  assert.equal(f.ask!.kind, "pick");
  assert.equal(err(pickDiscard(f, 0, f.discard[0])), "BAD_CARD");
  const ngoi = f.discard.find((c) => kindOf(c) === "ngoi")!;
  f = ok(pickDiscard(f, 0, ngoi));
  assert.deepEqual(f.hands[0], [ngoi]);
});

test("Bói chỉ người đánh thấy; người khác không thấy lá bốc / rút / giấu", () => {
  let s = fixed([["boi", "mut", "mut"], ["ngoi", "ne"], ["duahau"]], ["mut", "duahau", "phao", "hoamai"]);
  s = ok(resolve(ok(playCards(s, 0, cardsOf(s, 0, "boi")))));
  const peek = s.events.at(-1)!;
  assert.equal(peek.kind, "peek");
  assert.equal(peek.cards!.length, 3);
  assert.equal(viewOf(s, 0).events.at(-1)!.cards!.length, 3);
  assert.equal(viewOf(s, 1).events.at(-1)!.cards, undefined);
  assert.equal(viewOf(s, 0).known.length, 3);
  assert.equal(viewOf(s, 1).known.length, 0);
  s = ok(resolve(ok(playCards(s, 0, cardsOf(s, 0, "mut"), { target: 1 }))));
  const steal = s.events.at(-1)!;
  assert.equal(steal.kind, "steal");
  assert.notEqual(viewOf(s, 0).events.at(-1)!.card, undefined);
  assert.notEqual(viewOf(s, 1).events.at(-1)!.card, undefined);
  assert.equal(viewOf(s, 2).events.at(-1)!.card, undefined);
  s = ok(draw(s, 0));
  assert.equal(viewOf(s, 2).events.at(-1)!.card, undefined);
  // bốc lá trên cùng thì trí nhớ trượt lên
  assert.equal(s.known[0].length, 2);
  const v = viewOf(s, 1);
  assert.deepEqual(v.hand, s.hands[1]);
  assert.ok(!JSON.stringify(v).includes(`"hand":${JSON.stringify(s.hands[0])}`));
});

test("máy: thấy pháo trên cùng thì né; bị nhắm thì Can; giấu pháo cho người kế", () => {
  const s = fixed([["ne", "mut"], ["mut"]], ["phao", "mut"]);
  s.known[0] = [s.pile.at(-1)!];
  const r = botStep(s, 0, "normal");
  assert.ok(r && r.ok && r.state.pending?.kind === "ne");
  let t = fixed([["lixi"], ["can", "ngoi"]], ["mut", "phao"]);
  t = ok(playCards(t, 0, cardsOf(t, 0, "lixi"), { target: 1 }));
  assert.equal(botWantsCan(t, 1, "hard", () => 0), true);
  t = ok(playCan(t, 1));
  assert.equal(botWantsCan(t, 1, "hard", () => 0), false);
  let h = fixed([["ngoi"], ["mut"]], ["phao", "mut", "mut", "mut"]);
  h = ok(draw(h, 0));
  const r2 = botStep(h, 0, "hard", () => 0);
  assert.ok(r2 && r2.ok);
  assert.equal(kindOf(r2.state.pile.at(-1)!), "phao");
});

test("máy đánh hết 400 ván (2–5 người, có Can, hết giờ) không lỗi, không mất / nhân bài", () => {
  let seed = 7;
  const rng = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
  const levels: PTBotLevel[] = ["easy", "normal", "hard"];
  for (let g = 0; g < 400; g++) {
    const n = 2 + (g % 4);
    let s = deal(n, g % n, rng);
    let steps = 0;
    let asked = -1;
    while (s.phase !== "over") {
      if (++steps > 2000) assert.fail(`ván ${g} không kết thúc`);
      if (s.phase === "react") {
        let reacted = false;
        if (asked !== s.reactId) {
          asked = s.reactId;
          for (let i = 0; i < n; i++)
            if (botWantsCan(s, i, levels[i % 3], rng)) {
              s = ok(playCan(s, i));
              reacted = true;
              break;
            }
        }
        if (!reacted) s = ok(resolve(s, rng));
      } else {
        const seat = s.phase === "play" ? s.turn : s.ask!.seat;
        const r = g % 5 === 0 && seat === 0 ? timeoutStep(s, rng) : botStep(s, seat, levels[seat % 3], rng);
        assert.ok(r, `ván ${g}: không có nước đi`);
        s = ok(r!);
      }
      const total = s.hands.flat().length + s.pile.length + s.discard.length + s.box.length + (s.ask?.kind === "hide" ? 1 : 0);
      assert.equal(total, 53, `ván ${g}: không mất / nhân bài`);
      assert.equal(new Set([...s.hands.flat(), ...s.pile, ...s.discard, ...s.box]).size, total - (s.ask?.kind === "hide" ? 1 : 0));
      // lúc đang giấu pháo, chồng bốc có thể tạm hết (pháo đang ở tay người gỡ)
      if (s.phase !== "over" && s.ask?.kind !== "hide") assert.ok(s.pile.length > 0, "chồng bốc không được hết khi còn ≥ 2 người");
    }
    assert.equal(s.alive.filter(Boolean).length, 1);
    assert.equal(s.alive[s.winner!], true);
  }
});
