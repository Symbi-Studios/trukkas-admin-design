// Job-flow rules for multi-truck orders (job-flow spec, "Admin › Settings"). The backend has no endpoint for these
// yet; the backend and frontend developers will agree one. Until then a development build shows the spec's starting
// values so the screen can be worked on, saving is not connected, and a production build hides the tab.
// Fees (service fee, VAT, platform cut, withdrawal fee, demurrage) stay on Finance › Platform Rates.

export const JOB_FLOW_SETTINGS_ENABLED = process.env.NODE_ENV === 'development';

/** The spec's starting values. Times are minutes unless the field says otherwise. */
export const JOB_FLOW_DEFAULTS = {
  bidding: { minTrucksPerBid: 2, biddingWindowMinutes: 30 },
  assignment: { assignmentLimitMinutes: 30, companyCancelWindowMinutes: 60 },
  confirmations: { photoConfirmMinutes: 30, returnAutoConfirmHours: 12 },
  paymentStages: { mobilizationPercent: 20, pickupPercent: 50, returnPercent: 30 },
};

export const JOB_FLOW_FIELDS = {
  minTrucksPerBid: { label: 'Minimum trucks per bid', unit: 'trucks', min: 1, max: 100 },
  biddingWindowMinutes: { label: 'Bidding window', unit: 'min', min: 5, max: 10080 },
  assignmentLimitMinutes: { label: 'Driver assignment time limit', unit: 'min', min: 5, max: 1440 },
  companyCancelWindowMinutes: { label: 'Company cancel window', unit: 'min', min: 0, max: 1440 },
  photoConfirmMinutes: { label: 'Pickup and offloading photo confirmation', unit: 'min', min: 1, max: 1440 },
  returnAutoConfirmHours: { label: 'Container return auto-confirm', unit: 'hours', min: 1, max: 168 },
  mobilizationPercent: { label: 'Mobilization', unit: '%', min: 0, max: 100 },
  pickupPercent: { label: 'After pickup', unit: '%', min: 0, max: 100 },
  returnPercent: { label: 'Container return', unit: '%', min: 0, max: 100 },
};

/** An error message for one field's draft text, or null when it's a valid whole number in range */
export function fieldError(field, text) {
  const spec = JOB_FLOW_FIELDS[field];
  if (String(text).trim() === '') return 'Required';
  const value = Number(text);
  if (!Number.isInteger(value)) return 'Use a whole number';
  if (value < spec.min || value > spec.max) return `Between ${spec.min} and ${spec.max}`;
  return null;
}

/** Errors for a whole card, keyed by field, plus `group` for card-level rules */
export function groupErrors(group, draft) {
  const errors = {};
  for (const field of Object.keys(JOB_FLOW_DEFAULTS[group])) {
    const error = fieldError(field, draft[field]);
    if (error) errors[field] = error;
  }
  if (group === 'paymentStages' && !Object.keys(errors).length) {
    const total = Number(draft.mobilizationPercent) + Number(draft.pickupPercent) + Number(draft.returnPercent);
    if (total !== 100) errors.group = `The three stages add up to ${total}%. They must add up to 100%.`;
  }
  return errors;
}

/** The current settings, or null when there is nothing to show (production, until the endpoint exists) */
export function loadJobFlowSettings() {
  return JOB_FLOW_SETTINGS_ENABLED ? structuredClone(JOB_FLOW_DEFAULTS) : null;
}
