"use client";

import { usePathname } from "next/navigation";
import NavBar from "./NavBar";
import PwaSetup from "./PwaSetup";

import { SessionProvider } from "next-auth/react";
import Footer from "./Footer";
import { ReactLenis } from "lenis/react";
import TrackingProvider from "./TrackingProvider";

import { CartProvider } from "@/context/CartContext";

export default function LayoutWrapper({ children }) {
  const pathname = usePathname();

  const hideNavbar =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/manufacturer") ||
    pathname.startsWith("/logistics") ||
    pathname.startsWith("/driver") ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/user/orders") ||
    pathname.startsWith("/invite") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/user/profile");

  return (
    <SessionProvider>
      <PwaSetup />
      <TrackingProvider>
        <CartProvider>
          <ReactLenis root options={{ lerp: 0.08, duration: 1.2, smoothTouch: false, allowNestedScroll: true }}>
            {!hideNavbar && <NavBar />}
            {children}
            {!hideNavbar && <Footer />}
          </ReactLenis>
        </CartProvider>
      </TrackingProvider>
    </SessionProvider>
  );
}