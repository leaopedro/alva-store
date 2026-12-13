'use client';

import { useShopState } from '../../ui/shop-state';
import type { BagSnapshot } from './cart-client';
import styles from './bag.module.css';

type Issue = NonNullable<BagSnapshot['issue']>;
const messages: Partial<Record<Issue, string>> = {
  browser: 'Seu navegador não oferece a coordenação necessária para editar a sacola. Você pode consultar os itens.',
  storage: 'Seu navegador não permite salvar a recuperação da sacola. Você pode consultar os itens, mas não pode editá-los.',
  storage_lost: 'Os dados de recuperação da sacola foram perdidos. Você pode consultar os itens, mas não pode editá-los.',
  cookie_lost: 'A sessão da sua sacola foi perdida.',
  cart_invalid: 'Não foi possível validar a sessão da sacola.',
  cart_missing: 'Sua sacola não está mais disponível.',
  cart_locked: 'Sua sacola está bloqueada no momento.',
  cart_conflict: 'A sacola mudou. Revise os itens antes de continuar.',
  invalid_variant: 'Esta opção não está disponível.',
  price_changed: 'O preço mudou. Atualize o produto antes de adicionar.',
  quantity_limit: 'Esta quantidade não está disponível.',
  rate_limited: 'Aguarde um momento antes de consultar a sacola novamente.',
  unconfirmed: 'Não foi possível confirmar a alteração.',
};

export function bagIssueMessage(issue: Issue) {
  return messages[issue] ?? 'Não foi possível consultar ou atualizar a sacola agora.';
}

export function bagEditingBlocked(bag: BagSnapshot) {
  return bag.loading || bag.working || bag.pending || bag.coolingDown || (
    bag.issue !== undefined && ['browser', 'storage', 'storage_lost', 'cookie_lost', 'cart_invalid', 'cart_missing', 'cart_locked'].includes(bag.issue)
  );
}

export function BagFeedback() {
  const { bag, cart } = useShopState();
  if (bag.loading || bag.working) {
    return <p role="status" className={styles.notice}>{bag.loading ? 'Carregando sua sacola…' : 'Atualizando sua sacola…'}</p>;
  }
  if (!bag.issue) return null;
  return <div className={styles.recovery}>
    <p role="alert">{bagIssueMessage(bag.issue)}</p>
    {bag.pending && <p>Consulte a sacola para verificar os itens antes de continuar.</p>}
    {(bag.issue === 'cart_invalid' || bag.issue === 'cart_missing') && <p>A sacola precisa ser recuperada antes de receber alterações.</p>}
    {bag.coolingDown && <p role="status">Aguarde antes de tentar novamente.</p>}
    <div className={styles.recoveryActions}>
      <button type="button" disabled={bag.coolingDown} onClick={() => { void cart.refresh(); }}>Consultar sacola</button>
      {bag.canRetryWrite && <button type="button" disabled={bag.coolingDown} onClick={() => { void cart.retryWrite(); }}>Tentar alteração novamente</button>}
      {bag.issue === 'cookie_lost' && !bag.pending && <button type="button" onClick={() => { void cart.acknowledgeLoss(); }}>Reconhecer perda</button>}
    </div>
  </div>;
}
