"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";

const PUBLIC_PATHS = new Set(["/login", "/signup", "/verify-email"]);

export default function RouteGuard({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isPublicPath = PUBLIC_PATHS.has(pathname);

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated && !isPublicPath) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (isAuthenticated && isPublicPath) {
      router.replace("/");
    }
  }, [isAuthenticated, isLoading, isPublicPath, pathname, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-muted flex items-center justify-center text-sm text-ink-muted">
        Checking session...
      </div>
    );
  }

  if (!isAuthenticated && !isPublicPath) {
    return (
      <div className="min-h-screen bg-surface-muted flex items-center justify-center text-sm text-ink-muted">
        Redirecting to sign in...
      </div>
    );
  }

  if (isAuthenticated && isPublicPath) {
    return (
      <div className="min-h-screen bg-surface-muted flex items-center justify-center text-sm text-ink-muted">
        Redirecting...
      </div>
    );
  }

  return <>{children}</>;
}
