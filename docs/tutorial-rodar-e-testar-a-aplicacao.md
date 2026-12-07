# Tutorial: rodar e testar a aplicação do zero

Guia passo a passo para quem **acabou de baixar os projetos** e quer rodar a
aplicação, **logar nela** e executar os testes (unitários e E2E).

A plataforma tem dois repositórios que sobem juntos:

| Repositório   | Papel                                                        | O que você roda            |
| ------------- | ------------------------------------------------------------ | -------------------------- |
| `uniplus-api` | Backend .NET + infra (PostgreSQL, Keycloak, etc. via Docker) | `docker compose ... up -d` |
| `uniplus-web` | Frontend Angular (Nx)                                        | `npx nx serve <app>`       |

> **Atalho:** se você já tem os repositórios e a infra de pé, use a referência
> rápida em [`guia-testar-frontend-com-backend-local.md`](guia-testar-frontend-com-backend-local.md).
> Este tutorial cobre o fluxo completo desde o clone.

---

## Pré-requisitos

| Ferramenta            | Versão                                        | Verificação              |
| --------------------- | --------------------------------------------- | ------------------------ |
| Docker                | 24+                                           | `docker --version`       |
| Docker Compose        | 2.20+                                         | `docker compose version` |
| .NET SDK              | 10.0                                          | `dotnet --version`       |
| Node.js               | **22** (ver `.nvmrc`)                         | `node --version`         |
| Python 3              | 3.8+ (para os snippets do Keycloak Admin API) | `python3 --version`      |
| Git                   | 2.40+                                         | `git --version`          |
| GitHub CLI (opcional) | 2.50+                                         | `gh --version`           |

> O frontend exige **Node 22** — se você usa `nvm`, rode `nvm use 22` dentro de
> `uniplus-web` (há um `.nvmrc`). Node 24 (default de algumas máquinas) quebra o build.

---

## Passo 1 — Clonar os repositórios

Mantenha os dois lado a lado (a convenção do projeto é uma pasta `repositories/`):

```bash
mkdir -p uniplus/repositories && cd uniplus/repositories
git clone https://github.com/unifesspa-edu-br/uniplus-api.git
git clone https://github.com/unifesspa-edu-br/uniplus-web.git
```

---

## Passo 2 — Subir o backend (APIs + infra + Keycloak)

