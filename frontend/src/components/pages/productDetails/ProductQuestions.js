"use client";

import { useCallback, useEffect, useState } from "react";
import { FiMessageCircle, FiSend } from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

export default function ProductQuestions({ productId }) {
  const { user } = useAuth();
  const [questions, setQuestions] = useState([]);
  const [name, setName] = useState("");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user]);

  const load = useCallback(async () => {
    if (!productId) return;
    try {
      const res = await fetch(`${baseUrl}/platform/questions/${productId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      setQuestions(json?.data || []);
    } catch {
      setQuestions([]);
    }
  }, [productId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setDone(false);
    if (!name.trim() || !question.trim()) {
      setError("Please write your name and your question.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${baseUrl}/platform/questions/${productId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, question }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not send your question");
      setQuestion("");
      setDone(true);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-10 w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
      <div className="rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-5 sm:p-7">
        <h2
          className="flex items-center gap-2 text-lg font-semibold text-[var(--ph-text)] sm:text-xl"
          style={{ fontFamily: "var(--font-display)" }}
        >
          <FiMessageCircle /> Questions & Answers
        </h2>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{
                borderColor: "var(--ph-border)",
                backgroundColor: "var(--ph-bg)",
                color: "var(--ph-text)",
              }}
            />
            <div className="flex gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about this toy"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                style={{
                  borderColor: "var(--ph-border)",
                  backgroundColor: "var(--ph-bg)",
                  color: "var(--ph-text)",
                }}
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-60"
                style={{ backgroundColor: "var(--ph-primary)" }}
              >
                <FiSend /> {busy ? "Sending..." : "Ask"}
              </button>
            </div>
          </div>
          {error && (
            <p className="text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
          )}
          {done && (
            <p className="text-sm font-semibold" style={{ color: "#1E9C79" }}>
              Thank you. Your question is now on this page.
            </p>
          )}
        </form>

        <div className="mt-6 space-y-3">
          {questions.length === 0 ? (
            <p className="text-sm text-[var(--ph-text-soft)]">
              No questions yet. Ask the first one.
            </p>
          ) : (
            questions.map((q) => (
              <div
                key={q.id}
                className="rounded-2xl border p-4"
                style={{ borderColor: "var(--ph-border)" }}
              >
                <p className="text-sm font-semibold text-[var(--ph-text)]">
                  {q.question}
                </p>
                <p className="mt-1 text-[11px] text-[var(--ph-text-faint)]">
                  Asked by {q.name} ·{" "}
                  {new Date(q.created_at).toLocaleDateString()}
                </p>
                {q.answer ? (
                  <p className="mt-2 rounded-xl px-3 py-2 text-sm text-[var(--ph-text-soft)]" style={{ backgroundColor: "var(--ph-primary-soft)" }}>
                    {q.answer}
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-[var(--ph-text-faint)]">
                    Not answered yet.
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
