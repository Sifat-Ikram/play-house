"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FiGrid, FiPackage, FiMapPin, FiSettings } from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";
import AccountOverview from "./AccountOverview";
import AccountOrders from "./AccountOrders";
import AccountSettings from "./AccountSettings";
import AddressManager from "./AddressManager";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const TABS = [
  { key: "overview", label: "Overview", icon: FiGrid },
  { key: "orders", label: "My Orders", icon: FiPackage },
  { key: "addresses", label: "Addresses", icon: FiMapPin },
  { key: "settings", label: "Settings", icon: FiSettings },
];

const ProfileContent = ({ initialProfile }) => {
  const { authFetch, isLoggedIn, authLoading } = useAuth();
  const [tab, setTab] = useState("overview");
  const [profile, setProfile] = useState(initialProfile);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await authFetch(`${baseUrl}/profile/dashboard`);
      if (res.ok) {
        const json = await res.json();
        setDashboard(json.data);
        setProfile(json.data.profile);
      }
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (!authLoading && isLoggedIn) load();
  }, [authLoading, isLoggedIn, load]);

  if (authLoading) return null;

  if (!isLoggedIn) {
    return (
      <div className="w-11/12 max-w-md mx-auto py-20 text-center">
        <p
          className="text-lg font-semibold text-[var(--ph-text)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Please log in to view your dashboard
        </p>
      </div>
    );
  }

  return (
    <div className="w-11/12 max-w-5xl mx-auto py-8 sm:py-12">
      <section
        className="relative isolate overflow-hidden rounded-[28px] mb-6"
        style={{ backgroundColor: "#FCD98C" }}
      >
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl"
          style={{ backgroundColor: "var(--ph-primary-dark)", opacity: 0.35 }}
        />
        <div className="relative z-10 flex flex-wrap items-center gap-4 px-6 sm:px-8 py-8 sm:py-10">
          <div
            className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full text-2xl"
            style={{ backgroundColor: "var(--ph-surface)" }}
          >
            👤
          </div>
          <div className="min-w-0">
            <p
              className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.16em] mb-1"
              style={{
                color: "var(--ph-primary-dark)",
                fontFamily: "var(--font-body)",
              }}
            >
              My Account
            </p>
            <h1
              className="text-xl sm:text-2xl font-semibold text-[#1E2B2B] truncate"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {profile?.name || "Your Dashboard"}
            </h1>
            <p
              className="text-xs sm:text-sm text-[#1E2B2B]/70 truncate"
              style={{ fontFamily: "var(--font-body)" }}
            >
              {profile?.email}
            </p>
          </div>
        </div>
      </section>

      <nav
        className="mb-6 flex gap-1.5 overflow-x-auto rounded-full border p-1.5"
        style={{
          borderColor: "var(--ph-border)",
          backgroundColor: "var(--ph-surface)",
        }}
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className="inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition-colors"
              style={{
                backgroundColor: active ? "var(--ph-primary)" : "transparent",
                color: active ? "#1E2B2B" : "var(--ph-text-soft)",
                fontFamily: "var(--font-body)",
              }}
            >
              <Icon /> {t.label}
            </button>
          );
        })}
      </nav>

      {loading ? (
        <p className="py-10 text-center text-sm text-[var(--ph-text-faint)]">
          Loading your dashboard...
        </p>
      ) : (
        <>
          {tab === "overview" && (
            <AccountOverview dashboard={dashboard} onTab={setTab} />
          )}
          {tab === "orders" && <AccountOrders />}
          {tab === "addresses" && <AddressManager />}
          {tab === "settings" && (
            <AccountSettings profile={profile} onProfileChange={setProfile} />
          )}
        </>
      )}
    </div>
  );
};

export default ProfileContent;
