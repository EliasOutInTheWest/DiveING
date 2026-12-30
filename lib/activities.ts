import { live } from '@/lib/i18n';

// The activities of the adventure map.
// To add one later:
//   1. add it here and draw an icon with the same name in lib/glyphs.ts
//   2. add the name to the list in known_activity() in database/26-more-activities.sql and run that file
//   3. write a packing list in lib/packing.ts
//   4. optional: OpenStreetMap tags in lib/osmPlaces.ts, a little scene in components/landing/Sports.tsx,
//      a place in the opening landscape in components/landing/heroSports.ts
//   5. a big picture in tools/art (saved as public/art/world-<name>.svg) and a panel in components/landing/Worlds.tsx

export type ActivityGroup = 'water' | 'outdoors' | 'courts' | 'parks';

export type Activity = {
  value: string;
  label: string; // "Diving"
  emoji: string;
  color: string; // pin colour on the map
  spot: string; // what a spot of this activity is called
  spots: string; // and more than one of them
  provider: string; // what a school / provider of this activity is called
  group: ActivityGroup;
};

export const GROUPS: { value: ActivityGroup; label: string; short: string }[] = live([
  { value: 'water', label: 'On and in the water', short: 'Water' },
  { value: 'outdoors', label: 'Mountains and trails', short: 'Outdoors' },
  { value: 'courts', label: 'Courts and fields', short: 'Courts' },
  { value: 'parks', label: 'Parks and greens', short: 'Parks' },
], 'label', 'short');

export const ACTIVITIES: Activity[] = live([
  { value: 'diving', label: 'Diving', emoji: '🤿', color: '#0ea5e9', spot: 'Dive spot', spots: 'Dive spots', provider: 'Dive school', group: 'water' },
  { value: 'hiking', label: 'Hiking', emoji: '🥾', color: '#16a34a', spot: 'Hiking spot', spots: 'Hiking spots', provider: 'Hiking guide / club', group: 'outdoors' },
  { value: 'camping', label: 'Camping', emoji: '⛺', color: '#d97706', spot: 'Campsite', spots: 'Campsites', provider: 'Camping provider', group: 'outdoors' },
  { value: 'biking', label: 'Biking', emoji: '🚴', color: '#9333ea', spot: 'Biking spot', spots: 'Biking spots', provider: 'Bike shop / tours', group: 'outdoors' },
  { value: 'climbing', label: 'Climbing', emoji: '🧗', color: '#dc2626', spot: 'Climbing spot', spots: 'Climbing spots', provider: 'Climbing gym / guide', group: 'outdoors' },
  { value: 'paddling', label: 'Paddling', emoji: '🛶', color: '#0d9488', spot: 'Paddling spot', spots: 'Paddling spots', provider: 'Paddling school / rental', group: 'water' },
  { value: 'swimming', label: 'Swimming', emoji: '🏊', color: '#0891b2', spot: 'Swimming spot', spots: 'Swimming spots', provider: 'Swimming school', group: 'water' },
  { value: 'snorkeling', label: 'Snorkelling', emoji: '🐠', color: '#0e9f6e', spot: 'Snorkelling spot', spots: 'Snorkelling spots', provider: 'Snorkelling tours / rental', group: 'water' },
  { value: 'rowing', label: 'Rowing', emoji: '🚣', color: '#1f6f8b', spot: 'Rowing spot', spots: 'Rowing spots', provider: 'Rowing club', group: 'water' },
  { value: 'surfing', label: 'Surfing', emoji: '🏄', color: '#2563eb', spot: 'Surf spot', spots: 'Surf spots', provider: 'Surf school / rental', group: 'water' },
  { value: 'sailing', label: 'Sailing', emoji: '⛵', color: '#1e40af', spot: 'Sailing spot', spots: 'Sailing spots', provider: 'Sailing school', group: 'water' },
  { value: 'fishing', label: 'Fishing', emoji: '🎣', color: '#4d7c0f', spot: 'Fishing spot', spots: 'Fishing spots', provider: 'Fishing guide / shop', group: 'water' },
  { value: 'running', label: 'Running', emoji: '🏃', color: '#e11d48', spot: 'Running track', spots: 'Running tracks', provider: 'Running club', group: 'outdoors' },
  { value: 'skiing', label: 'Skiing', emoji: '⛷️', color: '#4f46e5', spot: 'Ski area', spots: 'Ski areas', provider: 'Ski school / rental', group: 'outdoors' },
  { value: 'riding', label: 'Horse riding', emoji: '🐎', color: '#92400e', spot: 'Riding spot', spots: 'Riding spots', provider: 'Riding school', group: 'outdoors' },
  { value: 'tennis', label: 'Tennis & pickleball', emoji: '🎾', color: '#5b8c0a', spot: 'Tennis court', spots: 'Tennis courts', provider: 'Tennis club', group: 'courts' },
  { value: 'volleyball', label: 'Volleyball', emoji: '🏐', color: '#db2777', spot: 'Volleyball court', spots: 'Volleyball courts', provider: 'Volleyball club', group: 'courts' },
  { value: 'basketball', label: 'Basketball', emoji: '🏀', color: '#c2410c', spot: 'Basketball court', spots: 'Basketball courts', provider: 'Basketball club', group: 'courts' },
  { value: 'soccer', label: 'Soccer', emoji: '⚽', color: '#047857', spot: 'Soccer field', spots: 'Soccer fields', provider: 'Soccer club', group: 'courts' },
  { value: 'baseball', label: 'Baseball', emoji: '⚾', color: '#be123c', spot: 'Baseball field', spots: 'Baseball fields', provider: 'Baseball club', group: 'courts' },
  { value: 'tabletennis', label: 'Table tennis', emoji: '🏓', color: '#7c3aed', spot: 'Table tennis table', spots: 'Table tennis tables', provider: 'Table tennis club', group: 'courts' },
  { value: 'golf', label: 'Golf', emoji: '⛳', color: '#15803d', spot: 'Golf course', spots: 'Golf courses', provider: 'Golf club', group: 'parks' },
  { value: 'skateboarding', label: 'Skateboarding', emoji: '🛹', color: '#475569', spot: 'Skatepark', spots: 'Skateparks', provider: 'Skate shop', group: 'parks' },
  { value: 'iceskating', label: 'Ice skating', emoji: '⛸️', color: '#0369a1', spot: 'Ice rink', spots: 'Ice rinks', provider: 'Skating school', group: 'parks' },
], 'label', 'spot', 'spots', 'provider');

