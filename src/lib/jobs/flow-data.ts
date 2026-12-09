import 'server-only';
import { cancelSplit } from '@/domain/jobFlow';
import type { FlowAward, FlowCompany, FlowLoad, FlowRefund, JobFlow, LoadStatusCode, PaymentStageState } from '@/types/jobFlow';

// The job page's awards, loads and refunds (job-flow spec). The backend has no endpoint for these yet; the backend
// and frontend developers will agree one. Until then a development build shows a sample 100-truck order so the
// screens can be worked on, and a production build shows nothing (the tabs stay hidden).
// Swap getJobFlow's body for the real API call; the screen only reads the JobFlow view model.

export async function getJobFlow(jobId: string): Promise<JobFlow | null> {
  if (!jobId || process.env.NODE_ENV !== 'development') return null;
  return sampleFlow(Date.now());
}

// ---------- sample order: 100 trucks, 78 covered by five live awards, one expired ----------

const FEES = { serviceFee: 0.1, vat: 0.075, platformCut: 0.1 };
const MIN = 60_000;

const DRIVERS = ['Emeka Adeyemi', 'Musa Ibrahim', 'Chinedu Obi', 'Sani Bello', 'Kunle Ade', 'Ibrahim Yakubu', 'Tunde Bakare', 'Femi Okoro', 'Yusuf Garba', 'Segun Alabi', 'Bala Usman', 'Obinna Eze', 'Ahmed Lawal', 'Dapo Ogun', 'Kelechi Nwosu'];
const PLACES = ['Ikorodu Rd, near Maryland', 'Mile 2, Oshodi–Apapa Expy', 'Lekki–Epe Expy, Awoyaya', 'Third Mainland Bridge', 'Apapa Wharf gate', 'Dangote Refinery gate', 'Ojota interchange', 'Costain roundabout', 'Ijora Causeway'];
const PREFIXES = ['LSD', 'KJA', 'APP', 'EKY', 'FST', 'LSR', 'AGL', 'MUS'];

function company(id: string, name: string): FlowCompany {
  return { id, name };
}

const SWIFT = company('co-swift', 'Swift Haulage Ltd');
const BAYO = company('co-bayo', 'Bayo Logistics');
const NORTH = company('co-north', 'Northline Transport');
const KANO = company('co-kano', 'Kano Freight');
const DELTA = company('co-delta', 'Delta Movers');
const OKAFOR = company('co-okafor', 'Okafor & Sons');

/** Status plan per award, in load-number order */
const PLAN: { award: string; co: FlowCompany; price: number; statuses: [LoadStatusCode, number][] }[] = [
  { award: 'aw-1', co: SWIFT, price: 1_000_000, statuses: [['COMPLETED', 10], ['IN_TRANSIT', 6], ['DEMURRAGE_IN_PROGRESS', 1], ['OFFLOADING', 2], ['CONTAINER_RETURNED', 1], ['CARGO_ARRIVED', 2], ['PICKUP_COMPLETED', 6], ['DRIVER_EN_ROUTE', 2]] },
  { award: 'aw-2', co: BAYO, price: 1_100_000, statuses: [['COMPLETED', 3], ['IN_TRANSIT', 6], ['DISPUTED', 1], ['CANCELLED', 1], ['OFFLOAD_COMPLETED', 2], ['PICKUP_COMPLETED', 5], ['DRIVER_ARRIVED', 2]] },
  { award: 'aw-3', co: NORTH, price: 1_200_000, statuses: [['DRIVER_EN_ROUTE', 6], ['DRIVER_ASSIGNED', 3], ['AWAITING_ASSIGNMENT', 6]] },
  { award: 'aw-4', co: KANO, price: 1_200_000, statuses: [['DRIVER_ASSIGNED', 10]] },
  { award: 'aw-5', co: DELTA, price: 1_000_000, statuses: [['DRIVER_EN_ROUTE', 1], ['PICKUP_COMPLETED', 2]] },
];

const RELEASED_AFTER: Partial<Record<LoadStatusCode, number>> = {
  DRIVER_EN_ROUTE: 1, DRIVER_ARRIVED: 1,
  PICKUP_COMPLETED: 2, IN_TRANSIT: 2, CARGO_ARRIVED: 2, DEMURRAGE_IN_PROGRESS: 2, OFFLOADING: 2, OFFLOAD_COMPLETED: 2, DISPUTED: 2,
  CONTAINER_RETURNED: 3, COMPLETED: 3,
};

