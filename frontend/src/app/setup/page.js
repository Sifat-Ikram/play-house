"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const inputStyle = {
  borderColor: "var(--ph-border)",
  backgroundColor: "var(--ph-bg)",
  color: "var(--ph-text)",
  fontFamily: "var(--font-body)",
};

export default function SetupPage() {
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    store_name: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`${baseUrl}/setup/status`)
      .then((res) => res.json())
      .then((json) => setStatus(json.data || null))
      .catch(() => setError("Could not reach the API."));
  }, []);

  const set = (key) => (e) =>
    setForm((current) => ({ ...current, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`${baseUrl}/setup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Setup failed");
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="ph-shell min-h-screen py-12">
      <div className="mx-auto max-w-lg rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-6 sm:p-8">
        <h1
          className="text-2xl font-semibold text-[var(--ph-text)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          First-time setup
        </h1>

        {error && (
          <p className="mt-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
        )}

        {done ? (
          <div className="mt-4">
            <p className="text-sm text-[var(--ph-text-soft)]">
              Setup is complete. The form is now locked. Log in with your new admin
              account.
            </p>
            <Link
              href="/logIn"
              className="mt-4 inline-block rounded-full px-6 py-3 text-sm font-bold text-white"
              style={{ backgroundColor: "var(--ph-accent)" }}
            >
              Go to login
            </Link>
          </div>
        ) : !status ? (
          <p className="mt-4 text-sm text-[var(--ph-text-faint)]">Checking setup state...</p>
        ) : !status.can_run ? (
          <div className="mt-4 space-y-3 text-sm text-[var(--ph-text-soft)]">
            <p>
              Setup cannot run. {status.completed
                ? "This store is already locked."
                : "An admin account already exists."}
            </p>
            <Link href="/logIn" className="font-bold text-[var(--ph-accent-dark)]">
              Log in instead
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <p className="text-sm text-[var(--ph-text-soft)]">
              Make the first admin account. After this the form locks itself.
            </p>
            <input
              value={form.name}
              onChange={set("name")}
              placeholder="Your name"
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
              style={inputStyle}
            />
            <input
              type="email"
              value={form.email}
              onChange={set("email")}
              placeholder="Admin email"
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
              style={inputStyle}
            />
            <input
              type="password"
              value={form.password}
              onChange={set("password")}
              placeholder="Password (8+ characters)"
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
              style={inputStyle}
            />
            <input
              value={form.store_name}
              onChange={set("store_name")}
              placeholder="Store name (optional)"
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
              style={inputStyle}
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full px-6 py-3 text-sm font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: "var(--ph-accent)" }}
            >
              {busy ? "Creating..." : "Create admin and lock setup"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
