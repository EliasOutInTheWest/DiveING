'use client';

import { useState } from 'react';
import DiverFinder from '@/components/social/DiverFinder';
import PeopleSearch from '@/components/social/PeopleSearch';
import { tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

export default function PeopleTabs() {
  useLang();
  const [tab, setTab] = useState<'search' | 'finder'>('search');
  return (
    <div>
      <div role="tablist" className="mb-4 flex border-b border-gray-200">
        {([['search', tr('Search')], ['finder', tr('Diver finder')]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 border-b-2 py-2.5 text-sm font-semibold ${tab === k ? 'border-sky-600 text-sky-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{l}</button>
        ))}
      </div>
      {tab === 'search' ? <PeopleSearch /> : <DiverFinder />}
    </div>
  );
}
