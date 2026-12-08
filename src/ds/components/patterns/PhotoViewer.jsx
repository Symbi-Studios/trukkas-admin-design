'use client';
import React from 'react';
import { Icon } from '../../assets/icons/Icon.jsx';
import { IconButton } from '../core/IconButton.jsx';
import { InlineAlerts } from '../feedback/AlertSlot.jsx';
import { useDialogFocus } from '../feedback/useDialogFocus.js';

/**
 * Full-screen photo viewer over a dark scrim. Mount it only while open.
 *  - photos: [{ url, caption, meta }]; index / onIndexChange: the photo shown
 *  - ← and → step through, Escape closes, a click on the backdrop closes
 * Opens above a SideDrawer or Modal, and Escape closes only the viewer.
 */
export function PhotoViewer({ photos = [], index = 0, onIndexChange, onClose, label = 'Photo viewer' }) {
  const panelRef = React.useRef(null);
  const [failed, setFailed] = React.useState(() => new Set());
  useDialogFocus(panelRef, { onClose });

  const count = photos.length;
  const current = Math.min(Math.max(0, index), Math.max(0, count - 1));
  const photo = photos[current] || null;
  const go = React.useCallback((step) => {
    if (count > 1) onIndexChange?.((current + step + count) % count);
  }, [count, current, onIndexChange]);

  React.useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'ArrowRight') { event.preventDefault(); go(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); go(-1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  if (!photo) return null;
  const broken = failed.has(photo.url);
  return (
    <InlineAlerts>
      <div className="tk-photo-viewer-scrim" role="presentation" onClick={onClose}>
        <div ref={panelRef} className="tk-photo-viewer" role="dialog" aria-modal="true" aria-label={label}>
          <header className="tk-photo-viewer-bar" onClick={(event) => event.stopPropagation()}>
            <span className="tk-photo-viewer-count">{count > 1 ? `${current + 1} of ${count}` : 'Photo'}</span>
            <span className="tk-photo-viewer-actions">
              <a className="tk-photo-viewer-link" href={photo.url} target="_blank" rel="noopener noreferrer" aria-label="Open the original in a new tab" title="Open original">
                <Icon name="external-link" size={17} />
              </a>
              <IconButton icon="x" label="Close photo" onClick={onClose} />
            </span>
          </header>

          <div className="tk-photo-viewer-stage">
            {count > 1 && (
              <button type="button" className="tk-photo-viewer-step prev" aria-label="Previous photo" onClick={(event) => { event.stopPropagation(); go(-1); }}>
                <Icon name="chevron-left" size={22} />
              </button>
            )}
            {broken ? (
              <div className="tk-photo-viewer-broken" onClick={(event) => event.stopPropagation()}>
                <Icon name="image-off" size={28} />
                <span>This photo couldn’t be loaded.</span>
                <a href={photo.url} target="_blank" rel="noopener noreferrer">Try the original link</a>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.url}
                src={photo.url}
                alt={photo.caption || `Photo ${current + 1}`}
                referrerPolicy="no-referrer"
                onClick={(event) => event.stopPropagation()}
                onError={() => setFailed((prev) => new Set(prev).add(photo.url))}
              />
            )}
            {count > 1 && (
              <button type="button" className="tk-photo-viewer-step next" aria-label="Next photo" onClick={(event) => { event.stopPropagation(); go(1); }}>
                <Icon name="chevron-right" size={22} />
              </button>
            )}
          </div>

          <footer className="tk-photo-viewer-caption" onClick={(event) => event.stopPropagation()}>
            {photo.caption && <strong>{photo.caption}</strong>}
            {photo.meta && <span>{photo.meta}</span>}
            {count > 1 && (
              <span className="tk-photo-viewer-strip" aria-label="All photos">
                {photos.map((item, i) => (
                  <button key={item.url} type="button" className={i === current ? 'active' : ''} aria-label={`Show photo ${i + 1}`} aria-current={i === current ? 'true' : undefined} onClick={() => onIndexChange?.(i)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.url} alt="" loading="lazy" referrerPolicy="no-referrer" />
                  </button>
                ))}
              </span>
            )}
          </footer>
        </div>
      </div>
    </InlineAlerts>
  );
}
