'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import controls from './controls.module.css';

export function RetryButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button type="button" className={`${controls.button} ${controls.secondary}`} disabled={pending} aria-busy={pending} onClick={() => startTransition(() => router.refresh())}>{pending ? 'Carregando…' : 'Tentar novamente'}</button>;
}
