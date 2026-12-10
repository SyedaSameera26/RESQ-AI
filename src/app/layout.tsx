import type { Metadata } from "next";
import "./globals.css";
import { ResqProvider } from "@/context/ResqContext";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "RESQ AI — Autonomous Emergency Response & Supply Chain Swarm",
  description:
    "Intelligent Coordination. Faster Relief. Better Outcomes. Emergency operations and relief logistics demonstration platform.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-[#060b14] text-slate-200">
        <ResqProvider>
          <AppShell>{children}</AppShell>
        </ResqProvider>
      </body>
    </html>
  );
}
