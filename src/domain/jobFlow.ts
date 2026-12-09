// Readable names, badge tones and money rules for the multi-truck job flow (job-flow spec, "States" and "Payment").
// Admins never see the raw codes.

import type { AwardStatusCode, FlowLoad, LoadStatusCode, OrderStatusCode, RefundReason } from "@/types/jobFlow";

export type BadgeTone = "success" | "info" | "warning" | "danger" | "neutral" | "purple" | "orange" | "teal";

interface Label { label: string; tone: BadgeTone; means: string }

export const LOAD_STATUS: Record<LoadStatusCode, Label> = {
  AWAITING_ASSIGNMENT: { label: "Needs driver", tone: "warning", means: "The award's clock is running and the company hasn't picked a driver" },
  DRIVER_ASSIGNED: { label: "Waiting for driver to accept", tone: "neutral", means: "The company picked a driver who hasn't accepted yet" },
  DRIVER_EN_ROUTE: { label: "On the way to pickup", tone: "info", means: "Trip started; releases 20%" },
  DRIVER_ARRIVED: { label: "At pickup", tone: "info", means: "Waiting for the forwarder to confirm the pickup photo" },
  PICKUP_COMPLETED: { label: "Picked up", tone: "teal", means: "Container loaded; releases 50%" },
  IN_TRANSIT: { label: "In transit", tone: "teal", means: "On the road to delivery" },
  CARGO_ARRIVED: { label: "Arrived at delivery", tone: "teal", means: "At the delivery site" },
  DEMURRAGE_IN_PROGRESS: { label: "Demurrage running", tone: "warning", means: "Late, or waiting on the unlock code; demurrage is counting" },
  OFFLOADING: { label: "Offloading", tone: "purple", means: "Waiting for the forwarder to confirm the offloading photo" },
  OFFLOAD_COMPLETED: { label: "Offloaded", tone: "purple", means: "Container empty and on its way back" },
  CONTAINER_RETURNED: { label: "Container returned", tone: "success", means: "EIR or indemnity uploaded; releases the last 30%" },
  COMPLETED: { label: "Completed", tone: "success", means: "Fully paid" },
  DISPUTED: { label: "Disputed", tone: "danger", means: "A dispute is open on this load" },
  CANCELLED: { label: "Cancelled", tone: "neutral", means: "Cancelled by the company, the forwarder or an admin" },
  EXPIRED: { label: "Expired", tone: "neutral", means: "No driver before the clock ran out; refunded and back in the pool" },
};

export const AWARD_STATUS: Record<AwardStatusCode, Label> = {
  ASSIGNING: { label: "Assigning drivers", tone: "warning", means: "The clock is running" },
  ASSIGNED: { label: "All drivers assigned", tone: "success", means: "Every load has a driver" },
  IN_PROGRESS: { label: "In progress", tone: "info", means: "At least one of its trips has started" },
  COMPLETED: { label: "Completed", tone: "success", means: "Every load is completed" },
  PARTLY_EXPIRED: { label: "Partly expired", tone: "warning", means: "The clock ran out; loads without drivers were refunded" },
  EXPIRED: { label: "Expired", tone: "neutral", means: "No load had a driver; everything was refunded" },
  CANCELLED: { label: "Cancelled", tone: "neutral", means: "The forwarder cancelled before any driver was assigned" },
};

export const ORDER_STATUS: Record<OrderStatusCode, Label> = {
  OPEN_FOR_BIDS: { label: "Open for bids", tone: "purple", means: "Some trucks are still uncovered" },
  ASSIGNING: { label: "Assigning", tone: "warning", means: "An award's clock is running" },
  IN_PROGRESS: { label: "In progress", tone: "info", means: "At least one trip has started" },
  COMPLETED: { label: "Completed", tone: "success", means: "Every load is delivered" },
  CANCELLED: { label: "Cancelled", tone: "neutral", means: "The order was cancelled" },
};

export const REFUND_REASON: Record<RefundReason, Label> = {
  LOAD_CANCELLED: { label: "Load cancelled", tone: "danger", means: "" },
  CLOCK_RAN_OUT: { label: "Clock ran out", tone: "warning", means: "" },
  AWARD_EXPIRED: { label: "Award expired", tone: "warning", means: "" },
  ORDER_CANCELLED: { label: "Order cancelled", tone: "neutral", means: "" },
};

