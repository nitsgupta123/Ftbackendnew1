export type SupplierStatus = "active" | "inactive" | "do_not_use";

export type SupplierRelationshipStatus =
  | "new"
  | "under_review"
  | "with_issues"
  | "on_probation"
  | "inactive"
  | "blacklisted"
  | "poor"
  | "average"
  | "good"
  | "excellent";

export interface SupplierAdditionalContact {
  name: string;
  email: string;
  contact_number: string;
}

export function emptyAdditionalContact(): SupplierAdditionalContact {
  return { name: "", email: "", contact_number: "" };
}

export function normalizeAdditionalContact(
  item: unknown
): SupplierAdditionalContact | null {
  if (!item || typeof item !== "object") return null;
  const record = item as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim() : "";
  const contact_number =
    typeof record.contact_number === "string" ? record.contact_number.trim() : "";
  if (!name && !email && !contact_number) return null;
  return { name, email, contact_number };
}

export function parseAdditionalContacts(
  raw: unknown
): SupplierAdditionalContact[] {
  if (raw == null || raw === "") return [];
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw) as unknown;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  return value
    .map(normalizeAdditionalContact)
    .filter((item): item is SupplierAdditionalContact => item != null);
}

/** Serialize for DB storage; empty list becomes null. */
export function serializeAdditionalContacts(
  contacts: SupplierAdditionalContact[] | null | undefined
): string | null {
  if (!contacts?.length) return null;
  const cleaned = contacts
    .map(normalizeAdditionalContact)
    .filter((item): item is SupplierAdditionalContact => item != null);
  if (!cleaned.length) return null;
  return JSON.stringify(cleaned);
}

export function formatAdditionalContactsSummary(
  contacts: SupplierAdditionalContact[] | null | undefined
): string {
  if (!contacts?.length) return "";
  return contacts
    .map((contact, index) => {
      const parts = [
        contact.name || null,
        contact.email || null,
        contact.contact_number || null,
      ].filter(Boolean);
      if (!parts.length) return null;
      return `Additional Contact ${index + 1}: ${parts.join(" · ")}`;
    })
    .filter(Boolean)
    .join("\n");
}

export interface SupplierRecord {
  id: number;
  company_name: string;
  country: string;
  city_tour_area: string | null;
  status: SupplierStatus;
  relationship_status: SupplierRelationshipStatus;
  services_offered: string | null;
  contact_person: string | null;
  whatsapp_number: string | null;
  email_address: string | null;
  contact_number: string | null;
  additional_contacts: SupplierAdditionalContact[];
  website: string | null;
  notes: string | null;
  problems_with_services: string | null;
  account_details: string | null;
  tc_poc_fixed_departure: string | null;
  relationship_owner: string | null;
  date_added_updated: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSupplierInput {
  company_name: string;
  country: string;
  city_tour_area?: string | null;
  status?: SupplierStatus;
  relationship_status?: SupplierRelationshipStatus;
  services_offered?: string | null;
  contact_person?: string | null;
  whatsapp_number?: string | null;
  email_address?: string | null;
  contact_number?: string | null;
  additional_contacts?: SupplierAdditionalContact[] | null;
  website?: string | null;
  notes?: string | null;
  problems_with_services?: string | null;
  account_details?: string | null;
  tc_poc_fixed_departure?: string | null;
  relationship_owner?: string | null;
  date_added_updated?: string | null;
}

export interface UpdateSupplierInput {
  company_name?: string;
  country?: string;
  city_tour_area?: string | null;
  status?: SupplierStatus;
  relationship_status?: SupplierRelationshipStatus;
  services_offered?: string | null;
  contact_person?: string | null;
  whatsapp_number?: string | null;
  email_address?: string | null;
  contact_number?: string | null;
  additional_contacts?: SupplierAdditionalContact[] | null;
  website?: string | null;
  notes?: string | null;
  problems_with_services?: string | null;
  account_details?: string | null;
  tc_poc_fixed_departure?: string | null;
  relationship_owner?: string | null;
  date_added_updated?: string | null;
}

export const SUPPLIER_SORT_FIELDS = [
  "date_added_updated",
  "country",
  "status",
  "city_tour_area",
  "relationship_status",
  "company_name",
  "services_offered",
  "contact_person",
  "whatsapp_number",
  "email_address",
  "contact_number",
  "website",
  "notes",
  "problems_with_services",
  "account_details",
  "tc_poc_fixed_departure",
  "relationship_owner",
  "updated_at",
] as const;

export type SupplierSortField = (typeof SUPPLIER_SORT_FIELDS)[number];

export function isSupplierSortField(value: string): value is SupplierSortField {
  return (SUPPLIER_SORT_FIELDS as readonly string[]).includes(value);
}

export interface ListSuppliersParams {
  search?: string;
  status?: SupplierStatus | "all";
  relationship_status?: SupplierRelationshipStatus | "all";
  country?: string | "all";
  sort?: SupplierSortField;
  order?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export interface ListSuppliersResult {
  suppliers: SupplierRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SuppliersStats {
  total: number;
  active: number;
  inactive: number;
  with_issues: number;
  countries: number;
}

export const SUPPLIER_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "do_not_use", label: "Do not use" },
] as const;

export const SUPPLIER_STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All statuses" },
  ...SUPPLIER_STATUS_OPTIONS,
] as const;

