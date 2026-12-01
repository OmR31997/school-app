"use client";

import { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { X, Search, Image as ImageIcon, Video, ChevronLeft, ChevronRight, Download, ExternalLink, Filter, LayoutGrid, GraduationCap } from "lucide-react";
import Link from "next/link";
import { EASE } from "@/lib/motion-presets";
import { cn, getAssetUrl, getCanonicalAssetKey } from "@/lib/utils";
import { homeData, imageUrls, imageUrl, text, DEFAULT_HERO_IMAGE } from "@/lib/site-data";
import { useSiteData } from "@/components/site/SiteDataProvider";
import { getOptionalApi, unwrapCollection } from "@/lib/api-client";
import { staticGalleryItems } from "@/data/gallery";
import { UniversalMedia, detectMediaType } from "@/components/ui/UniversalMedia";

type Category =
  | "All"
  | "Campus"
  | "Events"
  | "Sports"
  | "Activities"
  | "Hostel"
  | "Arts"
  | "Infrastructure"
  | "Celebration"
  | "Academic"
  | "Banners";

const CATEGORIES: Category[] = [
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
  "Banners",
];

interface AlbumImage {
  src: string;
  alt: string;
  eventName?: string;
  category: Category;
  album: string;
  directory?: string;
  directoryName?: string;
  date?: string;
  source?: "database" | "cloudinary" | "datasource";
}

const FORBIDDEN_TERMS = [
  "staff",
  "staffs",
  "teacher",
  "teachers",
  "faculty",
  "student",
  "students",
  "profile",
  "profiles",
  "avatar",
  "avatars",
  "press",
  "pressrelease",
  "press-release",
  "press_release",
  "news release",
  "media release",
  "press_doc",
  "setting",
  "settings",
  "school-settings",
  "school_settings",
  "assets/settings",
  "assets/Settings",
  "review",
  "reviews",
  "album/reviews",
  "others",
  "other",
  "/others",
  "album/others",
  "assets/others",
  "visual editor",
  "visual editor picked",
  "visual-editor-picked",
  "visual_editor_picked",
  "visualeditor",
  "document",
  "documents",
  "/documents",
  "/document",
  "documents/general",
  "documents/admission",
  "documents/career",
  "documents/staff",
  "admissiondocuments",
  "admission_documents",
  "assets/documents",
  "assets/document",
  "popupbanner",
  "popup_banner",
  "popup-banner",
  "pop-up-banner",
  "album/popupbanner",
  "album/home",
  "album/news",
];

function isStaffStudentOrPressItem(item: Record<string, unknown>): boolean {
  if (!item) return false;
  const type = String(item.eventType || item.type || item.directory || "").toLowerCase().trim();
  const name = String(item.eventName || item.title || item.name || item.album || "").toLowerCase().trim();
  const cat = String(item.category || "").toLowerCase().trim();
  const dir = String(item.directoryName || item.directory || item.folder || "").toLowerCase().trim();
  const tags = Array.isArray(item.tags)
    ? item.tags.map((t) => String(t).toLowerCase())
    : [String(item.tags || "").toLowerCase()];

  if (
    dir.includes("document") ||
    type.includes("document") ||
    cat.includes("document") ||
    item.mimeType === "application/pdf"
  ) {
    return true;
  }

  const urls = Array.isArray(item.fileUrl)
    ? item.fileUrl
    : typeof item.fileUrl === "string"
      ? [item.fileUrl]
      : [];
  if (urls.some((u: any) => typeof u === "string" && (u.toLowerCase().includes("/documents/") || u.toLowerCase().includes("/document/")))) {
    return true;
  }

  if (FORBIDDEN_TERMS.some((term) =>
    type === term || type.includes(`${term}_`) || type.includes(`_${term}`) || type.includes(term) ||
    cat === term || cat.includes(term) ||
    dir === term || dir.includes(term)
  )) {
    return true;
  }
  if (FORBIDDEN_TERMS.some((term) => tags.some((tag) => tag.includes(term)))) return true;
  if (
    name.includes("staff photo") ||
    name.includes("student photo") ||
    name.includes("staff profile") ||
    name.includes("student profile") ||
    name.includes("press release") ||
    name.includes("press document") ||
    name.includes("setting") ||
    name.includes("review") ||
    name.includes("visual editor") ||
    name.includes("visual-editor") ||
    name.includes("visual_editor") ||
    name.includes("others") ||
    name.includes("document")
  ) {
    return true;
  }
  return false;
}

function isStaffStudentOrPressUrl(url: string): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();

  // Exclude non-image file extensions if any
  if (
    lower.endsWith(".pdf") ||
    lower.endsWith(".doc") ||
    lower.endsWith(".docx") ||
    lower.endsWith(".mp4") ||
    lower.endsWith(".xls") ||
    lower.endsWith(".xlsx") ||
    lower.endsWith(".ppt") ||
    lower.endsWith(".pptx") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".csv") ||
    lower.endsWith(".zip") ||
    lower.includes(".pdf?") ||
    lower.includes(".doc?") ||
    lower.includes(".docx?")
  ) {
    return true;
  }

  if (lower.includes("/settings/icons") || lower.includes("settings/icons")) {
    return true;
  }

  const forbiddenSubstrings = [
    "/staff/",
    "/staffs/",
    "/student/",
    "/students/",
    "/profiles/",
    "/avatars/",
    "/press/",
    "/pressrelease/",
    "/settings/",
    "/Settings/",
    "/assets/settings/",
    "/assets/Settings/",
    "/review/",
    "/reviews/",
    "/assets/review/",
    "/assets/Review/",
    "/others/",
    "/Others/",
    "/assets/others/",
    "/assets/Others/",
    "/documents/",
    "/Documents/",
    "/assets/documents/",
    "/assets/Documents/",
    "/document/",
    "/Document/",
    "/assets/document/",
    "/assets/Document/",
    "admissiondocuments",
    "others",
    "visual_editor",
    "visual-editor",
    "visual editor",
    "visualeditor",
    "staff_photo",
    "student_photo",
    "staff-photo",
    "student-photo",
    "staff_profile",
    "student_profile",
    "press_release",
    "press-release",
    "pressrelease",
    "press_doc",
    "press-doc",
    "review",
    "review_1",
    "review_2",
    "review_3",
    "logo",
    "favicon",
  ];

  const containsForbidden = forbiddenSubstrings.some((sub) => lower.includes(sub));
  if (containsForbidden && !lower.includes("campus") && !lower.includes("building")) {
    return true;
  }
  return false;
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

