"use client";

import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEFAULT_ASSETS } from "@/lib/config";

interface PageLoaderProps {
  message?: string;
  subtitle?: string;
  variant?: "full" | "inline" | "skeleton";
  className?: string;
  logoUrl?: string;
}

export function PageLoader({
  message = "Indian Public School",
  subtitle,
  variant = "full",
  className,
  logoUrl,
}: PageLoaderProps) {
  const dark = className?.includes("bg-slate-900") ?? false;

  // Clean any leading "Loading " prefix before "Indian Public School"
  const displayMessage = message.replace(/^Loading\s+/i, "");

  // Always prioritize the official local school crest emblem (100% offline-ready & consistent)
  const initialLogo =
    logoUrl ||
    DEFAULT_ASSETS.crestLogo ||
    "/assets/Settings/Logos/IPSStandardLogo.png";

  const [currentLogo, setCurrentLogo] = useState<string>(initialLogo);

  const handleLogoError = () => {
    if (currentLogo !== "/assets/Settings/Logos/IPSStandardLogo.png") {
      setCurrentLogo("/assets/Settings/Logos/IPSStandardLogo.png");
    }
  };

  if (variant === "inline") {
    return (
      <div
        className={cn(
          "flex items-center justify-center gap-2 py-3 text-[var(--navy)]",
          className
        )}
      >
        <div className="relative flex size-7 items-center justify-center shrink-0">
          {/* Animated golden spin ring */}
          <div
            className="absolute -inset-0.5 rounded-full border border-transparent border-t-[var(--gold)] border-r-[var(--gold)]/70 animate-spin"
            style={{ animationDuration: "1.2s" }}
          />
          {/* Inner medallion with school crest */}
          <div className="relative z-10 flex size-5.5 items-center justify-center rounded-full bg-white p-0.5 shadow-2xs border border-[var(--gold)]/40 overflow-hidden">
            <img
              src={currentLogo}
              alt="Indian Public School"
              onError={handleLogoError}
              className="size-full object-contain"
            />
          </div>
        </div>
        <div className="flex flex-col text-left">
          <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 leading-tight">
            {displayMessage}
          </span>
          {displayMessage.toLowerCase() !== "indian public school" && (
            <span className="text-[9px] text-slate-500 font-medium tracking-wide">
              Indian Public School
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "relative min-h-[38vh] flex flex-col items-center justify-center p-3 text-center select-none overflow-hidden",
        variant === "full" && "w-full flex-1",
        className
      )}
    >
      {/* Soft ambient background glow aura */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute h-28 w-28 rounded-full blur-xl opacity-40 animate-pulse",
          dark
            ? "bg-gradient-to-tr from-amber-500/15 via-blue-500/10 to-indigo-600/15"
            : "bg-gradient-to-tr from-amber-300/20 via-[var(--gold)]/15 to-blue-300/15"
        )}
        style={{ animationDuration: "3.5s" }}
      />

      {/* Main School Logo Medallion Container - Compact & Dainty */}
      <div className="relative flex items-center justify-center mb-3">
        {/* Outer glowing halo */}
        <div
          className={cn(
            "absolute -inset-2 rounded-full blur-sm animate-pulse",
            dark
              ? "bg-[var(--gold)]/20"
              : "bg-gradient-to-r from-amber-400/20 via-[var(--gold)]/15 to-blue-500/10"
          )}
          style={{ animationDuration: "2.8s" }}
        />

        {/* Orbit Ring 1: Spun Golden Arc */}
        <div
          className="absolute -inset-2 rounded-full border border-transparent border-t-[var(--gold)] border-r-[var(--gold)]/80 animate-spin"
          style={{ animationDuration: "2s" }}
        />

        {/* Orbit Ring 2: Counter-rotating subtle dashed ring */}
        <div
          className={cn(
            "absolute -inset-1 rounded-full border border-dashed animate-spin",
            dark ? "border-amber-400/25" : "border-[var(--navy)]/20"
          )}
          style={{ animationDuration: "6s", animationDirection: "reverse" }}
        />

        {/* Outer Gold Accent Rim */}
        <div className="absolute -inset-0.5 rounded-full bg-gradient-to-tr from-[var(--gold)] via-amber-200 to-[var(--gold)] opacity-85 p-[1px] shadow-2xs" />

        {/* Center School Crest Medallion */}
        <div className="relative z-10 flex size-12 sm:size-13 items-center justify-center rounded-full bg-white p-1.5 shadow-[0_4px_14px_-2px_rgba(16,42,76,0.12),0_0_10px_rgba(244,189,79,0.15)] overflow-hidden transition-all duration-300">
          {/* Subtle pearlescent inner shine */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-amber-50/40 via-white to-slate-50/50"
          />

          {/* Continuous elegant light beam shimmer */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full animate-loader-shimmer bg-gradient-to-r from-transparent via-white/70 to-transparent"
          />

          {/* School Emblem Logo */}
          <img
            src={currentLogo}
            alt="Indian Public School Crest"
            onError={handleLogoError}
            className="relative z-10 size-full object-contain drop-shadow-[0_1px_2px_rgba(16,42,76,0.10)] transition-transform duration-300 hover:scale-105"
          />
        </div>
      </div>

      {/* School Ribbon Tag */}
      <div
        className={cn(
          "inline-flex items-center gap-1 border px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] shadow-2xs mb-1.5 transition-colors",
          dark
            ? "border-[var(--gold)]/40 bg-[var(--gold)]/10 text-[var(--gold)]"
            : "border-[var(--gold)]/35 bg-gradient-to-r from-amber-50/90 via-[var(--gold)]/10 to-amber-50/90 text-[var(--navy)]"
        )}
        style={{ borderRadius: "var(--badge-radius, 9999px)" }}
      >
        <Sparkles className="size-2 text-[var(--gold)] animate-pulse" />
        <span>
          {displayMessage.toLowerCase().includes("indian public school")
            ? "Learn · Lead · Inspire"
            : "Indian Public School"}
        </span>
      </div>

      {/* Main Title */}
      <h3
        className={cn(
          "text-sm sm:text-base font-semibold tracking-tight font-[var(--font-display)] transition-colors",
          dark ? "text-white" : "text-slate-800"
        )}
      >
        {displayMessage}
      </h3>

      {/* Secondary Subtitle / Tagline */}
      <p
        className={cn(
          "mt-0.5 text-[11px] sm:text-xs max-w-xs leading-relaxed transition-colors",
          dark ? "text-slate-300/80" : "text-slate-500"
        )}
      >
        {subtitle || "Nurturing Excellence & Values — Sambalpur, Odisha"}
      </p>

      {/* Modern Compact Indeterminate Progress Bar */}
      <div
        className={cn(
          "relative mt-2.5 h-0.5 w-28 sm:w-36 overflow-hidden rounded-full shadow-inner",
          dark ? "bg-slate-800" : "bg-slate-200/80"
        )}
      >
        <div
          className={cn(
            "animate-indeterminate-bar h-full rounded-full",
            dark
              ? "bg-gradient-to-r from-amber-400 via-[var(--gold)] to-yellow-200 shadow-[0_0_4px_rgba(244,189,79,0.5)]"
              : "bg-gradient-to-r from-[var(--navy)] via-[var(--gold)] to-[var(--navy)] shadow-[0_0_4px_rgba(26,93,156,0.25)]"
          )}
        />
      </div>

      {/* Subtle Pulsing Dots */}
      <div className="mt-2 flex items-center gap-1">
        <span
          className={cn(
            "size-1 rounded-full animate-bounce",
            dark ? "bg-[var(--gold)]" : "bg-[var(--navy)]"
          )}
          style={{ animationDelay: "0ms" }}
        />
        <span
          className={cn(
            "size-1 rounded-full animate-bounce",
            dark ? "bg-amber-300" : "bg-[var(--primary)]"
          )}
          style={{ animationDelay: "150ms" }}
        />
        <span
          className={cn(
            "size-1 rounded-full animate-bounce",
            dark ? "bg-[var(--gold)]" : "bg-[var(--gold)]"
          )}
          style={{ animationDelay: "300ms" }}
        />
      </div>
    </div>
  );
}

// Education Page Skeleton placeholder component
export function EducationPageSkeleton() {
  return (
    <div className="w-full flex-1 animate-pulse">
      {/* Banner Skeleton */}
      <div className="relative overflow-hidden bg-slate-900 py-12 text-white">
        <div className="container-page max-w-5xl space-y-4">
          <div className="h-7 w-48 rounded-full bg-slate-800" />
          <div className="h-10 w-3/4 max-w-md rounded-xl bg-slate-800" />
          <div className="h-4 w-1/2 rounded-lg bg-slate-800/60" />
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="container-page py-12 max-w-5xl space-y-8">
        {/* Info Grid Cards Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs"
            >
              <div className="size-10 rounded-xl bg-slate-200" />
              <div className="h-5 w-1/2 rounded-lg bg-slate-200" />
              <div className="h-3 w-full rounded bg-slate-100" />
              <div className="h-3 w-4/5 rounded bg-slate-100" />
            </div>
          ))}
        </div>

        {/* Main Content Body Skeleton */}
        <div className="rounded-3xl border border-slate-200 bg-white p-8 space-y-6 shadow-sm">
          <div className="h-8 w-1/3 rounded-xl bg-slate-200" />
          <div className="space-y-3">
            <div className="h-4 w-full rounded bg-slate-100" />
            <div className="h-4 w-11/12 rounded bg-slate-100" />
            <div className="h-4 w-4/5 rounded bg-slate-100" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <div className="h-48 rounded-2xl bg-slate-100" />
            <div className="h-48 rounded-2xl bg-slate-100" />
          </div>
        </div>
      </div>
    </div>
  );
}
