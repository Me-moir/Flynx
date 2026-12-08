"use client";

import type { ReactNode } from "react";
import { SmoothScroll } from "@/components/smooth-scroll";
import { ToastProvider } from "@/components/toast";
import { AuthProvider } from "@/lib/auth";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SmoothScroll />
      <ToastProvider>{children}</ToastProvider>
    </AuthProvider>
  );
}
