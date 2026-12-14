const axios = require("axios");
const { pool } = require("../config/db");
const env = require("../config/env");
const { captureError } = require("../config/sentry");
const { renderTemplate } = require("./emailTemplate.service");
const { sendMail } = require("../utils/mailer");
const { PAYMENT_METHODS, manualAccount } = require("../constants/payment");

// Send one email. If the admin made a custom template and it is active,
// use it. If not, use the built-in text below. Email failure never breaks an order.
const sendTemplatedEmail = async (key, fallbackSubject, fallbackHtml, vars, to) => {
  const { subject, html } = await renderTemplate(key, fallbackSubject, fallbackHtml, vars);
  await sendEmail({ to, subject, html });
};

const money = (value) =>
  `BDT ${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

const label = (method) =>
  PAYMENT_METHODS[method]?.labelEn || String(method || "").toUpperCase();

const shell = (title, body) => `
  <div style="margin:0;padding:24px;background:#F7F3EA;font-family:Arial,Helvetica,sans-serif;color:#1E2B2B">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E7DFD2;border-radius:20px;overflow:hidden">
      <div style="background:#1E2B2B;padding:20px 24px">
        <p style="margin:0;color:#F5A623;font-size:13px;letter-spacing:2px;text-transform:uppercase;font-weight:bold">Play House</p>
        <h1 style="margin:6px 0 0;color:#FFFFFF;font-size:22px">${title}</h1>
      </div>
      <div style="padding:24px;font-size:14px;line-height:1.7">${body}</div>
      <div style="padding:16px 24px;background:#F7F3EA;font-size:11px;color:#6B7A7A">
        Play House · Toys that grow with your child
      </div>
    </div>
  </div>`;

const itemsTable = (order) => {
  const rows = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:6px 0;border-bottom:1px solid #EFE8DC">${item.product_name}</td>
        <td style="padding:6px 0;border-bottom:1px solid #EFE8DC;text-align:center">${item.quantity}</td>
        <td style="padding:6px 0;border-bottom:1px solid #EFE8DC;text-align:right">${money(
          Number(item.unit_price) * item.quantity,
        )}</td>
      </tr>`,
    )
    .join("");

  return `
    <table style="width:100%;border-collapse:collapse;margin:12px 0">
      <tbody>${rows}</tbody>
    </table>
    <table style="width:100%;font-size:13px">
      <tr><td>Subtotal</td><td style="text-align:right">${money(order.subtotal)}</td></tr>
      <tr><td>Shipping</td><td style="text-align:right">${money(order.shipping_cost)}</td></tr>
      ${
        Number(order.vat_amount) > 0
          ? `<tr><td>VAT (${Number(order.vat_rate)}%)</td><td style="text-align:right">${money(order.vat_amount)}</td></tr>`
          : ""
      }
      <tr><td style="font-weight:bold;padding-top:8px">Total</td><td style="text-align:right;font-weight:bold;padding-top:8px">${money(order.total)}</td></tr>
    </table>`;
};

const paymentBlock = (order) => {
  if (order.payment_method === "cod") {
    return `<p style="background:#FFF3D6;padding:12px 14px;border-radius:12px">Please keep ${money(order.total)} ready — you will pay in cash when the order arrives.</p>`;
  }

  const account = manualAccount(order.payment_method);
  if (account?.number) {
    return `<p style="background:#FFF3D6;padding:12px 14px;border-radius:12px">
      Pay ${money(order.total)} with ${label(order.payment_method)} (${account.accountType}) to
      <b>${account.number}</b>, then submit the TrxID from the order page so we can verify it.
    </p>`;
  }

  if (order.payment_method === "card") {
    return `<p style="background:#FFF3D6;padding:12px 14px;border-radius:12px">Your order is reserved. Complete the card payment to confirm it.</p>`;
  }

  return "";
};

const loadOrder = async (orderId) => {
  const orderResult = await pool.query(
    `SELECT * FROM orders WHERE id = $1;`,
    [orderId],
  );
  const order = orderResult.rows[0];
  if (!order) return null;

  const items = await pool.query(
    `SELECT oi.quantity, oi.unit_price, p.name AS product_name
     FROM order_items oi
     JOIN inventory inv ON inv.id = oi.inventory_id
     JOIN products p ON p.id = inv.product_id
     WHERE oi.order_id = $1 ORDER BY oi.id ASC;`,
    [orderId],
  );

  return { ...order, items: items.rows };
};

const record = async ({
  orderId = null,
  channel,
  recipient,
  template,
  status,
  error = null,
}) => {
  try {
    await pool.query(
      `INSERT INTO notifications (order_id, channel, recipient, template, status, error)
       VALUES ($1, $2, $3, $4, $5, $6);`,
      [orderId, channel, recipient || null, template, status, error],
    );
  } catch (logError) {
    console.error("[notify:log]", logError.message);
  }
};

