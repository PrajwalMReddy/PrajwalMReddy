import {useEffect, useRef} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {useKonami} from '../utils/KonamiContext';

// The code opens the game from any public page. On admin pages it does nothing; there the
// level editor has its own Play level button.
const KonamiListener = () => {
    const position = useRef(0);
    const navigate = useNavigate();
    const {generateNewKonamiCode} = useKonami();
    const onAdmin = /^\/admin(\/|$)/.test(useLocation().pathname);

    useEffect(() => {
        position.current = 0;
        if (onAdmin) return undefined;
        const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

        function onKeyDown(e) {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            if (e.key === konami[position.current]) {
                position.current++;
                if (position.current === konami.length) {
                    const code = generateNewKonamiCode();
                    navigate(`/konami-${code}`);
                    position.current = 0;
                }
            } else {
                position.current = (e.key === konami[0]) ? 1 : 0;
            }
        }

        document.addEventListener('keydown', onKeyDown, true);
        return () => document.removeEventListener('keydown', onKeyDown, true);
    }, [navigate, generateNewKonamiCode, onAdmin]);

    return null;
};

export default KonamiListener;
