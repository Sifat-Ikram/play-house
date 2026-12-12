export const ORDER_STATUS_STYLE = {
  pending: { bg: "var(--ph-primary-soft)", color: "var(--ph-primary-dark)" },
  confirmed: { bg: "#DDEBFF", color: "#2F5DA8" },
  shipped: { bg: "#E4E0FF", color: "#5A4BC2" },
  delivered: { bg: "#DFF5EA", color: "#1E9C79" },
  cancelled: { bg: "#FFE7E3", color: "var(--ph-coral)" },
  return_requested: { bg: "#FFE9D2", color: "#C46A12" },
  returned: { bg: "#EDE5E0", color: "#7A5A48" },
  refunded: { bg: "#E8EDEF", color: "#4F6670" },
};

export const orderStatusStyle = (status) =>
  ORDER_STATUS_STYLE[status] || ORDER_STATUS_STYLE.pending;

export const orderStatusLabel = (status) =>
  String(status || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const PAYMENT_STATUS_STYLE = {
  unpaid: { bg: "#F1EEE7", color: "#6B7A7A" },
  pending: { bg: "#FFF3D6", color: "#B97A0A" },
  pending_verification: { bg: "#FFF3D6", color: "#B97A0A" },
  paid: { bg: "#DFF5EA", color: "#1E9C79" },
  failed: { bg: "#FFE7E3", color: "var(--ph-coral)" },
  cancelled: { bg: "#E8EDEF", color: "#4F6670" },
  refunded: { bg: "#E4E0FF", color: "#5A4BC2" },
};

export const paymentStatusStyle = (status) =>
  PAYMENT_STATUS_STYLE[status] || PAYMENT_STATUS_STYLE.unpaid;

export const paymentStatusLabel = (status) =>
  String(status || "unpaid")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
