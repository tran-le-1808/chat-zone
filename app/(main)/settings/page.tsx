"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  KeyRound,
  Settings,
  UserRound,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { clearUserStatus } from "@/redux/features/userSlice";
import { kit } from "@/components/ui/kit";
import ProfileTab from "./components/ProfileTab";
import PasswordTab from "./components/PasswordTab";

type Tab = "profile" | "password";

const TABS: { id: Tab; label: string; icon: typeof UserRound }[] = [
  { id: "profile", label: "Hồ sơ", icon: UserRound },
  { id: "password", label: "Mật khẩu", icon: KeyRound },
];

export default function SettingsPage() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const { error, updateSuccessMessage } = useAppSelector(
    (state) => state.users,
  );

  const [activeTab, setActiveTab] = useState<Tab>("profile");
  const [localError, setLocalError] = useState("");

  // Xoá thông báo cũ khi đổi tab
  useEffect(() => {
    dispatch(clearUserStatus());
  }, [activeTab, dispatch]);

  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab);
    setLocalError("");
  };

  const errorMsg = error || localError;
  // Khách không có mật khẩu để đổi
  const tabs = user?.isGuest ? TABS.filter((t) => t.id !== "password") : TABS;

  return (
    <div className="mx-auto w-full max-w-2xl px-3 py-5 sm:px-6 sm:py-10">
      <Link
        href="/"
        className={`${kit.btnGhost} -ml-2 mb-3 px-3! py-2! text-sm`}
      >
        <ArrowLeft className="h-4 w-4" /> Trang chính
      </Link>

      <div className={`${kit.card} p-5 sm:p-8`}>
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-accent">
            <Settings className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Cài đặt tài khoản
            </h1>
            <p className="text-sm text-fg-muted">
              Cập nhật hồ sơ và bảo mật của bạn
            </p>
          </div>
        </div>

        {/* Tab dạng phân đoạn */}
        <div
          className={`mb-6 grid gap-1 rounded-xl bg-surface-2 p-1 ${tabs.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleTabChange(id)}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
                activeTab === id
                  ? "bg-surface text-fg shadow-soft"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {updateSuccessMessage && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-[#16a34a]/10 p-3 text-sm text-[#15803d] dark:text-[#4ade80]">
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
            {updateSuccessMessage}
          </div>
        )}
        {errorMsg && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-danger-soft p-3 text-sm text-danger">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        {activeTab === "profile" && <ProfileTab key={user?._id || "profile"} />}
        {activeTab === "password" && (
          <PasswordTab onError={(msg) => setLocalError(msg)} />
        )}
      </div>
    </div>
  );
}
