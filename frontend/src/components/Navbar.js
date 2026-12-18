"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  IoCartOutline,
  IoSearchOutline,
  IoMenu,
  IoClose,
  IoChevronDown,
  IoChevronForward,
  IoChevronBack,
  IoPersonCircleOutline,
  IoSparklesOutline,
  IoPersonOutline,
  IoLogOutOutline,
} from "react-icons/io5";
import { FiBarChart2, FiHeart, FiGift } from "react-icons/fi";

import logo from "@/assets/navbarLogo.webp";
import useCategory from "@/hooks/useCategory";
import useBrand from "@/hooks/useBrand";
import { useCart } from "@/provider/CartProvider";
import { useAuth } from "@/provider/AuthProvider";
import useProductSuggestions from "@/hooks/useProductSuggestions";
import { useLanguage } from "@/provider/LanguageProvider";
import { useWishlist } from "@/provider/WishlistProvider";

const PLACEHOLDER =
  "https://i.ibb.co.com/rKyYKgDT/multimedia-communication-image-placeholder-photography-landscape-image-comics-picture-photo-gallery.webp";

const dropdownVariants = {
  hidden: { opacity: 0, y: 10, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.2, ease: "easeOut" },
  },
  exit: {
    opacity: 0,
    y: 6,
    scale: 0.98,
    transition: { duration: 0.15, ease: "easeIn" },
  },
};

const mobileVariants = {
  hidden: { opacity: 0, x: -15 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.22, ease: "easeOut" },
  },
  exit: { opacity: 0, x: -15, transition: { duration: 0.18, ease: "easeIn" } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 5 },
  visible: (index) => ({
    opacity: 1,
    y: 0,
    transition: { delay: index * 0.025, duration: 0.18 },
  }),
};

const DRILL_TITLES = {
  category: "Categories",
  brand: "Brands",
};

function LoadingSpinner() {
  return (
    <div className="col-span-full flex items-center justify-center py-8">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--ph-border)] border-t-[var(--ph-primary)]" />
    </div>
  );
}

function EmptyState({ label }) {
  return (
    <li className="col-span-full py-8 text-center text-sm text-white">
      {label}
    </li>
  );
}

