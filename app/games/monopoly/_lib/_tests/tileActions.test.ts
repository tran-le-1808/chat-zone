import { test } from "node:test";
import assert from "node:assert/strict";
import type { TileData } from "@/types/game.types";
import {
  botPickDestroy,
  botPickUpgrade,
  destroyTargets,
  downgrade,
  levelOf,
  upgrade,
  upgradeCost,
  upgradeTargets,
} from "../tileActions";
import { CHANCE_CARDS, FATE_CARDS } from "../../_components/constants";

const T = (
  id: number,
  ownerId: number | undefined,
  houses = 0,
  hasVilla = false,
  type: TileData["type"] = "PROPERTY",
) =>
  ({
    id,
    type,
    ownerId,
    houses,
    hasVilla,
    landPrice: 100,
    house1Price: 200,
    house2Price: 300,
    house3Price: 400,
    villaPrice: 500,
  }) as unknown as TileData;

test("phá nhà: chỉ công trình CÓ NHÀ của đối thủ; hạ đúng 1 cấp", () => {
  const board = [
    T(0, 1, 2),
    T(1, 1, 0),
    T(2, 0, 3),
    T(3, 2, 0, true),
    T(4, 2, 1, false, "STATION"),
  ];
  assert.deepEqual(destroyTargets(board, 0), [0, 3]);
  assert.equal(levelOf(downgrade(board[0])), 1);
  const v = downgrade(board[3]);
  assert.equal(v.hasVilla, false);
  assert.equal(v.houses, 3);
  assert.equal(downgrade(T(9, 1, 0)).houses, 0);
});

test("nâng cấp ở ô Bắt đầu: ô đất của mình chưa có khách sạn; đúng giá từng cấp", () => {
  const board = [T(0, 0, 0), T(1, 0, 3), T(2, 0, 0, true), T(3, 1, 1)];
  assert.deepEqual(upgradeTargets(board, 0), [0, 1]);
  assert.equal(upgradeCost(T(0, 0, 0)), 100);
  assert.equal(upgradeCost(T(0, 0, 1)), 100);
  assert.equal(upgradeCost(T(0, 0, 3)), 500);
  assert.equal(levelOf(upgrade(T(0, 0, 2))), 3);
  const v = upgrade(T(0, 0, 3));
  assert.equal(v.hasVilla, true);
  assert.equal(levelOf(v), 4);
});

test("bot: phá công trình giá trị nhất, tránh chủ có bùa; nâng cấp giữ tiền dự phòng", () => {
  const board = [T(0, 1, 1), T(1, 2, 0, true), T(2, 3, 3)];
  // chủ ô 1 (khách sạn) có bùa -> chọn ô 2 (3 nhà)
  assert.equal(
    botPickDestroy(board, [0, 1, 2], (id) => (id === 2 ? 1 : 0)),
    2,
  );
  assert.equal(
    botPickDestroy(board, [0, 1, 2], () => 0),
    1,
  );
  const mine = [T(0, 0, 0), T(1, 0, 3)];
  assert.equal(botPickUpgrade(mine, [0, 1], 1000, 300, upgradeCost), 1);
  assert.equal(botPickUpgrade(mine, [0, 1], 500, 300, upgradeCost), 0);
  assert.equal(botPickUpgrade(mine, [0, 1], 350, 300, upgradeCost), null);
});

test("mỗi bộ Cơ hội / Khí vận đều có 4 thẻ hành động mới", () => {
  for (const deck of [CHANCE_CARDS, FATE_CARDS])
    for (const e of ["DESTROY_HOUSE", "PROTECT", "HOST_FESTIVAL", "TELEPORT"])
      assert.ok(
        deck.some((c) => c.effect === e),
        e,
      );
});
