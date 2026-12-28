import { useEffect, useState } from 'react';

/** Whether a media query matches now, kept up to date as the window or the device changes. */
export const useMediaQuery = (text) => {
    const [matches, setMatches] = useState(() => window.matchMedia(text).matches);
    useEffect(() => {
        const query = window.matchMedia(text);
        const onChange = () => setMatches(query.matches);
        onChange();
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    }, [text]);
    return matches;
};
