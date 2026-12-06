import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/inter-tight";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "OwnRide — Drive it. Pay it. Own it.",
  description: "Fair hire purchase for cars, keke and okada. Every payment on-chain. The last one hands over the title.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#111111" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-ground text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
