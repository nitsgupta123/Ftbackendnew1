"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  Mail,
  XCircle
} from "lucide-react";
import AuthLayout from "@/components/auth/AuthLayout";
import { useAuth } from "@/components/auth/AuthProvider";
import { resendVerificationRequest } from "@/lib/auth-api";
import { loginSchema, type LoginFormValues } from "@/lib/auth-validation";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

type VerifyNotice = { verified: boolean; message: string };

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<VerifyNotice | null>(() => {
    const flag = searchParams.get("verified");
    if (flag !== "1" && flag !== "0") return null;
    if (flag === "1") {
      return { verified: true, message: "Your email is verified. Sign in to continue." };
    }
    return {
      verified: false,
      message: searchParams.get("reason")?.trim() || "This verification link is invalid or has expired."
    };
  });
  const [isResending, setIsResending] = useState(false);
  const [resendNote, setResendNote] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: ""
    }
  });

  const closeVerifyNotice = () => {
    setVerifyNotice(null);
    setResendNote(null);
    if (searchParams.get("verified")) {
      const next = searchParams.get("next");
      router.replace(next && next.startsWith("/") ? `/login?next=${encodeURIComponent(next)}` : "/login");
    }
  };

  const handleResend = async () => {
    const email = getValues("email").trim();
    if (!email) {
      setError("email", { message: "Enter your email to resend the verification link" });
      return;
    }

    setIsResending(true);
    setResendNote(null);
    try {
      await resendVerificationRequest(email);
      setResendNote("Verification email sent. Check your inbox and spam folder.");
    } catch (error) {
      setResendNote(
        error instanceof Error ? error.message : "Could not send the verification email."
      );
    } finally {
      setIsResending(false);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await login(values);
      const next = searchParams.get("next");
      router.replace(next && next.startsWith("/") ? next : "/");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Login failed";
      if (/verify your email/i.test(message)) {
        setVerifyNotice({ verified: false, message });
      } else {
        setSubmitError(message);
      }
    }
  });

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to the Fayyaz Travels admin panel"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {submitError &&
        <div className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[12.5px] text-danger">
            <CircleAlert size={15} className="mt-px shrink-0" />
            <span>{submitError}</span>
          </div>
        }

        <div>
          <Label htmlFor="email" className="mb-1.5 block text-[12.5px] font-medium text-ink-soft">
            Email address
          </Label>
          <div className="relative">
            <Mail
              size={15}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-subtle" />
            <Input
              id="email"
              type="email"
              placeholder="you@fayyaztravels.com"
              autoComplete="email"
              className="h-11 w-full rounded-xl border border-line bg-surface-muted/40 pl-10 pr-3.5 text-[13px] outline-none transition-colors placeholder:text-ink-subtle focus:border-brand-solid focus:bg-surface focus:ring-4 focus:ring-brand-soft"
              {...register("email")} />
          </div>

          {errors.email &&
          <p className="mt-1.5 text-[12px] text-danger">{errors.email.message}</p>
          }
        </div>

        <div>
          <Label htmlFor="password" className="mb-1.5 block text-[12.5px] font-medium text-ink-soft">
            Password
          </Label>
          <div className="relative">
            <Lock
              size={15}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-subtle" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              className="h-11 w-full rounded-xl border border-line bg-surface-muted/40 pl-10 pr-11 text-[13px] outline-none transition-colors placeholder:text-ink-subtle focus:border-brand-solid focus:bg-surface focus:ring-4 focus:ring-brand-soft"
              {...register("password")} />

            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-ink-subtle transition-colors hover:text-ink-soft"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {errors.password &&
          <p className="mt-1.5 text-[12px] text-danger">{errors.password.message}</p>
          }
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-solid text-[13px] font-semibold text-on-brand-solid shadow-[0_10px_24px_-14px_rgba(37,99,235,0.9)] transition-colors hover:bg-brand-solid-hover disabled:opacity-60">

          {isSubmitting ? (
            <>
              <LoaderCircle size={15} className="animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign in
              <ArrowRight size={15} />
            </>
          )}
        </Button>

        <p className="pt-1 text-center text-[11px] text-ink-subtle">
          Trouble signing in? Contact your administrator for access.
        </p>
      </form>

      <Dialog
        open={Boolean(verifyNotice)}
        onOpenChange={(open) => {
          if (!open) closeVerifyNotice();
        }}>
        <DialogContent className="rounded-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base text-ink">
              {verifyNotice?.verified ? (
                <CheckCircle2 size={18} className="text-success" />
              ) : (
                <XCircle size={18} className="text-danger" />
              )}
              {verifyNotice?.verified ? "Email verified" : "Email not verified"}
            </DialogTitle>
            <DialogDescription className="text-sm text-ink-soft">
              {verifyNotice?.message}
            </DialogDescription>
          </DialogHeader>

          {resendNote &&
          <p className="rounded-lg bg-surface-muted px-3 py-2 text-xs text-ink-soft">{resendNote}</p>
          }

          <DialogFooter className="gap-2 sm:justify-end">
            {!verifyNotice?.verified &&
            <Button
              type="button"
              variant="outline"
              onClick={handleResend}
              disabled={isResending}
              className="rounded-xl">
              
                {isResending ? "Sending..." : "Resend verification email"}
              </Button>
            }
            <Button
              type="button"
              onClick={closeVerifyNotice}
              className="rounded-xl bg-brand-solid text-on-brand-solid hover:bg-brand-solid-hover">
              
              {verifyNotice?.verified ? "Continue" : "Close"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AuthLayout>);

}
