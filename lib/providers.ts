import { activityOf } from '@/lib/activities';
import { live, liveMap, tr } from '@/lib/i18n';

// What kind of business a "school" row is. The activity says WHAT (diving, biking, ...),
// the type says HOW (lessons, rental, shop, guided tours).
// To add a type: add it here AND in the check constraint of providers.sql.
export type ProviderType = { value: string; label: string; noun: string; emoji: string };

export const PROVIDER_TYPES: ProviderType[] = live([
  { value: 'school', label: 'School / courses', noun: 'school##business', emoji: '🎓' },
  { value: 'rental', label: 'Rental', noun: 'rental##business', emoji: '🔑' },
  { value: 'shop', label: 'Shop', noun: 'shop##business', emoji: '🛍️' },
  { value: 'tours', label: 'Guided tours', noun: 'tours##business', emoji: '🧭' },
], 'label', 'noun');

export const PROVIDER_VALUES = PROVIDER_TYPES.map((t) => t.value);

export function providerTypeOf(value: string | null | undefined): ProviderType {
  return PROVIDER_TYPES.find((t) => t.value === value) ?? PROVIDER_TYPES[0];
}

// ##business: in German these two grow together (Tauch + schule), in Spanish they swap places (Escuela de buceo)
const NOUN: Record<string, string> = liveMap({
  diving: 'Dive##business',
  hiking: 'Hiking##business',
  camping: 'Camping##business',
  biking: 'Bike##business',
  climbing: 'Climbing##business',
  paddling: 'Paddling##business',
  swimming: 'Swimming##business',
  snorkeling: 'Snorkelling##business',
  rowing: 'Rowing##business',
  surfing: 'Surf##business',
  sailing: 'Sailing##business',
  fishing: 'Fishing##business',
  running: 'Running##business',
  skiing: 'Ski##business',
  riding: 'Riding##business',
  skateboarding: 'Skate##business',
  iceskating: 'Skating##business',
  tennis: 'Tennis##business',
  volleyball: 'Volleyball##business',
  basketball: 'Basketball##business',
  soccer: 'Soccer##business',
  baseball: 'Baseball##business',
  tabletennis: 'Table tennis##business',
  golf: 'Golf##business',
});

// "Bike rental", "Dive shop", "Paddling tours" ...
export function providerName(activity: string | null | undefined, type: string | null | undefined): string {
  const a = activityOf(activity);
  return tr('{what} {type}', { what: NOUN[a.value] ?? a.label, type: providerTypeOf(type).noun });
}
