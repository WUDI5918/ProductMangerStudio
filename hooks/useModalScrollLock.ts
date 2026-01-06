import { useEffect } from 'react';

/**
 * Custom hook to lock body scroll when a modal is open.
 * Note: Layout shift is already prevented by `scrollbar-gutter: stable` in index.css.
 * This hook only handles preventing background scroll.
 */
export function useModalScrollLock(isOpen: boolean) {
    useEffect(() => {
        if (isOpen) {
            const originalOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';

            return () => {
                document.body.style.overflow = originalOverflow;
            };
        }
    }, [isOpen]);
}
