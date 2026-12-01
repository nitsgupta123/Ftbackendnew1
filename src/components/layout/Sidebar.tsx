"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "../ui/icons";
import { NAV_ITEMS } from "@/lib/constants";
import { NavItem } from "@/lib/types";
import BrandLogo from "./BrandLogo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/AuthProvider";
import { usePermissions } from "@/components/auth/PermissionsProvider";
import { NAV_HREF_MODULE } from "@/lib/permission-types";
import { hasActiveDescendant, isNavPathActive } from "@/lib/nav-active";
import HoverTooltip from "@/components/ui/hover-tooltip";
import SidebarFlyout from "@/components/ui/sidebar-flyout";

function resolveModuleKey(item: NavItem): string | null {
  if (item.href && NAV_HREF_MODULE[item.href]) {
    return NAV_HREF_MODULE[item.href];
  }
  if (item.label === "Destinations") return null;
  if (item.label === "Promotions") return null;
  if (item.label === "Blogs Management") return "blogs";
  if (item.label === "Page Management") return "pages";
  if (item.label === "Packages") return "packages";
  if (item.label === "Settings") return "settings";
  return null;
}

function filterNavByPermission(
  items: NavItem[],
  canView: (moduleKey: string) => boolean
): NavItem[] {
  return items
    .map((item) => {
      const children = item.children
        ? filterNavByPermission(item.children, canView)
        : undefined;

      if (children && children.length > 0) {
        return { ...item, children };
      }

      if (item.href) {
        const hrefModule = NAV_HREF_MODULE[item.href];
        if (hrefModule && !canView(hrefModule)) {
          return null;
        }
        const { children: _omit, ...rest } = item;
        return children ? { ...rest, children: [] } : rest;
      }

      const moduleKey = resolveModuleKey(item);
      if (moduleKey && !canView(moduleKey)) {
        return null;
      }

      // Parent with no visible children and no href â†’ hide
      if (item.children) {
        return null;
      }

      return item;
    })
    .filter((item): item is NavItem => item != null);
}

