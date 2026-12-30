import { countryOptions, countryName } from '@/lib/countries';
import { ACTIVITY_VALUES, activityOf } from '@/lib/activities';
import { PROVIDER_VALUES, providerTypeOf } from '@/lib/providers';
import { live, liveMap, tr } from '@/lib/i18n';

export type Kind = 'spot' | 'school';

export type Field = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'select';
  options?: string[];
  required?: boolean;
};

export const FIELDS: Record<Kind, Field[]> = live({
  spot: [
    { key: 'name', label: 'Name', type: 'text', required: true },
    { key: 'activity', label: 'Activity', type: 'select', options: ACTIVITY_VALUES, required: true },
    { key: 'description', label: 'Description', type: 'textarea' },
    { key: 'max_depth_m', label: 'Max depth (m)', type: 'number' },
    { key: 'level', label: 'Level / difficulty', type: 'select', options: ['beginner', 'intermediate', 'advanced'] },
    { key: 'best_season', label: 'Best season', type: 'text' },
    { key: 'country_code', label: 'Country', type: 'select', get options() { return countryOptions(); } },
  ],
  school: [
    { key: 'name', label: 'Name', type: 'text', required: true },
    { key: 'activity', label: 'Activity', type: 'select', options: ACTIVITY_VALUES, required: true },
    { key: 'provider_type', label: 'Type', type: 'select', options: PROVIDER_VALUES, required: true },
    { key: 'description', label: 'Description', type: 'textarea' },
    { key: 'country_code', label: 'Country', type: 'select', get options() { return countryOptions(); } },
    { key: 'website', label: 'Website', type: 'text' },
    { key: 'phone', label: 'Phone', type: 'text' },
    { key: 'email', label: 'Email', type: 'text' },
  ],
}, 'label');

// The fields that make sense for this activity (depth is only for diving, a court has no difficulty)
export function fieldsFor(kind: Kind, activity: string | null | undefined): Field[] {
  const court = activityOf(activity).group === 'courts';
  return FIELDS[kind].filter((f) => (f.key !== 'max_depth_m' || activity === 'diving') && (f.key !== 'level' || !court));
}

// Text shown for an option of a select field
export function optionLabel(key: string, option: string): string {
  if (key === 'country_code') return countryName(option);
  if (key === 'activity') {
    const a = activityOf(option);
    return a.label;
  }
  if (key === 'provider_type') {
    const t = providerTypeOf(option);
    return t.label;
  }
  if (key === 'level') return levelName(option) ?? option;
  return option;
}

// how difficult a spot is, in the middle of a line of details
const LEVELS: Record<string, string> = liveMap({ beginner: 'beginner', intermediate: 'intermediate', advanced: 'advanced' });
export const levelName = (level: string | null | undefined): string | null => (level ? (LEVELS[level] ?? level) : null);

export const inputClass =
  'w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900';

// Turns the form strings into values for the database, or returns an error text
export function buildPayload(
  fields: Field[],
  form: Record<string, string>
): { payload: Record<string, string | number | null> } | { error: string } {
  const payload: Record<string, string | number | null> = {};
  for (const f of fields) {
    const raw = (form[f.key] ?? '').trim();
    if (f.required && !raw) return { error: tr('{label} is required.', { label: f.label }) };
    if (f.type === 'number') {
      if (!raw) {
        payload[f.key] = null;
      } else {
        const n = Number(raw);
        if (!Number.isInteger(n) || n < 0) return { error: tr('{label} must be a whole number.', { label: f.label }) };
        payload[f.key] = n;
      }
    } else {
      payload[f.key] = raw || null;
    }
  }
  return { payload };
}
