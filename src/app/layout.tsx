import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "SeniPanggung.id — Temukan Talenta untuk Momen Spesial", description: "Temukan musisi, performer, MC, dan pengisi acara terbaik." };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="id"><body>{children}</body></html>; }
