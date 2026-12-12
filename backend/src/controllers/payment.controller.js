const service = require("../services/payment.service");
const mockPayment = require("../services/mockPayment.service");
const env = require("../config/env");

const fail = (res, error) =>
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.statusCode ? error.message : "Something went wrong",
  });

const submitManual = async (req, res) => {
  try {
    const result = await service.submitManualPayment(req.body, req.user);
    return res.status(201).json({
      success: true,
      message:
        "Payment submitted. We will verify the transaction and email you shortly.",
      data: {
        order_id: result.order.id,
        payment_status: "pending_verification",
        transaction: {
          id: result.transaction.id,
          method: result.transaction.method,
          transaction_id: result.transaction.transaction_id,
          amount: result.transaction.amount,
          status: result.transaction.status,
        },
      },
    });
  } catch (error) {
    return fail(res, error);
  }
};

const startCard = async (req, res) => {
  try {
    const callbackBase = `${req.protocol}://${req.get(
      "host",
    )}/api/payments/sslcommerz`;
    const data = await service.startCardPayment(
      req.body,
      req.user,
      callbackBase,
    );
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return fail(res, error);
  }
};

const gatewayCallback = (outcome) => async (req, res) => {
  const { redirect } = await service.handleGatewayCallback(outcome, req.body);
  return res.redirect(303, redirect);
};

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );

