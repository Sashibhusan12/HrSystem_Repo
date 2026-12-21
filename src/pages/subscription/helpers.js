import { formatDate } from "../../components/hrms";

export const rupees = (v) => {
  const n = Number(v) || 0;
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
};

export const planLength = (months) =>
  !months ? "" : months === 1 ? "1 month" : months === 12 ? "1 year" : months % 12 === 0 ? `${months / 12} years` : `${months} months`;

export const limitText = (limit) => (limit ? `Up to ${limit} employees` : "Unlimited employees");

/** "Ends in 3 days, on 23 Dec 2026." */
export const endText = ({ daysLeft, endsOn }) => {
  const d = formatDate(endsOn);
  if (daysLeft > 1) return `Ends in ${daysLeft} days, on ${d}.`;
  if (daysLeft === 1) return `Ends tomorrow, ${d}.`;
  if (daysLeft === 0) return "Ends today.";
  if (daysLeft === -1) return `Ended yesterday, ${d}.`;
  return `Ended ${-daysLeft} days ago, on ${d}.`;
};

export const ORDER_TONE = { Paid: "green", Approved: "green", Requested: "amber", Created: "amber", Failed: "red", Rejected: "red", Cancelled: "gray" };

export const orderStatusText = (o) => ({ Created: "Not finished", Requested: "Waiting", Rejected: "Not approved" })[o.status] || o.status;

/** Tells the reminder bar to look again after a purchase. */
const CHANGED = "hrms:subscription-changed";
export const announceChange = () => window.dispatchEvent(new Event(CHANGED));
export const onSubscriptionChange = (fn) => {
  window.addEventListener(CHANGED, fn);
  return () => window.removeEventListener(CHANGED, fn);
};

const loadScript = (src) =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) { resolve(); return; }
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error("Couldn't open Razorpay. Check the internet connection and try again.")); };
    document.body.appendChild(s);
  });

/** Opens Razorpay's own window. Resolves { paymentId, signature }, or null when it is closed without paying. */
export const openRazorpay = async (order) => {
  await loadScript("https://checkout.razorpay.com/v1/checkout.js");
  return new Promise((resolve) => {
    new window.Razorpay({
      key: order.keyId,
      order_id: order.gatewayOrderId,
      amount: order.amountPaise,
      currency: order.currency,
      name: "Staffique",
      description: `${order.planName} plan, ${planLength(order.durationMonths)}`,
      prefill: { email: order.email || "" },
      theme: { color: "#157A62" },
      handler: (r) => resolve({ paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
      modal: { ondismiss: () => resolve(null) },
    }).open();
  });
};
