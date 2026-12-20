import { useRef, useState } from 'react';
import SlidingSheet from './components/SlidingSheet';
import NutrientIcon from './meal-generator/components/NutrientIcon';
import {
    AGE_GROUPS,
    ageLabel,
    dailyTargets,
    DRI_SOURCE,
    TARGET_NUTRIENTS,
    targetSource,
    type AgeGroup,
    type Sex,
    type TargetOverrides,
} from './utils/dailyTargets';
import { useAuth } from './auth/useAuth';
import { useDailyTargets } from './hooks/useDailyTargets';
import {
    setTargetOverrides,
    setTargetProfile,
    useShowsNutrient,
} from './settings';
import { nutrientFacts, type NutrientId } from './utils/nutrientFoods';
import './DailyTargetsSheet.css';

/**
 * Profile › Daily targets: what Key nutrients' percentages are measured
 * against. The recommended daily intakes (RDA, or AI where there is none),
 * for any adult until sex and age are both chosen (as Cronometer and
 * MyFitnessPal ask), then for that person. A sheet on phones and tablets,
 * its own page (`/profile/daily-targets`) on computers, as Airbnb's
 * Personal info.
 */
export default function DailyTargetsSheet({
    onClose,
}: {
    onClose: () => void;
}) {
    return (
        <SlidingSheet
            className="daily-targets-sheet"
            label="Daily targets"
            onClose={onClose}
            header={<h2 className="daily-targets-title">Daily targets</h2>}
        >
            <DailyTargetsForm />
        </SlidingSheet>
    );
}

/** The `daily-targets` sub-page: the same form under a page title. */
export function DailyTargetsPage() {
    return (
        <section
            className="daily-targets-page"
            aria-labelledby="daily-targets-page-title"
        >
            <h1 id="daily-targets-page-title">Daily targets</h1>
            <DailyTargetsForm />
        </section>
    );
}

/**
 * Laid out as Airbnb's Personal info: choices as pills, and each target a
 * plain row (no card) with an underlined Edit, Reset once changed
 * (Cronometer's custom targets). Saved with the account as they change.
 */
function DailyTargetsForm() {
    const { user } = useAuth();
    const { profile, overrides } = useDailyTargets();
    const shows = useShowsNutrient();
    const [sex, setSex] = useState<Sex | undefined>(profile?.sex);
    const [age, setAge] = useState<AgeGroup | undefined>(profile?.age);
    const [error, setError] = useState('');
    const defaults = dailyTargets(profile);

    function save(change: (userId: string) => Promise<unknown>) {
        if (!user) return;
        setError('');
        change(user.id).catch(() =>
            setError('Could not save that setting. Please try again.'),
        );
    }

    function choose(next: { sex?: Sex; age?: AgeGroup }) {
        const chosen = { sex, age, ...next };
        setSex(chosen.sex);
        setAge(chosen.age);
        if (chosen.sex && chosen.age) {
            const picked = { sex: chosen.sex, age: chosen.age };
            save((id) => setTargetProfile(id, picked));
        }
    }

    return (
        <div className="daily-targets">
            <section
                className="daily-targets-group"
                aria-labelledby="daily-targets-you"
            >
                <h3 id="daily-targets-you">About you</h3>
                <div className="daily-targets-person">
                    <Segments
                        label="Sex"
                        options={[
                            ['female', 'Female'],
                            ['male', 'Male'],
                        ]}
                        value={sex}
                        onChange={(value) => choose({ sex: value })}
                    />
                    <Segments
                        label="Age"
                        options={AGE_GROUPS.map((group) => [
                            group,
                            ageLabel(group),
                        ])}
                        value={age}
                        onChange={(value) => choose({ age: value })}
                    />
                </div>
                <p className="daily-targets-note">
                    {profile
                        ? 'For adults; not for pregnancy or breastfeeding, which need more of several nutrients.'
                        : 'Choose both for targets that fit you. Until then they suit any adult.'}
                </p>
            </section>
            <section
                className="daily-targets-group"
                aria-labelledby="daily-targets-list-title"
            >
                <h3 id="daily-targets-list-title">Targets</h3>
                {error && (
                    <p className="daily-targets-error" role="alert">
                        {error}
                    </p>
                )}
                <div>
                    {TARGET_NUTRIENTS.filter(shows).map((id) => (
                        <TargetRow
                            key={id}
                            id={id}
                            standard={defaults[id]}
                            value={overrides[id]}
                            onChange={(value) => {
                                const next: TargetOverrides = { ...overrides };
                                if (value === undefined) delete next[id];
                                else next[id] = value;
                                save((userId) =>
                                    setTargetOverrides(userId, next),
                                );
                            }}
                        />
                    ))}
                </div>
                <p className="daily-targets-note">
                    Defaults are the{' '}
                    <a href={DRI_SOURCE} target="_blank" rel="noreferrer">
                        Dietary Reference Intakes
                    </a>
                    : the Recommended Dietary Allowance (RDA), or the Adequate
                    Intake (AI) where there is no RDA.
                </p>
            </section>
        </div>
    );
}

