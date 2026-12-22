"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, KeyRound, Loader2, Lock, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import BrandPanel, { BrandLogo } from "@/components/ui/BrandPanel";
import IconInput from "@/components/ui/IconInput";
import { kit } from "@/components/ui/kit";
import API from "@/lib/api";
import { getApiErrorMessage } from "@/lib/get-api-error";

const schema = z
  .object({
    password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự").max(128),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    path: ["confirm"],
    message: "Mật khẩu nhập lại không khớp",
  });
type FormData = z.infer<typeof schema>;

function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async ({ password }: FormData) => {
    try {
      await API.post("/auth/reset-password", { token, password });
      setDone(true);
      toast.success("Đã đặt mật khẩu mới");
      setTimeout(() => router.replace("/login"), 2500);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Không đặt lại được mật khẩu"));
    }
  };

  if (!token) {
    return (
      <div>
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
          <TriangleAlert className="h-7 w-7" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Link không hợp lệ</h2>
        <p className="mb-7 mt-1.5 text-[15px] text-fg-muted">
          Link thiếu mã xác nhận. Hãy mở đúng link trong email, hoặc yêu cầu link mới.
        </p>
        <Link href="/forgot-password" className={`${kit.btnPrimary} h-12 w-full`}>
          Yêu cầu link mới
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div>
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-success">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Xong rồi!</h2>
        <p className="mb-7 mt-1.5 text-[15px] text-fg-muted">
          Mật khẩu mới đã được lưu. Đang chuyển về trang đăng nhập…
        </p>
        <Link href="/login" className={`${kit.btnPrimary} h-12 w-full`}>
          Đăng nhập ngay
        </Link>
      </div>
    );
  }

  return (
    <>
      <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">
        Tạo mật khẩu mới
      </h2>
      <p className="mb-7 mt-1.5 text-[15px] text-fg-muted">
        Mật khẩu mới sẽ thay mật khẩu cũ. Các phiên đăng nhập trên thiết bị khác sẽ phải đăng nhập lại.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <IconInput
          label="Mật khẩu mới"
          icon={Lock}
          type="password"
          autoComplete="new-password"
          placeholder="Tối thiểu 6 ký tự"
          error={errors.password?.message}
          {...register("password")}
        />
        <IconInput
          label="Nhập lại mật khẩu"
          icon={Lock}
          type="password"
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu mới"
          error={errors.confirm?.message}
          {...register("confirm")}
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
          {isSubmitting ? "Đang lưu…" : "Lưu mật khẩu mới"}
        </button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className={`flex w-full overflow-hidden ${kit.card} shadow-pop`}>
      <BrandPanel
        title="Đặt mật khẩu mới"
        subtitle="Chọn mật khẩu bạn dễ nhớ nhưng người khác khó đoán."
      />
      <div className="flex flex-1 flex-col justify-center px-6 py-10 sm:px-12 sm:py-14">
        <div className="mb-8 flex items-center gap-2.5 md:hidden">
          <BrandLogo size={36} />
          <span className="text-xl font-bold tracking-tight">Chat Zone</span>
        </div>
        {/* useSearchParams cần Suspense khi prerender */}
        <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin text-fg-subtle" />}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
