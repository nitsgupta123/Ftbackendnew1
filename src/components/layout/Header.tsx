"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "../ui/icons";
import { useAuth } from "@/components/auth/AuthProvider";
import { getUserInitials } from "@/lib/auth-storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import BrandLogo from "./BrandLogo";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { listAllPackages, getPackageEditHref, getPackageRecordKey } from "@/lib/package-api";
import { listEnquiries } from "@/lib/enquiry-api";
import { enquiryDisplayName } from "@/lib/enquiry-types";
import type { PackageRecord } from "@/lib/package-types";
import type { EnquiryRecord } from "@/lib/enquiry-types";
import { formatPackageDateTime } from "@/lib/format-date";
import { toggleSidebarCollapsed } from "@/lib/sidebar-preference";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface HeaderProps {
  breadcrumbs: BreadcrumbItem[];
  onMenuToggle: () => void;
  sidebarCollapsed?: boolean;
  rail?: boolean;
}

const headerControlClass =
  "h-9 shrink-0 rounded-md border border-line bg-surface text-ink hover:bg-surface-muted transition-colors";

const headerMenuClass =
  "absolute top-full right-0 z-30 mt-1.5 overflow-hidden rounded-lg border border-line bg-surface shadow-[var(--shadow-pop)]";

const FRONTEND_URL = (
  process.env.NEXT_PUBLIC_FRONTEND_URL ?? "https://fayyaztravels.com"
).replace(/\/$/, "");

const QUICK_LINKS = [
  { label: "All Packages", href: "/packages/all", keywords: ["package", "packages", "tour"] },
  { label: "Add Package", href: "/add-package", keywords: ["add", "new", "create", "package"] },
  { label: "Enquiries", href: "/enquiry", keywords: ["enquiry", "enquiries", "lead", "leads"] },
  { label: "Suppliers", href: "/suppliers", keywords: ["supplier", "vendors"] },
  { label: "Blogs", href: "/blogs/all", keywords: ["blog", "blogs", "post"] },
  { label: "Pages", href: "/pages/all", keywords: ["page", "pages", "cms"] },
  { label: "Promotions", href: "/promotions", keywords: ["promo", "promotion", "discount"] },
] as const;

function matchesQuery(text: string, query: string) {
  return text.toLowerCase().includes(query.toLowerCase());
}

