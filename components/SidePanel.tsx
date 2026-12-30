'use client';

import Glyph from '@/components/Glyph';
import { useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import {
  SCHOOL_COLUMNS,
  SPOT_COLUMNS,
  type BoatRoute,
  type LngLat,
  type Mode,
  type School,
  type Selection,
  type Spot,
  type RatingInfo,
} from '@/lib/types';
import { buildPayload, fieldsFor, inputClass, optionLabel, type Field, type Kind } from '@/lib/fields';
import { activityOf, deepColor } from '@/lib/activities';
import { providerName, providerTypeOf } from '@/lib/providers';
import { lengthKm } from '@/lib/geo';
import { countryName } from '@/lib/countries';
import PhotoSection from '@/components/PhotoSection';
import WeatherCard from '@/components/WeatherCard';
import SchoolPro from '@/components/school/SchoolPro';
import FishSection from '@/components/FishSection';
import ReviewsSection from '@/components/ReviewsSection';
import Stars from '@/components/Stars';
import { useDirtyFlag } from '@/components/DirtyContext';
import { dec, tr, trn } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';

const BOAT_SPEED_KMH = 25; // used for the duration estimate of a new route

function renderValue(f: Field, v: string | number | null) {
  if (v == null || v === '') return <span className="text-gray-400">—</span>;
  if (f.key === 'country_code') return countryName(String(v));
  if (f.key === 'activity') return optionLabel('activity', String(v));
  if (f.key === 'provider_type' || f.key === 'level') return optionLabel(f.key, String(v));
  if (f.key === 'max_depth_m') return `${v} m`;
  if (f.key === 'website') {
    const url = String(v);
    return /^https?:\/\//i.test(url) ? (
      <a className="break-all text-sky-700 underline" href={url} target="_blank" rel="noopener noreferrer">
        {url}
      </a>
    ) : (
      url
    );
  }
  return String(v);
}

type Props = {
  kind: Kind;
  item: Spot | School;
  canEdit: boolean;
  hint?: string;
  spots: Spot[];
  schools: School[];
  routes: BoatRoute[];
  mode: Mode;
  setMode: (m: Mode) => void;
  onClose: () => void;
  onSaved: (kind: Kind, updated: Spot | School) => void;
  onDeleted?: (kind: Kind, id: string) => void;
  onStartMove?: () => void;
  onSelectSpot?: (id: string) => void;
  onRoutesChanged: () => void;
  onOpen: (s: Selection) => void;
  rating?: RatingInfo;
  onReviewsChanged: () => void;
  liked?: boolean;
  likeCount?: number;
  canLike?: boolean;
  onToggleLike?: () => void;
  pending?: boolean; // a new spot that waits for an admin
  onOpenApprovals?: () => void;
};

