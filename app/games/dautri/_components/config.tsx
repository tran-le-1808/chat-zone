"use client";

import type { PartyGameConfig, SettingsFieldsProps } from "../../_shared/party/config";
import { THEMES } from "../../_shared/party/theme";
import { Choice, Field } from "../../_shared/party/ui";

export const DT_COUNTS = [10, 15, 20] as const;
export const DT_SECONDS = [10, 15, 20] as const;
const theme = THEMES.dautri;

function SettingsFields({ value, onChange, disabled }: SettingsFieldsProps) {
  return (
    <div className="space-y-4">
      <Field label="Số câu hỏi">
        <Choice options={DT_COUNTS} value={Number(value.count ?? 10) as (typeof DT_COUNTS)[number]} onChange={(v) => onChange({ count: v })} disabled={disabled} theme={theme} render={(v) => `${v} câu`} />
      </Field>
      <Field label="Thời gian mỗi câu">
        <Choice options={DT_SECONDS} value={Number(value.seconds ?? 15) as (typeof DT_SECONDS)[number]} onChange={(v) => onChange({ seconds: v })} disabled={disabled} theme={theme} render={(v) => `${v} giây`} />
      </Field>
    </div>
  );
}

export const DAUTRI: PartyGameConfig = {
  game: "dautri",
  prefix: "dt",
  path: "/games/dautri",
  title: "Đấu Trí Siêu Tốc",
  kicker: "Đố vui tốc độ · 2–12 người",
  description: "Cả phòng cùng trả lời một câu hỏi bốn đáp án trong vài giây. Đúng càng nhanh càng nhiều điểm, đúng liên tiếp được thưởng chuỗi. Khoa học, Việt Nam, địa lý, động vật, đố mẹo… hơn 130 câu hỏi.",
  emoji: "🧠",
  theme,
  minPlayers: 2,
  maxPlayers: 12,
  defaults: { count: 10, seconds: 15 },
  SettingsFields,
  summary: (s) => `${s.count} câu · ${s.seconds}s/câu`,
  startLabel: "🧠 Bắt đầu thi!",
  rules: [
    { icon: "⚡", text: <>Trả lời đúng được <b>600–1000 điểm</b> tuỳ tốc độ. Mỗi câu chỉ chọn một lần, chọn xong không đổi được.</> },
    { icon: "🔥", text: <>Đúng liên tiếp được thưởng chuỗi: +50 điểm mỗi câu, tối đa +200.</> },
    { icon: "✂️", text: <><b>Loại 2</b>: bỏ đi hai đáp án sai. Dùng một lần mỗi ván.</> },
    { icon: "✖️", text: <><b>Nhân đôi</b>: gấp đôi điểm câu này nếu trả lời đúng. Bật trước khi chọn đáp án, dùng một lần mỗi ván.</> },
    { icon: "🏆", text: <>Hết số câu, ai nhiều điểm nhất là vô địch.</> },
  ],
};
