/** Cờ cá ngựa (2 xúc xắc): bàn 56 ô, ra quân, đôi thêm lượt, dùng từng mặt, cản, đá ngựa, cửa chuồng, lên bậc, thắng; máy đánh hết ván */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DICE_ZONES, gateOf, HOME, HOME_CELLS, legalMoves, move, newGame, pathOf, roll, rollPair, STABLE, startOf, TRACK, TRACK_CELLS, type CGState } from "../_lib/game";
import { botMove, type CGBotLevel } from "../_lib/bot";

let seed = 5;
const rng = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
const ok = (r: ReturnType<typeof roll>): CGState => {
  assert.ok(r.ok, r.ok ? "" : r.error);
  return (r as { state: CGState }).state;
};
const err = (r: ReturnType<typeof roll>) => (r.ok ? "ok" : r.error);

test("bàn: 56 ô liền nhau (mỗi bước đi sang ô kề), không trùng, không đè đường về đích", () => {
  assert.equal(TRACK_CELLS.length, 56);
  assert.equal(new Set(TRACK_CELLS.map((c) => c.join())).size, 56);
  for (let i = 0; i < 56; i++) {
    const [a, b] = [TRACK_CELLS[i], TRACK_CELLS[(i + 1) % 56]];
    assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1, `ô ${i} → ${i + 1}`);
  }
  const home = new Set(HOME_CELLS.flat().map((c) => c.join()));
  assert.equal(home.size, 24);
  for (const c of TRACK_CELLS) assert.ok(!home.has(c.join()));
  // cửa chuồng của mỗi màu kề bậc 1
  for (let c = 0; c < 4; c++) {
    const g = TRACK_CELLS[gateOf(c)];
    const h1 = HOME_CELLS[c][0];
    assert.equal(Math.abs(g[0] - h1[0]) + Math.abs(g[1] - h1[1]), 1);
  }
});

test("2 xúc xắc: ra quân bằng mặt 6 (hoặc 1), dùng từng mặt một, đôi được lắc thêm, không có nước thì mất lượt", () => {
  let s = newGame(2, { oneOrSix: false });
  assert.deepEqual(s.colors, [0, 2]);
  s = ok(roll(s, 0, rng, null, [3, 4]));
  assert.equal(s.phase, "roll");
  assert.equal(s.turn, 1, "không có nước đi -> sang người kế");
  s = ok(roll(s, 1, rng, null, [1, 2]));
  assert.equal(s.turn, 0, "tắt luật 1: mặt 1 không ra quân");
  // mặt 6 ra quân, rồi dùng tiếp mặt 2 cho chính ngựa đó
  s = ok(roll(s, 0, rng, null, [6, 2]));
  assert.equal(s.phase, "move");
  assert.deepEqual(
    s.moves.map((m) => m.die),
    [6],
  );
  assert.equal(err(roll(s, 0, rng)), "MUST_MOVE");
  s = ok(move(s, 0, s.moves[0].horse, 6));
  assert.equal(s.phase, "move", "còn mặt 2");
  assert.deepEqual(s.left, [2]);
  const h = s.moves[0].horse;
  s = ok(move(s, 0, h, 2));
  assert.equal(s.horses[0][h], startOf(0) + 2);
  assert.equal(s.turn, 1, "không phải đôi: sang người kế");
  // đôi: dùng hết 2 mặt rồi lắc tiếp
  let t = newGame(2, { oneOrSix: true });
  t = ok(roll(t, 0, rng, null, [6, 6]));
  t = ok(move(t, 0, t.moves[0].horse, 6));
  t = ok(move(t, 0, t.moves.find((m) => t.horses[0][m.horse] === STABLE)?.horse ?? t.moves[0].horse, 6));
  assert.equal(t.turn, 0);
  assert.equal(t.phase, "roll");
  assert.ok(t.events.some((e) => e.kind === "again"));
  // đôi mà không đi được: vẫn được lắc lại
  let u = newGame(2, { oneOrSix: false });
  u = ok(roll(u, 0, rng, null, [3, 3]));
  assert.equal(u.turn, 0);
});

test("thanh lực: chọn vùng thì ~50% ra tổng trong vùng; không chọn thì 2 xúc xắc công bằng", () => {
  for (let z = 0; z < 4; z++) {
    let hit = 0;
    for (let k = 0; k < 4000; k++) {
      const [a, b] = rollPair(z, rng);
      assert.ok(a >= 1 && a <= 6 && b >= 1 && b <= 6);
      if (DICE_ZONES[z].includes(a + b)) hit++;
    }
    assert.ok(hit / 4000 > 0.44 && hit / 4000 < 0.56, `vùng ${z}: ${hit / 4000}`);
  }
  let sevens = 0;
  for (let k = 0; k < 6000; k++) {
    const [a, b] = rollPair(null, rng);
    if (a + b === 7) sevens++;
  }
  assert.ok(Math.abs(sevens / 6000 - 1 / 6) < 0.03);
});

