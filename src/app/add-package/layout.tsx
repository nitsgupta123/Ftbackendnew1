import { Suspense } from "react";

export default function AddPackageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface-muted flex items-center justify-center text-sm text-ink-muted">
          Loading package editor...
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
