import type { NavItem } from "./types";

export function isNavPathActive(pathname: string, href: string): boolean {
  if (href === "/add-package") {
    return pathname.startsWith("/add-package");
  }
  if (href === "/packages") {
    return pathname === "/packages";
  }
  if (href === "/blogs/all") {
    return pathname === "/blogs/all";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function hasActiveDescendant(pathname: string, item: NavItem): boolean {
  if (item.href && isNavPathActive(pathname, item.href)) {
    return true;
  }
  return item.children?.some((child) => hasActiveDescendant(pathname, child)) ?? false;
}
