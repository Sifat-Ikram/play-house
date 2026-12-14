"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiAward, FiCopy, FiUsers } from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";
import { toastError, toastSuccess } from "@/lib/swal";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const RewardsContent = () => {
  const { authFetch, isLoggedIn, authLoading } = useAuth();
  const [summary, setSummary] = useState(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await authFetch(`${baseUrl}/shop/loyalty`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not load points");
      setSummary(json.data);
    } catch (err) {
      setError(err.message);
    }
  }, [authFetch]);

  useEffect(() => {
    if (!authLoading && isLoggedIn) load();
  }, [authLoading, isLoggedIn, load]);

  const copy = async () => {
    if (!summary?.referral?.code) return;
    const link = `${window.location.origin}/register?ref=${summary.referral.code}`;
    try {
      await navigator.clipboard.writeText(link);
      toastSuccess("Referral link copied");
    } catch {
      toastError(link);
    }
  };

  const claim = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const res = await authFetch(`${baseUrl}/shop/referrals/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not use this code");
      setMessage(`You earned ${json.data.reward_points} points.`);
      setCode("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (authLoading) return null;

  if (!isLoggedIn) {
    return (
      <div className="ph-shell py-16 text-center">
        <p className="mb-4 text-lg font-semibold text-[var(--ph-text)]">
          Log in to see your points.
        </p>
        <Link
          href="/logIn"
          className="rounded-full px-6 py-3 text-sm font-bold text-white"
          style={{ backgroundColor: "var(--ph-accent)" }}
        >
          Go to login
        </Link>
      </div>
    );
  }

  return (
    <div className="ph-shell py-6 sm:py-10">
      <section
        className="mb-6 rounded-[24px] px-5 py-7 sm:rounded-[28px] sm:px-8 sm:py-9"
        style={{ backgroundColor: "#B9E6E3" }}
      >
        <p
          className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em]"
          style={{ color: "var(--ph-accent-dark)", fontFamily: "var(--font-body)" }}
        >
          Rewards
        </p>
        <h1
          className="text-2xl font-semibold text-[#1E2B2B] sm:text-3xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Loyalty points and referrals
        </h1>
      </section>

      {error && <p className="mb-4 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}
      {message && <p className="mb-4 text-sm font-semibold" style={{ color: "#1E9C79" }}>{message}</p>}

      {summary && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
              Points
            </p>
            <p className="mt-1 text-3xl font-semibold text-[var(--ph-text)]">
              {summary.points}
            </p>
            <p className="mt-1 text-xs text-[var(--ph-text-soft)]">
              {summary.tier} member · {summary.lifetime_points} lifetime points
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
              <FiUsers /> Invite a friend
            </p>
            <p className="mt-2 break-all text-lg font-semibold text-[var(--ph-text)]">
              {summary.referral?.code}
            </p>
            <button
              type="button"
              onClick={copy}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--ph-border)] px-4 py-2 text-xs font-bold"
            >
              <FiCopy /> Copy link
            </button>
          </div>

          <form
            onSubmit={claim}
            className="rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-5"
          >
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
              <FiAward /> Have a code?
            </p>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="PH123ABC"
              className="mt-2 w-full rounded-xl border px-3 py-2.5 text-sm"
              style={{
                borderColor: "var(--ph-border)",
                backgroundColor: "var(--ph-bg)",
                color: "var(--ph-text)",
              }}
            />
            <button
              type="submit"
              className="mt-3 rounded-full px-4 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: "var(--ph-accent)" }}
            >
              Use code
            </button>
          </form>
        </div>
      )}

      {summary && (
        <div className="mt-8">
          <h2
            className="mb-3 text-lg font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Points history
          </h2>
          {summary.history.length === 0 ? (
            <p className="text-sm text-[var(--ph-text-faint)]">
              No points yet. Points arrive when an order is delivered.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--ph-border)] rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)]">
              {summary.history.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="text-[var(--ph-text)]">{row.reason}</span>
                  <span
                    className="font-bold"
                    style={{ color: row.points >= 0 ? "#1E9C79" : "var(--ph-coral)" }}
                  >
                    {row.points >= 0 ? "+" : ""}
                    {row.points}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default RewardsContent;
