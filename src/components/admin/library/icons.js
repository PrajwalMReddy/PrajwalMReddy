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
export const FolderIcon = icon(<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />);
export const SearchIcon = icon(<path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />);
export const LinkIcon = icon(<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />);
export const VideoIcon = icon(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m10 9 5 3-5 3z" /></>);
export const ImageIcon = icon(<><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="m21 16-5-5-9 9" /></>);
export const AudioIcon = icon(<><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>);
export const OpenIcon = icon(<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />);
export const BookmarkIcon = icon(<path d="M6 4h12v16l-6-4.5L6 20z" />);
export const CheckIcon = icon(<path d="m5 12.5 4.5 4.5L19 7" />);
export const MoreIcon = icon(<><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const BookIcon = icon(<path d="M4 19V5a2 2 0 0 1 2-2h14v14H6a2 2 0 0 0 0 4h14v-4M8 7h8" />);
export const TranslateIcon = icon(<path d="M3 5h11M8.5 3v2M12 5c-1 5-4.5 8-8.5 9.5M5.5 8.5c1 2.5 3.5 4.5 6.5 5.5M12 21l4.5-10L21 21M13.7 17.5h5.6" />);
export const SpeakerIcon = icon(<path d="M11 5 6 9H3v6h3l5 4zM15.5 9a4 4 0 0 1 0 6M18.5 6a8 8 0 0 1 0 12" />);
export const StopIcon = icon(<rect x="6" y="6" width="12" height="12" rx="1" />);
export const CopyIcon = icon(<><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></>);
export const TwoPagesIcon = icon(<path d="M12 5v14M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />);
export const HeadphonesIcon = icon(<path d="M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zM20 15a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z" />);
export const PlayIcon = icon(<path d="M7 4.5v15l12-7.5z" fill="currentColor" />);
export const PauseIcon = icon(<path d="M8 5v14M16 5v14" strokeWidth="4" />);
const seconds15 = <text x="12" y="16.2" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor" stroke="none">15</text>;
export const Back15Icon = icon(<><path d="M4 12.5a8 8 0 1 0 2.6-5.9L4 9M4 4v5h5" />{seconds15}</>);
export const Forward15Icon = icon(<><path d="M20 12.5a8 8 0 1 1-2.6-5.9L20 9M20 4v5h-5" />{seconds15}</>);
