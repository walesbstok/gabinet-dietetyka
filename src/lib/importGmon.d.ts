import type { Measurement, Patient } from '../types';

export const EXTERNAL_SOURCE: string;
export const MEASUREMENT_SOURCE: string;
export function normalizeHeader(h: unknown): string;
export function parseNumber(v: unknown): number | undefined;
export function parseDateTime(v: unknown): { date: string; iso: string } | undefined;
export function ageFromBirthDate(birthDate?: string, at?: Date): number | undefined;
export function parseCsv(text: string): Record<string, string>[];
export interface ImportMeasurement extends Omit<Measurement, 'id' | 'patientId'> { externalId: string }
export interface ImportFilePatient {
  externalId: string;
  externalNumber?: string;
  firstName: string;
  lastName: string;
  existing: boolean;
  measurementsInFile: number;
  measurementsNew: number;
}
export interface ImportPreview {
  filePatients: ImportFilePatient[];
  patientsToCreate: (Omit<Patient, 'id'> & { createdAt?: string })[];
  patientsExisting: number;
  measurementsToCreate: ImportMeasurement[];
  measurementsDuplicate: number;
  errors: string[];
  warnings: string[];
  stats: { patientsInFile: number; measurementsInFile: number; patientsNew: number; measurementsNew: number };
}
export function buildImportPreview(
  patientRows: Record<string, unknown>[],
  measurementRows: Record<string, unknown>[],
  existingPatients?: { id: string; externalId?: string; externalSource?: string; dietetykId?: string }[],
  existingMeasurements?: { patientId: string; measuredAt?: string; date: string; source?: string }[],
  options?: { bmrUnit?: 'auto' | 'kj' | 'kcal'; statusMode?: 'history' | 'active' | 'completed'; now?: Date; targetDietitianId?: string },
): ImportPreview;
export function measurementKey(m: { patientId: string; measuredAt?: string; date: string; source?: string }): string;
export function filterImportPreview(preview: ImportPreview, selectedExternalIds?: Iterable<string> | null): ImportPreview;
export function patientMatchesQuery(fp: ImportFilePatient, query?: string): boolean;
