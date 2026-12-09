'use client';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Banner, Button, Icon, TextField } from '../ds.js';
import { useNavigate } from '../router.js';
import { JOB_FLOW_DEFAULTS, JOB_FLOW_FIELDS, groupErrors, loadJobFlowSettings } from '../store/features/settings/jobFlowSettings.js';
import { SettingsCard, SettingsGrid, SettingsSectionHeader } from './settingsShared.jsx';
import './SettingsJobFlow.css';

// System Settings › Job Flow: the rules for multi-truck orders (bidding, driver assignment, forwarder confirmations,
// and how each load's price is released). Fees live on Finance › Platform Rates.

const STAGE_COLORS = { mobilizationPercent: 'var(--tk-blue)', pickupPercent: 'var(--tk-teal)', returnPercent: 'var(--tk-success)' };
const EXAMPLE_PRICE = 1_000_000;

function toDraft(values) {
  return Object.fromEntries(Object.entries(values).map(([group, fields]) => [group, Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, String(v)]))]));
}

function naira(value) {
  return '₦' + Math.round(value).toLocaleString('en-NG');
}

function duration(minutes) {
  const m = Number(minutes);
  if (!Number.isFinite(m) || m <= 0) return null;
  if (m < 60) return `${m} minutes`;
  const h = Math.floor(m / 60), rest = m % 60;
  return `${h} hour${h === 1 ? '' : 's'}${rest ? ` ${rest} min` : ''}`;
}

