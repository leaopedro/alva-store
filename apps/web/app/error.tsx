'use client';

import { InformationPage } from '../ui/information-page';
import controls from '../ui/controls.module.css';

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return <InformationPage title="Não foi possível carregar agora."><button type="button" className={`${controls.button} ${controls.secondary}`} onClick={() => retry()}>Tentar novamente</button></InformationPage>;
}
