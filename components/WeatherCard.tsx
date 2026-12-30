'use client';

import { useEffect, useState } from 'react';
import TideBlock from '@/components/TideBlock';
import CurrentBlock from '@/components/CurrentBlock';
import { activityOf, isWaterSport } from '@/lib/activities';
import {
  assess, assessDay, bestDay, compass, dayName, fmtLen, fmtRain, fmtSpeed, fmtTemp, hhmm, seaWord, weatherLook, windWord,
  type Level, type Units, type WeatherData,
} from '@/lib/weather';
import { locale, lower, tr } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';

// remember answers for 10 minutes so reopening a spot is instant
const cache = new Map<string, { at: number; data: WeatherData }>();
const TTL = 10 * 60 * 1000;

type Tab = 'now' | 'hours' | 'days';

const dot: Record<Level, string> = { good: 'bg-emerald-500', fair: 'bg-amber-500', poor: 'bg-red-500' };

const levelStyle: Record<Level, string> = {
  good: 'bg-emerald-500/20 text-emerald-600',
  fair: 'bg-amber-500/20 text-amber-600',
  poor: 'bg-red-500/20 text-red-600',
};

function readUnits(): Units {
  try {
    return localStorage.getItem('dv-units') === 'imperial' ? 'imperial' : 'metric';
  } catch {
    return 'metric';
  }
}

// one hour, for the coloured bar in the hourly view
function assessHour(activity: string, h: WeatherData['hours'][number]): Level {
  return assessDay(activity, {
    date: '', code: h.code, tmax: h.temp, tmin: h.temp, rain_prob: h.rain_prob, rain_sum: null, wind_max: h.wind, gust_max: h.gust,
    wind_dir: null, sunrise: null, sunset: null, uv_max: null, wave_max: h.wave, wave_period_max: null, swell_max: null,
  }).level;
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  useLang();
  return (
    <div className="rounded-lg bg-gray-100 px-2.5 py-2 last:odd:col-span-2">
      <div className="text-[13px] font-semibold text-gray-700">{label}</div>
      <div className="text-sm font-semibold text-gray-900">{value}</div>
      {sub && <div className="text-[11px] text-gray-500">{sub}</div>}
    </div>
  );
}

