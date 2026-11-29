/**
 * Xuất mọi câu rao lô tô (app/games/loto/_lib/caller.ts) ra JSON để generate.py thu giọng.
 * Chạy: node --import ./app/games/pool/_tests/register.mjs scripts/loto-voice/export-lines.mjs > lines.json
 */
import { VOICE_LINES } from "../../app/games/loto/_lib/caller.ts";

process.stdout.write(JSON.stringify(VOICE_LINES, null, 2));
