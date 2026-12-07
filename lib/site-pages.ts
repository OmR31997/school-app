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

export function slugifyMenuSegment(value?: unknown): string {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractMenuParentId(parentId: unknown): string {
  if (!parentId) return "";
  if (typeof parentId === "object" && parentId !== null) {
    const obj = parentId as Record<string, unknown>;
    return String(obj._id || obj.id || obj.publicId || obj.menuId || "").trim();
  }
  return String(parentId).trim();
}

function buildMenuLookup(items: Array<Record<string, unknown>>): Map<string, Record<string, unknown>> {
  const map = new Map<string, Record<string, unknown>>();
  for (const item of items || []) {
    if (!item || typeof item !== "object") continue;
    for (const key of ["_id", "id", "publicId", "menuId", "slug"]) {
      const val = item[key];
      if (val !== undefined && val !== null && String(val).trim()) {
        map.set(String(val).trim(), item);
      }
    }
  }
  return map;
}

/**
 * Resolves ancestor menu slugs from root (Level 1) down to direct parent.
 */
export function getMenuAncestorSlugs(
  parentId: unknown,
  allMenuItems: Array<Record<string, unknown>>,
): string[] {
  let currParentId = extractMenuParentId(parentId);
  if (!currParentId) return [];

  const lookup = buildMenuLookup(allMenuItems);
  const visited = new Set<string>();
  const ancestors: string[] = [];

  for (let depth = 0; depth < 6 && currParentId; depth++) {
    const parent = lookup.get(currParentId);
    if (!parent) break;

    const visitKey = String(parent._id || parent.id || parent.publicId || parent.menuId || currParentId);
    if (visited.has(visitKey)) break;
    visited.add(visitKey);

    const seg =
      slugifyMenuSegment(parent.slug) ||
      slugifyMenuSegment(parent.title) ||
      slugifyMenuSegment(parent.menuId);
    if (seg) {
      ancestors.unshift(seg);
    }

    currParentId = extractMenuParentId(parent.parentId);
  }

  return ancestors;
}

/**
 * Builds the canonical URL path for a menu item following its parent hierarchy:
 * - Level 1 root: `/<slug>` (or `/` for `home`)
 * - Level 2/3 child: `/<level1-slug>/<level2-slug>/<page-or-item-slug>`
 */
export function buildMenuInheritancePath({
  title,
  slug,
  parentId,
  allMenuItems = [],
  leafSlug,
}: {
  title?: unknown;
  slug?: unknown;
  parentId?: unknown;
  allMenuItems?: Array<Record<string, unknown>>;
  leafSlug?: unknown;
}): string {
  const ancestors = getMenuAncestorSlugs(parentId, allMenuItems);
  const ownSlug =
    slugifyMenuSegment(leafSlug) ||
    slugifyMenuSegment(slug) ||
    slugifyMenuSegment(title);

  if (ancestors.length > 0) {
    const segments = ownSlug ? [...ancestors, ownSlug] : ancestors;
    return `/${segments.join("/")}`;
  }

  if (!ownSlug || ownSlug === "home") return "/";
  return `/${ownSlug}`;
}

/**
 * Checks whether a Page Management record uses its default `/pages/<slug>` URL (or empty URL).
 */
export function isDefaultPageTargetUrl(page: Record<string, unknown>): boolean {
  const slug = slugifyMenuSegment(page.slug) || slugifyMenuSegment(page.title);
  const raw = String(page.targetUrl || "").trim();
  if (!raw) return true;
  const normalized = normalizePageUrl(raw);
  return Boolean(slug && normalized === `/pages/${slug}`);
}

export interface MenuPageOption extends SitePageOption {
  pageSlug: string;
  isDefaultPage: boolean;
}

/**
 * Maps published Page Management (`pages` collection) records to dropdown options
 * for Navigation Menus, applying the menu inheritance path when a page uses its
 * default `/pages/<slug>` URL and is linked under a parent menu item.
 */
export function mapPublishedPagesForMenu(
  pages: Array<Record<string, unknown>>,
  {
    parentId,
    allMenuItems = [],
    excludeUrls = new Set<string>(),
  }: {
    parentId?: unknown;
    allMenuItems?: Array<Record<string, unknown>>;
    excludeUrls?: Set<string>;
  } = {},
): MenuPageOption[] {
  const seen = new Set<string>(excludeUrls);
  const result: MenuPageOption[] = [];
  const hasParent = getMenuAncestorSlugs(parentId, allMenuItems).length > 0;

  for (const p of pages || []) {
    if (!p || typeof p !== "object") continue;
    const isPublished = p.isPublished !== false && String(p.isPublished) !== "false";
    if (!isPublished) continue;

    const pageSlug = slugifyMenuSegment(p.slug) || slugifyMenuSegment(p.title);
    const isDefaultPage = isDefaultPageTargetUrl(p);
    const rawUrl = String(p.targetUrl || (pageSlug ? `/pages/${pageSlug}` : "")).trim();
    const baseUrl = normalizePageUrl(rawUrl);

    const url =
      hasParent && isDefaultPage && pageSlug
        ? buildMenuInheritancePath({ parentId, allMenuItems, leafSlug: pageSlug })
        : baseUrl;

    if (!url || seen.has(url)) continue;

    seen.add(url);
    result.push({
      title: String(p.title || p.heading || url).trim(),
      url,
      pageSlug,
      isDefaultPage,
      group: "Dynamic Pages",
    });
  }

  return result.sort((a, b) => a.title.localeCompare(b.title));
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
