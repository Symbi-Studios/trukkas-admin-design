// Photos uploaded for one trip, as GET /admin/trips and /admin/trips/{id} send them,
// and as the admin screens show them (lib/trips/photos.ts adapts one to the other).

export interface BackendTripIssue {
  id?: string | null;
  type?: string | null;
  status?: string | null;
  description?: string | null;
  photoUrls?: string[] | null;
  reportedBy?: { name?: string | null; role?: string | null } | null;
  createdAt?: string | null;
  resolvedAt?: string | null;
}

/** Proof of delivery, in the shape GET /company/trips/{id} sends it. Not yet in the admin trip responses. */
export interface BackendTripPod {
  photoUrl?: string | null;
  receiverName?: string | null;
  receiverPhone?: string | null;
  submittedAt?: string | null;
}

export interface BackendTripPhotoSource {
  issues?: BackendTripIssue[] | null;
  pod?: BackendTripPod | null;
}

// ---------- what the screen gets ----------

export interface TripPhotoItem {
  url: string;
  /** what the photo shows, e.g. "Breakdown: hydraulic fault" */
  caption: string;
  /** who uploaded it and when, or null */
  meta: string | null;
}

export interface TripPhotoGroup {
  key: 'pod' | 'issues';
  title: string;
  photos: TripPhotoItem[];
}
