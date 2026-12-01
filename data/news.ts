import rawNews from "@/public/collections/news.json";

export interface StaticNewsItem {
  _id?: string;
  publicId?: string;
  title: string;
  redirectUrl?: string;
  status?: string;
  isPublished?: boolean;
  createdAt?: string;
  [key: string]: unknown;
}

export const staticNews: StaticNewsItem[] = (rawNews as unknown as StaticNewsItem[]).filter(
  (item) => {
    if (!item) return false;
    const s = String(item.status || "").trim().toLowerCase();
    if (s === "active") return true;
    if (s === "inactive") return false;
    return item.isPublished === true;
  }
);

export default staticNews;
