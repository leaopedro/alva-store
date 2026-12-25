'use client';

import { useShopState } from '../../ui/shop-state';
import { canDiscardSession, type BagSnapshot } from './cart-client';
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
  return bag.loading || bag.working || bag.pending || bag.coolingDown || bag.cart?.locked === true || (
    bag.issue !== undefined && ['browser', 'storage', 'storage_lost', 'cookie_lost', 'cart_invalid', 'cart_missing', 'cart_locked'].includes(bag.issue)
  );
}

export function BagFeedback() {
  const { bag, cart, commerceMode } = useShopState();
  if (bag.loading || bag.working) {
    return <p role="status" className={styles.notice}>{bag.loading ? 'Carregando sua sacola…' : 'Atualizando sua sacola…'}</p>;
  }
  const staleSession = canDiscardSession(bag.issue);
  const locked = !staleSession && bag.issue !== 'cookie_lost' && (bag.cart?.locked === true || bag.issue === 'cart_locked');
  const issue = bag.issue ?? (locked ? 'cart_locked' : undefined);
  if (!issue) return null;
  const canDiscard = !bag.pending && staleSession;
  return <div className={styles.recovery}>
    <p role="alert">{bagIssueMessage(issue)}</p>
    {locked && issue !== 'cart_locked' && <p>{bagIssueMessage('cart_locked')}</p>}
    {bag.pendingCheckout
      ? <p>O handoff do checkout ficou sem confirmação. Retome o checkout existente antes de alterar a sacola.</p>
      : bag.pending && <p>Consulte a sacola para verificar os itens antes de continuar.</p>}
    {canDiscard && <p>Descarte a sessão indisponível para voltar a adicionar produtos à sacola.</p>}
    {bag.coolingDown && <p role="status">Aguarde antes de tentar novamente.</p>}
    <div className={styles.recoveryActions}>
      <button type="button" disabled={bag.coolingDown} onClick={() => { void cart.refresh(); }}>Consultar sacola</button>
      {bag.pendingCheckout && commerceMode === 'shopify-test' && <button type="button" disabled={bag.working} onClick={() => { void cart.resumeCheckout(); }}>Retomar checkout existente</button>}
      {bag.canRetryWrite && !locked && <button type="button" disabled={bag.coolingDown} onClick={() => { void cart.retryWrite(bag.pendingIntentId); }}>Tentar alteração novamente</button>}
      {bag.pending && bag.issue === 'rate_limited' && <button type="button" disabled={bag.coolingDown} onClick={() => { void cart.abandonRejectedWrite(bag.pendingIntentId); }}>Desistir desta alteração</button>}
      {issue === 'cookie_lost' && !bag.pending && !locked && <button type="button" onClick={() => { void cart.acknowledgeLoss(); }}>Reconhecer perda</button>}
      {canDiscard && <button type="button" disabled={bag.coolingDown} onClick={() => { void cart.discardSession(); }}>Descartar sessão de demonstração</button>}
    </div>
  </div>;
}
