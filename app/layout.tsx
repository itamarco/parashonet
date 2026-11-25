import type { Metadata, Viewport } from "next";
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
  title: "מעשה בפרשה",
  description: "סיפורים קטנים לשבת: סיפור קצר ופעילויות לכל פרשה וחג",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFC93C",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="he" dir="rtl" className={`${fredoka.variable} ${varelaRound.variable}`}>
      <body>{children}</body>
    </html>
  );
}
