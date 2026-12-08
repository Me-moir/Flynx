import type { Metadata, Viewport } from "next";
import { Mona_Sans } from "next/font/google";
import { BootLoader } from "@/components/boot-loader";
import { Providers } from "./providers";
import "./globals.css";

// Mona Sans is a variable grotesk with a width axis: expanded and light for headlines,
// normal width for reading, expanded semibold for airport codes and tail numbers.
const mona = Mona_Sans({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--font-mona",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "FLYNX | Private jet and helicopter charters in the Philippines",
    template: "%s | FLYNX",
  },
  description:
    "Rent a private jet or helicopter by the hour, with its crew, between airports and city heliports across the Philippines. See the full price before you book, pay securely and track your flight live.",
  applicationName: "FLYNX",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edf1f8" },
    { media: "(prefers-color-scheme: dark)", color: "#081127" },
  ],
};

// Applies the saved theme before the first paint so the page never flashes the wrong one.
const themeScript = `(function(){try{var t=localStorage.getItem("flynx-theme");if(t==="system"||!t){t=t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches?"night":"day"}document.documentElement.dataset.theme=t==="night"?"night":"day";document.documentElement.dataset.js=""}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-PH" data-theme="day" className={mona.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <BootLoader />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
