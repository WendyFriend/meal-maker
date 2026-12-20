import { useState } from 'react';
import SlidingSheet from './components/SlidingSheet';
import NutrientIcon from './meal-generator/components/NutrientIcon';
import { useAuth } from './auth/useAuth';
import { setHiddenNutrients, useHiddenNutrients } from './settings';
import {
    NUTRIENT_SETTING_GROUPS,
    type ChoosableNutrient,
} from './utils/shownNutrients';
import './meal-generator/components/nutrientColors.css';
import './Profile.css';
import './ShownNutrientsSheet.css';

/**
 * Profile › Nutrients shown: a switch for each nutrient that can be left
 * out, grouped as iOS Settings lists, saved with the account as each
 * changes (as Cronometer's and MyFitnessPal's nutrient display settings).
 */
export default function ShownNutrientsSheet({
    onClose,
}: {
    onClose: () => void;
}) {
    const { user } = useAuth();
    const hidden = useHiddenNutrients();
    const [error, setError] = useState('');

    function toggle(id: ChoosableNutrient, show: boolean) {
        if (!user) return;
        setError('');
        const next = show
            ? hidden.filter((other) => other !== id)
            : [...hidden, id];
        setHiddenNutrients(user.id, next).catch(() =>
            setError('Could not save that setting. Please try again.'),
        );
    }

    return (
        <SlidingSheet
            className="shown-nutrients-sheet"
            label="Nutrients shown"
            onClose={onClose}
            header={<h2 className="shown-nutrients-title">Nutrients shown</h2>}
        >
            <div className="shown-nutrients">
                {NUTRIENT_SETTING_GROUPS.map(({ title, note, nutrients }) => (
                    <section key={title} aria-label={title}>
                        <h3>{title}</h3>
                        <ul>
                            {nutrients.map(({ id, label, icon }) => (
                                <li key={id}>
                                    <label data-nutrient={icon}>
                                        {icon && (
                                            <NutrientIcon
                                                id={icon}
                                                className="shown-nutrients-icon"
                                            />
                                        )}
                                        <span>{label}</span>
                                        <input
                                            type="checkbox"
                                            role="switch"
                                            className="profile-switch"
                                            checked={!hidden.includes(id)}
                                            disabled={!user}
                                            onChange={(event) =>
                                                toggle(id, event.target.checked)
                                            }
                                        />
                                    </label>
                                </li>
                            ))}
                        </ul>
                        <p className="shown-nutrients-note">{note}</p>
                    </section>
                ))}
                {error && (
                    <p className="profile-error" role="alert">
                        {error}
                    </p>
                )}
            </div>
        </SlidingSheet>
    );
}
