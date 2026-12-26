# ALVA — desenho técnico de baixo nível

**Status: execução local autorizada por D13 em 2026-12-10; desenho aceito sujeito às qualificações explícitas.** A [especificação funcional](../ALVA_Especificacao_UI_UX_Funcional.md) mantém os comportamentos e IDs de aceitação. O [contexto](planning-context.md) concentra decisões aceitas, evidências e pendências; este documento escolhe somente a forma técnica proposta. As declarações abaixo de ausência de código/comandos/testes descrevem a elaboração do desenho. A execução atual fica no [estado de execução](execution-state.md), os controles em [verificação](verification.md) e os vínculos concretos no [registro de configuração](configuration.md); nenhuma observação local comprova configuração hospedada.

## 1. Base aceita e escolhas abertas

D01–D18 definem uma loja operacional pt-BR/BRL com frontend independente, checkout e confirmação/acompanhamento S09 hospedados, variantes e conjuntos fixos comuns, entrega/retirada e Pix/cartão. D10 escolhe **Vercel + Railway** no lugar da proposta Astro/Cloudflare. A meta de planejamento é **R$350/mês**, sem autorização de gastos. D03 substitui a composição de checkout próprio sugerida na especificação §11.2 e preserva resultados e recuperação.

Shopify é o provedor de comércio selecionado em D16. O acesso à API, os domínios e os meios de pagamento e teste ainda exigem qualificação em O04. D18 substitui a referência de ERP de D04 e atribui a Pedro a operação das vendas presenciais, o objetivo comercial de estoque compartilhado de D05 e a emissão de documentos fiscais. O S13 permanece no escopo até O08 ser resolvida explicitamente. D13 autoriza implementação e verificação locais reversíveis. Criação de conta, configuração do provedor, assinaturas, publicação e compras de teste exigem autorização separada. [Contexto de planejamento](planning-context.md)

## 2. Aplicação e módulos

Recomenda-se **Next.js App Router + React + TypeScript na Vercel** e **um serviço Fastify + TypeScript em Node.js na Railway**, em um workspace pnpm. São dois deploys de um mesmo produto. O frontend possui uma fachada HTTP pequena. A API Railway detém a política comercial, o adaptador Shopify e a criptografia de sacola e revisão. A v1 usa os dados e a administração do Shopify. O runtime ALVA dispensa banco, volume persistente, Redis, fila e painel administrativo próprios.

| Alternativa significativa | Avaliação |
| --- | --- |
| Next.js/Vercel + Fastify/Railway — recomendada | Caminho nativo do frontend, SSR de catálogo e rotas permanentes; API Node pequena com validação, limites e logs explícitos. Reutiliza TypeScript e esquemas sem duplicar regras. Custa uma chamada adicional e exige compatibilidade entre deploys. |
| Next.js completo somente na Vercel | Um deploy e menos transporte satisfariam a necessidade técnica atual, mas não usam a divisão de hosts solicitada. Não adicionar banco ou jobs à Railway apenas para justificar sua presença. Reconsiderar só se o usuário retirar essa preferência. |
| Astro + React na Vercel, API na Railway | Viável para conteúdo predominantemente estático, mas ilhas e estado compartilhado acrescentam coordenação nesta loja com sacola/overlays globais. A antiga vantagem de runtime Cloudflare não se aplica à nova infraestrutura. |

