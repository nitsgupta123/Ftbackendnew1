"use client";

import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Icon } from "../ui/icons";
import {
  DEFAULT_HOTEL_DISCLAIMER,
  HOTEL_CATEGORY_OPTIONS,
  createRoomType,
  inferStarCategory,
  normalizeHotels,
} from "@/lib/package-content";
import type { HotelCategoryKey, HotelEntry, HotelsSection, RoomTypeConfig } from "@/lib/package-types";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import { scrollCollapsibleIntoView } from "@/lib/collapsible-scroll";
import { listActiveRoomTypes } from "@/lib/room-type-api";
import {
  saveButtonLabel,
  stepPreviousButtonClass,
  stepSaveButtonClass,
  type StepFormBaseProps,
} from "./step-form-props";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import BlogRichTextEditor from "@/components/blogs/RichTextEditorLazy";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

const VISIBILITY_OPTIONS = ["Internal only", "Frontend visible", "Hidden"];

type HotelFormRow = HotelEntry & { id: string };

function ToggleCard({
  label,
  active,
  onChange,
}: {
  label: string;
  active: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div
      className="flex items-center justify-between bg-surface border border-line rounded-lg px-5 py-[18px] transition-all duration-200 ease-in-out cursor-pointer select-none hover:border-line-strong"
      onClick={() => onChange(!active)}
    >
      <span className="text-sm font-bold text-ink whitespace-nowrap">{label}</span>
      <div className="flex items-center gap-3">
        <span className={`text-sm font-semibold ${active ? "text-success" : "text-ink-muted"}`}>
          {active ? "Yes" : "No"}
        </span>
        <div
          role="switch"
          aria-checked={active}
          className={`relative inline-flex h-[26px] w-[46px] items-center rounded-full flex-shrink-0 transition-colors duration-300 ease-in-out ${active ? "bg-success" : "bg-line-strong"}`}
        >
          <span
            className={`inline-block h-[20px] w-[20px] transform rounded-full bg-surface shadow-sm ring-0 transition-transform duration-300 ease-in-out ${active ? "translate-x-[23px]" : "translate-x-[3px]"}`}
          />
        </div>
      </div>
    </div>
  );
}

function createEmptyHotel(category: HotelCategoryKey, id?: string): HotelFormRow {
  const stars = category.replace("star", "");
  return {
    id: id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    hotelName: "",
    city: "",
    starCategory: category,
    starRating: stars,
    roomType: "",
    childPolicy: "",
    maxOccupancy: "",
    address: "",
    googleMapsLink: "",
    visibility: "Frontend visible",
    notesVisibility: "internal",
    internalNotes: "",
    breakfastIncluded: true,
    connectingRooms: false,
    halalBreakfast: false,
    extraBed: false,
  };
}

function toHotelRows(data?: HotelsSection | HotelEntry[] | null): HotelFormRow[] {
  const section = normalizeHotels(data);
  const roomTypes = section.roomTypes ?? [];
  // No hotel is seeded: an empty section must show "no hotels added yet", not a
  // phantom 4-star row. The Add button creates rows on demand.
  if (!section.entries.length) return [];
  return section.entries.map((hotel, index) => {
    const category = inferStarCategory(hotel) || "4star";
    const matchedRoomType =
      roomTypes.find((roomType) => roomType.id === hotel.roomTypeId) ??
      roomTypes.find(
        (roomType) =>
          roomType.name.trim().toLowerCase() === (hotel.roomType ?? "").trim().toLowerCase()
      );
    return {
      ...createEmptyHotel(category, `hotel-${index + 1}`),
      ...hotel,
      id: `hotel-${index + 1}-${hotel.hotelName ?? "stay"}`,
      starCategory: category,
      roomTypeId: matchedRoomType?.id ?? hotel.roomTypeId ?? "",
      roomType: matchedRoomType?.name ?? hotel.roomType ?? "",
      maxOccupancy: matchedRoomType?.maxOccupancy ?? hotel.maxOccupancy ?? "",
      notesVisibility: hotel.notesVisibility === "client" ? "client" : "internal",
      visibility: hotel.visibility ?? "Frontend visible",
      breakfastIncluded: hotel.breakfastIncluded ?? true,
      connectingRooms: hotel.connectingRooms ?? false,
      halalBreakfast: hotel.halalBreakfast ?? false,
      extraBed: hotel.extraBed ?? false,
    };
  });
}

