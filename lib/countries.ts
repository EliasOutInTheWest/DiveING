import { currentLang, locale, tr } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n/config';

// Two-letter country codes (ISO 3166-1) and their names

export const COUNTRY_CODES = [
  'AD','AE','AF','AG','AI','AL','AM','AO','AQ','AR','AS','AT','AU','AW','AX','AZ',
  'BA','BB','BD','BE','BF','BG','BH','BI','BJ','BL','BM','BN','BO','BQ','BR','BS','BT','BV','BW','BY','BZ',
  'CA','CC','CD','CF','CG','CH','CI','CK','CL','CM','CN','CO','CR','CU','CV','CW','CX','CY','CZ',
  'DE','DJ','DK','DM','DO','DZ','EC','EE','EG','EH','ER','ES','ET','FI','FJ','FK','FM','FO','FR',
  'GA','GB','GD','GE','GF','GG','GH','GI','GL','GM','GN','GP','GQ','GR','GS','GT','GU','GW','GY',
  'HK','HM','HN','HR','HT','HU','ID','IE','IL','IM','IN','IO','IQ','IR','IS','IT','JE','JM','JO','JP',
  'KE','KG','KH','KI','KM','KN','KP','KR','KW','KY','KZ','LA','LB','LC','LI','LK','LR','LS','LT','LU','LV','LY',
  'MA','MC','MD','ME','MF','MG','MH','MK','ML','MM','MN','MO','MP','MQ','MR','MS','MT','MU','MV','MW','MX','MY','MZ',
  'NA','NC','NE','NF','NG','NI','NL','NO','NP','NR','NU','NZ','OM',
  'PA','PE','PF','PG','PH','PK','PL','PM','PN','PR','PS','PT','PW','PY','QA','RE','RO','RS','RU','RW',
  'SA','SB','SC','SD','SE','SG','SH','SI','SJ','SK','SL','SM','SN','SO','SR','SS','ST','SV','SX','SY','SZ',
  'TC','TD','TF','TG','TH','TJ','TK','TL','TM','TN','TO','TR','TT','TV','TW','TZ',
  'UA','UG','UM','US','UY','UZ','VA','VC','VE','VG','VI','VN','VU','WF','WS','YE','YT','ZA','ZM','ZW',
];

// one list of names per language, made when it is needed
const names: Partial<Record<Lang, Intl.DisplayNames | null>> = {};
function displayNames(): Intl.DisplayNames | null {
  const lang = currentLang();
  return (names[lang] ??= typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames([locale() ?? 'en'], { type: 'region' }) : null);
}

export function countryName(code: string | null | undefined): string {
  if (!code) return tr('Not set');
  try {
    return displayNames()?.of(code) ?? code;
  } catch {
    return code;
  }
}

// for dropdowns: sorted by name
const sorted: Partial<Record<Lang, string[]>> = {};
export const countryOptions = (): string[] =>
  (sorted[currentLang()] ??= [...COUNTRY_CODES].sort((a, b) => countryName(a).localeCompare(countryName(b), locale())));