export function SettingsJobFlow() {
  const navigate = useNavigate();
  const canEdit = useSelector((state) => state.auth.admin?.role) === 'SUPER_ADMIN';
  const [saved] = useState(loadJobFlowSettings);
  const [draft, setDraft] = useState(() => (saved ? toDraft(saved) : null));
  const [notice, setNotice] = useState(null);

  if (!saved || !draft) return null;

  const set = (group, field) => (e) => { setNotice(null); setDraft((d) => ({ ...d, [group]: { ...d[group], [field]: e.target.value.replace(/[^\d]/g, '') } })); };
  const dirty = (group) => Object.keys(draft[group]).some((f) => draft[group][f] !== String(saved[group][f]));
  const isDefault = (group) => Object.keys(draft[group]).every((f) => draft[group][f] === String(JOB_FLOW_DEFAULTS[group][f]));

  function save(group) {
    if (Object.keys(groupErrors(group, draft[group])).length) return;
    setNotice(group);
  }

  function renderField(group, field, hint) {
    const spec = JOB_FLOW_FIELDS[field];
    const errors = groupErrors(group, draft[group]);
    return (
      <TextField
        label={spec.label}
        inputMode="numeric"
        value={draft[group][field]}
        onChange={set(group, field)}
        suffix={<span className="jf-unit">{spec.unit}</span>}
        error={errors[field]}
        hint={errors[field] ? undefined : hint}
        disabled={!canEdit}
      />
    );
  }

  /** The card's footer note: the unconnected-save message after Save, otherwise the spec's starting values */
  const note = (group, text) => (notice === group ? <span className="jf-unsaved"><Icon name="info" size={14} />Saving isn’t connected to the backend yet. These values stay on this page only.</span> : text);

  function renderSave(group) {
    const invalid = Object.keys(groupErrors(group, draft[group])).length > 0;
    return (
      <div className="jf-save">
        {dirty(group) && <Button size="sm" variant="ghost" onClick={() => setDraft((d) => ({ ...d, [group]: toDraft(saved)[group] }))}>Discard</Button>}
        <Button size="sm" variant={dirty(group) && !invalid ? 'primary' : 'outline'} disabled={!canEdit || !dirty(group) || invalid} onClick={() => save(group)}>Save</Button>
      </div>
    );
  }

  const b = draft.bidding, a = draft.assignment, p = draft.paymentStages;
  const stageKeys = Object.keys(JOB_FLOW_DEFAULTS.paymentStages);
  const stageErrors = groupErrors('paymentStages', p);
  const total = stageKeys.reduce((sum, k) => sum + (Number(p[k]) || 0), 0);

  return (
    <>
      <SettingsSectionHeader
        title="Job Flow"
        description="Rules for multi-truck orders: how companies bid, how fast they must assign drivers, how long forwarders have to confirm, and how each load's price is released. Changes apply to new orders; orders already running keep the rules they started with."
        actions={<Button variant="outline" icon="rotate-ccw" disabled={!canEdit || Object.keys(draft).every(isDefault)} onClick={() => setDraft(toDraft(JOB_FLOW_DEFAULTS))}>Reset to Default</Button>}
      />
      {!canEdit && <Banner tone="info" inline>Only Super Admins can change job-flow settings.</Banner>}

      <SettingsGrid>
        <SettingsCard title="Bidding" description="What a company can bid for, and how long an order stays open." note={note("bidding", "Starts at 2 trucks and 30 minutes.")} save={renderSave("bidding")}>
          <div className="jf-grid">
            {renderField("bidding", "minTrucksPerBid", "When fewer trucks are left, a company may bid for exactly what's left.")}
            {renderField("bidding", "biddingWindowMinutes", duration(b.biddingWindowMinutes) ? `Bidding closes ${duration(b.biddingWindowMinutes)} after the order opens, or earlier if the forwarder closes it.` : undefined)}
          </div>
        </SettingsCard>

        <SettingsCard title="Driver assignment" description="After a bid is accepted, the company must give every load a driver." note={note("assignment", "Starts at 30 minutes and 1 hour.")} save={renderSave("assignment")}>
          <div className="jf-grid">
            {renderField("assignment", "assignmentLimitMinutes", "Loads still without a driver then expire: their escrow is refunded and the trucks go back to the pool.")}
            {renderField("assignment", "companyCancelWindowMinutes", duration(a.companyCancelWindowMinutes) ? `A company can cancel an assigned load until its trip starts, or ${duration(a.companyCancelWindowMinutes)} after assigning, whichever is first. After that only an admin can.` : 'Set to 0 to let only admins cancel assigned loads.')}
          </div>
        </SettingsCard>

        <SettingsCard title="Forwarder confirmations" description="How long the forwarder has before the trip moves on by itself." note={note("confirmations", "Starts at 30 minutes and 12 hours.")} save={renderSave("confirmations")}>
          <div className="jf-grid">
            {renderField("confirmations", "photoConfirmMinutes", "The driver waits for the forwarder to confirm the pickup and offloading photos. If the timer runs out, the status moves on.")}
            {renderField("confirmations", "returnAutoConfirmHours", "If the forwarder doesn't confirm the container return, the system confirms it and releases the last payment.")}
          </div>
        </SettingsCard>

        <SettingsCard title="Payment stages" description="Each load is paid from its award's escrow in three stages. The platform cut is taken from each release." note={note('paymentStages', stageErrors.group ? null : 'Starts at 20 / 50 / 30.')} save={renderSave("paymentStages")}>
          <div className="jf-grid jf-grid-3">
            {renderField("paymentStages", "mobilizationPercent", "When the driver starts the trip")}
            {renderField("paymentStages", "pickupPercent", "When the container is picked up")}
            {renderField("paymentStages", "returnPercent", "When the container is returned")}
          </div>
          <div className="jf-split" aria-label={`Stages add up to ${total}%`}>
            <div className="jf-split-bar">
              {stageKeys.map((k) => <span key={k} style={{ flexGrow: Number(p[k]) || 0, background: STAGE_COLORS[k] }} />)}
              {total < 100 && <span className="jf-split-gap" style={{ flexGrow: 100 - total }} />}
            </div>
            {stageErrors.group ? (
              <p className="jf-split-error"><Icon name="circle-alert" size={14} />{stageErrors.group}</p>
            ) : (
              <p className="jf-split-example">
                On a {naira(EXAMPLE_PRICE)} load: {stageKeys.map((k) => naira((EXAMPLE_PRICE * Number(p[k])) / 100)).join(' · ')}, before the platform cut.
              </p>
            )}
          </div>
        </SettingsCard>

        <SettingsCard title="Fees" description="Service fee, VAT, platform cut, withdrawal fee and demurrage are set on Platform Rates, with every other rate.">
          <div className="jf-fees">
            <ul>
              <li><Icon name="badge-percent" size={15} />Service fee and VAT, paid by the forwarder on top of the base fee</li>
              <li><Icon name="scissors" size={15} />Platform cut, taken from each payment stage</li>
              <li><Icon name="wallet" size={15} />Withdrawal fee</li>
              <li><Icon name="hourglass" size={15} />Forwarder and driver demurrage: rate per day and grace period</li>
            </ul>
            <Button variant="outline" icon="sliders-horizontal" onClick={() => navigate('/rates')}>Open Platform Rates</Button>
          </div>
        </SettingsCard>
      </SettingsGrid>
    </>
  );
}
