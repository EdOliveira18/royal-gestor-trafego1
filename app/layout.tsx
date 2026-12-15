import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";

const texto = Inter({ subsets: ["latin"], variable: "--fonte-texto", display: "swap" });
const titulo = Playfair_Display({ subsets: ["latin"], variable: "--fonte-titulo", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Royal | Gestor de Tráfego", template: "%s | Royal" },
  description: "Sistema interno da Assessoria Royal para gestão de tráfego.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#070708", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${texto.variable} ${titulo.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
