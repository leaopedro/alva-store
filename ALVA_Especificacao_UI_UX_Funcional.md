# ALVA — Especificação de UI, design e fluxos funcionais

**Documento de referência para o agente arquiteto e para a implementação do e-commerce**

- Marca: ALVA — Praia do Rosa
- Idioma e público: português brasileiro (pt-BR)
- Moeda: real brasileiro (BRL)
- Referência visual: protótipo publicado na versão 2, com a revisão de textos aprovada.
- Protótipo: https://alva-praia-do-rosa.swoonycob17.chatgpt.site
- Referência de layout estático: ALVA_Loja_Online.pdf
- Escopo deste documento: interface, design visual, responsividade, comportamento dos componentes, navegação, estados, regras de interação e fluxos de compra.
- Fora de escopo: escolha de framework, infraestrutura, banco de dados, contratos HTTP, gateway específico, arquitetura de serviços e implementação do painel administrativo.

## 0. Como utilizar esta especificação

A finalidade é permitir que um agente arquiteto transforme as definições abaixo em planejamento, épicos, histórias e tarefas de implementação, sem precisar reinventar a identidade visual ou os fluxos.

### 0.1 Convenções

| Marcador | Significado |
|---|---|
| **BASE** | Comportamento ou aparência presente no protótipo publicado; deve ser preservado. |
| **PRODUÇÃO** | Complemento necessário para tratar compras reais, estados ausentes ou limitar ambiguidades de implementação. Não é uma alegação de que já existe no protótipo. |
| **PENDENTE** | Definição comercial ou de conteúdo ainda não informada. Não inventar valores, políticas ou regras para resolver. |
| **CA** | Critério de aceitação testável. |

O protótipo atual é uma página única com catálogo e seções institucionais, acompanhada por modais e uma sacola lateral. Para especificação, cada tela ou destino funcional é tratado como uma unidade de experiência, mesmo quando não possui rota própria.

Rotas permanentes são recomendadas para um e-commerce real, especialmente para produto e checkout, mas o agente poderá definir a estratégia sem alterar o desenho da experiência. O objetivo é preservar o fluxo, não copiar a estrutura dos arquivos HTML de demonstração.

### 0.2 Diretrizes para o agente arquiteto

1. Adotar a identidade ALVA como fonte visual. O logo existente deve ser usado; não redesenhar.
2. Separar componentes compartilhados, telas, estados e jornadas.
3. Mapear as dependências funcionais a partir dos dados necessários à UI, não assumir que este documento define a infraestrutura.
4. Não confundir as fotos geradas, produtos, valores, frete e características de demonstração com informações comerciais definitivas.
5. Não introduzir recursos sem relação com o escopo aprovado, como contas obrigatórias, fidelidade, cupons, reviews, pop-ups promocionais ou recomendadores.
6. Manter a linguagem simples, humana e objetiva. Evitar slogans genéricos repetidos e textos artificiais.
7. Tratar os itens de produção como requisitos da experiência de compra; validar decisões comerciais pendentes antes de habilitar vendas reais.
8. Criar tarefas pequenas, com estados de UI, regras de negócio percebidas pelo cliente e critérios de aceitação verificáveis.

---

## 1. Visão de produto e experiência

### 1.1 Propósito

A ALVA é uma loja de roupas, biquínis, acessórios e pratas na Praia do Rosa, em Santa Catarina. O e-commerce apresenta a coleção e permite ao cliente encontrar produtos, consultar detalhes, escolher tamanhos, salvar favoritos, montar uma sacola e finalizar a compra.

### 1.2 Direção visual

A marca deve expressar a energia solar do Rosa: leve, alegre, natural, colorida e autêntica. A curadoria e a consistência do design comunicam qualidade, sem parecer uma boutique formal de luxo.

- Fotografias de moda praia com cores vivas, luz natural e clima de verão.
- Fundo neutro quente para deixar os produtos protagonizarem.
- Tipografia editorial serifada nos grandes títulos, com texto de UI simples e legível.
- Coral, amarelo solar, verde-oliva e azul-petróleo em pontos de destaque.
- Texturas naturais, fibras, madeira, pedras e areia como referências fotográficas.
- Símbolo do nascer do sol utilizado com moderação.
- Formas retas e contornos leves; não aplicar excesso de cantos arredondados, gradientes decorativos ou efeitos de luxo.
- A experiência deve se parecer com uma loja independente brasileira, e não com um template genérico de marketplace.

### 1.3 Hierarquia da experiência

1. Apresentar a coleção.
2. Permitir exploração rápida, por categoria ou busca.
3. Dar informações suficientes sobre cada produto.
4. Facilitar a seleção de tamanho e a adição à sacola.
5. Tornar a compra clara, sem etapas desnecessárias.
6. Apresentar a loja física e a comunicação da marca como complemento.

A conversão deve vir da qualidade da apresentação, clareza de preço e facilidade de compra. Não usar falsas urgências, selos de escassez inventados, contadores ou mensagens invasivas.

### 1.4 Linguagem

A revisão aprovada prioriza frases curtas e descrição concreta.

- Título hero: **Verão no Rosa.**
- Subtítulo: **Biquínis, roupas, pratas e acessórios para os dias de sol.**
- CTA: **Ver coleção**
- Título da seção institucional: **Oi, somos a ALVA.**
- Slogan de marca: **Vista sua natureza.** Usar pontualmente, especialmente no rodapé.
- Exemplos de feedback: “Adicionado à sacola.”, “Adicionado aos favoritos.”, “Nenhum produto encontrado.”

Evitar: “celebre sua essência”, “mergulhe em um universo”, “conecte-se à sua melhor versão”, “descubra a magia”, descrições exageradamente poéticas e repetição de termos como alma, liberdade e energia. O tom da marca pode ser caloroso, mas o texto de interface precisa ser direto.

---

## 2. Arquitetura de navegação e mapa de telas

### 2.1 Inventário

| ID | Tela/experiência | Comportamento BASE | Destino sugerido para produção |
|---|---|---|---|
| S01 | Home | Página principal com hero, catálogo, institucional, newsletter e rodapé | / |
| S02 | Catálogo | Seção com filtros e ordenação | /colecao |
| S03 | Categoria | Mesmo catálogo, filtrado | /colecao?categoria=… ou rota de categoria |
| S04 | Detalhe de produto | Modal com imagem e seletor de tamanho | /produto/:slug, com modal opcional |
| S05 | Pesquisa | Modal com sugestões e resultados no catálogo | /busca?q=… |
| S06 | Favoritos | Catálogo em estado filtrado de favoritos | /favoritos |
| S07 | Sacola | Drawer lateral à direita | Drawer global; rota /sacola opcional |
| S08 | Checkout | Modal com dados, entrega, pagamento e resumo de teste | /checkout |
| S09 | Confirmação | Estado de sucesso no modal | /pedido/:referencia/confirmacao |
| S10 | Sobre a ALVA | Seção institucional | /#sobre, página separada opcional |
| S11 | Entregas e trocas | Modal informativo | /entregas-e-trocas |
| S12 | Contato | Modal informativo | /contato |
| S13 | Newsletter | Formulário na home | Componente incorporado |
| S14 | Página não encontrada | Não implementada no protótipo | Página de recuperação em produção |

Rotas acima são uma proposta sem dependência de framework. O arquiteto decide a estrutura final, assegurando que a navegação por URL possa ser compartilhada e que voltar/avançar no navegador tenha comportamento previsível.

### 2.2 Jornadas principais

```mermaid
flowchart TD
    A["Home"] --> B["Catálogo ou categoria"]
    A --> C["Busca"]
    A --> D["Favoritos"]
    B --> E["Detalhe do produto"]
    C --> E
    D --> E
    E --> F["Escolher tamanho"]
    F --> G["Sacola"]
    G --> H["Checkout"]
    H --> I{"Pagamento"}
    I --> J["Confirmado"]
    I --> K["Pendente ou falhou"]
    K --> H
    J --> B
    G --> B
```

### 2.3 Regras globais de navegação

- Logo sempre volta à home.
- Categorias do header, menu mobile e rodapé levam à coleção com filtro coerente.
- “Novidades” no protótipo abre todos os produtos. Não aplicar filtro de novidade sem regra comercial; caso a categoria de novidades seja definida, ela pode ganhar lista específica.
- Fechar um modal ou drawer não deve apagar os filtros, busca, favoritos ou o conteúdo da sacola.
- Voltar de um produto deve recuperar o contexto do catálogo, inclusive a posição de rolagem quando possível.
- Uma ação nunca deve abrir dois overlays concorrentes.
- Atalhos do navegador, botão voltar e fechamento não devem perder dados já confirmados da sacola.
- No desktop, os atalhos de busca, favoritos e sacola têm presença global. No mobile, favoritos também devem estar disponíveis pelo menu.

**CA-NAV-01:** clicar em uma categoria no topo ou rodapé apresenta somente produtos daquela categoria e o filtro ativo correspondente.

**CA-NAV-02:** explorar um produto e fechá-lo retorna à mesma listagem e posição sem perder o contexto.

**CA-NAV-03:** a sacola pode ser acessada de qualquer página de compra.

