"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef, useTransition, useDeferredValue } from "react";
import {
  X,
  Search,
  UploadCloud,
  Check,
  Image as ImageIcon,
  LoaderCircle,
  Filter,
  Scissors,
  Video,
  Music,
  FileText,
  Eye,
  FileSpreadsheet,
  Cloud,
  HardDrive,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Trash2,
} from "lucide-react";
import http from "@/lib/http";
import { getOptionalApi, unwrapCollection, API_URL } from "@/lib/api-client";
import { getAssetUrl, getCanonicalAssetKey, getMediaDeliveryPreset, setMediaDeliveryPreset } from "@/lib/utils";
import { ImageStudioModal } from "./ImageStudioModal";
import { FileViewerModal } from "@/components/ui/FileViewerModal";
import { PdfCanvasThumbnail } from "@/components/ui/PdfCanvasThumbnail";
import { SmartFileThumbnail } from "@/components/ui/SmartFileThumbnail";
import { FileUploadProgressLoader, FileUploadStatus } from "@/components/ui/FileUploadProgressLoader";
import {
  getCloudinaryPdfThumbnailUrl,
  isPdfFile,
  isDocumentFile,
  isWordFile,
  isExcelFile,
  isImageFile,
  isVideoFile,
  isGoogleDocUrl,
  isGoogleSheetUrl,
} from "@/lib/file-preview";
import { isStrictlyPublished } from "@/lib/gallery-utils";

export type GalleryFileTypeFilter =
  | "all"
  | "image"
  | "pdf"
  | "word"
  | "excel"
  | "video"
  | "audio"
  | "document";

export interface CloudinaryGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectImage: (url: string) => void;
  title?: string;
  fileTypeFilter?: GalleryFileTypeFilter;
}

export interface MediaItem {
  id: string;
  url: string;
  title: string;
  category: string;
  directory?: string;
  source: "database" | "cloudinary";
  fileType: "image" | "video" | "audio" | "document";
  isPdf: boolean;
  isExcel: boolean;
  isWord: boolean;
  isGoogleSheet: boolean;
  isGoogleDoc: boolean;
  normalizedCategory: string;
  normalizedDirectory: string;
  displayCategory: string;
}

export function getFileType(url?: string | null, title?: string | null): "image" | "video" | "audio" | "document" {
  if (!url && !title) return "image";
  const lowercaseUrl = (url && typeof url === "string" ? url : "").toLowerCase();
  const cleanUrl = lowercaseUrl.split("?")[0].split("#")[0];
  const cleanTitle = (title && typeof title === "string" ? title : "").toLowerCase().trim();

  if (
    cleanUrl.match(/\.(mp4|webm|mov|mkv|avi|ogv)$/) ||
    cleanTitle.match(/\.(mp4|webm|mov|mkv|avi|ogv)$/) ||
    lowercaseUrl.includes("/video/upload/") ||
    lowercaseUrl.includes("resource_type=video")
  ) {
    return "video";
  }
  if (
    cleanUrl.match(/\.(mp3|wav|ogg|m4a|aac|flac)$/) ||
    cleanTitle.match(/\.(mp3|wav|ogg|m4a|aac|flac)$/) ||
    lowercaseUrl.includes("/audio/upload/") ||
    lowercaseUrl.includes("resource_type=audio")
  ) {
    return "audio";
  }
  if (
    isDocumentFile(url, title) ||
    isPdfFile(url, title) ||
    isWordFile(url, title) ||
    isExcelFile(url, title) ||
    cleanUrl.match(/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|zip|rar|7z)$/) ||
    cleanTitle.match(/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|zip|rar|7z)$/) ||
    lowercaseUrl.includes("/raw/upload/")
  ) {
    return "document";
  }
  return "image";
}

