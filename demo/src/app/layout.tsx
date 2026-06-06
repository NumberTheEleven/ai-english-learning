import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LiveKitProvider } from "@/components/livekit/LiveKitProvider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI 英语语音外教 — AI驱动的英语口语学习",
  description:
    "与 AI 外教进行真实语音对话。实时发音反馈、自由对话练习、个性化学习追踪，由多智能体 AI 驱动。",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <LiveKitProvider>
          {children}
          <Toaster position="top-center" richColors />
        </LiveKitProvider>
      </body>
    </html>
  );
}
