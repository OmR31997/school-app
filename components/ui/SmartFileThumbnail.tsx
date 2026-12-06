"use client";

import React, { useState, useEffect } from "react";
import {
  FileText,
  FileSpreadsheet,
  ImageIcon,
  File,
  Building2,
  Video,
} from "lucide-react";
import { cn, getAssetUrl } from "@/lib/utils";
import { useSiteData } from "@/components/site/SiteDataProvider";
import {
  isPdfFile,
  isWordFile,
  isExcelFile,
  isDocumentFile,
  isVideoFile,
} from "@/lib/file-preview";

export interface SmartFileThumbnailProps {
  url?: string | null;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  fallbackIcon?: React.ReactNode;
}

/**
 * Smart file thumbnail that renders:
 * - PDF icon badge for PDF files
 * - Word/Doc icon badge for Word documents
 * - Sheet/Excel icon badge for Spreadsheets/CSV
 * - Generic File icon badge for other documents
 * - Loaded image for valid image URLs
 * - Icon placeholder (Bootstrap/Lucide styled) if URL is missing or image load fails
 */
export function SmartFileThumbnail({
  url,
  alt = "",
  className,
  style,
  fallbackIcon,
}: SmartFileThumbnailProps) {
  const siteData = useSiteData();
  const isBackendConnected = siteData?.backendConnected !== false;
  const cleanUrl = typeof url === "string" ? url.trim() : "";
  const initialSrc = cleanUrl ? (getAssetUrl(cleanUrl) || cleanUrl) : "";

  const [hasError, setHasError] = useState(false);
  const [currentSrc, setCurrentSrc] = useState(initialSrc);

  useEffect(() => {
    setHasError(false);
    const resolved = cleanUrl ? (getAssetUrl(cleanUrl) || cleanUrl) : "";
    setCurrentSrc(resolved);
  }, [cleanUrl]);

  if (!cleanUrl) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-700 p-2 shadow-xs shrink-0 select-none",
          className
        )}
        style={style}
      >
        {fallbackIcon || <Building2 className="h-6 w-6 text-amber-600 dark:text-amber-400 shrink-0" />}
      </div>
    );
  }

  // Video File (thumbnail-only preview matching gallery modal style)
  if (isVideoFile(cleanUrl, alt)) {
    return (
      <div
        className={cn(
          "relative flex flex-col items-center justify-center bg-slate-950 text-white rounded-lg overflow-hidden shrink-0 select-none",
          className
        )}
        style={style}
        title={alt || "Video"}
      >
        <video
          src={currentSrc}
          muted
          preload="metadata"
          playsInline
          className="h-full w-full object-cover opacity-60 pointer-events-none"
        />
        <div className="absolute grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-full bg-blue-600/80 text-white shadow-md pointer-events-none">
          <Video className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        <span className="absolute bottom-1 right-1.5 rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-blue-200 pointer-events-none">
          VIDEO
        </span>
      </div>
    );
  }

  // PDF Document
  if (isPdfFile(cleanUrl, alt)) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-lg border border-rose-200 dark:border-rose-900/50 p-2 shadow-xs shrink-0 font-sans select-none overflow-hidden",
          className
        )}
        style={style}
        title={alt || "PDF Document"}
      >
        <FileText className="h-6 w-6 sm:h-8 sm:w-8 text-rose-500 shrink-0" />
        <span className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
          PDF
        </span>
        {alt && alt.toLowerCase().endsWith(".pdf") && (
          <span className="text-[10px] text-slate-500 font-medium truncate max-w-full px-2 mt-0.5 hidden sm:block">
            {alt}
          </span>
        )}
      </div>
    );
  }

  // Word Document
  if (isWordFile(cleanUrl, alt)) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-lg border border-blue-200 dark:border-blue-900/50 p-2 shadow-xs shrink-0 font-sans select-none overflow-hidden",
          className
        )}
        style={style}
        title={alt || "Word Document"}
      >
        <FileText className="h-6 w-6 sm:h-8 sm:w-8 text-blue-500 shrink-0" />
        <span className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          DOCX
        </span>
        {alt && (
          <span className="text-[10px] text-slate-500 font-medium truncate max-w-full px-2 mt-0.5 hidden sm:block">
            {alt}
          </span>
        )}
      </div>
    );
  }

  // Excel / Spreadsheet / CSV
  if (isExcelFile(cleanUrl, alt)) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-lg border border-emerald-200 dark:border-emerald-900/50 p-2 shadow-xs shrink-0 font-sans select-none overflow-hidden",
          className
        )}
        style={style}
        title={alt || "Spreadsheet Document"}
      >
        <FileSpreadsheet className="h-6 w-6 sm:h-8 sm:w-8 text-emerald-500 shrink-0" />
        <span className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          SHEET
        </span>
        {alt && (
          <span className="text-[10px] text-slate-500 font-medium truncate max-w-full px-2 mt-0.5 hidden sm:block">
            {alt}
          </span>
        )}
      </div>
    );
  }

  // Generic Document
  if (isDocumentFile(cleanUrl, alt)) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-lg border border-amber-200 dark:border-amber-900/50 p-2 shadow-xs shrink-0 font-sans select-none overflow-hidden",
          className
        )}
        style={style}
        title={alt || "Document File"}
      >
        <File className="h-6 w-6 sm:h-8 sm:w-8 text-amber-500 shrink-0" />
        <span className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
          FILE
        </span>
        {alt && (
          <span className="text-[10px] text-slate-500 font-medium truncate max-w-full px-2 mt-0.5 hidden sm:block">
            {alt}
          </span>
        )}
      </div>
    );
  }

  // Image failed to load -> show Icon Fallback
  if (hasError) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-700 p-2 shadow-xs shrink-0 select-none",
          className
        )}
        style={style}
      >
        {fallbackIcon || <ImageIcon className="h-6 w-6 text-slate-400 shrink-0" />}
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (!isBackendConnected) {
          // 1. Offline fallback only: try local /assets/ copy if applicable
          if (currentSrc.includes("cloudinary.com") || currentSrc.includes("res.cloudinary.com")) {
            const match = currentSrc.match(/(?:school-app\/assets\/|ips-education\/assets\/|assets\/)(.*)$/i);
            if (match && match[1]) {
              const localUrl = `/assets/${match[1]}`;
              if (currentSrc !== localUrl) {
                setCurrentSrc(localUrl);
                return;
              }
            }
          }
        }

        // 2. Retry raw cleanUrl if getAssetUrl transformed it, otherwise render fallbackIcon
        if (currentSrc !== cleanUrl && cleanUrl && (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://"))) {
          setCurrentSrc(cleanUrl);
        } else {
          setHasError(true);
        }
      }}
      className={cn("object-cover shrink-0", className)}
      style={style}
    />
  );
}