function payments(status: LoadStatusCode): [PaymentStageState, PaymentStageState, PaymentStageState] {
  if (status === 'CANCELLED') return ['TAKEN_BACK', 'TAKEN_BACK', 'REFUNDED'];
  const released = RELEASED_AFTER[status] ?? 0;
  return [0, 1, 2].map((i) => (i < released ? 'RELEASED' : 'HELD')) as [PaymentStageState, PaymentStageState, PaymentStageState];
}

function iso(now: number, minutesAgo: number): string {
  return new Date(now - minutesAgo * MIN).toISOString();
}

function sampleFlow(now: number): JobFlow {
  const loads: FlowLoad[] = [];
  let number = 0;
  for (const plan of PLAN) {
    for (const [status, count] of plan.statuses) {
      for (let k = 0; k < count; k += 1) {
        number += 1;
        const n = number;
        const hasDriver = status !== 'AWAITING_ASSIGNMENT';
        const started = (RELEASED_AFTER[status] ?? 0) > 0 && status !== 'COMPLETED' && status !== 'CONTAINER_RETURNED';
        const released = RELEASED_AFTER[status] ?? 0;
        const stale = status === 'DEMURRAGE_IN_PROGRESS' || status === 'DISPUTED';
        const name = DRIVERS[(n * 7) % DRIVERS.length];
        loads.push({
          id: `load-${n}`,
          number: n,
          awardId: plan.award,
          company: plan.co,
          pricePerTruck: plan.price,
          status,
          driver: hasDriver ? { id: `drv-${n}`, name, phone: `+234 80${n % 10} ${String(214 + n).padStart(3, '0')} ${String(7700 + n * 13).slice(-4)}`, rating: 4 + ((n * 3) % 10) / 10, trips: 20 + ((n * 17) % 140) } : null,
          truck: hasDriver ? { id: `trk-${n}`, plate: `${PREFIXES[n % PREFIXES.length]} ${String(100 + ((n * 37) % 900))} ${String.fromCharCode(65 + (n % 26))}${String.fromCharCode(65 + ((n * 5) % 26))}`, type: '40 ft flatbed' } : null,
          containerNumber: `MSKU ${String(718000 + n * 131).slice(0, 3)} ${String(718000 + n * 131).slice(3)} ${n % 10}`,
          tripId: released > 0 || status === 'DRIVER_ASSIGNED' ? `trip-${n}` : null,
          location: started || status === 'CANCELLED' ? { label: PLACES[n % PLACES.length], at: iso(now, stale ? 190 : (n % 6) + 1), live: !stale } : status === 'COMPLETED' || status === 'CONTAINER_RETURNED' ? { label: 'Apapa Wharf', at: iso(now, 900 + n * 7), live: false } : null,
          estimatedDelivery: iso(now, -(240 + n * 3)),
          payments: payments(status),
          stageTimes: {
            assigned: hasDriver ? iso(now, 1500 - n) : undefined,
            enRoute: released >= 1 ? iso(now, 1460 - n) : undefined,
            arrived: released >= 1 && status !== 'DRIVER_EN_ROUTE' ? iso(now, 1380 - n) : undefined,
            pickedUp: released >= 2 ? iso(now, 1300 - n) : undefined,
            delivery: released >= 2 && !['PICKUP_COMPLETED'].includes(status) ? iso(now, 900 - n) : undefined,
            returned: released >= 3 ? iso(now, 400 - n) : undefined,
            completed: status === 'COMPLETED' ? iso(now, 380 - n) : undefined,
          },
          attention: status === 'DEMURRAGE_IN_PROGRESS' ? 'Late · day 1 of demurrage' : status === 'DISPUTED' ? 'Forwarder reported damaged seal' : status === 'AWAITING_ASSIGNMENT' ? 'Clock running' : null,
        });
      }
    }
  }

  const count = (award: string, pick: (l: FlowLoad) => boolean = () => true) => loads.filter((l) => l.awardId === award && pick(l)).length;
  const withDriver = (l: FlowLoad) => l.driver !== null && l.status !== 'CANCELLED';
  const awards: FlowAward[] = [
    { id: 'aw-1', company: SWIFT, counterBid: false, trucks: 30, driversAssigned: count('aw-1', withDriver), pricePerTruck: 1_000_000, acceptedAt: iso(now, 2900), assignBy: null, status: 'IN_PROGRESS', expiredLoads: 0 },
    { id: 'aw-2', company: BAYO, counterBid: true, trucks: 20, driversAssigned: count('aw-2', withDriver), pricePerTruck: 1_100_000, acceptedAt: iso(now, 2860), assignBy: null, status: 'IN_PROGRESS', expiredLoads: 0 },
    { id: 'aw-3', company: NORTH, counterBid: false, trucks: 15, driversAssigned: count('aw-3', withDriver), pricePerTruck: 1_200_000, acceptedAt: iso(now, 16), assignBy: new Date(now + 13.7 * MIN).toISOString(), status: 'ASSIGNING', expiredLoads: 0 },
    { id: 'aw-4', company: KANO, counterBid: false, trucks: 10, driversAssigned: count('aw-4', withDriver), pricePerTruck: 1_200_000, acceptedAt: iso(now, 95), assignBy: null, status: 'ASSIGNED', expiredLoads: 0 },
    { id: 'aw-5', company: DELTA, counterBid: false, trucks: 5, driversAssigned: count('aw-5', withDriver), pricePerTruck: 1_000_000, acceptedAt: iso(now, 1260), assignBy: null, status: 'PARTLY_EXPIRED', expiredLoads: 2 },
    { id: 'aw-6', company: OKAFOR, counterBid: false, trucks: 2, driversAssigned: 0, pricePerTruck: 1_000_000, acceptedAt: iso(now, 1340), assignBy: null, status: 'EXPIRED', expiredLoads: 2 },
  ];

  const perTruckPaid = (price: number) => price * (1 + FEES.serviceFee * (1 + FEES.vat));
  const cancelled = loads.find((l) => l.status === 'CANCELLED')!;
  // the cancelled load as it stood before the cancel: past pickup, 70% released
  const split = cancelSplit({ ...cancelled, payments: ['RELEASED', 'RELEASED', 'HELD'] }, FEES, 'COMPANY');
  const refunds: FlowRefund[] = [
    { id: 'rf-3', at: iso(now, 210), reason: 'LOAD_CANCELLED', detail: 'Company at fault · driver abandoned the load after pickup', award: { company: BAYO, pricePerTruck: 1_100_000 }, loadCount: 1, loads: [cancelled.number], toForwarder: split.toForwarder, fromCompany: split.takeBack, by: { name: 'Tolu Ojo', role: 'Ops admin' } },
    { id: 'rf-2', at: iso(now, 1230), reason: 'CLOCK_RAN_OUT', detail: '2 of 5 loads had no driver', award: { company: DELTA, pricePerTruck: 1_000_000 }, loadCount: 2, loads: [], toForwarder: 2 * perTruckPaid(1_000_000), fromCompany: 0, by: null },
    { id: 'rf-1', at: iso(now, 1310), reason: 'AWARD_EXPIRED', detail: 'No driver assigned in 30 minutes', award: { company: OKAFOR, pricePerTruck: 1_000_000 }, loadCount: 2, loads: [], toForwarder: 2 * perTruckPaid(1_000_000), fromCompany: 0, by: null },
  ];

  const heldAtAccept = awards.reduce((sum, a) => sum + a.trucks * perTruckPaid(a.pricePerTruck), 0);
  const releasedGross = loads.reduce((sum, l) => sum + l.payments.reduce((s, p, i) => s + (p === 'RELEASED' ? [0.2, 0.5, 0.3][i] * l.pricePerTruck : 0), 0), 0);
  const refunded = refunds.reduce((sum, r) => sum + r.toForwarder, 0);
  const takenBack = refunds.reduce((sum, r) => sum + r.fromCompany, 0);

  return {
    status: 'ASSIGNING',
    trucksOrdered: 100,
    biddingOpen: true,
    biddingClosesAt: new Date(now + 18.3 * MIN).toISOString(),
    jobPricePerTruck: 1_200_000,
    fees: FEES,
    awards,
    loads,
    refunds,
    money: {
      heldAtAccept,
      releasedToCompanies: releasedGross * (1 - FEES.platformCut),
      platformEarned: releasedGross * FEES.platformCut,
      refundedToForwarder: refunded,
      // what was refunded from already-released money came back from the company, not from escrow
      heldInEscrow: heldAtAccept - releasedGross - (refunded - takenBack - split.platformCut),
    },
    debts: [{ company: BAYO, amount: 213_000, note: `Already withdrawn when Load ${cancelled.number} was cancelled. Taken from its next earnings.` }],
  };
}
