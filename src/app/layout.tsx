import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Panggung — SeniPanggung.id",
  description: "Panggung by SeniPanggung.id — ruang untuk menemukan, menampilkan, dan memesan talenta seni pertunjukan Indonesia.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
