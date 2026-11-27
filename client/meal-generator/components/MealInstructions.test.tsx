import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import MealInstructions from './MealInstructions';
import * as photoService from '../../services/photoService';
import { savedSteps, stepsOf, type RecipeStep } from '../../utils/recipeSteps';

it('shows numbered steps without their generated labels', () => {
    render(
        <MealInstructions
            instructions={[
                'Preparation: Rinse the lentils.',
                'Cooking: Simmer for 20 minutes.',
            ]}
        />,
    );

    expect(screen.getByRole('heading', { name: 'Steps' })).toBeVisible();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Rinse the lentils.')).toBeVisible();
    expect(screen.getByText('Simmer for 20 minutes.')).toBeVisible();
});

it('shows a calm empty state when a recipe has no steps', () => {
    render(<MealInstructions instructions={[]} />);
    expect(screen.getByText('No steps yet.')).toBeVisible();
});

it('offers the first step to an editable recipe with none', async () => {
    const user = userEvent.setup();
    function Recipe() {
        const [editing, setEditing] = useState(false);
        return (
            <MealInstructions
                instructions={[]}
                editor={{ editing, onChange: () => {} }}
                onStartEditing={() => setEditing(true)}
            />
        );
    }
    render(<Recipe />);
    expect(screen.queryByText('No steps yet.')).not.toBeInTheDocument();
    expect(
        screen.getByRole('button', { name: 'Add a step with a photo' }),
    ).toBeVisible();

    // Its line starts editing, already in the first step's field.
    await user.click(
        screen.getByRole('button', { name: 'Describe this step' }),
    );
    expect(screen.getByRole('textbox', { name: 'New step' })).toHaveFocus();
});

it('shows step photos above their text', () => {
    render(
        <MealInstructions
            instructions={['Knead.', 'Bake.']}
            stepPhotos={[['https://x/dough.jpg'], []]}
        />,
    );
    expect(screen.queryByText('Notes')).not.toBeInTheDocument();
    const [knead, bake] = screen.getAllByRole('listitem');
    expect(
        within(knead).getByRole('button', { name: 'View step 1 photo' }),
    ).toBeInTheDocument();
    expect(within(bake).queryByRole('button')).not.toBeInTheDocument();
});

function Editor({ initial }: { initial: RecipeStep[] }) {
    const [steps, setSteps] = useState(initial);
    return (
        <>
            <MealInstructions
                instructions={steps.map(({ text }) => text)}
                stepPhotos={steps.map(({ photos }) => photos)}
                editor={{
                    editing: true,
                    onChange: setSteps,
                }}
            />
            <output>{JSON.stringify(savedSteps(steps))}</output>
        </>
    );
}

const saved = () => JSON.parse(screen.getByRole('status').textContent!);

it('edits steps in place: Enter starts the next, Backspace joins them', async () => {
    const user = userEvent.setup();
    render(<Editor initial={stepsOf(['Mix.'])} />);

    await user.type(
        screen.getByRole('textbox', { name: 'New step' }),
        'Knead.{Enter}Bake.',
    );
    expect(saved().instructions).toEqual(['Mix.', 'Knead.', 'Bake.']);

    const bake = screen.getByRole('textbox', { name: 'Step 3' });
    await user.click(bake);
    (bake as HTMLTextAreaElement).setSelectionRange(0, 0);
    await user.keyboard('{Backspace}');
    expect(saved().instructions).toEqual(['Mix.', 'Knead. Bake.']);
});

it('adds a photo to a step', async () => {
    const user = userEvent.setup();
    vi.spyOn(photoService, 'preparePhoto').mockImplementation(
        async (file) => file,
    );
    vi.spyOn(photoService, 'uploadPhoto').mockResolvedValue(
        'https://x/new.jpg',
    );
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    render(<Editor initial={stepsOf(['Mix.', 'Knead.'])} />);

    await user.click(
        screen.getByRole('button', { name: 'Add a photo to step 2' }),
    );
    const input = document.querySelector<HTMLInputElement>('input[type=file]')!;
    await user.upload(
        input,
        new File(['x'], 'dough.jpg', { type: 'image/jpeg' }),
    );

    await vi.waitFor(() =>
        expect(saved().stepPhotos).toEqual([[], ['https://x/new.jpg']]),
    );
    await user.click(
        screen.getByRole('button', { name: 'Remove step 2 photo' }),
    );
    expect(saved().stepPhotos).toBeUndefined();
});

it('starts a new step from a photo, even with no steps yet', async () => {
    const user = userEvent.setup();
    vi.spyOn(photoService, 'preparePhoto').mockImplementation(
        async (file) => file,
    );
    vi.spyOn(photoService, 'uploadPhoto').mockResolvedValue(
        'https://x/first.jpg',
    );
    URL.createObjectURL = vi.fn(() => 'blob:first');
    URL.revokeObjectURL = vi.fn();
    render(<Editor initial={[]} />);

    await user.click(
        screen.getByRole('button', { name: 'Add a step with a photo' }),
    );
    await user.upload(
        document.querySelector<HTMLInputElement>('input[type=file]')!,
        new File(['x'], 'first.jpg', { type: 'image/jpeg' }),
    );

    await vi.waitFor(() =>
        expect(saved()).toMatchObject({
            instructions: [''],
            stepPhotos: [['https://x/first.jpg']],
        }),
    );
    expect(screen.getByRole('textbox', { name: 'Step 1' })).toBeVisible();
});