---

## 3. Design system

### 3.1 Logotipo e ativos

O logo oficial é formado por um sol com cinco raios amarelos, arco solar, colina verde-oliva, lettering ALVA em coral e assinatura PRAIA DO ROSA em marrom.

Usar os arquivos vetoriais aprovados, sem modificar desenho ou proporções. No site de referência, o ativo é um SVG autossuficiente, adequado a telas de alta densidade.

| Uso | Orientação |
|---|---|
| Header | Logo completo sobre areia clara; largura de referência de 94 px em desktop e 74 px em mobile |
| Rodapé | Logo completo; aproximadamente 104 px |
| Favicon | Símbolo isolado, preferencialmente vetorial, com contraste e leitura em 16–32 px |
| Ícone solar | Pode aparecer em faixa e newsletter, sem substituir o logo principal |
| Fotos | Não sobrepor o logo completo em todos os produtos |

Áreas de respiro e proporção devem ser preservadas. Não esticar, inclinar, aplicar sombras, contornos, brilho ou fundos incompatíveis. A versão SVG deve evitar dependência de fontes externas para o lettering.

### 3.2 Tokens de cor

Cores efetivamente usadas no protótipo publicado (o código abaixo é a referência para o site; o manual conceitual pode conter tons similares).

| Token semântico | Hex | Aplicação |
|---|---|---|
| background.page | #FCF8F0 | Fundo geral do catálogo e dos dialogs |
| background.surface / areia | #F7F0E4 | Header, newsletter, botões claros e áreas de resumo |
| brand.coral | #D75C2F | CTA primário, detalhes, favoritos selecionados, logo |
| brand.sun | #E4941B | Faixa de categorias e símbolo solar |
| brand.olive | #747B41 | Barra superior, filtro ativo, tamanho selecionado e toast |
| brand.ocean | #397D7D | Bloco institucional e foco visível |
| text.primary | #47392D | Textos, preços, títulos e ícones |
| text.secondary | #76695D | Metadados, categorias e textos de apoio |
| border.subtle | #E0D5C5 | Divisórias, contornos e formulários |
| text.onBrand | #FFF8EC | Texto sobre fundos escuros de campanha |
| background.footer | #EFE4D0 | Rodapé |
| action.primary.hover | #BB4C29 | Hover do CTA coral |

**Implementação:** representar como tokens semânticos (variáveis ou tema); evitar copiar hexadecimais em cada componente. As cores das estampas dos produtos, como lilás e prata, pertencem aos dados fotográficos e swatches, não devem dominar a interface.

**PRODUÇÃO:** validar contraste de texto e estados de interação. O coral original com texto claro pode precisar de variante ligeiramente mais escura para botões, mantendo a mesma família de cor; foco, erro, indisponibilidade e sucesso não podem depender apenas de cor.

### 3.3 Tipografia

| Papel | Fonte no protótipo | Tamanho de referência | Orientação |
|---|---|---:|---|
| Hero H1 | AlvaSerif (P052 Roman/Palatino), fallback Georgia | clamp(65px, 8vw, 115px) | Peso normal; segunda linha em itálico; line-height ~0,89 |
| Hero mobile | Mesma serifada | clamp(60px, 13vw, 82px) | Duas linhas; não cobrir o rosto da modelo |
| Títulos de seção H2 | Serifada | clamp(34px, 4vw, 56px) | Peso 400; espaçamento levemente negativo |
| Título institucional | Serifada | 40–70 px | Duas linhas |
| Título de produto/dialog | Serifada | 30–38 px | Hierarquia clara |
| Corpo | Arial/Helvetica/sans-serif | 15–17 px | Sem efeitos; boa leitura |
| Nome de produto | Sans-serif, semibold | 16 px desktop; 14 px mobile | Quebra natural em até duas linhas |
| Preço | Sans-serif, bold | 15–16 px; detalhe ~23 px | Destaque de informação; sempre BRL |
| Botões/forms | Sans-serif, medium/bold | 14–16 px | Legível e clicável |
| Eyebrow | Sans-serif, bold | 11–12 px | Maiúsculas e tracking ~2,4 px |
| Metadados | Sans-serif | 12–14 px | Categoria, tags, notas e rodapé |

Usar fontes mediante licenças apropriadas para distribuição e hospedagem. No site atual há um arquivo local `serif.otf`; o lettering do logo está em curvas. Se a fonte for substituída, preservar a personalidade visual e os pesos com comparação visual.

Não usar títulos em maiúsculas em todos os blocos. Não adotar fonte manuscrita ou excessivamente ornamental como corpo.

### 3.4 Espaçamento, largura e layout

- Conteúdo principal do catálogo: largura máxima de 1440 px, centralizado.
- Margens laterais do desktop: 5,2% da largura; header intermediário 4%; mobile 5%.
- Espaçamento vertical da coleção: 78 px em cima e 88 px embaixo; mobile 48 px e 58 px.
- Grid de produtos: 3 colunas iguais no desktop, gap horizontal 22 px e vertical 38 px.
- No intermediário: gap 17 px horizontal / 28 px vertical.
- No mobile: 2 colunas iguais, gap horizontal 12 px e vertical 25 px.
- Imagens dos produtos: proporção 1:1, sem borda, recorte consistente.
- Espaçamento recomendado para componentes: escala de 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 e 80 px.
- Área de interação em produção: altura mínima recomendada de 44 px em controles de toque. Ícones pequenos precisam de área clicável maior que o desenho.
- CTA primário do protótipo: altura mínima 49 px; filtro aproximadamente 40 px.

### 3.5 Formas e elementos

| Componente | Aparência |
|---|---|
| Botão primário | Coral sólido, texto claro, retangular e sem borda, padding 15 px × 25 px |
| Botão claro | Fundo areia, texto marrom; para uso sobre foto ou teal |
| Botão secundário | Fundo transparente ou paper, borda sutil, texto marrom |
| Link de texto | Marrom; hover coral; underline quando necessário |
| Filtro | Retangular contornado; ativo em oliva com texto claro |
| Seletor de tamanho | Botões contornados; selecionado em oliva |
| Card de produto | Sem caixa ou sombra externa; fotografia, informação e botão separados |
| Tag | Pequena superfície areia, texto escuro em uppercase, canto superior esquerdo |
| Favorito | Coração dentro de círculo claro, no canto superior direito da foto |
| Inputs | Retangulares, fundo claro, borda sutil, labels visíveis ou acessíveis |
| Divider | Linha de 1 px na cor de borda |
| Toast | Oliva, texto claro, centralizado na parte inferior |
| Overlay | Fundo escuro semitransparente, blur sutil opcional |
| Modal | Superfície clara, cantos predominantemente retos e sombra discreta |
| Drawer | Superfície clara, ancorado à lateral direita, não arredondar excessivamente |

Não criar sombras em todos os cards; o contraste vem do produto e da composição. Evitar usar pill em todos os botões ou filtros.

### 3.6 Breakpoints oficiais da referência

| Faixa | Comportamento |
|---|---|
| Acima de 1050 px | Header completo, hero amplo, catálogo 3 colunas, institucional lado a lado |
| Até 1050 px | Margens/gaps reduzidos; hero com mínimo de 480 px; newsletter mais compacta |
| Até 900 px | Navegação do header vira menu hambúrguer; ações permanecem à direita |
| Até 720 px | Modal de produto empilhado, catálogo 2 colunas, hero vertical, institucional e newsletter empilhados, rodapé em 2 colunas |
| 320–375 px | PRODUÇÃO: testar fontes, filtros que quebram linha, campos, área de toque e ausência de scroll horizontal; manter leitura, sem encolher texto indiscriminadamente |

### 3.7 Imagens e mídia

- Hero: fotografia horizontal, modelo adulta no lado direito, paisagem do mar e vegetação no lado esquerdo. Evitar crop no rosto; manter área livre para texto.
- Campanha: biquíni e kimono coloridos, com coral, amarelo, verde, azul e lilás.
- Produto: fotos reais de cada item, sem sobreposição gerada no nome/preço, cenário neutro quente, tratamento de cor consistente.
- Institucional: fachada ou imagem da loja e da região; substituir conceito ilustrativo por foto real quando disponível.
- Para produção, usar arquivos independentes por foto, em vez da folha de contato usada para demonstração. Imagens responsivas em vários tamanhos; dimensionar a área antes de carregar.
- Hero deve ser prioritário no carregamento. Fotos fora da primeira dobra devem ter carregamento tardio. Usar texto alternativo útil, sem descrever decoração irrelevante.
- Foto ausente: placeholder neutro com dimensão fixa e indicação simples; nunca quebrar o grid.

### 3.8 Estados, foco e acessibilidade

Cada componente interativo deve prever normal, hover, focus-visible, active, disabled e, quando aplicável, loading, selected, error e success.

