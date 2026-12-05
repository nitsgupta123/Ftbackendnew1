"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import { useSidebarCollapsed } from "@/lib/sidebar-preference";
import { useMediaQuery } from "@/lib/use-media-query";

interface AdminShellProps {
  breadcrumbs: { label: string; href?: string }[];
  children: ReactNode;
}

export default function AdminShell({ breadcrumbs, children }: AdminShellProps) {
  // Desktop keeps the sidebar pinned (CSS `lg:translate-x-0`); this state only
  // controls the mobile drawer, so it can start closed on the server and client
  // alike — no hydration flip, no blink when a page mounts.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  // Desktop rail (icon-only) state, persisted across navigations.
  const rail = useSidebarCollapsed();
  // The mobile drawer always shows full labels, so the rail only applies at lg+.
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const railActive = rail && isDesktop;
  const pathname = usePathname();
  const contentRef = useRef<HTMLElement>(null);

  // The content pane is its own scroll container, so reset it on navigation
  // (the browser only restores the window scroll position).
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, left: 0 });
  }, [pathname]);

  return (
    <div className="h-dvh bg-app">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
        rail={railActive}
      />

      <div
        className={`flex h-full flex-col transition-[margin] duration-200 ${
          rail ? "lg:ml-[64px]" : "lg:ml-[216px]"
        }`}
      >
        <Header
          breadcrumbs={breadcrumbs}
          sidebarCollapsed={sidebarCollapsed}
          onMenuToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          rail={railActive}
        />
        <main
          ref={contentRef}
          data-app-scroll
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
        >
          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
