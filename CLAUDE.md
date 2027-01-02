# CLAUDE.md — uniplus-web

## Visao geral

Frontend do Uni+ (S2U) da Unifesspa. Monorepo Nx com 4 aplicacoes Angular e
bibliotecas compartilhadas.

## Stack e versões

- **Angular** 21.x (standalone components, signals, OnPush)
- **Nx** 22.x (monorepo, affected, caching)
- **Uni+ DS** CSS-only (tokens semanticos, temas e anatomia HTML)
- **Tailwind CSS** 4.x (estilização utility-first com @theme)
- **OIDC Keycloak** (autenticação via `keycloak-js` e `keycloak-angular`)
- **Playwright** (testes E2E)
- **Vitest** (testes unitários via @analogjs/vitest-angular)
- **TypeScript** 5.9.x (strict mode)

## Estrutura do workspace

```
apps/
  selecao/        → Módulo Seleção (gestão de editais, inscrições, homologação, notas, classificação)
  selecao-e2e/    → Testes E2E do selecao
  ingresso/       → Módulo Ingresso (chamadas, convocações, matrículas)
  ingresso-e2e/   → Testes E2E do ingresso
  portal/         → Portal público do candidato (inscrição, acompanhamento, documentos, recursos)
  portal-e2e/     → Testes E2E do portal
  configuracao/   → Cadastros base e organização institucional
  configuracao-e2e/ → Testes E2E da configuracao

libs/
  shared-ui/      → Componentes reutilizáveis (cpf-input, data-table, file-upload, tag, etc.)
  shared-auth/    → Autenticação OIDC (serviço, guards, interceptor e providers)
  shared-core/    → HTTP, interceptors, DOM e notificações transversais
  shared-data/    → Runtime config, DTOs e clientes API gerados por OpenAPI
  shared-inscricao/ → Apresentação do domínio da inscrição comum a mais de um app (ADR-0030)
  shared-e2e/     → Fixtures, setup e utilitários compartilhados de Playwright
  shared-testing/ → Apoio de teste unitário (relógio controlado, respostas simuladas da API); só testes o importam (ADR-0032)
  shared-utils/   → Utilitários sem dependência de domínio

docs/referencias/
  poc-primeng/    → Código histórico da POC (read-only, fora do workspace Nx) — ADR-0022
  poc-primeng-e2e/→ Suíte E2E histórica da POC (read-only, fora do workspace Nx) — ADR-0022
```

## Estratégia de UI — Uni+ DS CSS-only + wrappers Angular

Estratégia vigente registrada na ADR-0023. O `uniplus-ds` é a fonte oficial CSS-only para tokens, temas, anatomia HTML, ARIA, foco e responsividade. O `uniplus-web` implementa wrappers Angular em `libs/shared-ui` sem criar um design system paralelo.

### Arquitetura de estilização

```
uniplus-ds CSS-only
  → libs/shared-ui/src/styles/{tokens,base,components}.css
  → Tailwind 4 @theme inline (tokens semanticos)
  → componentes Angular ui-* importados por @uniplus/shared-ui
```

1. Apps importam `tokens.css`, `base.css` e `components.css` antes do Tailwind.
2. `@theme inline` expõe tokens semânticos sem duplicar valores.
3. Componentes `ui-*` consomem classes oficiais do DS (`btn`, `field`, `table-responsive`, `alert`, `tag`, etc.).
4. Temas são controlados por `data-theme="auto|light|dark|contrast"` e `data-font-mode="legible"` no shell.

### Regras de estilização

