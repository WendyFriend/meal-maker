import { describe, expect, it } from 'vitest';
import {
    dailyTargets,
    parseTargetOverrides,
    parseTargetProfile,
    targetProfileName,
    targetProfileValue,
    targetSource,
} from './dailyTargets';

describe('daily targets', () => {
    it('suits any adult until sex and age are chosen', () => {
        expect(dailyTargets(null)).toMatchObject({
            calciumPer100g: 1000,
            ironPer100g: 18,
            zincPer100g: 11,
            fibre: 38,
        });
        expect(targetProfileName(null)).toBe('Adults');
        // Earlier saves of the food label read as any adult.
        expect(parseTargetProfile('label')).toBeNull();
    });

    it('uses the recommended intakes for one adult', () => {
        expect(dailyTargets({ sex: 'female', age: '31-50' })).toMatchObject({
            calciumPer100g: 1000,
            ironPer100g: 18,
            magnesiumPer100g: 320,
            zincPer100g: 8,
            vitaminCPer100g: 75,
            cholinePer100g: 425,
            fibre: 25,
        });
        expect(dailyTargets({ sex: 'female', age: '51-70' })).toMatchObject({
            calciumPer100g: 1200,
            ironPer100g: 8,
            fibre: 21,
        });
        expect(dailyTargets({ sex: 'male', age: '19-30' })).toMatchObject({
            calciumPer100g: 1000,
            ironPer100g: 8,
            magnesiumPer100g: 400,
            fibre: 38,
        });
        expect(dailyTargets({ sex: 'male', age: '71+' })).toMatchObject({
            calciumPer100g: 1200,
            fibre: 30,
        });
    });

    it('reads back what it saves, and anything else as any adult', () => {
        const profile = { sex: 'male', age: '51-70' } as const;
        expect(parseTargetProfile(targetProfileValue(profile))).toEqual(
            profile,
        );
        expect(parseTargetProfile('label')).toBeNull();
        expect(parseTargetProfile('male:12')).toBeNull();
        expect(targetProfileName(profile)).toBe('Man, 51–70');
    });

    it('keeps only positive numbers for known nutrients as changes', () => {
        expect(
            parseTargetOverrides({
                ironPer100g: 15,
                fibre: 30,
                calciumPer100g: 0,
                zincPer100g: '9',
                sugar: 10,
            }),
        ).toEqual({ ironPer100g: 15, fibre: 30 });
        expect(parseTargetOverrides('label')).toEqual({});
        expect(targetProfileName(null, { fibre: 30 })).toBe(
            'Adults · Adjusted',
        );
    });

    it('names where each default comes from', () => {
        expect(targetSource('ironPer100g')).toBe('RDA');
        expect(targetSource('fibre')).toBe('AI');
        expect(targetSource('cholinePer100g')).toBe('AI');
    });
});
