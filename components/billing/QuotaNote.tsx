'use client';

import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { fmtDate, PLAN } from '@/lib/billing';
import { tr } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';

// "7 of 10 free uploads left this month". Not shown for Plus members and admins.
export default function QuotaNote({ className = '' }: { className?: string }) {
  useLang();
  const { isPlus, quota } = useAuth();
  if (isPlus || !quota) return null;
  const left = quota.remaining ?? 0;
  return (
    <p className={`text-xs ${left === 0 ? 'text-amber-700' : 'text-gray-500'} ${className}`}>
      {trx('<1>{left} of {limit}</1> free uploads left this month{x}. <2>{name}: unlimited</2>', [<b className="text-gray-700" />, <Link href="/subscribe" className="font-medium text-sky-700 hover:underline" />], { left, limit: quota.limit, x: quota.resets_at ? tr(' (new ones on {fmtDate})', { fmtDate: fmtDate(quota.resets_at) }) : '', name: PLAN.name })}
    </p>
  );
}
