export const PAYMENT_STATUS = {
  unpaid: { label: "Unpaid", bg: "#EDE5E0", color: "#7A5A48" },
  pending: { label: "Payment pending", bg: "#FFE9D2", color: "#C46A12" },
  pending_verification: {
    label: "Verify payment",
    bg: "#FFF3D6",
    color: "#B97A0A",
  },
  paid: { label: "Paid", bg: "#DFF5EA", color: "#1E9C79" },
  failed: { label: "Payment failed", bg: "#FFE7E3", color: "#D9503F" },
  cancelled: { label: "Payment cancelled", bg: "#FFE7E3", color: "#D9503F" },
  refunded: { label: "Refunded", bg: "#E8EDEF", color: "#4F6670" },
};

export const paymentStyle = (key) =>
  PAYMENT_STATUS[key] || PAYMENT_STATUS.unpaid;

export const paymentLabel = (key) =>
  PAYMENT_STATUS[key]?.label || key || "Unpaid";
