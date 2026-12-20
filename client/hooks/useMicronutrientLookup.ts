import { useEffect, useState } from 'react';
import type { IngredientInfo } from '../../shared/types/types';
import {
    getCachedIngredientNutrition,
    getIngredientNutrition,
    micronutrientLookupKey,
    needsMicronutrients,
} from '../services/micronutrientService';
import { isNoMatch } from '../services/nutritionLookupError';

export function useMicronutrientLookup(
    ingredients: IngredientInfo[],
    options: {
        includeFoodSource?: boolean;
        /** Also look up a food missing its saturated fat (older saves). */
        includeSaturatedFat?: boolean;
    } = {},
) {
    const names = JSON.stringify(
        [
            ...new Set(
                ingredients
                    .filter(
                        (ingredient) =>
                            ingredient.name.trim() &&
                            (needsMicronutrients(ingredient) ||
                                (options.includeFoodSource &&
                                    !ingredient.nutritionSource) ||
                                (options.includeSaturatedFat &&
                                    ingredient.saturatedFatPer100g ===
                                        undefined)),
                    )
                    .map(({ name }) => micronutrientLookupKey(name)),
            ),
        ].sort(),
    );
    const [attempt, setAttempt] = useState(0);
    const requestKey = `${attempt}:${names}`;
    const requested: string[] = JSON.parse(names);
    const cachedData: Record<string, IngredientInfo> = {};
    for (const name of requested) {
        const cached = getCachedIngredientNutrition(name);
        if (cached) cachedData[name] = cached;
    }
    const missingNames = requested.filter((name) => !cachedData[name]);
    const [result, setResult] = useState<{
        key: string;
        data: Record<string, IngredientInfo>;
        failed: string[];
        unmatched: string[];
    } | null>(null);

    useEffect(() => {
        const requested: string[] = JSON.parse(names);
        const missing = requested.filter(
            (name) => !getCachedIngredientNutrition(name),
        );
        if (!missing.length) return;
        let active = true;
        Promise.allSettled(
            missing.map((name) => getIngredientNutrition(name)),
        ).then((responses) => {
            if (!active) return;
            const data: Record<string, IngredientInfo> = {};
            const failed: string[] = [];
            const unmatched: string[] = [];
            responses.forEach((response, index) => {
                if (response.status === 'fulfilled')
                    data[missing[index]] = response.value;
                else if (isNoMatch(response.reason))
                    unmatched.push(missing[index]);
                else failed.push(missing[index]);
            });
            setResult({ key: requestKey, data, failed, unmatched });
        });
        return () => {
            active = false;
        };
    }, [names, requestKey]);

    const current = result?.key === requestKey ? result : null;
    return {
        data: { ...cachedData, ...current?.data },
        loading: missingNames.length > 0 && !current,
        /** Could not be loaded now; `retry` may. */
        failed: current?.failed ?? [],
        /** The database has no such food. */
        unmatched: current?.unmatched ?? [],
        retry: () => setAttempt((value) => value + 1),
    };
}
