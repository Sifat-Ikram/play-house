"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  FiUser,
  FiMail,
  FiPhone,
  FiMapPin,
  FiCheckCircle,
  FiShoppingBag,
} from "react-icons/fi";
import { useCart } from "@/provider/CartProvider";
import { useAuth } from "@/provider/AuthProvider";
import { getCartToken } from "@/lib/cartToken";
import { saveGuestOrder } from "@/lib/guestOrders";
import {
  BD_CITIES,
  getDeliveryOption,
  getEstimatedShippingCost,
} from "@/lib/bdCities";
import Swal from "@/lib/swal";
import ManualPaymentPanel from "./ManualPaymentPanel";
import PaymentModal from "./PaymentModal";

const baseUrl =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://play-house-backend.vercel.app/api";

// bKash and Nagad show only their picture. Card shows a white tile with the
// label and the two card logos. COD keeps the picture and its label.
const PAYMENT_TILES = {
  cod: {
    kind: "image",
    image: "/payment-methods/cod.jpg",
    subtitle: "Pay when the parcel arrives",
  },
  bkash: {
    kind: "image-only",
    image: "https://i.ibb.co.com/x8KNnd6v/3ede081fe791711d1ebd24e5d5072e169ff089785d251345.jpg",
  },
  nagad: {
    kind: "image-only",
    image: "https://i.ibb.co.com/PGmsGTkc/nagad-banner.png",
  },
  card: {
    kind: "card",
  },
};

