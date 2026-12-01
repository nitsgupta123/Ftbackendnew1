"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Icon } from "@/components/ui/icons";
import {
  createRoomType,
  deleteRoomType,
  listRoomTypes,
  updateRoomType,
} from "@/lib/room-type-api";
import {
  ROOM_TYPE_FLAG_OPTIONS,
  ROOM_TYPE_STATUS_OPTIONS,
  selectRoomTypesForGuests,
  type CreateRoomTypeInput,
  type RoomTypeFlag,
  type RoomTypeRecord,
  type RoomTypeStatus,
} from "@/lib/room-type-types";

type FormState = {
  name: string;
  max_adults: string;
  max_children: string;
  max_occupancy: string;
  room_size: string;
  bed_configuration: string;
  connecting_rooms: RoomTypeFlag;
  child_sharing_bed: RoomTypeFlag;
  single_supplement: RoomTypeFlag;
  description: string;
  display_order: string;
  status: RoomTypeStatus;
};

const EMPTY_FORM: FormState = {
  name: "",
  max_adults: "2",
  max_children: "0",
  max_occupancy: "2",
  room_size: "",
  bed_configuration: "",
  connecting_rooms: "on_request",
  child_sharing_bed: "yes",
  single_supplement: "no",
  description: "",
  display_order: "0",
  status: "active",
};

function toForm(record: RoomTypeRecord): FormState {
  return {
    name: record.name,
    max_adults: String(record.max_adults),
    max_children: String(record.max_children),
    max_occupancy: String(record.max_occupancy),
    room_size: record.room_size ?? "",
    bed_configuration: record.bed_configuration ?? "",
    connecting_rooms: record.connecting_rooms,
    child_sharing_bed: record.child_sharing_bed,
    single_supplement: record.single_supplement,
    description: record.description ?? "",
    display_order: String(record.display_order),
    status: record.status,
  };
}

function toPayload(form: FormState): CreateRoomTypeInput {
  return {
    name: form.name.trim(),
    max_adults: Number(form.max_adults || 0),
    max_children: Number(form.max_children || 0),
    max_occupancy: Number(form.max_occupancy || 0),
    room_size: form.room_size.trim() || null,
    bed_configuration: form.bed_configuration.trim() || null,
    connecting_rooms: form.connecting_rooms,
    child_sharing_bed: form.child_sharing_bed,
    single_supplement: form.single_supplement,
    description: form.description.trim() || null,
    display_order: Number(form.display_order || 0),
    status: form.status,
  };
}

const inputClass =
  "w-full h-[42px] px-3 text-sm border border-line rounded-[10px] bg-surface text-ink placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand";
const labelClass = "block text-xs font-semibold text-ink mb-1.5";

