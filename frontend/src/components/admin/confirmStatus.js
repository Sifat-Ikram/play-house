import { confirmAction, toastSuccess, toastError } from "@/lib/swal";
import { statusLabel, STATUS_STYLE } from "./orderStatus";

/**
 * Ask the admin before changing an order status.
 * Returns true on Yes, false on Cancel or click outside.
 */
export const confirmStatusChange = async (orderId, fromStatus, toStatus) => {
  const to = STATUS_STYLE[toStatus] || STATUS_STYLE.pending;

  return confirmAction({
    title: "Change order status?",
    html: `
            <div style="font-size: 14px; line-height: 1.7;">
                Order <b>#${orderId}</b><br/>
                <span style="opacity:.7">${statusLabel(fromStatus)}</span>
                &nbsp;→&nbsp;
                <b style="color:${to.color}">${statusLabel(toStatus)}</b>
            </div>
        `,
    confirmText: "Yes, change it",
  });
};

export { toastSuccess, toastError };
