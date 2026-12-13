"use client";

import { useState } from "react";
import Link from "next/link";
import { Bot, Play } from "lucide-react";
import type { PartyGameConfig, SettingsFieldsProps } from "../../_shared/party/config";
import { glass, THEMES } from "../../_shared/party/theme";
import { Choice, Field, Toggle } from "../../_shared/party/ui";
import { TRACK_IDS, TRACKS, type TrackId } from "../_lib/tracks";

export const RC_LAPS = [2, 3, 5] as const;
export const RC_SKILLS = ["de", "vua", "kho"] as const;
export type RCSkill = (typeof RC_SKILLS)[number];
export const SKILL_LABEL: Record<RCSkill, string> = { de: "Dễ", vua: "Vừa", kho: "Khó" };
/** hệ số tốc độ tối đa của xe máy theo độ khó */
export const SKILL_FACTOR: Record<RCSkill, number> = { de: 0.84, vua: 0.93, kho: 1 };
const theme = THEMES.duaxe;

function TrackPicker({ value, onChange, disabled }: { value: TrackId; onChange: (t: TrackId) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Chọn đường đua">
      {TRACK_IDS.map((id) => {
        const t = TRACKS[id];
        const on = id === value;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(id)}
            className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-center transition disabled:cursor-default"
            style={{ background: on ? `${theme.accent}26` : "rgba(255,255,255,.05)", borderColor: on ? theme.accent : "rgba(255,255,255,.12)", opacity: disabled && !on ? 0.55 : 1 }}
          >
            <span className="text-3xl" aria-hidden>
              {t.emoji}
            </span>
            <span className="text-sm font-extrabold">{t.name}</span>
          </button>
        );
      })}
    </div>
  );
}

function SettingsFields({ value, onChange, disabled }: SettingsFieldsProps) {
  const track = (value.track as TrackId) ?? "ban";
  return (
    <div className="space-y-4">
      <Field label="Đường đua" hint={TRACKS[track]?.desc}>
        <TrackPicker value={track} onChange={(t) => onChange({ track: t })} disabled={disabled} />
      </Field>
      <Field label="Số vòng">
        <Choice options={RC_LAPS} value={Number(value.laps ?? 3) as (typeof RC_LAPS)[number]} onChange={(v) => onChange({ laps: v })} disabled={disabled} theme={theme} render={(v) => `${v} vòng`} />
      </Field>
      <Toggle checked={value.bots !== false} onChange={(v) => onChange({ bots: v })} disabled={disabled} theme={theme}>
        Thêm xe máy cho đủ 4 xe
      </Toggle>
      {value.bots !== false && (
        <Field label="Độ khó xe máy">
          <Choice options={RC_SKILLS} value={(value.skill as RCSkill) ?? "vua"} onChange={(v) => onChange({ skill: v })} disabled={disabled} theme={theme} render={(v) => SKILL_LABEL[v]} />
        </Field>
      )}
      <Toggle checked={value.items !== false} onChange={(v) => onChange({ items: v })} disabled={disabled} theme={theme}>
        Hộp quà vật phẩm (turbo, vũng dầu, bóng nước, khiên)
      </Toggle>
    </div>
  );
}

/** Khối "Chơi với máy" trên sảnh */
function SoloBlock() {
  const [track, setTrack] = useState<TrackId>("ban");
  const [laps, setLaps] = useState<(typeof RC_LAPS)[number]>(3);
  const [skill, setSkill] = useState<RCSkill>("vua");
  return (
    <section className={`${glass} space-y-4 p-4 sm:p-5`}>
      <h2 className="flex items-center gap-2 text-xl font-extrabold">
        <Bot className="h-5 w-5" style={{ color: theme.accent2 }} /> Đua với máy
      </h2>
      <TrackPicker value={track} onChange={setTrack} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Số vòng">
          <Choice options={RC_LAPS} value={laps} onChange={setLaps} theme={theme} />
        </Field>
        <Field label="Độ khó">
          <Choice options={RC_SKILLS} value={skill} onChange={setSkill} theme={theme} render={(v) => SKILL_LABEL[v]} />
        </Field>
      </div>
      <Link
        href={`/games/duaxe/solo?track=${track}&laps=${laps}&skill=${skill}`}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold transition hover:brightness-110"
        style={{ background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`, color: theme.onAccent }}
      >
        <Play className="h-5 w-5" /> Vào đường đua
      </Link>
    </section>
  );
}

export const DUAXE: PartyGameConfig = {
  game: "duaxe",
  prefix: "rc",
  path: "/games/duaxe",
  title: "Đua Xe Đồ Chơi 3D",
  kicker: "Đua xe 3D · 1–4 người · có xe máy",
  description: "Xe đồ chơi tí hon phóng vèo vèo trên mặt bàn học, quanh chân sô-pha và giữa nồi niêu trong bếp. Drift để tích tăng tốc, nhặt hộp quà lấy turbo, vũng dầu, bóng nước và khiên bong bóng.",
  emoji: "🏎️",
  theme,
  minPlayers: 1,
  maxPlayers: 4,
  defaults: { track: "ban", laps: 3, bots: true, skill: "vua", items: true },
  SettingsFields,
  summary: (s) => `${TRACKS[s.track as TrackId]?.name ?? ""} · ${s.laps} vòng${s.bots !== false ? ` · xe máy ${SKILL_LABEL[(s.skill as RCSkill) ?? "vua"]}` : ""}${s.items === false ? " · không vật phẩm" : ""}`,
  startLabel: "🏁 Vào vạch xuất phát!",
  Extra: SoloBlock,
  rules: [
    { icon: "🎮", text: <>Máy tính: <b>W/↑</b> ga, <b>S/↓</b> phanh, <b>A D / ← →</b> lái, giữ <b>Space</b> để drift, <b>E</b> dùng vật phẩm. Điện thoại: xe tự chạy ga, có nút lái, phanh, drift; chạm ô vật phẩm trên cùng để dùng.</> },
    { icon: "💨", text: <>Giữ drift khi vào cua, lái ngược nhẹ để giữ hướng — tia lửa chuyển xanh → vàng → cam, nhả ra là được tăng tốc.</> },
    { icon: "🎁", text: <>Hộp quà: 🚀 turbo, 🛢️ vũng dầu thả phía sau, 🎈 bóng nước ném về trước, 🫧 khiên đỡ một đòn. Xe tụt hạng dễ nhận turbo hơn.</> },
    { icon: "🧱", text: <>Đâm tường khối đồ chơi bị chậm lại; đi ra mép đường gồ ghề cũng chậm.</> },
    { icon: "🏁", text: <>Chạy đủ số vòng để về đích. Người về đầu tiên xong 30 giây là chốt kết quả.</> },
    { icon: "🎨", text: <>Đồ hoạ: xe tải đồ chơi & khói của <a href="https://kenney.nl" target="_blank" rel="noreferrer" className="underline">Kenney</a>, kết cấu mặt đường / nền và ánh sáng của <a href="https://polyhaven.com" target="_blank" rel="noreferrer" className="underline">Poly Haven</a> (đều CC0).</> },
  ],
};

export function skillFactor(s: unknown) {
  return SKILL_FACTOR[(s as RCSkill) in SKILL_FACTOR ? (s as RCSkill) : "vua"];
}
