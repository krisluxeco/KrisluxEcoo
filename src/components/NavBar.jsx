"use client";
import Image from "next/image";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, useScroll, useTransform } from "framer-motion";
import { useSession, signOut } from "next-auth/react";
import { ShoppingCart, Heart, User, Phone, LogIn, PackageSearch } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { homeForRole, profileForRole } from "@/lib/roles";
import ContactSupportWidget from "@/components/ContactSupportWidget";

const initialNavLinks = [
  { label: "Home", href: "/" },
  {
    label: "Products",
    href: "/user/products",
    children: [
      {
        label: "All Products",
        href: "/user/products",
        desc: "Browse our full catalog",
      },
    ]
  },
  {
    label: "Partner & Manufacturers",
    href: "/user/partners",
    children: [
      {
        label: "Partners Overview",
        href: "/user/partners",
        desc: "Learn about our partnerships",
      },
      {
        label: "Join as Manufacturer / Partner",
        href: "/partners",
        desc: "See the 5 steps and apply with your catalogue",
      },
    ],
  },
  { label: "Custom Design", href: "/user/custom-design" },
  { label: "Sustainability", href: "/user/sustainability" },
  {
    label: "About",
    href: "/user/about",
    children: [
      {
        label: "Brand Story",
        href: "/user/about/brand-story",
        desc: "How KrisluxECO began and where we're headed",
      },
      {
        label: "About Us",
        href: "/user/about",
        desc: "Our team, mission and values",
      },
    ],
  },
  { label: "Blog", href: "/blog" },
  { label: "Contact & Support", href: "/user/contact-support" },
];

const careersLink = { label: "Careers", href: "/careers" };

/* Signature mark — using the provided logo image with refined editorial frame. */
function LeafMark() {
  return (
    <div className="relative w-10 h-9 sm:w-12 sm:h-10 lg:w-14 lg:h-12 flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-105">
      <Image
        width={554}
        height={416}
        src="/logotrans.png"
        alt="KrisluxECO Logo"
        className="w-full h-full object-contain drop-shadow-[0_2px_10px_rgba(218,165,32,0.35)] transition-all duration-300 group-hover:drop-shadow-[0_0_16px_rgba(235,195,110,0.65)]"
        priority
      />
    </div>
  );
}

