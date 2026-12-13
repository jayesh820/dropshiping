import type { Metadata, Viewport } from "next";
import { Fraunces, Epilogue } from "next/font/google";
import "./globals.css";
import Providers from "./providers";
import { BRAND } from "@/lib/brand";

// ── Brand type: Fraunces (display) + Epilogue (body) — see DESIGN.md ──
// Fraunces is a soft-contrast serif: it reads as craft and jewellery, where
// the previous Anton read as streetwear poster. Weight 400-600 only — heavy
// display weights would over-style pieces that start at ₹500.
const fraunces = Fraunces({
  // Explicit weights (no `axes` — next/font rejects axes alongside fixed
  // weights; they are only valid when weight is "variable").
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const epilogue = Epilogue({
  subsets: ["latin"],
  variable: "--font-epilogue",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: "#fffcf8",
};

export const metadata: Metadata = {
  title: `${BRAND.name} — ${BRAND.tagline}`,
  description: BRAND.description,
  keywords: ["Tryrix", "accessories", "gifts", "online shopping India"],
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://tryrix.in"
  ),
  openGraph: {
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: BRAND.description,
    siteName: BRAND.name,
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: BRAND.description,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${epilogue.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-bg text-paper antialiased min-h-screen" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
