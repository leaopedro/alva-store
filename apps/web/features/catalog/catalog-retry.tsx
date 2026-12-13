'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import controls from '../../ui/controls.module.css';

export function CatalogRetry({ retryAfterSeconds = 0 }: { retryAfterSeconds?: number }) {
  const router = useRouter();
  const [waiting, setWaiting] = useState(retryAfterSeconds > 0);
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    if (retryAfterSeconds <= 0) { setWaiting(false); return; }
    if (pending) return;
    setWaiting(true);
    const timer = window.setTimeout(() => setWaiting(false), retryAfterSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [retryAfterSeconds, pending]);
  return <>{waiting && <p role="status">Aguarde um momento antes de tentar novamente.</p>}<button type="button" className={`${controls.button} ${controls.secondary}`} disabled={waiting || pending} onClick={() => startTransition(() => router.refresh())}>{pending ? 'Carregando…' : 'Tentar novamente'}</button></>;
}
