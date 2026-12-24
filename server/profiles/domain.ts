/** Publicly safe profile input. Authentication and database concerns stay outside the domain. */
export interface BirthDetails {
  name: string;
  gender: '' | 'male' | 'female';
  date: string;
  time: string;
  unknownTime: boolean;
  city: string;
  lat: number;
  lon: number;
  offset: number;
  returnLocation: 'birth' | 'custom';
  returnLat: number | null;
  returnLon: number | null;
}
export interface ProfileInput { label: string; birth: BirthDetails }
export interface SavedProfile extends ProfileInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}
export class InvalidProfileError extends Error {
  constructor(message: string) { super(message); this.name = 'InvalidProfileError'; }
}
function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new InvalidProfileError('Invalid profile.');
  return value as Record<string, unknown>;
}
function text(value: unknown, max: number, name: string, optional = false): string {
  if (typeof value !== 'string') throw new InvalidProfileError('Invalid ' + name + '.');
  const result = value.trim();
  if ((!optional && !result) || result.length > max) throw new InvalidProfileError('Invalid ' + name + '.');
  return result;
}
function coordinate(value: unknown, min: number, max: number, name: string): number {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) throw new InvalidProfileError('Invalid ' + name + '.');
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new InvalidProfileError('Invalid ' + name + '.');
  return n;
}
function birthDate(value: unknown): string {
  const date = text(value, 10, 'birth date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '1900-01-01' || date > '2100-12-31') throw new InvalidProfileError('Invalid birth date.');
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== date) throw new InvalidProfileError('Invalid birth date.');
  return date;
}
export function validateProfile(value: unknown): ProfileInput {
  const input = record(value), birth = record(input.birth);
  if (typeof birth.unknownTime !== 'boolean') throw new InvalidProfileError('Specify whether the birth time is known.');
  const unknownTime = birth.unknownTime;
  const gender = birth.gender ?? '';
  if (gender !== '' && gender !== 'male' && gender !== 'female') throw new InvalidProfileError('Invalid gender.');
  const returnLocation = birth.returnLocation ?? 'birth';
  if (returnLocation !== 'birth' && returnLocation !== 'custom') throw new InvalidProfileError('Invalid return location.');
  const time = text(birth.time ?? '', 5, 'birth time', unknownTime);
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new InvalidProfileError('Invalid birth time.');
  return {
    label: text(input.label, 60, 'profile name'),
    birth: {
      name: text(birth.name ?? '', 60, 'name', true), gender,
      date: birthDate(birth.date), time, unknownTime, city: text(birth.city, 120, 'birthplace'),
      lat: coordinate(birth.lat, -65, 65, 'latitude'),
      lon: coordinate(birth.lon, -180, 180, 'longitude'),
      offset: coordinate(birth.offset, -12, 14, 'UTC offset'),
      returnLocation,
      returnLat: returnLocation === 'custom' ? coordinate(birth.returnLat, -65, 65, 'return latitude') : null,
      returnLon: returnLocation === 'custom' ? coordinate(birth.returnLon, -180, 180, 'return longitude') : null,
    },
  };
}
