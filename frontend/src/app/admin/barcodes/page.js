"use client";

import { useState } from "react";
import { FiSearch, FiPrinter, FiSave } from "react-icons/fi";
import useAdminApi from "@/components/admin/useAdminApi";
import { toastSuccess } from "@/lib/swal";
import {
  PageHeader,
  Card,
  Field,
  SearchableSelect,
  inputClass,
  inputStyle,
} from "@/components/admin/AdminUI";

const money = (v) => `BDT ${Number(v || 0).toLocaleString("en-BD")}`;

export default function AdminBarcodesPage() {
  const api = useAdminApi();
  const [code, setCode] = useState("");
  const [found, setFound] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState("");
  const [variants, setVariants] = useState([]);
  const [variantId, setVariantId] = useState("");
  const [barcode, setBarcode] = useState("");

  const search = async (e) => {
    e?.preventDefault();
    setError("");
    setFound(null);
    try {
      const json = await api(`/admin/inventory/lookup?code=${encodeURIComponent(code)}`);
      setFound(json.data);
    } catch (err) {
      setError(err.message);
    }
  };

  const loadProducts = async () => {
    if (products.length) return;
    try {
      const json = await api("/admin/products");
      setProducts((json.data || []).map((p) => ({ value: p.id, label: p.name })));
    } catch (e) {
      setError(e.message);
    }
  };

  const chooseProduct = async (id) => {
    setProductId(id);
    setVariantId("");
    setBarcode("");
    try {
      const json = await api(`/admin/products/${id}`);
      const list = json.data?.inventory || [];
      setVariants(
        list.map((inv) => ({
          value: inv.id,
          label: `${inv.color_name || "Default"} · SKU ${inv.sku || "—"} · ${
            inv.barcode || "no barcode"
          }`,
        })),
      );
      setFound(null);
    } catch (e) {
      setError(e.message);
    }
  };

  const chooseVariant = (id) => {
    setVariantId(id);
    const row = variants.find((v) => String(v.value) === String(id));
    setBarcode(row?.barcode || "");
  };

  const saveBarcode = async () => {
    if (!variantId) return setError("Choose a variant first");
    setBusy(true);
    setError("");
    try {
      const json = await api(`/admin/inventory/${variantId}/barcode`, {
        method: "PATCH",
        body: { barcode },
      });
      toastSuccess("Barcode saved");
      setFound({
        ...json.data,
        product_name: products.find((p) => String(p.value) === String(productId))?.label,
      });
      await chooseProduct(productId);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const printLabel = () => {
    if (!found) return;
    const win = window.open("", "_blank", "width=420,height=320");
    if (!win) return setError("Allow pop-ups to print the label");
    win.document.write(`<!doctype html><html><head><title>Barcode label</title>
      <style>
        body{font-family:Arial,sans-serif;margin:12px;color:#111}
        .label{border:1px solid #111;border-radius:8px;padding:10px 12px;width:300px}
        .name{font-size:14px;font-weight:bold;margin:0 0 2px}
        .meta{font-size:11px;color:#444;margin:0 0 8px}
        .code{font-family:'Courier New',monospace;font-size:20px;letter-spacing:3px;text-align:center;margin:0}
        .hint{font-size:9px;color:#666;text-align:center;margin:4px 0 0}
      </style></head><body>
      <div class="label">
        <p class="name">${found.product_name || ""}</p>
        <p class="meta">${found.color_name || "Default"} · SKU ${found.sku || "—"} · ${money(
          found.selling_price,
        )}</p>
        <p class="code">${found.barcode || found.sku || ""}</p>
        <p class="hint">Scan the number with a barcode app or label printer</p>
      </div>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`);
    win.document.close();
  };

  return (
    <div>
      <PageHeader
        title="Barcodes and SKUs"
        subtitle="Find a variant by its code and print a shelf label"
      />

      {error && <p className="mb-3 text-sm font-semibold text-[var(--ph-coral)]">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
            Find by barcode or SKU
          </h2>
          <form onSubmit={search} className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Scan or type the code"
              className={inputClass}
              style={inputStyle}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
              style={{ backgroundColor: "var(--ph-accent)" }}
            >
              <FiSearch /> Find
            </button>
          </form>

          {found && (
            <div className="mt-4 rounded-xl border p-3 text-sm" style={{ borderColor: "var(--ph-border)" }}>
              <p className="font-bold text-[var(--ph-text)]">{found.product_name}</p>
              <p className="text-[11px] text-[var(--ph-text-faint)]">
                {found.color_name || "Default"} · SKU {found.sku || "—"}
              </p>
              <p className="mt-1 text-[var(--ph-text)]">
                Stock {found.stock_quantity} · {money(found.selling_price)}
              </p>
              <p className="mt-1 font-mono text-xs text-[var(--ph-text-soft)]">
                {found.barcode || "no barcode"}
              </p>
              <button
                type="button"
                onClick={printLabel}
                className="mt-3 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold"
                style={{ borderColor: "var(--ph-border)" }}
              >
                <FiPrinter /> Print label
              </button>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[var(--ph-text-faint)]">
            Set a barcode
          </h2>
          <div className="space-y-3">
            <Field label="Product">
              <SearchableSelect
                options={products}
                value={productId}
                onChange={chooseProduct}
                placeholder="Choose product"
              />
            </Field>
            <Field label="Variant">
              <SearchableSelect
                options={variants}
                value={variantId}
                onChange={chooseVariant}
                placeholder="Choose variant"
              />
            </Field>
            <Field label="Barcode" hint="Leave empty to clear it. Each barcode can be used once.">
              <input
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={loadProducts}
                className="rounded-full border px-4 py-2 text-xs font-bold"
                style={{ borderColor: "var(--ph-border)" }}
              >
                Load product list
              </button>
              <button
                type="button"
                onClick={saveBarcode}
                disabled={busy || !variantId}
                className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-50"
                style={{ backgroundColor: "var(--ph-primary)" }}
              >
                <FiSave /> {busy ? "Saving..." : "Save barcode"}
              </button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
