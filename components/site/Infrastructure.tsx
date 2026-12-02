import { motion } from "motion/react";
import { SectionHeading } from "@/components/site/Reveal";
import { EASE } from "@/lib/motion-presets";
import { cn, getAssetUrl } from "@/lib/utils";
import {
  firstSection,
  homeData,
  imageUrl,
  text,
  textList,
} from "@/lib/site-data";
import { useSiteData } from "@/components/site/SiteDataProvider";

const FACILITIES = [
  {
    title: "Smart Classrooms",
    text: "Digital boards and airy, light-filled rooms.",
    img: "",
    span: "sm:col-span-2 sm:row-span-2",
  },
  {
    title: "Science Labs",
    text: "Physics, chemistry and biology labs.",
    img: "",
  },
  {
    title: "Computer Lab",
    text: "Modern workstations for coding and design.",
    img: "",
  },
  {
    title: "Library",
    text: "Reading room with a growing collection.",
    img: "",
    span: "sm:col-span-2",
  },
  {
    title: "Sports Facilities",
    text: "Courts, track and coached team practice.",
    img: "",
  },
  { title: "Playground", text: "Safe, age-appropriate play zones.", img: "" },
  {
    title: "Hostel & Mess",
    text: "Supervised residence with nutritious dining.",
    img: "",
  },
  {
    title: "Art & Music Rooms",
    text: "Dedicated studios for creative practice.",
    img: "",
  },
];

const DEFAULT_FACILITY_MAP: Record<string, string> = {
  "Smart Classrooms": getAssetUrl("/Album/ClassRoom.webp"),
  "Science Labs": getAssetUrl("/Album/ScienceLab.webp"),
  "Computer Lab": getAssetUrl("/Album/ComputerLab.webp"),
  "Library": getAssetUrl("/Album/Library.webp"),
  "Sports Facilities": getAssetUrl("/Album/Sports.png"),
  "Playground": getAssetUrl("/Album/KidPlaygroud_1.jpg"),
  "Hostel & Mess": getAssetUrl("/Album/Mess_1.jpg"),
  "Art & Music Rooms": getAssetUrl("/Album/LifeArts.png"),
};

export function Infrastructure() {
  const siteData = useSiteData();
  const isBackendConnected = siteData.backendConnected !== false;
  const section = firstSection(homeData(siteData), "section-6");
  const facilities = Array.isArray(section.cardItem)
    ? (section.cardItem as Record<string, unknown>[])
    : [];
  const facilityCards: Record<string, unknown>[] = facilities.length
    ? facilities
    : isBackendConnected
      ? []
      : FACILITIES.map((facility) => ({
          heading: facility.title,
          description: facility.text,
          fileUrl: "",
        }));

  if (isBackendConnected && facilityCards.length === 0) return null;

  return (
    <section id="infrastructure" className="bg-secondary/40 py-20 lg:py-32">
      <div className="container-page">
        <SectionHeading
          eyebrow="Campus & Infrastructure"
          title={text(section.mainHeading)}
          description={textList(section.description)[0]}
        />

        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.1 }}
          variants={{ show: { transition: { staggerChildren: 0.08 } } }}
          className="mt-14 grid auto-rows-[200px] grid-cols-1 gap-4 sm:grid-cols-4 sm:auto-rows-[190px]"
        >

          {facilityCards.map((f, index) => {
            const fallback = FACILITIES[index % FACILITIES.length]!;
            const title = text(f.title || f.heading, fallback.title);
            const redirectUrl = text(f.redirectUrl);
            const rawUrl = text(f.fileUrl);
            const fallbackFacilityImg = isBackendConnected
              ? ""
              : (DEFAULT_FACILITY_MAP[title] || getAssetUrl("/Album/ClassRoom.webp") || "/assets/Settings/Home/hero-campus.png");
            const facilityImage = (rawUrl ? imageUrl(rawUrl) : "") || fallbackFacilityImg;
            return (
              <motion.a
                key={`${title}-${index}`}
                href={redirectUrl || undefined}
                variants={{
                  hidden: { opacity: 0, scale: 0.96 },
                  show: {
                    opacity: 1,
                    scale: 1,
                    transition: { duration: 0.7, ease: EASE },
                  },
                }}
                className={cn(
                  "group relative overflow-hidden rounded-3xl shadow-soft",
                  fallback.span,
                )}
              >
                {facilityImage ? (
                  <img
                    src={facilityImage}
                    alt={title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      if (fallbackFacilityImg) {
                        e.currentTarget.src = fallbackFacilityImg;
                      }
                    }}
                    className="size-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
                  />
                ) : (
                  <div className="size-full bg-slate-900" />
                )}
                <div
                  className="absolute inset-0 bg-gradient-to-t from-navy-deep/90 via-navy-deep/25 to-transparent"
                  aria-hidden
                />
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <h3 className="text-lg text-navy-foreground">{title}</h3>
                  <p className="mt-1 max-h-0 overflow-hidden text-sm text-navy-foreground/80 opacity-0 transition-all duration-500 group-hover:max-h-20 group-hover:opacity-100">
                    {text(f.description, fallback.text)}
                  </p>
                </div>
              </motion.a>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