export default function NavBar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [navLinks, setNavLinks] = useState(initialNavLinks);
  const [siteSettings, setSiteSettings] = useState({
    showContact: true,
    showSupport: true,
    contactPhone: "+91 8893460358",
    contactEmail: "info@krisluxeco.com",
  });
  const drawerRef = useRef(null);
  // Careers comes last, and only while the admin shows that page.
  const visibleLinks = siteSettings.showCareers ? [...navLinks, careersLink] : navLinks;

  useEffect(() => {
    let ignore = false;
    fetch("/api/site-settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!ignore && data) setSiteSettings(data);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    async function fetchCategories() {
      try {
        const res = await fetch("/api/categories");
        if (res.ok) {
          const categories = await res.json();
          setNavLinks((prev) => {
            const newLinks = [...prev];
            const productsLink = newLinks.find((link) => link.label === "Products");
            if (productsLink) {
              productsLink.children = [
                {
                  label: "All Products",
                  href: "/user/products",
                  desc: "Browse our full catalog",
                },
                ...categories.map((category) => ({
                  label: category,
                  href: `/user/products?category=${encodeURIComponent(category)}`,
                  desc: `Browse ${category}`,
                })),
              ];
            }
            return newLinks;
          });
        }
      } catch (err) {
        console.error("Error fetching categories for navbar:", err);
      }
    }
    fetchCategories();
  }, []);

  // Desktop hover dropdown (e.g. About → Brand Story / About Us).
  // A short close-delay keeps the panel open while the cursor travels
  // from the link down into the menu, so it doesn't flicker shut.
  const [openDropdown, setOpenDropdown] = useState(null);
  const dropdownTimeoutRef = useRef(null);

  const openDropdownNow = (label) => {
    if (dropdownTimeoutRef.current) clearTimeout(dropdownTimeoutRef.current);
    setOpenDropdown(label);
  };
  const closeDropdownSoon = () => {
    dropdownTimeoutRef.current = setTimeout(() => setOpenDropdown(null), 150);
  };

  // Mobile drawer accordion for nav items with sub-links.
  const [mobileExpanded, setMobileExpanded] = useState(null);

  const { data: session, status } = useSession();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const { cartCount, isLoaded } = useCart();

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setProfileDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { scrollY, scrollYProgress } = useScroll();

  // The bar is NEVER transparent. It starts as a deliberate frosted scrim
  // (dark, translucent, legible against any hero image) and only firms up
  // into a solid card as the page scrolls — contrast never dips.
  const navBg = useTransform(
    scrollY,
    [0, 80],
    ["rgba(13,20,15,0.88)", "rgba(13,20,15,0.98)"]
  );
  const navBorder = useTransform(
    scrollY,
    [0, 80],
    ["rgba(194,155,93,0.18)", "rgba(194,155,93,0.35)"]
  );
  const navShadow = useTransform(
    scrollY,
    [0, 80],
    ["0px 1px 0px rgba(0,0,0,0)", "0px 10px 32px rgba(0,0,0,0.35)"]
  );
  const navPaddingY = useTransform(scrollY, [0, 80], ["1.25rem", "0.75rem"]);
  const progressWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  useEffect(() => {
    const unsub = scrollY.on("change", (v) => setScrolled(v > 40));
    return () => unsub();
  }, [scrollY]);

  useEffect(() => {
    setMobileOpen(false);
    setOpenDropdown(null);
    setMobileExpanded(null);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    const focusTimer = setTimeout(() => {
      drawerRef.current?.querySelector("a")?.focus();
    }, 250);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(focusTimer);
    };
  }, [mobileOpen]);

  const isActive = (href) =>
    href === "/" ? pathname === "/" : pathname === href || pathname?.startsWith(href + "/");

  // Editorial luxury tones matching the homepage palette
  const textTone = "text-[#FAF8F5]";
  const textToneMuted = "text-[#FAF8F5]/75";
  const logoSub = "text-[#C29B5D]";

  return (
    <>
      <motion.header
        style={{ boxShadow: navShadow }}
        className="fixed top-0 left-0 right-0 z-50"
      >
        {/* Top Brand & Helpline Row */}
        <motion.div
          style={{ backgroundColor: navBg, borderColor: navBorder }}
          className="backdrop-blur-md border-b"
        >
          <div className="max-w-[1560px] mx-auto px-3 sm:px-6 lg:px-8 py-2.5 lg:py-3 flex items-center justify-between gap-3 sm:gap-4">
            {/* Left: Logo */}
            <Link href="/" className="flex items-center gap-2 sm:gap-3 group flex-shrink-0" aria-label="KrisluxECO home">
              <LeafMark />
              <div className="flex flex-col leading-tight whitespace-nowrap">
                <span
                  className={`font-bold tracking-normal transition-colors duration-300 ${textTone} whitespace-nowrap text-[1.15rem] sm:text-2xl lg:text-[1.6rem]`}
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  Krislux<span className="bg-gradient-to-r from-[#D4AF37] via-[#FFF6C2] via-[#E5C07B] to-[#AA7A1E] bg-clip-text text-transparent font-extrabold drop-shadow-[0_1px_4px_rgba(218,165,32,0.4)]">ECO</span>
                </span>
                <span
                  className={`text-[7px] sm:text-[8.5px] tracking-[0.12em] sm:tracking-[0.22em] uppercase transition-colors duration-300 ${logoSub} font-mono whitespace-nowrap`}
                  style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
                >
                  Handcrafted · Sustainable Luxury
                </span>
              </div>
            </Link>

            {/* Right: Helpline + Primary CTA (Desktop) & Mobile Actions */}
            <div className="flex items-center gap-2 sm:gap-4 lg:gap-6 flex-shrink-0">
              {/* Quick Track Order Link (Desktop) */}
              <Link
                href="/#track-order"
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141E17]/70 border border-[#C29B5D]/30 hover:border-[#C29B5D] hover:bg-[#1B2920] text-[#E9D9B8] hover:text-white text-[10px] font-medium uppercase tracking-[0.1em] transition-all duration-200 whitespace-nowrap"
                style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
              >
                <PackageSearch size={12} className="text-[#C29B5D]" aria-hidden="true" />
                Track Order
              </Link>

              {/* Helpline Block (Desktop) */}
              {siteSettings.showContact && (
                <>
                  <div className="hidden lg:flex items-center gap-3">
                    <a
                      href={`tel:${(siteSettings.contactPhone || "+91 8893460358").replace(/\s+/g, "")}`}
                      className="w-10 h-10 rounded-full bg-[#141E17] border border-[#C29B5D]/30 flex items-center justify-center text-[#C29B5D] hover:border-[#C29B5D] hover:bg-[#1B2920] transition-colors"
                      aria-label="Call Helpline"
                    >
                      <Phone size={16} strokeWidth={1.75} />
                    </a>
                    <div className="flex flex-col leading-tight">
                      <span className="flex items-baseline gap-2" style={{ fontFamily: "var(--font-montserrat), sans-serif" }}>
                        <span className="text-[9.5px] tracking-[0.16em] uppercase text-[#C29B5D] font-semibold">Helpline</span>
                        <a
                          href={`tel:${(siteSettings.contactPhone || "+91 8893460358").replace(/\s+/g, "")}`}
                          className="text-sm font-bold text-[#FAF8F5] hover:text-[#C29B5D] transition-colors"
                        >
                          {siteSettings.contactPhone}
                        </a>
                      </span>
                      <a
                        href={`mailto:${siteSettings.contactEmail}`}
                        className="text-[10.5px] text-[#FAF8F5]/65 hover:text-[#C29B5D] transition-colors"
                      >
                        {siteSettings.contactEmail}
                      </a>
                    </div>
                  </div>

                  <div className="hidden lg:block h-8 w-[1px] bg-[#C29B5D]/20" />
                </>
              )}

              {/* Primary CTA Button (Desktop) */}
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="hidden lg:block flex-shrink-0">
                <Link
                  href="/user/bulk-order"
                  className="inline-flex items-center gap-2 bg-[#C29B5D] hover:bg-[#D4AD6F] text-[#0D140F] text-[11px] xl:text-xs font-bold px-5 py-2.5 rounded-[2px] tracking-[0.14em] uppercase transition-all duration-300 shadow-[0_4px_16px_rgba(194,155,93,0.25)] hover:shadow-[0_4px_24px_rgba(194,155,93,0.45)] whitespace-nowrap"
                  style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
                >
                  Bulk Order
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </Link>
              </motion.div>

              {/* Mobile-only Quick Icons */}
              {status === "authenticated" && (
                <Link
                  href="/user/saved"
                  className="lg:hidden relative flex items-center justify-center w-8 h-8 rounded-[2px] text-[#FAF8F5] hover:text-[#C29B5D] transition-colors"
                  aria-label="Saved Products"
                >
                  <Heart className="w-4 h-4" strokeWidth={1.6} />
                </Link>
              )}

              {isLoaded && (
                <Link
                  href="/user/quote-cart"
                  className="lg:hidden relative flex items-center justify-center w-8 h-8 rounded-[2px] text-[#FAF8F5] hover:text-[#C29B5D] transition-colors"
                  aria-label="Quote Cart"
                >
                  <ShoppingCart className="w-4 h-4" strokeWidth={1.6} />
                  {cartCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center w-4 h-4 bg-[#C29B5D] text-[#0D140F] text-[9px] font-bold rounded-full shadow-sm">
                      {cartCount}
                    </span>
                  )}
                </Link>
              )}

              {/* Mobile Hamburger */}
              <button
                onClick={() => setMobileOpen((v) => !v)}
                className="lg:hidden flex flex-col gap-1.5 p-1.5 -mr-1 rounded-[2px] outline-none focus-visible:ring-1 focus-visible:ring-[#C29B5D]/60"
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileOpen}
                aria-controls="mobile-drawer"
              >
                <motion.span
                  className="block w-5 h-0.5 rounded bg-[#FAF8F5] transition-colors duration-300"
                  animate={{ rotate: mobileOpen ? 45 : 0, y: mobileOpen ? 6 : 0 }}
                  transition={{ duration: 0.25 }}
                />
                <motion.span
                  className="block w-5 h-0.5 rounded bg-[#FAF8F5] transition-colors duration-300"
                  animate={{ opacity: mobileOpen ? 0 : 1 }}
                  transition={{ duration: 0.15 }}
                />
                <motion.span
                  className="block w-5 h-0.5 rounded bg-[#FAF8F5] transition-colors duration-300"
                  animate={{ rotate: mobileOpen ? -45 : 0, y: mobileOpen ? -6 : 0 }}
                  transition={{ duration: 0.25 }}
                />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Bottom Navigation Bar (Desktop) */}
        <motion.div
          style={{ borderColor: navBorder }}
          className="hidden lg:block bg-[#141E17]/95 backdrop-blur-md border-b"
        >
          <div className="max-w-[1560px] mx-auto px-6 lg:px-8 flex items-center justify-between gap-3 xl:gap-6">
            {/* Left: Desktop Nav Links */}
            <ul className="flex items-center gap-2 xl:gap-3.5 2xl:gap-7">
              {visibleLinks.map((link) => {
                const hasChildren = !!link.children;
                const active =
                  isActive(link.href) ||
                  (hasChildren && link.children.some((c) => isActive(c.href)));
                const isOpen = openDropdown === link.label;
                return (
                  <li
                    key={link.label}
                    className="relative py-3"
                    onMouseEnter={() => hasChildren && openDropdownNow(link.label)}
                    onMouseLeave={() => hasChildren && closeDropdownSoon()}
                  >
                    <Link
                      href={link.href}
                      className={`relative inline-flex items-center gap-1 xl:gap-1.5 text-[10px] xl:text-[12px] 2xl:text-[12.5px] tracking-[0.02em] xl:tracking-[0.05em] 2xl:tracking-[0.12em] uppercase outline-none transition-colors duration-300 focus-visible:ring-1 focus-visible:ring-[#C29B5D]/50 rounded-[2px] whitespace-nowrap ${
                        active ? "text-[#C29B5D] font-semibold" : textToneMuted
                      } hover:text-[#C29B5D]`}
                      style={{ fontFamily: "var(--font-montserrat), sans-serif", fontWeight: active ? 600 : 500 }}
                      aria-haspopup={hasChildren ? "true" : undefined}
                      aria-expanded={hasChildren ? isOpen : undefined}
                    >
                      {link.label}
                      {hasChildren && (
                        <motion.svg
                          width="10"
                          height="10"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          animate={{ rotate: isOpen ? 180 : 0 }}
                          transition={{ duration: 0.2 }}
                          className="mt-[1px] opacity-70"
                        >
                          <path d="M6 9l6 6 6-6" />
                        </motion.svg>
                      )}
                      <span
                        className="absolute left-0 -bottom-3 h-[2px] bg-[#C29B5D] transition-all duration-300"
                        style={{ width: active ? "100%" : "0%" }}
                      />
                    </Link>

                    {hasChildren && (
                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 12, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 8, scale: 0.98 }}
                            transition={{ duration: 0.2 }}
                            onMouseEnter={() => openDropdownNow(link.label)}
                            onMouseLeave={() => closeDropdownSoon()}
                            className="absolute left-0 top-full w-80 rounded-[2px] border border-[#C29B5D]/25 bg-[#0D140F]/95 backdrop-blur-xl shadow-[0_24px_50px_rgba(0,0,0,0.5)] p-2 z-50 overflow-hidden"
                          >
                            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#3E634A] via-[#C29B5D] to-[#7FA06B]" />
                            {link.children.map((child, i) => {
                              const childActive = isActive(child.href);
                              return (
                                <motion.div
                                  key={child.label}
                                  initial={{ opacity: 0, x: -6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: i * 0.03 + 0.02 }}
                                >
                                  <Link
                                    href={child.href}
                                    onClick={() => setOpenDropdown(null)}
                                    className="group flex items-start gap-3 rounded-[2px] px-3.5 py-2.5 hover:bg-[#16231A] transition-all duration-200 relative overflow-hidden border border-transparent hover:border-[#C29B5D]/20"
                                  >
                                    <span
                                      className={`mt-1.5 h-1.5 w-1.5 rounded-full flex-shrink-0 transition-colors duration-200 ${
                                        childActive ? "bg-[#C29B5D]" : "bg-[#7FA06B]/50 group-hover:bg-[#C29B5D]"
                                      }`}
                                    />
                                    <span className="relative z-10 flex-1">
                                      <span
                                        className={`block text-[11.5px] tracking-[0.08em] font-semibold transition-colors duration-200 uppercase ${
                                          childActive ? "text-[#C29B5D]" : "text-[#FAF8F5] group-hover:text-[#C29B5D]"
                                        }`}
                                        style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
                                      >
                                        {child.label}
                                      </span>
                                      {child.desc && (
                                        <span className="block text-[11px] text-[#FAF8F5]/60 mt-0.5 leading-snug group-hover:text-[#FAF8F5]/85 transition-colors duration-200">
                                          {child.desc}
                                        </span>
                                      )}
                                    </span>
                                  </Link>
                                </motion.div>
                              );
                            })}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Right: Saved, Cart, Login / Profile */}
            <div className="flex items-center gap-3">
              {status === "authenticated" && (
                <Link
                  href="/user/saved"
                  className={`relative flex items-center justify-center w-8 h-8 rounded-[2px] transition-all duration-200 ${textTone} hover:text-[#C29B5D] hover:bg-white/5`}
                  aria-label="Saved Products"
                >
                  <Heart className="w-[17px] h-[17px]" strokeWidth={1.5} />
                </Link>
              )}

              {isLoaded && (
                <Link
                  href="/user/quote-cart"
                  className={`relative flex items-center justify-center w-8 h-8 rounded-[2px] transition-all duration-200 ${textTone} hover:text-[#C29B5D] hover:bg-white/5`}
                  aria-label="Quote Cart"
                >
                  <ShoppingCart className="w-[17px] h-[17px]" strokeWidth={1.5} />
                  {cartCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center w-4 h-4 bg-[#C29B5D] text-[#0D140F] text-[9px] font-bold rounded-full shadow-sm">
                      {cartCount}
                    </span>
                  )}
                </Link>
              )}

              <div className="h-4 w-[1px] bg-[#FAF8F5]/15" />

              {status === "authenticated" ? (
                <Link
                  href={homeForRole(session.user.role) === "/" ? "/user/profile" : homeForRole(session.user.role)}
                  className="flex items-center gap-2 text-xs font-medium text-[#FAF8F5] hover:text-[#C29B5D] transition-colors py-1"
                  aria-label="User Profile Dashboard"
                >
                  {session.user.image ? (
                    <Image
                      width={800}
                      height={800}
                      src={session.user.image}
                      alt={session.user.name || "User"}
                      className="w-7 h-7 rounded-full object-cover border border-[#C29B5D]/50"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-[#141E17] text-[#C29B5D] flex items-center justify-center text-[11px] font-bold border border-[#C29B5D]/50">
                      {session.user.name ? session.user.name.charAt(0).toUpperCase() : "U"}
                    </div>
                  )}
                  <span className="tracking-[0.08em] uppercase text-[11px]" style={{ fontFamily: "var(--font-montserrat), sans-serif" }}>
                    {session.user.name?.split(" ")[0] || "Account"}
                  </span>
                </Link>
              ) : status === "unauthenticated" ? (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-[11.5px] tracking-[0.12em] uppercase text-[#FAF8F5] hover:text-[#C29B5D] transition-colors font-medium"
                  style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
                >
                  <LogIn size={15} strokeWidth={1.75} />
                  Login
                </Link>
              ) : (
                <div className="w-7 h-7 rounded-full bg-white/10 animate-pulse" />
              )}
            </div>
          </div>
        </motion.div>

        {/* Scroll-progress hairline matching the brand tri-color gradient */}
        <motion.div
          style={{ width: progressWidth }}
          className="h-[1.5px] bg-gradient-to-r from-[#3E634A] via-[#C29B5D] to-[#7FA06B]"
        />
      </motion.header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-[#0D140F]/60 backdrop-blur-sm lg:hidden"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />

            <motion.div
              id="mobile-drawer"
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              initial={{ opacity: 0, x: "100%" }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-sm bg-[#FAF8F5] border-l border-[#EAE3D6] flex flex-col px-8 pt-8 pb-10 shadow-[-12px_0_48px_rgba(0,0,0,0.25)] lg:hidden overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-8 pb-4 border-b border-[#EAE3D6]">
                <div className="flex items-center gap-2.5">
                  <LeafMark />
                  <span
                    className="font-bold text-[#0D140F]"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", fontSize: "1.3rem" }}
                  >
                    Krislux<span className="bg-gradient-to-r from-[#D4AF37] via-[#FFF6C2] via-[#E5C07B] to-[#AA7A1E] bg-clip-text text-transparent font-extrabold drop-shadow-[0_1px_3px_rgba(218,165,32,0.4)]">ECO</span>
                  </span>
                </div>
                <button
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="p-2 -mr-2 rounded-[2px] text-[#0D140F] outline-none focus-visible:ring-1 focus-visible:ring-[#C29B5D]"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <ul className="flex flex-col gap-2">
                {visibleLinks.map((link, i) => {
                  const hasChildren = !!link.children;
                  const active =
                    isActive(link.href) ||
                    (hasChildren && link.children.some((c) => isActive(c.href)));
                  const isExpanded = mobileExpanded === link.label;

                  return (
                    <motion.li
                      key={link.label}
                      initial={{ opacity: 0, x: 24 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.08 + i * 0.05 }}
                      className="border-b border-[#EAE3D6] last:border-none pb-2.5"
                    >
                      {hasChildren ? (
                        <>
                          <button
                            onClick={() =>
                              setMobileExpanded(isExpanded ? null : link.label)
                            }
                            aria-expanded={isExpanded}
                            className={`w-full flex items-center justify-between text-2xl font-light transition-colors outline-none focus-visible:text-[#C29B5D] ${active ? "text-[#C29B5D] font-medium" : "text-[#0D140F]"
                              }`}
                            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                          >
                            {link.label}
                            <motion.svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              animate={{ rotate: isExpanded ? 180 : 0 }}
                              transition={{ duration: 0.2 }}
                              className="ml-2 flex-shrink-0 text-[#C29B5D]"
                            >
                              <path d="M6 9l6 6 6-6" />
                            </motion.svg>
                          </button>

                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.25 }}
                                className="overflow-hidden"
                              >
                                <div className="flex flex-col gap-2.5 pt-3 pb-1 pl-3 border-l-2 border-[#C29B5D]/30 ml-1 mt-2">
                                  <Link
                                    href={link.href}
                                    onClick={() => setMobileOpen(false)}
                                    className={`text-xs uppercase tracking-wider font-semibold transition-colors ${isActive(link.href)
                                      ? "text-[#C29B5D]"
                                      : "text-[#0D140F]/70 hover:text-[#C29B5D]"
                                      }`}
                                    style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
                                  >
                                    {link.label} Overview
                                  </Link>

                                  {link.children.map((child) => {
                                    const childActive = isActive(child.href);
                                    return (
                                      <Link
                                        key={child.label}
                                        href={child.href}
                                        onClick={() => setMobileOpen(false)}
                                        className="flex items-start gap-2.5 group py-1"
                                      >
                                        <span
                                          className={`mt-1.5 h-1.5 w-1.5 rounded-full flex-shrink-0 transition-colors ${childActive ? "bg-[#C29B5D]" : "bg-[#7FA06B]/50 group-hover:bg-[#C29B5D]"
                                            }`}
                                        />
                                        <span>
                                          <span
                                            className={`block text-sm font-medium transition-colors ${childActive ? "text-[#C29B5D]" : "text-[#0D140F] group-hover:text-[#C29B5D]"
                                              }`}
                                            style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
                                          >
                                            {child.label}
                                          </span>
                                          {child.desc && (
                                            <span className="block text-xs text-[#7A7369] mt-0.5 leading-snug">
                                              {child.desc}
                                            </span>
                                          )}
                                        </span>
                                      </Link>
                                    );
                                  })}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </>
                      ) : (
                        <Link
                          href={link.href}
                          onClick={() => setMobileOpen(false)}
                          className={`block text-2xl font-light transition-colors outline-none focus-visible:text-[#C29B5D] ${active ? "text-[#C29B5D] font-medium" : "text-[#0D140F] hover:text-[#C29B5D]"
                            }`}
                          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                        >
                          {link.label}
                        </Link>
                      )}
                    </motion.li>
                  );
                })}
              </ul>

              {/* Mobile Drawer Auth Actions */}
              <div className="mt-8 border-t border-[#EAE3D6] pt-6 flex flex-col gap-4 text-left">
                {status === "authenticated" ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      {session.user.image ? (
                        <Image width={800} height={800}
                          src={session.user.image}
                          alt={session.user.name || "User"}
                          className="w-10 h-10 rounded-full object-cover border border-[#C29B5D]/40"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[#141E17] text-[#C29B5D] flex items-center justify-center text-base font-semibold tracking-wide border border-[#C29B5D]/40">
                          {session.user.name ? session.user.name.charAt(0).toUpperCase() : "U"}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-semibold text-[#0D140F]">{session.user.name}</p>
                        <p className="text-xs text-[#7A7369] truncate max-w-[200px]">{session.user.email}</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2.5 pt-2">
                      {session.user.role === "admin" && (
                        <Link
                          href="/admin"
                          onClick={() => setMobileOpen(false)}
                          className="text-xs uppercase tracking-wider font-bold text-[#C29B5D]"
                        >
                          Admin Panel
                        </Link>
                      )}
                      <Link
                        href={profileForRole(session.user.role)}
                        onClick={() => setMobileOpen(false)}
                        className="text-sm font-medium text-[#0D140F] hover:text-[#C29B5D]"
                      >
                        My Profile
                      </Link>
                      <Link
                        href="/user/saved"
                        onClick={() => setMobileOpen(false)}
                        className="text-sm font-medium text-[#0D140F] hover:text-[#C29B5D]"
                      >
                        Saved Products
                      </Link>
                      <button
                        onClick={() => {
                          setMobileOpen(false);
                          signOut({ callbackUrl: "/" });
                        }}
                        className="text-xs uppercase tracking-wider text-red-600 font-semibold text-left cursor-pointer"
                      >
                        Logout
                      </button>
                    </div>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 w-full py-3 px-4 bg-white border border-[#EAE3D6] rounded-[2px] text-[#0D140F] shadow-sm active:scale-95 transition-all hover:border-[#C29B5D]/50"
                  >
                    <User size={18} className="text-[#C29B5D]" />
                    <span className="text-xs tracking-wider uppercase font-semibold">Sign In / Register</span>
                  </Link>
                )}
              </div>

              {/* Cart Button (Mobile) */}
              <div className="mt-3">
                <Link
                  href="/user/quote-cart"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between w-full py-3 px-4 bg-white border border-[#EAE3D6] rounded-[2px] text-[#0D140F] shadow-sm active:scale-95 transition-all hover:border-[#C29B5D]/50"
                >
                  <div className="flex items-center gap-3">
                    <ShoppingCart size={18} className="text-[#C29B5D]" />
                    <span className="text-xs tracking-wider uppercase font-semibold">Quote Cart</span>
                  </div>
                  {isLoaded && cartCount > 0 && (
                    <span className="bg-[#C29B5D] text-[#0D140F] text-xs font-bold px-2 py-0.5 rounded-full">
                      {cartCount} items
                    </span>
                  )}
                </Link>
              </div>

              {/* Contact & Support (Mobile) */}
              <ContactSupportWidget variant="mobile" settings={siteSettings} />

              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.42 }} className="mt-auto pt-6">
                <Link
                  href="/user/bulk-order"
                  onClick={() => setMobileOpen(false)}
                  className="block w-full text-center bg-[#C29B5D] hover:bg-[#D4AD6F] text-[#0D140F] font-bold text-xs py-3.5 rounded-[2px] tracking-[0.18em] uppercase transition-all shadow-md"
                  style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
                >
                  Request B2B Quote
                </Link>
                <p className="text-center text-[9px] text-[#C29B5D] mt-4 tracking-[0.2em] uppercase font-mono">
                  Crafted with purpose · Grown with care
                </p>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}