// The multi-truck job flow as the admin job page shows it: an order split into awards (one per accepted bid)
// and loads (one per truck). See the job-flow spec. The backend has no endpoint for this yet, so these are the
// screen's view models; the API contract is still to be agreed.

export type LoadStatusCode =
  | "AWAITING_ASSIGNMENT"
  | "DRIVER_ASSIGNED"
  | "DRIVER_EN_ROUTE"
  | "DRIVER_ARRIVED"
  | "PICKUP_COMPLETED"
  | "IN_TRANSIT"
  | "CARGO_ARRIVED"
  | "DEMURRAGE_IN_PROGRESS"
  | "OFFLOADING"
  | "OFFLOAD_COMPLETED"
  | "CONTAINER_RETURNED"
  | "COMPLETED"
  | "CANCELLED"
  | "DISPUTED"
  | "EXPIRED";

export type AwardStatusCode = "ASSIGNING" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "PARTLY_EXPIRED" | "EXPIRED" | "CANCELLED";

export type OrderStatusCode = "OPEN_FOR_BIDS" | "ASSIGNING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

/** One payment stage of a load: 20% mobilization, 50% after pickup, 30% container return */
export type PaymentStageState = "HELD" | "RELEASED" | "TAKEN_BACK" | "REFUNDED";

export interface FlowCompany {
  id: string;
  name: string;
}

export interface FlowAward {
  id: string;
  company: FlowCompany;
  /** true when the company countered instead of taking the job price */
  counterBid: boolean;
  trucks: number;
  driversAssigned: number;
  pricePerTruck: number;
  acceptedAt: string;
  /** ISO time the assignment clock ends; null once it has stopped */
  assignBy: string | null;
  status: AwardStatusCode;
  /** loads refunded because the clock ran out */
  expiredLoads: number;
}

export interface FlowLoad {
  id: string;
  /** stable number of this load on the order: "Load 37 of 100" */
  number: number;
  awardId: string;
  company: FlowCompany;
  pricePerTruck: number;
  status: LoadStatusCode;
  driver: { id: string; name: string; phone: string; rating: number | null; trips: number | null } | null;
  truck: { id: string; plate: string; type: string } | null;
  containerNumber: string | null;
  tripId: string | null;
  location: { label: string; at: string; live: boolean } | null;
  estimatedDelivery: string | null;
  /** the three stages in order: 20%, 50%, 30% */
  payments: [PaymentStageState, PaymentStageState, PaymentStageState];
  /** stage timestamps in trip order; null for stages not reached */
  stageTimes: Partial<Record<"assigned" | "enRoute" | "arrived" | "pickedUp" | "delivery" | "returned" | "completed", string>>;
  /** short line under the status, e.g. "Late · day 1 of demurrage" */
  attention: string | null;
}

export type RefundReason = "LOAD_CANCELLED" | "CLOCK_RAN_OUT" | "AWARD_EXPIRED" | "ORDER_CANCELLED";

export interface FlowRefund {
  id: string;
  at: string;
  reason: RefundReason;
  detail: string;
  award: { company: FlowCompany; pricePerTruck: number };
  /** how many loads this refund covers */
  loadCount: number;
  /** their load numbers; empty when the loads never got a driver or a number */
  loads: number[];
  toForwarder: number;
  /** taken back from the company's wallet; 0 when nothing was released */
  fromCompany: number;
  by: { name: string; role: string } | null;
}

export interface JobFlow {
  status: OrderStatusCode;
  trucksOrdered: number;
  biddingOpen: boolean;
  biddingClosesAt: string | null;
  jobPricePerTruck: number;
  /** fee settings that apply to this order (fractions, e.g. 0.1) */
  fees: { serviceFee: number; vat: number; platformCut: number };
  awards: FlowAward[];
  loads: FlowLoad[];
  refunds: FlowRefund[];
  money: { heldInEscrow: number; releasedToCompanies: number; refundedToForwarder: number; platformEarned: number; heldAtAccept: number };
  debts: { company: FlowCompany; amount: number; note: string }[];
}