- Foco visível (referência: contorno teal de 2 px com afastamento).
- Navegação por teclado, ordem lógica de tabulação e labels de controles.
- Coração de favorito e tamanhos devem expor estado pressionado/selecionado.
- Modal ou drawer: papel de diálogo, título acessível, foco inicial, captura de foco enquanto aberto, retorno para o elemento que o abriu, fechar por Escape ou botão de fechar.
- Overlay bloqueia a rolagem da página ao fundo. Nunca interagir com elementos encobertos.
- Toast anunciado de forma não intrusiva; erros de formulário junto ao campo correspondente.
- Não usar animação de entrada obrigatória nem transições que prejudiquem o uso; respeitar preferência por movimento reduzido.

**CA-DS-01:** tokens, logo, tipografia e cores têm consistência entre todas as telas.

**CA-DS-02:** não existe scroll horizontal da página em 320, 375, 390, 768, 1024 e 1440 px.

**CA-DS-03:** botões, filtros, tamanho, favorito e diálogos podem ser utilizados por teclado.

**CA-DS-04:** a interface não apresenta texto cortado, imagens deformadas nem preço sobreposto ao nome.

---

## 4. Shell global: header, navegação, rodapé e overlays

### 4.1 Barra superior

**BASE:** faixa de 32 px, fundo oliva, texto em off-white, centralizado, sol pequeno em cada lado; conteúdo “PRAIA DO ROSA, SC”. Fonte 10 px desktop, 9 px mobile, caixa alta e tracking.

Não exibir frete grátis, desconto ou prazo sem uma regra comercial confirmada. A faixa é institucional; não precisa ser clicável.

### 4.2 Header desktop

Altura 93 px; fundo areia; três zonas em grid: navegação à esquerda, logo central e ações à direita.

- Menu: Novidades, Beachwear, Moda, Pratas, Acessórios.
- Logo: imagem SVG, largura 94 px, altura visual de até 72 px.
- Ações: busca (lupa), favoritos (coração), sacola; ícones de contorno de aproximadamente 23 px.
- Badge da sacola no topo direito do ícone: coral, circular, número de unidades, e não número de SKUs.
- Bottom border sutil. Não usar header sticky por padrão, porque não está presente na referência.

### 4.3 Header mobile

Altura 73 px até 720 px; hambúrguer à esquerda, logo central reduzido, busca/sacola à direita. O coração pode ser removido do header para acomodar espaço, desde que “Meus favoritos” esteja no menu.

Ao abrir menu, mostrar painel abaixo do header no fundo areia, com links verticais, respiro adequado e sem camadas concorrentes. Ao selecionar categoria, fechar menu e navegar para listagem. Escape e ação de fechar devem ser acessíveis.

### 4.4 Rodapé

Fundo areia mais escuro, padding horizontal ~6%, vertical de 47 px antes da barra final. Quatro colunas no desktop, duas no mobile.

1. Logo ALVA e “Vista sua natureza.”
2. Comprar: Beachwear, Moda, Pratas, Acessórios.
3. Sobre a ALVA: Sobre a ALVA, Entregas e trocas, Contato.
4. Onde estamos: Praia do Rosa, Imbituba, Santa Catarina, Brasil.

Barra inferior com divisor, copyright e, enquanto for demonstração, “Loja de teste · Produtos e preços ilustrativos”.

**PRODUÇÃO:** incluir links para as políticas aplicáveis e dados de contato reais quando entregues. Não inventar WhatsApp, Instagram, endereço, CNPJ ou horário.

### 4.5 Gerenciador de overlays

- Overlay de referência: rgba(34,27,20,0.48); camada acima do site.
- No protótipo: z-index 20 overlay, 21 dialogs e 30 toast.
- Modal centralizado, max-width viewport menos 30 px, max-height 92vh desktop/93vh mobile, rolagem interna quando necessário.
- Sacola: drawer direita, largura 100% com max-width 460 px, altura da viewport.
- Abrir novo overlay substitui ou fecha o anterior. Ex.: produto → sacola → checkout.
- Encerrar o overlay restaura a rolagem e o foco. Não deve descartar alterações já salvas.
- Em tela estreita, o drawer vira tela inteira e o conteúdo precisa respeitar áreas seguras do dispositivo.
- Toast inferior, duração de referência 2,4 s; não bloquear cliques em controles.

**CA-SHELL-01:** header mantém o logo centralizado apesar de quantidades diferentes de links.

**CA-SHELL-02:** sacola atualiza seu badge em todos os destinos.

**CA-SHELL-03:** fechar qualquer camada devolve o cliente ao contexto anterior e não causa rolagem involuntária.

---

## 5. S01 — Home

**Objetivo:** apresentar a ALVA, direcionar imediatamente o cliente aos produtos e permitir que o cliente descubra a loja e o catálogo sem navegar por uma sequência de banners.

### 5.1 Ordem vertical

1. Faixa institucional.
2. Header.
3. Hero de campanha.
4. Faixa de categorias.
5. Coleção com filtros e produtos.
6. Bloco institucional da ALVA.
7. Newsletter.
8. Rodapé.

A home deve seguir essa ordem. Evitar inserir seções genéricas como “Por que nos escolher”, contadores, depoimentos fictícios, animações ou banners de cupom não aprovados.

### 5.2 Hero principal

**BASE:** largura total da viewport; altura desktop `min(650px, 66vw)`, mínimo de 520 px; entre 721–1050 px, mínimo de 480 px. Container relativo, foto cobrindo área, posição central no topo. Gradiente escuro de esquerda para direita apenas para garantir leitura, mais forte à esquerda e transparente à direita.

**Conteúdo desktop:**

- Alinhamento à esquerda com margem de 8,3% e largura de 46%, limitada a 560 px.
- Eyebrow “NOVA COLEÇÃO”, com pequeno símbolo solar.
- H1 em duas linhas: “Verão” e “no Rosa.”, segunda linha itálica.
- Texto: “Biquínis, roupas, pratas e acessórios para os dias de sol.”
- CTA claro “Ver coleção”.
- Legenda inferior direita “PRAIA DO ROSA · SC”.

**No mobile:** altura nominal de 590 px, limitada a 78vh, sem mínimo fixo de desktop. Posicionar fundo aproximadamente em 81% horizontal para preservar a modelo. Conteúdo alinhado ao fundo da imagem, 90% de largura, margem inferior ~57 px. Gradiente sobe de baixo para cima. Títulos responsivos e CTA acessível, sem cobrir o rosto na medida do possível.

**Fluxo:** clicar em “Ver coleção” leva ao início do catálogo. Não abrir produto diretamente nem redirecionar para outra loja.

**Estados:**

- Foto carregando: fundo com cor de fallback coerente; título e botão continuam visíveis.
- Foto falhou: manter conteúdo e CTA legíveis.
- Movimento reduzido: evitar transição de rolagem animada.

**CA-HOME-01:** em 1440 px, a modelo aparece à direita e o texto possui espaço livre à esquerda.

**CA-HOME-02:** em 390 px, o CTA cabe no viewport sem scroll horizontal e a foto não é esticada.

**CA-HOME-03:** CTA leva ao catálogo e não perde sacola/favoritos.

### 5.3 Faixa de categorias

Fundo amarelo solar, texto marrom escuro, conteúdo centralizado: “Moda praia”, “Roupas e acessórios” e “Pratas”, separados por símbolos pequenos. Padding de referência 15 × 20 px; fonte 13 px.

No mobile, a demo compacta a faixa ocultando o último rótulo; isso não pode eliminar a categoria Pratas da navegação. Alternativa de produção: permitir quebra em duas linhas com leitura confortável, sem modificar a função institucional.

A faixa não é o local principal de filtros. Se receber interação futura, as categorias devem reutilizar os mesmos filtros, e não criar destinos redundantes.

### 5.4 Entrada do catálogo na home

Margem já definida no design system. Cabeçalho de duas colunas:

- Eyebrow coral “COLEÇÃO”.
- H2 “Conheça a coleção.”
- Texto auxiliar à direita “Roupas, moda praia, pratas e acessórios.”
- Mobile: cabeçalho empilhado.

A home apresenta o catálogo conforme S02. Enquanto a escala de produtos for pequena, pode mostrar todos. Caso haja muitos itens, definir regra de paginação/visualização e CTA para o catálogo completo, sem alterar arbitrariamente a quantidade mostrada.

### 5.5 Seções complementares

Institucional, newsletter e footer conforme S10, S13 e shell. Devem continuar presentes mesmo se a lista de produtos estiver vazia ou falhar.

---

## 6. S02/S03 — Catálogo e categorias

**Objetivo:** permitir navegação visual e rápida, comparando produtos e preços.

### 6.1 Cabeçalho, filtros e ordenação

A barra é composta por filtros retangulares à esquerda e contador/ordenação à direita, com divisor inferior.

Filtros:
- Tudo
- Beachwear
- Moda
- Pratas
- Acessórios

Apenas um filtro de categoria é ativo por vez. Ativo: preenchimento oliva e texto claro. Inativo: fundo transparente e borda. Os filtros não devem causar recarregamento visual brusco ou apagar favoritos/sacola.

Ordenação:
- Destaques (ordem editorial de origem)
- Menor preço
- Maior preço

O contador reflete a lista após aplicar filtros e pesquisa: “9 peças”, “1 peça”, “0 peças”. No modo favoritos, prefixar “Favoritos ·”.

