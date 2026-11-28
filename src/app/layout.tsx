import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const sinteca = localFont({
  src: [
    { path: "./fonts/Sinteca-Regular.otf", weight: "400" },
    { path: "./fonts/Sinteca-Medium.otf", weight: "500" },
  ],
  variable: "--font-sinteca",
});

export const metadata: Metadata = {
  title: "moub",
  description: "market out your brand",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sinteca.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
