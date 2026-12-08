import { formatDateTime, safeHttpsUrl } from '@/lib/jobs/detail-adapt';
import type { BackendTripPhotoSource, TripPhotoGroup, TripPhotoItem } from '@/types/tripPhotos';

// Photos the driver and the trucking company uploaded for one trip, grouped for the admin.
// Pure: backend shape in, screen shape out. Only https links are kept, each one once.

const DASH = '—';

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function sentence(code: string): string {
  const words = code.toLowerCase().split(/[_\s]+/).filter(Boolean).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function when(value: unknown): string | null {
  const shown = formatDateTime(value);
  return shown === DASH ? null : shown;
}

/** "Musa Adamu · Driver · 11 Jul 2026, 10:00", leaving out whatever is missing */
function byline(...parts: (string | null)[]): string | null {
  return parts.filter(Boolean).join(' · ') || null;
}

function proofOfDelivery(source: BackendTripPhotoSource): TripPhotoItem[] {
  const pod = source.pod;
  const url = safeHttpsUrl(pod?.photoUrl);
  if (!pod || !url) return [];
  const receiver = text(pod.receiverName);
  return [{
    url,
    caption: receiver ? `Received by ${receiver}` : 'Proof of delivery',
    meta: byline(text(pod.receiverPhone), when(pod.submittedAt) && `Submitted ${when(pod.submittedAt)}`),
  }];
}

function issuePhotos(source: BackendTripPhotoSource): TripPhotoItem[] {
  return (source.issues ?? []).flatMap((issue) => {
    if (!issue) return [];
    const type = text(issue.type);
    const description = text(issue.description);
    const caption = [type ? sentence(type) : null, description].filter(Boolean).join(': ') || 'Reported issue';
    const role = text(issue.reportedBy?.role);
    const meta = byline(text(issue.reportedBy?.name), role ? sentence(role) : null, when(issue.createdAt));
    return (issue.photoUrls ?? []).flatMap((raw) => {
      const url = safeHttpsUrl(raw);
      return url ? [{ url, caption, meta }] : [];
    });
  });
}

function unique(items: TripPhotoItem[], seen: Set<string>): TripPhotoItem[] {
  return items.filter((item) => (seen.has(item.url) ? false : (seen.add(item.url), true)));
}

/** Proof of delivery first, then photos attached to issue reports. Empty groups are left out. */
export function tripPhotoGroups(source: BackendTripPhotoSource): TripPhotoGroup[] {
  const seen = new Set<string>();
  const groups: TripPhotoGroup[] = [
    { key: 'pod', title: 'Proof of delivery', photos: unique(proofOfDelivery(source), seen) },
    { key: 'issues', title: 'Issue reports', photos: unique(issuePhotos(source), seen) },
  ];
  return groups.filter((group) => group.photos.length > 0);
}
