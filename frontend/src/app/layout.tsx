import type { Metadata, Viewport } from "next";
import { Archivo, B612 } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

// B612 was designed for Airbus cockpit displays: every character is unambiguous,
// which suits tail numbers, airport codes and booking references.
const b612 = B612({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-b612",
  display: "swap",
});

// Archivo's width axis lets headlines run wide, like livery lettering.
const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "FLYNX | Private jet and helicopter charters in the Philippines",
    template: "%s | FLYNX",
  },
  description:
    "Charter a private jet, turboprop or helicopter between 20 airports and heliports across the Philippines. See the fare before you book, pay securely and track your flight live.",
  applicationName: "FLYNX",
};

export const viewport: Viewport = {
  themeColor: "#13284b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-PH" className={`${b612.variable} ${archivo.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
