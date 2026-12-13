"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FiXCircle } from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";
import { useLanguage } from "@/provider/LanguageProvider";
import { confirmAction, toastError, toastSuccess } from "@/lib/swal";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

// Shown only while an order is pending and unpaid. The server checks the same
// rule again, so a stale page cannot cancel a confirmed or paid order.
const CancelOrderButton = ({ orderId }) => {
  const { authFetch } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const handleCancel = async () => {
    const confirmed = await confirmAction({
      title: t("Cancel this order?"),
      text: t("The items go back in stock. You can place the order again later."),
      confirmText: t("Cancel order"),
      cancelText: t("Keep order"),
      danger: true,
    });

    if (!confirmed) return;

    setBusy(true);
    try {
      const res = await authFetch(`${baseUrl}/orders/${orderId}/cancel`, {
        method: "POST",
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Could not cancel the order");
      }

      toastSuccess(t("Order cancelled"));
      router.refresh();
    } catch (error) {
      toastError(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCancel}
      disabled={busy}
      className="inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition-colors disabled:opacity-50"
      style={{
        borderColor: "var(--ph-coral)",
        color: "var(--ph-coral)",
        fontFamily: "var(--font-body)",
      }}
    >
      <FiXCircle />
      {busy ? t("Cancelling...") : t("Cancel order")}
    </button>
  );
};

export default CancelOrderButton;
