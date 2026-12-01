"use client";

import AdminShell from "@/components/layout/AdminShell";
import RoomTypesPanel from "@/components/room-types/RoomTypesPanel";
import { Icon } from "@/components/ui/icons";

export default function SettingsRoomTypesPage() {
  return (
    <AdminShell
      breadcrumbs={[
        { label: "Dashboard", href: "/" },
        { label: "Settings" },
        { label: "Room Types" },
      ]}
    >
      <div className="mb-6">
        <div className="flex items-center gap-2.5">
          <Icon name="Settings" size={22} className="text-ink-muted" />
          <h1 className="text-xl font-semibold text-ink-muted tracking-tight">
            Settings - Room Types
          </h1>
        </div>
        <p className="text-sm text-ink-muted mt-2 ml-[30px]">
          Manage room types once for the whole system. Hotels pick from this list instead of
          retyping occupancy rules for every hotel.
        </p>
      </div>

      <RoomTypesPanel />
    </AdminShell>
  );
}