const pageShell = (title, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)} | Play House</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; background: #eef2f7; color: #17233b; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
  .topbar { background: #fff; border-bottom: 1px solid #dfe6ef; padding: 14px 20px; display: flex; align-items: center; justify-content: space-between; }
  .brand { font-weight: 800; letter-spacing: .2px; font-size: 16px; }
  .brand span { color: #0f6b62; }
  .secure { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #5b6b85; }
  .wrap { max-width: 940px; margin: 0 auto; padding: 28px 16px 48px; display: grid; gap: 20px; grid-template-columns: 320px 1fr; align-items: start; }
  .panel { background: #fff; border: 1px solid #dfe6ef; border-radius: 16px; padding: 22px; }
  .panel h1 { font-size: 18px; margin: 0 0 4px; }
  .panel p.lead { margin: 0 0 18px; color: #5b6b85; font-size: 13px; }
  .label { display: block; font-size: 12px; font-weight: 700; color: #44536d; margin: 0 0 6px; text-transform: uppercase; letter-spacing: .4px; }
  input[type="text"] { width: 100%; border: 1px solid #cdd8e6; border-radius: 10px; padding: 12px 14px; font-size: 15px; color: #17233b; background: #fbfdff; }
  input[type="text"]::placeholder { color: #9aa8bd; }
  .field { margin-bottom: 14px; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
  .tab { border: 1px solid #dfe6ef; background: #f7fafd; color: #7c8aa3; border-radius: 999px; padding: 8px 14px; font-size: 13px; font-weight: 600; }
  .tab.active { background: #0f6b62; border-color: #0f6b62; color: #fff; }
  .summary { font-size: 13px; color: #5b6b85; }
  .row-line { display: flex; justify-content: space-between; gap: 10px; padding: 9px 0; border-bottom: 1px dashed #e5ecf5; }
  .row-line:last-child { border-bottom: 0; }
  .row-line strong { color: #17233b; }
  .total { display: flex; justify-content: space-between; align-items: baseline; margin: 14px 0 4px; font-weight: 800; font-size: 20px; }
  .badge { display: inline-flex; align-items: center; gap: 6px; background: #fff5e0; color: #8a5a00; border: 1px solid #f2d9a8; border-radius: 999px; padding: 5px 11px; font-size: 11px; font-weight: 700; margin-bottom: 14px; }
  .pay { width: 100%; border: 0; border-radius: 999px; background: #0f6b62; color: #fff; padding: 15px; font-size: 15px; font-weight: 800; cursor: pointer; margin-top: 6px; }
  .linkish { width: 100%; border: 0; background: none; color: #5b6b85; font-size: 13px; padding: 12px 0 0; cursor: pointer; text-decoration: underline; }
  .error { display: none; background: #fdeceb; color: #a12a1d; border: 1px solid #f5c5bf; border-radius: 10px; padding: 10px 12px; font-size: 13px; margin-bottom: 14px; }
  .error.show { display: block; }
  .hint { font-size: 11px; color: #7c8aa3; margin-top: 6px; line-height: 1.5; }
  .testfill { border: 1px dashed #cdd8e6; background: #f7fafd; color: #44536d; border-radius: 10px; padding: 9px 12px; font-size: 12px; font-weight: 600; cursor: pointer; margin-bottom: 16px; }
  .foot { margin-top: 18px; font-size: 11px; color: #7c8aa3; line-height: 1.6; }
  .lock { font-size: 13px; }
  .cards { display: flex; gap: 6px; margin-top: 12px; }
  .chip { border: 1px solid #dfe6ef; border-radius: 6px; font-size: 10px; font-weight: 800; color: #44536d; padding: 4px 7px; letter-spacing: .3px; }
  @media (max-width: 760px) { .wrap { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<div class="topbar">
  <div class="brand">PLAY <span>HOUSE</span></div>
  <div class="secure"><span class="lock">&#128274;</span> Secure checkout</div>
</div>
${body}
</body>
</html>`;

const expiredPage = () =>
  pageShell(
    "Test payment expired",
    `<div class="wrap" style="grid-template-columns: 1fr; max-width: 520px;">
  <div class="panel">
    <h1>Test payment expired</h1>
    <p class="lead">This test payment link is no longer valid. It may have run out of time, or the session was changed.</p>
    <p class="lead">Go back to the shop and start the card payment again.</p>
  </div>
</div>`,
  );

const cardPage = ({ tranId, payload, signature, orderId, amount }) =>
  pageShell(
    "Card payment",
    `<div class="wrap">
  <div class="panel summary">
    <span class="badge">TEST MODE &mdash; no money is charged</span>
    <h1>Order summary</h1>
    <p class="lead">Play House order</p>
    <div class="row-line"><span>Order</span><strong>#${escapeHtml(orderId)}</strong></div>
    <div class="row-line"><span>Payment</span><strong>Card</strong></div>
    <div class="row-line"><span>Currency</span><strong>BDT</strong></div>
    <div class="total"><span>Payable</span><span>BDT ${escapeHtml(amount)}</span></div>
    <div class="foot">This page copies a real hosted card checkout. It is a test page and no bank is contacted.</div>
    <div class="cards"><span class="chip">VISA</span><span class="chip">MASTERCARD</span></div>
  </div>

  <div class="panel">
    <div class="tabs">
      <span class="tab active">Card</span>
      <span class="tab">bKash</span>
      <span class="tab">Nagad</span>
      <span class="tab">Bank</span>
    </div>
    <h1>Pay with card</h1>
    <p class="lead">Enter your card details to complete order #${escapeHtml(orderId)}.</p>
    <form id="pay-form" method="post" action="/api/payments/mock/checkout" autocomplete="off" novalidate>
      <input type="hidden" name="tran_id" value="${escapeHtml(tranId)}" />
      <input type="hidden" name="p" value="${escapeHtml(payload)}" />
      <input type="hidden" name="sig" value="${escapeHtml(signature)}" />
      <input type="hidden" name="decision" id="decision" value="approve" />

      <div class="error" id="error">Check the card details and try again.</div>
      <button class="testfill" type="button" id="fill">Use test card 4242 4242 4242 4242</button>

      <div class="field">
        <label class="label" for="card-number">Card number</label>
        <input type="text" id="card-number" inputmode="numeric" placeholder="4242 4242 4242 4242" maxlength="19" />
      </div>
      <div class="field">
        <label class="label" for="card-name">Name on card</label>
        <input type="text" id="card-name" placeholder="TEST CUSTOMER" maxlength="60" />
      </div>
      <div class="row">
        <div class="field">
          <label class="label" for="card-expiry">Expiry</label>
          <input type="text" id="card-expiry" inputmode="numeric" placeholder="MM/YY" maxlength="5" />
        </div>
        <div class="field">
          <label class="label" for="card-cvv">CVV</label>
          <input type="text" id="card-cvv" inputmode="numeric" placeholder="123" maxlength="4" />
        </div>
      </div>

      <button class="pay" type="submit" id="pay-button">Pay BDT ${escapeHtml(amount)}</button>
      <button class="linkish" type="submit" id="cancel-button" data-decision="cancel">Cancel payment</button>
      <div class="hint">Success test card: 4242 4242 4242 4242 &middot; Declined test card: 4000 0000 0000 0002 &middot; Any future expiry and any 3 digits work.</div>
      <div class="foot">Card details are checked in your browser only. They are never sent to Play House, never stored, and no bank is contacted. A real SSLCommerz page replaces this page when store credentials are configured.</div>
    </form>
  </div>
</div>
<script>
(function () {
  var form = document.getElementById("pay-form");
  var error = document.getElementById("error");
  var number = document.getElementById("card-number");
  var name = document.getElementById("card-name");
  var expiry = document.getElementById("card-expiry");
  var cvv = document.getElementById("card-cvv");
  var decision = document.getElementById("decision");

  function digitsOnly(value) {
    return String(value || "").replace(/\\D/g, "");
  }

  function luhn(digits) {
    var sum = 0;
    var double = false;
    for (var i = digits.length - 1; i >= 0; i -= 1) {
      var value = Number(digits.charAt(i));
      if (double) {
        value *= 2;
        if (value > 9) value -= 9;
      }
      sum += value;
      double = !double;
    }
    return digits.length > 0 && sum % 10 === 0;
  }

  function expiryOk(value) {
    var match = /^(0[1-9]|1[0-2])\\/(\\d{2})$/.exec(value);
    if (!match) return false;
    var month = Number(match[1]);
    var year = 2000 + Number(match[2]);
    var now = new Date();
    return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
  }

  number.addEventListener("input", function () {
    var digits = digitsOnly(this.value).slice(0, 16);
    this.value = digits.replace(/(.{4})/g, "$1 ").trim();
  });

  expiry.addEventListener("input", function () {
    var digits = digitsOnly(this.value).slice(0, 4);
    this.value = digits.length > 2 ? digits.slice(0, 2) + "/" + digits.slice(2) : digits;
  });

  cvv.addEventListener("input", function () {
    this.value = digitsOnly(this.value).slice(0, 4);
  });

  document.getElementById("fill").addEventListener("click", function () {
    number.value = "4242 4242 4242 4242";
    name.value = "TEST CUSTOMER";
    var now = new Date();
    expiry.value = "12/" + String((now.getFullYear() + 3) % 100).padStart(2, "0");
    cvv.value = "123";
    error.className = "error";
  });

  form.addEventListener("submit", function (event) {
    if (event.submitter && event.submitter.getAttribute("data-decision") === "cancel") {
      decision.value = "cancel";
      return;
    }

    var digits = digitsOnly(number.value);
    var ok =
      digits.length === 16 &&
      luhn(digits) &&
      String(name.value).trim().length >= 3 &&
      expiryOk(expiry.value) &&
      /^\\d{3,4}$/.test(cvv.value);

    if (!ok) {
      event.preventDefault();
      error.className = "error show";
      error.textContent = "Check the card number, name, expiry and CVV, then try again.";
      return;
    }

    decision.value = digits === "4000000000000002" ? "fail" : "approve";
  });
})();
</script>`,
  );

// Mock gateway checkout page. It is a local test tool and never shows in
// production, where env.payments.mock is always false.
const mockCheckout = (req, res) => {
  if (!env.payments.mock) {
    return res.status(404).json({ success: false, message: "Not found" });
  }

  res.set(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'self'; base-uri 'none'",
  );

  const session = mockPayment.readSession(req.query);

  if (!session) {
    return res.status(200).type("html").send(expiredPage());
  }

  return res.status(200).type("html").send(
    cardPage({
      tranId: session.tranId,
      payload: String(req.query.p || ""),
      signature: String(req.query.sig || ""),
      orderId: session.orderId,
      amount: Number(session.amount).toFixed(2),
    }),
  );
};

const mockDecide = async (req, res) => {
  if (!env.payments.mock) {
    return res.status(404).json({ success: false, message: "Not found" });
  }

  const session = mockPayment.readSession(req.body);
  const decision = String(req.body?.decision || "").trim();

  if (!session) {
    return res.redirect(303, service.redirectUrl(null, "failed"));
  }

  if (decision === "approve") {
    const { redirect } = await service.handleGatewayCallback("success", {
      tran_id: session.tranId,
      val_id: mockPayment.valIdFor(session.tranId),
    });
    return res.redirect(303, redirect);
  }

  const outcome = decision === "cancel" ? "cancel" : "fail";
  const { redirect } = await service.handleGatewayCallback(outcome, {
    tran_id: session.tranId,
  });
  return res.redirect(303, redirect);
};

// IPN is server-to-server; answer with JSON instead of a redirect.
const ipn = async (req, res) => {
  const { redirect } = await service.handleGatewayCallback("ipn", req.body);
  return res.status(200).json({ success: true, redirect });
};

module.exports = {
  submitManual,
  startCard,
  success: gatewayCallback("success"),
  fail: gatewayCallback("fail"),
  cancel: gatewayCallback("cancel"),
  ipn,
  mockCheckout,
  mockDecide,
};
