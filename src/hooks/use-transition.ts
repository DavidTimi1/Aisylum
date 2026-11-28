import { useEffect, useRef } from "react";


export const useTransitionOnLoad = <T extends HTMLElement = HTMLElement>() => {
    const ref = useRef<T | null>(null);

    useEffect(() => {
        const t_id = setTimeout(() => {
            if (!ref.current) return;
            ref.current.classList.remove('not-animated');
        });

        return () => clearTimeout(t_id);
    }, []);

    return ref;
};
