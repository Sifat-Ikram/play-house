"use client";

import { useState } from "react";
import { FiGift } from "react-icons/fi";
import ProductGrid from "@/components/pages/shared/ProductGrid";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const AGES = [
  ["", "Any age"],
  ["0", "Baby (0-1)"],
  ["2", "Toddler (2-3)"],
  ["4", "Preschool (4-5)"],
  ["6", "School (6-8)"],
  ["9", "Big kid (9+)"],
];

const INTERESTS = [
  "",
  "Cars",
  "Dolls",
  "Building",
  "Animals",
  "Art",
  "Science",
  "Outdoor",
  "Puzzles",
];

const OCCASIONS = [
  "",
  "Birthday",
  "Eid",
  "Newborn",
  "School",
  "Holiday",
  "Just because",
];

const inputStyle = {
  borderColor: "var(--ph-border)",
  backgroundColor: "var(--ph-surface)",
  color: "var(--ph-text)",
  fontFamily: "var(--font-body)",
};

const GiftFinderContent = () => {
  const [form, setForm] = useState({
    minAge: "",
    maxAge: "",
    interest: "",
    occasion: "",
    budget: "",
  });
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (key) => (e) =>
    setForm((current) => ({ ...current, [key]: e.target.value }));

  const search = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      Object.entries(form).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
      const res = await fetch(`${baseUrl}/shop/gift-finder?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not search");
      setResults(json.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ph-shell py-6 sm:py-10">
      <section
        className="mb-6 overflow-hidden rounded-[24px] px-5 py-7 sm:mb-8 sm:rounded-[28px] sm:px-8 sm:py-9"
        style={{ backgroundColor: "#B9E6E3" }}
      >
        <p
          className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] sm:text-xs"
          style={{ color: "var(--ph-accent-dark)", fontFamily: "var(--font-body)" }}
        >
          Gift finder
        </p>
        <h1
          className="text-2xl font-semibold text-[#1E2B2B] sm:text-3xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Find the right toy in four answers
        </h1>
      </section>

      <form
        onSubmit={search}
        className="mb-8 grid gap-3 rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-5"
      >
        <label className="text-xs font-bold text-[var(--ph-text)]">
          Age
          <select
            value={form.minAge}
            onChange={(e) =>
              setForm((current) => ({
                ...current,
                minAge: e.target.value,
                maxAge: e.target.value ? String(Number(e.target.value) + 3) : "",
              }))
            }
            className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm"
            style={inputStyle}
          >
            {AGES.map(([value, label]) => (
              <option key={label} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-bold text-[var(--ph-text)]">
          Interest
          <select
            value={form.interest}
            onChange={set("interest")}
            className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm"
            style={inputStyle}
          >
            {INTERESTS.map((value) => (
              <option key={value || "any"} value={value}>
                {value || "Any interest"}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-bold text-[var(--ph-text)]">
          Occasion
          <select
            value={form.occasion}
            onChange={set("occasion")}
            className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm"
            style={inputStyle}
          >
            {OCCASIONS.map((value) => (
              <option key={value || "any"} value={value}>
                {value || "Any occasion"}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-bold text-[var(--ph-text)]">
          Budget (BDT)
          <input
            type="number"
            min="0"
            value={form.budget}
            onChange={set("budget")}
            placeholder="2000"
            className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm"
            style={inputStyle}
          />
        </label>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 self-end rounded-full px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
          style={{ backgroundColor: "var(--ph-accent)" }}
        >
          <FiGift /> {loading ? "Searching..." : "Find toys"}
        </button>
      </form>

      {error && (
        <p className="mb-4 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
      )}

      {results !== null && (
        <>
          <h2
            className="mb-3 text-lg font-semibold text-[var(--ph-text)]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {results.length} toy{results.length === 1 ? "" : "s"} match
          </h2>
          <ProductGrid
            items={results}
            emptyText="No toy matches all four answers. Try a higher budget or another age."
          />
        </>
      )}
    </div>
  );
};

export default GiftFinderContent;