Mobile: filtros em uma ou mais linhas, ordenação e contador na linha inferior. Não ocultar opções de categoria. O seletor pode ser nativo com chevron discreto.

**PRODUÇÃO:** ao entrar por categoria, restaurar estado pela URL, quando houver. Não inventar ordenação “Mais vendidos” nem regra de destaques sem dados reais.

### 6.2 Grid

- Desktop: 3 colunas; imagens quadradas.
- Mobile até 720 px: 2 colunas; imagem mantém proporção.
- Sem scroll horizontal.
- Fotos têm tratamento semelhante, com fundo claro ou natural.
- Cada card é um componente reutilizado em catálogo, pesquisa, favoritos e, quando necessário, sugestões.

### 6.3 Composição do card de produto

Ordem visual:

1. Foto 1:1.
2. Tag opcional na foto, canto superior esquerdo.
3. Botão de favorito, canto superior direito, acima da imagem.
4. Linha com nome do produto e preço alinhado à direita.
5. Categoria em cor secundária.
6. Swatches de cores, círculos de aproximadamente 12 px.
7. Botão secundário “Ver produto”, largura total.

No mobile, nome/categoria e preço podem ficar em linhas diferentes para evitar colisões.

**Interações:**

- Clique na foto, no nome ou em “Ver produto”: abre detalhe S04.
- Clique no coração: alterna favorito S06 sem abrir o produto.
- Hover da foto: alteração discreta de saturação/luminosidade; não fazer zoom agressivo.
- Favorito inativo: coração contornado; ativo: preenchido coral.
- Swatches na versão atual são indicativos das cores presentes no produto/estampa; não são seletor de variantes. Não tornar clicáveis sem informação confirmada de cores selecionáveis.
- Etiquetas previstas: DESTAQUE, NOVIDADE, PRATA 925. Exibir somente quando atribuídas ao produto e confirmadas; não usar selo promocional inventado.

**Produção:** se uma variante tiver outro preço, a listagem deve mostrar o preço aplicável ou “A partir de” somente quando isso representar os dados reais. Produtos totalmente indisponíveis devem manter visual coerente; mostrar “Esgotado” e não permitir adicionar.

### 6.4 Dados de demonstração atuais

Estes itens, preços, tamanhos e materiais ilustram UI e devem ser substituídos ou validados antes da operação comercial.

| Produto | Categoria | Preço demonstrativo | Tamanhos | Tag |
|---|---|---:|---|---|
| Biquíni Solar | Beachwear | R$ 219,90 | P, M, G, GG | Destaque |
| Kimono Maré | Moda | R$ 289,90 | P, M, G | Novidade |
| Anel Onda | Pratas | R$ 159,90 | 16, 18, 20 | Prata 925 |
| Biquíni Mata | Beachwear | R$ 199,90 | P, M, G, GG | — |
| Conjunto Aurora | Moda | R$ 329,90 | P, M, G | — |
| Argolas Lua | Pratas | R$ 189,90 | Único | Prata 925 |
| Bolsa Raiz | Acessórios | R$ 249,90 | Único | Novidade |
| Lenço Sol & Mar | Acessórios | R$ 89,90 | Único | — |
| Chapéu Brisa | Acessórios | R$ 169,90 | Único | — |

### 6.5 Estados

| Estado | Aparência e comportamento |
|---|---|
| Normal | Grid com foto, tag, nome, preço e CTA |
| Carregando | Skeletons com mesma proporção e alturas, evitando saltos |
| Sem produtos na categoria | “Nenhum produto encontrado.” + “Tente outra busca ou categoria.” + “Ver todos os produtos” |
| Erro | Mensagem objetiva: “Não foi possível carregar os produtos.” + “Tentar novamente” |
| Produto sem foto | Placeholder em areia, mantém 1:1 |
| Produto indisponível | Indicação textual e CTA de adição indisponível no detalhe |
| Favoritos | Mesmo layout de card, apenas produtos favoritos |
| Busca aplicada | Mesmo grid, resultados da consulta e opção de limpar busca |

**CA-CAT-01:** “Pratas” retorna Anel Onda e Argolas Lua usando os dados demonstrativos.

**CA-CAT-02:** menor preço ordena numericamente, não lexicograficamente; maior preço inverte.

**CA-CAT-03:** filtros e ordenação funcionam juntos e contador é atualizado.

**CA-CAT-04:** selecionar coração não dispara clique do card nem abre modal.

**CA-CAT-05:** um resultado vazio oferece retorno para todos os produtos.

**CA-CAT-06:** grid responde a diferentes larguras sem fotos distorcidas ou itens sobrepostos.

---

## 7. S04 — Detalhe de produto

**Objetivo:** permitir entender o item, selecionar uma opção válida e adicioná-lo à sacola.

### 7.1 Apresentação

BASE: modal centralizado de largura máxima 900 px. Duas colunas de proporção 1:1 no desktop: imagem grande à esquerda; conteúdo à direita. Fundo paper, overlay atrás, botão “×” no canto superior direito.

No mobile até 720 px: largura do modal até 420 px, limitado à viewport, imagem acima dos dados, conteúdo com ~20 px de padding. Rolagem interna; manter a ação de compra visível após seleção e acessível sem cortar campos.

Para produção, a mesma composição deve ser aproveitada em uma tela de produto compartilhável. Se aberto rapidamente pelo catálogo, pode usar modal; se acessado diretamente, renderizar a composição em página. A estratégia da URL é arquitetural, mas a experiência deve ser equivalente.

### 7.2 Hierarquia da informação

1. Foto principal do produto (proporção próxima de 1:1).
2. Categoria (eyebrow coral).
3. Nome do produto (H2 serifado, ~36 px desktop e 30 px mobile).
4. Preço em destaque (~23 px bold).
5. Descrição: texto curto e concreto.
6. Label “Selecione o tamanho” ou “Tamanho”.
7. Botões de tamanho.
8. CTA “Adicionar à sacola” e botão de favorito.
9. Informações complementares ou nota de demonstração.

Exemplo de descrição aprovada: “Biquíni cortininha com amarrações ajustáveis e estampa floral colorida.”

Não acrescentar uma história fictícia para cada produto. Composição, material, medidas, cuidados e atributos podem ser exibidos quando forem fornecidos de verdade.

### 7.3 Seleção de opções

- Roupa e biquíni: botões P, M, G, GG conforme produto.
- Anel: tamanhos numéricos previstos pelo catálogo.
- Acessórios de tamanho único: botão “Único” pré-selecionado.
- Se houver mais de uma opção, iniciar sem seleção. O CTA de adição fica desabilitado até escolher tamanho válido.
- Seleção é exclusiva. O tamanho ativo fica em oliva/texto claro e tem estado selecionado acessível.
- Reabrir outro produto não deve herdar tamanho inválido do produto anterior.
- PRODUÇÃO: opções sem estoque aparecem desabilitadas e identificadas textualmente, não apenas por cor. Se houver variantes por cor, incluir seletor real com nome da cor, imagem, tamanho, disponibilidade e preço correspondentes. Não usar círculos decorativos do card para simular variantes.
- Guia de tamanhos é complemento de produção caso a loja forneça tabela real; link junto à label de tamanho. Não criar medidas fictícias.

### 7.4 Ação de compra

- CTA primário coral e texto “Adicionar à sacola”.
- Botão favorito adjacente de aproximadamente 48 px, com coração.
- Ao adicionar: validar opção selecionada; adicionar ou incrementar a linha correspondente; atualizar badge e total; fechar o detalhe e abrir a sacola lateral.
- Feedback breve “Adicionado à sacola.”
- Ação em andamento: bloquear múltiplos cliques, sem congelar a página inteira.
- Falha/estoque mudou: manter o cliente no detalhe, explicar em texto e sugerir nova opção. Não abrir sacola se a adição não ocorreu.

**Imagem e galeria:** o protótipo tem apenas uma imagem por produto. Se forem cadastradas múltiplas fotos reais, a UI pode incluir miniaturas ou navegação visual abaixo/ao lado da foto principal, com acesso por teclado e indicação da foto ativa. Não criar imagens adicionais artificialmente para simular galeria.

### 7.5 Estados e critérios

**CA-PDP-01:** produto com quatro tamanhos inicia sem seleção e CTA desabilitado.

**CA-PDP-02:** clicar em M habilita CTA; clicar em G substitui M.

**CA-PDP-03:** produto de tamanho único inicia com “Único” selecionado.

**CA-PDP-04:** adicionar produto atualiza sacola e badge imediatamente após confirmação da adição.

**CA-PDP-05:** favorito alternado no detalhe reflete na listagem.

**CA-PDP-06:** em mobile, a imagem e os dados ficam empilhados e botões não se sobrepõem.

**CA-PDP-07 (produção):** produto indisponível ou opção sem estoque não pode ser adicionado; a UI explica o motivo.

---

## 8. S05 — Busca

**Objetivo:** facilitar localização de itens pelo nome, categoria ou descrição.

### 8.1 Entrada e layout

