"use client";

import type { PartyGameConfig, SettingsFieldsProps } from "../../_shared/party/config";
import { THEMES } from "../../_shared/party/theme";
import { Choice, Field, Toggle } from "../../_shared/party/ui";

export const KL_CLUE_SECONDS = [20, 30, 45] as const;
export const KL_VOTE_SECONDS = [30, 45, 60] as const;
const theme = THEMES.kelac;

function SettingsFields({ value, onChange, disabled }: SettingsFieldsProps) {
  return (
    <div className="space-y-4">
      <Field label="Thời gian gợi ý mỗi người">
        <Choice options={KL_CLUE_SECONDS} value={Number(value.clueSeconds ?? 30) as (typeof KL_CLUE_SECONDS)[number]} onChange={(v) => onChange({ clueSeconds: v })} disabled={disabled} theme={theme} render={(v) => `${v} giây`} />
      </Field>
      <Field label="Thời gian bỏ phiếu">
        <Choice options={KL_VOTE_SECONDS} value={Number(value.voteSeconds ?? 45) as (typeof KL_VOTE_SECONDS)[number]} onChange={(v) => onChange({ voteSeconds: v })} disabled={disabled} theme={theme} render={(v) => `${v} giây`} />
      </Field>
      <Toggle checked={!!value.blank} onChange={(v) => onChange({ blank: v })} disabled={disabled} theme={theme}>
        Thêm <b>Người Trắng</b> (không có từ) khi có từ 5 người
      </Toggle>
    </div>
  );
}

export const KELAC: PartyGameConfig = {
  game: "kelac",
  prefix: "kl",
  path: "/games/kelac",
  title: "Ai Là Kẻ Lạc?",
  kicker: "Suy luận · 3–10 người · 5 phút một ván",
  description: "Cả làng nhận chung một từ — riêng kẻ lạc nhận một từ na ná (và chẳng hề biết mình lạc!). Lần lượt gợi ý một câu ngắn về từ của mình, rồi bỏ phiếu tìm ra người “nói chuyện hơi lạ”.",
  emoji: "🕵️",
  theme,
  minPlayers: 3,
  maxPlayers: 10,
  defaults: { clueSeconds: 30, voteSeconds: 45, blank: false },
  SettingsFields,
  summary: (s) => `${s.clueSeconds}s gợi ý · ${s.voteSeconds}s bỏ phiếu${s.blank ? " · có Người Trắng" : ""}`,
  startLabel: "🕵️ Chia từ!",
  rules: [
    { icon: "🃏", text: <>Dân làng nhận cùng một từ (vd. <b>Phở</b>), kẻ lạc nhận từ gần giống (vd. <b>Bún bò</b>). Kẻ lạc <b>không biết</b> mình là kẻ lạc!</> },
    { icon: "🗣️", text: <>Lần lượt mỗi người gợi ý một câu ngắn về từ của mình — đừng lộ quá, cũng đừng mơ hồ quá. Không được nói thẳng từ.</> },
    { icon: "🗳️", text: <>Hết lượt gợi ý, cả phòng bỏ phiếu loại một người. Phiếu hoà thì không ai bị loại.</> },
    { icon: "⚪", text: <><b>Người Trắng</b> (tuỳ chọn, từ 5 người): không có từ, biết mình trắng, phải nghe gợi ý mà giả vờ. Người trắng đứng về phe kẻ lạc.</> },
    { icon: "🏆", text: <>Loại hết kẻ lạc (và người trắng) thì dân thắng. Phe kẻ lạc còn đông bằng dân, hoặc trụ qua đủ số vòng, thì kẻ lạc thắng.</> },
    { icon: "7️⃣", text: <>Từ 7 người trở lên có 2 kẻ lạc.</> },
  ],
};
