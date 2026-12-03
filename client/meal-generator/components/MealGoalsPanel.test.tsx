import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it } from 'vitest';
import MealGoalsPanel from './MealGoalsPanel';

function Harness() {
    const [calories, setCalories] = useState<number | undefined>();
    const [protein, setProtein] = useState<number | undefined>();
    return (
        <MealGoalsPanel
            id="goals"
            open
            calories={calories}
            proteinGrams={protein}
            preferences={[]}
            onCaloriesChange={setCalories}
            onProteinChange={setProtein}
            onPreferencesChange={() => {}}
        />
    );
}

it('takes typed numbers, the slider and the wheel, and clears them', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const calories = screen.getByRole('textbox', { name: 'Calories in kcal' });
    expect(calories).toHaveValue('');
    expect(calories).toHaveAttribute('placeholder', 'Any');

    await user.type(calories, '550');
    expect(calories).toHaveValue('550');
    expect(screen.getByRole('slider', { name: 'Calories slider' })).toHaveValue(
        '550',
    );

    // Typed below the least, it settles there on leaving the field.
    const protein = screen.getByRole('textbox', { name: 'Protein in g' });
    await user.type(protein, '2');
    await user.tab();
    expect(protein).toHaveValue('5');
    await user.click(protein);
    await user.keyboard('{ArrowUp}');
    expect(protein).toHaveValue('10');

    fireEvent.change(screen.getByRole('slider', { name: 'Protein slider' }), {
        target: { value: '40' },
    });
    expect(protein).toHaveValue('40');
    fireEvent.wheel(screen.getByRole('slider', { name: 'Protein slider' }), {
        deltaY: -100,
    });
    expect(protein).toHaveValue('45');

    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(calories).toHaveValue('');
    expect(protein).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Clear all' })).toBeDisabled();
});
