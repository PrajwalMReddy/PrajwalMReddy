import React from 'react';

const icon = (paths) => () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {paths}
    </svg>
);

export const PreviousIcon = icon(<path d="m18 15-6-6-6 6" />);
export const NextIcon = icon(<path d="m6 9 6 6 6-6" />);
export const BackIcon = icon(<path d="m15 18-6-6 6-6" />);
export const MinusIcon = icon(<path d="M5 12h14" />);
export const PlusIcon = icon(<path d="M5 12h14M12 5v14" />);
export const FitIcon = icon(<path d="M3 5v14M21 5v14M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3" />);
export const FullScreenIcon = icon(<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />);
export const ExitFullScreenIcon = icon(<path d="M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5" />);
export const DownloadIcon = icon(<path d="M12 3v12M7 10l5 5 5-5M4 21h16" />);
export const UploadIcon = icon(<path d="M12 15V3M7 8l5-5 5 5M4 21h16" />);
export const RenameIcon = icon(<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />);
export const DeleteIcon = icon(<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6" />);
export const FileIcon = icon(<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6" />);
