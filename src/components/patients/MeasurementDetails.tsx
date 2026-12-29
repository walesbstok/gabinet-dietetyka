import React, { useState } from 'react';
import type { Measurement, MeasurementSegment } from '../../types';
import { formatMeasure } from '../../lib/formatMeasure.js';

type Row = [label: string, value: number | undefined, unit?: string];

const SEGMENT_LABELS: Array<[keyof NonNullable<Measurement['segments']>, string]> = [
  ['rightLeg', 'Prawa noga'],
  ['leftLeg', 'Lewa noga'],
  ['rightArm', 'Prawa ręka'],
  ['leftArm', 'Lewa ręka'],
  ['trunk', 'Tułów'],
];

function segmentRows(label: string, segment?: MeasurementSegment): Row[] {
  if (!segment) return [];
  return [
    [`${label} — tłuszcz`, segment.fatPercent, '%'],
    [`${label} — tłuszcz`, segment.fatKg, 'kg'],
    [`${label} — masa beztłuszczowa`, segment.fatFreeMassKg, 'kg'],
    [`${label} — masa mięśniowa`, segment.muscleMassKg, 'kg'],
    [`${label} — impedancja`, segment.impedanceOhm, 'Ω'],
  ];
}

function measurementRows(m: Measurement): Row[] {
  const waterPercent = m.bodyWaterKg !== undefined && m.weight
    ? (m.bodyWaterKg / m.weight) * 100
    : undefined;

  const rows: Row[] = [
    ['Waga', m.weight, 'kg'],
    ['Wzrost', m.heightCm, 'cm'],
    ['BMI', m.bmi],
    ['Tkanka tłuszczowa', m.bodyFatPercent, '%'],
    ['Tkanka tłuszczowa', m.bodyFatKg, 'kg'],
    ['Masa beztłuszczowa', m.fatFreeMassKg, 'kg'],
    ['Masa mięśniowa', m.muscleMassKg, 'kg'],
    ['Woda w organizmie', m.bodyWaterKg, 'kg'],
    ['Woda w organizmie', waterPercent, '%'],
    ['Masa kostna', m.boneMassKg, 'kg'],
    ['Tłuszcz trzewny', m.visceralFatLevel],
    ['BMR', m.bmrKcal, 'kcal'],
    ['BMR (wartość z urządzenia)', m.bmrKj, 'kJ'],
    ['Wiek metaboliczny', m.metabolicAge, 'lat'],
    ['Wiek w dniu pomiaru', m.ageAtMeasurement, 'lat'],
    ['Ocena budowy ciała', m.physiqueRating],
    ['Ubranie', m.clothingKg, 'kg'],
    ['Impedancja', m.impedanceOhm, 'Ω'],
    ['Kąt fazowy', m.phaseAngleDeg, '°'],
    ['Talia', m.waist, 'cm'],
    ['Biodra', m.hips, 'cm'],
    ['Klatka piersiowa', m.chest, 'cm'],
    ['Biceps', m.biceps, 'cm'],
    ...SEGMENT_LABELS.flatMap(([key, label]) => segmentRows(label, m.segments?.[key])),
  ];
  return rows.filter(([, value]) => value !== undefined && value !== null && Number.isFinite(value));
}

/**
 * Pełne szczegóły pomiaru. Wszystkie wartości liczbowe są formatowane
 * wyłącznie do wyświetlenia do dwóch miejsc po przecinku.
 */
export const MeasurementDetails: React.FC<{
  measurement: Measurement;
  defaultOpen?: boolean;
  title?: string;
}> = ({ measurement, defaultOpen = false, title = 'Szczegóły pomiaru' }) => {
  const [open, setOpen] = useState(defaultOpen);
  const rows = measurementRows(measurement);

  return (
    <div className="min-w-[180px]">
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
      >
        {open ? `Ukryj: ${title.toLowerCase()}` : title}
      </button>
      {open && (
        <dl className="mt-2 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-5 gap-y-1.5 text-xs">
          {rows.map(([label, value, unit], index) => (
            <div key={`${label}-${unit ?? ''}-${index}`} className="flex items-baseline justify-between gap-3 border-b border-slate-100 pb-1">
              <dt className="text-slate-500">{label}</dt>
              <dd className="font-semibold text-slate-800 whitespace-nowrap">
                {formatMeasure(value)}{unit ? ` ${unit}` : ''}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
};