const CheckoutContent = ({ initialProfile }) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { items, cartTotal, refreshCart } = useCart();
  const { authFetch, isLoggedIn, isLoading: authLoading } = useAuth();

  const [profile, setProfile] = useState(initialProfile);

  const [name, setName] = useState(initialProfile?.name || "");
  const [email, setEmail] = useState(initialProfile?.email || "");
  const [phone, setPhone] = useState(initialProfile?.phone_number || "");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState(initialProfile?.addresses || "");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Buy Now sends one inventory item in the URL. It never touches the cart.
  const buyId = searchParams.get("buy");
  const buyQty = Math.max(1, Number(searchParams.get("qty")) || 1);
  const [buyItem, setBuyItem] = useState(null);
  const [buyError, setBuyError] = useState("");
  const [buyLoading, setBuyLoading] = useState(!!buyId);

  // Payment modal: bKash/Nagad ask for the TrxID, card asks to confirm.
  const [modal, setModal] = useState(null);
  const [modalError, setModalError] = useState("");
  const [modalBusy, setModalBusy] = useState(false);

  // A manual-payment order exists but the TrxID has not been submitted yet.
  const [placedOrder, setPlacedOrder] = useState(null);
  const [manualValues, setManualValues] = useState({
    sender_number: "",
    transaction_id: "",
  });
  const [manualError, setManualError] = useState("");
  const [manualBusy, setManualBusy] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);

  // Coupon and gift options. The server checks both again when the order is
  // created, so the browser price is only an estimate.
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [couponError, setCouponError] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState("");

  const applyAddress = (a) => {
    setSelectedAddressId(a.id);
    setName(a.name);
    setPhone(a.phone);
    setCity(a.city);
    setAddress(a.address);
  };

  useEffect(() => {
    if (authLoading || !isLoggedIn) return;
    authFetch(`${baseUrl}/addresses`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const list = json?.data || [];
        setSavedAddresses(list);
        const def = list.find((a) => a.is_default) || list[0];
        if (def) applyAddress(def);
      })
      .catch(() => {});
  }, [authLoading, isLoggedIn, authFetch]);

  useEffect(() => {
    if (!initialProfile && !authLoading && isLoggedIn) {
      (async () => {
        try {
          const res = await authFetch(`${baseUrl}/profile`);
          if (res.ok) {
            const data = await res.json();
            setProfile(data.data);
            setName(data.data.name || "");
            setEmail(data.data.email || "");
            setPhone(data.data.phone_number || "");
            setAddress(data.data.addresses || "");
          }
        } catch (err) {
          console.error("Client profile fetch error:", err);
        }
      })();
    }
  }, [initialProfile, isLoggedIn, authFetch, authLoading]);

  const [storeConfig, setStoreConfig] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${baseUrl}/storefront/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.data) setStoreConfig(json.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Buy Now: load only this variant. The cart stays untouched.
  useEffect(() => {
    if (!buyId) {
      setBuyItem(null);
      setBuyError("");
      setBuyLoading(false);
      return;
    }

    let cancelled = false;
    setBuyLoading(true);

    fetch(`${baseUrl}/inventory/${buyId}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.message || "This product is not available");
        }
        return json.data;
      })
      .then((inv) => {
        if (cancelled) return;
        const stock = Math.max(0, Number(inv.stock_quantity) || 0);
        setBuyItem({
          inventory_id: inv.id,
          product_name: inv.product_name,
          brand_name: inv.brand_name,
          color_name: inv.color_name,
          display_image_url: inv.display_image_url,
          selling_price: inv.selling_price,
          stock_quantity: stock,
          mark_unavailable: inv.mark_unavailable,
          quantity: Math.min(buyQty, Math.max(1, stock)),
        });
        setBuyError("");
      })
      .catch((err) => {
        if (!cancelled) {
          setBuyItem(null);
          setBuyError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setBuyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [buyId, buyQty]);

  // Shipping and VAT come from the API so the browser can never disagree with
  // what the server actually charges.
  const matchedZone = (() => {
    if (!city) return null;
    const zones = storeConfig?.delivery_zones;
    if (!zones?.length) {
      return {
        code: getDeliveryOption(city),
        cost: getEstimatedShippingCost(city),
      };
    }
    const normalized = city.trim().toLowerCase();
    return (
      zones.find((zone) =>
        (zone.cities || []).some(
          (name) => String(name).trim().toLowerCase() === normalized,
        ),
      ) ||
      zones.find((zone) => zone.is_default) ||
      zones[0]
    );
  })();

  // Buy Now shows one item; a normal checkout shows the cart.
  const orderItems = buyItem ? [buyItem] : items;
  const orderTotal = buyItem
    ? Number(buyItem.selling_price || 0) * buyItem.quantity
    : cartTotal;

  const vatRate = Number(storeConfig?.vat_rate ?? 0);
  const estimatedShipping = matchedZone ? Number(matchedZone.cost) : 0;
  const vatAmount = Math.round(((orderTotal * vatRate) / 100) * 100) / 100;
  const giftWrapFee = giftWrap ? Number(storeConfig?.gift_wrap_fee || 0) : 0;
  const couponDiscount = coupon?.discount || 0;
  const estimatedTotal = Math.max(
    0,
    orderTotal + estimatedShipping + vatAmount + giftWrapFee - couponDiscount,
  );

  const applyCoupon = async () => {
    setCouponError("");
    if (!couponCode.trim()) {
      setCoupon(null);
      return;
    }
    setCouponBusy(true);
    try {
      const res = await fetch(`${baseUrl}/platform/coupons/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode, subtotal: orderTotal }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "This coupon is not valid");
      setCoupon(json.data);
    } catch (err) {
      setCoupon(null);
      setCouponError(err.message);
    } finally {
      setCouponBusy(false);
    }
  };
  const isOrderEmpty = orderItems.length === 0;

  const paymentOptions = [
    { id: "cod", label: "Cash on Delivery" },
    ...(storeConfig?.payment_methods || [])
      .filter((method) => method.id !== "cod")
      .map((method) => ({
        id: method.id,
        label: method.label?.en || method.id,
        demo: method.demo,
      })),
  ].map((option) => ({
    ...option,
    ...(PAYMENT_TILES[option.id] || {
      kind: "image",
      image: "/payment-methods/cod.jpg",
      subtitle: "Secure payment",
    }),
  }));

  const paymentHint =
    paymentMethod === "card"
      ? "We reserve your order, then you pay on the secure card gateway."
      : paymentMethod === "cod"
        ? "Pay in cash when your toys arrive."
        : "Send the money first, then enter the number you paid from and the TrxID.";

  const buildOrderBody = () => {
    const body = {
      name,
      email: email.trim(),
      phone,
      shipping_address: address,
      city,
      payment_method: paymentMethod,
      gift_wrap: giftWrap,
      gift_message: giftWrap ? giftMessage : "",
    };
    if (coupon?.code) body.coupon_code = coupon.code;
    if (buyItem) {
      body.items = [
        { inventory_id: buyItem.inventory_id, quantity: buyItem.quantity },
      ];
    } else {
      body.cart_token = getCartToken();
    }
    return body;
  };

  const createOrder = async () => {
    const request = isLoggedIn && authFetch ? authFetch : fetch;
    const res = await request(`${baseUrl}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildOrderBody()),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to place order");

    const order = data.data;
    if (!isLoggedIn) saveGuestOrder({ id: order.id, phone });
    return order;
  };

  const validateForm = () => {
    if (!name || !phone || !city || !address) {
      setError("Please fill in all required fields.");
      return false;
    }
    if (!email.trim()) {
      setError("Email is required so we can send your order confirmation.");
      return false;
    }
    if (isOrderEmpty) {
      setError(buyError || "Your cart is empty.");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validateForm()) return;

    // bKash/Nagad and card need one more step before the order is created.
    if (paymentMethod === "bkash" || paymentMethod === "nagad") {
      setManualValues((current) => ({
        sender_number: current.sender_number || phone,
        transaction_id: current.transaction_id,
      }));
      setModalError("");
      setModal("manual");
      return;
    }
    if (paymentMethod === "card") {
      setModalError("");
      setModal("card");
      return;
    }

    setIsSubmitting(true);
    try {
      const order = await createOrder();
      await refreshCart();
      await Swal.fire({
        icon: "success",
        title: "Order Placed Successfully!",
        html: `Order <strong>#${order.id}</strong> is placed. Please keep <strong>BDT ${Number(
          order.total,
        ).toLocaleString()}</strong> ready on delivery.<br/>We emailed the details to ${email.trim()}.`,
        confirmButtonText: "Track my order",
      }).then(() => {
        router.push(`/track?order=${order.id}`);
      });
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm in the bKash/Nagad modal: create the order, then save the TrxID.
  const confirmManual = async () => {
    setModalError("");

    if (
      !manualValues.sender_number.trim() ||
      !manualValues.transaction_id.trim()
    ) {
      setModalError("Enter the number you paid from and the TrxID.");
      return;
    }

    setModalBusy(true);
    let order = null;

    try {
      order = await createOrder();
      setPlacedOrder(order);

      const request = isLoggedIn && authFetch ? authFetch : fetch;
      const res = await request(`${baseUrl}/payments/manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: order.id,
          method: order.payment_method,
          sender_number: manualValues.sender_number.trim(),
          transaction_id: manualValues.transaction_id.trim(),
          phone,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || "Could not submit the payment");
      }

      await refreshCart();
      setModal(null);
      await Swal.fire({
        icon: "success",
        title: "Payment submitted!",
        html: `We received TrxID <strong>${manualValues.transaction_id
          .trim()
          .toUpperCase()}</strong> for order <strong>#${order.id}</strong>.<br/>We will check it and email you shortly.`,
        confirmButtonText: "Track my order",
      });
      router.push(`/track?order=${order.id}`);
    } catch (err) {
      if (order) {
        // The order exists, so keep it and let the customer retry the TrxID.
        setModal(null);
        setManualError(err.message || "Could not submit the payment");
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setModalError(err.message || "Could not place the order");
      }
    } finally {
      setModalBusy(false);
    }
  };

  // Confirm in the card modal: create the order, then open the gateway.
  const confirmCard = async () => {
    setModalError("");
    setModalBusy(true);
    let order = null;

    try {
      order = await createOrder();

      const request = isLoggedIn && authFetch ? authFetch : fetch;
      const startRes = await request(`${baseUrl}/payments/card/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: order.id, phone }),
      });
      const startJson = await startRes.json();

      if (!startRes.ok || !startJson?.data?.gateway_url) {
        throw new Error(startJson.message || "The card gateway could not start");
      }

      await refreshCart();
      window.location.assign(startJson.data.gateway_url);
    } catch (err) {
      if (order) {
        setModal(null);
        await Swal.fire({
          icon: "error",
          title: `Order #${order.id} is placed`,
          text: `${err.message}. Open Track order and press "Pay with card" to try again.`,
          confirmButtonText: "Track my order",
        });
        router.push(`/track?order=${order.id}`);
      } else {
        setModalError(err.message || "Could not place the order");
      }
    } finally {
      setModalBusy(false);
    }
  };

  // Retry panel after the order exists but the TrxID submit failed.
  const submitManualPayment = async (e) => {
    e.preventDefault();
    setManualError("");

    if (
      !manualValues.sender_number.trim() ||
      !manualValues.transaction_id.trim()
    ) {
      setManualError("Enter the number you paid from and the TrxID.");
      return;
    }

    setManualBusy(true);
    const request = isLoggedIn && authFetch ? authFetch : fetch;

    try {
      const res = await request(`${baseUrl}/payments/manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: placedOrder.id,
          method: placedOrder.payment_method,
          sender_number: manualValues.sender_number.trim(),
          transaction_id: manualValues.transaction_id.trim(),
          phone,
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || "Could not submit the payment");
      }

      await Swal.fire({
        icon: "success",
        title: "Payment submitted!",
        html: `We received TrxID <strong>${manualValues.transaction_id
          .trim()
          .toUpperCase()}</strong> for order <strong>#${placedOrder.id}</strong>.<br/>We will verify it and email you shortly.`,
        confirmButtonText: "Track my order",
      });

      router.push(`/track?order=${placedOrder.id}`);
    } catch (err) {
      setManualError(err.message || "Could not submit the payment");
    } finally {
      setManualBusy(false);
    }
  };

  const closeModal = () => {
    setModal(null);
    setModalError("");
  };

  return (
    <div>
      {/* Header strip */}
      <section
        className="relative isolate overflow-hidden"
        style={{ backgroundColor: "#FCD98C" }}
      >
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full blur-2xl sm:h-40 sm:w-40"
          style={{ backgroundColor: "var(--ph-primary-dark)", opacity: 0.35 }}
        />
        <div className="relative z-10 mx-auto w-full max-w-[1500px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <p
            className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.16em] mb-1.5"
            style={{
              color: "var(--ph-primary-dark)",
              fontFamily: "var(--font-body)",
            }}
          >
            Almost There!
          </p>
          <h1
            className="text-2xl sm:text-3xl md:text-4xl font-semibold text-[#1E2B2B]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Checkout
          </h1>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1500px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {buyLoading ? (
          <div className="py-20 text-center text-sm text-[var(--ph-text-soft)]">
            Loading your item...
          </div>
        ) : isOrderEmpty ? (
          <div className="flex flex-col items-center justify-center text-center py-20">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
              style={{ backgroundColor: "var(--ph-primary-soft)" }}
            >
              <FiShoppingBag
                className="text-2xl"
                style={{ color: "var(--ph-primary-dark)" }}
              />
            </div>
            <h2
              className="text-lg font-semibold text-[var(--ph-text)] mb-1.5"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {buyError ? "Item unavailable" : "Your cart is empty"}
            </h2>
            <p
              className="text-sm text-[var(--ph-text-soft)] mb-5"
              style={{ fontFamily: "var(--font-body)" }}
            >
              {buyError || "Add some toys before checking out!"}
            </p>
            <Link
              href="/product"
              className="rounded-full px-6 py-3 text-sm font-bold text-white shadow-md"
              style={{
                backgroundColor: "var(--ph-accent)",
                fontFamily: "var(--font-body)",
              }}
            >
              Browse Toys
            </Link>
          </div>
        ) : placedOrder ? (
          <ManualPaymentPanel
            order={placedOrder}
            payBefore={placedOrder.payment_due_at}
            method={(storeConfig?.payment_methods || []).find(
              (m) => m.id === placedOrder.payment_method,
            )}
            values={manualValues}
            onChange={(patch) =>
              setManualValues((current) => ({ ...current, ...patch }))
            }
            onSubmit={submitManualPayment}
            busy={manualBusy}
            error={manualError}
          />
        ) : (
          <form onSubmit={handleSubmit}>
            {/* ---------------- Full-width order table ---------------- */}
            <div className="rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-4 sm:p-6 mb-8 overflow-x-auto">
              <h2
                className="text-base sm:text-lg font-semibold text-[var(--ph-text)] mb-4"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Order Summary ({orderItems.length}{" "}
                {orderItems.length === 1 ? "item" : "items"})
              </h2>

              <div className="space-y-2.5 sm:hidden">
                {orderItems.map((item) => (
                  <div
                    key={item.id || item.inventory_id}
                    className="flex items-center gap-3 rounded-2xl border p-2.5"
                    style={{ borderColor: "var(--ph-border)" }}
                  >
                    <div
                      className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border"
                      style={{
                        borderColor: "var(--ph-border)",
                        background:
                          "linear-gradient(to bottom, var(--ph-accent-soft), var(--ph-surface))",
                      }}
                    >
                      <Image
                        src={item.display_image_url || "/placeholder.png"}
                        alt={item.product_name}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-xs font-semibold text-[var(--ph-text)]"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {item.product_name}
                      </p>
                      <p
                        className="truncate text-[11px] text-[var(--ph-text-faint)]"
                        style={{ fontFamily: "var(--font-body)" }}
                      >
                        {item.brand_name}
                        {item.color_name && ` • ${item.color_name}`}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-[var(--ph-text-soft)]">
                        {item.quantity} × BDT{" "}
                        {Number(item.selling_price).toLocaleString()}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold text-[var(--ph-text)]">
                      BDT{" "}
                      {(
                        Number(item.selling_price) * item.quantity
                      ).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>

              <table className="hidden w-full text-left sm:table">
                <thead>
                  <tr
                    className="border-b"
                    style={{ borderColor: "var(--ph-border)" }}
                  >
                    <th
                      className="pb-3 text-[11px] sm:text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)]"
                      style={{ fontFamily: "var(--font-body)" }}
                    >
                      Product
                    </th>
                    <th
                      className="pb-3 text-[11px] sm:text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)] text-center"
                      style={{ fontFamily: "var(--font-body)" }}
                    >
                      Qty
                    </th>
                    <th
                      className="pb-3 text-[11px] sm:text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)] text-right"
                      style={{ fontFamily: "var(--font-body)" }}
                    >
                      Price
                    </th>
                    <th
                      className="pb-3 text-[11px] sm:text-xs font-bold uppercase tracking-wide text-[var(--ph-text-faint)] text-right"
                      style={{ fontFamily: "var(--font-body)" }}
                    >
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {orderItems.map((item) => (
                    <tr
                      key={item.id || item.inventory_id}
                      className="border-b last:border-b-0"
                      style={{ borderColor: "var(--ph-border)" }}
                    >
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border"
                            style={{
                              borderColor: "var(--ph-border)",
                              background:
                                "linear-gradient(to bottom, var(--ph-accent-soft), var(--ph-surface))",
                            }}
                          >
                            <Image
                              src={item.display_image_url || "/placeholder.png"}
                              alt={item.product_name}
                              fill
                              sizes="56px"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p
                              className="text-xs sm:text-sm font-semibold text-[var(--ph-text)] truncate"
                              style={{ fontFamily: "var(--font-display)" }}
                            >
                              {item.product_name}
                            </p>
                            <p
                              className="text-[11px] text-[var(--ph-text-faint)]"
                              style={{ fontFamily: "var(--font-body)" }}
                            >
                              {item.brand_name}
                              {item.color_name && ` • ${item.color_name}`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-center text-xs sm:text-sm font-semibold text-[var(--ph-text)]">
                        {item.quantity}
                      </td>
                      <td className="py-3 text-right text-xs sm:text-sm text-[var(--ph-text-soft)]">
                        BDT {Number(item.selling_price).toLocaleString()}
                      </td>
                      <td className="py-3 text-right text-xs sm:text-sm font-bold text-[var(--ph-text)]">
                        BDT{" "}
                        {(
                          Number(item.selling_price) * item.quantity
                        ).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ---------------- Left: delivery form | Right: billing ---------------- */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-6 sm:gap-8">
              <div className="rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-4 sm:p-6">
                <h2
                  className="text-base sm:text-lg font-semibold text-[var(--ph-text)] mb-4"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Delivery Information
                </h2>

                {savedAddresses.length > 0 && (
                  <div className="mb-4 flex flex-wrap gap-2">
                    {savedAddresses.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => applyAddress(a)}
                        className="rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors"
                        style={{
                          borderColor:
                            selectedAddressId === a.id
                              ? "var(--ph-primary)"
                              : "var(--ph-border)",
                          backgroundColor:
                            selectedAddressId === a.id
                              ? "var(--ph-primary-soft)"
                              : "transparent",
                          color: "var(--ph-text)",
                          fontFamily: "var(--font-body)",
                        }}
                      >
                        {a.label}
                        {a.is_default ? " ★" : ""}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-4">
                  <div className="relative">
                    <FiUser className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ph-text-faint)]" />
                    <input
                      type="text"
                      placeholder="Full Name *"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-full border pl-11 pr-4 py-3 text-sm outline-none transition-colors"
                      style={{
                        borderColor: "var(--ph-border)",
                        backgroundColor: "var(--ph-bg)",
                        color: "var(--ph-text)",
                        fontFamily: "var(--font-body)",
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="relative">
                      <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ph-text-faint)]" />
                      <input
                        type="email"
                        placeholder="Email *"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-full border pl-11 pr-4 py-3 text-sm outline-none transition-colors"
                        style={{
                          borderColor: "var(--ph-border)",
                          backgroundColor: "var(--ph-bg)",
                          color: "var(--ph-text)",
                          fontFamily: "var(--font-body)",
                        }}
                      />
                    </div>

                    <div className="relative">
                      <FiPhone className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ph-text-faint)]" />
                      <input
                        type="tel"
                        placeholder="Phone *"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full rounded-full border pl-11 pr-4 py-3 text-sm outline-none transition-colors"
                        style={{
                          borderColor: "var(--ph-border)",
                          backgroundColor: "var(--ph-bg)",
                          color: "var(--ph-text)",
                          fontFamily: "var(--font-body)",
                        }}
                      />
                    </div>
                  </div>

                  <div className="relative">
                    <FiMapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ph-text-faint)] z-10" />
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full appearance-none rounded-full border pl-11 pr-4 py-3 text-sm outline-none transition-colors"
                      style={{
                        borderColor: "var(--ph-border)",
                        backgroundColor: "var(--ph-bg)",
                        color: city ? "var(--ph-text)" : "var(--ph-text-faint)",
                        fontFamily: "var(--font-body)",
                      }}
                    >
                      <option value="">Select City *</option>
                      {BD_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <textarea
                    placeholder="Full Delivery Address *"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    rows={3}
                    className="w-full rounded-[20px] border px-4 py-3 text-sm outline-none transition-colors resize-none"
                    style={{
                      borderColor: "var(--ph-border)",
                      backgroundColor: "var(--ph-bg)",
                      color: "var(--ph-text)",
                      fontFamily: "var(--font-body)",
                    }}
                  />
                </div>
              </div>

              {/* Billing summary — order-2 on mobile/tablet (below), lg:order-2 stays right column */}
              <div className="order-2 space-y-6 lg:top-24 h-fit">
                {/* Coupon and gift options */}
                <div className="rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-4 sm:p-6">
                  <h2
                    className="mb-3 text-base font-semibold text-[var(--ph-text)] sm:text-lg"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    Offers & Gifts
                  </h2>

                  <div className="flex gap-2">
                    <input
                      value={couponCode}
                      onChange={(e) => {
                        setCouponCode(e.target.value.toUpperCase());
                        setCoupon(null);
                      }}
                      placeholder="Coupon code"
                      className="w-full rounded-full border px-4 py-2.5 text-sm outline-none"
                      style={{ borderColor: "var(--ph-border)", backgroundColor: "var(--ph-bg)", color: "var(--ph-text)" }}
                    />
                    <button
                      type="button"
                      onClick={applyCoupon}
                      disabled={couponBusy}
                      className="shrink-0 rounded-full px-4 py-2.5 text-sm font-bold text-[#1E2B2B] disabled:opacity-60"
                      style={{ backgroundColor: "var(--ph-primary)" }}
                    >
                      {couponBusy ? "Checking..." : "Apply"}
                    </button>
                  </div>
                  {couponError && (
                    <p className="mt-2 text-xs font-semibold text-[var(--ph-coral)]">
                      {couponError}
                    </p>
                  )}
                  {coupon && (
                    <p className="mt-2 text-xs font-semibold" style={{ color: "#1E9C79" }}>
                      {coupon.code} gives you BDT {coupon.discount.toLocaleString()} off.
                    </p>
                  )}

                  <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm text-[var(--ph-text-soft)]">
                    <input
                      type="checkbox"
                      checked={giftWrap}
                      onChange={(e) => setGiftWrap(e.target.checked)}
                      className="mt-0.5"
                      style={{ accentColor: "#F5A623" }}
                    />
                    <span>
                      Gift wrap
                      {Number(storeConfig?.gift_wrap_fee || 0) > 0
                        ? ` (+BDT ${Number(storeConfig.gift_wrap_fee).toLocaleString()})`
                        : ""}
                    </span>
                  </label>
                  {giftWrap && (
                    <textarea
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value)}
                      maxLength={500}
                      rows={2}
                      placeholder="Gift message (optional)"
                      className="mt-2 w-full resize-none rounded-xl border px-3 py-2 text-sm outline-none"
                      style={{ borderColor: "var(--ph-border)", backgroundColor: "var(--ph-bg)", color: "var(--ph-text)" }}
                    />
                  )}
                </div>

                <div className="rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-4 sm:p-6">
                  <h2
                    className="text-base sm:text-lg font-semibold text-[var(--ph-text)] mb-4"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    Billing Summary
                  </h2>

                  <div
                    className="space-y-2.5 text-sm"
                    style={{ fontFamily: "var(--font-body)" }}
                  >
                    <div className="flex justify-between text-[var(--ph-text-soft)]">
                      <span>Item Total</span>
                      <span className="font-semibold text-[var(--ph-text)]">
                        BDT {orderTotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between text-[var(--ph-text-soft)]">
                      <span>Shipping {city && `(${city})`}</span>
                      <span className="font-semibold text-[var(--ph-text)]">
                        {city ? `BDT ${estimatedShipping}` : "—"}
                      </span>
                    </div>
                    {vatRate > 0 && (
                      <div className="flex justify-between text-[var(--ph-text-soft)]">
                        <span>VAT ({vatRate}%)</span>
                        <span className="font-semibold text-[var(--ph-text)]">
                          BDT {vatAmount.toLocaleString()}
                        </span>
                      </div>
                    )}
                    {giftWrapFee > 0 && (
                      <div className="flex justify-between text-[var(--ph-text-soft)]">
                        <span>Gift wrap</span>
                        <span className="font-semibold text-[var(--ph-text)]">
                          BDT {giftWrapFee.toLocaleString()}
                        </span>
                      </div>
                    )}
                    {couponDiscount > 0 && (
                      <div className="flex justify-between" style={{ color: "#1E9C79" }}>
                        <span>Coupon ({coupon.code})</span>
                        <span className="font-semibold">
                          -BDT {couponDiscount.toLocaleString()}
                        </span>
                      </div>
                    )}
                    <div className="border-t border-[var(--ph-border)] pt-2.5 flex justify-between">
                      <span className="font-bold text-[var(--ph-text)]">
                        Order Total
                      </span>
                      <span
                        className="text-lg font-bold"
                        style={{
                          color: "var(--ph-primary-dark)",
                          fontFamily: "var(--font-display)",
                        }}
                      >
                        BDT {estimatedTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {error && (
                    <p
                      className="mt-4 text-xs font-semibold text-[var(--ph-coral)] text-center"
                      style={{ fontFamily: "var(--font-body)" }}
                    >
                      {error}
                    </p>
                  )}
                </div>

                {/* Payment Method */}
                <div className="rounded-[24px] border border-[var(--ph-border)] bg-[var(--ph-surface)] p-4 sm:p-6">
                  <h2
                    className="text-base sm:text-lg font-semibold text-[var(--ph-text)] mb-4"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    Payment Method
                  </h2>

                  <div className="grid grid-cols-2 gap-3">
                    {paymentOptions.map((option) => {
                      const selected = paymentMethod === option.id;
                      const tick = selected ? (
                        <span
                          className="absolute right-1.5 top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] shadow-sm"
                          style={{ color: "var(--ph-primary-dark)" }}
                        >
                          <FiCheckCircle />
                        </span>
                      ) : null;

                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setPaymentMethod(option.id)}
                          aria-pressed={selected}
                          className="group relative h-[44px] overflow-hidden rounded-[16px] border-2 text-left transition-transform duration-200 hover:-translate-y-0.5 sm:h-[51px]"
                          style={{
                            borderColor: selected
                              ? "var(--ph-primary)"
                              : "var(--ph-border)",
                            boxShadow: selected
                              ? "0 0 0 3px var(--ph-primary-soft)"
                              : "none",
                          }}
                        >
                          {option.kind === "card" ? (
                            <span className="flex h-full w-full items-center justify-between gap-2 bg-white px-3 pr-7">
                              <span
                                className="text-[13px] font-bold leading-tight text-[#1E2B2B]"
                                style={{ fontFamily: "var(--font-display)" }}
                              >
                                Card payment
                              </span>
                              <span className="flex shrink-0 items-center gap-1">
                                <Image
                                  src="/payment-methods/visa.webp"
                                  alt="Visa"
                                  width={44}
                                  height={28}
                                  className="h-5 w-auto rounded-[3px] object-contain"
                                />
                                <Image
                                  src="/payment-methods/mastercard.webp"
                                  alt="Mastercard"
                                  width={44}
                                  height={28}
                                  className="h-5 w-auto rounded-[3px] object-contain"
                                />
                              </span>
                            </span>
                          ) : option.kind === "image-only" ? (
                            <Image
                              src={option.image}
                              alt={option.label}
                              fill
                              sizes="(max-width: 640px) 45vw, 260px"
                              className="object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <>
                              <Image
                                src={option.image}
                                alt=""
                                fill
                                sizes="(max-width: 640px) 45vw, 260px"
                                className="object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                              <span
                                className="absolute inset-0"
                                style={{
                                  background:
                                    "linear-gradient(100deg, rgba(23,35,35,0.78) 15%, rgba(23,35,35,0.16) 100%)",
                                }}
                              />
                              <span className="absolute inset-x-0 bottom-0 p-2">
                                <span
                                  className="block text-[13px] font-bold leading-tight text-white"
                                  style={{ fontFamily: "var(--font-display)" }}
                                >
                                  {option.label}
                                </span>
                                <span
                                  className="mt-0.5 block text-[10px] font-semibold leading-snug text-white/85"
                                  style={{ fontFamily: "var(--font-body)" }}
                                >
                                  {option.subtitle}
                                  {option.demo ? " · demo" : ""}
                                </span>
                              </span>
                            </>
                          )}
                          {tick}
                        </button>
                      );
                    })}
                  </div>

                  <p
                    className="mt-3 text-[11px] leading-relaxed text-[var(--ph-text-soft)]"
                    style={{ fontFamily: "var(--font-body)" }}
                  >
                    {paymentHint}
                  </p>
                </div>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-full py-3.5 text-sm font-bold text-[#1E2B2B] shadow-md hover:shadow-lg transition-shadow disabled:opacity-60"
                  style={{
                    backgroundColor: "var(--ph-primary)",
                    fontFamily: "var(--font-body)",
                  }}
                >
                  <FiCheckCircle />
                  {isSubmitting ? "Placing Order..." : "Place Order"}
                </motion.button>
              </div>
            </div>
          </form>
        )}
      </div>

      {modal === "manual" && (
        <PaymentModal
          title={`Pay with ${paymentMethod === "bkash" ? "bKash" : "Nagad"}`}
          description={`Order total BDT ${estimatedTotal.toLocaleString()}. Send the money first, then enter the number you paid from and the TrxID.`}
          confirmLabel="Confirm order"
          busy={modalBusy}
          error={modalError}
          onClose={closeModal}
          onConfirm={confirmManual}
        >
          <div className="space-y-3">
            <div>
              <label
                className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[var(--ph-text-faint)]"
                style={{ fontFamily: "var(--font-body)" }}
              >
                Number you paid from
              </label>
              <input
                type="tel"
                value={manualValues.sender_number}
                onChange={(e) =>
                  setManualValues((current) => ({
                    ...current,
                    sender_number: e.target.value,
                  }))
                }
                placeholder="01XXXXXXXXX"
                className="w-full rounded-full border px-4 py-3 text-sm outline-none"
                style={{
                  borderColor: "var(--ph-border)",
                  backgroundColor: "var(--ph-bg)",
                  color: "var(--ph-text)",
                  fontFamily: "var(--font-body)",
                }}
              />
            </div>
            <div>
              <label
                className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-[var(--ph-text-faint)]"
                style={{ fontFamily: "var(--font-body)" }}
              >
                Transaction ID (TrxID)
              </label>
              <input
                type="text"
                value={manualValues.transaction_id}
                onChange={(e) =>
                  setManualValues((current) => ({
                    ...current,
                    transaction_id: e.target.value,
                  }))
                }
                placeholder="e.g. 8N7A6C5D4E"
                maxLength={30}
                className="w-full rounded-full border px-4 py-3 text-sm uppercase tracking-wide outline-none"
                style={{
                  borderColor: "var(--ph-border)",
                  backgroundColor: "var(--ph-bg)",
                  color: "var(--ph-text)",
                  fontFamily: "var(--font-body)",
                }}
              />
            </div>
            <p
              className="text-[11px] leading-relaxed text-[var(--ph-text-soft)]"
              style={{ fontFamily: "var(--font-body)" }}
            >
              We check the TrxID by hand. Your order stays pending until we
              confirm it. Cancel and nothing is ordered.
            </p>
          </div>
        </PaymentModal>
      )}

      {modal === "card" && (
        <PaymentModal
          title="Pay by card"
          description={`Order total BDT ${estimatedTotal.toLocaleString()}. We reserve your order for 30 minutes, then open the secure card gateway.`}
          confirmLabel="Continue to card payment"
          busy={modalBusy}
          error={modalError}
          onClose={closeModal}
          onConfirm={confirmCard}
        >
          <p
            className="rounded-2xl p-3 text-xs leading-relaxed text-[var(--ph-text-soft)]"
            style={{
              backgroundColor: "var(--ph-primary-soft)",
              fontFamily: "var(--font-body)",
            }}
          >
            Enter your card details on the gateway page. Play House never sees
            your card number. Cancel and nothing is ordered.
          </p>
        </PaymentModal>
      )}
    </div>
  );
};

export default CheckoutContent;
