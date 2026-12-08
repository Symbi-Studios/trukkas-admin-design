'use client';
import React from 'react';
import { Icon } from '../../assets/icons/Icon.jsx';
import { PhotoViewer } from './PhotoViewer.jsx';

/**
 * A wrapping row of square photo thumbnails. A click opens PhotoViewer on that photo,
 * and the viewer steps through every photo in this row.
 *  - photos: [{ url, caption, meta }]
 *  - size: thumbnail edge in px (default 96)
 *  - label: what the photos are, for screen readers ("Proof of delivery photos")
 */
export function PhotoThumbs({ photos = [], size = 96, label = 'Photos' }) {
  const [open, setOpen] = React.useState(null);
  const [failed, setFailed] = React.useState(() => new Set());
  if (!photos.length) return null;
  return (
    <>
      <ul className="tk-photo-thumbs" aria-label={label} style={{ '--tk-thumb': `${size}px` }}>
        {photos.map((photo, index) => (
          <li key={photo.url}>
            <button type="button" className="tk-photo-thumb" onClick={() => setOpen(index)} aria-label={`Open photo ${index + 1}${photo.caption ? `: ${photo.caption}` : ''}`} title={photo.caption || undefined}>
              {failed.has(photo.url) ? (
                <span className="tk-photo-thumb-broken"><Icon name="image-off" size={20} /></span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo.url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed((prev) => new Set(prev).add(photo.url))} />
              )}
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <PhotoViewer photos={photos} index={open} onIndexChange={setOpen} onClose={() => setOpen(null)} label={label} />}
    </>
  );
}