function cleanAlbumName(rawAlbum?: string, rawDir?: string, fallbackCategory?: string): string {
  let albumStr = String(rawAlbum || "").trim();
  if (
    albumStr.toLowerCase() === "cloudinary album" ||
    albumStr.toLowerCase() === "album" ||
    albumStr.toLowerCase().startsWith("album/") ||
    !albumStr
  ) {
    const dir = String(rawDir || "").trim();
    if (dir.toLowerCase().includes("album")) {
      const parts = dir.replace(/^[/\\]+|[/\\]+$/g, "").split(/[/\\]+/);
      const idx = parts.findIndex((p) => p.toLowerCase() === "album");
      if (idx !== -1 && parts[idx + 1]) {
        albumStr = parts[idx + 1];
      }
    }
  }
  if (!albumStr || albumStr.toLowerCase() === "cloudinary album" || albumStr.toLowerCase() === "album") {
    albumStr = fallbackCategory || "Events";
  }
  if (albumStr.includes("/")) {
    const parts = albumStr.split("/").map((p) => p.trim()).filter(Boolean);
    albumStr = parts[parts.length - 1] || albumStr;
  }
  albumStr = albumStr.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
  return (!albumStr || albumStr.toLowerCase() === "album") ? (fallbackCategory || "Events") : albumStr;
}

