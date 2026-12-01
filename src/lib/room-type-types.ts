export const ROOM_TYPES_TABLE = "tbl_room_types";
export const ROOM_TYPES_API_PATH = "/api/room-types";

export type RoomTypeStatus = "active" | "inactive";

/** Yes / no / on request answers used by the room type configuration. */
export type RoomTypeFlag = "yes" | "no" | "on_request";

export const ROOM_TYPE_STATUS_OPTIONS: { value: RoomTypeStatus; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export const ROOM_TYPE_FLAG_OPTIONS: { value: RoomTypeFlag; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "on_request", label: "On request" },
];

export interface RoomTypeRecord {
  id: number;
  name: string;
  max_adults: number;
  max_children: number;
  max_occupancy: number;
  room_size: string | null;
  bed_configuration: string | null;
  connecting_rooms: RoomTypeFlag;
  child_sharing_bed: RoomTypeFlag;
  single_supplement: RoomTypeFlag;
  description: string | null;
  display_order: number;
  status: RoomTypeStatus;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateRoomTypeInput {
  name: string;
  max_adults?: number;
  max_children?: number;
  max_occupancy?: number;
  room_size?: string | null;
  bed_configuration?: string | null;
  connecting_rooms?: RoomTypeFlag;
  child_sharing_bed?: RoomTypeFlag;
  single_supplement?: RoomTypeFlag;
  description?: string | null;
  display_order?: number;
  status?: RoomTypeStatus;
}

export type UpdateRoomTypeInput = Partial<CreateRoomTypeInput>;

export interface ListRoomTypesParams {
  search?: string;
  status?: RoomTypeStatus | "all";
  activeOnly?: boolean;
}

export interface ListRoomTypesResult {
  items: RoomTypeRecord[];
  total: number;
}

/** Seeds written by scripts/migrate-add-room-types.sql, kept here for reference. */
export const DEFAULT_ROOM_TYPES: CreateRoomTypeInput[] = [
  {
    name: "Single Room",
    max_adults: 1,
    max_children: 0,
    max_occupancy: 1,
    bed_configuration: "1 single bed",
    display_order: 1,
  },
  {
    name: "Double or Twin Room",
    max_adults: 2,
    max_children: 1,
    max_occupancy: 3,
    bed_configuration: "1 double bed or 2 twin beds",
    display_order: 2,
  },
  {
    name: "Triple Room",
    max_adults: 3,
    max_children: 1,
    max_occupancy: 4,
    bed_configuration: "1 double bed + 1 single bed",
    display_order: 3,
  },
  {
    name: "Quad or Family Room",
    max_adults: 4,
    max_children: 2,
    max_occupancy: 6,
    connecting_rooms: "on_request",
    display_order: 4,
  },
];

export interface GuestOccupancy {
  adults: number;
  children: number;
}

/**
 * A room type is offered only when the whole party fits inside both the adult
 * limit, the child limit, and the total occupancy limit.
 */
export function roomTypeFitsGuests(type: RoomTypeRecord, guests: GuestOccupancy): boolean {
  const adults = Math.max(0, Math.trunc(guests.adults || 0));
  const children = Math.max(0, Math.trunc(guests.children || 0));
  if (adults === 0 && children === 0) return false;
  if (adults > type.max_adults) return false;
  if (children > type.max_children) return false;
  return adults + children <= type.max_occupancy;
}

export interface RoomSelectionOption {
  roomType: RoomTypeRecord;
  /** True when this room fits the adults and children entered by the client. */
  fits: boolean;
  /** Shown on the website when the room only fits with supplier confirmation. */
  onRequest: boolean;
}

/**
 * Returns the active room types ordered so the best fit comes first, e.g.
 * 1 adult -> Single Room, 2 adults -> Double or Twin, 3 adults -> Triple,
 * 4 adults -> Quad or Family Room.
 */
export function selectRoomTypesForGuests(
  types: RoomTypeRecord[],
  guests: GuestOccupancy
): RoomSelectionOption[] {
  return types
    .filter((type) => type.status === "active")
    .map((roomType) => ({
      roomType,
      fits: roomTypeFitsGuests(roomType, guests),
      onRequest:
        roomTypeFitsGuests(roomType, guests) &&
        (roomType.connecting_rooms === "on_request" ||
          roomType.child_sharing_bed === "on_request"),
    }))
    .filter((option) => option.fits)
    .sort(
      (a, b) =>
        a.roomType.max_occupancy - b.roomType.max_occupancy ||
        a.roomType.display_order - b.roomType.display_order
    );
}