// Tides, currents and waves are only for water sports. pool: a pool or hall, there is no sea to talk about.
export default function WeatherCard({ lat, lng, activity, pool = false }: { lat: number; lng: number; activity: string; pool?: boolean }) {
  useLang();
  const [data, setData] = useState<WeatherData | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [units, setUnits] = useState<Units>('metric');
  const [tab, setTab] = useState<Tab>('now');
  const [openDay, setOpenDay] = useState<number | null>(null);

  useEffect(() => setUnits(readUnits()), []);

  useEffect(() => {
    const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL) {
      setData(hit.data);
      setState('ok');
      return;
    }
    const ctrl = new AbortController();
    setState('loading');
    setData(null);
    setOpenDay(null);
    fetch(`/api/weather?lat=${lat}&lng=${lng}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: WeatherData) => {
        cache.set(key, { at: Date.now(), data: d });
        setData(d);
        setState('ok');
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') setState('error');
      });
    return () => ctrl.abort();
  }, [lat, lng]);

  function toggleUnits() {
    const next: Units = units === 'metric' ? 'imperial' : 'metric';
    setUnits(next);
    try {
      localStorage.setItem('dv-units', next);
    } catch {
      /* private mode: just keep it for this visit */
    }
  }

  const header = (
    <div className="flex items-center justify-between">
      <div className="text-[13px] font-semibold text-gray-700">{tr('Weather and conditions')}</div>
      <button onClick={toggleUnits} className="rounded-full border border-gray-300 px-2 py-0.5 text-[11px] text-gray-600 hover:bg-gray-100" title={tr('Change units')}>
        {units === 'metric' ? tr('°C · km/h') : tr('°F · mph')}
      </button>
    </div>
  );

  const tabs = (
    <div className="mt-2 flex gap-1 rounded-full bg-gray-100 p-1 text-xs font-semibold" role="tablist">
      {([['now', tr('Now')], ['hours', tr('Hourly')], ['days', tr('7 days')]] as [Tab, string][]).map(([k, label]) => (
        <button
          key={k}
          role="tab"
          aria-selected={tab === k}
          onClick={() => setTab(k)}
          className={`flex-1 rounded-full px-2 py-1 ${tab === k ? 'bg-sky-600 text-white' : 'text-gray-600 hover:text-gray-900'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  if (state === 'loading') {
    return (
      <div>
        {header}
        <div className="mt-2 h-28 animate-pulse rounded-xl bg-gray-100" />
      </div>
    );
  }
  if (state === 'error' || !data) {
    return (
      <div>
        {header}
        <p className="mt-2 rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-500">{tr('Live conditions are not available right now.')}</p>
      </div>
    );
  }

  const look = weatherLook(data.now.code, data.now.is_day);
  const water = isWaterSport(activity);
  const lake = water && !!data.sea && (pool || data.by_sea === false); // near the sea, but not in it
  const inSea = water && !lake;
  const sea = inSea ? data.sea : null;
  const tide = inSea ? data.tide : null;
  const current = inSea ? data.current : null;
  const days = inSea ? data.days : data.days.map((d) => ({ ...d, wave_max: null }));
  const hours = inSea ? data.hours : data.hours.map((h) => ({ ...h, wave: null }));
  const verdict = assess(activity, { ...data, sea, current }, units);
  const showWaves = !!sea;
  const arrow = data.now.wind_dir === null ? 0 : (data.now.wind_dir + 180) % 360; // points where the wind blows to
  const strip = hours.filter((_, i) => i % 3 === 0).slice(0, 4);
  const best = bestDay(activity, days);
  const activityWord = lower(activityOf(activity).label);

  return (
    <div>
      {header}
      {tabs}
      <div className="mt-2 rounded-xl border border-gray-200 bg-gray-50 p-3">
        {tab === 'hours' && (
          <div>
            <p className="mb-2 text-xs text-gray-500">{tr('Next 48 hours, local time at the spot. Scroll sideways →')}</p>
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2">
              {hours.map((h, i) => {
                const l = weatherLook(h.code, true);
                const newDay = i === 0 || h.time.slice(11, 13) === '00';
                const v = assessHour(activity, h);
                return (
                  <div key={h.time} className="w-[62px] shrink-0 rounded-lg bg-gray-100 px-1 py-1.5 text-center">
                    <div className="text-[10px] font-semibold text-sky-600">{newDay ? new Date(h.time.slice(0, 10) + 'T12:00:00').toLocaleDateString(locale(), { weekday: 'short' }) : '\u00a0'}</div>
                    <div className="text-[11px] text-gray-500">{hhmm(h.time)}</div>
                    <div className="text-lg leading-tight">{l.emoji}</div>
                    <div className="text-xs font-semibold text-gray-900">{fmtTemp(h.temp, units)}</div>
                    <div className="text-[10px] text-gray-500">💨 {h.wind === null ? '–' : units === 'metric' ? Math.round(h.wind) : Math.round(h.wind * 0.621371)}</div>
                    <div className="text-[10px] text-sky-600">{showWaves && h.wave !== null ? `🌊 ${fmtLen(h.wave, units)}` : '\u00a0'}</div>
                    <div className="text-[10px] text-sky-600">{h.rain_prob !== null && h.rain_prob >= 20 ? `💧 ${h.rain_prob}%` : '\u00a0'}</div>
                    <span className={`mx-auto mt-1 block h-1.5 w-8 rounded-full ${dot[v]}`} title={tr('Conditions for this activity')} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'days' && (
          <div>
            {best !== null && (
              <p className="mb-2 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs text-emerald-600">
                {trx('⭐ Best day for {activityWord}: <1>{dayName}</1>', [<b />], { activityWord, dayName: dayName(days[best].date, best) })}
              </p>
            )}
            <ul className="divide-y divide-gray-200">
              {days.map((d, i) => {
                const l = weatherLook(d.code, true);
                const v = assessDay(activity, d, units);
                const open = openDay === i;
                return (
                  <li key={d.date}>
                    <button onClick={() => setOpenDay(open ? null : i)} className="flex w-full items-center gap-2 py-2 text-left" aria-expanded={open}>
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot[v.level]}`} title={v.label} />
                      <span className="w-[66px] shrink-0 whitespace-nowrap text-sm font-semibold text-gray-900">{dayName(d.date, i)}</span>
                      <span className="text-xl leading-none">{l.emoji}</span>
                      <span className="ml-0.5 shrink-0 whitespace-nowrap text-sm text-gray-900">
                        {fmtTemp(d.tmax, units)} <span className="text-gray-500">{fmtTemp(d.tmin, units).replace(/°[CF]/, '°')}</span>
                      </span>
                      <span className="ml-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] text-gray-500">
                        {d.rain_prob !== null && d.rain_prob >= 20 && <span className="text-sky-600">💧{d.rain_prob}%</span>}
                        <span>💨{d.wind_max === null ? '–' : units === 'metric' ? Math.round(d.wind_max) : Math.round(d.wind_max * 0.621371)}</span>
                        {showWaves && d.wave_max !== null && <span className="text-sky-600">🌊{fmtLen(d.wave_max, units)}</span>}
                      </span>
                    </button>
                    {open && (
                      <div className="mb-2 grid grid-cols-2 gap-1.5 text-xs text-gray-700">
                        <div className="col-span-2 text-gray-500">{l.text} · {v.label}{v.reasons.length > 0 ? ` (${v.reasons.join(', ')})` : ''}</div>
                        <div>{tr('Wind up to {fmtSpeed} {compass}', { fmtSpeed: fmtSpeed(d.wind_max, units), compass: compass(d.wind_dir) })}</div>
                        <div>{tr('Gusts up to {fmtSpeed}', { fmtSpeed: fmtSpeed(d.gust_max, units) })}</div>
                        <div>{tr('Rain {fmtRain}{x}', { fmtRain: fmtRain(d.rain_sum, units), x: d.rain_prob !== null ? ` (${d.rain_prob}%)` : '' })}</div>
                        <div>{tr('UV up to {x}', { x: d.uv_max !== null ? Math.round(d.uv_max) : '–' })}</div>
                        <div>{tr('Sun ↑ {hhmm} ↓ {hhmm2}', { hhmm: hhmm(d.sunrise), hhmm2: hhmm(d.sunset) })}</div>
                        {tide && (
                          <div className="col-span-2">
                            🌊 {tide.events.filter((e) => e.time.startsWith(d.date)).map((e) => `${e.type === 'high' ? tr('High') : tr('Low')} ${hhmm(e.time)} (${fmtLen(e.height, units)})`).join(' · ') || tr('Tides: no data for this day')}
                          </div>
                        )}
                        {showWaves && d.wave_max !== null && (
                          <div>
                            {tr('Waves up to {fmtLen}{x}', { fmtLen: fmtLen(d.wave_max, units), x: d.wave_period_max !== null ? ` (${Math.round(d.wave_period_max)} s)` : '' })}
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[10px] text-gray-500">{tr('Tap a day for details. The dot shows how the day looks for {activityWord}: green good, orange okay, red rough. Forecasts get less certain the further ahead you look.', { activityWord })}</p>
          </div>
        )}

        {tab === 'now' && (<>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-4xl leading-none">{look.emoji}</span>
            <div>
              <div className="text-2xl font-bold leading-tight text-gray-900">{fmtTemp(data.now.temp, units)}</div>
              <div className="text-xs text-gray-500">
                {look.text}
                {data.now.feels !== null && tr(' · feels like {fmtTemp}', { fmtTemp: fmtTemp(data.now.feels, units) })}
              </div>
            </div>
          </div>
          <div className={`rounded-full px-3 py-1 text-xs font-bold ${levelStyle[verdict.level]}`}>{verdict.label}</div>
        </div>
        {verdict.reasons.length > 0 && <p className="mt-2 text-xs text-gray-500">{verdict.reasons.join(' · ')}</p>}

        <div className="mt-3 grid grid-cols-2 gap-2">
          <Stat
            label={tr('Wind')}
            value={
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block text-sky-500" style={{ transform: `rotate(${arrow}deg)` }} aria-hidden>
                  ↑
                </span>
                {fmtSpeed(data.now.wind, units)} {compass(data.now.wind_dir)}
              </span>
            }
            sub={`${windWord(data.now.wind)}${data.now.gust !== null ? tr(' · gusts {fmtSpeed}', { fmtSpeed: fmtSpeed(data.now.gust, units) }) : ''}`}
          />
          <Stat
            label={tr('Rain')}
            value={data.today.rain_prob_max !== null ? tr('{n}% today', { n: data.today.rain_prob_max }) : '–'}
            sub={tr('{fmtRain} now · {fmtRain2} today', { fmtRain: fmtRain(data.now.precip, units), fmtRain2: fmtRain(data.today.rain_sum, units) })}
          />
          {showWaves && sea && (
            <>
              <Stat
                label={tr('Waves')}
                value={fmtLen(sea.wave_height, units)}
                sub={`${seaWord(sea.wave_height)}${sea.wave_period !== null ? ` · ${Math.round(sea.wave_period)} s` : ''}${sea.wave_dir !== null ? tr(' · from {compass}', { compass: compass(sea.wave_dir) }) : ''}`}
              />
              <Stat
                label={tr('Swell and wind waves')}
                value={`${fmtLen(sea.swell_height, units)} / ${fmtLen(sea.wind_wave_height, units)}`}
                sub={sea.swell_period !== null ? tr('swell period {swellperiod} s', { swellperiod: Math.round(sea.swell_period) }) : tr('swell / local wind waves')}
              />
              {sea.sst !== null && <Stat label={tr('Water temperature')} value={fmtTemp(sea.sst, units)} sub={tr('sea surface')} />}
            </>
          )}
          <Stat label={tr('Sun')} value={`↑ ${hhmm(data.today.sunrise)}  ↓ ${hhmm(data.today.sunset)}`} sub={data.today.uv_max !== null ? tr('UV up to {uvmax}', { uvmax: Math.round(data.today.uv_max) }) : tr('local time')} />
          <Stat
            label={tr('Cloud cover')}
            value={data.now.cloud !== null ? `${Math.round(data.now.cloud)}%` : '–'}
            sub={data.place.elevation !== null ? tr('Elevation {x}', { x: units === 'metric' ? `${Math.round(data.place.elevation)} m` : tr('{elevation} ft', { elevation: Math.round(data.place.elevation * 3.28084) }) }) : undefined}
          />
        </div>

        {lake && !pool && <p className="mt-3 rounded-lg bg-gray-100 px-3 py-2 text-xs text-gray-700">{tr('This spot is not by the sea, so there are no waves, tide and current here.')}</p>}
        {tide && <TideBlock tide={tide} units={units} nowTime={data.now.time} activity={activity} />}
        {current && <CurrentBlock current={current} nowTime={data.now.time} activity={activity} />}

        {strip.length > 0 && (
          <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
            {strip.map((h) => {
              const l = weatherLook(h.code, true);
              return (
                <div key={h.time} className="rounded-lg bg-gray-100 px-1 py-1.5">
                  <div className="text-[11px] text-gray-500">{hhmm(h.time)}</div>
                  <div className="text-base leading-tight">{l.emoji}</div>
                  <div className="text-xs font-semibold text-gray-900">{fmtTemp(h.temp, units)}</div>
                  <div className="text-[10px] text-gray-500">{fmtSpeed(h.wind, units)}</div>
                  {showWaves && h.wave !== null && <div className="text-[10px] text-sky-600">🌊 {fmtLen(h.wave, units)}</div>}
                  {h.rain_prob !== null && h.rain_prob >= 20 && <div className="text-[10px] text-sky-600">💧 {h.rain_prob}%</div>}
                </div>
              );
            })}
          </div>
        )}

        </>)}

        <p className="mt-2 text-[10px] leading-snug text-gray-500">
          {trx('Local time {hhmm} at the spot. Forecast model, not a measurement at the exact spot{x}{x2}. Use it as a guide, never as your only safety check. Weather data by <1>Open-Meteo.com</1>{x3}.', [<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline" />], { hhmm: hhmm(data.now.time), x: showWaves ? tr(' (waves are an open-water model value, near the coast it can differ a lot)') : '', x2: tide || current ? tr('. Tides and currents are model estimates too, water visibility is not included') : '', x3: water ? tr(', heights from the Copernicus DEM') : '' })}
        </p>
      </div>
    </div>
  );
}
