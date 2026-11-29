"use client";

/** Bật / tắt nhạc nền, giọng rao, hiệu ứng (lưu trên trình duyệt) */
import { useState } from "react";
import { Mic, MicOff, Music, Music2, Volume2, VolumeX } from "lucide-react";
import { ltAudio } from "../_lib/audio";

export default function AudioControls() {
  const [p, setP] = useState(() => ({ ...ltAudio.prefs }));
  const toggle = (k: "music" | "voice" | "sfx") => {
    ltAudio.unlock();
    ltAudio.set(k, !p[k]);
    setP({ ...ltAudio.prefs });
  };
  const btn = (k: "music" | "voice" | "sfx", on: React.ReactNode, off: React.ReactNode, label: string) => (
    <button
      type="button"
      onClick={() => toggle(k)}
      title={`${p[k] ? "Tắt" : "Bật"} ${label}`}
      aria-label={`${p[k] ? "Tắt" : "Bật"} ${label}`}
      aria-pressed={p[k]}
      className={`flex h-9 w-9 items-center justify-center rounded-xl border bg-white/5 hover:bg-white/10 ${p[k] ? "border-[#ffcf3f]/50 text-[#ffcf3f]" : "border-white/15 text-white/45"}`}
    >
      {p[k] ? on : off}
    </button>
  );
  return (
    <div className="flex items-center gap-1">
      {btn("music", <Music className="h-4 w-4" />, <Music2 className="h-4 w-4 opacity-60" />, "nhạc nền")}
      {btn("voice", <Mic className="h-4 w-4" />, <MicOff className="h-4 w-4" />, "giọng rao")}
      {btn("sfx", <Volume2 className="h-4 w-4" />, <VolumeX className="h-4 w-4" />, "hiệu ứng")}
    </div>
  );
}