// Fire-and-forget by design: a mail outage must never fail an order.
const dispatch = ({ orderId = null, channel, recipient, template, run }) => {
  Promise.resolve()
    .then(run)
    .then(() => record({ orderId, channel, recipient, template, status: "sent" }))
    .catch((error) => {
      console.error(`[notify:${template}]`, error.message);
      captureError(error, { template, order_id: orderId });
      return record({
        orderId,
        channel,
        recipient,
        template,
        status: "failed",
        error: error.message,
      });
    });
};

// Resend when a key is configured, otherwise the existing Gmail SMTP account.
const sendEmail = async ({ to, subject, html }) => {
  if (!to) throw new Error("Email recipient missing");

  // Never email real customers from a development machine by accident.
  const recipient =
    env.isProduction || !env.mail.devRedirectTo ? to : env.mail.devRedirectTo;

  if (env.mail.resendApiKey) {
    await axios.post(
      "https://api.resend.com/emails",
      {
        from: env.mail.from || "Play House <onboarding@resend.dev>",
        to: [recipient],
        subject,
        html,
      },
      {
        headers: {
          Authorization: `Bearer ${env.mail.resendApiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 15000,
      },
    );
    return "resend";
  }

  await sendMail({ to: recipient, subject, html });
  return "smtp";
};

const isSmsConfigured = () => !!(env.sms.provider && env.sms.apiKey);

const sendSms = async (to, message) => {
  if (!isSmsConfigured()) return null;

  const number = String(to || "")
    .replace(/\D/g, "")
    .replace(/^88/, "");
  if (!number) throw new Error("SMS recipient missing");

  const provider = env.sms.provider.toLowerCase();

  if (provider === "bulksmsbd") {
    await axios.get("https://bulksmsbd.net/api/smsapi", {
      params: {
        api_key: env.sms.apiKey,
        type: "text",
        number,
        senderid: env.sms.senderId,
        message,
      },
      timeout: 15000,
    });
  } else if (provider === "sms.net.bd") {
    await axios.post(
      "https://api.sms.net.bd/sendsms",
      { api_key: env.sms.apiKey, msg: message, to: number },
      { timeout: 15000 },
    );
  } else if (env.sms.apiUrl) {
    await axios.post(
      env.sms.apiUrl,
      {
        api_key: env.sms.apiKey,
        sender_id: env.sms.senderId,
        to: number,
        message,
      },
      { timeout: 15000 },
    );
  } else {
    throw new Error(`Unsupported SMS provider: ${env.sms.provider}`);
  }

  return "sms";
};

const notifyOrderPlaced = (order) => {
  if (!order?.email) return;

  dispatch({
    orderId: order.id,
    channel: "email",
    recipient: order.email,
    template: "order_placed",
    run: async () => {
      const full = (await loadOrder(order.id)) || order;
      await sendTemplatedEmail(
        "order_placed",
        `Order #${order.id} received — Play House`,
        shell(
          `Thanks, ${order.name || "friend"}!`,
          `<p>We received order <b>#${order.id}</b> and will confirm it shortly.</p>
           ${itemsTable(full)}
           ${paymentBlock(full)}
           <p>Delivery to: ${order.shipping_address}, ${order.city}<br/>Phone: ${order.phone}</p>
           <p style="color:#6B7A7A">You can track this order any time from the Play House website using order #${order.id} and your phone number.</p>`,
        ),
        { order: full, labelText: label(full.payment_method) },
        order.email,
      );
    },
  });
};

const notifyPaymentSubmitted = (order, transaction) => {
  if (!order?.email) return;

  dispatch({
    orderId: order.id,
    channel: "email",
    recipient: order.email,
    template: "payment_submitted",
    run: async () => {
      await sendTemplatedEmail(
        "payment_submitted",
        `We received your ${label(transaction.method)} payment — Order #${order.id}`,
        shell(
          "Payment submitted",
          `<p>Thanks! We received your ${label(transaction.method)} transaction
             <b>${transaction.transaction_id}</b> for order <b>#${order.id}</b>.</p>
           <p>Our team verifies payments manually, usually within one business day.
             We will email you again as soon as it is confirmed.</p>
           <p>Amount: <b>${money(transaction.amount)}</b></p>`,
        ),
        { order, transaction, labelText: label(transaction.method) },
        order.email,
      );
    },
  });
};