export default function RoomTypesPanel() {
  const [items, setItems] = useState<RoomTypeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [adults, setAdults] = useState("2");
  const [children, setChildren] = useState("0");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listRoomTypes();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load room types");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const eligible = useMemo(
    () =>
      selectRoomTypesForGuests(items, {
        adults: Number(adults || 0),
        children: Number(children || 0),
      }),
    [items, adults, children]
  );

  const update = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }));

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleEdit = (record: RoomTypeRecord) => {
    setEditingId(record.id);
    setForm(toForm(record));
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Room type name is required");
      return;
    }
    setSaving(true);
    try {
      const payload = toPayload(form);
      if (editingId) {
        await updateRoomType(editingId, payload);
        toast.success("Room type updated");
      } else {
        await createRoomType(payload);
        toast.success("Room type created");
      }
      resetForm();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save room type");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record: RoomTypeRecord) => {
    if (!window.confirm(`Delete "${record.name}"? Hotels already linked keep their saved text.`)) {
      return;
    }
    try {
      await deleteRoomType(record.id);
      toast.success("Room type deleted");
      if (editingId === record.id) resetForm();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete room type");
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-100 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)] gap-6">
        <div className="rounded-lg border border-line bg-surface p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-ink">
              {editingId ? "Edit room type" : "Add room type"}
            </h2>
            {editingId && (
              <Button type="button" onClick={resetForm} variant="destructive" className="h-8 px-3 text-xs">
                Cancel
              </Button>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <Label className={labelClass} htmlFor="room-type-name">
                Room type name
              </Label>
              <Input
                id="room-type-name"
                value={form.name}
                onChange={(e) => update({ name: e.target.value })}
                placeholder="Example: Double or Twin Room"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className={labelClass} htmlFor="room-type-adults">
                  Max adults
                </Label>
                <Input
                  id="room-type-adults"
                  type="number"
                  min={0}
                  value={form.max_adults}
                  onChange={(e) => update({ max_adults: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <Label className={labelClass} htmlFor="room-type-children">
                  Max children
                </Label>
                <Input
                  id="room-type-children"
                  type="number"
                  min={0}
                  value={form.max_children}
                  onChange={(e) => update({ max_children: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <Label className={labelClass} htmlFor="room-type-occupancy">
                  Max occupancy
                </Label>
                <Input
                  id="room-type-occupancy"
                  type="number"
                  min={1}
                  value={form.max_occupancy}
                  onChange={(e) => update({ max_occupancy: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className={labelClass} htmlFor="room-type-size">
                  Room size
                </Label>
                <Input
                  id="room-type-size"
                  value={form.room_size}
                  onChange={(e) => update({ room_size: e.target.value })}
                  placeholder="Example: 32 sqm"
                  className={inputClass}
                />
              </div>
              <div>
                <Label className={labelClass} htmlFor="room-type-order">
                  Display order
                </Label>
                <Input
                  id="room-type-order"
                  type="number"
                  min={0}
                  value={form.display_order}
                  onChange={(e) => update({ display_order: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <Label className={labelClass} htmlFor="room-type-beds">
                Bed configuration
              </Label>
              <Input
                id="room-type-beds"
                value={form.bed_configuration}
                onChange={(e) => update({ bed_configuration: e.target.value })}
                placeholder="Example: 1 double bed or 2 twin beds"
                className={inputClass}
              />
            </div>


            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className={labelClass} htmlFor="room-type-connecting">
                  Connecting room
                </Label>
                <NativeSelect
                  id="room-type-connecting"
                  value={form.connecting_rooms}
                  onChange={(e) =>
                    update({ connecting_rooms: e.target.value as RoomTypeFlag })
                  }
                  className={inputClass}
                >
                  {ROOM_TYPE_FLAG_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label className={labelClass} htmlFor="room-type-sharing">
                  Child sharing bed
                </Label>
                <NativeSelect
                  id="room-type-sharing"
                  value={form.child_sharing_bed}
                  onChange={(e) =>
                    update({ child_sharing_bed: e.target.value as RoomTypeFlag })
                  }
                  className={inputClass}
                >
                  {ROOM_TYPE_FLAG_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label className={labelClass} htmlFor="room-type-supplement">
                  Single supplement
                </Label>
                <NativeSelect
                  id="room-type-supplement"
                  value={form.single_supplement}
                  onChange={(e) =>
                    update({ single_supplement: e.target.value as RoomTypeFlag })
                  }
                  className={inputClass}
                >
                  {ROOM_TYPE_FLAG_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div>
              <Label className={labelClass} htmlFor="room-type-description">
                Room description
              </Label>
              <Textarea
                id="room-type-description"
                value={form.description}
                onChange={(e) => update({ description: e.target.value })}
                className="min-h-[90px] w-full px-3 py-2 text-sm border border-line rounded-[10px] bg-surface"
              />
            </div>

            <div>
              <Label className={labelClass} htmlFor="room-type-status">
                Status
              </Label>
              <NativeSelect
                id="room-type-status"
                value={form.status}
                onChange={(e) => update({ status: e.target.value as RoomTypeStatus })}
                className={inputClass}
              >
                {ROOM_TYPE_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <Button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="h-10 w-full rounded-[10px] bg-navy text-sm font-semibold text-white hover:bg-navy/90 disabled:opacity-50"
            >
              <Icon name="Plus" size={15} className="mr-1.5" />
              {saving ? "Saving…" : editingId ? "Update room type" : "Add room type"}
            </Button>
          </div>
        </div>


        <div className="space-y-6">
          <div className="rounded-lg border border-line bg-surface p-6">
            <h2 className="mb-1 text-base font-bold text-ink">Room types</h2>
            <p className="mb-4 text-xs text-ink-muted">
              Saved once here, then selected per hotel in the package Hotels section.
            </p>

            {loading ? (
              <p className="text-sm text-ink-muted">Loading room types…</p>
            ) : items.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No room types yet. Add Single, Double or Twin, Triple, and Quad or Family to start.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-muted">
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Adults</th>
                      <th className="py-2 pr-3">Children</th>
                      <th className="py-2 pr-3">Total</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((record) => (
                      <tr key={record.id} className="border-b border-line last:border-0">
                        <td className="py-2.5 pr-3 font-medium text-ink">{record.name}</td>
                        <td className="py-2.5 pr-3 text-ink-soft">{record.max_adults}</td>
                        <td className="py-2.5 pr-3 text-ink-soft">{record.max_children}</td>
                        <td className="py-2.5 pr-3 text-ink-soft">{record.max_occupancy}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              record.status === "active"
                                ? "bg-success-soft text-success"
                                : "bg-surface-muted text-ink-muted"
                            }`}
                          >
                            {record.status === "active" ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(record)}
                              className="rounded-md p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
                              aria-label={`Edit ${record.name}`}
                            >
                              <Icon name="Pencil" size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(record)}
                              className="rounded-md p-1.5 text-ink-subtle hover:bg-danger-soft hover:text-danger"
                              aria-label={`Delete ${record.name}`}
                            >
                              <Icon name="Trash2" size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>


          <div className="rounded-lg border border-line bg-surface p-6">
            <h2 className="mb-1 text-base font-bold text-ink">Room selection check</h2>
            <p className="mb-4 text-xs text-ink-muted">
              Enter the adults and children a client selects to see which room types the website
              should offer.
            </p>
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div className="w-24">
                <Label className={labelClass} htmlFor="preview-adults">
                  Adults
                </Label>
                <Input
                  id="preview-adults"
                  type="number"
                  min={0}
                  value={adults}
                  onChange={(e) => setAdults(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="w-24">
                <Label className={labelClass} htmlFor="preview-children">
                  Children
                </Label>
                <Input
                  id="preview-children"
                  type="number"
                  min={0}
                  value={children}
                  onChange={(e) => setChildren(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            {eligible.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No active room type fits this party. Add a room type with a higher occupancy.
              </p>
            ) : (
              <ul className="space-y-2">
                {eligible.map((option) => (
                  <li
                    key={option.roomType.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-ink">{option.roomType.name}</span>
                    <span className="text-xs text-ink-muted">
                      {option.roomType.max_adults} adults · {option.roomType.max_children}{" "}
                      children · {option.roomType.max_occupancy} total
                      {option.onRequest ? " · on request" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

