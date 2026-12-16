import axios from "axios";
import {
  classifyPaymentInitiationResponse,
  buildOrderTrackingUrl,
  copyAddress,
  mergeOrderLink,
  fmt,
  getCompletedOrderPricing,
  getPaymentProcessingMessage,
  getOnlinePaymentOfferState,
  isPaymentActionLocked,
  isPrimaryActionDisabled,
  markPaymentAttemptPending,
  verifyPaymentWithTimeout,
} from "./OrderLinkCheckout";

jest.mock("axios", () => ({
  post: jest.fn(),
}));

describe("order-link Razorpay verification recovery", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  test.each([
    ["completed", { orderLink: { status: "order_created", shopifyOrder: { name: "#TEST" } } }],
    ["processing", { orderLink: { status: "creating_order" } }],
  ])("classifies %s initiation responses without opening Razorpay", (kind, data) => {
    expect(classifyPaymentInitiationResponse(data)).toMatchObject({ kind, orderLink: data.orderLink });
  });

  test("accepts valid new checkout credentials", () => {
    const data = { keyId: "rzp_test", orderId: "order_1", amount: 46500, currency: "INR" };
    expect(classifyPaymentInitiationResponse(data)).toEqual({ kind: "checkout", data, orderLink: undefined });
  });

  test("uses authoritative pricing returned with new checkout credentials", () => {
    const orderLink = { status: "payment_pending", totals: { fullOnlineTotal: 465 }, onlinePaymentOffer: { enabled: false, percent: 5 } };
    const data = { keyId: "rzp_test", orderId: "order_1", amount: 46500, currency: "INR", orderLink };
    expect(classifyPaymentInitiationResponse(data)).toEqual({ kind: "checkout", data, orderLink });
  });

  test("rejects malformed initiation responses", () => {
    expect(classifyPaymentInitiationResponse({ orderId: undefined, amount: undefined })).toEqual({ kind: "invalid" });
  });

  test("preserves paise in checkout amounts and savings", () => {
    expect(fmt(441.75)).toBe("₹441.75");
    expect(fmt(23.25)).toBe("₹23.25");
  });

  test("completed prepaid checkout uses the authoritative final total and combined savings", () => {
    expect(getCompletedOrderPricing({
      status: "order_created",
      paymentMode: "COD",
      finalPaymentMode: "Prepaid",
      finalTotal: 20446.14,
      amountPaid: 20446.14,
      totals: {
        subtotal: 22655,
        agentDiscount: 1132.75,
        codTotal: 21522.25,
        onlineDiscount: 1076.11,
        fullOnlineTotal: 20446.14,
      },
    })).toEqual({
      total: 20446.14,
      onlineDiscount: 1076.11,
      totalSavings: 2208.86,
    });
  });

  test("completed pricing falls back safely for older order-link responses", () => {
    expect(getCompletedOrderPricing({
      finalPaymentMode: "Prepaid",
      amountPaid: 441.75,
      totals: { agentDiscount: 0, onlineDiscount: 23.25, codTotal: 465, fullOnlineTotal: 441.75 },
    })).toEqual({ total: 441.75, onlineDiscount: 23.25, totalSavings: 23.25 });

    expect(getCompletedOrderPricing({
      finalPaymentMode: "COD",
      totals: { agentDiscount: 25, onlineDiscount: 0, codTotal: 475 },
    })).toEqual({ total: 475, onlineDiscount: 0, totalSavings: 25 });
  });

  test("shows the configured saving only while the online-payment offer is active", () => {
    expect(getOnlinePaymentOfferState({
      paymentMode: "COD",
      onlinePaymentOffer: { enabled: true, percent: 5 },
      totals: { onlineDiscount: 23.25 },
    })).toMatchObject({ active: true, title: "Pay now & save 5%" });

    expect(getOnlinePaymentOfferState({
      paymentMode: "COD",
      onlinePaymentOffer: { enabled: false, percent: 5 },
      totals: { onlineDiscount: 0 },
    })).toEqual({
      active: false,
      percent: 5,
      title: "Pay full amount now",
      subtitle: "Pay securely online using UPI or card",
    });

    expect(getOnlinePaymentOfferState({
      paymentMode: "Partial Paid",
      onlinePaymentOffer: { enabled: true, percent: 5 },
      totals: { onlineDiscount: 23.25 },
    })).toEqual({
      active: true,
      percent: 5,
      title: "Pay now & save 5%",
      subtitle: "Pay online (UPI / Card) and get priority dispatch",
    });

    expect(getOnlinePaymentOfferState({
      paymentMode: "Partial Paid",
      onlinePaymentOffer: { enabled: false, percent: 5 },
      totals: { onlineDiscount: 0 },
    })).toEqual({
      active: false,
      percent: 5,
      title: "Pay full amount now",
      subtitle: "Pay securely online using UPI or card",
    });
  });

  test("handles the initial null link while checkout is loading", () => {
    expect(getOnlinePaymentOfferState(null)).toEqual({
      active: false,
      percent: 0,
      title: "Pay full amount now",
      subtitle: "Pay securely online using UPI or card",
    });
  });

  test("opens the order tracking page without an unsupported order-id query", () => {
    expect(buildOrderTrackingUrl("#MA163246")).toBe("https://www.muditam.com/pages/order-tracking");
  });

  test.each([
    ["payment_creating", "Your payment setup is still in progress."],
    ["payment_pending", "A payment attempt is already in progress."],
    ["creating_order", "Your payment was received and your order is being confirmed."],
  ])("restores processing guidance for %s after reload", (status, message) => {
    expect(getPaymentProcessingMessage(status)).toContain(message);
  });

  test("does not show processing guidance for an idle link", () => {
    expect(getPaymentProcessingMessage("viewed")).toBe("");
  });

  test("copies address drafts without mutating the saved address", () => {
    const saved = { address1: "A", city: "Delhi" };
    const draft = copyAddress(saved);
    draft.address1 = "B";
    expect(saved.address1).toBe("A");
    expect(draft.address1).toBe("B");
  });

  test("preserves the expert profile when an update response omits presentation data", () => {
    const current = { expertProfile: { displayName: "Banika Ahuja" }, status: "viewed" };
    const merged = mergeOrderLink(current, { status: "cart_updated" });
    expect(merged.expertProfile.displayName).toBe("Banika Ahuja");
    expect(merged.status).toBe("cart_updated");
  });

  test("clears an explicitly unpublished profile on authoritative refresh", () => {
    const current = { id: "link-1", expert: { name: "Banika Ahuja" }, expertProfile: { displayName: "Banika Ahuja" } };
    const merged = mergeOrderLink(current, { id: "link-1", expert: { name: "Banika Ahuja" }, expertProfile: null }, { authoritative: true });
    expect(merged.expertProfile).toBeUndefined();
  });

  test("does not carry a profile to a different link or expert", () => {
    const current = { id: "link-1", expert: { name: "Banika Ahuja" }, expertProfile: { displayName: "Banika Ahuja" } };
    expect(mergeOrderLink(current, { id: "link-2", expert: { name: "Nehal Joshi" }, expertProfile: null }).expertProfile).toBeUndefined();
  });

  test("marks the local link payment-pending when checkout is dismissed", () => {
    const link = { status: "viewed", token: "token-1" };
    expect(markPaymentAttemptPending(link)).toEqual({ status: "payment_pending", token: "token-1" });
  });

  test("keeps payment actions locked while verification is in progress", () => {
    expect(isPaymentActionLocked({ paymentState: "verifying" })).toBe(true);
    expect(isPaymentActionLocked({ paymentState: "starting" })).toBe(true);
    expect(isPaymentActionLocked({ paymentState: "idle" })).toBe(false);
  });

  test("restores the lock from backend pending states after refresh", () => {
    expect(isPaymentActionLocked({ linkStatus: "payment_creating", paymentState: "idle" })).toBe(true);
    expect(isPaymentActionLocked({ linkStatus: "payment_pending", paymentState: "idle" })).toBe(true);
    expect(isPaymentActionLocked({ linkStatus: "creating_order", paymentState: "idle" })).toBe(true);
    expect(isPaymentActionLocked({ linkStatus: "viewed", paymentState: "idle" })).toBe(false);
  });

  test("disables COD action while an online payment attempt is pending", () => {
    expect(isPrimaryActionDisabled({ selected: "cod", locked: true, busy: "", codOtpBusy: false })).toBe(true);
    expect(isPrimaryActionDisabled({ selected: "cod", locked: false, busy: "", codOtpBusy: false })).toBe(false);
  });

  test("returns the verified order when verification succeeds", async () => {
    const response = { data: { orderLink: { status: "order_created" } } };
    axios.post.mockResolvedValue(response);

    await expect(verifyPaymentWithTimeout("/verify", { razorpay_payment_id: "pay_1" }, 100)).resolves.toBe(response);
  });

  test("preserves provider verification failures for the customer recovery state", async () => {
    const error = Object.assign(new Error("verification failed"), { response: { status: 500 } });
    axios.post.mockRejectedValue(error);

    await expect(verifyPaymentWithTimeout("/verify", {}, 100)).rejects.toBe(error);
  });

  test("preserves 409 in-progress responses instead of allowing a new payment", async () => {
    const error = Object.assign(new Error("already processing"), { response: { status: 409 } });
    axios.post.mockRejectedValue(error);

    await expect(verifyPaymentWithTimeout("/verify", {}, 100)).rejects.toMatchObject({ response: { status: 409 } });
  });

  test("rejects a verification request that never returns", async () => {
    jest.useFakeTimers();
    axios.post.mockReturnValue(new Promise(() => {}));

    const pending = verifyPaymentWithTimeout("/verify", {}, 1000);
    jest.advanceTimersByTime(1000);

    await expect(pending).rejects.toMatchObject({ code: "PAYMENT_VERIFICATION_TIMEOUT" });
  });
});
