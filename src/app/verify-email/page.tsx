"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthLayout from "@/components/auth/AuthLayout";
import { verifyEmailRequest } from "@/lib/auth-api";
import { Button } from "@/components/ui/button";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const startedRef = useRef(false);

  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    token ? "loading" : "error"
  );
  const [error, setError] = useState<string | null>(
    token ? null : "Missing verification token."
  );

  useEffect(() => {
    // React StrictMode mounts effects twice in dev; the token is single-use,
    // so the second request would fail with "invalid or expired" and overwrite
    // the successful result. Only ever run the verification once.
    if (startedRef.current) return;
    startedRef.current = true;

    if (!token) {
      router.replace("/login?verified=0&reason=Missing%20verification%20token.");
      return;
    }

    async function run() {
      try {
        await verifyEmailRequest(token);
        setStatus("success");
        router.replace("/login?verified=1");
      } catch (err) {
        const message = err instanceof Error ? err.message : "Verification failed";
        const reason = message.replace(/\s*Please sign up again\.?$/i, "").trim() || message;
        setStatus("error");
        setError(message);
        router.replace(`/login?verified=0&reason=${encodeURIComponent(reason)}`);
      }
    }

    run();
  }, [token, router]);

  return (
    <AuthLayout
      title={status === "success" ? "Email verified" : "Verifying email"}
      subtitle={
        status === "error"
          ? "We could not verify this link"
          : "Activating your admin account"
      }
      footer={
        <>
          <Link href="/login" className="text-ink font-medium hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      {status === "loading" && (
        <p className="text-sm text-ink-soft">Please wait while we verify your email…</p>
      )}
      {status === "success" && (
        <p className="text-sm text-success">
          Your email is verified. Your account is now active in User Management.
        </p>
      )}
      {status === "error" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </div>
          <Button asChild className="w-full rounded-xl bg-brand-solid text-on-brand-solid hover:bg-brand-solid-hover">
            <Link href="/login">Back to sign in</Link>
          </Button>
        </div>
      )}
    </AuthLayout>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface-muted flex items-center justify-center text-sm text-ink-muted">
          Loading...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
