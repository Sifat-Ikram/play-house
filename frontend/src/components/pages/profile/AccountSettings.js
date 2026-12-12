"use client";

import { confirmAction, toastSuccess } from "@/lib/swal";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  FiUser,
  FiMail,
  FiPhone,
  FiMapPin,
  FiSave,
  FiTrash2,
} from "react-icons/fi";
import { useAuth } from "@/provider/AuthProvider";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

const fieldStyle = {
  borderColor: "var(--ph-border)",
  backgroundColor: "var(--ph-bg)",
  color: "var(--ph-text)",
  fontFamily: "var(--font-body)",
};

export default function AccountSettings({ profile, onProfileChange }) {
  const { authFetch, logout } = useAuth();
  const [name, setName] = useState(profile?.name || "");
  const [phone, setPhone] = useState(profile?.phone_number || "");
  const [address, setAddress] = useState(profile?.addresses || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    setIsSaving(true);

    try {
      const res = await authFetch(`${baseUrl}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone_number: phone, addresses: address }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update profile");

      onProfileChange?.(data.data);
      toastSuccess("Profile updated successfully!");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (
      !(await confirmAction({
        title: "Delete your account?",
        text: "This cannot be undone.",
        confirmText: "Delete account",
        danger: true,
      }))
    )
      return;

    setIsDeleting(true);
    try {
      const res = await authFetch(`${baseUrl}/profile`, { method: "DELETE" });
      if (res.ok) {
        await logout();
        window.location.href = "/";
      }
    } catch {
      setError("Failed to delete account. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSave}
        className="rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-5 sm:p-7 space-y-4"
      >
        <h2
          className="text-base font-semibold text-[var(--ph-text)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Personal details
        </h2>

        <div className="relative">
          <FiUser className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ph-text-faint)]" />
          <input
            type="text"
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-full border pl-11 pr-4 py-3 text-sm outline-none transition-colors"
            style={fieldStyle}
          />
        </div>

        <div className="relative">
          <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ph-text-faint)]" />
          <input
            type="email"
            value={profile?.email || ""}
            disabled
            className="w-full rounded-full border pl-11 pr-4 py-3 text-sm outline-none opacity-60 cursor-not-allowed"
            style={fieldStyle}
          />
        </div>

        <div className="relative">
          <FiPhone className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ph-text-faint)]" />
          <input
            type="tel"
            placeholder="Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-full border pl-11 pr-4 py-3 text-sm outline-none transition-colors"
            style={fieldStyle}
          />
        </div>

        <div className="relative">
          <FiMapPin className="absolute left-4 top-3.5 text-[var(--ph-text-faint)]" />
          <textarea
            placeholder="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            rows={3}
            className="w-full rounded-[20px] border pl-11 pr-4 py-3 text-sm outline-none transition-colors resize-none"
            style={fieldStyle}
          />
        </div>

        {message && (
          <p className="text-xs font-semibold text-center" style={{ color: "#1E9C79" }}>
            {message}
          </p>
        )}
        {error && (
          <p className="text-xs font-semibold text-center text-[var(--ph-coral)]">
            {error}
          </p>
        )}

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="submit"
          disabled={isSaving}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full py-3 text-sm font-bold text-[#1E2B2B] shadow-md disabled:opacity-60"
          style={{ backgroundColor: "var(--ph-primary)", fontFamily: "var(--font-body)" }}
        >
          <FiSave /> {isSaving ? "Saving..." : "Save changes"}
        </motion.button>
      </form>

      <div
        className="rounded-[24px] border p-5 sm:p-7"
        style={{ borderColor: "var(--ph-coral)" }}
      >
        <h3
          className="text-sm font-bold text-[var(--ph-coral)] mb-2"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Danger zone
        </h3>
        <p
          className="text-xs text-[var(--ph-text-soft)] mb-4"
          style={{ fontFamily: "var(--font-body)" }}
        >
          Deleting your account is permanent and cannot be undone.
        </p>
        <button
          type="button"
          onClick={handleDelete}
          disabled={isDeleting}
          className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-bold disabled:opacity-60"
          style={{
            borderColor: "var(--ph-coral)",
            color: "var(--ph-coral)",
            fontFamily: "var(--font-body)",
          }}
        >
          <FiTrash2 /> {isDeleting ? "Deleting..." : "Delete account"}
        </button>
      </div>
    </div>
  );
}
