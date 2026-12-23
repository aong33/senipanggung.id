export type PortfolioMediaKind = "image" | "video";
export type PortfolioMedia = { url: string; kind: PortfolioMediaKind; name: string };
export type PortfolioWorkWithMedia = {
  mediaUrl?: string;
  mediaKind?: PortfolioMediaKind;
  mediaName?: string;
  mediaItems?: PortfolioMedia[];
};

/** Every saved work with at least one photo/video is public by default. */
export function getPublicPortfolioWorks<T extends PortfolioWorkWithMedia>(works: readonly T[]): T[] {
  return works.filter((work) => {
    const media = work.mediaItems?.length
      ? work.mediaItems
      : work.mediaUrl
        ? [{ url: work.mediaUrl, kind: work.mediaKind ?? "image", name: work.mediaName ?? "" }]
        : [];
    return media.some((item) => item.url.trim().length > 0 && (item.kind === "image" || item.kind === "video"));
  });
}

/** Release 1 supports up to three image/video assets per portfolio work. */
export function validatePortfolioMediaSelection(media: readonly PortfolioMedia[]): string | null {
  if (media.length === 0) return "Pilih minimal satu foto atau video.";
  if (media.length > 3) return "Satu karya portofolio maksimal 3 foto/video.";
  if (media.some((item) => !item.url.trim() || (item.kind !== "image" && item.kind !== "video"))) {
    return "Setiap media harus berupa foto atau video yang valid.";
  }
  return null;
}
