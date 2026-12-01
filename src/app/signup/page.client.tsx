"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import AuthLayout from "@/components/auth/AuthLayout";
import { useAuth } from "@/components/auth/AuthProvider";
import { signupSchema, type SignupFormValues } from "@/lib/auth-validation";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function SignupPage() {
  const { signup } = useAuth();
  const router = useRouter();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    setPendingEmail(null);
    setPendingMessage(null);
    setPreviewUrl(null);
    try {
      const result = await signup({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
      });
      if (result.status === "pending_verification") {
        setPendingEmail(result.email);
        setPendingMessage(result.message);
        setPreviewUrl(result.previewUrl ?? null);
        return;
      }
      router.replace("/");
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Signup failed");
    }
  });

  if (pendingEmail) {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle="Your account is not in User Management until you confirm"
        footer={
          <>
            Already verified?{" "}
            <Link href="/login" className="text-ink font-medium hover:underline">
              Sign in
            </Link>
          </>
        }
      >
        <div className="space-y-4 text-sm text-ink-soft">
          <div className="rounded-xl border border-emerald-200 bg-success-soft px-4 py-3 text-emerald-800">
            {pendingMessage ??
              "We sent a verification link to your email. Open it to activate your account."}
          </div>
          <p>
            Sent to <span className="font-medium text-ink">{pendingEmail}</span>
          </p>
          {previewUrl && (
            <p className="text-xs text-ink-muted break-all">
              Dev preview:{" "}
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="text-ink underline"
              >
                {previewUrl}
              </a>
            </p>
          )}
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create admin account"
      subtitle="You must verify your email before appearing in User Management"
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-ink font-medium hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {submitError && (
          <div className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
            {submitError}
          </div>
        )}

        <div>
          <Label htmlFor="fullName" className="block text-sm font-medium text-ink-soft mb-1.5">
            Full name
          </Label>
          <Input
            id="fullName"
            type="text"
            autoComplete="name"
            className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-navy focus:ring-2 focus:ring-navy/10"
            {...register("fullName")}
          />
          {errors.fullName && (
            <p className="mt-1.5 text-sm text-danger">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="email" className="block text-sm font-medium text-ink-soft mb-1.5">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm outline-none focus:border-navy focus:ring-2 focus:ring-navy/10"
            {...register("email")}
          />
          {errors.email && (
            <p className="mt-1.5 text-sm text-danger">{errors.email.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="password" className="block text-sm font-medium text-ink-soft mb-1.5">
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              className="w-full rounded-xl border border-line px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-navy focus:ring-2 focus:ring-navy/10"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink-soft transition-colors"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1.5 text-sm text-danger">{errors.password.message}</p>
          )}
          <p className="mt-1.5 text-xs text-ink-muted">
            At least 8 characters with letters and numbers.
          </p>
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-xl bg-navy text-white py-2.5 text-sm font-medium hover:bg-navy disabled:opacity-60 transition-colors"
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}
