"use client";

import { useCallback, useEffect, useState } from "react";
import { FiCheck, FiMessageCircle } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { toastSuccess } from "@/lib/swal";
import {
  PageHeader,
  Card,
  inputClass,
  inputStyle,
} from "@/components/admin/AdminUI";

const STATUSES = ["open", "in_progress", "resolved", "closed"];

export default function AdminSupportPage() {
  const api = useAdminApi();
  const [tab, setTab] = useState("tickets");
  const [tickets, setTickets] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [replies, setReplies] = useState({});
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [t, q] = await Promise.all([
        api("/admin/support-tickets"),
        api("/admin/questions"),
      ]);
      setTickets(t.data || []);
      setQuestions(q.data || []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const saveTicket = async (ticket, patch) => {
    setError("");
    try {
      await api(`/admin/support-tickets/${ticket.id}`, {
        method: "PATCH",
        body: patch,
      });
      toastSuccess("Ticket updated");
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const saveAnswer = async (question) => {
    setError("");
    try {
      await api(`/admin/questions/${question.id}`, {
        method: "PATCH",
        body: { answer: answers[question.id] ?? question.answer ?? "" },
      });
      toastSuccess("Answer saved");
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Support"
        subtitle="Customer tickets and product questions"
      />

      <div className="mb-4 flex gap-2">
        {[
          ["tickets", `Tickets (${tickets.length})`],
          ["questions", `Questions (${questions.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className="rounded-full px-4 py-2 text-sm font-bold"
            style={{
              backgroundColor:
                tab === key ? "var(--ph-primary)" : "var(--ph-surface)",
              color: "var(--ph-text)",
              border: "1px solid var(--ph-border)",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
      )}

      {loading ? (
        <p className="text-sm text-[var(--ph-text-faint)]">Loading...</p>
      ) : tab === "tickets" ? (
        <div className="space-y-3">
          {tickets.length === 0 && (
            <p className="text-sm text-[var(--ph-text-faint)]">No tickets yet.</p>
          )}
          {tickets.map((t) => (
            <Card key={t.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[var(--ph-text)]">
                    {t.subject}
                  </p>
                  <p className="text-xs text-[var(--ph-text-faint)]">
                    {t.name} · {t.email} ·{" "}
                    {new Date(t.created_at).toLocaleString()}
                  </p>
                </div>
                <select
                  value={t.status}
                  onChange={(e) => saveTicket(t, { status: e.target.value })}
                  className={`${inputClass} w-auto`}
                  style={inputStyle}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--ph-text-soft)]">
                {t.message}
              </p>

              {t.admin_reply && (
                <p
                  className="mt-3 whitespace-pre-wrap rounded-xl px-3 py-2 text-sm text-[var(--ph-text-soft)]"
                  style={{ backgroundColor: "var(--ph-primary-soft)" }}
                >
                  {t.admin_reply}
                </p>
              )}

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <textarea
                  rows={2}
                  value={replies[t.id] ?? ""}
                  onChange={(e) =>
                    setReplies((r) => ({ ...r, [t.id]: e.target.value }))
                  }
                  placeholder="Write a reply"
                  className={`${inputClass} resize-none`}
                  style={inputStyle}
                />
                <button
                  type="button"
                  onClick={() =>
                    saveTicket(t, {
                      admin_reply: replies[t.id] || "",
                      status:
                        t.status === "open" ? "in_progress" : t.status,
                    })
                  }
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-[#1E2B2B]"
                  style={{ backgroundColor: "var(--ph-primary)" }}
                >
                  <FiMessageCircle /> Reply
                </button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {questions.length === 0 && (
            <p className="text-sm text-[var(--ph-text-faint)]">
              No questions yet.
            </p>
          )}
          {questions.map((q) => (
            <Card key={q.id}>
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                {q.product_name}
              </p>
              <p className="mt-1 text-sm font-semibold text-[var(--ph-text)]">
                {q.question}
              </p>
              <p className="text-[11px] text-[var(--ph-text-faint)]">
                {q.name} · {new Date(q.created_at).toLocaleDateString()}
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  value={answers[q.id] ?? q.answer ?? ""}
                  onChange={(e) =>
                    setAnswers((a) => ({ ...a, [q.id]: e.target.value }))
                  }
                  placeholder="Write the answer"
                  className={inputClass}
                  style={inputStyle}
                />
                <button
                  type="button"
                  onClick={() => saveAnswer(q)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-[#1E2B2B]"
                  style={{ backgroundColor: "var(--ph-primary)" }}
                >
                  <FiCheck /> Save answer
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
