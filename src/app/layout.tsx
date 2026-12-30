import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";

// Plus Jakarta Sans (SIL OFL 1.1) incluida en el sitio: no depende de Google
// Fonts al compilar ni al cargar la página.
const jakarta = localFont({
  variable: "--font-jakarta",
  display: "swap",
  src: [
    { path: "./fonts/PlusJakartaSans-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/PlusJakartaSans-Medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/PlusJakartaSans-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "./fonts/PlusJakartaSans-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/PlusJakartaSans-ExtraBold.ttf", weight: "800", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: "MagicBox Web Dashboard",
  description: "Dashboard web lossless para sincronizaciones, partidas y dispositivos MagicBox.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full w-full bg-background text-foreground">
        <div id="app-root" className="min-h-full w-full bg-background">
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