- **Sempre** usar tokens semanticos do Uni+ DS; nao usar paletas Tailwind genericas como API visual.
- **Sempre** criar componentes `ui-*` standalone, OnPush e sem dependência de domínio.
- **Nunca** expor classes CSS como API publica de componente.
- **Nunca** importar temas PrimeNG (Aura, Lara, etc.).
- **Preferir** HTML nativo e Angular CDK; PrimeNG só com ganho claro em comportamento complexo e encapsulado.
- **Validar** 320 px, teclado, foco visivel, tema contraste, zoom 200% e ausência de overflow horizontal.
- **Lint de CSS** pelo `@eslint/css` com a sintaxe do Tailwind 4, no `nx lint`: fonte em `rem`/`em`, só recurso com suporte amplo e `!important` só nas camadas liberadas (`CONTRIBUTING.md` § Lint de CSS).
- **Manter** imports TypeScript por `@uniplus/shared-*`. Imports CSS globais permanecem relativos até `shared-ui` ter exports CSS como pacote resolvivel pelo builder.

### Arquivos de referência

| Arquivo                                    | O que contém                                              |
| ------------------------------------------ | --------------------------------------------------------- |
| `libs/shared-ui/src/styles/tokens.css`     | Tokens semanticos do Uni+ DS                              |
| `libs/shared-ui/src/styles/base.css`       | Reset, tipografia, foco, skip link e utilitarios base     |
| `libs/shared-ui/src/styles/components.css` | Classes oficiais de componentes CSS-only                  |
| `apps/<app>/src/styles.css`                | Imports da foundation + `@source` + `@theme inline`       |
| `docs/referencias/poc-primeng/`            | POC historica read-only; nao governa novas implementacoes |

## Path aliases

- `@uniplus/shared-ui` → `libs/shared-ui/src/index.ts`
- `@uniplus/shared-auth` → `libs/shared-auth/src/index.ts`
- `@uniplus/shared-core` → `libs/shared-core/src/index.ts`
- `@uniplus/shared-data` → `libs/shared-data/src/index.ts`
- `@uniplus/shared-inscricao/formulario` → `libs/shared-inscricao/formulario/src/index.ts`
- `@uniplus/shared-inscricao/comprovante` → `libs/shared-inscricao/comprovante/src/index.ts`
- `@uniplus/shared-inscricao/situacao-da-inscricao` → `libs/shared-inscricao/situacao-da-inscricao/src/index.ts`
- `@uniplus/shared-inscricao/resposta-da-inscricao` → `libs/shared-inscricao/resposta-da-inscricao/src/index.ts`
- `@uniplus/shared-utils` → `libs/shared-utils/src/index.ts`
- `@uniplus/shared-e2e` → `libs/shared-e2e/src/index.ts`
- `@uniplus/shared-testing` → `libs/shared-testing/src/index.testing.ts`

## Padroes de componentes

- **Sempre** standalone components (sem NgModules)
- **Sempre** `ChangeDetectionStrategy.OnPush`
- **Sempre** signals para estado reativo
- **Nunca** `any` — tipagem estrita obrigatoria
- **Lazy loading** para todas as feature routes
- Reactive Forms com tipagem forte
- Strings user-facing em pt-BR

## Runtime config e autenticacao

- Cada app carrega `assets/runtime-config.json` por `provideRuntimeConfig()`.
  Em `app.config.ts`, esse provider deve vir **antes** de `provideAuth()`.
- `shared-auth` concentra a integração OIDC, o interceptor e a renovação de
  token. Não duplicar refresh em apps ou componentes.
- Tokens JWT permanecem em memória: nunca usar `localStorage` ou
  `sessionStorage` para persistência de credenciais.

## Comandos uteis

```bash
# Servir aplicacoes
npx nx serve selecao          # porta 4200
npx nx serve ingresso         # porta 4201
npx nx serve portal           # porta 4202
npx nx serve configuracao     # porta 4203

# Build
npx nx build selecao
npx nx run-many --target=build --all

# Testes unitarios
npx nx test selecao
npx nx run-many --target=test --all

# Lint
npx nx lint selecao
npx nx run-many --target=lint --all

# Testes E2E
npx nx e2e <app>-e2e

# Grafo de dependencias
npx nx graph

# Gerar API clients
npm run generate:api

# Affected (CI)
npx nx affected --target=build
npx nx affected --target=test
```

### Testar um app contra o backend real (local)

