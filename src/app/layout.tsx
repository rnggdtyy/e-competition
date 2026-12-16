import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "e-Semesta — Portal Lomba & Pencarian Tim UIN Jakarta",
  description:
    "Portal informasi lomba akademik dan pencarian tim mahasiswa UIN Syarif Hidayatullah Jakarta dengan pembaruan real-time.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-screen bg-[#f4f6f9] font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
