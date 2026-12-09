"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Badge,
  Banner,
  Button,
  Card,
  ChoiceCard,
  DataTable,
  DrawerFacts,
  DrawerSection,
  EmptyState,
  Icon,
  Modal,
  Pagination,
  SearchField,
  SectionCard,
  Select,
  SideDrawer,
  Textarea,
} from "../ds.js";
import {
  AWARD_STATUS,
  CANCEL_REASONS,
  LOAD_GROUPS,
  LOAD_STATUS,
  ON_THE_ROAD,
  ORDER_STATUS,
  PAYMENT_STAGES,
  REFUND_REASON,
  canAdminCancel,
  cancelSplit,
  loadGroup,
} from "@/domain/jobFlow";
import type { CancelFault, LoadGroupKey } from "@/domain/jobFlow";
import type { FlowAward, FlowLoad, FlowRefund, JobFlow } from "@/types/jobFlow";
import "./JobOrderView.css";

// The multi-truck parts of the job page (job-flow spec): coverage, awards, loads and refunds.
// Data comes from getJobFlow (src/lib/jobs/flow-data.ts); the backend endpoint is still to be agreed.

const DASH = "—";
const PAGE_SIZE = 10;
const STALE_MINUTES = 15;
/** The coverage bar reads left to right from done to not started */
const BAR_ORDER: LoadGroupKey[] = ["completed", "delivering", "pickedUp", "onTheWay", "waiting", "needsDriver", "disputed", "cancelled"];

type Notify = (tone: "success" | "danger" | "info" | "warning", title: string) => void;

function naira(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return DASH;
  return "₦" + Math.round(value).toLocaleString("en-NG");
}

const DATE_FMT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Lagos" });

function when(isoTime: string | null | undefined): string {
  if (!isoTime) return DASH;
  const date = new Date(isoTime);
  return Number.isNaN(date.getTime()) ? DASH : DATE_FMT.format(date);
}

/** The current time, ticking. Null during the server render so server and browser output match. */
function useNow(stepMs: number): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), stepMs);
    return () => window.clearInterval(timer);
  }, [stepMs]);
  return now;
}

