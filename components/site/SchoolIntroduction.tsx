import { SectionHeading } from "@/components/site/Reveal";
import { firstSection, homeData, text } from "@/lib/site-data";
import { getAssetUrl } from "@/lib/utils";
import { useSiteData } from "@/components/site/SiteDataProvider";

export function SchoolIntroduction() {
  const siteData = useSiteData();
  const isBackendConnected = siteData.backendConnected !== false;
  const section = firstSection(homeData(siteData), "section-9");
  const rawImage = Array.isArray(section.fileUrls)
    ? section.fileUrls[0]
    : section.fileUrl;
  const fallbackImg = isBackendConnected
    ? ""
    : (getAssetUrl("/Album/Director.jpg") || "/assets/Settings/Home/hero-campus.png");
  const image = (rawImage ? getAssetUrl(text(rawImage)) : "") || fallbackImg;

  if (!section.heading && !section.description) return null;
  return (
    <section className="bg-secondary/40 py-20 lg:py-32">
      <div className="container-page grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <SectionHeading eyebrow={text(section.subHeading, "About IPS")} title={text(section.heading)} description={text(section.description)} />
          {text(section.redirectUrl) ? <a href={text(section.redirectUrl)} className="mt-7 inline-flex rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Learn more about IPS</a> : null}
        </div>
        {image ? (
          <img
            src={image}
            alt={text(section.heading, "Indian Public School")}
            className="aspect-[4/3] w-full rounded-3xl object-cover shadow-lift"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null;
              if (fallbackImg) {
                e.currentTarget.src = fallbackImg;
              }
            }}
          />
        ) : null}
      </div>
    </section>
  );
}
