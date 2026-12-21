import { useDailyTargets } from '../../hooks/useDailyTargets';
import { ageLabel, DRI_SOURCE } from '../../utils/dailyTargets';

/**
 * What Key nutrients' percentages are of, linked, for their ⓘ notes.
 * `bare`: a line of its own ("Recommended daily intakes for…"), without
 * "the" or where to change them.
 */
export default function TargetsSource({ bare = false }: { bare?: boolean }) {
    const { profile, overrides } = useDailyTargets();
    return (
        <>
            {!bare && 'the '}
            <a href={DRI_SOURCE} target="_blank" rel="noreferrer">
                {bare ? 'Recommended' : 'recommended'} daily intakes
            </a>{' '}
            {profile
                ? `for a ${profile.sex === 'female' ? 'woman' : 'man'} aged ${ageLabel(profile.age)}`
                : 'for adults'}
            {Object.keys(overrides).length > 0 && ', with your own changes'}
            {!bare && ' (Profile › Daily targets)'}
        </>
    );
}
