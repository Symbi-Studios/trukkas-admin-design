import * as React from 'react';
import type { ViewerPhoto } from './PhotoViewer';
export interface PhotoThumbsProps {
  photos: ViewerPhoto[];
  /** thumbnail edge in px, default 96 */
  size?: number;
  /** what the photos are, for screen readers */
  label?: string;
}
export declare function PhotoThumbs(props: PhotoThumbsProps): JSX.Element | null;
