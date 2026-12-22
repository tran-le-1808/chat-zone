"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound, Loader2, Mail, MailCheck } from "lucide-react";
import { toast } from "sonner";
import BrandPanel, { BrandLogo } from "@/components/ui/BrandPanel";
import IconInput from "@/components/ui/IconInput";
import { kit } from "@/components/ui/kit";
import API from "@/lib/api";
import { getApiErrorMessage } from "@/lib/get-api-error";

const schema = z.object({
  email: z.string().email("Email không hợp lệ"),
});
type FormData = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async ({ email }: FormData) => {
    try {
      const res = await API.post<{ message: string }>("/auth/forgot-password", {
        email,
      });
      setMessage(res.data.message);
      setSentTo(email);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Không gửi được yêu cầu, thử lại sau"));
    }
  };

  return (
    <div className={`flex w-full overflow-hidden ${kit.card} shadow-pop`}>
      <BrandPanel
        title="Quên mật khẩu?"
        subtitle="Không sao cả — nhập email, chúng tôi sẽ gửi link để bạn đặt mật khẩu mới."
      />

      <div className="flex flex-1 flex-col justify-center px-6 py-10 sm:px-12 sm:py-14">
        <div className="mb-8 flex items-center gap-2.5 md:hidden">
          <BrandLogo size={36} />
          <span className="text-xl font-bold tracking-tight">Chat Zone</span>
        </div>

        {sentTo ? (
          <div>
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <MailCheck className="h-7 w-7" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">
              Kiểm tra hộp thư
            </h2>
            <p className="mb-7 mt-1.5 text-[15px] leading-relaxed text-fg-muted">
              {message}
              <br />
              <span className="font-medium text-fg">{sentTo}</span>
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/login" className={`${kit.btnPrimary} h-12 flex-1`}>
                <ArrowLeft className="h-5 w-5" />
                Về trang đăng nhập
              </Link>
              <button
                type="button"
                onClick={() => setSentTo(null)}
                className={`${kit.btnSecondary} h-12 flex-1`}
              >
                Gửi lại / đổi email
              </button>
            </div>
          </div>
        ) : (
          <>
            <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">
              Đặt lại mật khẩu
            </h2>
            <p className="mb-7 mt-1.5 text-[15px] text-fg-muted">
              Nhập email bạn đã dùng để đăng ký. Link đặt lại có hiệu lực trong 30 phút.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <IconInput
                label="Email"
                icon={Mail}
                type="email"
                autoComplete="email"
                placeholder="ban@email.com"
                error={errors.email?.message}
                {...register("email")}
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className={`${kit.btnPrimary} mt-2 h-12 w-full text-[15px]`}
              >
                {isSubmitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <KeyRound className="h-5 w-5" />
                )}
                {isSubmitting ? "Đang gửi…" : "Gửi link đặt lại mật khẩu"}
              </button>
              <p className="pt-2 text-center text-sm text-fg-muted">
                Nhớ ra rồi?{" "}
                <Link
                  href="/login"
                  className="rounded font-semibold text-accent hover:underline"
                >
                  Đăng nhập
                </Link>
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
