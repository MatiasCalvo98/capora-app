import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Capora", template: "%s · Capora" },
  description: "Capa por capa, sabé cuánto te deja cada pieza.",
};

// Aplica el modo guardado antes de pintar, para que no parpadee.
const modoGuardado = `try{var m=localStorage.getItem("capora-modo");if(m==="dia"||m==="noche")document.documentElement.dataset.theme=m}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" data-theme="noche" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: modoGuardado }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
