export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="app-scheme relative flex min-h-dvh items-center justify-center bg-aurora px-4 py-8 text-fg sm:py-12">
      {/* Lưới chấm mờ, nhạt dần ra mép */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70 [background-image:radial-gradient(var(--line)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]"
      />
      <div className="relative z-10 w-full max-w-4xl animate-fade-up">
        {children}
      </div>
    </div>
  );
}
