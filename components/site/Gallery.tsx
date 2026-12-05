"use client";

import { useMemo, useState, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Image as ImageIcon, X } from "lucide-react";
import Link from "next/link";
import { SectionHeading } from "@/components/site/Reveal";
import { EASE } from "@/lib/motion-presets";
import { getCanonicalAssetKey } from "@/lib/utils";
import { homeData, imageUrls } from "@/lib/site-data";
import { useSiteData } from "@/components/site/SiteDataProvider";
import { getOptionalApi, unwrapCollection, type ApiRecord, type PaginatedData } from "@/lib/api-client";
import { staticGalleryItems } from "@/data/gallery";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GALLERY_EVENT_TYPE_OPTIONS,
  cleanEventTitle,
  formatEventTypeLabel,
  isAllowedWebGalleryItem,
  isImageAssetUrl,
  matchesGalleryEventType,
} from "@/lib/gallery-utils";

interface AlbumImage {
  src: string;
  alt: string;
  eventName?: string;
  eventType: string;
}

export function Gallery() {
  const siteData = useSiteData();
  const home = homeData(siteData);

  const [extraApiImages, setExtraApiImages] = useState<AlbumImage[]>([]);
  const [activeEventType, setActiveEventType] = useState<string>("All");
  const [lightbox, setLightbox] = useState<number | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchLiveGallery = async () => {
      try {
        const galleryRes = await getOptionalApi<ApiRecord[] | PaginatedData<ApiRecord>>(
          "/gallery?limit=500&isPublished=true&eventType=Album",
        );
        const dbItems = unwrapCollection<ApiRecord>(galleryRes);

        const fetchedFromDb: AlbumImage[] = (Array.isArray(dbItems) ? dbItems : [])
          .filter((item) => isAllowedWebGalleryItem(item, true))
          .flatMap((item) => {
            const rawEventType = String(item.eventType || item.category || "Events").trim();
            const eventTypeLabel = formatEventTypeLabel(rawEventType, "Events");
            const rawTitle =
              typeof item.eventName === "string"
                ? item.eventName
                : typeof item.title === "string"
                  ? item.title
                  : eventTypeLabel;
            const title = cleanEventTitle(rawTitle, eventTypeLabel);
            const urls = Array.isArray(item.fileUrl)
              ? item.fileUrl
              : typeof item.fileUrl === "string" && item.fileUrl.trim()
                ? [item.fileUrl]
                : [];
            return urls
              .filter((u): u is string => typeof u === "string" && isImageAssetUrl(u))
              .map((u) => ({
                src: u,
                alt: title,
                eventName: title,
                eventType: eventTypeLabel,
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
      : (home.gallery as Record<string, unknown>[])?.length
        ? (home.gallery as Record<string, unknown>[])
        : (staticGalleryItems as unknown as Record<string, unknown>[]);
    const list = Array.isArray(rawGallery) ? (rawGallery as Record<string, unknown>[]) : [];

    return list
      .filter((item) => isAllowedWebGalleryItem(item, false))
      .flatMap((item) => {
        const rawEventType = String(item.eventType || "Events").trim();
        const eventTypeLabel = formatEventTypeLabel(rawEventType, "Events");
        const eventName = cleanEventTitle(item.eventName as string, eventTypeLabel);
        return imageUrls(item)
          .filter((url) => isImageAssetUrl(url))
          .map((url) => ({
            src: url,
            alt: eventName,
            eventName,
            eventType: eventTypeLabel,
          }));
      });
  }, [isBackendConnected, siteData, home]);

  // Combined & deduplicated album images
  const allAlbumImages = useMemo(() => {
    const sourceImages = isBackendConnected
      ? extraApiImages
      : extraApiImages.length > 0
        ? extraApiImages
        : datasourceImages;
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
  }, [extraApiImages, datasourceImages, isBackendConnected]);

  const shownAll = useMemo(
    () =>
      allAlbumImages.filter((i) => matchesGalleryEventType(i.eventType, activeEventType)),
    [activeEventType, allAlbumImages],
  );

  // Show a preview subset (max 9 images) on homepage
  const homepageShown = useMemo(() => shownAll.slice(0, 9), [shownAll]);

  return (
    <section id="gallery" className="py-20 lg:py-32">
      <div className="container-page">
        <SectionHeading
          eyebrow="Gallery"
          title="Moments from around the school"
          description="A glimpse of campus, classrooms, competitions and celebrations through the year."
        />

        <div className="mt-10 rounded-2xl border border-border/70 bg-card px-5 py-4 text-card-foreground shadow-xs sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
                Moments of school
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Showing {homepageShown.length} of {shownAll.length} moments
              </p>
            </div>

            <Select
              value={activeEventType}
              onValueChange={(val) => {
                setActiveEventType(val);
                setLightbox(null);
              }}
            >
              <SelectTrigger
                aria-label="Filter gallery by event type"
                className="h-10 w-full rounded-xl border-border/80 bg-background px-4 text-xs font-medium text-foreground shadow-none transition-colors hover:border-border focus:ring-1 focus:ring-primary/30 sm:w-[220px] sm:text-sm"
              >
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent className="border-border bg-card text-card-foreground">
                {GALLERY_EVENT_TYPE_OPTIONS.map((opt) => (
                  <SelectItem
                    key={opt.value}
                    value={opt.value}
                    className="text-xs font-medium focus:bg-secondary focus:text-foreground sm:text-sm"
                  >
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {homepageShown.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-card/50 py-14 text-center text-muted-foreground">
            <ImageIcon className="mx-auto mb-3 size-9 opacity-40" />
            <p className="text-sm font-semibold text-foreground">No photos available</p>
            <p className="mt-1 text-xs text-muted-foreground">
              No published photos were found for this event type.
            </p>
          </div>
        ) : (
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
                      {img.eventType}
                    </span>
                  </div>
                  <div className="p-3.5 flex flex-col justify-between flex-1">
                    <h3 className="line-clamp-1 text-xs font-bold text-foreground group-hover:text-primary">
                      {img.eventName || img.alt}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1.5 line-clamp-1 text-[11px] font-medium text-slate-500">
                      <span className="font-semibold text-primary/80">Event:</span>
                      <span className="text-foreground/90 font-medium">
                        {cleanEventTitle(img.eventName || img.alt)}
                      </span>
                    </p>
                  </div>
                </motion.button>
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        <div className="mt-12 text-center">
          <Link
            href={
              activeEventType !== "All"
                ? `/gallery/album?eventType=${encodeURIComponent(activeEventType)}`
                : "/gallery/album"
            }
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lift transition-all hover:-translate-y-0.5 hover:shadow-xl"
          >
            <span>
              {activeEventType !== "All"
                ? `Explore ${activeEventType} Photo Albums`
                : "Explore All Photo Albums"}
            </span>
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