- Clique na lupa do header abre modal de busca.
- Modal de referência: largura 620 px, padding 40 × 32 px; mobile 35 × 20 px.
- Eyebrow “BUSCA”, título serifado “O que você está procurando?”
- Campo de pesquisa com placeholder “Biquíni, prata, kimono…”.
- Botão primário “Buscar”.
- Foco automático no campo.
- Campo vazio inicialmente; sem resultados inventados ou sugestões irrelevantes.

### 8.2 Sugestões e resultados

Ao digitar consulta, mostrar resultados abaixo em linhas com miniatura quadrada (~54 px), nome em bold, preço secundário e divisor. Cada linha é clicável e abre detalhe do produto. Busca case-insensitive e insensível a acentos; remover espaços externos.

No protótipo, procura em nome, categoria e descrição. PRODUÇÃO: considerar palavras-chave e sinônimos confirmados, se disponíveis. A implementação deve evitar buscas disparadas excessivamente em consultas remotas, sem impor arquitetura específica.

Clicar “Buscar” ou pressionar Enter:
1. Aplica a consulta.
2. Reseta categoria para Tudo e desativa modo favoritos (como na referência).
3. Fecha a busca.
4. Navega/rola para o catálogo em estado de resultados.
5. Exibe contador e opção de limpar consulta (complemento necessário em produção).

Se clicar diretamente em uma sugestão, abrir o produto e preservar o contexto possível. Fechar pelo X, Escape ou overlay sem alterar a listagem atual.

### 8.3 Estados

- Vazio: campo pronto para digitar.
- Carregando: feedback discreto, sem flicker.
- Resultado: lista relevante e preço.
- Nenhum: “Nenhum produto encontrado.”
- Erro: “Não foi possível buscar agora. Tente novamente.”
- Resultado desatualizado: respostas tardias não podem sobrescrever busca mais recente.

**CA-BUSCA-01:** “biquini” encontra “Biquíni Solar” e “Biquíni Mata” nos dados de teste.

**CA-BUSCA-02:** clicar numa sugestão abre o item correspondente.

**CA-BUSCA-03:** Enter apresenta resultados no catálogo.

**CA-BUSCA-04:** limpar busca recupera listagem apropriada sem perder sacola/favoritos.

---

## 9. S06 — Favoritos

**Objetivo:** salvar itens para consulta posterior sem exigir login.

### 9.1 Interações

- Coração do card: alterna favorito, não abre detalhe.
- Coração no detalhe: mesmo estado do card.
- Feedback: “Adicionado aos favoritos.” / “Removido dos favoritos.”
- Acesso pelo header desktop ou item “Meus favoritos” no menu mobile.
- BASE: reutiliza o grid do catálogo, com apenas itens salvos, filtro de categoria resetado para Tudo e consulta vazia. Contador “Favoritos · N peças”.
- O protótipo persiste favoritos localmente no navegador. PRODUÇÃO: preservar favoritos em sessão/dispositivo quando possível; sincronização entre dispositivos e conta não é requisito aprovado.

### 9.2 Apresentação

Usar os mesmos cards, cores, fotos e CTAs do catálogo. Não criar página de favoritos com layout divergente. Quando não houver item, mostrar “Você ainda não tem favoritos.” e botão “Ver produtos” (ajuste de produção em relação ao vazio genérico da demo).

Remover favorito dentro dessa lista deve retirar imediatamente o card e atualizar contador. Produtos que se tornarem indisponíveis podem continuar visíveis com status, desde que não permitam compra indevida.

**CA-FAV-01:** favoritar item em uma tela reflete ao abrir outra.

**CA-FAV-02:** recarregar o site não perde os favoritos no mesmo navegador em condições normais.

**CA-FAV-03:** remover último favorito apresenta estado vazio e CTA de recuperação.

---

## 10. S07 — Sacola

**Objetivo:** revisar itens, quantidades, opções e subtotal, e avançar ao checkout.

### 10.1 Layout

BASE: drawer à direita, largura máxima de 460 px, altura inteira do viewport, sobreposição escura na página. Mobile: largura total. Três regiões:

- Cabeçalho fixo: título serifado “Sua sacola (N)”, X e borda inferior.
- Conteúdo com scroll próprio: itens e divisores.
- Rodapé fixo: subtotal, observação do frete, CTA e ação secundária.

### 10.2 Linha de produto

Cada linha apresenta miniatura quadrada (~86 px), nome do produto, tamanho escolhido, controles de quantidade, ação “Remover” e total da linha alinhado à direita.

- Quantidade inicial 1.
- Botões “−” e “+” com valor entre eles.
- Ao diminuir de 1 para 0, remover linha, conforme protótipo. Em produção, manter opção “Remover” explícita e feedback simples.
- Mesma combinação produto + variante/tamanho soma quantidade na mesma linha.
- Produto igual com dois tamanhos distintos gera duas linhas.
- Badge geral conta todas as unidades.
- Subtotal soma preço aplicável da variante × quantidade de cada linha. Exibir em BRL.
- Não incluir frete antes de selecioná-lo. Copy: “Frete calculado na finalização.”
- CTA coral de largura total: “Finalizar compra”.
- Ação secundária de texto: “Continuar comprando”, fecha drawer.

### 10.3 Sacola vazia

Exibir símbolo solar, título “Sua sacola está vazia.”, texto “Você ainda não adicionou nenhum produto.” e botão “Ver produtos”. Rodapé de subtotal e checkout fica oculto. Botão fecha drawer e permite retomar exploração.

### 10.4 Persistência e estados de produção

BASE: armazenamento local de itens/quantidades. O arquiteto deve garantir que a experiência persista entre telas e recarregamento quando compatível com a sessão. Não obrigar login para manter sacola.

PRODUÇÃO:
- Atualização de quantidade: feedback no item, evitar cliques repetidos até validar.
- Limite de estoque: impedir incremento inválido e explicar.
- Item indisponível: marcar a linha, permitir remover e não avançar desavisadamente.
- Mudança de preço: atualizar a linha e deixar claro ao cliente; revisar antes de finalizar.
- Elementos da sacola inválidos ou produto removido do catálogo: tratar sem quebrar UI.
- Erro temporário: manter os outros itens e oferecer tentar novamente.
- Valores monetários exibidos devem ter arredondamento coerente e nunca aparecer como negativo ou NaN.

### 10.5 Fluxo

```mermaid
flowchart TD
 A["Produto com tamanho escolhido"] --> B["Adicionar à sacola"]
 B --> C{"Variante disponível?"}
 C -->|Sim| D["Somar linha ou criar nova"]
 C -->|Não| E["Informar indisponibilidade"]
 D --> F["Atualizar badge e subtotal"]
 F --> G["Abrir drawer"]
 G --> H["Editar quantidades ou remover"]
 H --> I{"Sacola tem itens válidos?"}
 I -->|Sim| J["Finalizar compra"]
 I -->|Não| K["Estado vazio ou aviso"]
 G --> L["Continuar comprando"]
```

**CA-CART-01:** adicionar Biquíni Solar M duas vezes gera linha quantidade 2 e subtotal R$ 439,80.

**CA-CART-02:** adicionar Biquíni Solar G cria outra linha; badge total 3.

**CA-CART-03:** diminuir/remover atualiza total da linha, subtotal e contador sem recarregar a página.

**CA-CART-04:** sacola vazia não permite avanço ao checkout.

**CA-CART-05:** fechar e reabrir drawer preserva as linhas.

---

## 11. S08 — Checkout

**Objetivo:** concluir a compra com clareza dos dados, forma de entrega, pagamento e valor total.

### 11.1 O que existe na versão atual

Modal de 620 px, fundo paper, título “Finalizar compra”, campos Nome, E-mail, Entrega, CEP de exemplo quando entrega selecionada, Forma de pagamento e resumo.

- Retirada da loja — grátis, opção inicial.
- Entrega simulada — R$ 19,90.
- Pix (simulação) e Cartão (simulação).
- Produtos, entrega e total.
- CTA: “Simular pedido”.
- Aviso: “Este é um pedido de teste. Nenhum pagamento será cobrado e os dados não serão enviados.”

Não há pagamento real, pedido persistido, cálculo real de frete, reserva de estoque ou entrega. O valor de R$ 19,90 é demonstrativo.

### 11.2 Experiência de produção proposta

Para uma loja operante, preservar o estilo do modal e a simplicidade do fluxo, mas disponibilizar checkout próprio com espaço suficiente, especialmente para revisão e pagamento.

Desktop: composição centrada, duas áreas quando houver espaço — formulário de contato/entrega/pagamento à esquerda e resumo da sacola à direita. Mobile: coluna única, resumo acessível antes da confirmação; evitar ficar escondido atrás do teclado ou rodapé.

O checkout pode ser dividido em etapas ou blocos progressivos, desde que as informações sejam revisáveis e o cliente saiba onde está. Ordem recomendada:

1. Contato.
2. Entrega ou retirada.
3. Pagamento.
4. Revisão do pedido.
5. Confirmação/estado do pagamento.

Não obrigar criação de conta por padrão.

### 11.3 Dados de contato

Campos mínimos a definir comercialmente:
- Nome (obrigatório).
- E-mail (obrigatório; formato válido).
- Telefone, CPF ou dados adicionais somente quando necessários à entrega, emissão ou pagamento e fornecidos como requisito real.