const amount = (value: number) =>
    value.toLocaleString('en', { maximumFractionDigits: 2 });

/**
 * One nutrient's target as a row of Airbnb's Personal info: its icon (Key
 * nutrients' icon and colour), its name over its amount ("1,000 mg · RDA"),
 * and an underlined Edit at the right. The amount is the field itself, so
 * editing moves nothing: Edit (or a tap on the row) focuses it, Done or
 * Enter saves. An emptied field, the default itself or Reset puts the
 * default back.
 */
function TargetRow({
    id,
    standard,
    value,
    onChange,
}: {
    id: NutrientId;
    standard: number;
    value: number | undefined;
    onChange: (value: number | undefined) => void;
}) {
    const { label, unit } = nutrientFacts(id);
    const current = value ?? standard;
    const [draft, setDraft] = useState<string>();
    const [editing, setEditing] = useState(false);
    const field = useRef<HTMLInputElement>(null);
    const fieldId = `daily-target-${id}`;
    const shown = draft ?? amount(current);

    function commit() {
        setEditing(false);
        if (draft === undefined) return;
        setDraft(undefined);
        const typed = Number(draft.replace(/,/g, '').trim());
        if (draft.trim() === '' || typed === standard) {
            if (value !== undefined) onChange(undefined);
        } else if (Number.isFinite(typed) && typed > 0 && typed !== current) {
            onChange(Math.round(typed * 100) / 100);
        }
    }

    return (
        <div
            className="daily-targets-row"
            data-nutrient={id}
            data-changed={value !== undefined || undefined}
            data-editing={editing || undefined}
            onClick={(event) => {
                if (!(event.target as Element).closest('button'))
                    field.current?.focus();
            }}
        >
            <NutrientIcon id={id} className="daily-targets-icon" />
            <label htmlFor={fieldId}>{label}</label>
            <span className="daily-targets-value">
                <span className="daily-targets-number" data-value={shown}>
                    <input
                        ref={field}
                        id={fieldId}
                        size={1}
                        inputMode="decimal"
                        enterKeyHint="done"
                        autoComplete="off"
                        aria-describedby={`${fieldId}-unit`}
                        value={shown}
                        onFocus={(event) => {
                            setEditing(true);
                            event.currentTarget.select();
                        }}
                        onChange={(event) => setDraft(event.target.value)}
                        onBlur={commit}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter')
                                event.currentTarget.blur();
                            if (event.key === 'Escape') {
                                // Keep the sheet open; put the number back.
                                event.stopPropagation();
                                const input = event.currentTarget;
                                setDraft(undefined);
                                requestAnimationFrame(() => input.blur());
                            }
                        }}
                    />
                </span>
                <span id={`${fieldId}-unit`}>{unit}</span>
                {value === undefined ? (
                    <span className="daily-targets-source">
                        {` · ${targetSource(id)}`}
                    </span>
                ) : (
                    <span className="daily-targets-source">
                        {`${targetSource(id)} ${amount(standard)} ${unit} · `}
                        <button
                            type="button"
                            className="daily-targets-reset"
                            aria-label={`Reset ${label} to ${amount(standard)} ${unit}`}
                            onPointerDown={(event) => event.preventDefault()}
                            onClick={() => {
                                setDraft(undefined);
                                onChange(undefined);
                                field.current?.blur();
                            }}
                        >
                            Reset
                        </button>
                    </span>
                )}
            </span>
            <button
                type="button"
                className="daily-targets-edit"
                aria-label={editing ? `Save ${label}` : `Edit ${label}`}
                // Keep the field focused; Done blurs it, which saves.
                onPointerDown={(event) => event.preventDefault()}
                onClick={() =>
                    editing ? field.current?.blur() : field.current?.focus()
                }
            >
                {editing ? 'Done' : 'Edit'}
            </button>
        </div>
    );
}

/** A row of choices, one picked, as Airbnb's filter pills. */
function Segments<T extends string>({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: [T, string][];
    value: T | undefined;
    onChange: (value: T) => void;
}) {
    return (
        <div className="daily-targets-segments">
            <span id={`daily-targets-${label}`}>{label}</span>
            <div role="radiogroup" aria-labelledby={`daily-targets-${label}`}>
                {options.map(([id, text]) => (
                    <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={value === id}
                        onClick={() => onChange(id)}
                    >
                        {text}
                    </button>
                ))}
            </div>
        </div>
    );
}
