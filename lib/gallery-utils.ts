import { text } from "@/lib/site-data";

export interface GalleryEventTypeOption {
  value: string;
  label: string;
}

export const GALLERY_EVENT_TYPE_OPTIONS: readonly GalleryEventTypeOption[] = [
  { value: "All", label: "All categories" },
  { value: "Events", label: "Events" },
  { value: "Campus", label: "Campus" },
  { value: "Sports", label: "Sports" },
  { value: "Activities", label: "Activities" },
  { value: "Hostel", label: "Hostel" },
  { value: "Arts", label: "Arts" },
  { value: "Celebration", label: "Celebration" },
  { value: "Academic", label: "Academic" },
  { value: "Achievements", label: "Achievements" },
  { value: "Competitions", label: "Competitions" },
  { value: "Empowerment", label: "Empowerment" },
  { value: "Awareness", label: "Awareness" },
  { value: "General", label: "General" },
] as const;

export const ALLOWED_ALBUM_EVENT_TYPES = new Set([
  "event",
  "events",
  "campus",
  "sports",
  "activities",
  "hostel",
  "arts",
  "celebration",
  "academic",
  "achievements",
  "competitions",
  "empowerment",
  "partners",
  "awareness",
  "general",
]);

const PRESS_RELEASE_ALIASES = new Set([
  "pressrelease",
  "press_release",
  "press release",
  "press-release",
]);

export function isPressReleaseEventType(rawType: unknown): boolean {
  const normalized = String(rawType || "").trim().toLowerCase();
  return PRESS_RELEASE_ALIASES.has(normalized);
}

export function formatAdminGalleryEventTypeOption(opt: string): string {
  const trimmed = String(opt || "").trim();
  if (!trimmed) return trimmed;
  const lower = trimmed.toLowerCase();
  if (lower === "album" || lower === "albums") {
    return `${trimmed} (All Public Albums)`;
  }
  if (isPressReleaseEventType(trimmed)) {
    return `${trimmed} (Public)`;
  }
  if (ALLOWED_ALBUM_EVENT_TYPES.has(lower)) {
    return `${trimmed} (Public · Album)`;
  }
  return trimmed;
}

export function isStrictlyPublished(
  item: Record<string, unknown>,
  requireBooleanTrue = true,
): boolean {
  if (!item) return false;
  if (requireBooleanTrue) {
    return item.isPublished === true;
  }
  if (item.isPublished === undefined || item.isPublished === null) return true;
  return item.isPublished === true || String(item.isPublished).trim().toLowerCase() === "true";
}

export function isAllowedWebGalleryItem(
  item: Record<string, unknown>,
  requireBooleanTrue = true,
): boolean {
  if (!isStrictlyPublished(item, requireBooleanTrue)) return false;

  const rawType = String(item.eventType || item.album || item.category || "")
    .toLowerCase()
    .trim();
  if (isPressReleaseEventType(rawType)) return false;

  const dir = String(item.directoryName || item.directory || "")
    .toLowerCase()
    .trim();
  if (dir.includes("pressrelease") || dir.includes("press-release")) return false;

  if (rawType) return ALLOWED_ALBUM_EVENT_TYPES.has(rawType);

  if (dir.startsWith("album/")) {
    const sub = dir.slice("album/".length).trim();
    return Boolean(sub) && ALLOWED_ALBUM_EVENT_TYPES.has(sub);
  }

  return false;
}

export function isImageAssetUrl(url: string): boolean {
  if (!url || typeof url !== "string") return false;
  const clean = url.trim().toLowerCase().split(/[?#]/)[0];
  if (!clean) return false;
  if (
    clean.includes("/video/upload/") ||
    clean.includes("/raw/upload/") ||
    clean.includes("youtube.com") ||
    clean.includes("youtu.be")
  ) {
    return false;
  }
  return !/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|rtf|odt|ods|zip|rar|7z|mp4|webm|mov|avi|mkv|m4v|mp3|wav|ogg|m4a|aac|flac)$/i.test(
    clean,
  );
}

export function normalizeDropdownEventType(rawParam?: string | null): string {
  const cleaned = String(rawParam || "").replace(/^\/album\//i, "").trim();
  if (!cleaned) return "All";
  const lower = cleaned.toLowerCase();
  if (lower === "all" || lower === "album" || lower === "albums") return "All";
  if (lower === "event" || lower === "events") return "Events";
  const matched = GALLERY_EVENT_TYPE_OPTIONS.find((opt) => opt.value.toLowerCase() === lower);
  return matched ? matched.value : "All";
}

export function formatEventTypeLabel(rawType?: string, fallbackCategory = "Events"): string {
  let str = String(rawType || "").trim();
  if (str.includes("/")) {
    const parts = str
      .split("/")
      .map((p) => p.trim())
      .filter(Boolean);
    str = parts[parts.length - 1] || str;
  }
  str = str.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
  if (!str) return fallbackCategory;
  if (str.toLowerCase() === "event") return "Events";
  const matched = GALLERY_EVENT_TYPE_OPTIONS.find(
    (opt) => opt.value.toLowerCase() === str.toLowerCase(),
  );
  return matched ? matched.value : str;
}

export function matchesGalleryEventType(itemEventType: string, selectedEventType: string): boolean {
  if (!selectedEventType || selectedEventType === "All") return true;
  const itemLower = String(itemEventType || "").trim().toLowerCase();
  const selectedLower = selectedEventType.trim().toLowerCase();
  if (selectedLower === "events") {
    return itemLower === "events" || itemLower === "event";
  }
  return itemLower === selectedLower;
}

export function cleanEventTitle(rawName?: string, fallbackType?: string): string {
  let str = String(rawName || "").trim();
  if (str.includes("/")) {
    const parts = str
      .split("/")
      .map((p) => p.trim())
      .filter(Boolean);
    str = parts[parts.length - 1] || str;
  }
  str = str.replace(
    /\.(jpg|jpeg|png|webp|gif|svg|avif|pdf|mp4|webm|mov|mp3|wav|doc|docx|xls|xlsx)$/i,
    "",
  );
  str = str.replace(/^(?:(?:upload|cdn|file|img|media)[-_ ]*)?\d{8,}(?:[-_ ]+|$)/i, "").trim();
  str = str.replace(/([a-z])([A-Z])/g, "$1 $2");
  str = str.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();

  if (!str) {
    let fb = String(fallbackType || "School Event").trim();
    if (fb.includes("/")) {
      const parts = fb
        .split("/")
        .map((p) => p.trim())
        .filter(Boolean);
      fb = parts[parts.length - 1] || fb;
    }
    fb = fb.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
    return fb || "School Event";
  }
  return text(str, fallbackType || "School Event");
}
