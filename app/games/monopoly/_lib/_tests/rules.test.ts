import { test } from "node:test";
import assert from "node:assert/strict";
import type { Player, TileData } from "@/types/game.types";
import {
  MAX_ROUNDS,
  currentRound,
  propertyValue,
  roundsFinished,
  standings,
} from "../rules";

const P = (id: number, money: number, turns: number, isBankrupt = false) =>
  ({ id, money, turns, isBankrupt }) as unknown as Player;
const tile = (ownerId: number | undefined, houses = 0, hasVilla = false) =>
  ({
    ownerId,
    houses,
    hasVilla,
    landPrice: 100,
    house1Price: 200,
    house2Price: 300,
    house3Price: 400,
    villaPrice: 500,
  }) as unknown as TileData;

test("ván tối đa 30 vòng", () => assert.equal(MAX_ROUNDS, 30));

test("vòng hiện tại theo người đi ít lượt nhất còn trong trận", () => {
  assert.equal(currentRound([P(0, 1, 0), P(1, 1, 0)]), 1);
  assert.equal(currentRound([P(0, 1, 5), P(1, 1, 4)]), 5);
  // người phá sản không tính
  assert.equal(currentRound([P(0, 1, 7), P(1, 1, 2, true)]), 8);
  assert.equal(currentRound([P(0, 1, 30), P(1, 1, 30)]), 30);
});

test("kết thúc khi mọi người còn trong trận đều đi đủ 30 lượt", () => {
  assert.equal(roundsFinished([P(0, 1, 30), P(1, 1, 29)]), false);
  assert.equal(roundsFinished([P(0, 1, 30), P(1, 1, 30)]), true);
  assert.equal(
    roundsFinished([P(0, 1, 30), P(1, 1, 3, true), P(2, 1, 31)]),
    true,
  );
  // chỉ còn 1 người: đã thắng do đối thủ phá sản, không phải do hết vòng
  assert.equal(roundsFinished([P(0, 1, 30), P(1, 1, 30, true)]), false);
});

test("xếp hạng: nhiều tiền mặt hơn thắng; bằng tiền thì so bất động sản", () => {
  const board = [tile(1, 3), tile(2), tile(2, 0, true)];
  assert.equal(propertyValue(1, board), 400);
  assert.equal(propertyValue(2, board), 100 + 900);
  const r = standings(
    [P(0, 5000, 30), P(1, 8000, 30), P(2, 8000, 30), P(3, 99999, 30, true)],
    board,
  );
  assert.deepEqual(
    r.map((p) => p.id),
    [2, 1, 0],
  );
});
