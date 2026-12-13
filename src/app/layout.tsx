import type { Metadata, Viewport } from "next";
import {
  Cherry_Bomb_One,
  Fredoka,
  JetBrains_Mono,
  Nunito,
  Playfair_Display,
  Plus_Jakarta_Sans,
  Press_Start_2P,
  UnifrakturMaguntia,
} from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthContext";

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-mono",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-modern",
});

const cherryBombOne = Cherry_Bomb_One({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-sakura",
});

const unifrakturMaguntia = UnifrakturMaguntia({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-medieval",
});

const pressStart2P = Press_Start_2P({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-8bit",
});

const playfairEditorial = Playfair_Display({
  subsets: ["latin"],
  weight: ["700", "800"],
  style: ["italic", "normal"],
  variable: "--font-editorial",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Recappium • Discord Music Recap Archive",
  description:
    "Upload, archive, and compare weekly & monthly Tunesimo and stats.fm listening recaps with your Discord community.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fredoka.variable} ${nunito.variable} ${jetbrainsMono.variable} ${plusJakartaSans.variable} ${cherryBombOne.variable} ${unifrakturMaguntia.variable} ${pressStart2P.variable} ${playfairEditorial.variable} dark overflow-x-hidden`}
    >
      <body className="min-h-screen overflow-x-hidden bg-[#090914] font-sans text-[#F8FAFC] antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
