"use client";

import { useCallback, useEffect, useState } from "react";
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

  const loadProducts = useCallback(async () => {
    try {
      const json = await api("/admin/products");
      setProducts((json.data || []).map((p) => ({ value: p.id, label: p.name })));
    } catch (e) {
      setError(e.message);
    }
  }, [api]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const variantOptions = (list) =>
    list.map((inv) => ({
      value: inv.id,
      label: `${inv.color_name || "Default"} · SKU ${inv.sku || "—"} · Stock ${
        inv.stock_quantity ?? 0
      } · ${inv.barcode || "no barcode"}`,
      barcode: inv.barcode || "",
    }));

  const loadVariants = async (id) => {
    try {
      const json = await api(`/admin/products/${id}`);
      setVariants(variantOptions(json.data?.inventory || []));
    } catch (e) {
      setError(e.message);
    }
  };

  const chooseProduct = async (id) => {
    setProductId(id);
    setVariantId("");
    setBarcode("");
    setVariants([]);
    setFound(null);
    if (id) await loadVariants(id);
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
      const productName = products.find(
        (p) => String(p.value) === String(productId),
      )?.label;
      try {
        const detail = await api(`/admin/products/${productId}`);
        const list = detail.data?.inventory || [];
        setVariants(variantOptions(list));
        const row = list.find((inv) => String(inv.id) === String(variantId));
        setFound({ ...(row || json.data), product_name: productName });
      } catch {
        setFound({ ...json.data, product_name: productName });
      }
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
            <Field label="Product" hint="Search by product title.">
              <SearchableSelect
                options={products}
                value={productId}
                onChange={chooseProduct}
                placeholder={products.length ? "Choose product" : "Loading products..."}
                searchPlaceholder="Search product title..."
              />
            </Field>
            <Field
              label="Variant"
              hint={
                productId && variants.length === 0
                  ? "This product has no variants yet. Add inventory on the product page."
                  : "Each variant is one inventory item."
              }
            >
              <SearchableSelect
                options={variants}
                value={variantId}
                onChange={chooseVariant}
                placeholder={
                  !productId
                    ? "Choose a product first"
                    : variants.length === 0
                      ? "No variants"
                      : "Choose variant"
                }
                searchPlaceholder="Search variant..."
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
