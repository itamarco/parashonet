import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Fredoka, Varela_Round } from "next/font/google";
import "./globals.css";

const fredoka = Fredoka({
  subsets: ["hebrew", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-fredoka",
  display: "swap",
});

const varelaRound = Varela_Round({
  subsets: ["hebrew", "latin"],
  weight: "400",
  variable: "--font-varela",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000",
  ),
  title: "מעשה בפרשה",
  description: "סיפורים קטנים לשבת: סיפור קצר ופעילויות לכל פרשה וחג",
  openGraph: {
    type: "website",
    locale: "he_IL",
    siteName: "מעשה בפרשה",
    title: "מעשה בפרשה",
    description: "סיפורים קטנים לשבת: סיפור קצר ופעילויות לכל פרשה וחג",
  },
  twitter: {
    card: "summary_large_image",
    title: "מעשה בפרשה",
    description: "סיפורים קטנים לשבת: סיפור קצר ופעילויות לכל פרשה וחג",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFC93C",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="he" dir="rtl" className={`${fredoka.variable} ${varelaRound.variable}`}>
      <body>
        {children}
        {/* Vercel Web Analytics + Speed Insights. Their scripts exist only on Vercel
            (/_vercel/*); elsewhere they 404 and log console errors, which e2e treats as failures. */}
        {process.env.NEXT_PUBLIC_ON_VERCEL && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  );
}