/** The groups of the coverage bar and the Loads filter chips, in trip order. Uncovered trucks are added separately. */
export const LOAD_GROUPS = [
  { key: "needsDriver", label: "Needs driver", color: "var(--tk-warning)", codes: ["AWAITING_ASSIGNMENT"] },
  { key: "waiting", label: "Waiting to accept", color: "#7c95f0", codes: ["DRIVER_ASSIGNED"] },
  { key: "onTheWay", label: "On the way", color: "var(--tk-blue)", codes: ["DRIVER_EN_ROUTE", "DRIVER_ARRIVED"] },
  { key: "pickedUp", label: "Picked up", color: "var(--tk-teal)", codes: ["PICKUP_COMPLETED"] },
  { key: "delivering", label: "Delivering", color: "#3d9a5f", codes: ["IN_TRANSIT", "CARGO_ARRIVED", "DEMURRAGE_IN_PROGRESS", "OFFLOADING", "OFFLOAD_COMPLETED", "CONTAINER_RETURNED"] },
  { key: "completed", label: "Completed", color: "var(--tk-success)", codes: ["COMPLETED"] },
  { key: "disputed", label: "Disputed", color: "var(--tk-purple)", codes: ["DISPUTED"] },
  { key: "cancelled", label: "Cancelled", color: "var(--tk-danger)", codes: ["CANCELLED"] },
] as const satisfies readonly { key: string; label: string; color: string; codes: readonly LoadStatusCode[] }[];

export type LoadGroupKey = (typeof LOAD_GROUPS)[number]["key"];

export function loadGroup(code: LoadStatusCode): LoadGroupKey | null {
  return LOAD_GROUPS.find((group) => (group.codes as readonly string[]).includes(code))?.key ?? null;
}

/** Statuses during which the truck is on a trip, for "n on the road" */
export const ON_THE_ROAD: LoadStatusCode[] = ["DRIVER_EN_ROUTE", "DRIVER_ARRIVED", "PICKUP_COMPLETED", "IN_TRANSIT", "CARGO_ARRIVED", "DEMURRAGE_IN_PROGRESS", "OFFLOADING", "OFFLOAD_COMPLETED"];

/** Statuses where an admin may cancel the load (a load with no trip goes back through the company or forwarder) */
export function canAdminCancel(load: FlowLoad): boolean {
  return !["COMPLETED", "CANCELLED", "EXPIRED", "CONTAINER_RETURNED"].includes(load.status);
}

export const PAYMENT_STAGES = [
  { key: "mobilization", label: "Mobilization", share: 0.2 },
  { key: "pickup", label: "After pickup", share: 0.5 },
  { key: "return", label: "Container return", share: 0.3 },
] as const;

export type CancelFault = "COMPANY" | "NOT_COMPANY";

export const CANCEL_REASONS: Record<CancelFault, { value: string; label: string }[]> = {
  COMPANY: [
    { value: "NO_SHOW", label: "Driver didn't show up" },
    { value: "ABANDONED", label: "Driver abandoned the load" },
    { value: "FRAUD", label: "Fraud" },
    { value: "OTHER_COMPANY", label: "Other company fault" },
  ],
  NOT_COMPANY: [
    { value: "FORWARDER", label: "Forwarder's problem" },
    { value: "DOCUMENTS", label: "Document problem" },
    { value: "NO_FAULT", label: "No one to blame" },
  ],
};

export interface CancelSplit {
  releasedShare: number;
  /** what the forwarder gets back, with its parts */
  toForwarder: number;
  forwarderParts: { label: string; amount: number }[];
  /** taken back from the company's wallet (company at fault) */
  takeBack: number;
  /** what the company keeps (not at fault) */
  companyKeeps: number;
  /** platform cut on the released part: returned when the company is at fault, kept otherwise */
  platformCut: number;
}

/**
 * The money when an admin cancels a load (spec, "When admin cancels a load on a trip").
 * Before the trip starts nothing has been released, so everything goes back whatever the reason.
 */
export function cancelSplit(load: FlowLoad, fees: { serviceFee: number; vat: number; platformCut: number }, fault: CancelFault): CancelSplit {
  const price = load.pricePerTruck;
  const releasedShare = PAYMENT_STAGES.reduce((sum, stage, index) => sum + (load.payments[index] === "RELEASED" ? stage.share : 0), 0);
  const serviceAndVat = price * fees.serviceFee * (1 + fees.vat);
  const released = price * releasedShare;
  const platformCut = released * fees.platformCut;
  const heldBase = price - released;
  const pct = (share: number) => `${Math.round(share * 100)}%`;
  if (fault === "COMPANY" || releasedShare === 0) {
    const parts = [{ label: `Base fee still in escrow (${pct(1 - releasedShare)})`, amount: heldBase }];
    if (released) parts.push({ label: `Base fee already released (${pct(releasedShare)})`, amount: released });
    parts.push({ label: "Service fee and VAT", amount: serviceAndVat });
    return { releasedShare, toForwarder: price + serviceAndVat, forwarderParts: parts, takeBack: released - platformCut, companyKeeps: 0, platformCut };
  }
  return {
    releasedShare,
    toForwarder: heldBase + serviceAndVat,
    forwarderParts: [
      { label: `Base fee still in escrow (${pct(1 - releasedShare)})`, amount: heldBase },
      { label: "Service fee and VAT", amount: serviceAndVat },
    ],
    takeBack: 0,
    companyKeeps: released - platformCut,
    platformCut,
  };
}
