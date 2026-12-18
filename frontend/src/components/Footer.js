"use client";

import Image from "next/image";
import Link from "next/link";
import logo from "@/assets/playhouse.webp";
import {
  AiOutlineFacebook,
  AiOutlineInstagram,
  AiOutlineLinkedin,
} from "react-icons/ai";
import { FaXTwitter } from "react-icons/fa6";
import { TbBrandYoutube } from "react-icons/tb";
import { useLanguage } from "@/provider/LanguageProvider";

const socialLinks = [
  { href: "https://facebook.com", label: "Facebook", Icon: AiOutlineFacebook },
  {
    href: "https://instagram.com",
    label: "Instagram",
    Icon: AiOutlineInstagram,
  },
  { href: "https://x.com", label: "Twitter", Icon: FaXTwitter },
  { href: "https://linkedin.com", label: "LinkedIn", Icon: AiOutlineLinkedin },
  { href: "https://youtube.com", label: "YouTube", Icon: TbBrandYoutube },
];

const careLinks = [
  { label: "Contact Us", href: "/contact" },
  { label: "Support", href: "/support" },
  { label: "Track Order", href: "/track" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms of Service", href: "/terms" },
  { label: "Shipping & Returns", href: "/shipping-returns" },
  { label: "FAQs", href: "/faq" },
];

const Footer = () => {
  const { t } = useLanguage();

  return (
    <footer className="relative bg-[var(--ph-accent-dark)] pt-14 text-[var(--ph-bg)] sm:pt-20">
      {/* Soft top divider glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-[linear-gradient(90deg,transparent,var(--ph-primary),transparent)]"
      />

      <div className="ph-shell space-y-10 sm:space-y-12 lg:space-y-8">
        <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-10 sm:gap-12 lg:gap-8">
          <div className="w-full grid grid-cols-1 sm:grid-cols-3 lg:col-span-2 gap-10 sm:gap-12 lg:gap-8">
            {/* Logo and Description */}
            <div className="sm:col-span-2 max-lg:col-span-2 flex flex-col items-center gap-4 text-center sm:items-start sm:text-left">
              <Link
                href="/"
                className="inline-block transition-transform duration-200 hover:scale-[1.03]"
              >
                <Image
                  src={logo}
                  alt="Play House Logo"
                  width={160}
                  height={90}
                  className="h-[52px] w-auto object-contain sm:h-[60px]"
                />
              </Link>
              <p className="text-sm leading-relaxed text-[var(--ph-bg)]/75">
                {t(
                  "Bringing joy to every little heart with toys made for imagination, learning, and play.",
                )}
              </p>

              {/* Social icons */}
              <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                {socialLinks.map(({ href, label, Icon }) => (
                  <Link
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--ph-bg)]/20 bg-[var(--ph-bg)]/10 text-[var(--ph-bg)] transition-all duration-200 hover:-translate-y-1 hover:border-[var(--ph-primary)] hover:bg-[var(--ph-primary)] hover:text-[#1E2B2B]"
                  >
                    <Icon className="text-lg" />
                  </Link>
                ))}
              </div>
            </div>

            {/* Customer Care */}
            <div className="flex flex-col items-center gap-3 text-center sm:items-start sm:text-left">
              <h2 className="font-[var(--font-display)] text-sm font-bold tracking-wide text-[var(--ph-primary)] sm:text-base">
                {t("Customer Care")}
              </h2>
              <ul className="flex flex-col items-center gap-2.5 sm:items-start">
                {careLinks.map(({ label, href }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="text-sm text-[var(--ph-bg)]/75 transition-colors hover:text-[var(--ph-primary)]"
                    >
                      {t(label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Newsletter */}
          <div className="flex w-full min-w-0 flex-col lg:col-span-1 items-center gap-3 text-center lg:text-left lg:items-start">
            <h2 className="font-[var(--font-display)] text-sm font-bold tracking-wide text-[var(--ph-primary)] sm:text-base">
              {t("Stay Updated")}
            </h2>
            <p className="text-sm text-[var(--ph-bg)]/75">
              {t(
                "Join our newsletter for new arrivals, offers, and playful surprises.",
              )}
            </p>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="flex w-full flex-col gap-3 sm:flex-row sm:justify-center"
            >
              <input
                type="email"
                required
                aria-label={t("Email address for newsletter")}
                placeholder={t("Enter your email")}
                className="w-full rounded-full border border-[var(--ph-bg)]/20 bg-[var(--ph-bg)]/10 px-4 py-3 text-sm font-medium text-[var(--ph-bg)] outline-none placeholder:text-[var(--ph-bg)]/50 transition-all sm:max-w-[240px]"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--ph-primary)] px-5 py-3 text-sm font-bold text-[#1E2B2B] transition-transform duration-200 hover:scale-[1.03] hover:bg-[var(--ph-primary-dark)] sm:w-auto"
              >
                {t("Subscribe")}
              </button>
            </form>

            <p className="text-xs text-[var(--ph-bg)]/55">
              {t(
                "By subscribing you agree to our Privacy Policy and consent to receive updates from our company.",
              )}
            </p>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-[var(--ph-bg)]/15 py-6 sm:flex-row">
          <p className="text-center text-sm text-[var(--ph-bg)]/70">
            © {new Date().getFullYear()} Play House. {t("All rights reserved.")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <Link
              href="/privacy-policy"
              className="text-sm text-[var(--ph-bg)]/70 transition-colors hover:text-[var(--ph-primary)] hover:underline"
            >
              {t("Privacy Policy")}
            </Link>
            <Link
              href="/terms"
              className="text-sm text-[var(--ph-bg)]/70 transition-colors hover:text-[var(--ph-primary)] hover:underline"
            >
              {t("Terms of Service")}
            </Link>
            <button
              type="button"
              className="cursor-pointer text-sm text-[var(--ph-bg)]/70 transition-colors hover:text-[var(--ph-primary)] hover:underline"
            >
              {t("Cookies Settings")}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
