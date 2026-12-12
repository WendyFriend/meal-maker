import { useEffect, useState } from 'react';
import {
    cachedNutritionLabFoods,
    foodSearchKey,
    searchNutritionLabFoods,
    type FoodSearchResult,
} from '../services/foodSearchService';

/**
 * Nutrition Lab's food search as the person types (two letters or more),
 * debounced and cached, shared by Add Food's search and My Foods' search.
 * `quietSpinner` waits longer before showing a spinner, for a list that
 * already shows matches of its own meanwhile.
 */
export function useFoodDatabaseSearch(
    query: string,
    enabled: boolean,
    { quietSpinner = false }: { quietSpinner?: boolean } = {},
) {
    const searchKey = foodSearchKey(query);
    const [result, setResult] = useState<{
        key: string;
        foods: FoodSearchResult[];
        error?: string;
    }>();
    const [spinnerKey, setSpinnerKey] = useState('');
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        if (!enabled || searchKey.length < 2) return;
        const cached = cachedNutritionLabFoods(searchKey);
        if (cached) {
            let active = true;
            queueMicrotask(() => {
                if (active) setResult({ key: searchKey, foods: cached });
            });
            return () => {
                active = false;
            };
        }
        const controller = new AbortController();
        const spinnerTimer = window.setTimeout(
            () => setSpinnerKey(searchKey),
            quietSpinner ? 500 : 280,
        );
        const timer = window.setTimeout(
            () => {
                void searchNutritionLabFoods(searchKey, controller.signal)
                    .then((foods) => {
                        window.clearTimeout(spinnerTimer);
                        if (!controller.signal.aborted)
                            setResult({ key: searchKey, foods });
                    })
                    .catch(() => {
                        window.clearTimeout(spinnerTimer);
                        if (!controller.signal.aborted)
                            setResult({
                                key: searchKey,
                                foods: [],
                                error: 'Could not load results.',
                            });
                    });
            },
            searchKey.length === 2 ? 420 : 260,
        );
        return () => {
            window.clearTimeout(timer);
            window.clearTimeout(spinnerTimer);
            controller.abort();
        };
    }, [searchKey, enabled, quietSpinner, retryCount]);

    const searching = searchKey.length >= 2;
    const pending = searching && result?.key !== searchKey;
    const current = result?.key === searchKey ? result : undefined;
    return {
        searchKey,
        /** This query's foods, else the last query's still matching it. */
        foods: !searching
            ? []
            : current
              ? current.error
                  ? []
                  : current.foods
              : result && searchKey.startsWith(result.key)
                ? result.foods.filter(({ name, description }) =>
                      `${name} ${description}`
                          .toLowerCase()
                          .includes(searchKey),
                  )
                : [],
        /** This query's own results have arrived (or failed). */
        settled: searching && !pending,
        pending,
        /** Pending long enough to show a spinner. */
        spinning: pending && spinnerKey === searchKey,
        error: current?.error,
        retry: () => {
            setResult(undefined);
            setSpinnerKey('');
            setRetryCount((count) => count + 1);
        },
    };
}
