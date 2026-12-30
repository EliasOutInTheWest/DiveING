'use client';

import Glyph from '@/components/Glyph';
import { useEffect, useMemo, useState } from 'react';
import { fetchAll } from '@/lib/fetchAll';
import { useDirtyFlag } from '@/components/DirtyContext';
import MediaPicker from '@/components/MediaPicker';
import { countryName } from '@/lib/countries';
import { tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type SpotOption = { id: string; name: string; country_code: string | null; activity: string | null };

type Props = {
  onClose: () => void;
  onUploaded: () => void;
};

// "Post" window of the feed: choose the dive spot, a photo or video and a caption
export default function UploadPanel({ onClose, onUploaded }: Props) {
  useLang();
  const [spots, setSpots] = useState<SpotOption[]>([]);
  const [search, setSearch] = useState('');
  const [spotId, setSpotId] = useState('');
  const [busy, setBusy] = useState(false);
  const [posted, setPosted] = useState(0);
  useDirtyFlag('feed-upload', busy);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await fetchAll<SpotOption>('spots', 'id,name,country_code,activity');
      data.sort((x, y) => x.name.localeCompare(y.name));
      if (!cancelled) setSpots(data);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? spots.filter((s) => s.name.toLowerCase().includes(q)) : spots;
    return list.slice(0, 40);
  }, [spots, search]);

  const chosen = spots.find((s) => s.id === spotId);

  function close() {
    if (busy) return;
    if (posted > 0) onUploaded();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3" onClick={close}>
      <div
        className="max-h-full w-full max-w-md overflow-auto rounded-lg bg-white p-4 text-sm text-gray-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{tr('New post')}</h2>
          <button onClick={close} className="text-gray-500 hover:text-gray-800" aria-label={tr('Close')}>
            ✕
          </button>
        </div>

        {/* 1) spot */}
        <div className="mt-3">
          <div className="font-medium text-gray-700">{tr('1. Where was it taken?')}</div>
          {chosen ? (
            <div className="mt-1 flex items-center justify-between rounded border border-sky-300 bg-sky-50 px-2 py-1.5">
              <span>
                <Glyph name={chosen.activity ?? 'diving'} size={16} className="mr-1 inline align-[-3px]" /> {chosen.name}
                {chosen.country_code ? ` (${countryName(chosen.country_code)})` : ''}
              </span>
              <button onClick={() => setSpotId('')} disabled={busy} className="text-xs text-sky-700 hover:underline">
                {tr('change')}
              </button>
            </div>
          ) : (
            <>
              <input
                type="text"
                placeholder={tr('Search a spot…')}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-gray-900"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <ul className="mt-1 max-h-40 overflow-auto rounded border border-gray-200">
                {matches.length === 0 && <li className="px-2 py-1.5 text-gray-400">{tr('No spot found.')}</li>}
                {matches.map((s) => (
                  <li key={s.id}>
                    <button
                      onClick={() => setSpotId(s.id)}
                      className="block w-full px-2 py-1.5 text-left hover:bg-sky-50"
                    >
                      <Glyph name={s.activity ?? 'diving'} size={16} className="mr-1 inline align-[-3px]" /> {s.name}
                      {s.country_code && <span className="text-gray-400"> · {countryName(s.country_code)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* 2) photos / videos, caption, post */}
        <div className="mt-4">
          <div className="font-medium text-gray-700">{tr('2. Photos or videos')}</div>
          <div className="mt-1">
            <MediaPicker spotId={spotId} spotName={chosen?.name} onBusy={setBusy} onUploaded={(n) => setPosted((p) => p + n)} />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button onClick={close} disabled={busy} className="rounded border border-gray-300 px-4 py-1.5 hover:bg-gray-50 disabled:opacity-50">
            {posted > 0 ? tr('Done') : tr('Cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
