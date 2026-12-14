import { useMemo } from 'react';
import { useTargetOverrides, useTargetProfile } from '../settings';
import { dailyTargets, targetProfileValue } from '../utils/dailyTargets';

/**
 * The daily targets Key nutrients' percentages use (Profile › Daily
 * targets): the recommended intakes for the person's sex and age, or any
 * adult's, with any numbers they changed.
 */
export function useDailyTargets() {
    const profile = useTargetProfile();
    const overrides = useTargetOverrides();
    const id = `${targetProfileValue(profile)} ${JSON.stringify(overrides)}`;
    return useMemo(
        () => ({
            profile,
            overrides,
            targets: { ...dailyTargets(profile), ...overrides },
        }),
        // Profile and overrides are fresh objects each render; `id` is
        // their value.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [id],
    );
}
