import { test } from "node:test";
import assert from "node:assert/strict";
import { generateInitialBoard } from "../../_components/boardConfig";
import {
  pickQuestion,
  questionById,
  questionsForTile,
  QUIZ_PLACES,
  tileHasQuiz,
} from "../quiz";

const board = generateInitialBoard(1);

test("mọi ô đất trên bàn đều có câu hỏi riêng; ô góc không hỏi", () => {
  for (const t of board) {
    if (t.type === "PROPERTY")
      assert.ok(QUIZ_PLACES.includes(t.name), `thiếu câu hỏi cho ${t.name}`);
    const qs = questionsForTile(t);
    if (["GO", "JAIL", "FESTIVAL", "TRAVEL"].includes(t.type)) {
      assert.equal(tileHasQuiz(t), false);
      assert.equal(qs.length, 0);
    } else assert.ok(qs.length >= 1, `ô ${t.id} (${t.type}) không có câu hỏi`);
  }
});

test("câu hỏi hợp lệ: 3 đáp án khác nhau, đáp án đúng trong khoảng, mã không trùng, gợi ý không lộ đáp án", () => {
  const seen = new Set<string>();
  for (const t of board)
    for (const q of questionsForTile(t)) {
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      assert.equal(q.options.length, 3, q.id);
      assert.equal(new Set(q.options).size, 3, `đáp án trùng ở ${q.id}`);
      assert.ok(q.correct >= 0 && q.correct <= 2, q.id);
      assert.ok(
        q.prompt.length > 10 && q.fact.length > 10 && q.clue.length > 3,
        q.id,
      );
      assert.ok(
        !q.clue.toLowerCase().includes(q.options[q.correct].toLowerCase()),
        `gợi ý lộ đáp án ở ${q.id}`,
      );
      assert.equal(questionById(q.id), q);
    }
  assert.ok(seen.size >= 40);
});

test("không hỏi lặp câu vừa hỏi khi còn câu khác", () => {
  const station = board.find((t) => t.type === "STATION")!;
  const recent: string[] = [];
  for (let i = 0; i < 10; i++) {
    const q = pickQuestion(station, recent)!;
    assert.ok(!recent.includes(q.id));
    recent.push(q.id);
  }
});