test("cản: không nhảy qua quân; đá ngựa đối thủ về chuồng; không đứng chồng ngựa nhà", () => {
  let s = newGame(2, { oneOrSix: true });
  // ngựa đỏ ở ô 3, ngựa vàng ở ô 5
  s.horses[0][0] = 3;
  s.horses[1][0] = 5;
  assert.equal(legalMoves(s, 0, 4).length, 0, "nhảy qua ô 5 bị cản");
  const kick = legalMoves(s, 0, 2);
  assert.equal(kick.length, 1);
  assert.deepEqual(kick[0].kick, { seat: 1, horse: 0 });
  s = ok(roll(s, 0, rng, null, [2, 4]));
  s = ok(move(s, 0, 0, 2));
  assert.equal(s.horses[0][0], 5);
  assert.equal(s.horses[1][0], STABLE);
  assert.ok(s.events.some((e) => e.kind === "kick"));
  // ngựa nhà chặn
  const t = newGame(2);
  t.horses[0] = [3, 5, STABLE, STABLE];
  assert.deepEqual(
    legalMoves(t, 0, 2).map((m) => m.horse),
    [1],
  );
});

test("cửa chuồng: phải dừng đúng; lên bậc k khi lắc k; trong chuồng chỉ lên bậc kế khi lắc đúng số", () => {
  const s = newGame(2);
  const gate = gateOf(0);
  s.horses[0] = [gate - 2, STABLE, STABLE, STABLE];
  assert.equal(legalMoves(s, 0, 3).length, 0, "vượt cửa chuồng");
  assert.equal(legalMoves(s, 0, 2)[0].to, gate);
  s.horses[0][0] = gate;
  assert.equal(legalMoves(s, 0, 4)[0].to, HOME + 4);
  s.horses[0] = [gate, HOME + 2, STABLE, STABLE];
  assert.equal(
    legalMoves(s, 0, 4).filter((m) => m.horse === 0).length,
    0,
    "bậc 2 đang có ngựa: không lên bậc 4 được",
  );
  assert.equal(legalMoves(s, 0, 1)[0].to, HOME + 1);
  assert.deepEqual(
    legalMoves(s, 0, 3).map((m) => [m.horse, m.to]),
    [[1, HOME + 3]],
  );
  assert.equal(
    legalMoves(s, 0, 4).filter((m) => m.horse === 1).length,
    0,
  );
  // thắng: 4 ngựa ở bậc 3,4,5,6
  let w = newGame(2);
  w.horses[0] = [HOME + 6, HOME + 5, HOME + 4, HOME + 2];
  w = ok(roll(w, 0, rng, null, [3, 1]));
  w = ok(move(w, 0, 3, 3));
  assert.equal(w.phase, "over");
  assert.equal(w.winner, 0);
});

test("đường đi để vẽ hoạt cảnh: từng ô một, kể cả qua góc và lên chuồng", () => {
  assert.deepEqual(pathOf(0, STABLE, startOf(0)), [TRACK_CELLS[0]]);
  assert.equal(pathOf(1, startOf(1) + 10, startOf(1) + 13).length, 3);
  const g = gateOf(2);
  assert.deepEqual(pathOf(2, g, HOME + 3), HOME_CELLS[2].slice(0, 3));
  assert.equal(pathOf(3, (startOf(3) + 54) % TRACK, gateOf(3)).length, 1);
});

test("máy đánh hết 300 ván (2–4 người) không lỗi, luôn có người thắng", () => {
  const levels: CGBotLevel[] = ["easy", "normal", "hard"];
  const wins = [0, 0, 0];
  for (let g = 0; g < 300; g++) {
    const n = 2 + (g % 3);
    let s = newGame(n, { oneOrSix: g % 2 === 0 }, g % n);
    let steps = 0;
    while (s.phase !== "over") {
      const seat = s.turn;
      if (s.phase === "roll") s = ok(roll(s, seat, rng, Math.floor(rng() * 4)));
      else {
        const m = botMove(s, seat, levels[(seat + g) % 3], rng);
        s = ok(move(s, seat, m.horse, m.die));
      }
      assert.ok(++steps < 20000, `ván ${g} không kết thúc`);
      // không hai ngựa cùng ô đường chung
      const cells = s.horses.flat().filter((p) => p >= 0 && p < TRACK);
      assert.equal(new Set(cells).size, cells.length);
    }
    wins[(s.winner! + g) % 3] += 1;
  }
  // máy khó thắng nhiều hơn máy dễ
  assert.ok(wins[2] > wins[0], `dễ ${wins[0]} · vừa ${wins[1]} · khó ${wins[2]}`);
});
