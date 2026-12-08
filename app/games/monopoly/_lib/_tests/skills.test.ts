import { test } from "node:test";
import assert from "node:assert/strict";
import type { Player, TileData } from "@/types/game.types";
import {
  ALL_SKILLS,
  bailFor,
  bankPrice,
  botPickSkill,
  buyoutPrice,
  jailTurnsFor,
  ownerRentMul,
  rentToPay,
  rollSkillOptions,
  salaryFor,
  skillDue,
  turnIncome,
  type SkillId,
} from "../skills";

const P = (skills: SkillId[] = [], turns = 0) =>
  ({ id: 0, skills, turns }) as unknown as Player;
const T = (isFestival = false) => ({ isFestival }) as unknown as TileData;

test("mốc chọn kỹ năng: lượt 0, 10, 20 — mỗi mốc một lần, tối đa 3", () => {
  assert.equal(skillDue(P([], 0)), true);
  assert.equal(skillDue(P(["landlord"], 0)), false);
  assert.equal(skillDue(P(["landlord"], 9)), false);
  assert.equal(skillDue(P(["landlord"], 10)), true);
  assert.equal(skillDue(P(["landlord", "shield"], 15)), false);
  assert.equal(skillDue(P(["landlord", "shield"], 20)), true);
  assert.equal(skillDue(P(["landlord", "shield", "salary"], 40)), false);
  // bị lỡ mốc (vd. vào ván giữa chừng) thì bù ở lượt kế
  assert.equal(skillDue(P([], 12)), true);
});

test("3 lựa chọn khác nhau, không trùng kỹ năng đã có", () => {
  for (let k = 0; k < 200; k++) {
    const owned: SkillId[] = ALL_SKILLS.slice(0, k % 4);
    const opts = rollSkillOptions(owned);
    assert.equal(opts.length, 3);
    assert.equal(new Set(opts).size, 3);
    for (const o of opts) assert.ok(!owned.includes(o));
  }
});

test("bot chọn kỹ năng thuộc danh sách; mức thường ưu tiên kỹ năng thu tiền", () => {
  assert.equal(botPickSkill(["taxfree", "landlord", "escape"]), "landlord");
  const pick = botPickSkill(["taxfree", "escape", "shield"], "easy", () => 0.99);
  assert.ok(["taxfree", "escape", "shield"].includes(pick));
});

test("hiệu ứng tiền: thuê, lương, giá mua, tù, thần tài", () => {
  assert.equal(ownerRentMul(P(), T()), 1);
  assert.equal(ownerRentMul(P(["landlord"]), T()), 1.25);
  // lễ hội ×2 có sẵn -> Đại Lễ Hội ×1.5 nữa = ×3
  assert.equal(ownerRentMul(P(["festival"]), T(true)), 1.5);
  assert.equal(ownerRentMul(P(["festival"]), T(false)), 1);
  assert.equal(rentToPay(1000, P(["shield"])), 700);
  assert.equal(rentToPay(1000, P()), 1000);
  assert.equal(salaryFor(P(["salary"]), 1000), 1500);
  assert.equal(bankPrice(P(["architect"]), 2000), 1700);
  assert.equal(bankPrice(P(), 2000), 2000);
  assert.equal(buyoutPrice(P(["takeover"]), 2000), 1500);
  assert.equal(jailTurnsFor(P(["escape"])), 1);
  assert.equal(jailTurnsFor(P()), 2);
  assert.equal(bailFor(P(["escape"]), 500), 250);
  assert.equal(turnIncome(P(["fortune"]), 1), 150);
  assert.equal(turnIncome(P(["fortune"]), 2), 300);
  assert.equal(turnIncome(P(), 2), 0);
});