Labels visíveis acima dos campos. Placeholder como exemplo, não como única label. Campo inválido recebe borda/texto de erro objetivo. Validar ao avançar e indicar todos os campos que precisam de correção. Não limpar dados válidos após erro.

### 11.4 Entrega e retirada

Apresentar duas opções quando habilitadas pela operação:
- Retirada na loja.
- Entrega.

**Retirada:**
- Exibir custo aplicável. A referência é grátis, mas regra final precisa ser confirmada.
- Informar local, endereço, horário e instruções reais quando fornecidos.
- Não exigir endereço residencial quando não for necessário.

**Entrega:**
- Solicitar CEP e dados completos necessários ao envio, com labels em português (logradouro, número, complemento opcional, bairro, cidade, UF, conforme operação).
- Mostrar estado de consulta do CEP/frete.
- Se houver métodos disponíveis, exibir opção, prazo estimado e custo real.
- Selecionar opção atualiza resumo imediatamente.
- CEP inválido ou sem atendimento: mostrar mensagem junto ao campo; permitir corrigir ou optar por retirada.
- Falha na consulta: preservar dados, permitir tentar novamente.
- Não exibir frete fixo demonstrativo em produção. Se ainda não houver cálculo, bloquear confirmação e indicar que não foi possível calcular.

### 11.5 Pagamento

O protótipo oferece Pix e cartão como demonstração. A implementação real deve manter a UI coerente com as opções efetivamente habilitadas.

- Renderizar apenas métodos suportados e confirmados.
- Pix: exibir instruções apropriadas quando a operação gerar pagamento, código de pagamento/copiar e estado de confirmação. Não apresentar pagamento iniciado como pago.
- Cartão: usar o componente seguro do provedor escolhido ou experiência equivalente, com validações, estados de processamento, recusa e recuperação; não armazenar ou exibir dados sensíveis desnecessários.
- Parcelamento, juros e outras condições só aparecem se calculados/autorizados pela operação.
- A escolha do gateway, integrações, credenciais e políticas não é definida aqui.

### 11.6 Resumo do pedido

Componente reutilizável:

- Miniatura, nome, tamanho, quantidade e preço por linha (em produção).
- Subtotal de produtos.
- Custo de entrega/retirada.
- Descontos apenas quando regra comprovada estiver habilitada.
- Total final em destaque, formato R$ 0,00.
- Botão/ação para voltar à sacola e revisar itens.

Mudança de quantidade, variante, preço ou frete deve recalcular e revalidar total. O valor mostrado na última etapa deve ser o total efetivamente usado para iniciar a compra. Nenhum valor escondido ou não exibido.

### 11.7 Finalização

No modo teste, CTA “Simular pedido”. Em produção, CTA “Finalizar pedido” ou label compatível com método de pagamento.

- Habilitar somente quando campos obrigatórios + opção de entrega + pagamento estiverem válidos e itens puderem ser comprados.
- Durante envio/processamento, desabilitar CTA, mostrar feedback e evitar submissões duplicadas.
- Se falhar, mostrar mensagem específica ou genérica recuperável, mantendo dados válidos e sacola.
- Confirmar estado real de compra antes de mostrar sucesso.
- A sacola só deve ser limpa quando a política do fluxo determinar que o pedido foi criado/confirmado de modo seguro; não limpar por erro ou cancelamento. No protótipo, é limpa imediatamente após simulação bem-sucedida.
- Se pagamento ficar pendente, levar ao estado de acompanhamento S09, sem exibir “Pago”.

### 11.8 Estados importantes

| Estado | UI esperada |
|---|---|
| Sacola vazia | Redirecionar/oferecer retorno ao catálogo ou sacola; não iniciar compra |
| Dados inválidos | Erros por campo, foco no primeiro inválido |
| Calcular entrega | Carregando no bloco de entrega, total sinalizado como pendente |
| CEP sem atendimento | Aviso e opção de corrigir/retirar |
| Pagamento processando | Botão bloqueado, feedback de andamento |
| Pagamento recusado | Mensagem clara, possibilidade de tentar novamente ou escolher outra opção |
| Pix pendente | Instruções, estado pendente e continuidade |
| Estoque mudou | Aviso dos itens, retorno para revisão da sacola |
| Preço mudou | Resumo atualizado e solicitação de nova revisão |
| Sucesso | Exibir confirmação coerente com o estado real |
| Erro inesperado | Preservar informações apropriadas, orientar nova tentativa/contato |

### 11.9 Critérios

**CA-CHK-01:** na demo, retirada mantém entrega grátis; opção de entrega altera o total em R$ 19,90 somente no ambiente de teste.

**CA-CHK-02:** o e-mail inválido impede prosseguir e possui indicação de erro.

**CA-CHK-03:** escolher entrega mostra campos correspondentes; retirada os oculta.

**CA-CHK-04:** resumo coincide com os itens e valor da sacola.

**CA-CHK-05 (produção):** não avançar sem entrega e pagamento válidos.

**CA-CHK-06 (produção):** múltiplos cliques durante processamento não resultam em solicitações indevidas/duplicadas.

**CA-CHK-07 (produção):** falha de pagamento preserva dados necessários e permite recuperação, sem mostrar sucesso.

**CA-CHK-08 (produção):** o pedido só é mostrado como pago quando o estado confiável do pagamento confirmar isso.

---

## 12. S09 — Confirmação e acompanhamento

### 12.1 BASE

Após uma simulação válida, o modal mostra símbolo solar, título “Pedido de teste concluído.”, texto “Nenhuma cobrança foi realizada.” e botão “Voltar à loja”. Sacola fica vazia na demo.

### 12.2 PRODUÇÃO

Usar uma tela de confirmação simples e clara, centrada no conteúdo do pedido. Preservar símbolo solar, serifada no título e botões da marca.

| Estado real | Título e conteúdo |
|---|---|
| Confirmado/pago | “Pedido confirmado.” + referência, resumo, entrega e próximos passos |
| Recebido, pagamento pendente | “Aguardando pagamento.” + instruções e status |
| Falha do pagamento | “Não foi possível concluir o pagamento.” + opções de recuperação |
| Cancelado/expirado | “Pedido cancelado” ou “Pagamento expirado”, conforme estado real |
| Erro ao consultar | Mensagem recuperável e ação de consultar novamente |

Não inventar número do pedido. A referência precisa existir. Não exibir data de entrega ou retirada sem dados. O resumo pode incluir itens, valor total, método escolhido e confirmação do envio de e-mail apenas se este tiver ocorrido ou estiver previsto de forma confiável.

CTA primário: “Voltar à loja” ou “Continuar comprando”. Opcionalmente, “Acompanhar pedido” se houver destino funcional aprovado; não mostrar link morto.

**CA-CONF-01:** ambiente de teste nunca usa copy de confirmação de cobrança real.

**CA-CONF-02:** página de pendência é distinguível da confirmação por texto e estado.

**CA-CONF-03:** recarregar a confirmação de um pedido real deve recuperar a referência e o estado pertinente, sem criar novo pedido.

---

## 13. S10 — Sobre a ALVA

**Objetivo:** apresentar a loja, sua localização e proposta de forma simples, sem competir com os produtos.

### 13.1 Layout

Seção após catálogo. Duas colunas desktop (aprox. 1,08:1): foto da fachada à esquerda, conteúdo em fundo teal à direita. Altura mínima 410 px. Foto ocupa área com crop natural. Conteúdo com padding amplo (65 px vertical e 10–12% horizontal da coluna), alinhado à esquerda e centralizado verticalmente.

Mobile: foto acima do conteúdo, altura mínima da foto ~270 px, padding do texto cerca de 42 px × 7%, sem forçar foto e texto lado a lado.

### 13.2 Copy aprovada

- Eyebrow: “PRAIA DO ROSA, SC”.
- H2: “Oi, somos a ALVA.”
- Parágrafo 1: “Uma loja de roupas, biquínis, acessórios e pratas na Praia do Rosa.”
- Parágrafo 2: “Gostamos de cores, estampas e peças que dão para usar na praia e no dia a dia.”
- Botão claro: “Ver produtos”.

Botão leva à coleção. Se houver página institucional separada em produção, reutilizar essa introdução e complementar somente com conteúdo real fornecido pela marca.

Foto conceitual da fachada no protótipo não deve ser divulgada como registro real da propriedade; substituir por imagem real quando estiver disponível.

**CA-ABOUT-01:** desktop mantém contraste entre foto e bloco teal.

**CA-ABOUT-02:** botão leva ao catálogo e mobile mantém texto integral legível.

---

## 14. S11/S12 — Entregas, trocas e contato

### 14.1 Entregas e trocas

BASE: modal informativo acionado pelo rodapé, mesma superfície e largura de 620 px.

Texto atual:
- “Entregas e trocas”.
- “Os prazos de entrega e as condições de troca serão informados na abertura da loja online.”
- “Os valores exibidos no protótipo são ilustrativos.”

