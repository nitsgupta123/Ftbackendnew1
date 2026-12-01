"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { Heart, PlaneTakeoff, ShieldCheck, Sparkles } from "lucide-react";
import ThemeToggle from "@/components/theme/ThemeToggle";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

const highlights = [
  {
    icon: PlaneTakeoff,
    title: "Every journey in one place",
    description: "Packages, itineraries and quotes stay organised from first enquiry to take-off."
  },
  {
    icon: ShieldCheck,
    title: "Granular team access",
    description: "Roles and permissions keep pricing, suppliers and settings in the right hands."
  },
  {
    icon: Sparkles,
    title: "Publishing without friction",
    description: "Draft, preview and ship packages, blogs and landing pages in a couple of clicks."
  }
];

export default function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="relative min-h-screen bg-app lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-navy px-12 py-12 lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -top-32 -left-24 h-[26rem] w-[26rem] rounded-full bg-brand-solid/35 blur-[130px]" />
          <div className="absolute -right-24 bottom-[-8rem] h-[22rem] w-[22rem] rounded-full bg-brand/25 blur-[120px]" />
          <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(to_right,#ffffff_1px,transparent_1px),linear-gradient(to_bottom,#ffffff_1px,transparent_1px)] [background-size:46px_46px]" />
        </div>

        <div className="relative flex items-center gap-3">
          <Image
            src="/panel/airplane-logo-white.png"
            alt=""
            width={96}
            height={96}
            className="h-11 w-11 object-contain"
            priority
          />
          <div>
            <p className="text-[15px] font-semibold tracking-[-0.01em] text-white">Fayyaz Travels</p>
            <p className="text-[10.5px] font-medium tracking-[0.22em] text-white/45 uppercase">
              Admin Console
            </p>
          </div>
        </div>

        <div className="relative max-w-[26rem]">
          <h2 className="text-[27px] leading-[1.2] font-semibold tracking-[-0.025em] text-white">
            Run the whole travel business from one calm workspace.
          </h2>
          <p className="mt-3 text-[13px] leading-relaxed text-white/55">
            Sign in to manage inventory, enquiries, content and your team — all in a single panel
            built for speed.
          </p>

          <ul className="mt-8 space-y-4">
            {highlights.map(({ icon: Icon, title: itemTitle, description }) => (
              <li key={itemTitle} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/75">
                  <Icon size={15} strokeWidth={2} />
                </span>
                <span>
                  <span className="block text-[12.5px] font-semibold text-white/90">{itemTitle}</span>
                  <span className="mt-0.5 block text-[11.5px] leading-relaxed text-white/45">
                    {description}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center justify-between text-[11px] text-white/35">
          <span>© {new Date().getFullYear()} Fayyaz Travels</span>
          <span className="inline-flex items-center gap-1">
            Developed with
            <Heart size={10} className="fill-current text-rose-400" aria-hidden />
            <span className="sr-only">&lt;3</span>
            by Inncelerator
          </span>
        </div>
      </aside>

      <main className="relative flex min-h-screen items-center justify-center px-5 py-12 sm:px-8">
        <div className="absolute top-5 right-5">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex flex-col items-center gap-3 lg:hidden">
            <Image
              src="/panel/airplane-logo.png"
              alt="Fayyaz Travels"
              width={96}
              height={96}
              className="h-10 w-10 object-contain"
              priority
            />
            <p className="text-[11px] font-medium tracking-[0.22em] text-ink-subtle uppercase">
              Fayyaz Travels Admin
            </p>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-[0_24px_70px_-40px_rgba(16,24,40,0.45)] sm:p-8">
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-solid/50 to-transparent"
            />

            <header className="mb-6">
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">{title}</h1>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-muted">{subtitle}</p>
            </header>

            {children}
          </div>

          {footer ? (
            <div className="mt-5 text-center text-[12.5px] text-ink-muted">{footer}</div>
          ) : null}

          <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-ink-subtle">
            Developed with
            <Heart size={10} className="fill-current text-rose-500" aria-hidden />
            <span className="sr-only">&lt;3</span>
            by Inncelerator
          </p>
        </div>
      </main>
    </div>
  );
}