[Next.js na Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs) e o [guia Fastify da Railway](https://railway.com/guides/fastify) documentam os caminhos de hospedagem. Escolher versões estáveis suportadas em comum de Node LTS, Next, React, Fastify, pnpm, Zod e `jose` quando houver autorização de execução; a versão local de Node não escolhe a produção. Não se exige adapter Cloudflare, vinext, Nx, Turborepo ou orquestrador de serviços.

| Fronteira | Responsabilidade |
| --- | --- |
| `ui` | Tokens, marca, controles, cards, estados acessíveis; não conhece contratos externos. |
| `navigation` | URL, histórico, restauração de listagem/rolagem e exclusão entre overlays. |
| `catalog` | Consulta, normalização e apresentação de produtos; seleção resolve uma variante real. |
| `favorites` | IDs de produtos no navegador; independente de filtros e sacola. |
| `cart` | Snapshot canônico, intenção de quantidade, reconciliação e bloqueios de compra. |
| `checkout` | Revisão e handoff seguro; não recebe dados de cartão nem calcula pagamento. |
| `web/server/api-facade` | Transporte allowlisted Vercel → Railway, autenticação de serviço, cabeçalhos/cookies seguros e deadlines; não calcula nem decide comércio. |
| `api/commerce` | Único adaptador do fornecedor: autenticação, normalização, políticas, erros e limites. |
| `api/cart` / `api/checkout` | Cookie protegido, revisão canônica, recuperação e validação de destino; somente Railway possui as chaves. |
| `contracts` | Esquemas Zod e tipos inferidos de requisições/respostas ALVA, utilizáveis no navegador e nos dois servidores; sem tipos do fornecedor ou segredos. |
| `content` / `newsletter` | Conteúdo aprovado e cadastro confirmado; destino gerenciado ainda pendente. |

Árvore proposta; nomes representam fronteiras, não arquivos já existentes:

```text
apps/
  web/                    Next.js / projeto Vercel
    app/                  páginas, layouts e api/* explícitos
    features/             navigation/catalog/product/favorites/cart/checkout
    ui/                   tokens, primitivas e composição visual
    server/               cliente Railway/fachada; server-only
    public/               ativos aprovados
  api/                    Fastify / serviço Railway
    src/                  rotas, cart, checkout, commerce, newsletter
packages/
  contracts/              esquemas de wire + tipos inferidos; sem runtime privado
```

Server Components renderizam conteúdo editorial, catálogo inicial e metadados públicos. Um provider React cliente no shell compartilhado mantém favoritos, apresentação da sacola e overlays entre rotas; não há ilhas Astro nem necessidade de Nano Stores. A sacola privada é consultada após hidratação. O HTML público nunca inclui cookie, linhas pessoais ou badge de outro comprador; `/checkout` oferece shell neutro e carrega a revisão privada pelo mesmo cliente. Cada requisição Railway tem seu próprio contexto. Módulos podem compartilhar conexões/configuração imutável, nunca sacola, cabeçalhos, cookie ou resposta pessoal.

CSS nativo + CSS Modules e variáveis semânticas da fonte são suficientes para a identidade ALVA; evitar kit visual que imponha cores, geometria ou composição distintas. Primitivas acessíveis pequenas podem ser avaliadas para diálogo/foco, sem terceirizar a fidelidade visual. Não se propõe design system externo, CMS ou gerenciador global de estado adicional.

```mermaid
flowchart LR
    B[Navegador] -->|HTTPS mesma origem| W[Next.js / Vercel]
    W -->|HTTPS autenticado / contratos v1| A[Fastify / Railway]
    A --> C[Shopify]
    B -->|handoff validado| H[Checkout e S09 hospedados]
```

A [rede privada Railway](https://docs.railway.com/networking/private-networking) comunica serviços do mesmo projeto/ambiente; Vercel não pertence a essa rede. O enlace usa o [ingresso HTTPS público Railway](https://docs.railway.com/networking/public-networking) autenticado, não um hostname `.railway.internal` nem CORS com credenciais no navegador. Preferir uma instância pequena da API e regiões disponíveis próximas entre si; medir latência/custo antes de fixar localização. Memória do processo não é persistência, lock distribuído ou controle de emergência.

## 3. Propriedade e direção dos dados

**Autoridade do comércio online.** Shopify é a fonte de catálogo, mídia, SKUs, preços publicados, saldo vendável online, sacolas, pedidos e expedição ou retirada. Shopify registra o status do pedido. Appmax processa os pagamentos no fluxo hospedado a qualificar. No Pix Transparente, Appmax documenta que o pedido Shopify é criado após a confirmação do pagamento. T32 e T41 verificam a disponibilidade e o estado apresentado ao comprador durante esse intervalo na configuração real. ALVA lê o saldo publicado no Shopify e revalida preço e disponibilidade no checkout. Pedro é responsável pelo saldo disponibilizado à loja online e por conciliar externamente qualquer efeito de uma venda presencial. A integração de ERP, POS e emissão fiscal fica fora do escopo de engenharia de ALVA. [Qualificação dos pagamentos](provider-qualification.md#owner-supplied-payments-screen)

Cada unidade vendável associa um SKU único do Shopify a um `variantId` estável. ID, SKU e slug são distintos. Preservar essa identidade ao mudar nome, posição ou tamanho. Favoritos usam `productId` e linhas usam `variantId`. Mudança de slug preserva identidade e exige redirecionamento aprovado. Um conjunto fixo vendido como unidade tem SKU e saldo próprios, como produto comum. Os produtos reais de O07 ainda precisam provar esse mapeamento e o saldo aprovado para venda online.

URL possui filtros e ordenação; navegador possui favoritos e estado transitório dos overlays. Provedor possui linhas, preços e totais da sacola. Snapshot local serve à continuidade visual, nunca autoriza venda. Armazenamento indisponível não pode quebrar navegação; explicar quando favoritos não puderem ser preservados (CA-FAV-01–03).

## 4. Rotas, URL e histórico

Proposta: `/`, `/colecao?categoria=pratas&q=…&ordem=menor-preco`, `/produto/:slug`, `/favoritos`, `/entregas-e-trocas`, `/contato` e `/checkout`. Home contém coleção e `#sobre`; CTA rola até coleção. Busca confirmada navega à coleção, limpa categoria/favoritos e preserva sacola. Categorias e ordenações são allowlists; parâmetros inválidos recebem defaults canônicos. “Novidades” continua Tudo sem regra aprovada.

Produto aberto na listagem faz `pushState` da URL permanente, mantendo contexto e posição no histórico. Fechar usa retorno apenas quando essa entrada foi criada pela aplicação; acesso direto renderiza página completa e oferece catálogo. Voltar/avançar reconstitui o estado. Busca, menu e sacola usam estado de histórico sem credenciais na URL; abrir uma camada substitui a anterior. O gerenciador restaura foco, scroll e `inert` do fundo (CA-NAV-01–03, CA-SHELL-03, CA-DS-03).

Filtros operam juntos; contador representa resultado completo, não tamanho da página. Preflight deve provar busca sem acentos, ordem editorial, preços e total. Um catálogo integral normalizado no servidor só é alternativa se O07 demonstrar volume adequado; paginação e limites não serão inventados para esconder incompatibilidade (CA-CAT-02–03, CA-BUSCA-01–04).

## 5. Contratos de domínio propostos

Uso esperado pelo detalhe e drawer; TypeScript abaixo é texto de design:

```ts
const result = await cart.addOne(selected.id);
// Caller recebe sacola canônica ou estado recuperável; nunca um ID secreto.
if (result.kind === 'ready') overlays.openCart();
```

```ts
type ProductId = string; type VariantId = string;
type Money = { currency: 'BRL'; minor: number }; // centavos inteiros seguros
type Image = { url: string; alt: string; width: number; height: number };
type Variant = {
  id: VariantId; sku: string;
  options: { name: string; value: string }[];
  price: Money; availability: 'available' | 'unavailable';
};
type Product = {
  id: ProductId; slug: string; name: string; category: string;
  description: string; images: Image[]; variants: Variant[];
  decorativeSwatches: { label: string; color: string }[];
  tags: string[]; characteristics: { label: string; value: string }[];
};
type CartView = {
  context: string; // tag de contexto; não é credencial nativa
  lines: { lineRef: string; editable: boolean; editRestriction?: string;
    variantId: VariantId; productId: ProductId; name: string;
    optionsLabel: string; image?: Image; quantity: number;
    unitPrice: Money; lineTotal: Money; valid: boolean }[];
  subtotal: Money; units: number; requiresReview: boolean; reviewToken: string;
};
type CartResult =
  | { kind: 'ready'; cart: CartView }
  | { kind: 'review'; cart: CartView; reasons: string[] }
  | { kind: 'locked' | 'unresolved'; message: string }
  | { kind: 'retryable'; retryAfterSeconds?: number };
interface CartClient {
  read(): Promise<CartResult>;
  addOne(variantId: VariantId): Promise<CartResult>;
  setQuantity(target: { lineRef: string; quantity: number; reviewToken: string }): Promise<CartResult>;
  beginCheckout(): Promise<CartResult | { kind: 'redirect'; url: string }>;
}
```

Quantidade é inteiro não negativo; zero remove. `addOne` deriva o alvo dentro da coordenação descrita abaixo; seleção resolve `variantId`, não descrição livre. `lineRef` preserva identidade opaca da linha nativa; variante não substitui essa identidade. Linhas não editáveis conservam instrução nativa; correspondência ambígua exige revisão. `ready` exige efeito canônico pretendido; conflito/preço/estoque exige revisão antes de sucesso. Adaptador converte decimal monetário exatamente para centavos, rejeita negativo, moeda diferente ou precisão incompatível. Não usa ponto flutuante para dinheiro. Totais retornados prevalecem; `Intl.NumberFormat` apenas apresenta BRL. Preço variável no card reflete faixa real. Esses contratos preservam CA-PDP-01–07 e CA-CART-01–05.

**Fronteira de renderização SEC2-01:** nomes, descrições, tags, labels e texto alternativo externos são texto escapado, não HTML executável. Este desenho não exige rich text; qualquer necessidade posterior de HTML precisa de sanitização explícita antes da renderização. Mídia remota aceita somente HTTPS em hosts de origem configurados; swatches aceitam formato de cor validado, nunca CSS arbitrário. Se houver transformação/fetch remoto no servidor, validar cada destino e redirecionamento contra a mesma allowlist e limites; nenhum URL fornecido pelo cliente vira um proxy aberto. Fixtures hostis devem provar ausência de execução de script, links perigosos e injeção de estilo, inclusive em cards, detalhe, busca e sacola.

## 6. API privada da própria loja

Os caminhos seguintes são **propostas ALVA**, não endpoints da Shopify. JSON de erro usa código estável, mensagem segura, referência aleatória de diagnóstico e espera opcional; nunca expor o objeto bruto do provedor.

| Contrato | Entrada → saída |
| --- | --- |
| `GET /api/catalog` | filtros/ordenação/cursor → produtos, total comprovado, próximo cursor |
| `GET /api/products/:slug` | slug → produto ou 404 de página |
| `GET /api/cart` | cookie → sacola/estado; sem cookie retorna vazia, sem criar |
| `POST /api/cart` | primeiro alvo `{variantId, quantity, context}` → criação confirmada e cookie |
| `POST /api/cart/lines` | `{variantId, quantity, reviewToken, context}` → acrescentar variante à sacola existente com alvo absoluto |
| `POST /api/cart/recovery` (fixture) | JSON vazio e ação explícita após falha definitiva de sessão → expira apenas cookie fixture inválido ou sem sacola, devolve visão vazia, sem criar sacola |
| `PUT /api/cart/lines/:lineRef` | `{quantity, reviewToken, context}` → sacola canônica/estado |
| `POST /api/checkout` | `{reviewToken}` → revisão ou URL validada; sem preço/URL arbitrários |
| `GET /api/checkout/continuation` | cookie protegido → URL previamente validada de compra existente, ou recuperação indisponível; nunca inicia checkout |
| `POST /api/newsletter` | e-mail e referência da política → confirmado/já cadastrado/falha |

`reviewToken` é assinatura com validade limitada do snapshot exibido, vinculada à sacola; servidor compara com nova leitura antes do handoff, sem persistência própria. Divergência devolve revisão; checkout hospedado ainda precisa validar seu total final. A rota de criação recusa substituir uma sacola já presente; `addOne` em sacola existente usa a rota de linhas após leitura coordenada, incluindo uma variante ainda ausente. Newsletter exige processo gerenciado comprovado e custo compatível, ainda desconhecidos; não adicionar base ou automação de marketing para preencher essa lacuna. CA-NEWS-02 impede sucesso fictício.

### 6.1 Fachada de mesma origem e fronteira de confiança

Os Route Handlers Node da Vercel mapeiam apenas a tabela acima para rotas Railway explícitas sob `/internal/v1`. A fachada não é um proxy por URL/path arbitrário e não importa o adaptador. Nenhum rewrite amplo, Server Action, renderização RSC, middleware, GET, tarefa agendada ou webhook inicia checkout. O único ingresso ALVA capaz de iniciar um novo handoff é `POST /api/checkout`; a rota de continuação apenas recupera destino já conhecido. Mesmo regras de comércio simples permanecem na Railway para evitar dois donos da verdade.

Cada chamada ao Fastify usa HTTPS em hostname fixo configurado, sem seguir redirects, e uma credencial de serviço opaca, forte e separada por ambiente. A Railway autentica antes de atender qualquer rota de negócio; conhecer hostname, `Origin` ou IP não concede acesso. Autenticação de serviço é a única categoria de segredo de aplicação necessária na Vercel, nunca `NEXT_PUBLIC_*`; credenciais de fornecedor, chaves JWE e assinatura de revisão ficam exclusivamente na Railway. Chamadas de catálogo SSR usam escopo de leitura; o caminho privado da fachada usa o escopo de operações permitido. Autorização não depende de CORS, IP dinâmico da Vercel ou `trustProxy: true` irrestrito.

Allowlist de entrada: método/rota conhecidos, query normalizada, JSON validado pelo esquema compartilhado, cookies ALVA esperados e somente atribuição explicitamente aprovada. Descartar `Authorization`, `Host`, `Forwarded`, `X-Forwarded-*`, cabeçalhos `X-Alva-*` e cookies extras fornecidos pelo navegador; construir os cabeçalhos internos. Não encaminhar hop-by-hop, cookies Vercel de autenticação/proteção ou proteção-bypass. O hostname/origem pública vem da allowlist do ambiente, nunca de um `Host` encaminhado sem validação.

Toda escrita exige `Origin` exatamente igual à origem ALVA admitida, JSON e limites de corpo; `Sec-Fetch-Site`, quando presente, precisa ser `same-origin`. Rejeitar escrita sem origem válida, forms simples e método alternativo. A Railway repete a validação usando somente o contexto reconstruído pela fachada autenticada. `SameSite=Lax` é defesa adicional, não substituto de CSRF. As rotas privadas não têm CORS de navegador. Em desenvolvimento, origens locais são explicitamente isoladas; previews não recebem acesso ao comércio de produção.

Para rate accounting do fornecedor e para cumprir a exigência Shopify em chamadas Storefront API causadas por tráfego comprador, a fachada extrai e valida um único IP do cabeçalho de cliente fornecido pela Vercel, como `x-vercel-forwarded-for`, e envia campo interno próprio. A Storefront API exige esse IP no cabeçalho case-sensitive `Shopify-Storefront-Buyer-IP` para chamadas do lado servidor decorrentes de tráfego comprador; a Vercel deve definir o valor, e a fachada deve reconstruí-lo após remover qualquer entrada do navegador. A API só aceita o campo interno de serviço autenticado e nunca usa uma cadeia arbitrária do cliente nem o IP de saída compartilhado da Railway como comprador. A [referência Vercel de cabeçalhos](https://vercel.com/docs/headers/request-headers) documenta os cabeçalhos fornecidos pela plataforma e suas exceções; outra proxy antes da Vercel reabre a qualificação. Se não houver IP confiável, não encaminhar uma requisição de comprador à Shopify: responder indisponibilidade segura e manter T31 bloqueado até resolver a origem, sem omitir ou inventar o valor. Chamadas estáticas/de build sem tráfego comprador não usam esse cabeçalho. IP não vira identidade, permissão ou log permanente desnecessário.

Allowlist de saída: JSON ALVA validado, status previsto, `Content-Type`, referência de diagnóstico, `Retry-After` validado e cookies privados permitidos. A API Railway produz `Set-Cookie` para o host ALVA, sem `Domain`; a fachada preserva linhas separadas, nomes/flags exigidos, expiração e tamanho, sem recriptografar nem renovar por conta própria. Nunca encaminhar `Set-Cookie` bruto do fornecedor, `Location` não validado ou erro interno. O navegador recebe apenas o envelope opaco; ler ou modificar sua política pertence à Railway.

### 6.2 Deadlines, schemas e dois deploys

Propõe-se orçamento inicial de até 8s por chamada ao fornecedor, 10s na API, 12s na fachada e 15s no cliente; são defaults de desenho a qualificar, não limites alegados das plataformas. O deadline interno sempre termina antes do externo, com limites finitos de corpo/resposta e duração real medida sob O11. Cancelar uma conexão não prova cancelamento no fornecedor. **Nenhuma camada repete automaticamente escrita de sacola, criação de checkout ou newsletter após timeout/5xx**; a intenção permanece indeterminada conforme §7. Leitura idempotente pode ter retry limitado, com `Retry-After` e dentro do mesmo orçamento. Falhas de autenticação entre hosts tornam o serviço indisponível para a UI, sem expor detalhes de login do servidor.

O pacote `contracts` é a fonte dos esquemas Zod e tipos inferidos do wire; esquemas validam entradas/saídas reais nos limites, não apenas compilação TypeScript. Fastify pode consumir a integração de validação compatível escolhida no bootstrap; não manter manualmente um segundo modelo divergente de JSON Schema. Campos de domínio pertencem à API; a fachada só valida formato/transporte. Não expor cliente ORM, objeto nativo do fornecedor ou tipos Fastify/Next ao navegador.

O wire interno é versionado (`v1`); mudanças compatíveis são aditivas. A API atende os clientes Vercel e abas ainda suportados, inclusive a versão anterior elegível a rollback. Novo campo obrigatório/semântica incompatível exige nova versão e transição explícita; estado desconhecido falha para revisão segura, nunca sucesso. A matriz de release registra pares web/API e formatos de cookie/review token/chaves aceitos. Um workspace e lockfile comuns não tornam os deploys atômicos. Publicar API compatível antes de um novo cliente e manter a compatibilidade dos pares restauráveis; não remover um protocolo/chave enquanto um rollback ou compra existente ainda depende dele. Rollback do frontend não reverte ordens, estoque ou configuração comercial.

**Incremento sintético T31 — contrato da sacola v2.** `v1` continua preservado para fixtures e abas/rollbacks ainda compatíveis. O cliente pode solicitar `X-Alva-Cart-Version: v2`; a fachada valida e encaminha `x-alva-cart-contract: v2` à Railway, que seleciona o esquema correspondente. Ausência significa `v1` para compatibilidade; versão desconhecida falha antes de executar a operação.

O contrato v2 leva em centavos BRL os valores canônicos de linha (`amountPerQuantity`, `subtotalAmount`, `totalAmount`) e de sacola (`checkoutChargeAmount`, `subtotalAmount`, `totalAmount`), mantendo as estimativas informadas pela Shopify e sem derivar totais por aritmética de preço unitário. Ele preserva alocações/aplicações/códigos de desconto e cartões-presente aplicados; para cartões-presente, só expõe os últimos caracteres e os valores debitado, aplicado e saldo, nunca ID ou código completo. Representa `canUpdateQuantity` e `canRemove` separadamente; definir quantidade zero exige `canRemove`. O receipt de revisão vincula versão, identidade, revisão, intenção, valores, permissões e ajustes. A interface só apresenta as ações autorizadas e separa subtotal e total. O valor de cobrança permanece em campo próprio no contrato v2 e no receipt. A demonstração omite esse valor enquanto a finalização está desabilitada. [Custo da sacola](https://shopify.dev/docs/api/storefront/2026-10/objects/CartCost) · [Custo da linha](https://shopify.dev/docs/api/storefront/2026-10/objects/CartLineCost) · [Permissões da linha](https://shopify.dev/docs/api/storefront/2026-10/objects/CartLineInstructions) · [Cartões-presente aplicados](https://shopify.dev/docs/api/storefront/2026-10/objects/AppliedGiftCard)

O mapper sintético Railway [shopify-cart-view.ts](../apps/api/src/commerce/shopify-cart-view.ts) exige a página completa e associação exata de produto/variante/opções. Gera `lineRef` HMAC opaco, resolve a linha só contra sacola fresca e verifica a permissão da ação antes de devolver o ID nativo dentro do servidor. `context`, revisão, intenção, estado de revisão e receipt são metadados que o chamador deve derivar da cookie/receipt autenticados. O mapper não prova essa origem e não está ligado a uma rota nem a um adaptador em produção.

Esta implementação local foi verificada apenas com fixtures sintéticas. A fachada ainda não consome um adaptador Shopify. Antes de ativação em ambiente real, revisar implantação API primeiro, compatibilidade de abas antigas e rollback entre hosts, identidade/receipts entre versões, e prova completa de remoção após leitura coerente. Compras ambíguas continuam bloqueadas até que a reconciliação de §7 seja provada; valores, permissões, identificadores privados e capacidades nativas Shopify permanecem na Railway.

A prova de remoção exige uma leitura coerente e completa da sacola. A prova de uma escrita segue §7 e não decorre apenas de uma quantidade correspondente ou de um payload aceito. Antes de adotar o contrato, revisar implantação API primeiro, recuperação entre versões, aba legada, pareamento de cookies e tokens e rollback. A versão legada, se indisponível em operação live, deve falhar antes de mutar a sacola ou o cookie. Identificadores nativos da sacola e das linhas, credenciais, respostas brutas e a URL de checkout fora do handoff validado permanecem na Railway.

### 6.3 Limites de abuso no ingresso público — SECOPS4-01

A fachada é pública: scripts podem enviar `Origin` válido e JSON sem usar a interface. Autenticação Vercel–Railway protege o segundo salto, mas não limita esse tráfego. O desenho seleciona **rate limiting nativo no WAF do projeto Vercel, administrado pelo dashboard**, antes da execução da fachada e de trabalho evitável na Railway/fornecedor. Qualificar regras proporcionais por classe de rota, priorizando criação/alteração de sacola, início de checkout, newsletter e catálogo/busca que provoquem trabalho remoto. Elas são distintas do deny emergencial de §10.3 e nunca podem criar um bypass desse stop.

A [referência WAF](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) permite fixed window e chaves IP; seus contadores regionais não equivalem a um limite global. Não assumir token bucket Enterprise, chaves arbitrárias, limite financeiro absoluto ou cobertura de aliases. T30 comprova elegibilidade/custo/regras disponíveis; O11 define e aceita limites de produção, comportamento no excesso e impacto em compradores legítimos, inclusive redes compartilhadas. Experimentos isolados podem usar limites de teste explicitamente autorizados, sem aprovar os de produção. Não adicionar Redis, banco ou serviço de limiter por padrão; capacidade insuficiente reabre o desenho.

T31 prova com HTTP bruto e origem aparentemente válida que a regra realmente bloqueia antes da fachada/API/provedor, incluindo os ingressos de produção e aliases relevantes, troca de cookies e retomada legítima. T50/T51 repetem para newsletter quando seu destino real existir. Respostas 429/403 do edge não precisam ter JSON ALVA: o cliente reconhece status/conteúdo de forma segura e apresenta espera/recuperação, sem erro de parsing nem sucesso fictício. Honrar `Retry-After` somente quando válido e sem loop de retry. Um bloqueio novo não resolve uma escrita anterior indeterminada: preservar §7. O ensaio observa ausência de trabalho remoto evitável e confirma a precedência do stop; não basta regra em modo Log, mock de 429 ou espera no navegador. Caps/alertas de gasto e limites do fornecedor continuam complementares.

## 7. Sacola, concorrência e recuperação

O adaptador deve cumprir as [restrições documentadas no contexto §4.2](planning-context.md#42-cart-contract-constraints). Cookie proposto `__Host-alva-cart`, `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, sem `Domain`, contém envelope autenticado e confidencial para cart ID, contexto e expiração. Proposta técnica SEC2-02: JWE por implementação mantida para Node, como [`jose`](https://github.com/panva/jose), com algoritmo fixo permitido (`dir`/`A256GCM`), chave de servidor somente Railway, separada por ambiente e vínculo à loja/hostname público ALVA. Pin e compatibilidade são comprovados em T00/T21; não implementar cifra própria. Um cookie somente assinado deixa a credencial legível e não atende a esta proposta. Validar autenticação, versão, contexto e validade antes de qualquer acesso ao fornecedor; adulteração, truncamento ou expiração devolvem estado seguro de recuperação, sem chamada com identidade arbitrária nem reposição automática. Rotação/chaves anteriores e validade precisam preservar o fluxo documentado de compras existentes e os pares restauráveis dos dois hosts; nenhuma chave ou valor de cookie aparece no manifesto.

Cart ID nunca chega a localStorage, URL compartilhável, HTML público ou logs. `reviewToken` vincula o cart ID internamente no cálculo autenticado, mas não o codifica em payload legível pelo navegador. Context tags não autorizam acesso. Endpoints de escrita verificam origem, conteúdo JSON e limites; cookies não substituem proteção contra CSRF. Somente cookies de atribuição expressamente permitidos podem ser encaminhados ao fornecedor; o cookie privado ALVA e cabeçalhos arbitrários não são encaminhados.

**Coordenação proposta R1-TA1-01:** todas as criações, alterações e handoffs usam Web Lock exclusivo de mesma origem `alva-cart`, inclusive entre abas. A [API Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) exige contexto seguro; suporte real integra O11. Sem lock/armazenamento necessário, navegação permanece disponível, mas edição/finalização ficam bloqueadas com explicação; nenhuma garantia comercial depende apenas de invalidação. Isso não constitui mutex global de processo/Vercel/Railway nem coordena outros compradores.

Dentro do lock: verificar intenção irresolvida, reler sacola pelo cookie, então derivar alvo. Duas abas inicialmente sem cookie não criam em paralelo: a segunda aguarda criação confirmada e relê. Duas adições da mesma variante calculam sucessivamente `q+1` sobre leituras frescas. Edição absoluta compara `reviewToken` exibido à nova leitura; diferença retorna revisão. Checkout também relê/revalida antes do handoff. Sucesso exige efeito pretendido canônico ou retorna conflito explícito. Publicar invalidação após a operação atualiza as demais abas.

A API Railway vincula `context` aleatório ao cookie protegido; a tag sozinha não acessa sacola. Criação reserva novo contexto no lock antes do envio; sua resposta deve confirmar exatamente essa transição. Outras requisições carregam contexto esperado; divergência é conflito. Navegador mantém geração compartilhada, avançada antes de operações e troca de contexto. Resposta só é adotada se contexto e geração capturados ainda forem atuais; respostas deslocadas, inclusive leituras anteriores à mutação, são descartadas e provocam leitura coordenada. Leitura/edição não renovam cookie: apenas criação/encerramento confirmado o alteram, evitando restauração por resposta antiga. Antes de aceitar o recibo de uma intenção pendente contido em uma leitura, confirme-o com uma nova leitura sob o lock e com a geração ainda atual.

Antes de enviar, persistir somente metadados não sensíveis da intenção/contexto/geração e fase; nunca cart ID, credencial ou URL de checkout. Reload ou queda da aba encontra marcador pendente antes de liberar nova operação. Timeout mantém marcador mesmo após liberar lock; retomada exige reconciliação comprovada, não nova criação. Perda de cookie com intenção pendente resulta em revisão bloqueada, não sucesso.

Uma leitura atesta o cookie enviado naquela requisição. Exclusão ou substituição externa do cookie HttpOnly após o envio da última leitura autenticada só aparece na próxima leitura. As ações da loja que alteram o cookie são serializadas pelo mesmo lock e registram a geração compartilhada. Ao retomar a página ou iniciar uma alteração, o cliente consulta a sessão atual.

Criação só ocorre no primeiro gesto real. Timeout de criação sem credencial retornada é resultado indeterminado; não repetir criação automaticamente. Retry de linha conserva **o mesmo alvo absoluto**, respeita `Retry-After` e aplica espera limitada, somente sob condição de reconciliação validada no preflight. Em timeout/5xx, leitura isolada não prova que uma escrita atrasada desapareceu: preservar intenção, impedir escritas posteriores/finalização e usar apenas reconciliação demonstrada. Fallback visível: “Não foi possível confirmar a alteração”, consulta/revisão assistida, sem limpar itens nem anunciar sucesso. Sem mecanismo seguro comprovado, o caso bloqueia liberação comercial; não promete criação exatamente uma vez nem requer persistência própria.

Em fixture, a ação explícita de descartar uma sessão comprovadamente inválida ou ausente fica disponível apenas sem intenção pendente. A API recusa descartar sacolas válidas ou bloqueadas, devolve apenas o cookie de expiração, e o cliente confirma a ausência de cookie antes de liberar outra edição. O próximo gesto de adicionar pode criar uma nova sacola. Esse encerramento não serve como recuperação de pedido no provedor.

`404` de sacola não equivale a sacola vazia; `409` de pagamento não autoriza reposição. Mutação de sacola não cria pagamento; abandono isolado não prova efeito financeiro. Havendo ambiguidade de checkout/pagamento, preservar apresentação anterior e recuperar transação existente pelo mecanismo confiável do fornecedor, nunca criar substituta ou oferecer segunda compra. Uma URL de continuação previamente validada poderia ficar em cookie protegido, se o provedor comprovar validade e recuperação. Cancelamento ou retorno ao site não limpam a sacola; encerramento exige evidência confiável do ciclo real.

## 8. Checkout hospedado e S09

`/checkout` oferece revisão antes do handoff, sem coletar cartão, CPF ou endereço duplicados. Serviço solicita URL ao provedor e valida HTTPS, hostname exato do domínio principal previamente configurado, ausência de credenciais e formato permitido. Não aceitar destino do cliente, sufixo aproximado ou URL arbitrária de retorno. CTA fica bloqueado durante envio; nenhum redirect representa pagamento confirmado.

**S09 hospedada está aceita para v1.** O provedor deve recuperar referência/status ao recarregar, distinguir Pix pendente, pago, recusado e expirado, preservar recuperação e permitir retorno à ALVA. Personalização e links institucionais serão verificados contra S09 e CA-CONF-02–03. Não há rota própria `/pedido/*`, banco de pedidos ou consulta por referência pública. Se o provedor falhar em recuperação ou privacidade, revisar fornecedor ou obter decisão explícita de S09 própria antes de desenhar acesso a pedidos. O parâmetro `success` nunca prova pagamento ou propriedade. [Qualificação Shopify](provider-qualification.md#shopify-public-qualification)

## 9. Estoque e pedidos online

A matriz descreve o que T40–T43 precisam provar no Shopify em ambiente autorizado. As observações informam a política O09.

| Evento | O que a verificação precisa demonstrar na loja online |
| --- | --- |
| Pix criado/pendente | Se/quando reserva ou baixa; disponibilidade durante espera. |
| Cartão processando/recusado | Momento de reserva e recuperação sem pedido/baixa duplicados. |
| Pagamento confirmado | Pedido Shopify vinculado ao SKU correto e baixa única do estoque. |
| Pix expirado/cancelamento | Momento da liberação e saldo vendável resultante. |
| Reembolso parcial/total e devolução de compra online | Efeitos financeiros e de estoque registrados separadamente, com reposição conforme a política aprovada. |
| Compras online concorrentes pela última unidade | Disponibilidade publicada, resultado dos dois checkouts e resposta da sacola a uma mudança de estoque. |
| Expedição ou retirada de pedido online | Opções de O06, atualização do pedido e rastreio ou instrução de retirada conforme o fluxo aprovado. |

O intervalo entre iniciar o Pix e criar o pedido Shopify exige evidência própria de reserva, baixa e liberação. Se o comportamento observado ficar aquém da política aceita, revisar a política ou o fluxo hospedado antes da venda. D05 é um objetivo comercial de Pedro. As provas de estoque neste desenho abrangem apenas a loja online.

## 10. Cache, operação e verificação

### 10.1 Renderização pública e isolamento privado

Catálogo público pode ter cache curto proposto de 60 segundos na camada de dados Next, com chave por loja/ambiente, versão de contrato e consulta normalizada; não incluir cookie, IP ou `reviewToken`. A leitura de catálogo não aceita nem devolve cookies pessoais. Essa é a única camada proposta de cache dinâmico: a API Railway e os JSON da fachada não acrescentam outro TTL independente. Páginas públicas só podem compartilhar HTML composto integralmente por dados públicos. Assets com nome versionado usam cache longo. A [API `fetch` do Next](https://nextjs.org/docs/app/api-reference/functions/fetch) oferece controles explícitos de cache; configurar e provar o comportamento da versão fixada, sem confiar em defaults históricos.

Sacola, checkout, continuação e newsletter usam `Cache-Control: private, no-store` em ambos os hosts, inclusive erros e redirects, e fetches privados são `no-store`. Não basta `Vary: Cookie`; excluir essas respostas do Data Cache, cache de rota/CDN e qualquer memoização compartilhada. Não SSR de dados pessoais em v1. `/checkout` não é pré-carregado para iniciar efeito e seu shell privado é sem cache. O badge começa neutro e é reconciliado no cliente. Um processador Node reutilizado ou cache público aquecido não pode devolver estado de outro comprador. Conteúdo público desatualizado nunca valida preço/estoque na compra.

Busca remota tem debounce, descarte de respostas antigas e limite de consultas; erros/429 respeitam espera sem loop infinito. Falha mantém componentes independentes, placeholder, retry explícito e copy S14. Imagens usam fontes e tamanhos aprovados; otimização Vercel, se adotada, entra no custo e na allowlist de destino/redirecionamento de §5, sem abrir proxy remoto arbitrário.

### 10.2 Ambientes, observabilidade e custo

Demonstração, teste e produção usam credenciais/lojas isoladas nos dois hosts; demo não chama pagamentos nem cadastro reais. Preview não aponta à API ou loja de produção. Valores secretos ficam nos mecanismos nativos de cada host, com acesso mínimo e rotação. Logs de Vercel e Railway registram operação, duração, classe de erro e referência aleatória; removem cookies, auth, cart IDs, URLs de checkout/pedido, corpos pessoais e dados financeiros, inclusive subrequests, traces, URLs de query e CI. Monitoramento cobre erro/latência do adaptador, falhas entre hosts, bloqueios e indisponibilidade, sem analytics de marketing nem serviço adicional obrigatório.

**Custos OPS2-01.** A meta aceita é R$350/mês. Pedro qualifica o custo do pacote sob D17, com base em planos elegíveis para a operação, acessos do titular e substituto, volume de pedidos/tráfego, câmbio, tributos e excedentes. T30 qualifica os limites e alertas nativos. O11 define o responsável e a resposta aos excedentes, além de aprovar o impacto de eventuais interrupções por limite de gasto. Registrar se o provedor oferece um teto efetivo ou apenas alertas. [Histórico de custos](planning-context.md) · [Termos da Vercel](https://vercel.com/legal/terms)

### 10.3 Bloqueio independente de novos handoffs e restauração

**Controle escolhido como proposta a qualificar — OPS2-02:** regra de **deny no Firewall do projeto Vercel, administrada pelo dashboard/control plane**, para todos os métodos diferentes de `GET`, `HEAD` e `OPTIONS` durante um incidente. A abrangência por método evita depender apenas de um path que uma versão antiga possa normalizar ou expor por alias. É configuração de operação separada de `vercel.json`, do código e das variáveis restauráveis. A [ordem do Firewall Vercel](https://vercel.com/docs/vercel-firewall/firewall-concepts) coloca o WAF de projeto antes da execução; [regras customizadas](https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules) podem mudar sem redeploy. A documentação sustenta o candidato, não prova sua cobertura na conta ALVA.

A política pausa também alterações da sacola e newsletter; preserva leituras e continuação sem efeitos. Esse impacto temporário exige aceitação do operador/dono em O11 antes de liberar vendas, não foi aprovado pela escolha de hosts. A regra deve preceder qualquer bypass customizado e não ativar bloqueio persistente por IP que impeça leituras. UI pode explicar manutenção, mas não é o bloqueio. O aplicativo só admite efeitos com os métodos próprios de §6: nenhum GET/HEAD/OPTIONS, SSR/RSC, Server Action, background job ou outro ingresso servidor-servidor inicia checkout. Essa invariável vale para **todos** os artefatos elegíveis a rollback nos dois hosts, não apenas para a versão atual.

O segundo componente da barreira é o ingresso Railway autenticado de §6.1: chamadas diretas ao domínio público Railway, host customizado, aliases ou réplicas não autenticadas não chegam ao comércio. O navegador nunca possui a credencial. Chamadas de SSR têm somente escopo público de leitura. Não há caller de escrita fora da fachada bloqueada; credencial de produção não existe em preview, outro projeto ou serviço. Não alegar que CORS ou uma origem permitida asseguram essa restrição. Um cliente autorizado adicional mudaria esta arquitetura e precisaria do mesmo bloqueio independente antes de existir.

T30/T52 precisam provar, em ambiente autorizado, a cobertura do projeto Vercel em domínio canônico, `www`/outros domínios, URL do projeto, URLs de deployment/branch, previews e qualquer hostname que possa carregar código com credenciais de produção. [URLs geradas](https://vercel.com/docs/deployments/generated-urls) existem independentemente do domínio canônico; [Deployment Protection](https://vercel.com/docs/deployment-protection) é defesa complementar, não motivo para ignorá-las. Inventariar aliases, redirects/rewrite, métodos, paths normalizados e bypasses. Desabilitar ingressos alternativos com acesso a produção ou demonstrar que atravessam a mesma barreira. Qualificar também chamadas diretas Railway sem auth, contextos falsificados, encaminhamento de cookies e todos os pares web/API restauráveis. Não afirmar cobertura universal de aliases sem essa prova.

Ativar o deny deve bloquear novos pedidos de início após sua aplicação, inclusive aba antiga e chamada HTTP direta, enquanto rollback de Vercel, rollback de Railway e restauração de configuração de aplicação permanecem incapazes de reabri-los. A [documentação de rollback Railway](https://docs.railway.com/deployments/deployment-actions) diz que imagem **e variáveis customizadas** são restauradas: flag `CHECKOUT_ENABLED`, segredo revogado ou autenticação alterada apenas por deploy não constituem o controle independente. Não há WAF Railway nem kill switch gerenciado comprovado aqui. Se qualquer ingresso ou artefato contornar a barreira proposta, a liberação comercial fica bloqueada; revisar o ingresso/controle antes de considerar nova infraestrutura. Requisições já admitidas antes do corte podem terminar e precisam ser reconciliadas; o deny não cancela compras em andamento.

`GET /api/checkout/continuation` retorna apenas URL validada e previamente conhecida no envelope confidencial, se tamanho de cookie/validade e recuperação forem suportados; não chama criação de checkout. Na ausência desse dado, oferecer recuperação nativa comprovada e não uma nova compra. Página hospedada, Pix/cartão já iniciados e status/e-mail do provedor continuam utilizáveis sem depender de deploy ALVA. O bloqueio é de **novos handoffs ALVA**, não uma alegação de suspender todos os canais nativos do comércio ou impedir uso de uma URL de compra já emitida.

O manifesto de release sem segredos registra revisões web/API, Node e dependências, versão dos contratos, pares restauráveis, versões e locais de segredos, formatos de cookie e chaves aceitos, hostnames e ingressos, regra independente, ordem de precedência e configuração Shopify de SKUs, estoque vendável, pedidos e fulfillment, além dos métodos ativos do Appmax e do modo de teste ou produção. O10 nomeia responsável e substituto, com procedimento nativo ou manual de restauração e reconciliação. Restaurar configuração de aplicação não restaura uma antiga permissão do Firewall nem desativa o stop atual. Provar retomada deliberada após reconciliar os pedidos online e o estoque atual no Shopify. Nunca restaurar estoque histórico ou desfazer pedidos gerenciados como recuperação do storefront.

### 10.4 Fronteiras de prova e sinais de revisão

O desenho original propôs Vitest para unidades e contratos e Playwright para navegador. Unidades verificam dinheiro, normalização, estado e schemas. Contratos verificam mapeamento do adaptador, validação, CSRF, auth, cookie/Set-Cookie, IP confiável, cache, prazos e resultados indeterminados. Navegador verifica URL, foco, persistência, responsividade e coordenação entre abas. Dois contextos de compradores distintos contra os dois processos reais provam separação, inclusive cache aquecido e erros. Os casos entre abas não substituem isolamento entre compradores. A conta autorizada fornece as evidências de pagamento, S09, estoque vendável, pedidos e fulfillment online. Revisão de código e ensaio de configuração real verificam a barreira e rollback. [Controles e evidências](verification.md)

Preservar todos os IDs aplicáveis da fonte e a [matriz do plano](implementation-plan.md#8-acceptance-traceability), especialmente CA-NAV-01–03, CA-PDP-01–07, CA-CART-01–05, CA-CHK-02–08, CA-CONF-02–03, CA-NEWS-01–02 e E2E-01–30 conforme seu modo. CA-CAT-01, CA-BUSCA-01, CA-CART-01–02 e E2E-15–18/25 incluem fixtures/simulações; CA-CHK-01, CA-CONF-01 e CA-NEWS-03 continuam critérios da demo, nunca evidência de venda real. Os requisitos visuais, de teclado, de estados e de newsletter seguem a especificação. O registro de execução reúne os testes já realizados e as lacunas de cada fase.

| Incerteza material | Resolução / efeito sobre desenho |
| --- | --- |
| O04: acesso à conta/plano Shopify, credenciais da API, domínios, catálogo/checkout/recuperação e capacidade de teste | Evidências da conta e preflight autorizado. Uma falha reabre a escolha do provedor e §§3/5–8; não adiciona automaticamente banco ou conector personalizado. |
| Contratos cart/ambiguidades e coordenação real de navegador | Experimento autorizado com pergunta/resultado observável em T22/T31. Sem reconciliação demonstrável, edição/compra afetada não é aceita comercialmente. |
| Custo e uso de Vercel Pro/Railway candidato, incluindo substituto | Decisão/evidência O10/O11/T30. Plano necessário acima da meta exige nova decisão; indisponibilidade de plano compatível reabre o pacote de hospedagem. |
| Barreira WAF, ingressos e pares restauráveis | Ensaio autorizado T52 dos dois hosts. Falha é blocker de release e reabre §10.3, sem fabricar capacidade de plataforma. |
| O06/O07/O09: logística, produtos, saldo vendável online e política de estoque/pagamento | Dados de Pedro e observações autorizadas da matriz §9. Atualizam unidades vendáveis, configuração Shopify e aceitação da loja online. |
| O08/O10/O11: newsletter, identidade/licenças, browser/metas e operação | Decisões do dono na fonte apropriada; não preencher lacunas com conteúdo ou números inventados. |

A mudança aceita de hosts/stack/S09/variantes/meta exige atualizar contexto, T00–T03, T12/T21–T23, T30–T33, T40, T51–T53 e review-log; evidência/revisão anterior do desenho Astro/Cloudflare não cobre o novo transporte e recuperação. O [contexto](planning-context.md) indexa as decisões uma vez; o [plano](implementation-plan.md) sequencia o trabalho. Preflight vivo permanece **não executado e sujeito à autorização específica**; D13 autoriza somente implementação/verificação locais reversíveis. Não adicionar infraestrutura para esconder uma capacidade não comprovada.