export type SupplierStatusFilter =
  (typeof SUPPLIER_STATUS_FILTER_OPTIONS)[number]["value"];

export const SUPPLIER_STATUS_LABELS: Record<SupplierStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  do_not_use: "Do not use",
};

export const SUPPLIER_RELATIONSHIP_OPTIONS = [
  { value: "new", label: "New" },
  { value: "under_review", label: "Under Review" },
  { value: "with_issues", label: "With Issues" },
  { value: "on_probation", label: "On Probation" },
  { value: "inactive", label: "Inactive" },
  { value: "blacklisted", label: "Blacklisted" },
  { value: "poor", label: "Poor" },
  { value: "average", label: "Average" },
  { value: "good", label: "Good" },
  { value: "excellent", label: "Excellent" },
] as const;

export const SUPPLIER_RELATIONSHIP_FILTER_OPTIONS = [
  { value: "all", label: "All relationships" },
  ...SUPPLIER_RELATIONSHIP_OPTIONS,
] as const;

export type SupplierRelationshipFilter =
  (typeof SUPPLIER_RELATIONSHIP_FILTER_OPTIONS)[number]["value"];

export const SUPPLIER_SORT_OPTIONS = [
  { value: "company_name", label: "Company name" },
  { value: "country", label: "Country" },
  { value: "status", label: "Active status" },
  { value: "city_tour_area", label: "City / Tour Area" },
  { value: "relationship_status", label: "Relationship status" },
  { value: "services_offered", label: "Services offered" },
  { value: "contact_person", label: "Main point of contact" },
  { value: "whatsapp_number", label: "WhatsApp number" },
  { value: "email_address", label: "Email address" },
  { value: "contact_number", label: "Contact number" },
  { value: "website", label: "Website" },
  { value: "notes", label: "Notes" },
  { value: "problems_with_services", label: "Problems with services" },
  { value: "account_details", label: "Account details" },
  { value: "tc_poc_fixed_departure", label: "TC POC fixed departure" },
  { value: "relationship_owner", label: "Relationship owner" },
  { value: "updated_at", label: "Last updated" },
  { value: "date_added_updated", label: "Date added" },
] as const;

export const RELATIONSHIP_STATUS_LABELS: Record<SupplierRelationshipStatus, string> = {
  new: "New",
  under_review: "Under Review",
  with_issues: "With Issues",
  on_probation: "On Probation",
  inactive: "Inactive",
  blacklisted: "Blacklisted",
  poor: "Poor",
  average: "Average",
  good: "Good",
  excellent: "Excellent",
};

export type SupplierServiceOption = {
  value: string;
  label: string;
  className: string;
};

