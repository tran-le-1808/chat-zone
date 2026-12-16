"use client";

import type { PartyGameConfig, SettingsFieldsProps } from "../../_shared/party/config";
import { THEMES } from "../../_shared/party/theme";
import { Choice, Field } from "../../_shared/party/ui";

export const DH_COUNTS = [8, 12, 16] as const;
export const DH_SECONDS = [30, 45, 60] as const;
const theme = THEMES.duoihinh;

function SettingsFields({ value, onChange, disabled }: SettingsFieldsProps) {
  return (
    <div className="space-y-4">
      <Field label="Số câu đố">
        <Choice options={DH_COUNTS} value={Number(value.count ?? 12) as (typeof DH_COUNTS)[number]} onChange={(v) => onChange({ count: v })} disabled={disabled} theme={theme} render={(v) => `${v} câu`} />
      </Field>
      <Field label="Thời gian mỗi câu" hint="Gợi ý chữ cái mở ở 40% và 70% thời gian">
        <Choice options={DH_SECONDS} value={Number(value.seconds ?? 45) as (typeof DH_SECONDS)[number]} onChange={(v) => onChange({ seconds: v })} disabled={disabled} theme={theme} render={(v) => `${v} giây`} />
      </Field>
    </div>
  );
}

export const DUOIHINH: PartyGameConfig = {
  game: "duoihinh",
  prefix: "dh",
  path: "/games/duoihinh",
  title: "Đuổi Hình Bắt Chữ",
  kicker: "Nhìn hình đoán chữ · 2–12 người",
  description: "Cả phòng cùng nhìn một dãy hình rồi gõ đáp án: chơi chữ (🌂 + 🥣 = ô tô), con vật, đời sống, thành ngữ, tục ngữ… Gợi ý chữ cái mở dần, ai bắt được chữ sớm nhất nhiều điểm nhất. Hơn 150 câu đố.",
  emoji: "🖼️",
  theme,
  minPlayers: 2,
  maxPlayers: 12,
  defaults: { count: 12, seconds: 45 },
  SettingsFields,
  summary: (s) => `${s.count} câu · ${s.seconds}s/câu`,
  startLabel: "🖼️ Bắt đầu đoán!",
  rules: [
    { icon: "🖼️", text: <>Ghép <b>nghĩa hoặc âm</b> của các hình để ra một từ hay thành ngữ. Vd. 🌂 cái ô + 🥣 cái tô = <b>ô tô</b>.</> },
    { icon: "⌨️", text: <>Gõ đáp án vào ô đoán, <b>gõ không dấu cũng được</b>. Đoán sai không mất điểm, cứ đoán tiếp.</> },
    { icon: "💡", text: <>Ô chữ cho biết mỗi tiếng dài bao nhiêu chữ. Hết 40% thời gian mở <b>chữ cái đầu</b>, hết 70% mở thêm <b>lời gợi ý</b>.</> },
    { icon: "⚡", text: <>Đúng được <b>300–1000 điểm</b> tuỳ còn bao nhiêu giây. Ba người đúng đầu tiên thưởng thêm 150 / 75 / 30.</> },
    { icon: "🤫", text: <>Đoán gần đúng thì chỉ báo “gần đúng”, không ai thấy chữ của bạn. Chat có chứa đáp án sẽ bị chặn.</> },
  ],
};
