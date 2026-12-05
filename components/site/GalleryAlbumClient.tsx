"use client";

import { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  X,
  Image as ImageIcon,
  Video,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GraduationCap,
} from "lucide-react";
import Link from "next/link";
import { EASE } from "@/lib/motion-presets";
import { cn, getAssetUrl, getCanonicalAssetKey } from "@/lib/utils";
import { homeData, imageUrls, DEFAULT_HERO_IMAGE } from "@/lib/site-data";
import { useSiteData } from "@/components/site/SiteDataProvider";
import { getOptionalApi, unwrapCollection, type ApiRecord, type PaginatedData } from "@/lib/api-client";
import { staticGalleryItems } from "@/data/gallery";
import { UniversalMedia } from "@/components/ui/UniversalMedia";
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
  normalizeDropdownEventType,
} from "@/lib/gallery-utils";

interface AlbumImage {
  src: string;
  alt: string;
  eventName?: string;
  eventType: string;
  date?: string;
  source?: "database" | "datasource";
}

interface GalleryAlbumClientProps {
  mode?: "everything" | "album";
  initialCategoryName?: string;
  initialAlbum?: string;
}

export function GalleryAlbumClient({
  mode = "everything",
  initialCategoryName,
  initialAlbum,
}: GalleryAlbumClientProps) {
  const siteData = useSiteData();
  const home = homeData(siteData);
  const searchParams = useSearchParams();

  const urlEventType = useMemo(() => {
    const rawParam =
      initialCategoryName ||
      initialAlbum ||
      searchParams.get("eventType") ||
      searchParams.get("category") ||
      "";
    return rawParam ? normalizeDropdownEventType(rawParam) : "All";
  }, [searchParams, initialCategoryName, initialAlbum]);

  const [selectedEventType, setSelectedEventType] = useState<string | null>(null);
  const activeEventType = selectedEventType ?? urlEventType;
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [extraApiImages, setExtraApiImages] = useState<AlbumImage[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(12);

  const handleEventTypeChange = (val: string) => {
    setSelectedEventType(val);
    setCurrentPage(1);
    setLightboxIndex(null);
  };

  // Fetch live API gallery items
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
                source: "database" as const,
              }));
          });

        if (isMounted) {
          const seenKeys = new Set<string>();
          const uniqueApiList: AlbumImage[] = [];
          for (const img of fetchedFromDb) {
            const key = getCanonicalAssetKey(img.src);
            if (!key || seenKeys.has(key)) continue;
            seenKeys.add(key);
            uniqueApiList.push(img);
          }
          setExtraApiImages(uniqueApiList);
        }
      } catch (err) {
        console.error("Failed to load live gallery API images:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchLiveGallery();
    return () => {
      isMounted = false;
    };
  }, []);

  const isBackendConnected = siteData.backendConnected !== false;

  // Base gallery images from static datasource (strictly offline fallback only)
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
            source: "datasource" as const,
          }));
      });
  }, [isBackendConnected, siteData, home]);

  // Combine and deduplicate images by canonical asset key
  const allImages = useMemo(() => {
    const combined = isBackendConnected
      ? extraApiImages
      : extraApiImages.length > 0
        ? extraApiImages
        : datasourceImages;
    const seen = new Set<string>();
    const uniqueList: AlbumImage[] = [];

    for (const img of combined) {
      if (!isImageAssetUrl(img.src)) continue;
      const key = getCanonicalAssetKey(img.src);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      uniqueList.push(img);
    }
    return uniqueList;
  }, [isBackendConnected, extraApiImages, datasourceImages]);

  const isAlbumMode = mode === "album";

  // Filtered images based on selected eventType
  const filteredImages = useMemo(() => {
    return allImages.filter((img) => matchesGalleryEventType(img.eventType, activeEventType));
  }, [allImages, activeEventType]);

  const totalItems = filteredImages.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedImages = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredImages.slice(start, start + pageSize);
  }, [filteredImages, safeCurrentPage, pageSize]);

  const handleNextLightbox = () => {
    if (lightboxIndex === null) return;
    setLightboxIndex((prev) => (prev! + 1) % filteredImages.length);
  };

  const handlePrevLightbox = () => {
    if (lightboxIndex === null) return;
    setLightboxIndex((prev) => (prev! - 1 + filteredImages.length) % filteredImages.length);
  };

  // Lock background scrolling when modal is open
  useEffect(() => {
    if (lightboxIndex !== null) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [lightboxIndex]);

  // Keyboard navigation for lightbox (Escape, ArrowLeft, ArrowRight)
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev !== null ? (prev - 1 + filteredImages.length) % filteredImages.length : null,
        );
      } else if (e.key === "ArrowRight") {
        setLightboxIndex((prev) => (prev !== null ? (prev + 1) % filteredImages.length : null));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, filteredImages.length]);

  return (
    <div className="min-h-screen bg-background text-foreground pb-24">
      {/* Signature Indian Public School Hero Banner (Consistent with Dynamic Pages) */}
      <section
        className="relative overflow-hidden py-14 sm:py-18 text-white shadow-xl border-b-2 border-[var(--gold)]/40"
        style={{ background: "var(--gradient-navy, linear-gradient(140deg, #102a4c, #1a5d9c))" }}
      >
        <div className="absolute inset-0 z-0">
          <img
            src={getAssetUrl(DEFAULT_HERO_IMAGE)}
            alt={isAlbumMode ? "Photo Albums" : "Gallery"}
            className="h-full w-full object-cover object-center filter brightness-[0.35] contrast-[1.15] opacity-60 scale-105 transition-transform duration-700 hover:scale-100"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-black/80" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[var(--gold)]/20 via-transparent to-transparent opacity-80 pointer-events-none" />
          <div className="absolute inset-0 bg-black/20 backdrop-blur-[1px]" />
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--gold)] to-transparent opacity-90" />
        </div>

        <div className="container-page relative z-10 max-w-6xl flex flex-col items-start gap-4">
          <nav
            aria-label="Breadcrumb"
            className="inline-flex flex-wrap items-center gap-2.5 border border-[var(--gold)]/40 bg-slate-950/80 px-5 py-2 text-xs font-semibold text-white/95 shadow-2xl backdrop-blur-md sm:text-sm"
            style={{ borderRadius: "var(--badge-radius, 9999px)" }}
          >
            <GraduationCap className="size-4 text-[var(--gold)] shrink-0 mr-0.5" />
            <div className="inline-flex items-center gap-2.5">
              <Link
                href="/"
                className="transition-colors hover:text-[var(--gold)] hover:underline text-white/80"
              >
                Home
              </Link>
            </div>
            <span className="text-[var(--gold)] font-extrabold text-xs sm:text-sm">*</span>
            {isAlbumMode ? (
              <>
                <div className="inline-flex items-center gap-2.5">
                  <Link
                    href="/gallery"
                    className="transition-colors hover:text-[var(--gold)] hover:underline text-white/80"
                  >
                    Gallery
                  </Link>
                </div>
                <span className="text-[var(--gold)] font-extrabold text-xs sm:text-sm">*</span>
                <div className="inline-flex items-center gap-2.5">
                  <span className="font-bold text-[var(--gold)] drop-shadow-sm">
                    Photo Albums
                  </span>
                </div>
              </>
            ) : (
              <div className="inline-flex items-center gap-2.5">
                <span className="font-bold text-[var(--gold)] drop-shadow-sm">Gallery</span>
              </div>
            )}
          </nav>

          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between w-full">
            <div className="space-y-2.5">
              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl drop-shadow-md leading-tight font-[var(--font-display)]">
                {isAlbumMode ? "Photo Albums" : "Gallery"}
              </h1>
            </div>

            {/* Gallery Format Switcher */}
            <div className="flex items-center gap-2 self-start sm:self-auto rounded-xl border border-white/20 bg-black/40 p-1.5 backdrop-blur-md">
              <Link
                href="/gallery/album"
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--gold)] px-3.5 py-1.5 text-xs font-bold text-navy-950 shadow-sm"
              >
                <ImageIcon className="size-3.5" />
                <span>Photos</span>
              </Link>
              <Link
                href="/gallery/videos"
                className="inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Video className="size-3.5" />
                <span>Videos</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Controls & Content Area */}
      <section id="gallery-section" className="container-page mt-8 space-y-6">
        {/* Clean Ribbon Event Type Filter Bar */}
        <div className="rounded-2xl border border-border/70 bg-card px-5 py-4 text-card-foreground shadow-xs sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
                Moments of school
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {loading
                  ? "Loading moments..."
                  : `Showing ${paginatedImages.length} of ${filteredImages.length} moments`}
              </p>
            </div>

            <Select value={activeEventType} onValueChange={handleEventTypeChange}>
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

        {/* Loading Indicator */}
        {loading && (
          <div className="mt-12 flex flex-col items-center justify-center py-12 text-muted-foreground">
            <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <p className="mt-3 text-xs font-medium">Loading high quality photo albums...</p>
          </div>
        )}

        {/* Gallery Grid */}
        {!loading && paginatedImages.length === 0 && (
          <div className="mt-12 rounded-2xl border border-dashed border-border bg-card/50 py-16 text-center text-muted-foreground">
            <ImageIcon className="mx-auto mb-3 size-10 opacity-40" />
            <p className="text-sm font-semibold text-foreground">No photos available</p>
            <p className="mt-1 text-xs text-muted-foreground">
              No published photos were found for this event type.
            </p>
            {activeEventType !== "All" && (
              <button
                type="button"
                onClick={() => handleEventTypeChange("All")}
                className="mt-4 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
              >
                Show All Albums
              </button>
            )}
          </div>
        )}

        {!loading && paginatedImages.length > 0 && (
          <motion.div
            layout
            className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
          >
            <AnimatePresence mode="popLayout">
              {paginatedImages.map((img, pageIdx) => {
                const globalIndex = (safeCurrentPage - 1) * pageSize + pageIdx;
                return (
                  <motion.div
                    key={`${img.src}-${globalIndex}`}
                    layout
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{
                      duration: 0.3,
                      ease: EASE,
                      delay: Math.min(pageIdx * 0.02, 0.3),
                    }}
                    className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                  >
                    <div
                      className="relative aspect-4/3 w-full cursor-pointer overflow-hidden bg-secondary/50"
                      onClick={() => setLightboxIndex(globalIndex)}
                    >
                      <img
                        src={img.src}
                        alt={img.alt}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-108"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                      {/* Event Type Badge */}
                      <span className="absolute top-3 left-3 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md">
                        {img.eventType}
                      </span>

                      {/* Hover Click Action */}
                      <div className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                        <div className="flex size-11 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg backdrop-blur-xs transition-transform duration-300 group-hover:scale-110">
                          <ImageIcon className="size-5 text-primary" />
                        </div>
                      </div>
                    </div>

                    {/* Album Caption Footer */}
                    <div className="flex flex-1 flex-col justify-between p-4 bg-card text-card-foreground">
                      <div>
                        <h3 className="line-clamp-1 text-xs font-bold text-foreground group-hover:text-primary">
                          {img.eventName || img.alt}
                        </h3>
                        <p className="mt-1 flex items-center gap-1.5 line-clamp-1 text-[11px] font-medium text-muted-foreground">
                          <span className="font-semibold text-primary/80">Event:</span>
                          <span className="text-foreground/90 font-medium">
                            {img.eventName || img.alt}
                          </span>
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Pagination Bar */}
        {!loading && totalItems > 0 && (
          <div className="mt-12 flex flex-col items-center justify-between gap-4 rounded-2xl border border-border bg-card text-card-foreground p-4 shadow-xs sm:flex-row sm:px-6">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded-lg border border-border bg-secondary px-2 py-1 text-xs font-semibold text-foreground outline-none focus:border-primary"
                >
                  <option value={12}>12</option>
                  <option value={24}>24</option>
                  <option value={48}>48</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeCurrentPage <= 1}
                onClick={() => {
                  setCurrentPage((prev) => Math.max(1, prev - 1));
                  const el = document.getElementById("gallery-section");
                  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="flex items-center gap-1 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-all hover:bg-secondary disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="size-4" />
                <span>Previous</span>
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - safeCurrentPage) <= 1)
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev && p - prev > 1;
                    return (
                      <div key={p} className="flex items-center gap-1">
                        {showEllipsis && (
                          <span className="px-1 text-xs text-muted-foreground">...</span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentPage(p);
                            const el = document.getElementById("gallery-section");
                            if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                          }}
                          className={cn(
                            "flex size-8 items-center justify-center rounded-xl text-xs font-semibold transition-all",
                            safeCurrentPage === p
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "border border-border bg-card text-foreground hover:bg-secondary",
                          )}
                        >
                          {p}
                        </button>
                      </div>
                    );
                  })}
              </div>

              <button
                type="button"
                disabled={safeCurrentPage >= totalPages}
                onClick={() => {
                  setCurrentPage((prev) => Math.min(totalPages, prev + 1));
                  const el = document.getElementById("gallery-section");
                  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="flex items-center gap-1 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-all hover:bg-secondary disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxIndex !== null && filteredImages[lightboxIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-slate-950/95 p-3 sm:p-4 backdrop-blur-md overflow-hidden select-none"
            onClick={() => setLightboxIndex(null)}
          >
            {/* Top Bar */}
            <div
              className="flex w-full max-w-6xl shrink-0 items-center justify-between py-2 text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col min-w-0 pr-4">
                <span className="text-xs font-medium text-slate-400">
                  Image {lightboxIndex + 1} of {filteredImages.length}
                </span>
                <span className="text-sm font-semibold text-white truncate max-w-xs sm:max-w-lg">
                  {filteredImages[lightboxIndex].alt}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <a
                  href={filteredImages[lightboxIndex].src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <ExternalLink className="size-3.5" />
                  <span>Open Original</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  className="flex size-9 items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:bg-white/20 cursor-pointer"
                  title="Close preview"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Main Lightbox Content with Prev/Next Controls */}
            <div
              className="relative flex flex-1 min-h-0 w-full max-w-6xl items-center justify-center py-2"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Prev Button */}
              {filteredImages.length > 1 && (
                <button
                  type="button"
                  onClick={handlePrevLightbox}
                  className="absolute left-2 sm:left-4 z-20 flex size-11 items-center justify-center rounded-full bg-slate-900/80 text-white shadow-lg backdrop-blur-xs transition-transform hover:scale-110 hover:bg-primary cursor-pointer"
                  title="Previous image"
                >
                  <ChevronLeft className="size-6" />
                </button>
              )}

              {/* Universal Media Lightbox Preview */}
              <div className="flex h-full w-full min-h-0 items-center justify-center p-1 sm:p-2">
                <UniversalMedia
                  key={filteredImages[lightboxIndex].src}
                  src={filteredImages[lightboxIndex].src}
                  alt={filteredImages[lightboxIndex].alt}
                  title={filteredImages[lightboxIndex].alt}
                  objectFit="contain"
                  controls
                  autoPlay
                  containerClassName="flex items-center justify-center max-h-[70vh] sm:max-h-[72vh] w-auto max-w-full rounded-2xl border border-slate-800 bg-slate-950/80 shadow-2xl overflow-hidden"
                  className="max-h-[70vh] sm:max-h-[72vh] w-auto max-w-full object-contain"
                />
              </div>

              {/* Next Button */}
              {filteredImages.length > 1 && (
                <button
                  type="button"
                  onClick={handleNextLightbox}
                  className="absolute right-2 sm:right-4 z-20 flex size-11 items-center justify-center rounded-full bg-slate-900/80 text-white shadow-lg backdrop-blur-xs transition-transform hover:scale-110 hover:bg-primary cursor-pointer"
                  title="Next image"
                >
                  <ChevronRight className="size-6" />
                </button>
              )}
            </div>

            {/* Bottom Caption Bar */}
            <div
              className="flex w-full max-w-2xl shrink-0 items-center justify-between rounded-xl bg-white/10 px-5 py-2.5 text-center text-xs text-slate-200 backdrop-blur-md shadow-md mt-1"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="truncate mr-3">
                <span className="font-semibold text-gold">Event Type: </span>
                {filteredImages[lightboxIndex].eventType}
              </div>
              <div className="truncate">
                <span className="font-semibold text-gold">Event: </span>
                {cleanEventTitle(
                  filteredImages[lightboxIndex].eventName || filteredImages[lightboxIndex].alt,
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
