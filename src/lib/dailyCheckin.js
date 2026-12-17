import { load, save } from "./storage.js";

const KEY = "lastCoachCheckin";

export function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function hasCheckedInToday() {
  return load(KEY, "") === todayKey();
}

export function markCheckedInToday() {
  save(KEY, todayKey());
}
