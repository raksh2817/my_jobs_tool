import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rakshith's Job Hunter",
  description:
    "Personal job aggregation and tracking dashboard for Data Engineer roles.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