export default function Header({
  breadcrumbs,
  onMenuToggle,
  sidebarCollapsed = false,
  rail = false,
}: HeaderProps) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [packages, setPackages] = useState<PackageRecord[]>([]);
  const [packagesLoaded, setPackagesLoaded] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [openEnquiries, setOpenEnquiries] = useState<EnquiryRecord[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const displayName = user?.fullName ?? "Admin";
  const initials = getUserInitials(displayName);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    router.replace("/login");
  };

  useEffect(() => {
    setSearchOpen(false);
    setNotificationsOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  async function ensurePackagesLoaded() {
    if (packagesLoaded || searchLoading) return;
    setSearchLoading(true);
    try {
      const result = await listAllPackages();
      setPackages(result.packages.filter((pkg) => pkg.status !== "deleted"));
      setPackagesLoaded(true);
    } catch {
      setPackages([]);
    } finally {
      setSearchLoading(false);
    }
  }

  async function ensureNotificationsLoaded() {
    if (notificationsLoaded || notificationsLoading) return;
    setNotificationsLoading(true);
    try {
      const result = await listEnquiries({
        status: "open",
        sort: "insert_date",
        order: "desc",
        page: 1,
        limit: 8,
      });
      setOpenEnquiries(result.enquiries);
      setNotificationsLoaded(true);
    } catch {
      setOpenEnquiries([]);
    } finally {
      setNotificationsLoading(false);
    }
  }

  const packageResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    return packages
      .filter((pkg) => {
        const title = pkg.package_title ?? "";
        const slug = pkg.slug ?? "";
        return (
          matchesQuery(title, q) ||
          matchesQuery(slug, q) ||
          matchesQuery(String(pkg.id), q) ||
          matchesQuery(String(pkg.package_id), q)
        );
      })
      .slice(0, 6);
  }, [packages, searchQuery]);

  const quickLinkResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return QUICK_LINKS.slice(0, 5);
    return QUICK_LINKS.filter(
      (link) =>
        link.label.toLowerCase().includes(q) ||
        link.keywords.some((keyword) => keyword.includes(q) || q.includes(keyword))
    ).slice(0, 5);
  }, [searchQuery]);

  const goToSearchResults = (query: string) => {
    const q = query.trim();
    setSearchOpen(false);
    if (!q) {
      router.push("/packages/all");
      return;
    }
    router.push(`/packages/all?search=${encodeURIComponent(q)}`);
  };

  const openFrontView = () => {
    window.open(FRONTEND_URL, "_blank", "noopener,noreferrer");
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-3 sm:gap-3 sm:px-4 lg:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Button
          onClick={onMenuToggle}
          variant="ghost"
          size="icon-sm"
          className="shrink-0 text-ink-muted hover:text-ink lg:hidden"
          aria-label={sidebarCollapsed ? "Open sidebar" : "Close sidebar"}
        >
          <Icon name="Menu" size={18} />
        </Button>

        <Button
          onClick={() => toggleSidebarCollapsed()}
          variant="ghost"
          size="icon-sm"
          className="hidden shrink-0 text-ink-muted hover:text-ink lg:inline-flex"
          aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={rail}
          title={rail ? "Expand sidebar" : "Collapse sidebar"}
        >
          <Icon name="PanelLeft" size={17} />
        </Button>

        {sidebarCollapsed && <BrandLogo className="h-7 lg:hidden" />}

        <nav
          className="flex min-w-0 flex-1 flex-row flex-nowrap items-center gap-1.5 overflow-x-auto text-[12.5px]"
          aria-label="Breadcrumb"
        >
          {breadcrumbs.map((crumb, index) => (
            <Fragment key={`${crumb.label}-${index}`}>
              {index > 0 && (
                <span className="shrink-0 text-ink-subtle/70" aria-hidden="true">
                  /
                </span>
              )}
              {crumb.href && index < breadcrumbs.length - 1 ? (
                <a
                  href={crumb.href}
                  className="shrink-0 whitespace-nowrap text-ink-muted transition-colors hover:text-ink"
                >
                  {crumb.label}
                </a>
              ) : (
                <span
                  className={`shrink-0 whitespace-nowrap ${
                    index === breadcrumbs.length - 1
                      ? "font-medium text-ink"
                      : "text-ink-muted"
                  }`}
                >
                  {crumb.label}
                </span>
              )}
            </Fragment>
          ))}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <div ref={searchRef} className="relative hidden md:block">
          <div className="flex h-9 w-[190px] items-center gap-2 rounded-md border border-line bg-surface-muted px-2.5 transition-colors focus-within:border-brand/40 focus-within:bg-surface lg:w-[260px]">
            <Icon name="Search" size={14} className="shrink-0 text-ink-subtle" />
            <Input
              type="search"
              value={searchQuery}
              placeholder="Search..."
              onFocus={() => {
                setSearchOpen(true);
                void ensurePackagesLoaded();
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  goToSearchResults(searchQuery);
                }
                if (e.key === "Escape") {
                  setSearchOpen(false);
                }
              }}
              className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[12.5px] text-ink shadow-none placeholder:text-ink-subtle focus-visible:border-0 focus-visible:ring-0"
            />
          </div>

          {searchOpen && (
            <div className={`${headerMenuClass} w-[320px] lg:w-[360px]`}>
              <div className="max-h-[360px] overflow-y-auto py-2">
                {searchLoading && (
                  <p className="px-3 py-2 text-sm text-ink-muted">Searching packages...</p>
                )}

                {!searchLoading && quickLinkResults.length > 0 && (
                  <div className="px-2 pb-2">
                    <p className="px-2 py-1 text-[10.5px] font-semibold tracking-wide text-ink-subtle uppercase">
                      Go to
                    </p>
                    {quickLinkResults.map((link) => (
                      <button
                        key={link.href}
                        type="button"
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-ink-soft hover:bg-surface-muted"
                        onClick={() => {
                          setSearchOpen(false);
                          router.push(link.href);
                        }}
                      >
                        <Icon name="Search" size={14} className="text-ink-subtle" />
                        <span>{link.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {!searchLoading && searchQuery.trim() && (
                  <div className="border-t border-line px-2 pt-2">
                    <p className="px-2 py-1 text-[10.5px] font-semibold tracking-wide text-ink-subtle uppercase">
                      Packages
                    </p>
                    {packageResults.length === 0 ? (
                      <p className="px-2 py-2 text-sm text-ink-muted">No matching packages</p>
                    ) : (
                      packageResults.map((pkg) => (
                        <button
                          key={getPackageRecordKey(pkg)}
                          type="button"
                          className="flex w-full flex-col rounded-lg px-2 py-2 text-left hover:bg-surface-muted"
                          onClick={() => {
                            setSearchOpen(false);
                            router.push(getPackageEditHref(pkg));
                          }}
                        >
                          <span className="truncate text-sm font-medium text-ink">
                            {pkg.package_title || "Untitled package"}
                          </span>
                          <span className="truncate text-xs text-ink-muted">
                            {pkg.slug ? `/${pkg.slug}` : `ID ${pkg.id}`} Â·{" "}
                            {pkg.status.replaceAll("_", " ")}
                          </span>
                        </button>
                      ))
                    )}
                    <button
                      type="button"
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium text-brand hover:bg-brand/5"
                      onClick={() => goToSearchResults(searchQuery)}
                    >
                      View all results for â€œ{searchQuery.trim()}â€
                    </button>
                  </div>
                )}

                {!searchLoading && !searchQuery.trim() && (
                  <p className="px-3 py-2 text-xs text-ink-subtle">
                    Type to find packages, or jump to a section.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <ThemeToggle className="shrink-0" />

        <div ref={notificationsRef} className="relative">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            onClick={() => {
              setNotificationsOpen((open) => !open);
              void ensureNotificationsLoaded();
            }}
            className={`relative shrink-0 text-ink-muted hover:text-ink ${headerControlClass}`}
          >
            <Icon name="Bell" size={16} />
            {openEnquiries.length > 0 && (
              <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-danger ring-2 ring-surface" />
            )}
          </Button>

          {notificationsOpen && (
            <div className={`${headerMenuClass} w-[320px] sm:w-[360px]`}>
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <div>
                  <p className="text-[12.5px] font-medium text-ink">Notifications</p>
                  <p className="text-[10.5px] text-ink-muted">
                    {notificationsLoading
                      ? "Loading open enquiries..."
                      : `${openEnquiries.length} open enquir${openEnquiries.length === 1 ? "y" : "ies"}`}
                  </p>
                </div>
              </div>
              <div className="max-h-[320px] overflow-y-auto">
                {notificationsLoading && (
                  <p className="px-4 py-6 text-center text-sm text-ink-muted">Loading...</p>
                )}
                {!notificationsLoading && openEnquiries.length === 0 && (
                  <p className="px-4 py-6 text-center text-sm text-ink-muted">
                    No open enquiries right now.
                  </p>
                )}
                {!notificationsLoading &&
                  openEnquiries.map((enquiry) => (
                    <button
                      key={enquiry.id}
                      type="button"
                      className="flex w-full flex-col gap-0.5 border-b border-line px-4 py-3 text-left hover:bg-surface-muted"
                      onClick={() => {
                        setNotificationsOpen(false);
                        router.push("/enquiry");
                      }}
                    >
                      <span className="truncate text-sm font-medium text-ink">
                        {enquiryDisplayName(enquiry)}
                      </span>
                      <span className="truncate text-xs text-ink-muted">
                        {enquiry.destinationName || enquiry.destination || "Enquiry"} Â·{" "}
                        {formatPackageDateTime(enquiry.insertDate)}
                      </span>
                    </button>
                  ))}
              </div>
              <div className="border-t border-line p-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-9 w-full justify-center rounded-lg text-sm font-medium text-brand hover:bg-brand/5"
                  onClick={() => {
                    setNotificationsOpen(false);
                    router.push("/enquiry");
                  }}
                >
                  View all enquiries
                </Button>
              </div>
            </div>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          onClick={openFrontView}
          title={`Open ${FRONTEND_URL}`}
          className={`hidden items-center gap-1.5 px-2.5 text-[12.5px] sm:inline-flex ${headerControlClass}`}
        >
          <Icon name="EyeIcon" size={14} />
          <span>Front View</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={openFrontView}
          title={`Open ${FRONTEND_URL}`}
          aria-label="Front View"
          size="icon-sm"
          className={`shrink-0 text-ink-muted hover:text-ink sm:hidden ${headerControlClass}`}
        >
          <Icon name="EyeIcon" size={16} />
        </Button>

        <div className="relative shrink-0">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex items-center gap-2 rounded-md px-1.5 hover:bg-surface-muted"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-navy">
              <span className="text-[10.5px] font-semibold text-white">{initials}</span>
            </div>
            <span className="hidden text-[12.5px] leading-none text-ink-soft sm:block">
              {displayName}
            </span>
            <Icon name="ChevronDown" size={14} className="hidden text-ink-subtle sm:block" />
          </Button>

          {menuOpen && (
            <>
              <button
                type="button"
                aria-label="Close menu"
                className="fixed inset-0 z-10 cursor-default bg-transparent"
                onClick={() => setMenuOpen(false)}
              />
              <div className={`${headerMenuClass} w-56 py-1`}>
                <div className="border-b border-line px-3 py-2">
                  <p className="truncate text-[12.5px] font-medium text-ink">{displayName}</p>
                  <p className="truncate text-[10.5px] text-ink-muted">{user?.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full px-3 py-2 text-left text-[12.5px] text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink"
                >
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
