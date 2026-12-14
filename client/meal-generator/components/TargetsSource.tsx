import { useDailyTargets } from '../../hooks/useDailyTargets';
import { ageLabel, DRI_SOURCE } from '../../utils/dailyTargets';

/** What Key nutrients' percentages are of, linked, for their ⓘ notes. */
export default function TargetsSource() {
    const { profile, overrides } = useDailyTargets();
    return (
        <>
            the{' '}
            <a href={DRI_SOURCE} target="_blank" rel="noreferrer">
                recommended daily intakes
            </a>{' '}
            {profile
                ? `for a ${profile.sex === 'female' ? 'woman' : 'man'} aged ${ageLabel(profile.age)}`
                : 'for adults'}
            {Object.keys(overrides).length > 0 && ', with your own changes'}
            {' (Profile › Daily targets)'}
        </>
    );
}
