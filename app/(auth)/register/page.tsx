"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authUrlWithRedirect, readRedirectFromLocation } from "@/lib/redirect";
import { register, type PendingRegistration } from "@/redux/features/authSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
  UserRound,
} from "lucide-react";
import VerifyEmailForm from "./VerifyEmailForm";
import BrandPanel, { BrandLogo } from "@/components/ui/BrandPanel";
import IconInput from "@/components/ui/IconInput";
import { kit } from "@/components/ui/kit";

const registerSchema = z
  .object({
    name: z.string().min(3, "Tên tối thiểu 3 ký tự"),
    email: z.string().email("Email không hợp lệ"),
    password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp",
    path: ["confirmPassword"],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { loading } = useAppSelector((state) => state.auth);
  const [pending, setPending] = useState<PendingRegistration | null>(null);

  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterFormData) => {
    const result = await dispatch(
      register({ name: data.name, email: data.email, password: data.password }),
    );

    if (register.fulfilled.match(result)) {
      // Máy chủ bản cũ (chưa có bước xác minh) tạo tài khoản luôn, không trả mã phiên đăng ký
      if (!result.payload.registrationId) {
        toast.success("Tạo tài khoản thành công! Mời bạn đăng nhập.");
        router.push(authUrlWithRedirect("/login", readRedirectFromLocation()));
        return;
      }
      toast.success("Đã gửi mã xác minh tới email của bạn");
      setPending(result.payload);
    }

    if (register.rejected.match(result)) {
      toast.error(result.payload || "Đăng ký thất bại");
    }
  };

  return (
    <div className={`flex w-full overflow-hidden ${kit.card} shadow-pop`}>
      <BrandPanel
        title="Tham gia Chat Zone"
        subtitle="Tạo tài khoản miễn phí để nhắn tin, gọi voice và chơi game cùng bạn bè."
      />

      <div className="flex flex-1 flex-col justify-center px-6 py-10 sm:px-12 sm:py-12">
        <div className="mb-8 flex items-center gap-2.5 md:hidden">
          <BrandLogo size={36} />
          <span className="text-xl font-bold tracking-tight">
            Chat Zone
          </span>
        </div>

        {pending ? (
          <VerifyEmailForm
            pending={pending}
            onBack={() => setPending(null)}
          />
        ) : (
          <>
        <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">
          Tạo tài khoản mới
        </h2>
        <p className="mb-7 mt-1.5 text-[15px] text-fg-muted">
          Chúng tôi sẽ gửi mã 6 số tới email để xác minh.
        </p>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          <IconInput
            label="Tên hiển thị"
            icon={UserRound}
            autoComplete="name"
            placeholder="VD: Nguyễn Văn An"
            error={errors.name?.message}
            {...registerField("name")}
          />
          <IconInput
            label="Email"
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder="ban@gmail.com"
            error={errors.email?.message}
            {...registerField("email")}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <IconInput
              label="Mật khẩu"
              icon={Lock}
              type="password"
              autoComplete="new-password"
              placeholder="Tối thiểu 6 ký tự"
              error={errors.password?.message}
              {...registerField("password")}
            />
            <IconInput
              label="Nhập lại mật khẩu"
              icon={ShieldCheck}
              type="password"
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              error={errors.confirmPassword?.message}
              {...registerField("confirmPassword")}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${kit.btnPrimary} mt-2 h-12 w-full text-[15px]`}
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <UserPlus className="h-5 w-5" />
            )}
            {loading ? "Đang gửi mã…" : "Tiếp tục"}
          </button>

          <p className="pt-2 text-center text-sm text-fg-muted">
            Đã có tài khoản?{" "}
            <button
              type="button"
              onClick={() =>
                router.push(
                  authUrlWithRedirect("/login", readRedirectFromLocation()),
                )
              }
              className="rounded font-semibold text-accent hover:underline"
            >
              Đăng nhập
            </button>
          </p>
        </form>
          </>
        )}
      </div>
    </div>
  );
}
