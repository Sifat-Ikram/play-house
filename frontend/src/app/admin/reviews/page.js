"use client";

import { useCallback, useEffect, useState } from "react";
import { FiEye, FiEyeOff, FiStar } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { PageHeader, Card, Dropdown } from "@/components/admin/AdminUI";

const FILTERS = [
  { value: "", label: "All reviews" },
  { value: "published", label: "Published" },
  { value: "hidden", label: "Hidden" },
];

export default function AdminReviewsPage() {
  const api = useAdminApi();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const json = await api(`/admin/reviews${status ? `?status=${status}` : ""}`);
      setRows(json.data || []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [api, status]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (row) => {
    try {
      await api(`/admin/reviews/${row.review_id}`, {
        method: "PATCH",
        body: { published: !row.is_published },
      });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Review moderation"
        subtitle="Hide a review or its photos when they break the shop rules"
      />

      <div className="mb-4 max-w-xs">
        <Dropdown options={FILTERS} value={status} onChange={setStatus} />
      </div>

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      {loading ? (
        <p className="text-sm text-[var(--ph-text-faint)]">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-[var(--ph-text-faint)]">No reviews to show.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Card key={row.review_id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--ph-text)]">
                    {row.user_name} · {row.product_name || `Product #${row.product_id}`}
                  </p>
                  <p className="flex items-center gap-0.5 text-xs" style={{ color: "var(--ph-primary)" }}>
                    {Array.from({ length: Number(row.review_rating) || 0 }).map((_, index) => (
                      <FiStar key={index} />
                    ))}
                  </p>
                  <p className="mt-1 text-sm text-[var(--ph-text-soft)]">{row.review_comment}</p>
                  {Array.isArray(row.images) && row.images.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {row.images.map((url, index) => (
                        <a
                          key={url + index}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="relative h-16 w-16 overflow-hidden rounded-lg border"
                          style={{ borderColor: "var(--ph-border)" }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="Review" className="h-full w-full object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: row.is_published ? "#DFF5EA" : "#FFE7E3",
                      color: row.is_published ? "#1E9C79" : "var(--ph-coral)",
                    }}
                  >
                    {row.is_published ? "published" : "hidden"}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggle(row)}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-bold"
                    style={{ borderColor: "var(--ph-border)" }}
                  >
                    {row.is_published ? <FiEyeOff /> : <FiEye />}
                    {row.is_published ? "Hide" : "Publish"}
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