export default function SidePanel({
  kind,
  item,
  canEdit,
  hint,
  spots,
  schools,
  routes,
  mode,
  setMode,
  onClose,
  onSaved,
  onDeleted,
  onStartMove,
  onSelectSpot,
  onRoutesChanged,
  onOpen,
  rating,
  onReviewsChanged,
  liked = false,
  likeCount = 0,
  canLike = false,
  onToggleLike,
  pending = false,
  onOpenApprovals,
}: Props) {
  useLang();
  const record = item as unknown as Record<string, string | number | null>;
  const activity = activityOf(item.activity);
  const { isAdmin } = useAuth();

  // admins only: delete the whole spot / school
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  async function deleteListing() {
    const lost = kind === 'spot' ? tr('all its photos and videos, reviews, likes and boat routes') : tr('all its reviews, boat routes and staff');
    if (!window.confirm(tr('Delete "{name}" for good?\n\nThis also removes {lost}. It cannot be undone.', { name: item.name, lost }))) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/admin/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ kind, id: item.id }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(j.error ? tr(j.error) : tr('Could not delete it.'));
      onDeleted?.(kind, item.id);
    } catch (e) {
      setDeleteError(e instanceof Error ? tr(e.message) : tr('Could not delete it.'));
      setDeleting(false);
    }
  }

  // editing the details
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const fields = fieldsFor(kind, editing ? form.activity : item.activity); // depth only for diving
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // drawing a boat route
  const [duration, setDuration] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [routeError, setRouteError] = useState('');

  const drawing = mode.type === 'route' && kind === 'school' && mode.schoolId === item.id ? mode : null;

  useDirtyFlag('details', editing);
  useDirtyFlag('route', !!drawing);

  const spotName = (id: string) => spots.find((s) => s.id === id)?.name ?? tr('Unknown spot');
  const schoolName = (id: string) => schools.find((s) => s.id === id)?.name ?? tr('Unknown school');
  const myRoutes = routes.filter((r) => (kind === 'school' ? r.school_id === item.id : r.spot_id === item.id));

  // ----- details -----
  function startEdit() {
    const initial: Record<string, string> = {};
    fields.forEach((f) => {
      initial[f.key] = record[f.key] == null ? '' : String(record[f.key]);
    });
    setForm(initial);
    setError('');
    setEditing(true);
  }

  async function save() {
    const built = buildPayload(fields, form);
    if ('error' in built) {
      setError(built.error);
      return;
    }
    setSaving(true);
    setError('');
    const table = kind === 'spot' ? 'spots' : 'schools';
    const columns = kind === 'spot' ? SPOT_COLUMNS : SCHOOL_COLUMNS;
    const { data, error: err } = await supabase
      .from(table)
      .update(built.payload)
      .eq('id', item.id)
      .select(columns)
      .single();
    setSaving(false);

    if (err || !data) {
      console.error('save error:', err?.message);
      setError(tr('Could not save. You may not have permission to edit this.'));
      return;
    }
    onSaved(kind, data as unknown as Spot | School);
    setEditing(false);
  }

  // ----- boat routes -----
  function startRoute() {
    setDuration(null);
    setNotes('');
    setRouteError('');
    setMode({ type: 'route', schoolId: item.id, spotId: null, waypoints: [] });
  }

  const spot = drawing?.spotId ? spots.find((s) => s.id === drawing.spotId) : undefined;
  const start: LngLat = [item.lng, item.lat];
  const path: LngLat[] = drawing
    ? [start, ...drawing.waypoints, ...(spot ? [[spot.lng, spot.lat] as LngLat] : [])]
    : [];
  const km = lengthKm(path);
  const estimate = Math.max(1, Math.round((km / BOAT_SPEED_KMH) * 60));

  async function saveRoute() {
    if (!drawing || !spot) {
      setRouteError(tr('Choose the destination spot first.'));
      return;
    }
    const minutes = duration === null || duration.trim() === '' ? estimate : Number(duration);
    if (!Number.isInteger(minutes) || minutes < 1) {
      setRouteError(tr('Duration must be a whole number of minutes.'));
      return;
    }
    setSaving(true);
    setRouteError('');
    const { error: err } = await supabase.rpc('save_boat_route', {
      p_school: item.id,
      p_spot: spot.id,
      p_geojson: { type: 'LineString', coordinates: path },
      p_duration: minutes,
      p_notes: notes.trim() || null,
    });
    setSaving(false);
    if (err) {
      console.error('route error:', err.message);
      setRouteError(tr('Could not save the route. {message}', { message: tr(err.message) }));
      return;
    }
    setMode({ type: 'idle' });
    onRoutesChanged();
  }

  async function deleteRoute(r: BoatRoute) {
    if (!window.confirm(tr('Delete the route to {spotName}?', { spotName: spotName(r.spot_id) }))) return;
    const { error: err } = await supabase.from('boat_routes').delete().eq('id', r.id);
    if (err) {
      setRouteError(tr(err.message));
      return;
    }
    onRoutesChanged();
  }

  const sortedSpots = [...spots].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <aside className={`absolute left-0 top-0 z-20 h-full w-full overflow-y-auto bg-white p-5 text-gray-900 shadow-xl ${kind === 'school' ? 'sm:w-[34rem]' : 'sm:w-96'}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[13px] font-semibold text-white ${kind === 'spot' ? 'rounded-full' : 'rounded'}`}
            style={{ backgroundColor: kind === 'spot' ? deepColor(activity.color) : '#c2410c' }}
          >
            <Glyph name={kind === 'spot' ? activity.value : providerTypeOf((item as School).provider_type).value} size={16} />
            {kind === 'spot' ? activity.spot : providerName(item.activity, (item as School).provider_type)}
          </span>
          {pending && <span className="dv-wait ml-2 align-middle">{tr('Waiting for approval')}</span>}
          {!editing && (
            <h2 className="dv-title mt-3 text-[1.7rem]">{drawing ? tr('Boat route from {name}', { name: item.name }) : item.name}</h2>
          )}
          {!editing && !drawing && (
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="flex items-center gap-2">
                {rating && rating.count > 0 ? (
                  <>
                    <Stars value={rating.avg} />
                    <span className="text-gray-600">
                      {dec(rating.avg)} ({rating.count})
                    </span>
                  </>
                ) : (
                  <span className="text-gray-400">{tr('No reviews yet')}</span>
                )}
              </span>
              {kind === 'spot' && onToggleLike && (
                <button
                  onClick={onToggleLike}
                  disabled={!canLike}
                  aria-pressed={liked}
                  title={
                    canLike
                      ? liked
                        ? tr('Remove from favourites')
                        : tr('Add to favourites')
                      : tr('Log in and confirm your email to like spots')
                  }
                  className={`flex items-center gap-1 disabled:opacity-60 ${
                    liked ? 'text-red-500' : 'text-gray-400 hover:text-red-400'
                  }`}
                >
                  <span className="text-lg leading-none">{liked ? '♥' : '♡'}</span>
                  <span className="text-gray-600">{likeCount}</span>
                </button>
              )}
            </div>
          )}
          {!drawing && item && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700"
            >
              <Glyph name="route" size={18} />
              {tr('Directions')}
            </a>
          )}
        </div>
        <button
          onClick={onClose}
          aria-label={tr('Close')}
          className="rounded px-2 text-2xl leading-none text-gray-500 hover:bg-gray-100"
        >
          ×
        </button>
      </div>

      {pending && !drawing && !editing && (
        <div className="dv-warn mb-4">
          {isAdmin ? (
            <>
              {trx('<1>This spot is not public yet.</1> Only you and the author see it.', [<b />])}{' '}
              <button type="button" onClick={onOpenApprovals} className="font-bold underline">
                {tr('Open the approvals')}
              </button>
            </>
          ) : (
            <>
              {trx('<1>Only you see this spot for now.</1> An admin checks it, then it is on the map for everyone.', [<b />])}
            </>
          )}
        </div>
      )}

      {drawing ? (
        // ---------- route builder ----------
        <div className="space-y-4 text-sm">
          <p className="text-gray-600">
            {tr('Choose the destination, then click on the map along the water to add points. The route starts at the school and ends at the spot.')}
          </p>

          <label className="block">
            <span className="mb-1 block font-medium text-gray-700">{tr('Destination spot')}</span>
            <select
              className={inputClass}
              value={drawing.spotId ?? ''}
              onChange={(e) => setMode({ ...drawing, spotId: e.target.value || null })}
            >
              <option value="">{tr('Choose a spot…')}</option>
              {sortedSpots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <div className="rounded bg-gray-50 p-3">
            <div>
              {trn('{n} point added · {km} km', '{n} points added · {km} km', drawing.waypoints.length, { km: dec(km) })}
            </div>
            {spot && drawing.waypoints.length === 0 && (
              <div className="mt-1 text-xs text-amber-700">
                {tr('No points yet, so the route is a straight line. Add points to go around land.')}
              </div>
            )}
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => setMode({ ...drawing, waypoints: drawing.waypoints.slice(0, -1) })}
                disabled={drawing.waypoints.length === 0}
                className="rounded border border-gray-300 px-3 py-1 text-xs hover:bg-white disabled:opacity-50"
              >
                {tr('Undo last point')}
              </button>
              <button
                onClick={() => setMode({ ...drawing, waypoints: [] })}
                disabled={drawing.waypoints.length === 0}
                className="rounded border border-gray-300 px-3 py-1 text-xs hover:bg-white disabled:opacity-50"
              >
                {tr('Clear points')}
              </button>
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block font-medium text-gray-700">{tr('Duration (minutes)')}</span>
            <input
              type="number"
              min={1}
              className={inputClass}
              value={duration ?? String(estimate)}
              onChange={(e) => setDuration(e.target.value)}
            />
            <span className="mt-1 block text-xs text-gray-500">
              {tr('Estimated at {BOATSPEEDKMH} km/h. You can change it.', { BOATSPEEDKMH: BOAT_SPEED_KMH })}
            </span>
          </label>

          <label className="block">
            <span className="mb-1 block font-medium text-gray-700">{tr('Notes')}</span>
            <textarea
              rows={3}
              className={inputClass}
              placeholder={tr('e.g. leaves 8:30, depends on weather')}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>

          {routeError && <p className="text-sm text-red-600">{routeError}</p>}
          <div className="flex gap-2">
            <button
              onClick={saveRoute}
              disabled={saving}
              className="rounded bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {saving ? tr('Saving…') : tr('Save route')}
            </button>
            <button
              onClick={() => setMode({ type: 'idle' })}
              disabled={saving}
              className="rounded border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
            >
              {tr('Cancel')}
            </button>
          </div>
        </div>
      ) : editing ? (
        // ---------- edit details ----------
        <div className="space-y-4">
          {fields.map((f) => (
            <label key={f.key} className="block text-sm">
              <span className="mb-1 block font-medium text-gray-700">{f.label}</span>
              {f.type === 'textarea' ? (
                <textarea
                  rows={4}
                  className={inputClass}
                  value={form[f.key] ?? ''}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                />
              ) : f.type === 'select' ? (
                <select
                  className={inputClass}
                  value={form[f.key] ?? ''}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                >
                  <option value="">—</option>
                  {f.options?.map((o) => (
                    <option key={o} value={o}>
                      {optionLabel(f.key, o)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type === 'number' ? 'number' : 'text'}
                  min={f.type === 'number' ? 0 : undefined}
                  className={inputClass}
                  value={form[f.key] ?? ''}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                />
              )}
            </label>
          ))}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={saving}
              className="rounded bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {saving ? tr('Saving…') : tr('Save')}
            </button>
            <button
              onClick={() => setEditing(false)}
              disabled={saving}
              className="rounded border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
            >
              {tr('Cancel')}
            </button>
          </div>
        </div>
      ) : (
        // ---------- read ----------
        <div className="space-y-4">
          {fields
            .filter((f) => f.key !== 'name' && f.key !== 'activity' && f.key !== 'provider_type')
            .map((f) => (
              <div key={f.key}>
                <div className="text-sm font-bold">{f.label}</div>
                <div className="mt-0.5 whitespace-pre-wrap text-sm">{renderValue(f, record[f.key])}</div>
              </div>
            ))}

          {kind === 'school' && !editing && !drawing && (
            <a href={`/school/${item.id}`} className="mb-3 block rounded-lg bg-teal-600 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-teal-700">
              {tr('Open school page')}
            </a>
          )}
          {kind === 'school' && !editing && !drawing && <SchoolPro schoolId={item.id} spots={spots} onSelectSpot={onSelectSpot} />}

          <WeatherCard lat={item.lat} lng={item.lng} activity={item.activity} />

          {kind === 'spot' && (activity.group === 'water' || activity.group === 'outdoors') && <FishSection spotId={item.id} />}

          {kind === 'spot' && <PhotoSection spotId={item.id} spotName={item.name} />}

          {(kind === 'school' || myRoutes.length > 0) && (
            <div>
              <div className="text-sm font-bold">
                {kind === 'school' ? tr('Boat routes') : tr('Reachable by boat from')}
              </div>
              <ul className="mt-1 space-y-1.5 text-sm">
                {myRoutes.length === 0 && <li className="text-gray-400">—</li>}
                {myRoutes.map((r) => (
                  <li key={r.id} className="flex items-start justify-between gap-2">
                    <div>
                      {kind === 'school' ? (
                        <button
                          onClick={() => onOpen({ kind: 'spot', id: r.spot_id })}
                          className="font-medium text-sky-700 hover:underline"
                        >
                          {spotName(r.spot_id)}
                        </button>
                      ) : (
                        <button
                          onClick={() => onOpen({ kind: 'school', id: r.school_id })}
                          className="font-medium text-orange-700 hover:underline"
                        >
                          {schoolName(r.school_id)}
                        </button>
                      )}
                      <span className="text-gray-600">
                        {' '}
                        · {r.duration_min ? tr('{durationmin} min', { durationmin: r.duration_min }) : tr('duration unknown')}
                      </span>
                      {r.notes && <div className="text-xs text-gray-500">{r.notes}</div>}
                    </div>
                    {kind === 'school' && canEdit && (
                      <button
                        onClick={() => deleteRoute(r)}
                        className="shrink-0 text-xs text-red-600 hover:underline"
                      >
                        {tr('Delete')}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {routeError && <p className="mt-1 text-xs text-red-600">{routeError}</p>}
              {kind === 'school' && canEdit && (
                <button
                  onClick={startRoute}
                  className="mt-2 rounded border border-sky-600 px-3 py-1.5 text-sm font-medium text-sky-700 hover:bg-sky-50"
                >
                  {tr('+ Add boat route')}
                </button>
              )}
            </div>
          )}

          {canEdit ? (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={startEdit}
                className="rounded bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
              >
                {tr('Edit details')}
              </button>
              {onStartMove && (
                <button
                  onClick={onStartMove}
                  title={tr('Unlock this pin, then drag it to the right place on the map')}
                  className="rounded border border-orange-500 px-4 py-2 text-sm font-medium text-orange-600 hover:bg-orange-500/10"
                >
                  {tr('Move pin')}
                </button>
              )}
            </div>
          ) : (
            hint && <p className="text-xs text-gray-400">{hint}</p>
          )}

          <ReviewsSection kind={kind} targetId={item.id} targetName={item.name} info={rating} onChanged={onReviewsChanged} />

          {isAdmin && (
            <div className="mt-6 border-t border-gray-200 pt-4">
              <div className="text-sm font-bold">{tr('Admin')}</div>
              <button
                onClick={deleteListing}
                disabled={deleting}
                className="mt-2 rounded border border-red-500 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-500/10 disabled:opacity-60"
              >
                {deleting ? tr('Deleting…') : kind === 'spot' ? tr('Delete this spot') : tr('Delete this school / shop')}
              </button>
              {deleteError && <p className="mt-2 text-xs text-red-600">{deleteError}</p>}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