// the first buttons on the map
export const MAIN_ACTIVITIES = ACTIVITIES.slice(0, 6);

export const ACTIVITY_VALUES = ACTIVITIES.map((a) => a.value);

const FALLBACK: Activity = ACTIVITIES[0];

export function activityOf(value: string | null | undefined): Activity {
  const v = value === 'pickleball' ? 'tennis' : value; // was its own sport for a short time
  return ACTIVITIES.find((a) => a.value === v) ?? FALLBACK;
}

// tides, currents and waves are only shown for these
export const isWaterSport = (value: string | null | undefined) => activityOf(value).group === 'water';

// the same colour a little darker, so small white text on it is easy to read
export const deepColor = (color: string) => `color-mix(in srgb, ${color} 74%, #00131f)`;

export const activityLabel = (value: string | null | undefined) => activityOf(value).label;

// Keeps only known values, no duplicates, in the order of the list above
export function cleanActivities(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return ACTIVITY_VALUES.filter((v) => list.includes(v));
}

// Does something with this activity belong to the user's choice? (empty choice = everything)
export function matchesActivities(chosen: string[], activity: string | null | undefined): boolean {
  return chosen.length === 0 || chosen.includes(activity ?? 'diving');
}

export const ACTIVITIES_STORAGE_KEY = 'diveing-activities';

export function readStoredActivities(): string[] {
  try {
    return cleanActivities(JSON.parse(window.localStorage.getItem(ACTIVITIES_STORAGE_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

export function storeActivities(list: string[]) {
  try {
    window.localStorage.setItem(ACTIVITIES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // private mode etc.: the choice just is not remembered
  }
}
