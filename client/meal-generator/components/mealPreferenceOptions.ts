/** Meal Maker's preference chips (behind `features.ts` for now). */
export const mealPreferences = [
    { id: 'high-protein', label: 'High protein' },
    { id: 'under-25-minutes', label: 'Under 25 mins' },
    { id: 'plant-based', label: 'Plant based' },
    { id: 'low-carb', label: 'Low carb' },
] as const;

/**
 * The nutrition goals' steps and ceilings, shared by the phone's wheels
 * (`MealMakerPreferencesSheet`) and the desktop panel (`MealGoalsPanel`).
 */
export const mealGoals = {
    calories: { label: 'Calories', unit: 'kcal', step: 50, max: 3000 },
    protein: { label: 'Protein', unit: 'g', step: 5, max: 200 },
} as const;