Para exercitar um app contra as APIs do `uniplus-api` (login Keycloak + dados
reais), suba a infraestrutura, as APIs, os serviços de apoio e o Traefik pelo
override atual, sem iniciar os serviços `*-web`; assim, as portas 4200–4203 ficam
livres para o Nx. Os apps usam o gateway `http://localhost:5000` e o realm
`unifesspa`; a senha das personas é a que o `ambiente-init` define (`Uni+Teste26`).

```bash
# No repositório irmão uniplus-api (layout plano: uniplus-api/ ao lado de uniplus-web/)
docker compose -f docker/docker-compose.yml \
  -f docker/docker-compose.override.yml \
  up -d --build postgres redis kafka kafka-init minio minio-init \
    rabbitmq mailpit openldap keycloak clamd-verificador verificador \
    apicurio uniplus-api consulta-de-conta geo-api portal-api ambiente-init traefik
```

Ordem da base nova: `ambiente-init` (gestores) → serviços no ar → roteiro
`scripts/roteiro-processo-teste-inscricao.sh`. A unidade CEPS é um passo manual
até a uniplus-api#2407. Portas alternativas ficam só no `docker/.env` local e no
`runtime-config.json` ajustado durante a rodada, sem commit.

Passo a passo, credenciais e sintomas: [`docs/guia-testar-frontend-com-backend-local.md`](docs/guia-testar-frontend-com-backend-local.md).

## Localização do repositório

O workspace usa o layout plano: `uniplus-web/` fica ao lado de `uniplus-api/` e dos demais repositórios, sem a pasta `repositories/`. Não clonar nem criar cópias fora do diretório de trabalho do projeto.

## Git conventions

- Conventional commits em pt-BR: `feat(selecao): adicionar listagem de editais`
- Feature branches: `feature/editais-crud`, `fix/validacao-cpf`
- Nunca commitar na main

## Regras criticas

- LGPD: a regra do CPF é a dos UNI-REQ-0576, 0208 e 0676 do portal (ler antes de mexer em tela com CPF). Em resumo: não existe «CPF sempre mascarado»; o CPF da conta abre mascarado `***.999.999-**`, com botão acessível que mostra e oculta sem novo pedido nem registro; o de familiar aparece como foi digitado; na consulta pela banca e pela unidade, ver o CPF mascarado exige permissão própria, revelar exige também a de revelar, e o acesso a cada inscrição exibida e cada revelação são registrados antes da entrega; quem designa vê o CPF completo só na consulta da conta para a designação, que registra cada consulta sem gravar o CPF em claro; o cadastro aberto pela banca da análise documental ou da pré-análise mostra completo o CPF da pessoa candidata e, quando se pede documento da família, o dos familiares (ADR-0153 da uniplus-api); log, console e mensagem de erro nunca trazem CPF completo, nem o de teste; em teste e exemplo, só o de pessoa fictícia do catálogo pode aparecer completo. As demais exceções estão no `CONTRIBUTING.md`, «CPF em telas». Usar `mascararCpf`/`cpfRevelavel` de `@uniplus/shared-utils` e `ui-dado-revelavel`
- Soft delete: nunca deletar registros fisicamente
- Acessibilidade: ARIA em componentes interativos, WCAG 2.1 AA
- Seguranca: tokens JWT via OIDC, nunca em localStorage
- Métricas de qualidade (função até 15 linhas pelo `max-lines-per-function`, desligada só nos `*.spec.ts` e `*.setup.ts`; arquivo `.ts` e `.html` até 400 linhas pelo `max-lines`, specs incluídos; até 4 parâmetros; complexidade; supressão proibida; nada de código só para caber na métrica): `CONTRIBUTING.md` § Métricas de qualidade. Onde vale o limite de linhas por função, arquivo criado ou alterado sai sem função acima dele, mesmo que ela não tenha sido alterada. Nos `*.spec.ts` e `*.setup.ts`, o tamanho de cada caso de teste é cobrado na revisão. Arquivo criado ou alterado sai com até 400 linhas. O número que vale é o do aviso do ESLint. Código que se explica, comentários e JSDoc: `CONTRIBUTING.md` § Código que se explica.
