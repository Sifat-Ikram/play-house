"use client";

import { useCallback, useEffect, useState } from "react";
import { FiEye, FiSave } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { toastSuccess } from "@/lib/swal";
import {
  PageHeader,
  Card,
  Field,
  inputClass,
  inputStyle,
} from "@/components/admin/AdminUI";

export default function AdminEmailTemplatesPage() {
  const api = useAdminApi();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [previewBusy, setPreviewBusy] = useState("");
  const [preview, setPreview] = useState(null);

  const load = useCallback(async () => {
    try {
      const json = await api("/admin/email-templates");
      setTemplates(json.data || []);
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

  const setField = (key, field) => (e) => {
    const value = field === "is_active" ? e.target.checked : e.target.value;
    setTemplates((list) =>
      list.map((t) => (t.template_key === key ? { ...t, [field]: value } : t)),
    );
  };

  const save = async (template) => {
    setBusyKey(template.template_key);
    setError("");
    try {
      await api(`/admin/email-templates/${template.template_key}`, {
        method: "PUT",
        body: {
          subject: template.subject,
          body_html: template.body_html,
          is_active: template.is_active,
        },
      });
      toastSuccess("Email template saved");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyKey("");
    }
  };

  const openPreview = async (template) => {
    setPreviewBusy(template.template_key);
    setError("");
    try {
      const json = await api("/admin/email-templates/preview", {
        method: "POST",
        body: {
          key: template.template_key,
          subject: template.subject,
          body_html: template.body_html,
        },
      });
      setPreview({ key: template.template_key, ...json.data });
    } catch (e) {
      setError(e.message);
    } finally {
      setPreviewBusy("");
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Email Templates" subtitle="Edit the emails Play House sends" />
        <p className="text-sm text-[var(--ph-text-faint)]">Loading...</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Email Templates"
        subtitle="Edit email words. Turn a template off to use the built-in text."
      />
      {error && (
        <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>
      )}

      <p className="mb-4 text-xs text-[var(--ph-text-soft)]">
        You can use these words in any template: {"{{order_id}}"}, {"{{customer_name}}"}, {"{{order_total}}"}, {"{{payment_method}}"}, {"{{transaction_id}}"}, {"{{payment_amount}}"}, {"{{refund_amount}}"}, {"{{note}}"}, {"{{status}}"}, {"{{phone}}"}, {"{{reset_link}}"}, {"{{ticket_subject}}"}, {"{{ticket_status}}"}, {"{{ticket_reply}}"}
      </p>

      <div className="space-y-4">
        {templates.map((template) => (
          <Card key={template.template_key}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-[var(--ph-text)]">
                  {template.label}
                </p>
                <p className="text-[11px] text-[var(--ph-text-faint)]">
                  {template.template_key}
                  {template.using_default ? " · built-in text in use" : " · custom text in use"}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold text-[var(--ph-text)]">
                <input
                  type="checkbox"
                  checked={template.is_active}
                  onChange={setField(template.template_key, "is_active")}
                  style={{ accentColor: "#F5A623" }}
                />
                Use my text
              </label>
            </div>

            <div className="space-y-3">
              <Field label="Subject">
                <input
                  value={template.subject || ""}
                  onChange={setField(template.template_key, "subject")}
                  placeholder="Email subject"
                  className={inputClass}
                  style={inputStyle}
                />
              </Field>
              <Field
                label="Email body (HTML)"
                hint="You can write simple HTML like <p>text</p> and <b>bold</b>."
              >
                <textarea
                  rows={7}
                  value={template.body_html || ""}
                  onChange={setField(template.template_key, "body_html")}
                  placeholder="<p>Hello {{customer_name}}, your order {{order_id}} is ready.</p>"
                  className={`${inputClass} font-mono text-xs`}
                  style={inputStyle}
                />
              </Field>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busyKey === template.template_key}
                onClick={() => save(template)}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                style={{ backgroundColor: "var(--ph-accent)" }}
              >
                <FiSave />{" "}
                {busyKey === template.template_key ? "Saving..." : "Save template"}
              </button>
              <button
                type="button"
                disabled={previewBusy === template.template_key}
                onClick={() => openPreview(template)}
                className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-bold disabled:opacity-60"
                style={{
                  borderColor: "var(--ph-border)",
                  color: "var(--ph-text)",
                }}
              >
                <FiEye />{" "}
                {previewBusy === template.template_key
                  ? "Loading..."
                  : "Preview"}
              </button>
            </div>

            {preview?.key === template.template_key && (
              <div
                className="mt-4 rounded-xl border p-3"
                style={{ borderColor: "var(--ph-border)" }}
              >
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
                  Preview with sample data
                </p>
                <p className="mb-2 text-sm font-semibold text-[var(--ph-text)]">
                  {preview.subject || "(no subject)"}
                </p>
                <div
                  className="overflow-auto rounded-lg bg-white p-3 text-sm text-[#1E2B2B]"
                  dangerouslySetInnerHTML={{ __html: preview.html || "" }}
                />
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="mt-2 text-xs font-bold text-[var(--ph-text-soft)] underline"
                >
                  Close preview
                </button>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
