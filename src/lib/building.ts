import { randomInt } from "node:crypto";
import { addMonths } from "./dates";
import type { ApartmentDoc } from "./types";

// No 0/O or 1/I/L: people read this code aloud and type it by hand.
const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const newInviteCode = () => Array.from({ length: 8 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");

/**
 * Apartments 1..count from the bottom up, `perFloor` on each floor. The first floor may have fewer (an entrance or shops);
 * when more than that is missing, the floors differ and the apartments are spread evenly.
 */
export const newApartments = (buildingId: string, count: number, floors: number, perFloor: number): ApartmentDoc[] => {
  const missing = floors * perFloor - count;
  return Array.from({ length: count }, (_, i) => ({
    _id: `${buildingId}-apt-${i + 1}`, buildingId, number: i + 1, owner: "",
    floor: Math.floor(missing <= perFloor ? (i + missing) / perFloor : (i * floors) / count) + 1,
  }));
};

/** Starts next month once this month's due day has passed, so nobody is overdue on the first day. */
export const firstBilledMonth = (today: string, dueDay: number) =>
  addMonths(today.slice(0, 7), Number(today.slice(8, 10)) > dueDay ? 1 : 0);