/** Preset services for supplier Services Offered multi-select */
export const SUPPLIER_SERVICE_OPTIONS: readonly SupplierServiceOption[] = [
  { value: "FIT", label: "FIT", className: "bg-violet-700 text-white" },
  { value: "Bespoked", label: "Bespoked", className: "bg-brand-soft text-brand-ink" },
  { value: "SIC", label: "SIC", className: "bg-success-soft text-emerald-800" },
  { value: "Honeymoon", label: "Honeymoon", className: "bg-sky-100 text-sky-800" },
  { value: "Land Only", label: "Land Only", className: "bg-violet-100 text-violet-800" },
  { value: "Luxury", label: "Luxury", className: "bg-navy text-white" },
  { value: "Private", label: "Private", className: "bg-violet-800 text-white" },
  { value: "Self-Drive", label: "Self-Drive", className: "bg-line text-ink" },
  { value: "Transportation", label: "Transportation", className: "bg-red-600 text-white" },
  { value: "Corporate", label: "Corporate", className: "bg-info-soft text-blue-800" },
  { value: "Budgeted", label: "Budgeted", className: "bg-rose-100 text-rose-800" },
  { value: "Hotel", label: "Hotel", className: "bg-navy text-white" },
  {
    value: "Adventure/Hikes",
    label: "Adventure/Hikes",
    className: "bg-gray-700 text-white",
  },
  { value: "Group", label: "Group", className: "bg-purple-800 text-white" },
  { value: "Visa", label: "Visa", className: "bg-brand-soft text-brand-ink" },
  { value: "Cruise", label: "Cruise", className: "bg-sky-100 text-sky-800" },
  { value: "Restaurant", label: "Restaurant", className: "bg-brand-soft text-brand-ink" },
  { value: "MICE", label: "MICE", className: "bg-navy text-white" },
  { value: "Umrah", label: "Umrah", className: "bg-brand-soft text-brand-ink" },
  {
    value: "Attractions & Ticketing",
    label: "Attractions & Ticketing",
    className: "bg-red-700 text-white",
  },
  { value: "Resort", label: "Resort", className: "bg-sky-100 text-sky-800" },
  { value: "Flights", label: "Flights", className: "bg-navy text-white" },
  { value: "Insurance", label: "Insurance", className: "bg-line text-ink" },
  { value: "Tour Guide", label: "Tour Guide", className: "bg-line text-ink" },
  {
    value: "Online Supplier",
    label: "Online Supplier",
    className: "bg-line text-ink",
  },
];

export type SupplierServiceValue = (typeof SUPPLIER_SERVICE_OPTIONS)[number]["value"];

/**
 * What the Pricing / Ops tags shown under "Internal supplier notes" actually mean.
 *
 * Source: the tag comes from the supplier's directory record (Suppliers → Services
 * offered). Picking a supplier copies those tags into the package's internal notes.
 * Function: internal segmentation only — it never changes package pricing,
 * availability, or what a client sees on the website.
 */
export const SUPPLIER_SERVICE_GUIDE: readonly {
  value: SupplierServiceValue;
  label: string;
  /** Lowercase words that indicate the tag is present in internal notes. */
  terms: string[];
  description: string;
}[] = [
  {
    value: "Bespoked",
    label: "Bespoke",
    terms: ["bespoke", "bespoked"],
    description:
      "Tailor-made work: the supplier builds the itinerary or service around a specific client request instead of selling an off-the-shelf package.",
  },
  {
    value: "Luxury",
    label: "Luxury",
    terms: ["luxury"],
    description:
      "Premium positioning (usually 4–5 star, high-touch service). Expect higher net rates and stricter cancellation terms.",
  },
  {
    value: "Private",
    label: "Private",
    terms: ["private"],
    description:
      "Exclusive use: private transfers, private guide, private vehicle. Nothing is shared with other travellers, so it costs more than SIC.",
  },
  {
    value: "SIC",
    label: "SIC (shared)",
    terms: ["sic"],
    description:
      "Sit-in-coach / shared service. Cheaper alternative to a Private option and the usual reason a supplier quote is much lower.",
  },
];

const CUSTOM_SERVICES_STORAGE_KEY = "ftadmin.supplier.customServices";

export type CustomSupplierService = {
  name: string;
  slug: string;
};

