---
status: accepted
date: 2026-11-08
decision-makers:
  - 'Tech Lead (CTIC)'
consulted:
  - 'Equipe Uni+'
informed:
  - 'Apps selecao e portal'
---

# ADR-0030: Lib de apresentação do domínio da inscrição

> **Emenda (2026-11-25).** A `shared-inscricao` também guarda a apresentação do formulário de inscrição para inscrição, isenção de taxa e habilitação, na edição no catálogo, no preenchimento e na simulação. Guarda ainda a apresentação das condições e dos documentos exigidos que se apoiam nos dados coletados pelo formulário. Essas partes ficam no único ponto de entrada `formulario`, pois se importam entre si. O estilo de domínio fica na lib e é importado pelos apps. O `shared-ui` mantém apenas o que não conhece domínio, como os campos de município e endereço, pois é `type:ui` e não conhece domínio.
>
> **Emenda (2026-12-25) — envio dos arquivos de um ato.** O Ingresso passa a enviar o PDF e os anexos de um ato, como a Seleção. Não se cria biblioteca. O envio e as regras dos arquivos ficam em `shared-data`, no ponto de entrada `@uniplus/shared-data/envio-de-documentos`, para que só as telas que enviam arquivo o carreguem. A lista em que a pessoa edita o nome de cada arquivo fica em `shared-ui`. As regras entre bibliotecas não mudam.
>
> O `shared-data` guarda os pedidos à API, o andamento de cada envio, os formatos e limites aceitos e a montagem dos dados do ato. O `shared-ui` guarda componentes que recebem textos e valores prontos e não sabem o que é um ato. Cada aplicativo monta a própria tela e traduz as recusas para o seu público.
>
> O envio recebe de quem o usa como iniciar, confirmar e consultar a situação de cada arquivo, porque as rotas podem ser diferentes. A rota usada por mais de um aplicativo fica em `shared-data`; a de uma tela só, no aplicativo dela.
>
> A `shared-inscricao` não serve, porque é do domínio da inscrição. Uma tela de ato comum a dois aplicativos pede ADR própria. **Consequência aceita:** cada aplicativo repete a montagem da seção de anexos, mas não as regras.
>
> **Emenda (2026-12-26) — itens da lista de conferência.** A biblioteca `shared-inscricao` também guarda a apresentação dos itens da lista de conferência usada na análise da inscrição. Os itens são descritos com as mesmas condições do formulário e aparecem nos aplicativos Configuração e Seleção. Cada aplicativo continua a ler esses dados da API por conta própria.

## Contexto e enunciado do problema

O comprovante de inscrição passa a ser emitido pelo Portal (candidato) e pela Seleção (gestão), com o
mesmo corpo de documento. A apresentação sabe o que é um comprovante, um envio e uma resposta da
inscrição; por isso não cabe no `shared-ui`, que é `type:ui` e não conhece domínio, e copiar a tela
para os dois apps duplicaria o que a pessoa lê no papel. A [ADR-0017](0017-pattern-feature-page-container-presentational.md)
separa a página que lê a API da apresentação, mas não diz onde mora a apresentação quando dois apps
a usam.

## Drivers da decisão

- Uma única apresentação do agregado, igual nos dois apps.
- A lib não importa o cliente da API: quem o conhece é o app.
- Respeitar as fronteiras entre tipos de lib do workspace.

## Opções consideradas

- Duplicar a apresentação em cada app.
- Subpasta do `shared-ui`, como na ADR-0012.
- Lib própria `shared-inscricao`, com a tag `type:domain-ui`.

## Resultado da decisão

**Escolhida:** "Lib própria `shared-inscricao`, com a tag `type:domain-ui`", porque é a única opção sem
duplicação que respeita as fronteiras de tipo.

A lib guarda a apresentação do agregado inscrição, compartilhada entre apps, e é dona da exibição do
comprovante de um envio, inclusive dos estados da leitura (carregando, falha, recusa e pronto). O app
entrega a fonte da leitura, porque só ele conhece o cliente da API, e a lib só importa **tipos** de
`@uniplus/shared-data`. Cada app traduz a recusa para o seu público e projeta as ações que são só dele.
Cada conceito é um entry point secundário (o primeiro é `@uniplus/shared-inscricao/comprovante`). A tag
`type:domain-ui` pode depender de `type:ui`, `type:util`, `type:core` e `type:data`, e as libs
`type:feature` passam a poder depender dela.

A [ADR-0012](0012-placement-api-result-em-shared-core.md) preferiu subpasta a uma lib nova, e aqui isso
não se aplica: `type:ui` não pode importar `type:data`, e `type:data` não pode importar `type:ui`, então
nem o `shared-ui` nem o `shared-data` podem abrigar a apresentação; e há dois consumidores reais.

## Consequências

### Positivas

- O comprovante tem um dono só, e portal e seleção o exibem do mesmo jeito.
- O `shared-ui` segue sem conhecer domínio.

### Negativas

- Mais uma lib buildable para manter, com entry points e `package.json` próprios.

## Confirmação

O `@nx/enforce-module-boundaries` aplica a tag `type:domain-ui`, e o `no-restricted-imports` da lib barra
importação de valor de `@uniplus/shared-data`.

## Mais informações

- Complementa a [ADR-0017](0017-pattern-feature-page-container-presentational.md); não a revoga.
- A [ADR-0012](0012-placement-api-result-em-shared-core.md) segue valendo para o caso que decidiu.
