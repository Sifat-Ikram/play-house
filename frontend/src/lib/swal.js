"use client";

/**
 * One shared SweetAlert2 setup for the whole site.
 * Every dialog and toast uses the same brand colors, rounded corners and fonts.
 */
import Swal from "sweetalert2";

const BRAND = {
  confirm: "#f5a623",
  cancel: "#94a0a0",
  danger: "#ff6f5e",
};

const BASE_CLASS = {
  popup: "ph-swal",
  title: "ph-swal-title",
  htmlContainer: "ph-swal-html",
  confirmButton: "ph-swal-confirm",
  cancelButton: "ph-swal-cancel",
};

const theme = (options = {}) => {
  const { customClass, ...rest } = options;

  return {
    confirmButtonColor: BRAND.confirm,
    cancelButtonColor: BRAND.cancel,
    reverseButtons: true,
    ...rest,
    customClass: { ...BASE_CLASS, ...(customClass || {}) },
  };
};

/** Use like Swal.fire(...) — the theme is added for you. */
const SwalThemed = {
  fire: (options) => Swal.fire(theme(options)),
  close: () => Swal.close(),
  isVisible: () => Swal.isVisible(),
};

export default SwalThemed;
export { SwalThemed as Swal };

export const alertSuccess = (title, text) =>
  Swal.fire(theme({ icon: "success", title, text }));

export const alertError = (title, text) =>
  Swal.fire(theme({ icon: "error", title, text }));

export const alertInfo = (title, text) =>
  Swal.fire(theme({ icon: "info", title, text }));

export const toastSuccess = (title, options = {}) =>
  Swal.fire(
    theme({
      toast: true,
      position: "top-end",
      icon: "success",
      title,
      showConfirmButton: false,
      timer: 2400,
      timerProgressBar: true,
      ...options,
    }),
  );

export const toastError = (title, options = {}) =>
  Swal.fire(
    theme({
      toast: true,
      position: "top-end",
      icon: "error",
      title,
      showConfirmButton: false,
      timer: 3200,
      timerProgressBar: true,
      ...options,
    }),
  );

export const toastInfo = (title, options = {}) =>
  Swal.fire(
    theme({
      toast: true,
      position: "top-end",
      icon: "info",
      title,
      showConfirmButton: false,
      timer: 2600,
      timerProgressBar: true,
      ...options,
    }),
  );

/** Returns true when the user confirms. */
export const confirmAction = async ({
  title,
  text,
  html,
  confirmText = "Yes",
  cancelText = "Cancel",
  danger = false,
} = {}) => {
  const result = await Swal.fire(
    theme({
      title,
      text,
      html,
      icon: danger ? "warning" : "question",
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: cancelText,
      confirmButtonColor: danger ? BRAND.danger : BRAND.confirm,
      focusCancel: true,
    }),
  );

  return result.isConfirmed;
};
