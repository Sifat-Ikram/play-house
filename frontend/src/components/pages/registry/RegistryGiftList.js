"use client";

import { useState } from "react";
import Image from "next/image";
import { FiCheck, FiGift } from "react-icons/fi";
import { toastError, toastSuccess } from "@/lib/swal";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const FALLBACK_IMAGE = "https://i.ibb.co.com/dsNfjCKm/download-14.jpg";

const RegistryGiftList = ({ slug, items }) => {
  const [rows, setRows] = useState(items);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(null);

  const mark = async (item) => {
    if (item.quantity_purchased >= item.quantity_wanted) return;
    setBusy(item.id);
    try {
      const res = await fetch(
        `${baseUrl}/shop/registries/${slug}/items/${item.id}/purchased`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ buyer_name: name }),
        },
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not save");
      setRows((current) =>
        current.map((row) => (row.id === item.id ? { ...row, ...json.data } : row)),
      );
      toastSuccess("Thank you! The gift is marked as bought.");
    } catch (err) {
      toastError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <label className="mb-6 block max-w-sm text-xs font-bold text-[var(--ph-text)]">
        Your name (shown to the family)
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm"
          style={{
            borderColor: "var(--ph-border)",
            backgroundColor: "var(--ph-surface)",
            color: "var(--ph-text)",
          }}
        />
      </label>

      <ul className="space-y-3">
        {rows.map((item) => {
          const bought = item.quantity_purchased >= item.quantity_wanted;
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--ph-border)] bg-[var(--ph-surface)] p-3"
            >
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[var(--ph-border)]">
                <Image
                  src={item.product?.display_image_url || FALLBACK_IMAGE}
                  alt={item.product_name}
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--ph-text)]">
                  {item.product_name}
                </p>
                <p className="text-[11px] text-[var(--ph-text-faint)]">
                  {bought ? "Already bought" : `${item.quantity_wanted - item.quantity_purchased} still needed`}
                  {item.purchased_by ? ` · last by ${item.purchased_by}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => mark(item)}
                disabled={bought || busy === item.id}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                style={{ backgroundColor: bought ? "#1E9C79" : "var(--ph-accent)" }}
              >
                {bought ? <FiCheck /> : <FiGift />}
                {bought ? "Bought" : busy === item.id ? "Saving..." : "I will buy this"}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default RegistryGiftList;
