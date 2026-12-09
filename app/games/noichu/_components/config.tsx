"use client";

import type { PartyGameConfig, SettingsFieldsProps } from "../../_shared/party/config";
import { THEMES } from "../../_shared/party/theme";
import { Choice, Field } from "../../_shared/party/ui";

export const NC_LIVES = [2, 3, 4] as const;
export const NC_TURN_SECONDS = [8, 12, 16] as const;
export const NC_FUSES = ["short", "normal", "long"] as const;
export const NC_DICTS = ["strict", "open"] as const;
const FUSE_LABEL: Record<string, string> = { short: "Ngắn", normal: "Vừa", long: "Dài" };
const DICT_LABEL: Record<string, string> = { strict: "Từ điển", open: "Thoáng" };

const theme = THEMES.noichu;

function SettingsFields({ value, onChange, disabled }: SettingsFieldsProps) {
  return (
    <div className="space-y-4">
      <Field label="Số tim mỗi người">
        <Choice options={NC_LIVES} value={Number(value.lives ?? 3) as (typeof NC_LIVES)[number]} onChange={(v) => onChange({ lives: v })} disabled={disabled} theme={theme} render={(v) => `${"❤️".repeat(v)}`} />
      </Field>
      <Field label="Giây mỗi lượt" hint="quá giờ là bom nổ">
        <Choice options={NC_TURN_SECONDS} value={Number(value.turnSeconds ?? 12) as (typeof NC_TURN_SECONDS)[number]} onChange={(v) => onChange({ turnSeconds: v })} disabled={disabled} theme={theme} render={(v) => `${v} giây`} />
      </Field>
      <Field label="Ngòi bom" hint="độ dài ngẫu nhiên, không ai biết trước">
        <Choice options={NC_FUSES} value={(value.fuse as (typeof NC_FUSES)[number]) ?? "normal"} onChange={(v) => onChange({ fuse: v })} disabled={disabled} theme={theme} render={(v) => FUSE_LABEL[v]} />
      </Field>
      <Field label="Luật từ" hint={value.dict === "open" ? "nhận mọi từ có dáng tiếng Việt" : "khoảng 48 nghìn từ hai tiếng"}>
        <Choice options={NC_DICTS} value={(value.dict as (typeof NC_DICTS)[number]) ?? "strict"} onChange={(v) => onChange({ dict: v })} disabled={disabled} theme={theme} render={(v) => DICT_LABEL[v]} />
      </Field>
    </div>
  );
}

export const NOICHU: PartyGameConfig = {
  game: "noichu",
  prefix: "nb",
  path: "/games/noichu",
  title: "Nối Chữ Bom",
  kicker: "Nối từ tiếng Việt · 2–10 người",
  description: "Quả bom chuyền tay! Gõ một từ hai tiếng bắt đầu bằng tiếng cuối của từ trước — “bánh mì” → “mì gói” → “gói quà”… Đúng thì bom sang người kế tiếp. Ngòi bom dài ngắn ngẫu nhiên: nổ trên tay ai, người đó mất một tim.",
  emoji: "💣",
  theme,
  minPlayers: 2,
  maxPlayers: 10,
  defaults: { lives: 3, turnSeconds: 12, fuse: "normal", dict: "strict" },
  SettingsFields,
  summary: (s) => `${s.lives} tim · ${s.turnSeconds}s/lượt · ngòi ${FUSE_LABEL[String(s.fuse)] ?? "vừa"} · ${DICT_LABEL[String(s.dict)] ?? ""}`,
  startLabel: "💣 Châm ngòi!",
  rules: [
    { icon: "🔗", text: <>Từ mới phải có <b>đúng 2 tiếng</b> và bắt đầu bằng <b>tiếng cuối</b> của từ trước, giữ nguyên dấu: “cá <b>heo</b>” → “<b>heo</b> con”.</> },
    { icon: "⏱️", text: <>Mỗi lượt có giới hạn giây, còn ngòi bom thì dài ngắn ngẫu nhiên — đừng để bom nổ trên tay!</> },
    { icon: "❤️", text: <>Bom nổ trên tay ai, người đó mất 1 tim. Hết tim bị loại; người cuối cùng còn trụ lại thắng.</> },
    { icon: "📖", text: <>Luật <b>Từ điển</b> kiểm tra theo khoảng 48 nghìn từ hai tiếng (bộ từ của trò chơi + <a href="https://github.com/undertheseanlp/dictionary" target="_blank" rel="noreferrer" className="underline">Từ điển mở tiếng Việt</a> của underthesea); hết đường nối thì nhận mọi từ hợp lệ. Luật <b>Thoáng</b> nhận mọi từ có dáng tiếng Việt — cả phòng tự “bắt bẻ” qua chat.</> },
    { icon: "🚫", text: <>Mỗi từ chỉ được dùng một lần trong cả ván.</> },
  ],
};
