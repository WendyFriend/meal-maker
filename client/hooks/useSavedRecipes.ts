import { useEffect, useState } from 'react';
import type { Recipe } from '../../shared/types/recipe';
import { getRecipes } from '../services/recipeService';

/**
 * My Recipes, loaded each time `enabled` turns on (e.g. a meal starts being
 * edited), so servings or nutrition changed elsewhere are current. Empty
 * until loaded or if loading fails: recipes are only extra suggestions.
 */
export function useSavedRecipes(enabled: boolean) {
    const [recipes, setRecipes] = useState<Recipe[]>([]);
    useEffect(() => {
        if (!enabled) return;
        let active = true;
        Promise.resolve()
            .then(getRecipes)
            .then((loaded) => {
                if (active && Array.isArray(loaded)) setRecipes(loaded);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [enabled]);
    return recipes;
}