const Navbar = () => {
  const { cartCount, openCart } = useCart();
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const { wishlistCount, compareCount } = useWishlist();
  const router = useRouter();
  const pathname = usePathname();
  const mobileMenuRef = useRef(null);

  const searchWrapRef = useRef(null);
  const searchInputRef = useRef(null);
  const mobileSearchRef = useRef(null);
  const accountMenuRef = useRef(null);

  const { brands, isLoading: brandsLoading } = useBrand();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { categories, isLoading: categoriesLoading } = useCategory();
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [mobileDrill, setMobileDrill] = useState(null);

  const { suggestions, isLoading: suggestionsLoading } =
    useProductSuggestions(searchQuery);

  const isActive = (href) => pathname === href;

  const closeEverything = () => {
    setIsMobileMenuOpen(false);
    setMobileDrill(null);
    setOpenDropdown(null);
    setIsAccountOpen(false);
  };

  const handleSuggestionClick = (suggestion) => {
    const query = suggestion?.name?.trim();

    if (!query) return;

    router.push(`/product?search=${encodeURIComponent(query.toLowerCase())}`);

    setSearchQuery("");
    setIsSearchOpen(false);
  };

  const handleSearchSubmit = (e) => {
    e?.preventDefault();

    const query = searchQuery.trim();

    if (!query) return;

    router.push(`/product?search=${encodeURIComponent(query.toLowerCase())}`);

    setSearchQuery("");
    setIsSearchOpen(false);
  };

  const toggleSearch = () => {
    setIsSearchOpen((prev) => {
      const next = !prev;

      if (!next) {
        setSearchQuery("");
      }

      return next;
    });

    setOpenDropdown(null);
  };

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen((prev) => {
      if (prev) setMobileDrill(null);
      return !prev;
    });
    setOpenDropdown(null);
  };

  const handleLinkClick = () => {
    closeEverything();
    setIsSearchOpen(false);
    setSearchQuery("");
  };

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(event.target)
      ) {
        setIsSearchOpen(false);
        setSearchQuery("");
      }

      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(event.target)
      ) {
        setIsMobileMenuOpen(false);
        setMobileDrill(null);
      }

      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target)
      ) {
        setIsAccountOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsSearchOpen(false);
        setSearchQuery("");
        setOpenDropdown(null);
        setIsMobileMenuOpen(false);
        setMobileDrill(null);
        setIsAccountOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    if (isSearchOpen) {
      const timer = setTimeout(() => searchInputRef.current?.focus(), 100);
      return () => clearTimeout(timer);
    }
  }, [isSearchOpen]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setMobileDrill(null);
    setOpenDropdown(null);
    setIsSearchOpen(false);
    setSearchQuery("");
  }, [pathname]);

  const desktopLinkClass = (href) =>
    `
      group relative flex items-center gap-1.5 
      whitespace-nowrap 
      text-[13px] lg:text-sm xl:text-[15px] 
      font-bold 
      tracking-[-0.01em] 
      transition-colors duration-200 
      ${isActive(href) ? "text-[#1E2B2B]" : "text-[#1E2B2B]/80 hover:text-[#1E2B2B]"}
    `;

  const mobileLinkClass = (href) =>
    `
      flex w-full items-center justify-between 
      rounded-2xl px-4 py-3 
      text-sm sm:text-base 
      font-semibold 
      transition-all duration-200 
      ${isActive(href) ? "bg-[var(--ph-primary-soft)] text-[var(--ph-text)]" : "text-[var(--ph-text-soft)] hover:bg-[var(--ph-primary-soft)]"}
    `;

  const renderDropdownItems = (type) => {
    if (type === "category") {
      if (categoriesLoading) return <LoadingSpinner />;
      if (!categories?.length)
        return <EmptyState label="No categories found" />;

      return categories.map((category, index) => (
        <motion.li
          key={category.category_id}
          custom={index}
          variants={itemVariants}
          initial="hidden"
          animate="visible"
        >
          <Link
            href={`/product?category=${encodeURIComponent(category.category_name)}`}
            onClick={handleLinkClick}
            className="group flex h-full flex-col items-center gap-2 rounded-2xl p-3 text-center transition-all duration-200 hover:-translate-y-1 hover:bg-[var(--ph-primary-soft)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.06)]"
          >
            <div className="relative overflow-hidden rounded-full bg-[var(--ph-primary-soft)] p-0.5 ring-1 ring-[var(--ph-border)] transition-all duration-300 group-hover:scale-105 group-hover:ring-[var(--ph-primary)]/50">
              <Image
                src={category?.category_image || PLACEHOLDER}
                alt={category.category_name}
                width={68}
                height={68}
                className="h-12 w-12 rounded-full object-cover sm:h-14 sm:w-14"
              />
            </div>

            <span className="line-clamp-2 max-w-[90px] text-[11px] font-semibold leading-tight text-[var(--ph-text-soft)] sm:text-xs">
              {category.category_name}
            </span>
          </Link>
        </motion.li>
      ));
    }

    if (type === "brand") {
      if (brandsLoading) return <LoadingSpinner />;
      if (!brands?.length) return <EmptyState label="No brands found" />;

      return brands.map((brand, index) => (
        <motion.li
          key={brand.brand_id}
          custom={index}
          variants={itemVariants}
          initial="hidden"
          animate="visible"
        >
          <Link
            href={`/product?brand=${encodeURIComponent(brand.brand_name)}`}
            onClick={handleLinkClick}
            className="group flex h-full flex-col items-center gap-2 rounded-2xl p-3 text-center transition-all duration-200 hover:-translate-y-1 hover:bg-[var(--ph-primary-soft)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.06)]"
          >
            <div className="relative overflow-hidden rounded-full bg-[var(--ph-surface)] p-1 ring-1 ring-[var(--ph-border)] transition-all duration-300 group-hover:scale-105 group-hover:ring-[var(--ph-primary)]/50">
              <Image
                src={brand?.brand_image || PLACEHOLDER}
                alt={brand?.brand_name}
                width={68}
                height={68}
                className="h-12 w-12 rounded-full object-cover sm:h-14 sm:w-14"
              />
            </div>

            <span className="line-clamp-2 max-w-[90px] text-[11px] font-semibold leading-tight text-[var(--ph-text-soft)] sm:text-xs">
              {brand.brand_name}
            </span>
          </Link>
        </motion.li>
      ));
    }

    return null;
  };

  const DesktopDropdown = ({ type, align = "left" }) => {
    const isOpen = openDropdown === type;

    return (
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onMouseEnter={() => setOpenDropdown(null)}
              className="fixed inset-0 top-[64px] md:top-[72px] z-[60] bg-black/30 backdrop-blur-[2px]"
            />

            <motion.div
              variants={dropdownVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              onMouseEnter={() => setOpenDropdown(type)}
              onMouseLeave={() => setOpenDropdown(null)}
              className={`absolute top-full pt-3 z-[70] w-[min(560px,calc(100vw-32px))] right-0 ${align === "right" ? "lg:right-0" : "lg:left-0 lg:translate-x-0"}`}
            >
              <ul className="grid max-h-[420px] grid-cols-3 gap-1 overflow-y-auto p-5 sm:grid-cols-4 lg:grid-cols-5">
                {renderDropdownItems(type)}
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    );
  };

  const navDropdownButton = (type, label) => (
    <li
      className="relative"
      onMouseEnter={() => setOpenDropdown(type)}
      onMouseLeave={() => setOpenDropdown(null)}
    >
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={openDropdown === type}
        aria-label={`${label} menu`}
        className={`${desktopLinkClass("")} rounded-full px-2.5 py-2 transition-transform duration-200 hover:scale-[1.03] hover:bg-black/[0.06]`}
      >
        <span>{label}</span>

        <IoChevronDown
          className={`text-[14px] transition-transform duration-200 ${openDropdown === type ? "rotate-180" : ""}`}
        />

        <span className="pointer-events-none absolute left-1/2 -bottom-0.5 h-[2px] w-0 -translate-x-1/2 rounded-full bg-[#1E2B2B] transition-all duration-300 group-hover:w-3/5" />
      </button>

      <DesktopDropdown type={type} align="left" />
    </li>
  );

  const mobileMainList = (
    <motion.div
      variants={mobileVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="p-3"
    >
      <ul className="space-y-1">
        {[
          ["category", "Categories"],
          ["brand", "Brands"],
        ].map(([type, label]) => (
          <li key={type}>
            <button
              type="button"
              onClick={() => setMobileDrill(type)}
              className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left text-sm font-bold text-[var(--ph-text-soft)] transition-all duration-200 hover:bg-[var(--ph-primary-soft)]"
            >
              <span>{t(label)}</span>
              <IoChevronForward className="text-[var(--ph-text-faint)]" />
            </button>
          </li>
        ))}

        <li>
          <Link
            href="/product?wholesale=true"
            onClick={handleLinkClick}
            className={mobileLinkClass("/wholeSale/36")}
          >
            {t("Wholesale")}
          </Link>
        </li>

        <li>
          <Link
            href="/aboutUs"
            onClick={handleLinkClick}
            className={mobileLinkClass("/aboutUs")}
          >
            {t("About Us")}
          </Link>
        </li>

        <li>
          <Link
            href="/ai-assistant"
            onClick={handleLinkClick}
            className={`${mobileLinkClass("/ai-assistant")} justify-start gap-2`}
          >
            <IoSparklesOutline className="text-lg" />
            {t("AI Assistant")}
          </Link>
        </li>

        <li>
          <Link
            href="/wishlist"
            onClick={handleLinkClick}
            className={`${mobileLinkClass("/wishlist")} justify-start gap-2`}
          >
            <FiHeart className="text-lg" />
            {t("Wishlist")}
            {wishlistCount > 0 && (
              <span className="ml-auto rounded-full bg-[var(--ph-primary-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--ph-primary-dark)]">
                {wishlistCount}
              </span>
            )}
          </Link>
        </li>

        <li>
          <Link
            href="/compare"
            onClick={handleLinkClick}
            className={`${mobileLinkClass("/compare")} justify-start gap-2`}
          >
            <FiBarChart2 className="text-lg" />
            {t("Compare")}
            {compareCount > 0 && (
              <span className="ml-auto rounded-full bg-[var(--ph-accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--ph-accent-dark)]">
                {compareCount}
              </span>
            )}
          </Link>
        </li>

        {user ? (
          <>
            <li>
              <Link
                href="/profile"
                onClick={handleLinkClick}
                className={`${mobileLinkClass("/profile")} justify-start gap-2`}
              >
                <IoPersonOutline className="text-lg" />
                {t("Profile")}
              </Link>
            </li>

            <li>
              <Link
                href="/orders"
                onClick={handleLinkClick}
                className={`${mobileLinkClass("/orders")} justify-start gap-2`}
              >
                <IoCartOutline className="text-lg" />
                {t("My Orders")}
              </Link>
            </li>

            <li>
              <Link
                href="/rewards"
                onClick={handleLinkClick}
                className={`${mobileLinkClass("/rewards")} justify-start gap-2`}
              >
                <FiGift className="text-lg" />
                {t("Rewards")}
              </Link>
            </li>

            <li>
              <Link
                href="/track"
                onClick={handleLinkClick}
                className={mobileLinkClass("/track")}
              >
                {t("Track Order")}
              </Link>
            </li>

            <li>
              <button
                type="button"
                onClick={() => {
                  handleLinkClick();
                  logout();
                }}
                className="flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-left text-sm font-semibold text-[var(--ph-coral)] transition-all duration-200 hover:bg-[var(--ph-coral)]/10"
              >
                <IoLogOutOutline className="text-lg" />
                {t("Logout")}
              </button>
            </li>
          </>
        ) : (
          <li>
            <Link
              href="/logIn"
              onClick={handleLinkClick}
              className={mobileLinkClass("/logIn")}
            >
              {t("Login")}
            </Link>
          </li>
        )}
      </ul>
    </motion.div>
  );

  const mobileDrillPanel = (
    <motion.div
      key={mobileDrill}
      variants={mobileVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="w-full"
    >
      <div className="flex items-center gap-2 border-b border-[var(--ph-border)] px-3 py-3">
        <button
          type="button"
          onClick={() => setMobileDrill(null)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ph-text-soft)] transition-all hover:bg-[var(--ph-primary-soft)]"
          aria-label="Back to main menu"
        >
          <IoChevronBack className="text-xl" />
        </button>

        <div>
          <span className="text-sm font-extrabold text-[var(--ph-text)]">
            {t(DRILL_TITLES[mobileDrill])}
          </span>
        </div>
      </div>

      <ul className="grid max-h-[60vh] grid-cols-3 gap-2 overflow-y-auto p-3">
        {renderDropdownItems(mobileDrill)}
      </ul>
    </motion.div>
  );

  return (
    <header
      className="sticky top-0 z-50 w-full border-b border-black/[0.06] bg-[var(--ph-primary)] shadow-[0_4px_24px_rgba(15,23,42,0.08)] dark:border-white/[0.08] dark:bg-[var(--ph-surface)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)]"
    >
      <div className="relative mx-auto flex min-h-[64px] w-full max-w-[1760px] items-center gap-2 px-3 sm:px-5 md:min-h-[72px] md:px-7 lg:px-10 xl:px-12 2xl:px-16">
        {/* Left group: hamburger + logo below lg (flows together); at lg+ this wrapper is transparent (contents) so logo/menu return to original layout */}
        <div className="flex items-center gap-2 sm:gap-2.5 lg:contents">
          {/* Mobile menu */}
          <div ref={mobileMenuRef} className="relative lg:hidden">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={toggleMobileMenu}
              className="flex h-9 w-9 sm:h-10 sm:w-10 md:h-10 md:w-10 items-center justify-center rounded-full text-[#1E2B2B] transition-colors hover:bg-black/[0.08] dark:text-[var(--ph-text)] dark:hover:bg-white/[0.07]"
              aria-label={t("Toggle navigation menu")}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-nav-menu"
            >
              {isMobileMenuOpen ? (
                <IoClose className="text-[22px]" />
              ) : (
                <IoMenu className="text-[22px]" />
              )}
            </motion.button>

            <AnimatePresence mode="wait">
              {isMobileMenuOpen && (
                <motion.div
                  id="mobile-nav-menu"
                  key={mobileDrill || "main"}
                  variants={mobileVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="absolute left-0 top-[calc(100%+12px)] z-[80] w-[calc(100vw-40px)] overflow-hidden rounded-[26px] border border-[var(--ph-border)] bg-[var(--ph-surface)] shadow-[0_25px_70px_rgba(15,23,42,0.16)] dark:shadow-[0_25px_70px_rgba(0,0,0,0.5)] sm:w-[370px]"
                >
                  <AnimatePresence mode="wait">
                    {mobileDrill ? mobileDrillPanel : mobileMainList}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Logo — inline next to hamburger below lg, back to normal nav position at lg+ */}
          <Link
            href="/"
            onClick={handleLinkClick}
            className="group flex shrink-0 items-center rounded-xl transition-transform duration-200 hover:scale-[1.03]"
          >
            <Image
              src={logo}
              alt="Toy House Logo"
              width={110}
              height={80}
              priority
              className="h-[38px] w-auto object-contain sm:h-[44px] md:h-[52px] lg:h-[68px] xl:h-[72px]"
            />
          </Link>
        </div>

        {/* Desktop navigation — unchanged, lg+ only */}
        <nav className="hidden flex-1 justify-center lg:flex">
          <ul className="flex items-center gap-1 lg:gap-2 xl:gap-3">
            {navDropdownButton("category", t("Categories"))}
            {navDropdownButton("brand", t("Brands"))}

            <li>
              <Link
                href="/product?wholesale=true"
                className={desktopLinkClass("/wholesale/36")}
              >
                <span className="relative rounded-full px-2.5 py-2 transition-colors hover:bg-black/[0.06]">
                  {t("Wholesale")}
                  <span className="pointer-events-none absolute left-1/2 -bottom-0.5 h-[2px] w-0 -translate-x-1/2 rounded-full bg-[#1E2B2B] transition-all duration-300 group-hover:w-3/5" />
                </span>
              </Link>
            </li>

            <li>
              <Link href="/aboutUs" className={desktopLinkClass("/aboutUs")}>
                <span className="relative rounded-full px-2.5 py-2 transition-colors hover:bg-black/[0.06]">
                  {t("About Us")}
                  <span className="pointer-events-none absolute left-1/2 -bottom-0.5 h-[2px] w-0 -translate-x-1/2 rounded-full bg-[#1E2B2B] transition-all duration-300 group-hover:w-3/5" />
                </span>
              </Link>
            </li>
          </ul>
        </nav>

        {/* Right controls — compact, consistent icon buttons, responsive below lg */}
        <div
          ref={searchWrapRef}
          className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5 md:gap-2 xl:gap-2.5"
        >
          {/* Inline expanding search input — lg and above only */}
          <div className="hidden lg:block">
            <AnimatePresence initial={false}>
              {isSearchOpen && (
                <motion.form
                  onSubmit={handleSearchSubmit}
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: "clamp(160px, 16vw, 260px)", opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="overflow-visible"
                >
                  <div className="relative">
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t("Search toys...")}
                      aria-label={t("Search toys")}
                      className="w-full rounded-full border border-black/10 bg-[var(--ph-surface)] px-4 py-2.5 pr-10 text-sm font-semibold text-[var(--ph-text)] outline-none placeholder:text-[var(--ph-text-faint)] transition-all"
                    />

                    <button
                      type="submit"
                      aria-label={t("Submit search")}
                      className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ph-text-soft)] transition-colors hover:bg-[var(--ph-primary-soft)] hover:text-[var(--ph-text)]"
                    >
                      <IoSearchOutline className="text-lg" />
                    </button>

                    {(suggestionsLoading || suggestions.length > 0) && (
                      <ul
                        className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border bg-[var(--ph-surface)] shadow-[0_18px_45px_rgba(15,23,42,0.14)]"
                        style={{ borderColor: "var(--ph-border)" }}
                      >
                        {suggestionsLoading ? (
                          <li className="px-4 py-3 text-xs font-medium text-[var(--ph-text-faint)]">
                            {t("Searching...")}
                          </li>
                        ) : (
                          suggestions.map((suggestion) => (
                            <li key={suggestion.id}>
                              <button
                                type="button"
                                onClick={() =>
                                  handleSuggestionClick(suggestion)
                                }
                                className="w-full px-4 py-2.5 text-left text-xs font-medium text-[var(--ph-text)] transition-colors hover:bg-[var(--ph-primary-soft)] sm:text-sm"
                              >
                                {suggestion.name}
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>

          {/* Wishlist — always visible; small screens also have it in the menu */}
          <Link
            href="/wishlist"
            aria-label={t("Wishlist")}
            className="relative flex h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 items-center justify-center rounded-full text-[#1E2B2B] transition-colors hover:bg-black/[0.08] dark:text-[var(--ph-text)] dark:hover:bg-white/[0.07]"
          >
            <FiHeart className="text-[18px] sm:text-[20px]" />
            {wishlistCount > 0 && (
              <span className="absolute right-0 top-0 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[var(--ph-coral)] px-1 text-[7px] font-extrabold text-white ring-2 ring-[var(--ph-primary)] dark:ring-[var(--ph-surface)]">
                {wishlistCount > 99 ? "99+" : wishlistCount}
              </span>
            )}
          </Link>

          {/* Search icon — responsive size for all screens below lg, unchanged at lg+ */}
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={toggleSearch}
            className="cursor-pointer flex h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 items-center justify-center rounded-full text-[#1E2B2B] transition-colors hover:bg-black/[0.08] dark:text-[var(--ph-text)] dark:hover:bg-white/[0.07]"
            aria-label={t(isSearchOpen ? "Close search" : "Search")}
          >
            {isSearchOpen ? (
              <IoClose className="text-[18px] sm:text-[20px]" />
            ) : (
              <IoSearchOutline className="text-[18px] sm:text-[20px]" />
            )}
          </motion.button>

          {/* AI Assistant — icon-only below lg (responsive sizing), full pill from lg */}
          <motion.button
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={() => router.push("/ai-assistant")}
            className="cursor-pointer hidden sm:flex items-center justify-center h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 lg:h-auto lg:w-auto rounded-full border border-transparent lg:border-[#1E2B2B]/10 bg-transparent lg:bg-[var(--ph-surface)] lg:px-2 xl:px-2.5 lg:py-2 text-[#1E2B2B] lg:shadow-sm transition-all duration-200 hover:bg-black/[0.08] lg:hover:bg-[var(--ph-surface)] lg:hover:border-[#1E2B2B]/20 lg:hover:shadow-md dark:text-[var(--ph-text)] dark:hover:bg-white/[0.07] dark:lg:bg-white/10 dark:lg:border-white/10"
            aria-label={t("AI Assistant")}
          >
            <IoSparklesOutline className="text-[16px] sm:text-[18px] lg:text-[17px]" />

            <span className="hidden xl:inline xl:ml-1.5 text-xs font-bold">
              {t("AI Assistant")}
            </span>
          </motion.button>

          {/* Cart — responsive sizing below lg, unchanged at lg+ */}
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={openCart}
            className="cursor-pointer relative flex h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 items-center justify-center rounded-full text-[#1E2B2B] transition-colors hover:bg-black/[0.08] dark:text-[var(--ph-text)] dark:hover:bg-white/[0.07]"
            aria-label={t("Open cart")}
          >
            <IoCartOutline className="text-[19px] sm:text-[21px]" />

            <AnimatePresence>
              {cartCount && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  className="absolute right-0 top-0 flex h-[15px] min-w-[15px] sm:h-[16px] sm:min-w-[16px] items-center justify-center rounded-full bg-[var(--ph-coral)] px-1 text-[7px] sm:text-[8px] font-extrabold text-white ring-2 ring-[var(--ph-primary)] dark:ring-[var(--ph-surface)]"
                >
                  {cartCount > 99 ? "99+" : cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          {/* Account / Login — responsive sizing on ALL screen sizes */}
          {user ? (
            <div ref={accountMenuRef} className="relative">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => setIsAccountOpen((prev) => !prev)}
                className="cursor-pointer flex h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 items-center justify-center overflow-hidden rounded-full border-2 border-[#1E2B2B]/20 bg-[var(--ph-surface)] shadow-sm transition-all duration-200 hover:border-[#1E2B2B]/40 hover:shadow-md dark:border-white/15"
                aria-label={t("Account menu")}
                aria-expanded={isAccountOpen}
              >
                {user?.image || user?.profile_image ? (
                  <Image
                    src={user.image || user.profile_image}
                    alt={user.name || "Profile"}
                    width={40}
                    height={40}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <IoPersonOutline className="text-[17px] sm:text-[19px] text-[#1E2B2B] dark:text-[var(--ph-text)]" />
                )}
              </motion.button>

              <AnimatePresence>
                {isAccountOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 top-[calc(100%+10px)] z-[80] w-48 overflow-hidden rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-1.5 shadow-[0_18px_45px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_45px_rgba(0,0,0,0.4)]"
                  >
                    <Link
                      href="/profile"
                      onClick={handleLinkClick}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--ph-text-soft)] transition-colors hover:bg-[var(--ph-primary-soft)] hover:text-[var(--ph-text)]"
                    >
                      <IoPersonOutline className="text-[18px]" />
                      {t("Profile")}
                    </Link>

                    <Link
                      href="/orders"
                      onClick={handleLinkClick}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--ph-text-soft)] transition-colors hover:bg-[var(--ph-primary-soft)] hover:text-[var(--ph-text)]"
                    >
                      <IoCartOutline className="text-[18px]" />
                      {t("My Orders")}
                    </Link>

                    <Link
                      href="/rewards"
                      onClick={handleLinkClick}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--ph-text-soft)] transition-colors hover:bg-[var(--ph-primary-soft)] hover:text-[var(--ph-text)]"
                    >
                      <FiGift className="text-[18px]" />
                      {t("Rewards")}
                    </Link>

                    <Link
                      href="/wishlist"
                      onClick={handleLinkClick}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--ph-text-soft)] transition-colors hover:bg-[var(--ph-primary-soft)] hover:text-[var(--ph-text)]"
                    >
                      <FiHeart className="text-[18px]" />
                      {t("Wishlist")}
                    </Link>

                    <Link
                      href="/compare"
                      onClick={handleLinkClick}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--ph-text-soft)] transition-colors hover:bg-[var(--ph-primary-soft)] hover:text-[var(--ph-text)]"
                    >
                      <FiBarChart2 className="text-[18px]" />
                      {t("Compare")}
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setIsAccountOpen(false);
                        logout();
                      }}
                      className="cursor-pointer flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[var(--ph-text-soft)] transition-colors hover:bg-[var(--ph-coral)]/10 hover:text-[var(--ph-coral)]"
                    >
                      <IoLogOutOutline className="text-[18px]" />
                      {t("Logout")}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Link
              href="/logIn"
              onClick={handleLinkClick}
              className="block rounded-full bg-[#1E2B2B] px-2 py-1.5 sm:px-2.5 sm:py-2 md:px-3.5 text-[11px] sm:text-xs md:text-sm font-bold text-[var(--ph-primary)] transition-transform hover:scale-[1.03] dark:bg-[var(--ph-primary)] dark:text-[#1E2B2B]"
            >
              {t("Login")}
            </Link>
          )}
        </div>
      </div>

      {/* Search dropdown (below header) — now shown for ALL screens below lg (mobile + tablet), hidden at lg+ where inline search is used instead */}
      <AnimatePresence>
        {isSearchOpen && (
          <motion.div
            ref={mobileSearchRef}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-visible border-t border-black/8 lg:hidden"
          >
            <form
              onSubmit={handleSearchSubmit}
              className="mx-auto w-full max-w-2xl px-4 pb-4 pt-3 sm:px-6"
            >
              <div className="relative">
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("Search for toys, brands, gifts...")}
                  aria-label={t("Search for toys, brands, gifts")}
                  className="w-full rounded-full border border-black/10 bg-[var(--ph-surface)] px-5 py-3 pr-12 text-sm font-semibold text-[var(--ph-text)] outline-none placeholder:text-[var(--ph-text-faint)]"
                />

                <button
                  type="submit"
                  aria-label={t("Submit search")}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#1E2B2B] text-[var(--ph-primary)] transition-transform hover:scale-105"
                >
                  <IoSearchOutline className="text-xl" />
                </button>

                {(suggestionsLoading || suggestions.length > 0) && (
                  <ul
                    className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border bg-[var(--ph-surface)] shadow-[0_18px_45px_rgba(15,23,42,0.14)]"
                    style={{ borderColor: "var(--ph-border)" }}
                  >
                    {suggestionsLoading ? (
                      <li className="px-4 py-3 text-xs font-medium text-[var(--ph-text-faint)]">
                        {t("Searching...")}
                      </li>
                    ) : (
                      suggestions.map((suggestion) => (
                        <li key={suggestion.id}>
                          <button
                            type="button"
                            onClick={() => handleSuggestionClick(suggestion)}
                            className="w-full px-4 py-2.5 text-left text-xs font-medium text-[var(--ph-text)] transition-colors hover:bg-[var(--ph-primary-soft)] sm:text-sm"
                          >
                            {suggestion.name}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
