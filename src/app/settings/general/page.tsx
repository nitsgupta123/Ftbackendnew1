"use client";

import AdminShell from "@/components/layout/AdminShell";
import SettingsGeneralPanel from "@/components/settings/SettingsGeneralPanel";
import { Icon } from "@/components/ui/icons";

export default function SettingsGeneralPage() {
  return (
    <AdminShell
      breadcrumbs={[
        { label: "Dashboard", href: "/" },
        { label: "Settings" },
        { label: "General" },
      ]}
    >
      <div className="mb-6">
        <div className="flex items-center gap-2.5">
          <Icon name="Settings" size={22} className="text-ink-muted" />
          <h1 className="text-xl font-semibold text-ink-muted tracking-tight">
            Settings - General
          </h1>
        </div>
        <p className="text-sm text-ink-muted mt-2 ml-[30px]">
          Manage global app settings used across dashboard, website metadata, and contact information.
        </p>
      </div>

      <SettingsGeneralPanel />
    </AdminShell>
  );
}