function mapEventTypeToCategory(rawType: unknown): Category {
  const t = text(rawType, "Events").trim();
  const clean = t.replace(/^\/?album\/?/i, "").trim();
  const matched = CATEGORIES.find((c) => c.toLowerCase() === clean.toLowerCase());
  if (matched && matched !== "All") return matched as Category;

  const lower = t.toLowerCase();
  if (lower.includes("banner") || lower.includes("hero")) return "Banners";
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

  const [activeCategory, setActiveCategory] = useState<Category>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [extraApiImages, setExtraApiImages] = useState<AlbumImage[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(12);

  // Sync category filter from URL query parameter or path prop (e.g. /album/Campus or /gallery-album?category=Campus)
  useEffect(() => {
    const rawParam =
      initialCategoryName ||
      searchParams.get("category") ||
      searchParams.get("dir") ||
      searchParams.get("directory") ||
      searchParams.get("album") ||
      "";
    if (rawParam) {
      const cleaned = rawParam.replace(/^\/album\//i, "").trim();
      const matched = CATEGORIES.find((c) => c.toLowerCase() === cleaned.toLowerCase());
      if (matched) {
        setActiveCategory(matched);
      }
    }
  }, [searchParams, initialCategoryName]);

  // Fetch live API gallery items & Cloudinary resources
  useEffect(() => {
    let isMounted = true;
    const fetchLiveGallery = async () => {
      try {
        const [galleryRes, cdnRes] = await Promise.all([
          getOptionalApi<any>("/gallery?limit=500"),
          getOptionalApi<any>("/uploads/cloudinary-resources"),
        ]);

        const dbItems = unwrapCollection<any>(galleryRes);
        const cdnItems = unwrapCollection<any>(cdnRes);

        const fetchedFromDb: AlbumImage[] = (Array.isArray(dbItems) ? dbItems : [])
          .filter((item) => {
            if (isStaffStudentOrPressItem(item)) return false;
            const dir = String(item.directoryName || item.directory || "").toLowerCase().trim();
            const alb = String(item.album || "").toLowerCase().trim();
            const src = Array.isArray(item.fileUrl) ? item.fileUrl[0] : item.fileUrl;
            const srcStr = String(src || "").toLowerCase();
            return dir.includes("album") || (alb.length > 0 && alb !== "others") || srcStr.includes("/album/");
          })
          .flatMap((item: any) => {
            const dir = String(item.directoryName || item.directory || "").trim();
            const cat = mapEventTypeToCategory(item.album || item.eventType || item.category || dir);
            const albumName = cleanAlbumName(item.album, dir, cat);
            const title = cleanEventTitle(item.eventName || item.title || albumName, cat);
            const urls = Array.isArray(item.fileUrl)
              ? item.fileUrl
              : typeof item.fileUrl === "string" && item.fileUrl.trim()
                ? [item.fileUrl]
                : [];
            return urls
              .filter((u: string) => !isStaffStudentOrPressUrl(u))
              .map((u: string) => ({
                src: u,
                alt: title,
                eventName: title,
                category: cat,
                album: albumName,
                directory: dir || `Album/${albumName}`,
                directoryName: dir || `Album/${albumName}`,
                source: "database" as const,
              }));
          });

        const fetchedFromCdn: AlbumImage[] = (Array.isArray(cdnItems) ? cdnItems : [])
          .filter((item) => {
            if (isStaffStudentOrPressItem(item)) return false;
            const folderStr = String(item.folder || item.category || "").toLowerCase().trim();
            const pubId = String(item.public_id || item.id || "").toLowerCase().trim();
            return folderStr.includes("album") || pubId.includes("/album/");
          })
          .map((item: any) => {
            const url = item.secure_url || item.url || item.fileUrl || "";
            const folderStr = String(item.folder || item.category || "").trim();
            const cat = mapEventTypeToCategory(folderStr);
            const dir = folderStr.startsWith("/album/") || folderStr.startsWith("album/")
              ? folderStr
              : `/album/${folderStr.replace(/^.*?album\/?/i, "")}`;
            const rawTitle = item.public_id ? item.public_id.split("/").pop() || "" : "";
            const albumName = cleanAlbumName(item.folder || item.category, dir, cat);
            const title = cleanEventTitle(rawTitle || item.title, albumName || cat);
            return {
              src: url,
              alt: title,
              category: cat,
              album: albumName,
              directory: dir,
              directoryName: dir,
              source: "cloudinary" as const,
            };
          })
          .filter((img) => img.src && !isStaffStudentOrPressUrl(img.src));

        if (isMounted) {
          const seenKeys = new Set<string>();
          const uniqueApiList: AlbumImage[] = [];
          // When database records exist, strictly use them to match Admin panel and prevent duplicate/unwanted cloud-datasource files!
          const primarySource = fetchedFromDb.length > 0 ? fetchedFromDb : fetchedFromCdn;
          for (const img of primarySource) {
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

  // Base gallery images from siteData (cloud-datasource fallback)
  const datasourceImages = useMemo(() => {
    const rawGallery = siteData.galleryItems?.length
      ? siteData.galleryItems
      : ((home.gallery as Record<string, unknown>[])?.length
          ? (home.gallery as Record<string, unknown>[])
          : (staticGalleryItems as unknown as Record<string, unknown>[]));
    const list = Array.isArray(rawGallery) ? (rawGallery as Record<string, unknown>[]) : [];

    const galleryMapped = list
      .filter((item) => {
        if (isStaffStudentOrPressItem(item)) return false;
        const dir = String(item.directoryName || item.directory || "").toLowerCase().trim();
        const alb = String((item as any).album || "").toLowerCase().trim();
        return dir.includes("album") || (alb.length > 0 && alb !== "others");
      })
      .flatMap((item) => {
        const dir = String(item.directoryName || item.directory || "").trim();
        const cat = mapEventTypeToCategory((item as any).album || item.eventType);
        const albumName = cleanAlbumName((item as any).album as string, dir, cat);
        const eventName = cleanEventTitle(item.eventName as string, albumName || cat);
        return imageUrls(item)
          .filter((url) => !isStaffStudentOrPressUrl(url))
          .map((url) => ({
            src: url,
            alt: eventName,
            category: cat,
            album: albumName,
            directory: dir || `Album/${albumName}`,
            directoryName: dir || `Album/${albumName}`,
            source: "datasource" as const,
          }));
      });

    // Also include home banner images
    const bannerObj = (home.banner as Record<string, unknown>) ?? {};
    const bannerUrls = Array.isArray(bannerObj.fileUrls) ? bannerObj.fileUrls : [];
    const bannerMapped: AlbumImage[] = bannerUrls
      .map((file, idx) => ({
        src: imageUrl(file),
        alt: `School Banner Image ${idx + 1}`,
        category: "Banners" as Category,
        album: "Hero Campus Banners",
        directory: "/album/banners",
        directoryName: "/album/banners",
        source: "datasource" as const,
      }))
      .filter((img) => img.src && !isStaffStudentOrPressUrl(img.src));

    return [...galleryMapped, ...bannerMapped];
  }, [siteData, home]);

  // Combine and deduplicate images by canonical asset key
  const allImages = useMemo(() => {
    // When API images are present, strictly use them instead of mixing in cloud-datasource fallback
    const combined = extraApiImages.length > 0 ? extraApiImages : datasourceImages;
    const seen = new Set<string>();
    const uniqueList: AlbumImage[] = [];

    for (const img of combined) {
      if (!img.src || isStaffStudentOrPressUrl(img.src)) continue;
      const key = getCanonicalAssetKey(img.src);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      uniqueList.push(img);
    }
    return uniqueList;
  }, [extraApiImages, datasourceImages]);

  const isAlbumMode = mode === "album";

  // Filtered images based on mode (/gallery-album vs /gallery), active category, and search query
  const filteredImages = useMemo(() => {
    return allImages.filter((img) => {
      const dirPath = (img.directoryName || img.directory || "").toLowerCase().trim();
      const albumName = (img.album || "").toLowerCase().trim();
      const altText = (img.alt || "").toLowerCase().trim();
      const srcUrl = (img.src || "").toLowerCase().trim();

      if (
        dirPath.includes("document") ||
        dirPath.includes("documents") ||
        albumName.includes("document") ||
        albumName.includes("documents") ||
        srcUrl.includes("/documents") ||
        srcUrl.includes("/document") ||
        dirPath.includes("others") ||
        albumName.includes("others") ||
        srcUrl.includes("/others") ||
        dirPath.includes("visual editor") ||
        dirPath.includes("visual-editor") ||
        dirPath.includes("visual_editor") ||
        albumName.includes("visual editor") ||
        albumName.includes("visual-editor") ||
        albumName.includes("visual_editor") ||
        altText.includes("visual editor") ||
        altText.includes("visual-editor") ||
        altText.includes("visual_editor") ||
        srcUrl.includes("visual-editor") ||
        srcUrl.includes("visual_editor") ||
        srcUrl.includes("visual editor")
      ) {
        return false;
      }

      // In public web portal, strictly ONLY show images which include directory name "album" or have a valid album name
      const isAlbumItem =
        dirPath.includes("album") ||
        srcUrl.includes("/album/") ||
        srcUrl.includes("/album") ||
        (Boolean(albumName) && !["others", "general document", "document", "documents"].includes(albumName));

      if (!isAlbumItem) {
        return false;
      }

      // On /gallery-album (mode === "album"), STRICTLY show images belonging to albums
      if (isAlbumMode) {
        const isForbiddenFolder =
          dirPath.includes("/staff") ||
          dirPath.includes("/press") ||
          dirPath.includes("/documents") ||
          dirPath.includes("/logos");

        if (isForbiddenFolder) return false;

        const isExplicitAlbum =
          dirPath.includes("album") ||
          srcUrl.includes("/album/") ||
          Boolean(albumName);

        const isAlbumCategory = [
          "Campus",
          "Events",
          "Sports",
          "Activities",
          "Hostel",
          "Arts",
          "Infrastructure",
          "Celebration",
          "Academic",
          "Achievements",
          "Competitions",
          "Empowerment",
          "Partners",
          "Awareness",
          "Banners",
        ].map((s) => s.toLowerCase()).includes(img.category.toLowerCase());

        if (!isExplicitAlbum && !isAlbumCategory) {
          return false;
        }
      }

      const matchesCategory =
        activeCategory === "All" ||
        img.category.toLowerCase() === activeCategory.toLowerCase() ||
        img.album.toLowerCase() === activeCategory.toLowerCase() ||
        (img.directoryName && img.directoryName.toLowerCase().includes(activeCategory.toLowerCase())) ||
        (img.directory && img.directory.toLowerCase().includes(activeCategory.toLowerCase()));

      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        img.alt.toLowerCase().includes(query) ||
        img.album.toLowerCase().includes(query) ||
        img.category.toLowerCase().includes(query) ||
        (img.directoryName && img.directoryName.toLowerCase().includes(query)) ||
        (img.directory && img.directory.toLowerCase().includes(query));

      return matchesCategory && matchesSearch;
    });
  }, [allImages, activeCategory, searchQuery, isAlbumMode]);

  // Reset to page 1 whenever activeCategory, searchQuery, or mode changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, searchQuery, mode]);

  const totalItems = filteredImages.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedImages = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredImages.slice(start, start + pageSize);
  }, [filteredImages, currentPage, pageSize]);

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
        setLightboxIndex((prev) => (prev !== null ? (prev - 1 + filteredImages.length) % filteredImages.length : null));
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
                <span className="font-bold text-[var(--gold)] drop-shadow-sm">
                  Gallery
                </span>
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
        {/* Search & Categories Bar */}
        <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card text-card-foreground p-5 shadow-sm md:flex-row md:items-center md:justify-between">
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-2 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <Filter className="size-3.5" />
              Category:
            </span>
            {CATEGORIES.map((cat) => {
              const count = cat === "All"
                ? filteredImages.length
                : allImages.filter((i) => {
                  if (isAlbumMode) {
                    const dirPath = (i.directoryName || i.directory || "").toLowerCase().trim();
                    const srcUrl = (i.src || "").toLowerCase().trim();
                    const albName = (i.album || "").toLowerCase().trim();
                    const isAlb = dirPath.includes("album") || srcUrl.includes("/album/") || Boolean(albName);
                    if (!isAlb) return false;
                  }
                  return (
                    i.category.toLowerCase() === cat.toLowerCase() ||
                    i.album.toLowerCase() === cat.toLowerCase() ||
                    (i.directoryName && i.directoryName.toLowerCase().includes(cat.toLowerCase()))
                  );
                }).length;

              if (cat !== "All" && count === 0) return null;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "relative rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-200",
                    activeCategory === cat
                      ? "bg-primary text-primary-foreground shadow-md"
                      : "bg-secondary text-foreground hover:bg-secondary/80"
                  )}
                >
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search albums & photos..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-border bg-secondary/50 pl-10 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-primary focus:bg-card focus:ring-2 focus:ring-primary/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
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
        {!loading && (
          <motion.div layout className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            <AnimatePresence mode="popLayout">
              {paginatedImages.map((img, pageIdx) => {
                const globalIndex = (currentPage - 1) * pageSize + pageIdx;
                return (
                  <motion.div
                    key={`${img.src}-${globalIndex}`}
                    layout
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.3, ease: EASE, delay: Math.min(pageIdx * 0.02, 0.3) }}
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

                      {/* Category Badge */}
                      <span className="absolute top-3 left-3 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md">
                        {img.category}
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
                          <span className="text-foreground/90 font-medium">{img.eventName || img.alt}</span>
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
                disabled={currentPage <= 1}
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
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev && p - prev > 1;
                    return (
                      <div key={p} className="flex items-center gap-1">
                        {showEllipsis && <span className="px-1 text-xs text-muted-foreground">...</span>}
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentPage(p);
                            const el = document.getElementById("gallery-section");
                            if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                          }}
                          className={cn(
                            "flex size-8 items-center justify-center rounded-xl text-xs font-semibold transition-all",
                            currentPage === p
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "border border-border bg-card text-foreground hover:bg-secondary"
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
                disabled={currentPage >= totalPages}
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
                <span className="font-semibold text-gold">Category: </span>
                {filteredImages[lightboxIndex].category}
              </div>
              <div className="truncate">
                <span className="font-semibold text-gold">Event: </span>
                {cleanEventTitle(filteredImages[lightboxIndex].eventName || filteredImages[lightboxIndex].alt)}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
