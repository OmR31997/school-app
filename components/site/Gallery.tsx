"use client";

import { useMemo, useState, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { SectionHeading } from "@/components/site/Reveal";
import { EASE } from "@/lib/motion-presets";
import { cn, getCanonicalAssetKey } from "@/lib/utils";
import { homeData, imageUrls, imageUrl, text } from "@/lib/site-data";
import { useSiteData } from "@/components/site/SiteDataProvider";
import { getOptionalApi, unwrapCollection } from "@/lib/api-client";
import { staticGalleryItems } from "@/data/gallery";

type Category =
  | "Campus"
  | "Events"
  | "Sports"
  | "Activities"
  | "Hostel"
  | "Arts"
  | "Infrastructure"
  | "Celebration"
  | "Academic";

const CATEGORIES: ("All" | Category)[] = [
  "All",
  "Campus",
  "Events",
  "Sports",
  "Activities",
  "Hostel",
  "Arts",
  "Infrastructure",
  "Celebration",
  "Academic",
];

interface AlbumImage {
  src: string;
  alt: string;
  eventName?: string;
  eventType: string;
  category: Category | "Banners";
}

const ALLOWED_ALBUM_EVENT_TYPES = new Set([
  "events",
  "campus",
  "sports",
  "activities",
  "hostel",
  "arts",
  "infrastructure",
  "celebration",
  "academic",
  "achievements",
  "competitions",
  "empowerment",
  "partners",
  "awareness",
  "banners",
  "general",
]);

function isAllowedAlbumItem(item: Record<string, unknown>): boolean {
  if (!item) return false;
  if (item.isPublished === false || String(item.isPublished) === "false") return false;
  const rawType = String(item.eventType || item.album || item.category || "").toLowerCase().trim();
  if (rawType) return ALLOWED_ALBUM_EVENT_TYPES.has(rawType);
  const dir = String(item.directoryName || item.directory || "").toLowerCase().trim();
  if (dir.startsWith("album/")) {
    const sub = dir.slice("album/".length).trim();
    return Boolean(sub) && ALLOWED_ALBUM_EVENT_TYPES.has(sub);
  }
  return false;
}

function isImageAssetUrl(url: string): boolean {
  if (!url || typeof url !== "string") return false;
  const clean = url.trim().toLowerCase().split(/[?#]/)[0];
  if (!clean) return false;
  if (clean.includes("/video/upload/") || clean.includes("/raw/upload/")) return false;
  return !/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|rtf|odt|ods|zip|rar|7z|mp4|webm|mov|avi|mkv|m4v|mp3|wav|ogg|m4a|aac|flac)$/i.test(clean);
}

function cleanEventTitle(rawName?: string, fallbackType?: string): string {
  let str = String(rawName || "").trim();
  if (str.includes("/")) {
    const parts = str.split("/").map((p) => p.trim()).filter(Boolean);
    str = parts[parts.length - 1] || str;
  }
  str = str.replace(/([a-z])([A-Z])/g, "$1 $2");
  str = str.replace(/[_-]+/g, " ").trim();

  if (
    !str ||
    str.toLowerCase() === "album" ||
    str.toLowerCase() === "cloudinary album" ||
    str.toLowerCase() === "school album" ||
    /\.(jpg|jpeg|png|webp|gif|svg|avif|pdf|mp4)$/i.test(str) ||
    /^upload-\d+$/i.test(str) ||
    /^cdn-\d+$/i.test(str) ||
    str.toLowerCase().startsWith("facility-") ||
    str.toLowerCase().startsWith("banner_") ||
    str.toLowerCase().startsWith("hero-") ||
    /^file_[a-z0-9]+$/i.test(str)
  ) {
    let fb = String(fallbackType || "School Event").trim();
    if (fb.includes("/")) {
      const parts = fb.split("/").map((p) => p.trim()).filter(Boolean);
      fb = parts[parts.length - 1] || fb;
    }
    fb = fb.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
    return (!fb || fb.toLowerCase() === "album") ? "School Event" : fb;
  }
  return text(str, fallbackType || "School Event");
}

function formatEventTypeLabel(rawType?: string, fallbackCategory?: string): string {
  let str = String(rawType || "").trim();
  if (str.includes("/")) {
    const parts = str.split("/").map((p) => p.trim()).filter(Boolean);
    str = parts[parts.length - 1] || str;
  }
  str = str.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
  return str || fallbackCategory || "Events";
}

function mapEventTypeToCategory(rawType: unknown): Category {
  const t = text(rawType, "Events").trim();
  const clean = t.replace(/^\/?album\/?/i, "").trim();
  const matched = CATEGORIES.find((c) => c.toLowerCase() === clean.toLowerCase());
  if (matched && matched !== "All") return matched as Category;

  const lower = t.toLowerCase();
  if (lower.includes("sports") || lower.includes("winner")) return "Sports";
  if (
    lower.includes("activity") ||
    lower.includes("skill") ||
    lower.includes("experiential") ||
    lower.includes("training") ||
    lower.includes("trip") ||
    lower.includes("speech") ||
    lower.includes("competition") ||
    lower.includes("empowerment")
  ) {
    return "Activities";
  }
  if (lower.includes("hostel")) return "Hostel";
  if (lower.includes("art") || lower.includes("cultural")) return "Arts";
  if (lower.includes("infra")) return "Infrastructure";
  if (lower.includes("celebrat")) return "Celebration";
  if (lower.includes("academ")) return "Academic";
  if (lower.includes("campus") || lower.includes("building") || lower.includes("partner")) return "Campus";
  return "Events";
}



export function Gallery() {
  const siteData = useSiteData();
  const home = homeData(siteData);

  const [extraApiImages, setExtraApiImages] = useState<AlbumImage[]>([]);

  useEffect(() => {
    let isMounted = true;
    const fetchLiveGallery = async () => {
      try {
        const galleryRes = await getOptionalApi<any>("/gallery?limit=500&isPublished=true&eventType=Album");
        const dbItems = unwrapCollection<any>(galleryRes);

        const fetchedFromDb: AlbumImage[] = (Array.isArray(dbItems) ? dbItems : [])
          .filter((item) => isAllowedAlbumItem(item))
          .flatMap((item: any) => {
            const rawEventType = String(item.eventType || item.category || "Events").trim();
            const cat = mapEventTypeToCategory(rawEventType);
            const eventTypeLabel = formatEventTypeLabel(rawEventType, cat);
            const title = cleanEventTitle(item.eventName || item.title || eventTypeLabel, cat);
            const urls = Array.isArray(item.fileUrl)
              ? item.fileUrl
              : typeof item.fileUrl === "string" && item.fileUrl.trim()
                ? [item.fileUrl]
                : [];
            return urls
              .filter((u: string) => isImageAssetUrl(u))
              .map((u: string) => ({
                src: u,
                alt: title,
                eventName: title,
                eventType: eventTypeLabel,
                category: cat,
              }));
          });

        if (isMounted) {
          const seenApiKeys = new Set<string>();
          const uniqueApiList: AlbumImage[] = [];
          for (const img of fetchedFromDb) {
            const key = getCanonicalAssetKey(img.src);
            if (!key || seenApiKeys.has(key)) continue;
            seenApiKeys.add(key);
            uniqueApiList.push(img);
          }
          setExtraApiImages(uniqueApiList);
        }
      } catch (err) {
        console.error("Failed to load live gallery API images:", err);
      }
    };

    fetchLiveGallery();
    return () => {
      isMounted = false;
    };
  }, []);

  const isBackendConnected = siteData.backendConnected !== false;

  const datasourceImages = useMemo(() => {
    if (isBackendConnected) return [];
    const rawGallery = siteData.galleryItems?.length
      ? siteData.galleryItems
      : ((home.gallery as Record<string, unknown>[])?.length
          ? (home.gallery as Record<string, unknown>[])
          : (staticGalleryItems as unknown as Record<string, unknown>[]));
    const list = Array.isArray(rawGallery) ? (rawGallery as Record<string, unknown>[]) : [];

    const galleryMapped = list
      .filter((item) => isAllowedAlbumItem(item))
      .flatMap((item) => {
        const rawEventType = String(item.eventType || "Events").trim();
        const cat = mapEventTypeToCategory(rawEventType);
        const eventTypeLabel = formatEventTypeLabel(rawEventType, cat);
        const eventName = cleanEventTitle(item.eventName as string, eventTypeLabel || cat);
        return imageUrls(item)
          .filter((url) => isImageAssetUrl(url))
          .map((url) => ({
            src: url,
            alt: eventName,
            eventName,
            eventType: eventTypeLabel,
            category: cat,
          }));
      });

    const bannerObj = (home.banner as Record<string, unknown>) ?? {};
    const bannerUrls = Array.isArray(bannerObj.fileUrls) ? bannerObj.fileUrls : [];
    const bannerMapped: AlbumImage[] = bannerUrls
      .map((file, idx) => ({
        src: imageUrl(file),
        alt: `School Banner Image ${idx + 1}`,
        eventName: `School Banner Image ${idx + 1}`,
        eventType: "Banners",
        category: "Campus" as Category,
      }))
      .filter((img) => isImageAssetUrl(img.src));

    return [...galleryMapped, ...bannerMapped];
  }, [isBackendConnected, siteData, home]);

  // Combined & deduplicated album images
  const allAlbumImages = useMemo(() => {
    const sourceImages = isBackendConnected ? extraApiImages : (extraApiImages.length > 0 ? extraApiImages : datasourceImages);
    const seen = new Set<string>();
    const uniqueList: AlbumImage[] = [];

    for (const img of sourceImages) {
      if (!isImageAssetUrl(img.src)) continue;
      const key = getCanonicalAssetKey(img.src);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      uniqueList.push(img);
    }
    return uniqueList;
  }, [extraApiImages, datasourceImages, siteData.backendConnected]);

  const [active, setActive] = useState<Category | "All">("All");
  const [lightbox, setLightbox] = useState<number | null>(null);

  const shownAll = useMemo(
    () =>
      allAlbumImages.filter(
        (i) =>
          active === "All" ||
          i.category.toLowerCase() === active.toLowerCase() ||
          i.eventType.toLowerCase() === active.toLowerCase()
      ),
    [active, allAlbumImages],
  );

  // Show a preview subset (max 9 images) on homepage, as user specified "not need to show all"
  const homepageShown = useMemo(() => shownAll.slice(0, 9), [shownAll]);

  return (
    <section id="gallery" className="py-20 lg:py-32">
      <div className="container-page">
        <SectionHeading
          eyebrow="Gallery"
          title="Moments from around the school"
          description="A glimpse of campus, classrooms, competitions and celebrations through the year."
        />

        <div className="mt-10 flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setActive(c)}
              className={cn(
                "relative rounded-full px-4 py-2 text-sm font-medium transition-colors",
                active === c ? "text-primary-foreground" : "text-foreground hover:bg-secondary",
              )}
            >
              {active === c ? (
                <motion.span
                  layoutId="gallery-pill"
                  className="absolute inset-0 rounded-full bg-primary"
                  transition={{ duration: 0.4, ease: EASE }}
                />
              ) : null}
              <span className="relative">{c}</span>
            </button>
          ))}
        </div>

        <motion.div layout className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {homepageShown.map((img, i) => (
              <motion.button
                key={`${img.src}-${i}`}
                layout
                type="button"
                onClick={() => setLightbox(homepageShown.indexOf(img))}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.45, ease: EASE, delay: i * 0.03 }}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-xl text-left"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-secondary/50">
                  <img
                    src={img.src}
                    alt={img.alt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  <span className="absolute top-3 left-3 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md">
                    {img.category}
                  </span>
                </div>
                <div className="p-3.5 flex flex-col justify-between flex-1">
                  <h3 className="line-clamp-1 text-xs font-bold text-foreground group-hover:text-primary">
                    {img.eventName || img.alt}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1.5 line-clamp-1 text-[11px] font-medium text-slate-500">
                    <span className="font-semibold text-primary/80">Event:</span>
                    <span className="text-foreground/90 font-medium">{cleanEventTitle(img.eventName || img.alt)}</span>
                  </p>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        </motion.div>

        <div className="mt-12 text-center">
          <Link
            href={active !== "All" ? `/album/${encodeURIComponent(active.toLowerCase())}` : "/gallery/album"}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lift transition-all hover:-translate-y-0.5 hover:shadow-xl"
          >
            <span>{active !== "All" ? `Explore ${active} Photo Albums` : "Explore All Photo Albums"}</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>

      <AnimatePresence>
        {lightbox !== null && homepageShown[lightbox] ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] grid place-items-center bg-navy-deep/90 p-4 backdrop-blur-sm"
            onClick={() => setLightbox(null)}
            role="dialog"
            aria-modal="true"
          >
            <motion.img
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              src={homepageShown[lightbox].src}
              alt={homepageShown[lightbox].alt}
              className="max-h-[82vh] w-auto max-w-full rounded-2xl object-contain shadow-lift"
            />
            <button
              type="button"
              aria-label="Close image"
              onClick={() => setLightbox(null)}
              className="absolute top-5 right-5 grid size-11 place-items-center rounded-full border border-navy-foreground/30 text-navy-foreground transition-colors hover:bg-navy-foreground/15"
            >
              <X className="size-5" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