PRODUÇÃO: transformar em conteúdo informativo acessível também por URL, com seções de entrega, retirada, troca/devolução, instruções e canais de atendimento, preenchidas e aprovadas pela loja. Não inventar prazos, condições ou garantias. Preservar tipografia, largura de leitura e hierarquia simples, sem blocos promocionais.

### 14.2 Contato

BASE: modal informativo com título “Contato” e texto “Estamos na Praia do Rosa, em Imbituba, Santa Catarina.” e “Os canais de atendimento serão divulgados em breve.”

PRODUÇÃO: endereço, horário, telefone, WhatsApp, e-mail, Instagram e demais canais somente se fornecidos e confirmados. Cada link precisa funcionar e utilizar o destino real. Caso haja formulário de contato, somente adicionar quando aprovado; não criar formulário fictício em produção.

O conteúdo de ambas as telas deve ser fácil de fechar/voltar ao site. Links institucionais do checkout podem abrir conteúdo sem perder dados já preenchidos.

**CA-INFO-01:** links do rodapé abrem o conteúdo correspondente, sem esconder ou alterar sacola.

**CA-INFO-02:** ausência de informação real não resulta em links mortos, telefones ou endereços inventados.

---

## 15. S13 — Newsletter

### 15.1 Layout

Faixa de fundo areia, com símbolo solar à esquerda, título e texto à esquerda/centro, formulário à direita. Padding de referência 62 px vertical e 7% horizontal. Mobile: bloco empilhado com padding de 40 px × 5%; símbolo pode ficar oculto para evitar desperdício de espaço.

- Eyebrow coral: “FIQUE POR DENTRO”.
- Título serifado: “Novidades da ALVA”.
- Texto: “Receba novidades e avisos de novas coleções.”
- Input: “Seu e-mail”.
- Botão coral: “Quero receber”.

Campo e botão alinhados na horizontal quando couberem, sem comprimir excessivamente o input; em telas muito estreitas, podem empilhar.

### 15.2 Fluxo e estados

BASE: valida formato de e-mail, apresenta “Cadastro de teste concluído.” e toast “Cadastro concluído.”, limpa o campo. Não envia e-mails.

PRODUÇÃO:
- Informar finalidade e política aplicável do cadastro com texto curto.
- Validar formato; não aceitar registro vazio.
- Exibir estado carregando e evitar dupla submissão.
- Após confirmação real: mensagem de sucesso.
- Falha: mensagem de erro, preservar e-mail digitado e permitir tentar novamente.
- “Já cadastrado” deve ser tratado de maneira clara, sem erro técnico bruto.

O conteúdo não deve sugerir que a pessoa receberá promoção, desconto ou frequência específica que não foi definida.

**CA-NEWS-01:** e-mail inválido não completa cadastro.

**CA-NEWS-02:** sucesso só é mostrado após o fluxo de cadastro ser confirmado.

**CA-NEWS-03:** newsletter demonstrativa não promete envio real.

---

## 16. S14 — Erros e recuperação global

PRODUÇÃO: nenhuma dessas telas deve ter estética de erro genérico de servidor. Reusar logo, fundos e botões da marca.

| Situação | Conteúdo e ação |
|---|---|
| 404 produto/página | “Não encontramos esta página.” + “Voltar à loja” ou “Ver produtos” |
| Serviço temporariamente indisponível | “Não foi possível carregar agora.” + “Tentar novamente” |
| Lista vazia | Título específico para contexto + ação de limpar filtro/voltar |
| Imagem indisponível | Placeholder neutro com mesma dimensão |
| Estado de compra inválido | Orientar voltar/revisar; não perder itens válidos |
| Internet desconectada | Indicar falha de conexão quando detectada e permitir nova tentativa |

Nunca exibir stack trace, objeto JSON, identificador interno ou mensagem de infraestrutura ao cliente. Pode oferecer referência de atendimento somente ao usuário, quando útil e disponível.

---

## 17. Contrato de apresentação de dados (UI, não arquitetura)

A implementação deve conseguir fornecer ao frontend os dados abaixo para renderização. Isto não define banco, entidades persistidas, endpoints ou serviços.

### 17.1 Produto

| Informação | Utilização |
|---|---|
| Identificador estável/slug | Abrir produto, favorito, distinguir itens e links |
| Nome | Card, detalhe, busca, sacola |
| Categoria | Filtros, labels, busca |
| Descrição curta | Detalhe, busca |
| Preço exibido e moeda | Card, detalhe, cálculo/revisão |
| Foto principal e alt | Card, detalhe, miniaturas |
| Fotos adicionais opcionais | Galeria real, se disponíveis |
| Tag opcional | Destaque, novidade, material validado |
| Cores visuais | Swatches decorativos |
| Opções/variantes de tamanho, cor se houver | Seletor e item na sacola |
| Disponibilidade por opção | Desabilitar compra inválida |
| Características confirmadas | Material, cuidados, medidas e atributos |

Um produto sem tamanho variável deve ter opção de tamanho único ou equivalente claramente definida, não ter seleção obrigatória invisível.

### 17.2 Estado de navegação

Categoria (ou Tudo), consulta, ordenação, modo favoritos, produto selecionado e origem/navegação de retorno. Favoritos e sacola são independentes dos filtros.

### 17.3 Estado de sacola

Cada linha deve informar produto/variante, nome, miniatura, tamanho/cor aplicável, quantidade, preço unitário percebido e total da linha. O estado agregado informa subtotal, total de unidades e validade dos itens. Persistência, fonte de verdade e estratégia de atualização são decisões do arquiteto.

### 17.4 Estado de checkout

Contato, modalidade de entrega, endereço quando aplicável, opções e custo da entrega, método de pagamento, resumo, valor final, estado de validação/processamento e mensagens de erro. Campos sensíveis são tratados conforme método seguro escolhido; a UI não deve exigir mais informação do que o fluxo necessita.

### 17.5 Pedido

Referência exibível, estado de pedido, estado de pagamento, itens, totais, modalidade de entrega/prazo confirmado e informações de acompanhamento suficientes para a tela. Não apresentar dados de outro cliente ou estados inferidos apenas por um clique de botão.

---

## 18. Qualidade transversal e validação da UI

### 18.1 Responsividade

Testar pelo menos 320, 375, 390, 768, 1024, 1280 e 1440 px; checar orientação, rolagem e teclado virtual.

| Elemento | Desktop | Mobile |
|---|---|---|
| Header | Logo ao centro, nav à esquerda, ações à direita | Hambúrguer, logo, busca/sacola |
| Hero | Foto horizontal, texto à esquerda | Foto orientada à modelo, texto inferior |
| Catálogo | 3 colunas | 2 colunas |
| Filtros | Esquerda, ordenação direita | Quebra de linha, ordenação abaixo |
| Detalhe | Imagem e informações lado a lado | Imagem e informações empilhadas |
| Sacola | Drawer até 460 px | Largura total |
| Checkout de produção | Formulário + resumo se houver espaço | Uma coluna |
| Sobre | Foto + bloco teal | Foto em cima, texto abaixo |
| Newsletter | Texto/símbolo + campos lado a lado | Empilhado |
| Rodapé | 4 colunas | 2 colunas |

### 18.2 Performance percebida

- Reservar espaço das imagens e skeletons para não deslocar a página ao carregar.
- Evitar carregar todas as fotos em alta resolução na primeira dobra.
- Particionar o carregamento das telas de modo que o catálogo inicial não espere por funcionalidades secundárias.
- Feedback visível para ações que dependam de resposta.
- Não congelar todos os controles durante carregamento isolado.
- Avaliar em condições de conexão móvel mais lenta; não presumir que fotos sempre carregam instantaneamente.

### 18.3 Formatação e consistência

- Usar moeda BRL e formato pt-BR: R$ 219,90.
- Singular/plural correto: “1 peça”, “2 peças”.
- Labels em português; “Beachwear” permanece categoria conforme referência.
- Texto de ação: verbos diretos.
- Títulos sem copy genérica desnecessária.
- Valores e disponibilidade nunca devem ser deduzidos do estilo visual, tag ou foto.

### 18.4 Navegação, acessibilidade e teclado

- Tab percorre ações em ordem visual.
- Focus-visible preservado em todos os controles.
- Imagens de produto têm nome/alt coerente.
- Botões com ícones têm label acessível.
- Não representar estado apenas em cor.
- Diálogos retornam o foco e não permitem interação com o fundo.
- Erros e toasts têm feedback para tecnologias assistivas.
- Não esconder conteúdo indispensável ao reduzir a tela.
- Confirmar acesso a checkout, favoritos, pesquisa e filtros sem mouse.

### 18.5 Modos de operação

**Demonstração:** dados fictícios, avisos discretos mas inequívocos, pagamentos e cadastro simulados.

**Produção:** retirar textos de teste somente depois da implementação real correspondente funcionar e ser validada. Política, disponibilidade de produto, preços, materiais, logística, endereço, métodos de pagamento e contato devem vir de informações reais. Não reutilizar o valor de frete demonstrativo.

---

## 19. Matriz de testes end-to-end para planejamento

