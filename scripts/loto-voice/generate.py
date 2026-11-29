"""
Thu giọng rao lô tô bằng VieNeu-TTS (https://github.com/pnnbao97/VieNeu-TTS, Apache-2.0).

Đọc danh sách câu (JSON {mã: câu}) rồi tạo public/loto/voice/<mã>.mp3 và manifest.json.
Câu nào đã thu với đúng nội dung + giọng thì bỏ qua (chỉ thu lại câu mới / câu đã sửa).

Cài một lần (cần Python >= 3.10, ffmpeg):
    uv venv --python 3.12 .venv-vieneu && VIRTUAL_ENV=.venv-vieneu uv pip install vieneu
Chạy:
    VIENEU_PYTHON=.venv-vieneu/bin/python npm run loto:voice
"""

import argparse
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--lines", required=True, help="JSON {mã: câu}")
    ap.add_argument("--out", default="public/loto/voice")
    ap.add_argument("--voice", default="Kim Thanh", help="giọng có sẵn của VieNeu (xem list_preset_voices)")
    ap.add_argument("--bitrate", default="64k")
    ap.add_argument("--force", action="store_true", help="thu lại tất cả")
    ap.add_argument("--ts", default="app/games/loto/_lib/voiceClips.ts", help="file TS ghi độ dài từng câu (ms)")
    args = ap.parse_args()

    with open(args.lines, encoding="utf-8") as f:
        lines: dict[str, str] = json.load(f)
    os.makedirs(args.out, exist_ok=True)
    manifest_path = os.path.join(args.out, "manifest.json")
    old: dict = {}
    if os.path.exists(manifest_path) and not args.force:
        with open(manifest_path, encoding="utf-8") as f:
            old = json.load(f).get("clips", {})

    def key(text: str) -> str:
        return hashlib.sha1(f"{args.voice}\n{text}".encode()).hexdigest()[:12]

    todo = [
        (cid, text)
        for cid, text in lines.items()
        if old.get(cid, {}).get("hash") != key(text) or not os.path.exists(os.path.join(args.out, f"{cid}.mp3"))
    ]
    print(f"{len(lines)} câu, cần thu {len(todo)} câu, giọng {args.voice}", flush=True)

    clips = {cid: old[cid] for cid in lines if cid in old}
    if todo:
        from vieneu import Vieneu

        tts = Vieneu()
        names = [vid for _, vid in tts.list_preset_voices()]
        if args.voice not in names:
            sys.exit(f"Không có giọng '{args.voice}'. Có: {', '.join(names)}")
        t0 = time.time()
        with tempfile.TemporaryDirectory() as tmp:
            for i, (cid, text) in enumerate(todo, 1):
                wav = os.path.join(tmp, f"{cid}.wav")
                tts.save(tts.infer(text, voice=args.voice), wav)
                mp3 = os.path.join(args.out, f"{cid}.mp3")
                # mono, cắt lặng đầu / cuối, chuẩn hoá âm lượng
                subprocess.run(
                    [
                        "ffmpeg", "-y", "-loglevel", "error", "-i", wav,
                        "-af", "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                        "silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5",
                        "-ac", "1", "-ar", "44100", "-b:a", args.bitrate, mp3,
                    ],
                    check=True,
                )
                clips[cid] = {"file": f"{cid}.mp3", "text": text, "hash": key(text)}
                print(f"[{i}/{len(todo)}] {cid} ({time.time() - t0:.0f}s)", flush=True)

    # bỏ file của câu không còn dùng
    for f in os.listdir(args.out):
        if f.endswith(".mp3") and f[:-4] not in lines:
            os.remove(os.path.join(args.out, f))
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(
            {"engine": "VieNeu-TTS v3 Turbo (Apache-2.0)", "voice": args.voice, "clips": dict(sorted(clips.items()))},
            f,
            ensure_ascii=False,
            indent=1,
        )
    # độ dài từng câu: máy / server dùng để chờ người rao đọc xong mới rao số tiếp
    durations = {}
    for cid, c in sorted(clips.items()):
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", os.path.join(args.out, c["file"])],
            capture_output=True, text=True, check=True,
        ).stdout.strip()
        durations[cid] = int(float(out) * 1000) + 1
    body = ",\n".join(f'  "{cid}": {ms}' for cid, ms in durations.items())
    with open(args.ts, "w", encoding="utf-8") as f:
        f.write(
            "/** TỰ SINH bởi scripts/loto-voice/generate.py — đừng sửa tay. Độ dài (ms) từng câu rao thu sẵn. */\n"
            f"export const VOICE_NAME = {json.dumps(args.voice, ensure_ascii=False)};\n"
            f"export const VOICE_MS: Record<string, number> = {{\n{body},\n}};\n"
        )
    print("xong:", manifest_path, "+", args.ts)


if __name__ == "__main__":
    main()
