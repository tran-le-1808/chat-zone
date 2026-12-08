import { test } from "node:test";
import assert from "node:assert/strict";
import { ERAS } from "../_lib/data";
import { MUSIC_SONGS, musicBarLengths } from "../_lib/music";

test("mỗi triều đại có một bản nhạc riêng", () => {
  assert.equal(MUSIC_SONGS, ERAS.length);
});

test("mọi ô nhịp giai điệu đủ 16 nhịp con", () => {
  musicBarLengths().forEach((song, i) =>
    song.forEach((len, b) =>
      assert.equal(len, 16, `bản ${i}, ô nhịp ${b} dài ${len}`),
    ),
  );
});