function NavTreeItem({
  item,
  depth = 0,
  rail = false,
}: {
  item: NavItem;
  depth?: number;
  rail?: boolean;
}) {
  const pathname = usePathname();
  const hasChildren = Boolean(item.children?.length);
  const [expanded, setExpanded] = useState(() => hasActiveDescendant(pathname, item));

  const isActive =
    Boolean(item.href) &&
    isNavPathActive(pathname, item.href!) &&
    !hasChildren;
  const hasActiveChild = hasChildren && hasActiveDescendant(pathname, item);
  const indentClasses = depth === 0 ? "pl-3" : "pl-9";

  const activeClasses =
    "relative bg-surface-muted text-ink font-medium before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-[2px] before:rounded-full before:bg-brand";

  const itemClasses = `
    w-full flex h-9 items-center gap-2.5 pr-3 text-[12.5px] text-left transition-colors duration-150 box-border rounded-md ${indentClasses}
    ${
      isActive || hasActiveChild
        ? activeClasses
        : "text-ink-soft hover:text-ink hover:bg-surface-muted/70 rounded-md"
    }
  `;

  const childTextClasses = `
    w-full flex h-8 items-center gap-2.5 pr-3 text-[12.5px] text-left transition-colors duration-150 rounded-md box-border ${indentClasses}
    ${
      isActive
        ? activeClasses
        : "text-ink-muted hover:text-ink hover:bg-surface-muted/70"
    }
  `;

  const iconClasses = `shrink-0 ${
    isActive || hasActiveChild ? "text-brand" : "text-ink-subtle"
  }`;

  const chevronIcon = (
    <Icon
      name={expanded ? "ChevronDown" : "ChevronRight"}
      size={14}
      className="shrink-0 text-ink-subtle"
    />
  );

  // Desktop rail: icon-only buttons with portal tooltips; parents expand the
  // rail so their children stay reachable.
  if (rail && depth === 0) {
    const railItemClasses = `mx-auto flex h-9 w-10 items-center justify-center rounded-md transition-colors duration-150 ${
      isActive || hasActiveChild
        ? "bg-surface-muted text-brand"
        : "text-ink-subtle hover:bg-surface-muted hover:text-ink"
    }`;
    const railIcon = <Icon name={item.icon ?? "FolderTree"} size={17} />;

    if (!hasChildren && item.href) {
      return (
        <HoverTooltip label={item.label} className="px-3">
          <Link
            href={item.href}
            aria-label={item.label}
            className={railItemClasses}
          >
            {railIcon}
          </Link>
        </HoverTooltip>
      );
    }

    if (!hasChildren) {
      return (
        <HoverTooltip label={item.label} className="px-3">
          <div
            className={`${railItemClasses} cursor-default opacity-50`}
            aria-label={item.label}
          >
            {railIcon}
          </div>
        </HoverTooltip>
      );
    }

    return (
      <SidebarFlyout item={item} className="px-3">
        <button
          type="button"
          aria-label={item.label}
          aria-haspopup="menu"
          className={railItemClasses}
        >
          {railIcon}
        </button>
      </SidebarFlyout>
    );
  }

  if (!hasChildren && item.href) {
    return (
      <div className="px-2">
        <Link href={item.href} className={depth === 0 ? itemClasses : childTextClasses}>
          {depth === 0 && item.icon && (
            <Icon name={item.icon} size={16} className={iconClasses} />
          )}
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
        </Link>
      </div>
    );
  }

  if (!hasChildren) {
    return (
      <div className="px-2">
        <div
          className={`${depth === 0 ? itemClasses : childTextClasses} cursor-default opacity-50`}
        >
          {depth === 0 && item.icon && (
            <Icon name={item.icon} size={16} className={iconClasses} />
          )}
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
        </div>
      </div>
    );
  }

  if (hasChildren && item.href) {
    return (
      <div>
        <div className="px-2">
          <div className={depth === 0 ? itemClasses : childTextClasses}>
            {depth === 0 && item.icon && (
              <Icon name={item.icon} size={16} className={iconClasses} />
            )}
            <Link href={item.href} className="min-w-0 flex-1 truncate">
              {item.label}
            </Link>
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded text-ink-subtle hover:text-ink"
              aria-expanded={expanded}
              aria-label={`${expanded ? "Collapse" : "Expand"} ${item.label}`}
            >
              {chevronIcon}
            </button>
          </div>
        </div>
        {expanded && (
          <div className="mt-0.5 space-y-0.5">
            {item.children?.map((child) => (
              <NavTreeItem key={child.label} item={child} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="px-2">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className={depth === 0 ? itemClasses : childTextClasses}
          aria-expanded={expanded}
        >
          {depth === 0 && item.icon && (
            <Icon name={item.icon} size={16} className={iconClasses} />
          )}
          <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
          <span className="ml-auto flex h-5 w-5 shrink-0 items-center justify-center">
            {chevronIcon}
          </span>
        </button>
      </div>
      {expanded && (
        <div className="mt-0.5 space-y-0.5">
          {item.children?.map((child) => (
            <NavTreeItem key={child.label} item={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function Sidebar({
  collapsed,
  onToggle,
  rail = false,
}: {
  collapsed: boolean;
  onToggle: () => void;
  rail?: boolean;
}) {
  const { user } = useAuth();
  const { can, loading } = usePermissions();

  const visibleNav = useMemo(() => {
    if (loading && !user) return NAV_ITEMS;
    return filterNavByPermission(NAV_ITEMS, (moduleKey) => can(moduleKey, "view"));
  }, [can, loading, user]);

  return (
    <>
      {!collapsed && (
        <div
          className="fixed inset-0 z-30 bg-ink/40 backdrop-blur-[1px] lg:hidden"
          onClick={onToggle}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 h-full w-[264px] bg-surface border-r border-line z-40 overflow-x-hidden
          flex flex-col lg:translate-x-0 transition-[width] duration-200
          ${rail ? "lg:w-[64px]" : "lg:w-[264px]"}
          ${collapsed ? "-translate-x-full" : "translate-x-0"}
        `}
      >
        <div
          className={`h-14 flex items-center border-b border-line flex-shrink-0 ${
            rail ? "justify-center px-2" : "gap-3 px-4"
          }`}
        >
          {rail ? (
            <HoverTooltip label="Dashboard">
              <Link
                href="/"
                aria-label="Fayyaz Travels dashboard"
                className="flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-surface-muted"
              >
                <Image
                  src="/panel/airplane-logo.png"
                  alt=""
                  width={64}
                  height={64}
                  className="h-7 w-7 object-contain dark:hidden"
                  priority
                />
                <Image
                  src="/panel/airplane-logo-white.png"
                  alt=""
                  width={64}
                  height={64}
                  className="hidden h-7 w-7 object-contain dark:block"
                  priority
                />
              </Link>
            </HoverTooltip>
          ) : (
            <>
              <div className="flex items-center gap-2 overflow-hidden min-w-0 flex-1">
                <BrandLogo />
              </div>
              <Button
                variant="ghost"
                onClick={onToggle}
                size="icon-sm"
                className="shrink-0 text-ink-muted hover:text-ink lg:hidden"
                aria-label="Close sidebar"
              >
                <Icon name="Menu" size={18} />
              </Button>
            </>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 space-y-0.5">
          {visibleNav.map((item) => (
            <NavTreeItem key={item.label} item={item} rail={rail} />
          ))}
        </nav>

        <div className={`border-t border-line ${rail ? "p-2" : "p-3"}`}>
          {rail ? (
            <HoverTooltip label={user?.fullName ?? "Admin User"}>
              <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-md bg-surface-muted">
                <Icon name="User" size={15} className="text-ink-subtle" />
              </div>
            </HoverTooltip>
          ) : (
            <div className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-muted">
                <Icon name="User" size={15} className="text-ink-subtle" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-ink">
                  {user?.fullName ?? "Admin User"}
                </p>
                <p className="truncate text-[10.5px] text-ink-subtle">
                  {user?.email ?? "admin@fayyaztravels.com"}
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
