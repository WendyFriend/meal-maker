import { fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import IngredientThumbnail from './IngredientThumbnail';

afterEach(() => window.localStorage.clear());

it('shows the Nutrition Lab picture for a food id and falls back when it is missing', () => {
    const { container } = render(
        <IngredientThumbnail name="Broccoli" fdcId={170379} />,
    );
    const image = container.querySelector('img');
    expect(image).toHaveAttribute(
        'src',
        'https://mealmaker.brotherk3d.com/api/v1/thumbnails/170379.webp?size=128',
    );
    expect(image).toHaveAttribute('alt', '');

    fireEvent.error(image!);

    expect(container.querySelector('img')).toBeNull();
    expect(
        container.querySelector('.meal-ingredient-thumbnail'),
    ).toBeInTheDocument();
});

it('can request the smaller Nutrition Lab thumbnail for compact uses', () => {
    const { container } = render(
        <IngredientThumbnail name="Broccoli" fdcId={170379} size={64} />,
    );
    expect(container.querySelector('img')).toHaveAttribute(
        'src',
        'https://mealmaker.brotherk3d.com/api/v1/thumbnails/170379.webp?size=64',
    );
});

it('shows the everyday food a name means when there is no food id', () => {
    const { container } = render(<IngredientThumbnail name="Sweet potato" />);
    expect(container.querySelector('img')).toHaveAttribute(
        'src',
        'https://mealmaker.brotherk3d.com/api/v1/thumbnails/168482.webp?size=128',
    );
});

it('falls back from a missing food picture to the everyday food, then the bowl', () => {
    const { container } = render(
        <IngredientThumbnail name="Tomatoes" fdcId={1} />,
    );
    fireEvent.error(container.querySelector('img')!);
    const image = container.querySelector('img');
    expect(image?.getAttribute('src')).toContain('/thumbnails/170457.webp');
    fireEvent.error(image!);
    expect(container.querySelector('img')).toBeNull();
    expect(
        container.querySelector('.meal-ingredient-thumbnail-fallback'),
    ).toBeInTheDocument();
});

it('shows the bowl for a food it has no picture for', () => {
    const { container } = render(<IngredientThumbnail name="Miso paste" />);
    expect(container.querySelector('img')).toBeNull();
    expect(
        container.querySelector('.meal-ingredient-thumbnail-fallback'),
    ).toBeInTheDocument();
});