Prepare e inicie o backend seguindo a [seção 1 do guia de backend local](guia-testar-frontend-com-backend-local.md#1-suba-infraestrutura-apis-e-gateway).
O override configura as APIs para o realm `unifesspa` e o gateway para o `apiUrl` local.

> Setup oficial do backend (mais detalhes): `uniplus-api/docs/setup-ambiente-local.md`.

Aguarde tudo ficar **healthy**:

```bash
docker compose -f docker/docker-compose.yml -f docker/docker-compose.override.yml ps
```

> Se as APIs ficarem `unhealthy`, normalmente é o **Keycloak ainda subindo** (o
> health-check `oidc-discovery` depende dele). Aguarde alguns segundos e reveja.

---

## Passo 3 — Servir o frontend

Em outro terminal:

```bash
cd uniplus-web
nvm use 22            # se usar nvm
npm ci                # instala dependências (primeira vez)
npx nx serve configuracao   # painel administrativo  -> http://localhost:4203
```

Cada app lê o backend e o Keycloak do seu `runtime-config.json`. Todas usam o
gateway `http://localhost:5000` e o issuer
`http://localhost:8080/realms/unifesspa`.

| App          | Comando                     | URL                   | Client OIDC        |
| ------------ | --------------------------- | --------------------- | ------------------ |
| Seleção      | `npx nx serve selecao`      | http://localhost:4200 | `selecao-web`      |
| Ingresso     | `npx nx serve ingresso`     | http://localhost:4201 | `ingresso-web`     |
| Portal       | `npx nx serve portal`       | http://localhost:4202 | `portal-web`       |
| Configuração | `npx nx serve configuracao` | http://localhost:4203 | `configuracao-web` |

---

## Passo 4 — Logar na aplicação

Abra **http://localhost:4203** — o app redireciona para o login do Keycloak
(realm `unifesspa`).

O `ambiente-init` define a senha não temporária `Uni+Teste26` para as pessoas
usuárias locais do realm `unifesspa`. O usuário `admin` tem o papel
`plataforma-admin`, exigido pelo painel. Veja a seção 3 do
[guia](guia-testar-frontend-com-backend-local.md#3-faça-login).

| Campo   | Valor         |
| ------- | ------------- |
| Usuário | `admin`       |
| Senha   | `Uni+Teste26` |
| Realm   | `unifesspa`   |

A senha do administrador do Keycloak no realm `master` é a do `docker/.env`
da API, distinta da senha do usuário da aplicação.

Logado, você cai no painel. Em **Configuração → Instituição** dá para cadastrar a
Instituição (singleton) e, em **Configuração → Unidade**, a estrutura
organizacional — exercitando o CRUD completo contra o backend real.

---

## Passo 5 — Executar os testes

### Frontend — unitários (Vitest)

```bash
cd uniplus-web
npx nx test configuracao          # um app
npx nx run-many --target=test --all
```

### Frontend — E2E (Playwright)

As specs visuais **mockam a API** via `page.route` — não exigem as APIs de pé,
só o **Keycloak** (o _setup project_ `auth-setup` reseta a senha do usuário de
teste e faz login real). Como o Keycloak já subiu no Passo 2, basta:

```bash
cd uniplus-web
npx playwright install chromium firefox   # baixa os browsers (primeira vez)
export KEYCLOAK_ADMIN_PASSWORD=<senha do docker/.env da API>
npx nx e2e configuracao-e2e
```

> `KEYCLOAK_ADMIN_PASSWORD` é a senha do administrador no `docker/.env` da API;
> sem ela o `auth-setup` aborta. Num
> clone fresco os browsers do Playwright ainda não estão instalados — daí o
> `npx playwright install`.

(Roda a matriz de temas × viewports. Para um recorte rápido, acrescente
`-- --project=visual-desktop-light <arquivo>.visual.spec.ts`.)

Para executar o Portal com navegadores em contêiner, use `npm run e2e:docker:portal`
com o Keycloak da API preparado; veja os requisitos no [guia de E2E em contêiner](guia-testar-frontend-com-backend-local.md#e2e-em-contêiner).

### Backend (opcional)

```bash
cd uniplus-api
dotnet test UniPlus.slnx                         # tudo
dotnet test --filter "Category!=Integration"     # só unitários (sem Docker)
```

---

## Passo 6 — (opcional) sessões manuais longas

O `accessTokenLifespan` do realm é 300s. Para testar manualmente sem refresh
frequente, amplie para 30 min (reverta depois se quiser). Use em
`KEYCLOAK_ADMIN_PASSWORD` a senha definida no `docker/.env` da API:

```bash
export KEYCLOAK_ADMIN_PASSWORD=<senha do docker/.env da API>
TOKEN=$(printf '%s' "$KEYCLOAK_ADMIN_PASSWORD" | curl -s http://localhost:8080/realms/master/protocol/openid-connect/token \
  -d grant_type=password -d client_id=admin-cli -d username=admin --data-urlencode 'password@-' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["access_token"])')
printf 'Authorization: Bearer %s\n' "$TOKEN" | curl -s -X PUT http://localhost:8080/admin/realms/unifesspa \
  -H @- -H 'Content-Type: application/json' \
  -d '{"accessTokenLifespan":1800}'
```

---

## Comandos úteis

Para subir o backend, siga o [Passo 2](#passo-2--subir-o-backend-apis--infra--keycloak).

```bash
# Servir aplicações (uniplus-web; todas usam o gateway Traefik :5000)
npx nx serve selecao          # http://localhost:4200
npx nx serve ingresso         # http://localhost:4201
npx nx serve portal           # http://localhost:4202
npx nx serve configuracao     # http://localhost:4203

# Build
npx nx build configuracao
npx nx run-many --target=build --all

# Testes unitários (Vitest)
npx nx test configuracao
npx nx run-many --target=test --all

# Lint
npx nx lint configuracao
npx nx run-many --target=lint --all

# Testes E2E — Keycloak da API preparado e senha de administrador exportada
npx nx e2e configuracao-e2e
npm run e2e:docker:portal

# Gerar clients de API a partir do contrato OpenAPI
npm run generate:api

# Grafo de dependências do workspace
npx nx graph

# Affected (o que mudou em relação à base) — usado no CI
npx nx affected --target=build
npx nx affected --target=test

# Backend (uniplus-api) — a partir da raiz do repositório uniplus-api
dotnet test UniPlus.slnx                          # todos os testes
dotnet test --filter "Category!=Integration"      # só unitários (sem Docker)
```

---

## Solução de problemas

| Sintoma                                                            | Causa                                                              | Correção                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------- |
| Listas carregam, mas **salvar dá erro e volta pro login**          | APIs não foram iniciadas com o override atual do realm `unifesspa` | Refaça o Passo 2 seguindo o guia de backend local             |
| `ERR_CONNECTION_REFUSED` em `:4203`                                | Dev server não está rodando                                        | `npx nx serve configuracao`                                   |
| APIs `unhealthy`                                                   | Keycloak ainda subindo / parado                                    | Aguardar; conferir `docker compose ps` do `docker-keycloak-1` |
| Keycloak pede troca de senha no login                              | `ambiente-init` não concluiu o preparo                             | Confira o `ambiente-init` no Passo 2                          |
| Build do frontend quebra                                           | Node ≠ 22                                                          | `nvm use 22`                                                  |
| E2E falha em `auth-setup` (`KEYCLOAK_ADMIN_PASSWORD não definido`) | Variável ausente                                                   | Definir a senha de administrador do `docker/.env` da API      |
| Redireciona ao Keycloak no meio de uma ação                        | `accessTokenLifespan` curto                                        | Ampliar para 1800s (Passo 6)                                  |

---

## Referências

- `uniplus-api/CONTRIBUTING.md` § "Testar um frontend contra as APIs conteinerizadas"
- `uniplus-web/docs/guia-testar-frontend-com-backend-local.md` (referência rápida)