interface HotelsFormProps extends StepFormBaseProps {
  onNext: (data: HotelsSection) => void;
  onPrevious: () => void;
  initialData?: HotelsSection | HotelEntry[] | null;
}

export default function HotelsForm({
  onNext,
  onPrevious,
  initialData,
  isSaving = false,
}: HotelsFormProps) {
  const [hotels, setHotels] = useState<HotelFormRow[]>(() => toHotelRows(initialData));
  // No hotel is auto-opened: an empty seeded 4-star row must not expand itself
  // after Save & Continue from Itinerary.
  const [openHotelId, setOpenHotelId] = useState<string | null>(null);
  // Star categories are collapsible boxes; empty categories stay collapsed.
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({});
  const [disclaimer, setDisclaimer] = useState(
    () => normalizeHotels(initialData).disclaimer || DEFAULT_HOTEL_DISCLAIMER
  );
  const [roomTypes, setRoomTypes] = useState<RoomTypeConfig[]>(
    () => normalizeHotels(initialData).roomTypes ?? []
  );
  const pendingScrollId = useRef<string | null>(null);

  useEffect(() => {
    if (!initialData) return;
    const rows = toHotelRows(initialData);
    const section = normalizeHotels(initialData);
    setHotels(rows);
    setDisclaimer(section.disclaimer || DEFAULT_HOTEL_DISCLAIMER);
    setRoomTypes(section.roomTypes ?? []);
    setOpenHotelId((current) =>
      current && rows.some((hotel) => hotel.id === current) ? current : null
    );
  }, [initialData]);

  useEffect(() => {
    const id = pendingScrollId.current;
    if (!id) return;
    pendingScrollId.current = null;
    scrollCollapsibleIntoView(`hotel-card-${id}`);
  }, [hotels]);

  const inputClass =
    "w-full h-[48px] px-4 text-sm border border-line rounded-lg bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors hover:border-line-strong";
  const labelClass = "block text-sm font-medium text-ink-soft mb-1.5";
  const selectClass = `${inputClass} cursor-pointer appearance-none bg-no-repeat bg-[length:16px] bg-[right_12px_center] pr-10`;

  const updateHotel = <K extends keyof HotelFormRow>(
    id: string,
    field: K,
    value: HotelFormRow[K]
  ) => {
    setHotels((prev) =>
      prev.map((hotel) => (hotel.id === id ? { ...hotel, [field]: value } : hotel))
    );
  };

  const updateRoomType = <K extends keyof RoomTypeConfig>(
    id: string,
    field: K,
    value: RoomTypeConfig[K]
  ) => {
    setRoomTypes((prev) =>
      prev.map((roomType) => (roomType.id === id ? { ...roomType, [field]: value } : roomType))
    );
    if (field === "name") {
      const name = String(value ?? "");
      setHotels((prev) =>
        prev.map((hotel) => (hotel.roomTypeId === id ? { ...hotel, roomType: name } : hotel))
      );
    }
    if (field === "maxOccupancy") {
      const occupancy = String(value ?? "");
      setHotels((prev) =>
        prev.map((hotel) => (hotel.roomTypeId === id ? { ...hotel, maxOccupancy: occupancy } : hotel))
      );
    }
  };

  const addRoomType = () => {
    setRoomTypes((prev) => [...prev, createRoomType()]);
  };

  const [importingRoomTypes, setImportingRoomTypes] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  /**
   * Pulls the central Settings -> Room Types list into this package so room
   * types and occupancy are not retyped for every hotel.
   */
  const importRoomTypesFromSettings = async () => {
    setImportingRoomTypes(true);
    try {
      const res = await listActiveRoomTypes();
      const existing = new Set(roomTypes.map((roomType) => roomType.name.trim().toLowerCase()));
      const additions = res.items
        .filter((roomType) => !existing.has(roomType.name.trim().toLowerCase()))
        .map((roomType) => ({
          id: `room-type-${roomType.id}`,
          name: roomType.name,
          maxOccupancy: String(roomType.max_occupancy),
          description: roomType.description ?? undefined,
        }));
      if (additions.length === 0) {
        setImportError("Every active room type from Settings is already listed here.");
        return;
      }
      setRoomTypes((prev) => [...prev, ...additions]);
      setImportError(null);
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Could not load room types from Settings"
      );
    } finally {
      setImportingRoomTypes(false);
    }
  };

  const deleteRoomType = (id: string) => {
    setRoomTypes((prev) => prev.filter((roomType) => roomType.id !== id));
    setHotels((prev) =>
      prev.map((hotel) =>
        hotel.roomTypeId === id
          ? { ...hotel, roomTypeId: "", roomType: "", maxOccupancy: "" }
          : hotel
      )
    );
  };

  const addHotel = (category: HotelCategoryKey) => {
    const next = createEmptyHotel(category);
    // Keep the star category open while the new (still unnamed) hotel is edited.
    setOpenCategories((prev) => ({ ...prev, [category]: true }));
    pendingScrollId.current = next.id;
    setHotels((prev) => [...prev, next]);
    setOpenHotelId(next.id);
  };

  const deleteHotel = (id: string) => {
    const remaining = hotels.filter((hotel) => hotel.id !== id);
    setHotels(remaining);
    setOpenHotelId((current) =>
      current === id ? (remaining[0]?.id ?? null) : current
    );
  };

  const clientGroups = HOTEL_CATEGORY_OPTIONS.map((group) => ({
    ...group,
    rows: hotels.filter(
      (hotel) =>
        hotel.starCategory === group.key &&
        hotel.visibility === "Frontend visible" &&
        hotel.hotelName?.trim()
    ),
  })).filter((group) => group.rows.length > 0);
  const hiddenFromWebsite = hotels.filter(
    (hotel) => hotel.hotelName?.trim() && hotel.visibility !== "Frontend visible"
  ).length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-surface rounded-lg border border-line">
        <div className="px-6 py-5 border-b border-line">
          <h2 className="text-lg font-semibold text-ink">Hotels</h2>
          <p className="text-sm text-ink-subtle mt-1 max-w-2xl">
            Group hotels under the 3-star, 4-star, and 5-star package options. Room types and
            occupancy are configured once and reused by every hotel. Adding another hotel collapses
            the one you were editing.
          </p>
        </div>

        <div className="p-6 space-y-6">
          <section
            id="hotels-room-types"
            className="rounded-lg border border-line bg-surface-muted p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-ink">Room types and occupancy</h3>
                <p className="mt-1 text-xs text-ink-muted">
                  Configured once per package. Every hotel below picks from this list.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={importRoomTypesFromSettings}
                  disabled={importingRoomTypes}
                  className="h-[36px] gap-1.5 border-line-strong text-ink"
                >
                  <Icon name="Settings" size={14} />
                  {importingRoomTypes ? "Loading…" : "Import from Settings"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={addRoomType}
                  className="h-[36px] gap-1.5 border-line-strong text-ink"
                >
                  <Plus size={14} />
                  Add room type
                </Button>
              </div>
            </div>

            {importError && (
              <p className="mt-3 rounded-[8px] bg-warning-soft px-3 py-2 text-xs text-amber-800">
                {importError}
              </p>
            )}

            <div className="mt-4 space-y-3">
              {roomTypes.map((roomType, index) => (
                <div
                  key={roomType.id}
                  className="grid grid-cols-1 gap-3 rounded-[10px] border border-line bg-surface p-3 md:grid-cols-[1.2fr_0.6fr_1.4fr_auto] md:items-end"
                >
                  <div>
                    <Label className={labelClass}>Room type {index + 1}</Label>
                    <Input
                      type="text"
                      placeholder="e.g., Deluxe"
                      value={roomType.name}
                      onChange={(e) => updateRoomType(roomType.id, "name", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <Label className={labelClass}>Max guests</Label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="2"
                      value={roomType.maxOccupancy}
                      onChange={(e) => updateRoomType(roomType.id, "maxOccupancy", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <Label className={labelClass}>Description</Label>
                    <Input
                      type="text"
                      placeholder="Optional note for the team"
                      value={roomType.description ?? ""}
                      onChange={(e) => updateRoomType(roomType.id, "description", e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => deleteRoomType(roomType.id)}
                    className="h-[48px] w-[48px] shrink-0 border-line-strong text-ink-muted hover:text-danger hover:border-danger/30"
                    aria-label={`Delete room type ${roomType.name || index + 1}`}
                  >
                    <Icon name="Trash2" size={16} />
                  </Button>
                </div>
              ))}
              {roomTypes.length === 0 ? (
                <p className="text-xs text-ink-subtle">
                  Add at least one room type so hotels can pick it.
                </p>
              ) : null}
            </div>
          </section>

          {HOTEL_CATEGORY_OPTIONS.map((group) => {
            const rows = hotels.filter((hotel) => hotel.starCategory === group.key);
            const hasContent = rows.some(
              (hotel) => Boolean(hotel.hotelName?.trim() || hotel.city?.trim())
            );
            // Count only hotels that were actually filled in: an empty row that was
            // just added must not read as "1 hotel".
            const filledCount = rows.filter((hotel) =>
              Boolean(hotel.hotelName?.trim() || hotel.city?.trim())
            ).length;
            const categoryOpen = openCategories[group.key] ?? (hasContent || rows.length === 0);
            return (
              <section
                key={group.key}
                id={`hotel-category-${group.key}`}
                className="rounded-lg border border-line overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={categoryOpen}
                  onClick={() => {
                    const next = !categoryOpen;
                    setOpenCategories((prev) => ({ ...prev, [group.key]: next }));
                    if (next) scrollCollapsibleIntoView(`hotel-category-${group.key}`);
                  }}
                  className="flex w-full items-center justify-between gap-3 bg-surface-muted px-5 py-4 text-left"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-ink">{group.label}</span>
                    <span className="mt-0.5 block text-xs text-ink-subtle">
                      {filledCount} hotel{filledCount === 1 ? "" : "s"}
                      {hasContent ? "" : " · no hotels added yet"}
                      {rows.length > filledCount
                        ? ` · ${rows.length - filledCount} unfinished`
                        : ""}
                    </span>
                  </span>
                  <Icon
                    name={categoryOpen ? "ChevronDown" : "ChevronRight"}
                    size={16}
                    className="shrink-0 text-ink-subtle"
                  />
                </button>

                {categoryOpen ? (
                  <div className="space-y-3 p-4">
                {rows.map((hotel, index) => {
                  const open = openHotelId === hotel.id;
                  return (
                    <div
                      key={hotel.id}
                      id={`hotel-card-${hotel.id}`}
                      className="rounded-lg border border-line overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setOpenHotelId(open ? null : hotel.id)}
                        className="flex w-full items-center justify-between gap-3 bg-surface-muted px-5 py-4 text-left"
                      >
                        <span className="min-w-0 text-left">
                          <span className="block truncate text-sm font-bold text-ink">
                            Hotel {index + 1}
                            {hotel.hotelName?.trim() ? ` — ${hotel.hotelName.trim()}` : ""}
                          </span>
                          {(hotel.city?.trim() ||
                            (hotel.visibility && hotel.visibility !== "Frontend visible")) && (
                            <span className="mt-0.5 block truncate text-xs font-normal text-ink-subtle">
                              {[
                                hotel.city?.trim(),
                                hotel.visibility && hotel.visibility !== "Frontend visible"
                                  ? hotel.visibility
                                  : "",
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          )}
                        </span>
                        <Icon
                          name={open ? "ChevronDown" : "ChevronRight"}
                          size={16}
                          className="shrink-0 text-ink-subtle"
                        />
                      </button>
                      {open ? (
                        <div className="space-y-5 p-5">
                          <div className="flex justify-end">
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => deleteHotel(hotel.id)}
                              className="h-[36px] w-[36px] shrink-0 border-line-strong text-ink-muted hover:text-danger hover:border-danger/30"
                              aria-label={`Delete ${hotel.hotelName || "hotel"}`}
                              title="Delete this hotel"
                            >
                              <Icon name="Trash2" size={16} />
                            </Button>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                            <div>
                              <Label className={labelClass}>Hotel name</Label>
                              <Input
                                type="text"
                                placeholder="Enter hotel name"
                                value={hotel.hotelName ?? ""}
                                onChange={(e) => updateHotel(hotel.id, "hotelName", e.target.value)}
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <Label className={labelClass}>City</Label>
                              <Input
                                type="text"
                                placeholder="Enter city"
                                value={hotel.city ?? ""}
                                onChange={(e) => updateHotel(hotel.id, "city", e.target.value)}
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <Label className={labelClass}>Package option</Label>
                              <NativeSelect
                                value={hotel.starCategory ?? group.key}
                                onChange={(e) => {
                                  const next = e.target.value as HotelCategoryKey;
                                  setHotels((prev) =>
                                    prev.map((row) =>
                                      row.id === hotel.id
                                        ? {
                                            ...row,
                                            starCategory: next,
                                            starRating: next.replace("star", ""),
                                          }
                                        : row
                                    )
                                  );
                                }}
                                className={selectClass}
                              >
                                {HOTEL_CATEGORY_OPTIONS.map((option) => (
                                  <option key={option.key} value={option.key}>
                                    {option.label}
                                  </option>
                                ))}
                              </NativeSelect>
                            </div>
                            <div>
                              <Label className={labelClass}>Room type</Label>
                              <NativeSelect
                                value={hotel.roomTypeId ?? ""}
                                onChange={(e) => {
                                  const roomType = roomTypes.find(
                                    (option) => option.id === e.target.value
                                  );
                                  setHotels((prev) =>
                                    prev.map((row) =>
                                      row.id === hotel.id
                                        ? {
                                            ...row,
                                            roomTypeId: roomType?.id ?? "",
                                            roomType: roomType?.name ?? "",
                                            maxOccupancy: roomType?.maxOccupancy ?? "",
                                          }
                                        : row
                                    )
                                  );
                                }}
                                className={selectClass}
                              >
                                <option value="">Select room type</option>
                                {roomTypes
                                  .filter((option) => option.name.trim())
                                  .map((option) => (
                                    <option key={option.id} value={option.id}>
                                      {option.name}
                                      {option.maxOccupancy ? ` · max ${option.maxOccupancy}` : ""}
                                    </option>
                                  ))}
                              </NativeSelect>
                            </div>
                            <div>
                              <Label className={labelClass}>Child policy</Label>
                              <Input
                                type="text"
                                placeholder="e.g., Free under 12"
                                value={hotel.childPolicy ?? ""}
                                onChange={(e) => updateHotel(hotel.id, "childPolicy", e.target.value)}
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <Label className={labelClass}>Max occupancy</Label>
                              <Input
                                type="text"
                                readOnly
                                placeholder="Set on the room type"
                                title="Occupancy comes from the room type configuration above."
                                value={hotel.maxOccupancy ?? ""}
                                className={`${inputClass} bg-surface-muted text-ink-muted`}
                              />
                            </div>
                            <div>
                              <Label className={labelClass}>Address</Label>
                              <Input
                                type="text"
                                placeholder="Hotel full address"
                                value={hotel.address ?? ""}
                                onChange={(e) => updateHotel(hotel.id, "address", e.target.value)}
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <Label className={labelClass}>Google Maps link</Label>
                              <Input
                                type="url"
                                placeholder="https://maps.google.com/..."
                                value={hotel.googleMapsLink ?? ""}
                                onChange={(e) =>
                                  updateHotel(hotel.id, "googleMapsLink", e.target.value)
                                }
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <Label className={labelClass}>Front-end visibility</Label>
                              <NativeSelect
                                value={hotel.visibility ?? "Frontend visible"}
                                onChange={(e) => updateHotel(hotel.id, "visibility", e.target.value)}
                                className={selectClass}
                              >
                                {VISIBILITY_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </NativeSelect>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-6 gap-y-5">
                            <div>
                              <Label className={labelClass}>Hotel notes visibility</Label>
                              <NativeSelect
                                value={hotel.notesVisibility ?? "internal"}
                                onChange={(e) =>
                                  updateHotel(
                                    hotel.id,
                                    "notesVisibility",
                                    e.target.value === "client" ? "client" : "internal"
                                  )
                                }
                                className={selectClass}
                              >
                                <option value="internal">Internally only</option>
                                <option value="client">Client facing</option>
                              </NativeSelect>
                            </div>
                            <div className="lg:col-span-2">
                              <Label className={labelClass}>Hotel Internal Notes</Label>
                              <Textarea
                                rows={3}
                                placeholder="Notes about this hotel. Choose whether clients can see them."
                                value={hotel.internalNotes ?? ""}
                                onChange={(e) =>
                                  updateHotel(hotel.id, "internalNotes", e.target.value)
                                }
                                className="w-full px-4 py-3 text-sm border border-line rounded-lg bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors hover:border-line-strong resize-y min-h-[48px]"
                              />
                            </div>
                          </div>

                          <div className="border-t border-line pt-5">
                            <p className="text-sm font-medium text-ink-soft mb-3">
                              Hotel Features & Status
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <ToggleCard
                                label="Breakfast included"
                                active={hotel.breakfastIncluded ?? false}
                                onChange={(value) =>
                                  updateHotel(hotel.id, "breakfastIncluded", value)
                                }
                              />
                              <ToggleCard
                                label="Halal breakfast"
                                active={hotel.halalBreakfast ?? false}
                                onChange={(value) => updateHotel(hotel.id, "halalBreakfast", value)}
                              />
                              <ToggleCard
                                label="Connecting rooms available"
                                active={hotel.connectingRooms ?? false}
                                onChange={(value) =>
                                  updateHotel(hotel.id, "connectingRooms", value)
                                }
                              />
                              <ToggleCard
                                label="Extra bed"
                                active={hotel.extraBed ?? false}
                                onChange={(value) => updateHotel(hotel.id, "extraBed", value)}
                              />
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                <Button
                  type="button"
                  onClick={() => addHotel(group.key)}
                  className="h-11 px-5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand/90 transition-colors flex items-center gap-2 shadow-sm"
                >
                  <Plus size={16} />
                  Add {group.stars}-star hotel
                </Button>
                  </div>
                ) : null}
              </section>
            );
          })}

          <div className="rounded-lg border border-line p-5">
            <Label className={labelClass}>Hotel disclaimer</Label>
            <p className="mb-3 text-xs text-ink-subtle">
              Shown once beneath the hotel lists on the client-facing website. The default
              wording stays editable, and the toolbar adds bold, italics, lists and links.
            </p>
            <BlogRichTextEditor
              value={disclaimer}
              onChange={setDisclaimer}
              placeholder="Hotels are for reference only, not guaranteed, and subject to availability and supplier confirmation."
              defaultHeight={140}
              minHeight={120}
              maxHeight={320}
              compact
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-[16px] border border-line bg-surface">
        <div className="bg-brand-soft px-5 py-2 text-[10.5px] font-semibold uppercase tracking-wide text-brand-ink">
          Client-facing website preview
        </div>
        <p className="border-b border-line px-5 py-2 text-xs text-ink-muted">
          This is the public Hotels block. Each star option with a Frontend visible hotel gets its
          own list.
          {hiddenFromWebsite > 0
            ? ` ${hiddenFromWebsite} named hotel${hiddenFromWebsite === 1 ? " is" : "s are"} set to stay off the website.`
            : ""}
        </p>
        <div className="px-6 py-6">
          <p className="text-xs uppercase tracking-[0.14em] text-brand">Where you stay</p>
          <h3 className="mt-1 text-2xl font-semibold text-ink">Hotels</h3>
          {clientGroups.length === 0 ? (
            <p className="mt-4 text-sm text-ink-subtle">
              Add a hotel name and set it to Frontend visible to see it in a star category list.
            </p>
          ) : (
            <div className="mt-6 space-y-6">
              {clientGroups.map((group) => (
                <section key={group.key}>
                  <h4 className="text-base font-semibold text-ink">{group.label}</h4>
                  <ul className="mt-2 divide-y divide-line border-y border-line">
                    {group.rows.map((hotel) => (
                      <li key={hotel.id} className="py-3">
                        <p className="text-sm font-semibold text-ink">{hotel.hotelName}</p>
                        {[hotel.city?.trim(), hotel.roomType?.trim()].filter(Boolean).length > 0 ? (
                          <p className="text-sm text-ink-muted">
                            {[hotel.city?.trim(), hotel.roomType?.trim()].filter(Boolean).join(" · ")}
                          </p>
                        ) : null}
                        {hotel.notesVisibility === "client" && hotel.internalNotes?.trim() ? (
                          <p className="mt-1 text-sm text-ink-soft whitespace-pre-wrap">
                            {hotel.internalNotes}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
          <div
            className="prose prose-sm mt-6 max-w-none text-xs italic leading-relaxed text-ink-muted"
            // Hotel disclaimer is authored in the rich-text editor and sanitised here.
            dangerouslySetInnerHTML={{
              __html: sanitizeRichHtml(disclaimer.trim() || DEFAULT_HOTEL_DISCLAIMER),
            }}
          />
        </div>
      </div>

      <div className="bg-surface rounded-lg border border-line px-6 py-4 flex items-center justify-between flex-wrap gap-3">
        <Button type="button" onClick={onPrevious} className={stepPreviousButtonClass}>
          <Icon name="ChevronLeft" size={16} />
          Previous
        </Button>
        <p className="text-xs text-ink-subtle flex-1 text-center">
          Save as you go. Incomplete sections stay as draft.
        </p>
        <Button
          type="button"
          onClick={() =>
            onNext({
              entries: hotels
                // Empty rows the user added but never filled in are not saved.
                .filter(
                  (hotel) =>
                    Boolean(
                      hotel.hotelName?.trim() ||
                      hotel.city?.trim() ||
                      hotel.roomType?.trim() ||
                      hotel.address?.trim() ||
                      hotel.internalNotes?.trim()
                    )
                )
                .map(({ id: _id, ...hotel }) => hotel),
              roomTypes: roomTypes
                .map((roomType) => ({
                  ...roomType,
                  name: roomType.name.trim(),
                  maxOccupancy: roomType.maxOccupancy.trim(),
                  description: roomType.description?.trim() || undefined,
                }))
                .filter((roomType) => roomType.name),
              disclaimer: disclaimer.trim() || DEFAULT_HOTEL_DISCLAIMER,
            })
          }
          disabled={isSaving}
          data-package-step-save=""
          className={stepSaveButtonClass}
        >
          {saveButtonLabel(isSaving)}
          <Icon name="ChevronRight" size={16} />
        </Button>
      </div>
    </div>
  );
}
