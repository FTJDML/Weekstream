import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "CGI Retail Hiring Studio",
  description:
    "Vacature-intake, vacaturetekst, recruitmentstrategie en wekelijkse recruitmentmotion voor CGI Retail & Consumer Services Nederland.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="nl">
      <body className="antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
