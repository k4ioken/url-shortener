import type { Metadata } from "next";
import { Instrument_Serif, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Header from "../components/Header";
import Providers from "../components/Providers";

const display = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-display",
});

const body = Geist({
  subsets: ["latin"],
  variable: "--font-body",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Linkly | URL Shortener",
  description: "Modern SaaS URL Shortener",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <head>
        {/* Apply the saved theme before first paint to avoid a flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){}`,
          }}
        />
      </head>
      <body style={{ fontFamily: 'var(--font-body)' }}>
        <a href="#main" className="skip-link">Skip to content</a>
        <Providers>
          <Header />
          <div id="main" tabIndex={-1} style={{ padding: "0 1.25rem", maxWidth: "80rem", margin: "0 auto", outline: "none" }}>
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
