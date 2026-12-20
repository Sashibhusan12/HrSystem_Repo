import React, { useState } from "react";
import { Smartphone, CreditCard, Landmark } from "lucide-react";
import { Modal, Button, notifyError } from "../../components/hrms";
import { subscriptionApi } from "../../services/hrmsApi";
import { Notice } from "../settings/communication/shared";
import { rupees, planLength } from "./helpers";

const METHODS = [
  { value: "UPI", icon: Smartphone, hint: "demo@upi" },
  { value: "Card", icon: CreditCard, hint: "4111 1111 1111 1111" },
  { value: "Net banking", icon: Landmark, hint: "Demo Bank" },
];

/** Practice payment window. It never asks for real card or bank details. */
export default function DemoCheckout({ order, onClose, onDone }) {
  const [method, setMethod] = useState("UPI");
  const [busy, setBusy] = useState("");

  const finish = async (succeed) => {
    setBusy(succeed ? "pay" : "fail");
    try {
      onDone(await subscriptionApi.demoPay(order.orderId, { succeed, method }));
    } catch (err) {
      notifyError(err, "Couldn't finish the demo payment.");
      setBusy("");
    }
  };

  return (
    <Modal
      open
      title="Demo payment"
      onClose={busy ? undefined : onClose}
      footer={
        <>
          <Button variant="ghost" disabled={!!busy} loading={busy === "fail"} onClick={() => finish(false)}>Test a failed payment</Button>
          <Button disabled={!!busy} loading={busy === "pay"} onClick={() => finish(true)}>Pay {rupees(order.amount)} (demo)</Button>
        </>
      }
    >
      <Notice tone="warn">This is a practice payment. No money is taken, and you don't enter any card or bank details.</Notice>
      <div className="sub-demo-total">
        <span>{order.planName} plan, {planLength(order.durationMonths)}<small>Order {order.orderNo} for {order.companyName}</small></span>
        <strong>{rupees(order.amount)}</strong>
      </div>
      <fieldset className="sub-methods">
        <legend>Pay with</legend>
        {METHODS.map(({ value, icon: Icon, hint }) => (
          <label key={value} className={method === value ? "on" : ""}>
            <input type="radio" name="demo-method" checked={method === value} onChange={() => setMethod(value)} disabled={!!busy} />
            <Icon size={18} aria-hidden="true" />
            <span>{value}<small>{hint}</small></span>
          </label>
        ))}
      </fieldset>
    </Modal>
  );
}
