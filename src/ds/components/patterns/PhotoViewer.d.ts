import * as React from 'react';
export interface ViewerPhoto {
  url: string;
  caption?: string | null;
  meta?: string | null;
}
export interface PhotoViewerProps {
  photos: ViewerPhoto[];
  index: number;
  onIndexChange?: (index: number) => void;
  onClose: () => void;
  label?: string;
}
export declare function PhotoViewer(props: PhotoViewerProps): JSX.Element | null;
