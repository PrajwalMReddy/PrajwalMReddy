import React, {createContext, useContext, useState} from 'react';

const KonamiContext = createContext();

// The code lives as long as its tab. Session storage alone would outlast it: browsers give it back to a closed
// tab that is opened again, and copy it to a duplicate. So the code is only put there while a page is being
// left, with the time, and counts again only if the next page had already begun to load: a reload.
const KEY = 'validKonamiCode';
const LEFT_KEY = 'konamiLeftAt';
const CLOCK_SLACK = 250; // ms

let current = null;

function take() {
    try {
        const code = sessionStorage.getItem(KEY);
        const left = Number(sessionStorage.getItem(LEFT_KEY)) || Infinity;
        sessionStorage.removeItem(KEY);
        sessionStorage.removeItem(LEFT_KEY);
        const began = Date.now() - performance.now();
        return code && began - left < CLOCK_SLACK ? code : null;
    } catch (e) {
        return null;
    }
}

if (typeof window !== 'undefined') {
    current = take();
    window.addEventListener('pagehide', () => {
        if (!current) return;
        try {
            sessionStorage.setItem(KEY, current);
            sessionStorage.setItem(LEFT_KEY, String(Date.now()));
        } catch (e) {
            // ignore
        }
    });
    // Back to a page the browser had kept as it was
    window.addEventListener('pageshow', (e) => { if (e.persisted) take(); });
}

export const KonamiProvider = ({children}) => {
    const [validKonamiCode, setValidKonamiCode] = useState(current);

    const generateNewKonamiCode = () => {
        current = Math.random().toString(16).slice(2, 8).padStart(6, '0');
        setValidKonamiCode(current);
        return current;
    };

    return (
        <KonamiContext.Provider value={{validKonamiCode, generateNewKonamiCode}}>
            {children}
        </KonamiContext.Provider>
    );
};

export const useKonami = () => {
    const context = useContext(KonamiContext);
    if (!context) {
        throw new Error('useKonami must be used within KonamiProvider');
    }
    return context;
};
