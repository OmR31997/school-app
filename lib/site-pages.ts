import { formatHref } from "./utils";

export interface SitePageOption {
  title: string;
  url: string;
  group: "Fixed Website Pages" | "Homepage Sections" | "Dynamic Pages";
}

/**
 * Canonical built-in Next.js public routes that exist directly in `app/(public)/`.
 */
export const FIXED_SITE_PAGES: SitePageOption[] = [
  { title: "Home", url: "/", group: "Fixed Website Pages" },
  { title: "Admissions", url: "/admission", group: "Fixed Website Pages" },
  { title: "Picture & Photo Album", url: "/gallery/album", group: "Fixed Website Pages" },
  // { title: "Photo & Picture Gallery", url: "/gallery", group: "Fixed Website Pages" },
  { title: "Video Gallery", url: "/gallery/videos", group: "Fixed Website Pages" },
  { title: "Mandatory Disclosure", url: "/mandatory-disclosure", group: "Fixed Website Pages" },
  { title: "Career Opportunities", url: "/academics/careers", group: "Fixed Website Pages" },
  { title: "Press Releases", url: "/press-release", group: "Fixed Website Pages" },
  { title: "Contact Us", url: "/contact-us", group: "Fixed Website Pages" },
];

/**
 * Built-in homepage section anchor links.
 */
export const HOME_SECTION_PAGES: SitePageOption[] = [
  { title: "About Us (Section)", url: "/#about", group: "Homepage Sections" },
  { title: "Academics (Section)", url: "/#academics", group: "Homepage Sections" },
  { title: "Admissions (Section)", url: "/#admissions", group: "Homepage Sections" },
  { title: "Campus Life (Section)", url: "/#campus-life", group: "Homepage Sections" },
  { title: "Infrastructure (Section)", url: "/#infrastructure", group: "Homepage Sections" },
  { title: "Student Life (Section)", url: "/#student-life", group: "Homepage Sections" },
  { title: "Gallery (Section)", url: "/#gallery", group: "Homepage Sections" },
  { title: "Admission Enquiry (Section)", url: "/#enquiry", group: "Homepage Sections" },
  { title: "Contact Us (Section)", url: "/#contact", group: "Homepage Sections" },
];

/**
 * Normalizes a CMS Page `targetUrl` or slug into a clean path or external URL
 * without converting plain page slugs like "about" into section hashes ("/#about").
 */
export function normalizePageUrl(rawUrl?: unknown): string {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return "";

  if (
    /^(?:https?:|\/\/|mailto:|tel:|sms:)/i.test(trimmed) ||
    /^\/+(?:https?:|\/\/|www\.)/i.test(trimmed)
  ) {
    return formatHref(trimmed);
  }

  if (trimmed.startsWith("#")) {
    return `/${trimmed}`;
  }

  if (trimmed === "/gallery-album" || trimmed === "gallery-album") {
    return "/gallery/album";
  }

  if (trimmed.startsWith("/")) {
    return trimmed;
  }

  return `/${trimmed}`;
}

/**
 * Maps published Page Management (`pages` collection) records to dropdown options.
 */
export function mapPublishedPagesToOptions(
  pages: Array<Record<string, unknown>>,
  excludeUrls: Set<string> = new Set(),
): SitePageOption[] {
  const seen = new Set<string>(excludeUrls);
  const result: SitePageOption[] = [];

  for (const p of pages || []) {
    if (!p || typeof p !== "object") continue;
    const isPublished = p.isPublished !== false && String(p.isPublished) !== "false";
    if (!isPublished) continue;

    const rawUrl = String(p.targetUrl || (p.slug ? `/pages/${p.slug}` : "")).trim();
    const url = normalizePageUrl(rawUrl);
    if (!url || seen.has(url)) continue;

    seen.add(url);
    result.push({
      title: String(p.title || p.heading || url).trim(),
      url,
      group: "Dynamic Pages",
    });
  }

  return result.sort((a, b) => a.title.localeCompare(b.title));
}
