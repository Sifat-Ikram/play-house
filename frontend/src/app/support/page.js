"use client";

import { useEffect, useState } from "react";
import { FiLifeBuoy, FiSend } from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

export default function SupportPage() {
  const { user, authFetch, isLoggedIn } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [tickets, setTickets] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    setForm((f) => ({
      ...f,
      name: f.name || user?.name || "",
      email: f.email || user?.email || "",
    }));
  }, [user]);

  useEffect(() => {
    if (!isLoggedIn || !authFetch) return;
    authFetch(`${baseUrl}/platform/support-tickets/mine`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setTickets(json?.data || []))
      .catch(() => {});
  }, [isLoggedIn, authFetch]);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setDone(false);
    if (!form.name || !form.email || !form.subject || !form.message) {
      setError("Please fill in every field.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${baseUrl}/platform/support-tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not send your message");
      setDone(true);
      setForm((f) => ({ ...f, subject: "", message: "" }));
      if (isLoggedIn && authFetch) {
        const mine = await authFetch(`${baseUrl}/platform/support-tickets/mine`);
        if (mine.ok) setTickets((await mine.json())?.data || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const input =
    "w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none";
  const inputStyle = {
    borderColor: "var(--ph-border)",
    backgroundColor: "var(--ph-bg)",
    color: "var(--ph-text)",
  };

  return (
    <main className="min-h-screen bg-[var(--ph-bg)] px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <h1
          className="flex items-center gap-2 text-2xl font-semibold text-[var(--ph-text)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          <FiLifeBuoy /> Support
        </h1>
        <p className="mt-1 text-sm text-[var(--ph-text-soft)]">
          Send us a message. We reply by email.
        </p>

        <form
          onSubmit={submit}
          className="mt-5 space-y-3 rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-5 sm:p-6"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={form.name}
              onChange={set("name")}
              placeholder="Your name"
              className={input}
              style={inputStyle}
            />
            <input
              type="email"
              value={form.email}
              onChange={set("email")}
              placeholder="Your email"
              className={input}
              style={inputStyle}
            />
          </div>
          <input
            value={form.subject}
            onChange={set("subject")}
            placeholder="Subject"
            className={input}
            style={inputStyle}
          />
          <textarea
            value={form.message}
            onChange={set("message")}
            placeholder="How can we help?"
            rows={5}
            className={input}
            style={inputStyle}
          />
          {error && (
            <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
          )}
          {done && (
            <p className="text-sm font-semibold" style={{ color: "#1E9C79" }}>
              Your ticket is open. We will reply by email.
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-60"
            style={{ backgroundColor: "var(--ph-primary)" }}
          >
            <FiSend /> {busy ? "Sending..." : "Send message"}
          </button>
        </form>

        {tickets.length > 0 && (
          <section className="mt-8">
            <h2
              className="text-lg font-semibold text-[var(--ph-text)]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Your tickets
            </h2>
            <div className="mt-3 space-y-2">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border p-4"
                  style={{ borderColor: "var(--ph-border)" }}
                >
                  <p className="text-sm font-semibold text-[var(--ph-text)]">
                    {t.subject}
                  </p>
                  <p className="text-[11px] uppercase tracking-wide text-[var(--ph-text-faint)]">
                    {t.status} · {new Date(t.created_at).toLocaleDateString()}
                  </p>
                  {t.admin_reply && (
                    <p className="mt-2 rounded-xl px-3 py-2 text-sm text-[var(--ph-text-soft)]" style={{ backgroundColor: "var(--ph-primary-soft)" }}>
                      {t.admin_reply}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