| ID | Cenário | Resultado esperado |
|---|---|---|
| E2E-01 | Home → Ver coleção | Catálogo acessível com cards e contador |
| E2E-02 | Categoria Pratas | Somente produtos da categoria |
| E2E-03 | Categoria + ordenar | Resultado filtrado e ordenado |
| E2E-04 | Busca “biquini” | Resultados correspondentes apesar do acento |
| E2E-05 | Busca sem resultado | Estado vazio com recuperação |
| E2E-06 | Produto de vários tamanhos sem seleção | CTA bloqueado |
| E2E-07 | Produto de tamanho único | CTA habilitado |
| E2E-08 | Adicionar item e abrir sacola | Linha, preço, tamanho, quantidade e badge coerentes |
| E2E-09 | Adicionar mesma variante duas vezes | Quantidade desejada e subtotal correto |
| E2E-10 | Adicionar mesmo item em tamanhos distintos | Duas linhas distintas |
| E2E-11 | Remover último item | Estado vazio, checkout indisponível |
| E2E-12 | Favoritar no card e abrir favoritos | Item presente, coração sincronizado |
| E2E-13 | Favoritar no detalhe | Card sincronizado |
| E2E-14 | Recarregar no mesmo navegador | Estado de sacola e favoritos preservado, quando aplicável |
| E2E-15 | Checkout teste: retirada | Total igual ao subtotal |
| E2E-16 | Checkout teste: entrega | Total inclui frete de demonstração |
| E2E-17 | Checkout teste com e-mail inválido | Não concluir |
| E2E-18 | Checkout teste válido | Confirmação de teste e sacola limpa |
| E2E-19 | Produção: pagamento recusado | Sem sucesso; dados adequados preservados |
| E2E-20 | Produção: Pix pendente | Status pendente e instruções, não pago |
| E2E-21 | Produção: estoque ou preço mudou | Cliente revisa dados antes de pagar |
| E2E-22 | Produção: dupla tentativa de finalizar | Sem submissão indevida duplicada |
| E2E-23 | Mobile: menu, favoritos, busca e sacola | Todos acessíveis |
| E2E-24 | Modal pelo teclado + Escape | Fecha, fundo não interage, foco retorna |
| E2E-25 | Newsletter de teste | Validação, feedback e ausência de envio real |
| E2E-26 | Imagem falhou | Placeholder sem deslocamento importante |
| E2E-27 | Link de produto inexistente | 404 com CTA de retorno |
| E2E-28 | Conexão lenta/erro ao carregar | Estado de loading e recuperação sem tela vazia |
| E2E-29 | Navegação para Entregas e trocas e Contato | Conteúdo correto, sem dados fictícios |
| E2E-30 | Comparar em 390 e 1440 px | Layout preserva design e legibilidade |

---

## 20. Decomposição sugerida em épicos e tarefas

O quadro é um insumo para o agente arquiteto. Não é uma prescrição de arquitetura interna. As tarefas podem ser quebradas conforme as decisões técnicas.

| Épico | Tarefas funcionais/UI sugeridas | Dependências | Referência |
|---|---|---|---|
| E01 — Identidade e UI base | Configurar tokens, fontes e marca; botões, inputs, labels, tags, ícones, estados de foco; padrões de modal, drawer, toast e skeleton | Ativos aprovados | §3 |
| E02 — Navegação e layout | Shell responsivo, header desktop/mobile, badge, menu, footer, rotas/retorno e overlays globais | E01 | §2, §4 |
| E03 — Home e conteúdo | Hero responsivo, faixa solar, composição geral, seção institucional e chamada do catálogo | E01–E02 | S01, S10 |
| E04 — Catálogo | Card, grid responsivo, filtro, ordenação, contador, estados loading/vazio/erro, navegação para produto compartilhável | E01–E03, dados de produto | S02/S03 |
| E05 — Produto | Composição desktop/mobile, foto, descrição, preço, opções, estado de disponibilidade, ações de adicionar/favoritar | E04, dados de variante | S04 |
| E06 — Pesquisa | Modal, campo, sugestões, resolução de consulta, listagem, limpar busca, estados | E04–E05 | S05 |
| E07 — Favoritos | Toggle sincronizado, persistência, entrada mobile/desktop, listagem e vazio | E04–E05 | S06 |
| E08 — Sacola | Estado de linhas, quantidade, remoção, totais, badge, drawer, persistência, validação de estoque e preços percebidos | E02, E05 | S07 |
| E09 — Checkout | Tela responsiva, contato, entrega, métodos de pagamento, validação, resumo, processamento/erro, modo teste separado | E08; definições comerciais | S08 |
| E10 — Confirmação | Sucesso, pendência/erro/cancelamento, recuperação da referência, retorno à loja | E09 | S09 |
| E11 — Conteúdo complementar | Entregas/trocas, contato, newsletter, links e estados institucionais | E02, dados da loja | S11–S13 |
| E12 — Qualidade e lançamento | 404, estados de falha, testes acessibilidade/responsividade, comparação visual, testes E2E, remover demonstração após validação | Todos | §16, §18, §19 |

### 20.1 Ordem recomendada de execução

1. Fundamentos e shell (E01–E02).
2. Home, catálogo e produto (E03–E05).
3. Busca, favoritos e sacola (E06–E08).
4. Checkout, confirmação e regras de venda real (E09–E10).
5. Conteúdos complementares e validação (E11–E12).

Conteúdo, mídia e decisões comerciais podem ser preparados em paralelo. O agente arquiteto deve converter cada tarefa em critérios técnicos específicos, incluindo testes, dependências, estados de erro e validação visual.

### 20.2 Modelo de tarefa para o agente

```text
Título: [E04] Implementar Card de Produto responsivo

Objetivo:
  Exibir produto consistente entre catálogo e favoritos.

Requisitos:
  - Foto 1:1, tag opcional, coração independente.
  - Nome, categoria, preço BRL, swatches informativos e CTA Ver produto.
  - Layout desktop e mobile conforme §6.
  - Placeholder de imagem e estados de indisponibilidade.
  - Não interpretar swatches como variantes sem dados.

Critérios:
  - CA-CAT-04, CA-CAT-06, CA-PDP-05.
  - Navegação por teclado e label do favorito.
  - Comparação visual em 390 e 1440 px.

Dependências:
  - Design system e informações de apresentação do produto.

Testes:
  - Interações, estados e dimensões descritos.
```

Cada tarefa derivada deve referenciar os IDs de aceitação relevantes, e deve explicitar se diz respeito ao protótipo ou ao complemento de produção.

### 20.3 Definition of Done (UI e fluxos)

Uma tela ou componente só está concluído quando:

- respeita a identidade e proporções do protótipo;
- possui estados de interação, loading, vazio e falha aplicáveis;
- é responsivo e acessível;
- usa copy simples e conteúdo verdadeiro;
- integra-se ao restante da navegação;
- não perde estado necessário do cliente;
- passa os critérios de aceitação relacionados;
- foi comparado visualmente com a referência em desktop e mobile;
- não mistura simulações com operações reais.

---

## 21. Decisões pendentes antes do lançamento comercial

| Tema | O que falta confirmar | Impacto na UI |
|---|---|---|
| Catálogo real | Produtos, fotos, preços, descrições, variações, estoque e composição | Cards, detalhes e filtros |
| Categorias | Nomenclatura final, regra de novidades/destaques | Menu e ordenação |
| Tamanhos | Grades e tabela de medidas | Seletores e guia |
| Entrega | Regiões, opções, prazos, cálculo e políticas | Checkout e tela de informações |
| Retirada | Endereço, horário, condições e custo | Checkout e confirmação |
| Pagamentos | Métodos, parcelamento/condições e regras de pendência | Checkout e confirmação |
| Atendimento | WhatsApp/e-mail, Instagram, endereço completo | Rodapé e contato |
| Políticas | Conteúdo aprovado pela empresa, termos e privacidade | Checkout, rodapé, newsletter |
| Identidade operacional | Domínio, ativos finais e fotos da loja | Site e institucional |
| Newsletter | Processo de cadastro e comunicação | Estados reais do formulário |
| Conta cliente e acompanhamento | Se haverá login opcional ou consulta de pedido | Destinos futuros; não obrigatórios no escopo atual |
| Administração | Gestão de catálogo, estoque e pedidos | Fora deste documento; especificação própria se aprovada |

Não usar este documento como autorização para publicar uma operação de venda real com dados demonstrativos. As decisões comerciais pendentes devem ser resolvidas junto à marca.

---

## 22. Síntese para o agente arquiteto

A experiência principal da ALVA é uma loja online enxuta: uma campanha visual forte, catálogo de três colunas no desktop e duas no mobile, cards sem excesso de decoração, detalhe rápido com escolha de tamanho, sacola lateral e checkout simples. A identidade visual deve ser visível nos tokens, na fotografia e na tipografia, não em componentes ornamentais adicionados.

O agente deve propor a arquitetura necessária para implementar as interfaces e fluxos especificados, tratando a demo como referência de UX e a seção PRODUÇÃO como complemento operacional. O planejamento deve converter os épicos acima em tarefas com critérios claros, sem substituir a identidade visual por um template genérico nem transformar sugestões de implementação em decisões comerciais.