function countdown(isoTime: string | null, now: number | null): string | null {
  if (!isoTime || now === null) return null;
  const left = Math.max(0, Math.floor((new Date(isoTime).getTime() - now) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

function ago(isoTime: string, now: number | null): { text: string; stale: boolean } {
  if (now === null) return { text: when(isoTime), stale: false };
  const minutes = Math.max(0, Math.round((now - new Date(isoTime).getTime()) / 60000));
  const text = minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} h ago` : when(isoTime);
  return { text, stale: minutes > STALE_MINUTES };
}

function TabHeading({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <header className="jd-tab-heading ov-tab-heading">
      <div><h2>{title}</h2><p>{description}</p></div>
      {action}
    </header>
  );
}

// ---------- coverage, above the tabs ----------

export function groupCounts(flow: JobFlow): Record<LoadGroupKey, number> {
  const counts = Object.fromEntries(LOAD_GROUPS.map((g) => [g.key, 0])) as Record<LoadGroupKey, number>;
  for (const load of flow.loads) {
    const group = loadGroup(load.status);
    if (group) counts[group] += 1;
  }
  return counts;
}

export function OrderCoverage({ flow, onPick }: { flow: JobFlow; onPick: (group: LoadGroupKey | "all") => void }) {
  const now = useNow(1000);
  const counts = groupCounts(flow);
  const covered = flow.loads.length;
  const uncovered = Math.max(0, flow.trucksOrdered - covered);
  const onRoad = flow.loads.filter((l) => ON_THE_ROAD.includes(l.status)).length;
  const order = ORDER_STATUS[flow.status];
  const closesIn = flow.biddingOpen ? countdown(flow.biddingClosesAt, now) : null;
  const segments = BAR_ORDER.map((key) => LOAD_GROUPS.find((g) => g.key === key)!).filter((g) => counts[g.key] > 0);

  return (
    <section className="ov-coverage" aria-label="Order coverage">
      <div className="ov-coverage-main">
        <div className="ov-coverage-head">
          <div className="ov-coverage-figure">
            <strong>{covered}<small> / {flow.trucksOrdered}</small></strong>
            <span>trucks covered</span>
          </div>
          <div className="ov-coverage-status">
            <Badge tone={order.tone} dot>{order.label}</Badge>
            {flow.biddingOpen && <Badge tone="purple">{`Bidding open · ${uncovered} truck${uncovered === 1 ? "" : "s"}`}</Badge>}
            <span className="ov-coverage-note">
              {counts.completed} completed · {onRoad} on the road{closesIn ? ` · bidding closes in ${closesIn}` : ""}
            </span>
          </div>
        </div>
        <div className="ov-bar" role="img" aria-label={`${covered} of ${flow.trucksOrdered} trucks covered`}>
          {segments.map((g) => (
            <button key={g.key} type="button" style={{ flexGrow: counts[g.key], background: g.color }} title={`${g.label}: ${counts[g.key]}`} onClick={() => onPick(g.key)} />
          ))}
          {uncovered > 0 && <span className="ov-bar-uncovered" style={{ flexGrow: uncovered }} title={`Uncovered: ${uncovered}`} />}
        </div>
        <ul className="ov-legend">
          {segments.map((g) => (
            <li key={g.key}><button type="button" onClick={() => onPick(g.key)}><i style={{ background: g.color }} />{g.label}<b>{counts[g.key]}</b></button></li>
          ))}
          {uncovered > 0 && <li><span><i className="ov-bar-uncovered" />Uncovered<b>{uncovered}</b></span></li>}
        </ul>
      </div>
      <dl className="ov-money">
        <div><dt>Held in escrow</dt><dd>{naira(flow.money.heldInEscrow)}</dd></div>
        <div><dt>Released to companies</dt><dd>{naira(flow.money.releasedToCompanies)}</dd></div>
        <div><dt>Refunded to forwarder</dt><dd>{naira(flow.money.refundedToForwarder)}</dd></div>
        <div><dt>Platform cut earned</dt><dd>{naira(flow.money.platformEarned)}</dd></div>
      </dl>
    </section>
  );
}

/** Warns while an award's assignment clock is running */
export function AssignmentClockBanner({ flow, onView }: { flow: JobFlow; onView: () => void }) {
  const now = useNow(1000);
  const award = flow.awards.find((a) => a.status === "ASSIGNING" && a.assignBy);
  if (!award) return null;
  const missing = award.trucks - award.driversAssigned;
  const refund = missing * award.pricePerTruck * (1 + flow.fees.serviceFee * (1 + flow.fees.vat));
  const left = countdown(award.assignBy, now);
  return (
    <Banner tone="warning" icon="timer" inline title={`${award.company.name} has ${left ?? "a few minutes"} left to assign ${missing} more driver${missing === 1 ? "" : "s"}.`} action={<Button size="sm" variant="outline" onClick={onView}>View award</Button>}>
      If the clock runs out, those {missing} loads expire and {naira(refund)} goes back to the forwarder.
    </Banner>
  );
}

// ---------- awards ----------

export function AwardsTab({ flow, onOpenCompany }: { flow: JobFlow; onOpenCompany: (companyId: string) => void }) {
  const now = useNow(1000);
  const awarded = flow.awards.reduce((sum, a) => sum + a.trucks, 0);
  const returned = flow.awards.reduce((sum, a) => sum + a.expiredLoads, 0);
  const columns = [
    { key: "company", header: "Company", render: (a: FlowAward) => (
      <span className="ov-co"><Avatar name={a.company.name} size={32} square /><span><strong>{a.company.name}</strong><small>{a.counterBid ? "Counter bid" : "Bid at job price"}</small></span></span>
    ) },
    { key: "trucks", header: "Trucks", align: "right" as const, render: (a: FlowAward) => <span className="tk-cell-strong">{a.trucks}</span> },
    { key: "drivers", header: "Drivers assigned", render: (a: FlowAward) => (
      <span className="ov-assigned">
        <span className="ov-assigned-track"><span style={{ width: `${(a.driversAssigned / a.trucks) * 100}%` }} data-tone={a.status === "ASSIGNING" ? "warning" : undefined} /></span>
        <b>{a.driversAssigned} / {a.trucks}</b>
      </span>
    ) },
    { key: "price", header: "Price / truck", align: "right" as const, render: (a: FlowAward) => <span className="tk-cell-strong">{naira(a.pricePerTruck)}</span> },
    { key: "value", header: "Award value", align: "right" as const, render: (a: FlowAward) => <span className="ov-nowrap">{naira(a.pricePerTruck * a.trucks)}</span> },
    { key: "accepted", header: "Accepted", render: (a: FlowAward) => <span className="tk-meta ov-nowrap">{when(a.acceptedAt)}</span> },
    { key: "clock", header: "Clock", render: (a: FlowAward) => {
      const left = countdown(a.assignBy, now);
      if (a.status === "ASSIGNING" && a.assignBy) return <span className="ov-clock"><Icon name="timer" size={14} />{left ?? DASH}</span>;
      return <span className="tk-meta ov-nowrap">{a.status === "PARTLY_EXPIRED" || a.status === "EXPIRED" ? "Ran out" : "Stopped"}</span>;
    } },
    { key: "state", header: "State", render: (a: FlowAward) => (
      <span className="ov-stack">
        <Badge tone={AWARD_STATUS[a.status].tone} dot>{AWARD_STATUS[a.status].label}</Badge>
        {a.status === "PARTLY_EXPIRED" && <small>{a.expiredLoads} loads refunded</small>}
        {a.status === "EXPIRED" && <small>All refunded · may bid again</small>}
      </span>
    ) },
    { key: "go", header: "", render: () => <Icon name="chevron-right" size={16} /> },
  ];
  return (
    <section className="jd-tab-stack">
      <TabHeading title="Awards" description={`${awarded} trucks awarded across ${flow.awards.length} companies${returned ? ` · ${returned} returned to the pool` : ""}. Open one to see its loads.`} />
      <Card>
        {flow.awards.length ? (
          <DataTable columns={columns} rows={flow.awards} rowKey={(a: FlowAward) => a.id} onRowClick={(a: FlowAward) => onOpenCompany(a.company.id)} />
        ) : (
          <EmptyState icon="gavel" title="No accepted bids yet" description="Each bid the forwarder accepts becomes an award with its own trucks, escrow and assignment clock." />
        )}
      </Card>
    </section>
  );
}

// ---------- loads ----------

function PaymentPips({ load }: { load: FlowLoad }) {
  return (
    <span className="ov-pips" aria-label={PAYMENT_STAGES.map((s, i) => `${s.label}: ${load.payments[i].toLowerCase()}`).join(", ")}>
      {PAYMENT_STAGES.map((stage, i) => <span key={stage.key} style={{ flexGrow: stage.share * 10 }} data-state={load.payments[i]} />)}
    </span>
  );
}

interface LoadsTabProps {
  flow: JobFlow;
  jobNumber: string;
  group: LoadGroupKey | "all";
  companyId: string;
  onGroup: (group: LoadGroupKey | "all") => void;
  onCompany: (companyId: string) => void;
  onOpenTrip: (tripId: string) => void;
  notify: Notify;
  canCancel: boolean;
}

export function LoadsTab({ flow, jobNumber, group, companyId, onGroup, onCompany, onOpenTrip, notify, canCancel }: LoadsTabProps) {
  const now = useNow(30000);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  const companies = useMemo(() => [...new Map(flow.awards.map((a) => [a.company.id, a.company])).values()], [flow.awards]);
  const byCompany = companyId ? flow.loads.filter((l) => l.company.id === companyId) : flow.loads;
  const counts = Object.fromEntries(LOAD_GROUPS.map((g) => [g.key, byCompany.filter((l) => loadGroup(l.status) === g.key).length])) as Record<LoadGroupKey, number>;

  const q = query.trim().toLowerCase().replace(/^(load|l)\s*/, "");
  const rows = byCompany.filter((load) => {
    if (group !== "all" && loadGroup(load.status) !== group) return false;
    if (!q) return true;
    if (/^\d+$/.test(q)) return String(load.number) === q || (load.truck?.plate.replace(/\s/g, "").toLowerCase().includes(q) ?? false);
    const hay = [load.driver?.name, load.driver?.phone, load.truck?.plate, load.containerNumber, load.company.name].filter(Boolean).join(" ").toLowerCase();
    return hay.includes(q) || hay.replace(/\s/g, "").includes(q.replace(/\s/g, ""));
  });
  // an exact load number goes first, ahead of plates that contain the same digits
  if (/^\d+$/.test(q)) rows.sort((x, y) => Number(String(y.number) === q) - Number(String(x.number) === q));
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const paged = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const open = flow.loads.find((l) => l.id === openId) ?? null;

  useEffect(() => setPage(1), [query, group, companyId]);

  const columns = [
    { key: "load", header: "Load", render: (l: FlowLoad) => <span className="ov-stack"><strong className="ov-load-no">L{l.number}</strong><small>{l.number} of {flow.trucksOrdered}</small></span> },
    { key: "company", header: "Company", render: (l: FlowLoad) => <span className="ov-co ov-co-sm"><Avatar name={l.company.name} size={26} square /><span>{l.company.name}</span></span> },
    { key: "driver", header: "Driver and truck", render: (l: FlowLoad) => l.driver ? (
      <span className="ov-co ov-co-sm"><Avatar name={l.driver.name} size={28} /><span><strong>{l.driver.name}</strong><small className="ov-plate">{l.truck?.plate ?? DASH}</small></span></span>
    ) : <Badge tone="warning">No driver yet</Badge> },
    { key: "status", header: "Status", render: (l: FlowLoad) => (
      <span className="ov-stack"><Badge tone={LOAD_STATUS[l.status].tone} dot>{LOAD_STATUS[l.status].label}</Badge>{l.attention && <small className="ov-attention">{l.attention}</small>}</span>
    ) },
    { key: "pay", header: "Payments", render: (l: FlowLoad) => <PaymentPips load={l} /> },
    { key: "where", header: "Last known location", render: (l: FlowLoad) => {
      if (!l.location) return <span className="tk-meta">{DASH}</span>;
      const age = ago(l.location.at, now);
      return <span className="ov-stack"><strong>{l.location.label}</strong><small className={age.stale && l.location.live === false && ON_THE_ROAD.includes(l.status) ? "ov-stale" : undefined}>{l.location.live && !age.stale ? `Live · ${age.text}` : age.text}</small></span>;
    } },
    { key: "go", header: "", render: () => <Icon name="chevron-right" size={16} /> },
  ];

  const chips: { key: LoadGroupKey | "all"; label: string; count: number; color?: string }[] = [
    { key: "all", label: "All", count: byCompany.length },
    ...LOAD_GROUPS.filter((g) => counts[g.key] > 0 || g.key === group).map((g) => ({ key: g.key as LoadGroupKey, label: g.label, count: counts[g.key], color: g.color })),
  ];

  return (
    <section className="jd-tab-stack">
      <TabHeading title="Loads" description={`One row per truck. Search by load number, plate, driver or phone to find any truck on the order.`} />
      <Card className="ov-loads-card">
        <div className="ov-toolbar">
          <SearchField variant="panel" placeholder="Load number, plate, driver or phone" value={query} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)} aria-label="Search loads" />
          <Select
            aria-label="Company"
            value={companyId}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onCompany(e.target.value)}
            options={[{ value: "", label: "All companies" }, ...companies.map((c) => ({ value: c.id, label: c.name }))]}
          />
        </div>
        <div className="ov-chips" role="group" aria-label="Filter by status">
          {chips.map((chip) => (
            <button key={chip.key} type="button" className="ov-chip" aria-pressed={group === chip.key} onClick={() => onGroup(chip.key)}>
              {chip.color && <i style={{ background: chip.color }} />}{chip.label}<b>{chip.count}</b>
            </button>
          ))}
        </div>
        {rows.length ? (
          <>
            <DataTable columns={columns} rows={paged} rowKey={(l: FlowLoad) => l.id} onRowClick={(l: FlowLoad) => setOpenId(l.id)} />
            <Pagination page={safePage} pageCount={pageCount} pageSize={PAGE_SIZE} total={rows.length} onPage={setPage} />
          </>
        ) : (
          <EmptyState icon="search" title={query ? `No load matches “${query}”` : "No loads in this status"} description="Loads appear here once a company wins trucks on this order." action={query || group !== "all" || companyId ? <Button size="sm" variant="outline" onClick={() => { setQuery(""); onGroup("all"); onCompany(""); }}>Clear filters</Button> : undefined} />
        )}
      </Card>
      {open && <LoadDrawer flow={flow} load={open} jobNumber={jobNumber} onClose={() => setOpenId(null)} onOpenTrip={onOpenTrip} notify={notify} canCancel={canCancel} />}
    </section>
  );
}

const STEPS = [
  { key: "assigned", label: "Assigned" },
  { key: "enRoute", label: "On the way" },
  { key: "arrived", label: "At pickup" },
  { key: "pickedUp", label: "Picked up" },
  { key: "delivery", label: "Delivery" },
  { key: "returned", label: "Returned" },
  { key: "completed", label: "Completed" },
] as const;

function LoadDrawer({ flow, load, jobNumber, onClose, onOpenTrip, notify, canCancel }: { flow: JobFlow; load: FlowLoad; jobNumber: string; onClose: () => void; onOpenTrip: (tripId: string) => void; notify: Notify; canCancel: boolean }) {
  const now = useNow(30000);
  const [cancelOpen, setCancelOpen] = useState(false);
  const award = flow.awards.find((a) => a.id === load.awardId);
  const status = LOAD_STATUS[load.status];
  const reached = STEPS.filter((s) => load.stageTimes[s.key]).length;
  const age = load.location ? ago(load.location.at, now) : null;
  const net = 1 - flow.fees.platformCut;
  const paidByForwarder = load.pricePerTruck * (1 + flow.fees.serviceFee * (1 + flow.fees.vat));
  const releasedNet = PAYMENT_STAGES.reduce((sum, s, i) => sum + (load.payments[i] === "RELEASED" ? s.share * load.pricePerTruck * net : 0), 0);
  const stageLabel = { HELD: "In escrow", RELEASED: "Released", TAKEN_BACK: "Taken back", REFUNDED: "Refunded" } as const;
  const stageTone = { HELD: "neutral", RELEASED: "success", TAKEN_BACK: "danger", REFUNDED: "warning" } as const;

  return (
    <SideDrawer
      label={`Load ${load.number}`}
      headerActions={null}
      width={600}
      onClose={onClose}
      eyebrow={`${jobNumber} · Load`}
      title={<h2 className="tk-title ov-drawer-title">Load {load.number} <span>of {flow.trucksOrdered}</span></h2>}
      meta={<><Badge tone={status.tone} dot>{status.label}</Badge><span className="tk-meta">{load.company.name} · {naira(load.pricePerTruck)} per truck{award ? ` · accepted ${when(award.acceptedAt)}` : ""}</span></>}
      footer={
        <div className="ov-drawer-actions">
          {load.tripId && <Button variant="outline" icon="route" onClick={() => onOpenTrip(load.tripId!)}>Open trip</Button>}
          <Button variant="outline" icon="repeat" disabled={!canCancel || !load.driver || !canAdminCancel(load)} onClick={() => notify("info", "Reassigning a load isn't connected to the backend yet.")}>Reassign driver</Button>
          <Button variant="danger" icon="ban" disabled={!canCancel || !canAdminCancel(load)} onClick={() => setCancelOpen(true)}>Cancel load</Button>
        </div>
      }
    >
      <DrawerSection title="Trip progress">
        <ol className="ov-steps" style={{ ["--ov-fill" as string]: `${(Math.max(0, reached - 1) / (STEPS.length - 1)) * 100}%` }}>
          {STEPS.map((step, i) => {
            const at = load.stageTimes[step.key];
            const state = i < reached - 1 || (at && i === STEPS.length - 1) ? "done" : i === reached - 1 ? "current" : "pending";
            return <li key={step.key} data-state={at ? state : "pending"}><span /><strong>{step.label}</strong><small>{at ? when(at) : DASH}</small></li>;
          })}
        </ol>
        {load.attention && <Banner tone={load.status === "DISPUTED" ? "danger" : "warning"} inline title={load.attention} />}
      </DrawerSection>

      <DrawerSection title="Where it is">
        <div className="ov-where">
          <Icon name="map-pin" size={18} />
          <span><strong>{load.location?.label ?? "No location yet"}</strong><small className={age?.stale && ON_THE_ROAD.includes(load.status) ? "ov-stale" : undefined}>{age ? (load.location?.live && !age.stale ? `Live · updated ${age.text}` : `Last update ${age.text}`) : "Shows once the driver starts the trip"}</small></span>
        </div>
      </DrawerSection>

      <DrawerSection title="Driver and truck">
        <DrawerFacts items={[
          { label: "Driver", value: load.driver?.name ?? "Not assigned", sub: load.driver?.rating ? `★ ${load.driver.rating.toFixed(1)} · ${load.driver.trips ?? DASH} trips` : undefined },
          { label: "Phone", value: load.driver?.phone ?? DASH },
          { label: "Truck", value: load.truck?.plate ?? DASH, sub: load.truck?.type },
          { label: "Container", value: load.containerNumber ?? DASH },
          { label: "Company", value: load.company.name },
          { label: "Estimated delivery", value: when(load.estimatedDelivery) },
        ]} />
      </DrawerSection>

      <DrawerSection title="This load's money">
        <table className="ov-pay">
          <thead><tr><th>Stage</th><th>Share</th><th>To company, after cut</th><th>State</th></tr></thead>
          <tbody>
            {PAYMENT_STAGES.map((stage, i) => (
              <tr key={stage.key}>
                <td>{stage.label}</td><td>{Math.round(stage.share * 100)}%</td>
                <td className="tk-cell-strong">{naira(stage.share * load.pricePerTruck * net)}</td>
                <td><Badge tone={stageTone[load.payments[i]]}>{stageLabel[load.payments[i]]}</Badge></td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={2}>Forwarder paid {naira(paidByForwarder)}</td><td>{naira(releasedNet)} released</td><td /></tr></tfoot>
        </table>
      </DrawerSection>

      {cancelOpen && <CancelLoadDialog flow={flow} load={load} jobNumber={jobNumber} onClose={() => setCancelOpen(false)} notify={notify} />}
    </SideDrawer>
  );
}

function CancelLoadDialog({ flow, load, jobNumber, onClose, notify }: { flow: JobFlow; load: FlowLoad; jobNumber: string; onClose: () => void; notify: Notify }) {
  const [fault, setFault] = useState<CancelFault | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const split = fault ? cancelSplit(load, flow.fees, fault) : null;
  const started = load.payments.some((p) => p === "RELEASED");
  const stage = load.payments[1] === "RELEASED" ? "after pickup" : started ? "before pickup" : "before the trip started";
  const ready = Boolean(fault && reason && note.trim());

  return (
    <Modal
      open
      width={640}
      onClose={onClose}
      title={`Cancel Load ${load.number} of ${jobNumber}?`}
      description={started ? `This load is on a trip, ${stage}. Reassign it to another ${load.company.name} driver first if you can.` : "Nothing has been released yet, so the forwarder gets this load's whole escrow back whatever the reason."}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Keep load</Button>
          <Button variant="danger" icon="ban" disabled={!ready} onClick={() => { notify("info", "Cancelling a load isn't connected to the backend yet."); onClose(); }}>Cancel load</Button>
        </>
      }
    >
      <div className="ov-cancel">
        <fieldset className="ov-field">
          <legend>Who is at fault? <em>*</em></legend>
          <div className="ov-choices">
            <ChoiceCard selected={fault === "COMPANY"} icon="user-x" title="The company or its driver" description="No-show, abandoned load, fraud" onSelect={() => { setFault("COMPANY"); setReason(""); }} />
            <ChoiceCard selected={fault === "NOT_COMPANY"} icon="shield-check" title="Not the company" description="Forwarder's problem, documents, no one to blame" onSelect={() => { setFault("NOT_COMPANY"); setReason(""); }} />
          </div>
        </fieldset>
        <Select label={<>Reason <em className="ov-req">*</em></>} value={reason} placeholder={fault ? "Choose a reason" : "Pick who is at fault first"} disabled={!fault} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setReason(e.target.value)} options={fault ? CANCEL_REASONS[fault] : []} />
        <Textarea label={<>Note <em className="ov-req">*</em></>} hint="Saved on the load with your name, for later review." value={note} maxLength={500} rows={3} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNote(e.target.value)} />
        <div className="ov-field">
          <span className="ov-field-label">What happens to the money</span>
          {split ? (
            <div className="ov-split">
              <div data-side="forwarder">
                <h4>Forwarder gets back <b>{naira(split.toForwarder)}</b></h4>
                {split.forwarderParts.map((part) => <p key={part.label}><span>{part.label}</span><b>{naira(part.amount)}</b></p>)}
              </div>
              <div data-side="company">
                {fault === "COMPANY" ? (
                  <>
                    <h4>Company <b className="ov-neg">{split.takeBack ? `−${naira(split.takeBack)}` : naira(0)}</b></h4>
                    <p><span>Taken back from its wallet</span><b>{naira(split.takeBack)}</b></p>
                    <small>Any part already withdrawn becomes a debt, taken from its next earnings. {split.platformCut ? `The platform also returns its ${naira(split.platformCut)} cut.` : ""}</small>
                  </>
                ) : (
                  <>
                    <h4>Company keeps <b>{naira(split.companyKeeps)}</b></h4>
                    <p><span>Released so far, after cut</span><b>{naira(split.companyKeeps)}</b></p>
                    <small>{split.platformCut ? `The platform keeps its ${naira(split.platformCut)} cut on the released part.` : "Nothing was released."} Service fee and VAT go back to the forwarder in full.</small>
                  </>
                )}
              </div>
            </div>
          ) : (
            <p className="ov-split-empty">Pick who is at fault to see the refund.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ---------- refunds ----------

export function RefundsTab({ flow }: { flow: JobFlow }) {
  const total = flow.refunds.reduce((sum, r) => sum + r.toForwarder, 0);
  const columns = [
    { key: "at", header: "Date", render: (r: FlowRefund) => <span className="tk-meta ov-nowrap">{when(r.at)}</span> },
    { key: "why", header: "Why", render: (r: FlowRefund) => <span className="ov-stack"><Badge tone={REFUND_REASON[r.reason].tone}>{REFUND_REASON[r.reason].label}</Badge><small>{r.detail}</small></span> },
    { key: "award", header: "Award", render: (r: FlowRefund) => <span className="ov-co ov-co-sm"><Avatar name={r.award.company.name} size={28} square /><span><strong>{r.award.company.name}</strong><small>{naira(r.award.pricePerTruck)} / truck</small></span></span> },
    { key: "loads", header: "Loads", render: (r: FlowRefund) => <span className="ov-nowrap">{r.loads.length ? r.loads.map((n) => `L${n}`).join(", ") : `${r.loadCount} load${r.loadCount === 1 ? "" : "s"}`}</span> },
    { key: "fw", header: "To forwarder", align: "right" as const, render: (r: FlowRefund) => <span className="tk-cell-strong">{naira(r.toForwarder)}</span> },
    { key: "co", header: "From company", align: "right" as const, render: (r: FlowRefund) => r.fromCompany ? <span className="ov-neg">−{naira(r.fromCompany)}</span> : <span className="tk-meta">{DASH}</span> },
    { key: "by", header: "By", render: (r: FlowRefund) => r.by ? <span className="ov-stack"><strong>{r.by.name}</strong><small>{r.by.role}</small></span> : <span className="tk-meta">System</span> },
  ];
  const m = flow.money;
  return (
    <section className="jd-tab-stack">
      <TabHeading title="Refunds" description={`${flow.refunds.length} refund${flow.refunds.length === 1 ? "" : "s"} · ${naira(total)} back to the forwarder.`} />
      <div className="ov-refund-cards">
        <SectionCard title="Escrow on this order" icon="lock">
          <dl className="ov-mini">
            <div><dt>Held when bids were accepted</dt><dd>{naira(m.heldAtAccept)}</dd></div>
            <div><dt>Released to companies</dt><dd>{naira(m.releasedToCompanies)}</dd></div>
            <div><dt>Platform cut earned</dt><dd>{naira(m.platformEarned)}</dd></div>
            <div><dt>Refunded to forwarder</dt><dd>{naira(m.refundedToForwarder)}</dd></div>
            <div><dt>Still in escrow</dt><dd>{naira(m.heldInEscrow)}</dd></div>
          </dl>
        </SectionCard>
        <SectionCard title="Owed to the platform" icon="receipt">
          {flow.debts.length ? (
            <dl className="ov-mini">
              {flow.debts.map((d) => <div key={d.company.id}><dt>{d.company.name}<small>{d.note}</small></dt><dd className="ov-neg">{naira(d.amount)}</dd></div>)}
            </dl>
          ) : <p className="tk-meta">No company owes money on this order.</p>}
        </SectionCard>
      </div>
      <SectionCard title="Refunds">
        {flow.refunds.length ? (
          <DataTable columns={columns} rows={flow.refunds} rowKey={(r: FlowRefund) => r.id} />
        ) : (
          <EmptyState icon="undo-2" title="No refunds on this order" description="Expired awards, cancelled loads and cancelled orders show here with the amount returned." />
        )}
      </SectionCard>
    </section>
  );
}
