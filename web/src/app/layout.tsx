import type { Metadata } from "next";
import { Cabin, Nunito } from "next/font/google";
import { AppProvider } from "@/lib/store";
import { ToastProvider } from "@/lib/toast";
import { StudentSocialProvider } from "@/components/student/student-social-provider";
import "./globals.css";

const nunito = Nunito({
  subsets: ["latin", "vietnamese"],
  variable: "--font-nunito",
  display: "swap",
});

const cabin = Cabin({
  subsets: ["latin", "vietnamese"],
  variable: "--font-cabin",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Học Vui Mỗi Ngày — Luyện thi Lớp 1–12",
  description:
    "Luyện thi Lớp 1 đến Lớp 12: Toán, Tiếng Việt, Tiếng Anh và AI & Digital.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${nunito.variable} ${cabin.variable}`}>
      <body>
        <ToastProvider>
          <AppProvider>
            <StudentSocialProvider>{children}</StudentSocialProvider>
          </AppProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