export function parseSupplierServices(
  value: string | null | undefined
): string[] {
  if (!value?.trim()) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

export function serializeSupplierServices(values: string[]): string {
  return values.map((v) => v.trim()).filter(Boolean).join(", ");
}

export function getSupplierServiceClassName(value: string): string {
  const match = SUPPLIER_SERVICE_OPTIONS.find(
    (option) => option.value.toLowerCase() === value.toLowerCase()
  );
  return match?.className ?? "bg-surface-muted text-ink-soft";
}

export function isPresetSupplierService(value: string): boolean {
  return SUPPLIER_SERVICE_OPTIONS.some(
    (option) => option.value.toLowerCase() === value.toLowerCase()
  );
}

function normalizeCustomService(item: unknown): CustomSupplierService | null {
  if (typeof item === "string") {
    const name = item.trim();
    if (!name) return null;
    return { name, slug: name.toLowerCase().replace(/\s+/g, "-") };
  }
  if (!item || typeof item !== "object") return null;
  const record = item as { name?: unknown; slug?: unknown };
  const name = typeof record.name === "string" ? record.name.trim() : "";
  if (!name) return null;
  const slug =
    typeof record.slug === "string" && record.slug.trim()
      ? record.slug.trim()
      : name.toLowerCase().replace(/\s+/g, "-");
  return { name, slug };
}

export function loadCustomSupplierServices(): CustomSupplierService[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_SERVICES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const byName = new Map<string, CustomSupplierService>();
    for (const item of parsed) {
      const normalized = normalizeCustomService(item);
      if (!normalized || isPresetSupplierService(normalized.name)) continue;
      const key = normalized.name.toLowerCase();
      if (!byName.has(key)) byName.set(key, normalized);
    }
    return [...byName.values()];
  } catch {
    return [];
  }
}

export function saveCustomSupplierService(input: {
  name: string;
  slug: string;
}): CustomSupplierService[] {
  const name = input.name.trim();
  const slug = input.slug.trim();
  if (!name || isPresetSupplierService(name)) {
    return loadCustomSupplierServices();
  }

  const existing = loadCustomSupplierServices();
  if (existing.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
    return existing;
  }

  const next = [...existing, { name, slug: slug || name.toLowerCase().replace(/\s+/g, "-") }];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CUSTOM_SERVICES_STORAGE_KEY, JSON.stringify(next));
  }
  return next;
}

export function buildSupplierServiceOptions(
  customServices: CustomSupplierService[] = [],
  selectedServices: string[] = []
): SupplierServiceOption[] {
  const extras = new Map<string, string>();

  for (const service of customServices) {
    const trimmed = service.name.trim();
    if (!trimmed || isPresetSupplierService(trimmed)) continue;
    const key = trimmed.toLowerCase();
    if (!extras.has(key)) extras.set(key, trimmed);
  }

  for (const service of selectedServices) {
    const trimmed = service.trim();
    if (!trimmed || isPresetSupplierService(trimmed)) continue;
    const key = trimmed.toLowerCase();
    if (!extras.has(key)) extras.set(key, trimmed);
  }

  const customOptions: SupplierServiceOption[] = [...extras.values()].map(
    (value) => ({
      value,
      label: value,
      className: "bg-surface-muted text-ink-soft",
    })
  );

  return [...SUPPLIER_SERVICE_OPTIONS, ...customOptions];
}

/** Mirrors the Google Sheet Summary formula column */
export function buildSupplierSummary(supplier: SupplierRecord): string {
  const parts = [
    `Country: ${supplier.country}`,
    `Active Status: ${SUPPLIER_STATUS_LABELS[supplier.status]}`,
    supplier.city_tour_area ? `City / Tour Area: ${supplier.city_tour_area}` : null,
    `Relationship Status: ${RELATIONSHIP_STATUS_LABELS[supplier.relationship_status]}`,
    `Company Name: ${supplier.company_name}`,
    supplier.services_offered
      ? `Services Offered: ${supplier.services_offered}`
      : null,
    supplier.contact_person
      ? `Main Point of Contact Name: ${supplier.contact_person}`
      : null,
    supplier.whatsapp_number
      ? `WhatsApp Number: ${supplier.whatsapp_number}`
      : null,
    supplier.email_address ? `Email Address: ${supplier.email_address}` : null,
    supplier.contact_number ? `Contact Number: ${supplier.contact_number}` : null,
    formatAdditionalContactsSummary(supplier.additional_contacts) || null,
    supplier.website ? `Website: ${supplier.website}` : null,
    supplier.notes ? `Notes: ${supplier.notes}` : null,
    supplier.problems_with_services
      ? `Problems with Services: ${supplier.problems_with_services}`
      : null,
    supplier.relationship_owner
      ? `Relationship Owner: ${supplier.relationship_owner}`
      : null,
  ].filter(Boolean);

  return parts.join("\n");
}
