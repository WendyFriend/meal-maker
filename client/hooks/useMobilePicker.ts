import { useMediaQuery } from './useMediaQuery';

/** The meal form's phone and short landscape layouts. */
export function useMobilePicker() {
    return useMediaQuery(
        '(max-width: 640px), (max-width: 1000px) and (max-height: 500px)',
    );
}