export function normalizeCategoryKey(raw?: string): string {
  if (!raw || typeof raw !== "string") return "";
  let s = raw.trim();
  if (s.startsWith("/album/")) s = s.replace(/^\/album\//, "");
  if (s.includes("/")) s = s.split("/").pop() || s;
  return s.trim();
}

export function formatCategoryDisplay(cat: string): string {
  if (!cat) return "";
  if (cat === "All" || cat === "AdmissionDocuments") return cat;
  return cat
    .replace(/_/g, " ")
    .replace(/-/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (l) => l.toUpperCase())
    .trim();
}

export function createMediaItem(raw: {
  id: string;
  url: string;
  title: string;
  category: string;
  directory?: string;
  source: "database" | "cloudinary";
}): MediaItem {
  const fileType = getFileType(raw.url, raw.title);
  const isPdf = isPdfFile(raw.url, raw.title);
  const isExcel = isExcelFile(raw.url, raw.title);
  const isWord = isWordFile(raw.url, raw.title);
  const isGoogleSheet = isGoogleSheetUrl(raw.url);
  const isGoogleDoc = isGoogleDocUrl(raw.url);
  const normalizedCategory = normalizeCategoryKey(raw.category);
  const normalizedDirectory = normalizeCategoryKey(raw.directory);
  const displayCategory = formatCategoryDisplay(normalizedCategory || normalizedDirectory || "General");

  return {
    ...raw,
    fileType,
    isPdf,
    isExcel,
    isWord,
    isGoogleSheet,
    isGoogleDoc,
    normalizedCategory,
    normalizedDirectory,
    displayCategory,
  };
}

export function matchesFileTypeFilter(item: MediaItem, filter: GalleryFileTypeFilter): boolean {
  if (!filter || filter === "all") return true;
  if (filter === "image") {
    return (
      item.fileType === "image" &&
      !item.isPdf &&
      !item.isWord &&
      !item.isExcel &&
      !item.isGoogleDoc &&
      !item.isGoogleSheet
    );
  }
  if (filter === "pdf") return item.isPdf;
  if (filter === "word") return item.isWord || item.isGoogleDoc;
  if (filter === "excel") return item.isExcel || item.isGoogleSheet;
  if (filter === "video") return item.fileType === "video";
  if (filter === "audio") return item.fileType === "audio";
  if (filter === "document") return item.fileType === "document";
  return true;
}

function getUploadAcceptForFilter(filter: GalleryFileTypeFilter): string {
  switch (filter) {
    case "pdf":
      return ".pdf,application/pdf";
    case "image":
      return "image/*";
    case "word":
      return ".doc,.docx,.rtf,.odt,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/rtf,text/rtf,application/vnd.oasis.opendocument.text";
    case "excel":
      return ".xls,.xlsx,.csv,.ods,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/vnd.oasis.opendocument.spreadsheet";
    case "video":
      return "video/*";
    case "audio":
      return "audio/*";
    case "document":
      return ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.odt,.ods,application/pdf";
    default:
      return "image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.odt,.ods,.zip";
  }
}

function matchesUploadedFileFilter(file: File, filter: GalleryFileTypeFilter): boolean {
  if (!filter || filter === "all") return true;
  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();

  switch (filter) {
    case "pdf":
      return mime === "application/pdf" || mime.includes("/pdf") || isPdfFile(name, name);
    case "image":
      return mime.startsWith("image/") || isImageFile(name, name);
    case "word":
      return (
        mime === "application/msword" ||
        mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        mime === "application/rtf" ||
        mime === "text/rtf" ||
        mime === "application/vnd.oasis.opendocument.text" ||
        isWordFile(name, name)
      );
    case "excel":
      return (
        mime === "application/vnd.ms-excel" ||
        mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
        mime === "text/csv" ||
        mime === "application/csv" ||
        mime === "application/vnd.oasis.opendocument.spreadsheet" ||
        isExcelFile(name, name)
      );
    case "video":
      return mime.startsWith("video/") || isVideoFile(name, name);
    case "audio":
      return mime.startsWith("audio/") || getFileType(name, name) === "audio";
    case "document":
      return isDocumentFile(name, name) || mime === "application/pdf";
    default:
      return true;
  }
}

function getFilterMeta(filter: GalleryFileTypeFilter) {
  switch (filter) {
    case "pdf":
      return {
        defaultTitle: "PDF Media Gallery",
        subtitle: "Pick a PDF file (.pdf) from Cloudinary media gallery or upload a new PDF.",
        allLabel: "All PDFs",
        emptyTitle: "No PDF files found",
        invalidUploadError: "Only PDF files (.pdf) are allowed in PDF Document Studio.",
      };
    case "image":
      return {
        defaultTitle: "Image Media Gallery",
        subtitle: "Pick an image file from Cloudinary media gallery or upload a new image.",
        allLabel: "All Images",
        emptyTitle: "No image files found",
        invalidUploadError: "Only image files (JPG, PNG, WebP, GIF, SVG, etc.) are allowed here.",
      };
    case "word":
      return {
        defaultTitle: "Word / WordPad Document Gallery",
        subtitle: "Pick a Word or WordPad document (.doc, .docx, .rtf, .odt) from gallery or upload a new one.",
        allLabel: "All Word Docs",
        emptyTitle: "No Word / WordPad documents found",
        invalidUploadError: "Only Word / WordPad documents (.doc, .docx, .rtf, .odt) are allowed here.",
      };
    case "excel":
      return {
        defaultTitle: "Excel & Spreadsheet Gallery",
        subtitle: "Pick an Excel or CSV spreadsheet (.xls, .xlsx, .csv, .ods) from gallery or upload a new one.",
        allLabel: "All Excel Sheets",
        emptyTitle: "No Excel / spreadsheet files found",
        invalidUploadError: "Only Excel / spreadsheet files (.xls, .xlsx, .csv, .ods) are allowed here.",
      };
    case "video":
      return {
        defaultTitle: "Video Media Gallery",
        subtitle: "Pick a video file from Cloudinary media gallery or upload a new video.",
        allLabel: "All Videos",
        emptyTitle: "No video files found",
        invalidUploadError: "Only video files are allowed here.",
      };
    case "audio":
      return {
        defaultTitle: "Audio Media Gallery",
        subtitle: "Pick an audio file from Cloudinary media gallery or upload a new audio file.",
        allLabel: "All Audios",
        emptyTitle: "No audio files found",
        invalidUploadError: "Only audio files are allowed here.",
      };
    case "document":
      return {
        defaultTitle: "Document Media Gallery",
        subtitle: "Pick a document file from Cloudinary media gallery or upload a new document.",
        allLabel: "All Documents",
        emptyTitle: "No document files found",
        invalidUploadError: "Only document files are allowed here.",
      };
    default:
      return {
        defaultTitle: "Cloudinary Media Gallery",
        subtitle: "Pick any file (Image, Video, PDF, Document, Audio) from Cloudinary media gallery or upload a new one.",
        allLabel: "All",
        emptyTitle: "No media files found",
        invalidUploadError: "Unsupported file type.",
      };
  }
}

interface MediaCardItemProps {
  item: MediaItem;
  isSelected: boolean;
  onSelect: (url: string) => void;
  onPreview: (url: string) => void;
  onDelete?: (item: MediaItem) => void;
}

const MediaCardItem = React.memo(function MediaCardItem({
  item,
  isSelected,
  onSelect,
  onPreview,
  onDelete,
}: MediaCardItemProps) {
  const { fileType, isPdf, isExcel, isWord, isGoogleSheet, isGoogleDoc, title, url, displayCategory } = item;

  return (
    <div
      onClick={() => onSelect(url)}
      className={`group relative cursor-pointer overflow-hidden rounded-2xl border-2 transition-all shadow-2xs ${
        isSelected
          ? "border-[#1a5d9c] ring-4 ring-blue-100 bg-blue-50/20"
          : "border-slate-200 bg-white hover:border-blue-300 hover:shadow-md"
      }`}
    >
      <div className="aspect-video w-full overflow-hidden bg-slate-900 flex items-center justify-center relative">
        {fileType === "video" ? (
          <div className="relative h-full w-full flex flex-col items-center justify-center bg-slate-950 text-white">
            <video src={url} muted preload="none" className="h-full w-full object-cover opacity-60" />
            <div className="absolute grid h-10 w-10 place-items-center rounded-full bg-blue-600/80 text-white shadow-md">
              <Video size={20} />
            </div>
            <span className="absolute bottom-1 right-1.5 rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-blue-200">
              VIDEO
            </span>
          </div>
        ) : fileType === "audio" ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-purple-900 to-indigo-950 p-2 text-center text-white">
            <Music size={30} className="text-purple-300 mb-1" />
            <p className="line-clamp-1 text-[10px] font-semibold text-purple-100">{title}</p>
            <span className="mt-1 rounded-md bg-purple-500/30 px-1.5 py-0.5 text-[9px] font-bold uppercase text-purple-200">
              AUDIO
            </span>
          </div>
        ) : isPdf ? (
          <div className="relative h-full w-full bg-slate-950 flex items-center justify-center overflow-hidden">
            <PdfCanvasThumbnail url={url} alt={title} className="h-full w-full" />
            <span className="absolute bottom-1 right-1.5 rounded-md bg-red-950/90 border border-red-700/50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-red-200 shadow-md pointer-events-none">
              PDF PREVIEW
            </span>
          </div>
        ) : isExcel ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 p-2 text-center text-white">
            <FileSpreadsheet size={32} className="text-emerald-400 mb-1" />
            <p className="line-clamp-1 text-[10px] font-bold text-slate-200">{title}</p>
            <span className="mt-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-300">
              {isGoogleSheet ? "GOOGLE SHEET" : url.toLowerCase().endsWith(".csv") ? "CSV SPREADSHEET" : "EXCEL (.XLSX)"}
            </span>
          </div>
        ) : isWord ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950 p-2 text-center text-white">
            <FileText size={32} className="text-blue-400 mb-1" />
            <p className="line-clamp-1 text-[10px] font-bold text-slate-200">{title}</p>
            <span className="mt-1 rounded-md bg-blue-500/20 border border-blue-500/40 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-blue-300">
              {isGoogleDoc
                ? "GOOGLE DOC"
                : url.toLowerCase().split(/[?#]/)[0].endsWith(".rtf")
                  ? "WORDPAD (.RTF)"
                  : url.toLowerCase().split(/[?#]/)[0].endsWith(".odt")
                    ? "DOCUMENT (.ODT)"
                    : "WORD (.DOCX)"}
            </span>
          </div>
        ) : fileType === "document" ? (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 p-2 text-center text-white">
            <FileText size={32} className="text-blue-400 mb-1" />
            <p className="line-clamp-1 text-[10px] font-semibold text-slate-200">{title}</p>
            <span className="mt-1 rounded-md bg-blue-500/30 px-1.5 py-0.5 text-[9px] font-bold uppercase text-blue-200">
              DOCUMENT
            </span>
          </div>
        ) : (
          <SmartFileThumbnail
            url={url}
            alt={title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        )}

        {/* Quick File Viewer Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPreview(url);
          }}
          className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition rounded-lg bg-slate-900/80 p-1.5 text-white hover:bg-blue-600 shadow-md"
          title="Preview File Full Screen"
        >
          <Eye size={13} />
        </button>

        {/* Delete File Button */}
        {onDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item);
            }}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition rounded-lg bg-slate-900/80 p-1.5 text-white hover:bg-red-600 shadow-md"
            title="Delete File Permanently"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {/* Checkmark overlay for selection */}
      {isSelected && (
        <div className="absolute top-2 right-2 rounded-full bg-[#1a5d9c] p-1 text-white shadow-md pointer-events-none">
          <Check size={14} />
        </div>
      )}

      <div className="p-2.5">
        <p className="text-xs font-bold text-[#102a4c] truncate">{title}</p>
        <div className="mt-1 flex items-center justify-between gap-1.5">
          <span className="inline-block text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md truncate max-w-full">
            {displayCategory}
          </span>
        </div>
      </div>
    </div>
  );
});

const PAGE_SIZE = 36;

export function CloudinaryGalleryModal({
  isOpen,
  onClose,
  onSelectImage,
  title,
  fileTypeFilter = "all",
}: CloudinaryGalleryModalProps) {
  const filterMeta = useMemo(() => getFilterMeta(fileTypeFilter), [fileTypeFilter]);
  const modalTitle = title || filterMeta.defaultTitle;
  const uploadAccept = useMemo(() => getUploadAcceptForFilter(fileTypeFilter), [fileTypeFilter]);

  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string>("");
  const [uploadStatus, setUploadStatus] = useState<FileUploadStatus>({
    isUploading: false,
    progress: 0,
    step: "preparing",
  });
  const [isStudioOpen, setIsStudioOpen] = useState<boolean>(false);
  const [previewFileUrl, setPreviewFileUrl] = useState<string | null>(null);

  const [storageUsage, setStorageUsage] = useState<any>(null);
  const [showStorageDetails, setShowStorageDetails] = useState<boolean>(false);
  const [preset, setPreset] = useState<"default" | "cloud">("default");

  // Fetch live storage metrics
  const fetchStorageUsage = useCallback(async () => {
    try {
      const res = await http.get(`${API_URL}/uploads/storage`);
      const payload = res.data?.data || res.data;
      if (payload && payload.provider) {
        setStorageUsage(payload);
      }
    } catch {
      // ignore
    }
  }, []);

  // Performance: Pagination & Non-blocking transitions
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [, startCategoryTransition] = useTransition();
  const deferredSearch = useDeferredValue(searchQuery);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Reset active filters and selection whenever modal opens or filter mode changes
  useEffect(() => {
    if (!isOpen) return;
    setActiveCategory("All");
    setSearchQuery("");
    setSelectedUrl(null);
    setUploadError("");
    setVisibleCount(PAGE_SIZE);
  }, [isOpen, fileTypeFilter]);

  // Fetch live unified gallery media from school backend /gallery
  useEffect(() => {
    if (!isOpen) return;

    setPreset(getMediaDeliveryPreset());
    fetchStorageUsage();

    const fetchGalleryMedia = async () => {
      setLoading(true);
      try {
        const galleryRes = await getOptionalApi<any>("/gallery?limit=1000&isPublished=true");
        let dbItems = unwrapCollection<any>(galleryRes);

        // Fallback to offline collections ONLY when backend API failed / is unreachable
        if (!galleryRes) {
          try {
            const fallbackRes = await fetch("/collections/galleries.json");
            if (fallbackRes.ok) {
              const fallbackJson = await fallbackRes.json();
              if (Array.isArray(fallbackJson) && fallbackJson.length > 0) {
                dbItems = fallbackJson;
              }
            }
          } catch {}
        }

        const requireBooleanTrue = Boolean(galleryRes);
        const combinedRaw = (Array.isArray(dbItems) ? dbItems : []).filter(
          (item: Record<string, unknown>) => isStrictlyPublished(item, requireBooleanTrue),
        );

        const fetchedMedia: MediaItem[] = combinedRaw.flatMap(
          (item: any, idx: number): MediaItem[] => {
            const urls = Array.isArray(item.fileUrl)
              ? item.fileUrl
              : typeof item.fileUrl === "string" && item.fileUrl.trim()
                ? [item.fileUrl]
                : item.url
                  ? [item.url]
                  : item.secure_url
                    ? [item.secure_url]
                    : [];
            if (urls.length === 0) return [];
            return urls.map((rawUrl: string, uIdx: number) => {
              const url = getAssetUrl(rawUrl);
              const dir = item.directory || item.folder || item.category || "images";
              const category = item.eventType || item.category || dir || "images";

              return createMediaItem({
                id: item._id || item.id ? `${item._id || item.id}-${uIdx}` : `media-${idx}-${uIdx}`,
                url,
                title:
                  item.eventName ||
                  item.title ||
                  `Gallery Media #${idx + 1}${urls.length > 1 ? ` (${uIdx + 1})` : ""}`,
                category,
                directory: dir,
                source: "database",
              });
            });
          }
        );

        // Deduplicate by canonical asset key (unifies relative DB paths and versioned Cloudinary CDN URLs)
        const uniqueMap = new Map<string, MediaItem>();
        fetchedMedia.forEach((item) => {
          if (!item.url) return;
          const dedupKey = getCanonicalAssetKey(item.url) || item.url;
          if (!uniqueMap.has(dedupKey)) {
            uniqueMap.set(dedupKey, item);
          }
        });

        setMediaList(Array.from(uniqueMap.values()));
      } catch (err) {
        console.error("Failed to load Cloudinary media gallery:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchGalleryMedia();
  }, [isOpen]);

  // Handle direct file upload to Cloudinary on the spot (Supports images, videos, pdfs, docs, audio)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!matchesUploadedFileFilter(file, fileTypeFilter)) {
      setUploadError(filterMeta.invalidUploadError);
      e.target.value = "";
      return;
    }

    setUploading(true);
    setUploadError("");

    const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
    const formattedSize = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;

    setUploadStatus({
      isUploading: true,
      fileName: file.name,
      fileSize: formattedSize,
      fileType: file.type,
      previewUrl,
      progress: 5,
      step: "preparing",
      stageMessage: "Preparing upload…",
    });

    try {
      const isImageUpload =
        file.type.startsWith("image/") ||
        /\.(jpg|jpeg|png|webp|gif|svg|bmp|ico|avif|tiff?|heic|heif)$/i.test(file.name);
      const formData = new FormData();
      formData.append("file", file);
      if (isImageUpload) {
        formData.append("eventType", "Others");
      } else {
        formData.append("storeInGallery", "true");
        if (activeCategory && activeCategory !== "All") {
          formData.append("eventType", activeCategory);
        }
      }

      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("ips_admin_token") ||
            localStorage.getItem("admin_token") ||
            localStorage.getItem("token") ||
            ""
          : "";

      const headers: Record<string, string> = {
        "Content-Type": "multipart/form-data",
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      setUploadStatus((prev) => ({
        ...prev,
        progress: 15,
        step: "uploading",
        stageMessage: "Uploading file…",
      }));

      const res = await http.post(`${API_URL}/uploads`, formData, {
        headers,
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadStatus((prev) => ({
              ...prev,
              progress: Math.min(pct, 95),
              step: pct >= 95 ? "processing" : "uploading",
              stageMessage: pct >= 95 ? "Processing file…" : `Uploading file (${pct}%)…`,
            }));
          }
        },
      });

      setUploadStatus((prev) => ({
        ...prev,
        progress: 98,
        step: "processing",
        stageMessage: "Processing file…",
      }));

      const data = res.data?.data ?? res.data;
      const rawReturnUrl = data?.url || data?.fileUrl || (Array.isArray(data?.fileUrl) ? data.fileUrl[0] : "");
      if (!rawReturnUrl) throw new Error("No URL returned from server upload.");
      const url = getAssetUrl(rawReturnUrl);

      const resolvedDir = data?.directory || "images";
      const chosenCategory =
        data?.eventType ||
        (isImageUpload ? "Others" : activeCategory !== "All" ? activeCategory : resolvedDir);

      const newItem = createMediaItem({
        id: data?.key || `upload-${Date.now()}`,
        url,
        title: file.name.replace(/\.[^/.]+$/, ""),
        category: chosenCategory,
        directory: resolvedDir,
        source: "cloudinary",
      });

      setMediaList((prev) => {
        const newKey = getCanonicalAssetKey(url) || url;
        return [newItem, ...prev.filter((m) => (getCanonicalAssetKey(m.url) || m.url) !== newKey)];
      });
      setSelectedUrl(url);

      setUploadStatus((prev) => ({
        ...prev,
        progress: 100,
        step: "done",
        stageMessage: "Upload complete!",
      }));

      fetchStorageUsage();

      await new Promise((resolve) => setTimeout(resolve, 800));
    } catch (err: any) {
      console.error("Upload failed:", err);
      const errMsg = err?.response?.data?.message || err.message || "Failed to upload file.";
      setUploadError(errMsg);
      setUploadStatus((prev) => ({
        ...prev,
        step: "error",
        errorMessage: errMsg,
        stageMessage: "Upload failed.",
      }));
      await new Promise((resolve) => setTimeout(resolve, 1500));
    } finally {
      setUploading(false);
      setUploadStatus({ isUploading: false, progress: 0, step: "preparing" });
    }
  };

  const scopedMediaList = useMemo(() => {
    if (fileTypeFilter === "all") return mediaList;
    return mediaList.filter((m) => matchesFileTypeFilter(m, fileTypeFilter));
  }, [mediaList, fileTypeFilter]);

  const categories = useMemo(() => {
    const categoryMap = new Map<string, string>(); // lowerCaseKey -> cleanCategoryKey

    categoryMap.set("all", "All");
    if (fileTypeFilter === "all") {
      categoryMap.set("images", "Images");
      categoryMap.set("pdfs", "PDFs");
      categoryMap.set("videos", "Videos");
      categoryMap.set("audios", "Audios");
      categoryMap.set("documents", "Documents");
      categoryMap.set("others", "Others");
    }

    const ignoredTypeBuckets = new Set(["images", "pdfs", "videos", "audios", "audio", "documents"]);

    scopedMediaList.forEach((m) => {
      [m.category, m.directory].forEach((raw) => {
        if (!raw) return;
        const normKey = normalizeCategoryKey(raw);
        if (!normKey) return;
        const lower = normKey.toLowerCase();
        if (lower === "all" || lower === "general") return;
        if (fileTypeFilter !== "all" && ignoredTypeBuckets.has(lower)) return;

        if (!categoryMap.has(lower)) {
          categoryMap.set(lower, normKey);
        }
      });
    });

    return Array.from(categoryMap.values());
  }, [scopedMediaList, fileTypeFilter]);

  // Fast filtering using pre-computed properties and deferred search
  const filteredMedia = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();

    return scopedMediaList.filter((m) => {
      if (query) {
        const matchesSearch =
          m.title.toLowerCase().includes(query) ||
          m.url.toLowerCase().includes(query) ||
          (m.directory && m.directory.toLowerCase().includes(query));

        if (!matchesSearch) return false;
      }

      if (activeCategory === "All") return true;

      const activeNorm = normalizeCategoryKey(activeCategory).toLowerCase();
      if (activeNorm === "images") return m.fileType === "image";
      if (activeNorm === "pdfs") return m.isPdf || m.normalizedDirectory.toLowerCase() === "pdfs";
      if (activeNorm === "videos") return m.fileType === "video";
      if (activeNorm === "audios" || activeNorm === "audio") return m.fileType === "audio";
      if (activeNorm === "documents") return (m.fileType === "document" && !m.isPdf) || m.normalizedDirectory.toLowerCase() === "documents";
      if (activeNorm === "others") return m.normalizedDirectory.toLowerCase() === "others" || m.normalizedCategory.toLowerCase() === "others";

      const catNorm = m.normalizedCategory.toLowerCase();
      const dirNorm = m.normalizedDirectory.toLowerCase();

      return (
        catNorm === activeNorm ||
        dirNorm === activeNorm ||
        catNorm.includes(activeNorm) ||
        dirNorm.includes(activeNorm) ||
        m.url.toLowerCase().includes(activeNorm)
      );
    });
  }, [scopedMediaList, deferredSearch, activeCategory]);

  // Reset pagination count on search or category changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeCategory, deferredSearch]);

  // Windowed visible slice to eliminate UI thread blocking
  const visibleItems = useMemo(() => {
    return filteredMedia.slice(0, visibleCount);
  }, [filteredMedia, visibleCount]);

  // Infinite scroll intersection observer
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredMedia.length));
        }
      },
      { threshold: 0.1, rootMargin: "300px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [filteredMedia.length, visibleCount]);

  // Infinite scroll on-scroll fallback
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
      if (scrollHeight - (scrollTop + clientHeight) < 400) {
        if (visibleCount < filteredMedia.length) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredMedia.length));
        }
      }
    },
    [visibleCount, filteredMedia.length]
  );

  // Stable callbacks to avoid re-rendering memoized cards
  const handleSelectCard = useCallback((url: string) => {
    setSelectedUrl(url);
  }, []);

  const handlePreviewCard = useCallback((url: string) => {
    setPreviewFileUrl(url);
  }, []);

  const [deletingItem, setDeletingItem] = useState<string | null>(null);

  const handleDeleteCard = useCallback(
    async (item: MediaItem) => {
      if (!window.confirm(`Permanently delete "${item.title}" from Gallery and Cloudinary?`)) return;
      setDeletingItem(item.title || item.id);
      try {
        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("ips_admin_token") ||
              localStorage.getItem("admin_token") ||
              localStorage.getItem("token") ||
              ""
            : "";
        const cleanId = item.id.replace(/-\d+$/, "");
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;

        if (item.source === "cloudinary") {
          await http.delete(`${API_URL}/uploads/${encodeURIComponent(item.url)}`, { headers });
        } else {
          await http.delete(`${API_URL}/gallery/${encodeURIComponent(cleanId)}`, { headers });
        }
        setMediaList((prev) => prev.filter((m) => m.url !== item.url && m.id !== item.id));
        if (selectedUrl === item.url) {
          setSelectedUrl("");
        }
      } catch (err: any) {
        console.error("Failed to delete file from gallery:", err);
        alert(err?.response?.data?.message || "Failed to delete file from gallery.");
      } finally {
        setDeletingItem(null);
      }
    },
    [selectedUrl]
  );

  const handleCategorySelect = (cat: string) => {
    if (activeCategory.toLowerCase() === cat.toLowerCase()) return;
    startCategoryTransition(() => {
      setActiveCategory(cat);
      setVisibleCount(PAGE_SIZE);
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[150] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl border border-slate-100 flex flex-col">
        {/* Deleting Process Loader Overlay */}
        {deletingItem && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/85 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="flex flex-col items-center gap-3 p-6 rounded-2xl bg-white border border-slate-200 shadow-2xl">
              <LoaderCircle className="animate-spin text-red-500" size={32} />
              <span className="text-sm font-bold text-slate-800">Removing from Cloudinary…</span>
              <span className="text-xs text-slate-500 font-medium">Please wait while &ldquo;{deletingItem}&rdquo; is permanently deleted.</span>
            </div>
          </div>
        )}

        {/* Modal Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 bg-white px-6 py-3.5 gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-[#102a4c] flex items-center gap-2">
              <ImageIcon className="text-amber-500" size={20} />
              {modalTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {filterMeta.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer self-end sm:self-auto"
          >
            <X size={20} />
          </button>
        </div>

        {/* Toolbar Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 p-4">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Search files by name or URL..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-8 py-2 text-xs font-semibold outline-none focus:border-[#1a5d9c] focus:ring-2 focus:ring-blue-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-100 transition cursor-pointer"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Upload Button */}
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1a5d9c] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#102a4c] transition shrink-0">
            {uploading ? <LoaderCircle size={15} className="animate-spin" /> : <UploadCloud size={15} />}
            <span>{uploading ? "Uploading..." : "Upload New File"}</span>
            <input
              type="file"
              accept={uploadAccept}
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>

        {(uploadStatus.isUploading || uploadStatus.step === "done" || uploadStatus.step === "error") && (
          <div className="px-4 pt-3 bg-slate-50 border-b border-slate-200">
            <FileUploadProgressLoader status={uploadStatus} />
          </div>
        )}

        {/* Category Pills */}
        <div className="flex items-center gap-2 px-6 py-3 bg-slate-50/90 border-b border-slate-200 overflow-x-auto scrollbar-none min-h-[52px]">
          <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
            <Filter size={13} />
            <span>Filter:</span>
          </div>
          {categories.map((cat) => {
            const isSelected = activeCategory.toLowerCase() === cat.toLowerCase();
            const isSpecial =
              cat === "All" ||
              cat === "Images" ||
              cat === "PDFs" ||
              cat === "Videos" ||
              cat === "Audios" ||
              cat === "Documents" ||
              cat === "Others";
            const displayLabel =
              cat === "All" ? filterMeta.allLabel : isSpecial ? cat : formatCategoryDisplay(cat);

            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategorySelect(cat)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? "bg-[#1a5d9c] text-white shadow-xs"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:border-slate-300"
                }`}
              >
                {displayLabel}
              </button>
            );
          })}

          {filteredMedia.length > 0 && (
            <span className="text-[11px] font-medium text-slate-400 ml-auto shrink-0 hidden sm:inline-block">
              {visibleItems.length < filteredMedia.length
                ? `Showing ${visibleItems.length} of ${filteredMedia.length}`
                : `${filteredMedia.length} items`}
            </span>
          )}
        </div>

        {/* Upload Error Banner */}
        {uploadError && (
          <div className="mx-6 mt-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700 flex items-center justify-between">
            <span>{uploadError}</span>
            <button type="button" onClick={() => setUploadError("")} className="text-red-500 hover:text-red-700">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Media Grid Gallery */}
        <div className="flex-1 overflow-y-auto p-6" onScroll={handleScroll}>
          {loading ? (
            <div className="py-16 text-center">
              <LoaderCircle size={32} className="mx-auto animate-spin text-[#1a5d9c]" />
              <p className="mt-3 text-xs font-semibold text-slate-500">Loading Cloudinary media library...</p>
            </div>
          ) : filteredMedia.length === 0 ? (
            <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <ImageIcon size={36} className="mx-auto text-slate-300" />
              <p className="mt-2 text-sm font-bold text-slate-600">{filterMeta.emptyTitle}</p>
              <p className="text-xs text-slate-400 mt-1">Try a different search query or upload a new file above.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {visibleItems.map((item) => (
                  <MediaCardItem
                    key={item.id}
                    item={item}
                    isSelected={selectedUrl === item.url}
                    onSelect={handleSelectCard}
                    onPreview={handlePreviewCard}
                    onDelete={handleDeleteCard}
                  />
                ))}
              </div>

              {/* Infinite scroll sentinel */}
              <div ref={sentinelRef} className="h-4 w-full" />

              {/* Load more button if there are more items */}
              {visibleCount < filteredMedia.length && (
                <div className="py-4 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredMedia.length))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 hover:border-slate-300 shadow-xs transition cursor-pointer"
                  >
                    Load More ({filteredMedia.length - visibleCount} more)
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-6 py-4">
          <span className="text-xs text-slate-500 truncate max-w-xs font-mono">
            {selectedUrl ? selectedUrl : "Select a file above to pick media URL"}
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            {selectedUrl && getFileType(selectedUrl) === "image" && (
              <button
                type="button"
                onClick={() => setIsStudioOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-40 transition cursor-pointer"
              >
                <Scissors size={14} />
                <span>Edit & Crop First</span>
              </button>
            )}
            <button
              type="button"
              disabled={!selectedUrl}
              onClick={() => {
                if (selectedUrl) {
                  onSelectImage(getAssetUrl(selectedUrl));
                  onClose();
                }
              }}
              className="flex items-center gap-1.5 rounded-xl bg-[#1a5d9c] px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-[#102a4c] disabled:opacity-40 transition cursor-pointer"
            >
              <Check size={15} />
              <span>Use Selected File</span>
            </button>
          </div>
        </div>
      </div>

      <ImageStudioModal
        isOpen={isStudioOpen}
        onClose={() => setIsStudioOpen(false)}
        initialData={selectedUrl}
        onApply={({ src }) => {
          onSelectImage(src);
          setIsStudioOpen(false);
          onClose();
        }}
      />

      <FileViewerModal
        isOpen={!!previewFileUrl}
        onClose={() => setPreviewFileUrl(null)}
        url={previewFileUrl}
        title="Gallery File Preview"
      />
    </div>
  );
}
