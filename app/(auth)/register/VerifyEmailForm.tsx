"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import API from "@/lib/api";
import { getApiErrorMessage } from "@/lib/get-api-error";
import { readRedirectFromLocation } from "@/lib/redirect";
import {
  getProfile,
  verifyRegistration,
  type PendingRegistration,
} from "@/redux/features/authSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import IconInput from "@/components/ui/IconInput";
import { kit } from "@/components/ui/kit";

/** Bước 2 của đăng ký: nhập mã trong mail, đúng thì tài khoản mới được tạo */
export default function VerifyEmailForm({
  pending,
  onBack,
}: {
  pending: PendingRegistration;
  onBack: () => void;
}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { loading } = useAppSelector((state) => state.auth);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [wait, setWait] = useState(pending.resendAfter);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) {
      setError("Mã xác minh gồm 6 chữ số");
      return;
    }
    const result = await dispatch(
      verifyRegistration({ registrationId: pending.registrationId, code }),
    );
    if (verifyRegistration.fulfilled.match(result)) {
      toast.success("Tạo tài khoản thành công!");
      dispatch(getProfile());
      router.replace(readRedirectFromLocation());
    }
    if (verifyRegistration.rejected.match(result)) {
      setError(result.payload || "Xác minh thất bại");
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      const { data } = await API.post<PendingRegistration>(
        "/auth/register/resend",
        { registrationId: pending.registrationId },
      );
      setCode("");
      setError("");
      setWait(data.resendAfter);
      toast.success("Đã gửi mã mới");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Không gửi lại được mã"));
    } finally {
      setResending(false);
    }
  };

  return (
    <>
      <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">
        Xác minh email
      </h2>
      <p className="mb-7 mt-1.5 text-[15px] text-fg-muted">
        Nhập mã 6 số vừa gửi tới{" "}
        <strong className="break-all text-fg">{pending.email}</strong>. Không
        thấy thì hãy xem cả mục Spam.
      </p>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <IconInput
          label="Mã xác minh"
          icon={KeyRound}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          placeholder="6 chữ số"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
            setError("");
          }}
          error={error}
        />

        <button
          type="submit"
          disabled={loading}
          className={`${kit.btnPrimary} mt-2 h-12 w-full text-[15px]`}
        >
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <ShieldCheck className="h-5 w-5" />
          )}
          {loading ? "Đang xác minh…" : "Xác minh và tạo tài khoản"}
        </button>

        <div className="flex items-center justify-between pt-2 text-sm">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded font-medium text-fg-muted hover:text-fg"
          >
            <ArrowLeft className="h-4 w-4" /> Sửa thông tin
          </button>
          <button
            type="button"
            onClick={handleResend}
            disabled={wait > 0 || resending}
            className="rounded font-semibold text-accent hover:underline disabled:text-fg-subtle disabled:no-underline"
          >
            {wait > 0 ? `Gửi lại mã sau ${wait}s` : "Gửi lại mã"}
          </button>
        </div>
      </form>
    </>
  );
}