const notifyPaymentVerified = (order, { approved, note = "", amount } = {}) => {
  if (!order) return;

  if (order.email) {
    dispatch({
      orderId: order.id,
      channel: "email",
      recipient: order.email,
      template: approved ? "payment_approved" : "payment_rejected",
      run: async () => {
        await sendTemplatedEmail(
          approved ? "payment_approved" : "payment_rejected",
          approved
            ? `Payment confirmed for order #${order.id}`
            : `We could not verify your payment for order #${order.id}`,
          shell(
            approved ? "Payment confirmed" : "Payment not verified",
            approved
              ? `<p>We verified your payment${amount ? ` of ${money(amount)}` : ""} for order <b>#${order.id}</b>. Your order is now confirmed and being prepared.</p>`
              : `<p>We could not verify the payment for order <b>#${order.id}</b>.</p>
                 ${note ? `<p>Reason: ${note}</p>` : ""}
                 <p>Please submit the correct TrxID from the order page, or contact us and we will sort it out.</p>`,
          ),
          { order, approved, note, amount },
          order.email,
        );
      },
    });
  }

  if (approved && isSmsConfigured() && order.phone) {
    dispatch({
      orderId: order.id,
      channel: "sms",
      recipient: order.phone,
      template: "payment_approved_sms",
      run: () =>
        sendSms(
          order.phone,
          `Play House: payment confirmed for order #${order.id}. We are preparing your order.`,
        ),
    });
  }
};

const STATUS_COPY = {
  confirmed: "Your order is confirmed and being prepared.",
  shipped: "Your order is on the way.",
  delivered: "Your order has been delivered. Thank you for shopping with us!",
  cancelled: "Your order has been cancelled.",
  return_requested: "We received your return request and will review it.",
  returned: "Your return has been completed.",
  refunded: "Your refund has been recorded.",
};

const notifyOrderStatus = (order) => {
  const copy = STATUS_COPY[order?.status];
  if (!order || !copy) return;

  if (order.email) {
    dispatch({
      orderId: order.id,
      channel: "email",
      recipient: order.email,
      template: `order_${order.status}`,
      run: async () => {
        await sendTemplatedEmail(
          `order_${order.status}`,
          `Order #${order.id} update: ${order.status.replace("_", " ")}`,
          shell(
            `Order #${order.id} update`,
            `<p>Hi ${order.name || "there"},</p>
             <p>${copy}</p>
             <p style="color:#6B7A7A">Order total: ${money(order.total)} · Payment: ${label(order.payment_method)}</p>`,
          ),
          { order, labelText: label(order.payment_method), status: order.status },
          order.email,
        );
      },
    });
  }

  if (
    isSmsConfigured() &&
    order.phone &&
    ["confirmed", "shipped", "delivered", "cancelled"].includes(order.status)
  ) {
    dispatch({
      orderId: order.id,
      channel: "sms",
      recipient: order.phone,
      template: `order_${order.status}_sms`,
      run: () =>
        sendSms(
          order.phone,
          `Play House: order #${order.id} is ${order.status}. ${copy}`,
        ),
    });
  }
};

const notifyRefund = (order, refund) => {
  if (!order?.email) return;

  dispatch({
    orderId: order.id,
    channel: "email",
    recipient: order.email,
    template: "refund_recorded",
    run: async () => {
      await sendTemplatedEmail(
        "refund_recorded",
        `Refund recorded for order #${order.id}`,
        shell(
          "Refund recorded",
          `<p>We recorded a refund of <b>${money(refund.amount)}</b> for order <b>#${order.id}</b>.</p>
           <p>Refunds are processed through the original payment method. If you paid by bKash/Nagad,
             our team will contact you on ${order.phone} to arrange the transfer.</p>
           ${refund.note ? `<p>Note: ${refund.note}</p>` : ""}`,
        ),
        { order, refund, note: refund.note || "" },
        order.email,
      );
    },
  });
};

// Support ticket status change or reply. Sent to the email on the ticket.
const notifySupportTicket = (ticket) => {
  if (!ticket?.email) return;

  const statusText = String(ticket.status || "open").replace("_", " ");

  dispatch({
    orderId: null,
    channel: "email",
    recipient: ticket.email,
    template: "support_ticket",
    run: async () => {
      await sendTemplatedEmail(
        "support_ticket",
        `Your Play House request #${ticket.id} is ${statusText}`,
        shell(
          `Support request #${ticket.id}`,
          `<p>Hi ${ticket.name || "there"},</p>
           <p>Your request <b>${ticket.subject}</b> is now <b>${statusText}</b>.</p>
           ${
             ticket.admin_reply
               ? `<p>Our reply:</p><p style="background:#FFF3D6;padding:12px 14px;border-radius:12px">${ticket.admin_reply}</p>`
               : ""
           }
           <p style="color:#6B7A7A">Reply to this email if you need more help.</p>`,
        ),
        { ticket, name: ticket.name },
        ticket.email,
      );
    },
  });
};

module.exports = {
  sendEmail,
  sendSms,
  isSmsConfigured,
  notifySupportTicket,
  notifyOrderPlaced,
  notifyPaymentSubmitted,
  notifyPaymentVerified,
  notifyOrderStatus,
  notifyRefund,
};
