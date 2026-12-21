import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ESMS | Elisha Sweets",
  description: "Elisha Sweets business management system",
  applicationName: "Elisha Sweets Management System",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
