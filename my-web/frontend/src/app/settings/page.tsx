'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { LABELS } from '@/constants/labels';
export default function SettingsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/?tab=settings');
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-slate-950">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-bold text-gray-500">{LABELS.UI.SETTINGS_PAGE.REDIRECTING}</p>
      </div>
    </div>
  );
}

