import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { OfflineBanner } from "@/components/offline-banner";
import { SwRegister } from "@/components/sw-register";
import { ErrorReporter } from "@/components/error-reporter";
import { Analytics } from "@vercel/analytics/next";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], weight: ["600", "800"] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Racha da Viagem",
  openGraph: {
    title: "Racha da Viagem",
    description: "Divida os gastos da viagem e acerte tudo no Pix. Sem baixar nada.",
    locale: "pt_BR",
    siteName: "Racha da Viagem",
    type: "website",
  },
  description: "Divida os gastos da viagem e acerte tudo no Pix.",
  applicationName: "Racha da Viagem",
  appleWebApp: { capable: true, title: "Racha", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0F5B4C",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className={`${figtree.variable} ${bricolage.variable} antialiased`}>
        <ToastProvider>
          <OfflineBanner />
          {children}
        </ToastProvider>
        <SwRegister />
        <ErrorReporter />
        <Analytics />
      </body>
    </html>
  );
}
