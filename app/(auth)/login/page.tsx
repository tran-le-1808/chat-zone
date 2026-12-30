"use client";

import { getProfile, login, loginAsGuest } from "@/redux/features/authSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Lock, LogIn, Mail, UserRound } from "lucide-react";
import BrandPanel, { BrandLogo } from "@/components/ui/BrandPanel";
import IconInput from "@/components/ui/IconInput";
import { kit } from "@/components/ui/kit";
import { authUrlWithRedirect, readRedirectFromLocation } from "@/lib/redirect";

const loginSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { loading } = useAppSelector((state) => state.auth);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    const result = await dispatch(
      login({ email: data.email, password: data.password }),
    );

    if (login.fulfilled.match(result)) {
      toast.success("Đăng nhập thành công!");
      dispatch(getProfile());
      // Quay lại trang người dùng đang mở trước khi bị đưa sang login
      router.replace(readRedirectFromLocation());
    }

    if (login.rejected.match(result)) {
      toast.error(result.payload || "Đăng nhập thất bại");
    }
  };

  const handleGuest = async () => {
    const result = await dispatch(loginAsGuest());
    if (loginAsGuest.fulfilled.match(result)) {
      toast.success(`Xin chào ${result.payload.user.name}!`);
      dispatch(getProfile());
      router.replace(readRedirectFromLocation());
    }
    if (loginAsGuest.rejected.match(result)) {
      toast.error(result.payload || "Không vào được bằng tài khoản khách");
    }
  };

  return (
    <div className={`flex w-full overflow-hidden ${kit.card} shadow-pop`}>
      <BrandPanel
        title="Chào mừng bạn quay lại!"
        subtitle="Đăng nhập để tiếp tục trò chuyện và thách đấu bạn bè."
      />

      <div className="flex flex-1 flex-col justify-center px-6 py-10 sm:px-12 sm:py-14">
        {/* Logo trên điện thoại (cột thương hiệu bị ẩn) */}
        <div className="mb-8 flex items-center gap-2.5 md:hidden">
          <BrandLogo size={36} />
          <span className="text-xl font-bold tracking-tight">
            Chat Zone
          </span>
        </div>

        <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">
          Đăng nhập vào Chat Zone
        </h2>
        <p className="mb-7 mt-1.5 text-[15px] text-fg-muted">
          Dùng email của bạn, hoặc vào ngay với tư cách khách.
        </p>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          <IconInput
            label="Gmail / Email"
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder="ban@gmail.com"
            error={errors.email?.message}
            {...register("email")}
          />
          <IconInput
            label="Mật khẩu"
            icon={Lock}
            type="password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu"
            error={errors.password?.message}
            {...register("password")}
          />
          <div className="-mt-1 flex justify-end">
            <Link
              href="/forgot-password"
              className="rounded text-sm font-medium text-accent hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${kit.btnPrimary} mt-2 h-12 w-full text-[15px]`}
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <LogIn className="h-5 w-5" />
            )}
            {loading ? "Đang đăng nhập…" : "Đăng nhập"}
          </button>

          <div className="flex items-center gap-3 text-[13px] text-fg-subtle">
            <span className="h-px flex-1 bg-line" />
            hoặc
            <span className="h-px flex-1 bg-line" />
          </div>

          <div>
            <button
              type="button"
              onClick={handleGuest}
              disabled={loading}
              className={`${kit.btnSecondary} h-12 w-full text-[15px]`}
            >
              <UserRound className="h-5 w-5" />
              Đăng nhập như khách
            </button>
            <p className="mt-2 text-center text-[13px] text-fg-subtle">
              Không cần email. Tài khoản khách chỉ dùng được trên trình duyệt
              này.
            </p>
          </div>

          <p className="pt-2 text-center text-sm text-fg-muted">
            Chưa có tài khoản?{" "}
            <button
              type="button"
              onClick={() =>
                router.push(
                  authUrlWithRedirect("/register", readRedirectFromLocation()),
                )
              }
              className="rounded font-semibold text-accent hover:underline"
            >
              Đăng ký ngay
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
