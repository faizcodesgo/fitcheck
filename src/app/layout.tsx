import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { THEME_COOKIE } from "@/client/theme";
import { PressLayer } from "@/components/ui/press-layer";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], style: ["normal", "italic"], variable: "--font-plex-sans", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "FitCheck · resume vs job description", template: "%s · FitCheck" },
  description:
    "Paste a job description and see which skills your resume already proves, which must-haves are missing, and how the fit score is worked out. Built for Indian students applying to internships and placements.",
};

export const viewport: Viewport = { themeColor: "#F5F2EA" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const dark = (await cookies()).get(THEME_COOKIE)?.value === "dark";
  return (
    <html lang="en-IN" data-theme={dark ? "dark" : undefined} className={`${sans.variable} ${mono.variable}`}>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <ToastProvider>{children}</ToastProvider>
        <PressLayer />
      </body>
    </html>
  );
}
