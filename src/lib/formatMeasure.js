/**
 * Formatuje wartość pomiarową do wyświetlenia: zaokrąglenie do dwóch miejsc
 * po przecinku i polski separator dziesiętny. Tylko prezentacja — zapisane
 * wartości i obliczenia zachowują pełną precyzję.
 */
export function formatMeasure(value) {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toFixed(2).replace('.', ',');
}
