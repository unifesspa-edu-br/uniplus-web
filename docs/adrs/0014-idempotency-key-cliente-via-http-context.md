---
status: accepted
date: 2026-05-05
decision-makers:
  - 'Tech Lead (CTIC)'
---

# ADR-0014: Idempotency-Key cliente via `HttpContext` + UUID v7, anexado pelo `apiResultInterceptor`

> **Emenda (2026-11-17).** A chave só troca na recusa definitiva. A API guarda a resposta abaixo de 500 junto do hash do corpo, e repetir a chave com o corpo corrigido devolve `body_mismatch`. Por isso a chave troca em 4xx, exceto `processing_conflict`, e em 503 `espera_esgotada`. Em todo desfecho incerto ela fica mantida: 5xx, status 0, `processing_conflict` e resposta fora do contrato com 2xx ou 3xx. No sucesso ela é renovada. A regra vive num lugar só, na `shared-core`. A resposta ilegível de um comando concluído não gera um segundo efeito, e quem chama trata o desfecho incerto como possivelmente executado. Isto substitui a linha "Reset só em `result.ok`" das decisões binding.
>
> **Emenda (2027-01-01).** O envio que não saiu porque a renovação do acesso ficou sem resposta recebe recusa definitiva (`uniplus.client.pedido_nao_enviado`, status 424), então a chave troca e o formulário é liberado. A repetição de um envio já sem confirmação não sai de novo, mantém a chave e recebe `network_error` com status 0, como qualquer desfecho incerto.

## Contexto e enunciado do problema

A `uniplus-api` adotou o header `Idempotency-Key` como **opt-in por endpoint** (ADR-0027): controllers marcados com `[RequiresIdempotencyKey]` (ex.: `POST /api/editais`, `POST /api/editais/{id}/publicar`) **rejeitam** requisições sem o header retornando `400 uniplus.idempotency.key_ausente`. Replays válidos com a mesma key + body idêntico recebem a resposta original cacheada com `Idempotency-Replayed: true`. O comportamento segue o draft IETF `idempotency-key-header-07`: key 1-255 ASCII printable, sem `,` nem `;`.

O `uniplus-web` ainda não emite esse header em lugar nenhum. Quando os primeiros services `POST` consumirem o contrato V1 (ex.: `EditaisApi.criar()` na Frente 7 do plano frontend Milestone B), eles serão rejeitados pelo backend até existir um helper consolidado para gerar e anexar a key.

A questão é **onde** mora a lógica e **como** o caller declara que um endpoint precisa de idempotência.

## Drivers da decisão

- **Conformidade com [ADR-0027 do `uniplus-api`](https://github.com/unifesspa-edu-br/uniplus-api/blob/main/docs/adrs/0027-idempotency-key-opt-in.md)** — header obrigatório em endpoints decorados; ausência retorna `400`.
- **Pattern simétrico com vendor MIME (ADR-0028 do backend) já entregue na F1** — `withVendorMime(resource, version)` retorna `HttpContext` populado e o `apiResultInterceptor` lê esse token e anexa `Accept`. Repetir o mesmo pattern para `Idempotency-Key` mantém **um único leitor de `HttpContext`** na chain HTTP.
- **Geração via UUID v7 (RFC 9562)** — timestamp-prefixed e ordering-stable; satisfaz o draft IETF (1-255 ASCII printable); facilita debug em logs cronológicos.
- **Stack 100% Node — preferir biblioteca battle-tested** sobre implementação manual; `uuid@^11` mantém `v7()` padrão.
- **Form-scoped key, não submit-scoped** — replay em retry de desfecho incerto deve preservar a mesma key (única forma de o backend reconhecer como replay e devolver a resposta cacheada). Caller tipicamente gera a key uma vez na inicialização do form e reusa até sucesso ou cancelamento explícito.
- **Sem reflection nem decorators custom** — Angular standalone idiomático: helper funcional + `HttpContext`.

## Opções consideradas

- **A. Helper `withIdempotencyKey(key?)` populando `IDEMPOTENCY_KEY_TOKEN`; `apiResultInterceptor` (já existente) anexa o header.** Simétrico com vendor MIME.
- **B. Decorator/marker em métodos de service (ex.: `@RequiresIdempotency()`); interceptor inspeciona metadata e gera key.** Requer reflection ou tooling auxiliar (ex.: `Reflect.metadata`), conflita com o pattern declarativo standalone.
- **C. Header sempre setado em todo `POST`/`PUT`/`PATCH`** independentemente de o endpoint exigir. Over-injection; carrega cost no caller que não precisa.
- **D. Interceptor dedicado (`idempotency.interceptor.ts`) separado do `apiResultInterceptor`.** Funciona, mas duplica o pattern "ler `HttpContext` e anexar header" em mais um arquivo; chain de interceptors fica mais longa por motivo cosmético.

## Resultado da decisão

**Escolhida:** "A — `withIdempotencyKey(key?)` + `apiResultInterceptor` consolida a anexação", porque é a única opção que:

1. Mantém **simetria com `withVendorMime`** já entregue (mesma forma de declaração via `HttpContext`, mesmo leitor de tokens).
2. Não introduz reflection/decorator custom (B) e não polui chain com interceptor extra (D).
3. Não força over-injection (C) — só endpoints declarados por seus services consomem o token.
4. Permite **form-scoped key** trivial: caller guarda `idempotencyKey.create()` em `signal` ou `field` e reusa em retry.

### Forma do helper

```ts
// libs/shared-core/src/lib/http/idempotency.ts

export const IDEMPOTENCY_KEY_TOKEN = new HttpContextToken<string | null>(() => null);

export const idempotencyKey = {
  /** Gera UUID v7 (RFC 9562) — timestamp-prefixed, ordering-stable. */
  create(): string {
    return uuidv7(); // do `uuid@^11`
  },
};

export function withIdempotencyKey(key?: string): HttpContext {
  const finalKey = key ?? idempotencyKey.create();
  validateOrThrow(finalKey); // 1-255 ASCII printable, sem `,` nem `;`
  return new HttpContext().set(IDEMPOTENCY_KEY_TOKEN, finalKey);
}
```

Composição com outros tokens (ex.: vendor MIME) usa o método nativo de `HttpContext`:

```ts
const ctx = withVendorMime('edital', 1).set(IDEMPOTENCY_KEY_TOKEN, idempotencyKey.create());
http.post('/api/editais', body, { context: ctx });
```

### Atualização no `apiResultInterceptor`

O interceptor já lê `VENDOR_MIME_TOKEN` para anexar `Accept`. Ganha um segundo bloco simétrico para `IDEMPOTENCY_KEY_TOKEN` que anexa `Idempotency-Key` quando o token está populado. Sem efeito quando ausente — endpoints sem idempotência não são tocados.

### Validação do header

`withIdempotencyKey` valida a key recebida explicitamente (rejeita vazia, > 255 chars, contendo `,` ou `;`, ou caracteres não-ASCII printable). Keys geradas internamente (UUID v7) são naturalmente válidas — 36 chars hex+hyphens dentro de ASCII printable.

### Form-scoped key strategy (orientação para callers)

Pages que disparam `POST` idempotente devem **gerar a key uma vez na inicialização** e reusá-la enquanto o submit estiver "ativo":

```ts
@Component(...)
export class EditaisCreatePage {
  private readonly idempotencyKeyForSubmit = signal<string>(idempotencyKey.create());

  submit() {
    this.editaisApi
      .criar(this.form.getRawValue(), withIdempotencyKey(this.idempotencyKeyForSubmit()))
      .subscribe(result => {
        // Key nova no sucesso e na recusa definitiva; desfecho incerto mantém a key.
        if (result.ok || deveRotacionarIdempotencyKey(result.problem)) {
          this.idempotencyKeyForSubmit.set(idempotencyKey.create());
        }
        if (result.ok) {
          this.router.navigate([...]);
        }
      });
  }
}
```

Esta orientação **não é enforçada pelo helper** — é responsabilidade do caller. ADRs futuras (ex.: pattern de página de criação) podem codificar.

### Esta ADR não decide

- Comportamento exato do form-scoped key em formulários complexos (ex.: rascunhos persistidos) — fica para a page de cada feature.
- Persistência da key entre reload de browser — explicitamente fora de escopo (memory-only no `signal`/component field; **nunca** em `localStorage`/`sessionStorage` por aderência ao padrão #20).
- Retry policy automática (cliente refazendo POST após network error) — fora de escopo; caller decide se chama `submit()` de novo.

### Por que B, C e D foram rejeitadas

- **B (decorator).** Requer reflection runtime ou tooling de transformação; conflita com Angular standalone "tudo é função". Sem ganho real sobre o helper funcional A.
- **C (header sempre).** Over-injection: o backend ignora o header em endpoints sem `[RequiresIdempotencyKey]`, mas o caller paga custo de I/O e os logs vêm sujos com keys irrelevantes. Pior, mascara o intent do caller (qual endpoint precisa? não dá pra saber lendo o code).
- **D (interceptor separado).** Duplica o pattern "ler `HttpContext` e anexar header" sem benefício. Aumenta a chain sem motivo. Se um dia idempotência precisar de lógica de retry interno, refactor para interceptor próprio é mecânico — sem lock-in.

## Consequências

### Positivas

- **Pattern unificado para headers derivados de `HttpContext`** — vendor MIME e idempotency saem do mesmo lugar; futuros (`X-Tenant-Id`, etc.) seguem a mesma forma.
- **Caller declarativo** — fica óbvio em `editais-create.page.ts` qual submit precisa de idempotência.
- **UUID v7 padrão** — debug e correlação cronológica diretos a partir da key (timestamp-prefixed).
- **Form-scoped key** sai do guidance da ADR e vira pattern reusável em futuras pages.

### Negativas

- **Acoplamento implícito caller↔interceptor.** Um caller que use `withIdempotencyKey()` confia que o interceptor está registrado; se algum app esquecer o wiring (improvável, é um interceptor único na chain), o header não é anexado e o backend retorna `400`. Mitigação: testes E2E de POST com idempotência (Frente 9) detectam.
- **`uuid@^11` adiciona ~10KB ao bundle** (gzipped). Aceitável para a estabilidade que entrega; alternativa de implementar v7 manualmente economiza pouco e perde manutenção.

### Neutras

- **Validação no helper apenas para keys explícitas.** Keys geradas internamente sempre passam — sem custo.

## Confirmação

1. **Suíte Vitest** cobre geração (UUID v7 válido), replay com mesma key, validação de keys malformadas, e injeção do header pelo `apiResultInterceptor` (presente quando declarado, ausente quando não).
2. **PR review** rejeita services novos que façam `POST` idempotente (verificável pela presença de `[RequiresIdempotencyKey]` no controller backend correspondente) sem usar `withIdempotencyKey()`.
3. **Smoke E2E autenticado** (Frente 9 do plano) cria edital e replays com mesma key, verificando `Idempotency-Replayed: true` no header da resposta.

## Mais informações

- [ADR-0027 do `uniplus-api`](https://github.com/unifesspa-edu-br/uniplus-api/blob/main/docs/adrs/0027-idempotency-key-opt-in.md) — comportamento server-side opt-in.
- [draft-ietf-httpapi-idempotency-key-header-07](https://www.ietf.org/archive/id/draft-ietf-httpapi-idempotency-key-header-07.html) — semântica do header e formato da key.
- [RFC 9562 — UUID](https://www.rfc-editor.org/rfc/rfc9562.html) — versão 7.
- [`uuid` npm](https://www.npmjs.com/package/uuid) — v11 com `v7()` exportado.
- [ADR-0011](0011-consumer-adapter-api-result.md) + [ADR-0012](0012-placement-api-result-em-shared-core.md) — placement do helper em `libs/shared-core/src/lib/http/`.
- ADR-0028 do `uniplus-api` (vendor MIME) — pattern simétrico já entregue na F1 (PR #176).
- Plano Frontend Milestone B (Frente 3) — implementação que consome esta decisão (Story #184).

## Implementação (2026-05-05)

A entrega da Story [#184](https://github.com/unifesspa-edu-br/uniplus-web/issues/184) materializa a decisão. Status promovido de `proposed` para `accepted` no merge.

### Arquivos criados/modificados

- `libs/shared-core/src/lib/http/idempotency.ts` (criado) — `IDEMPOTENCY_KEY_TOKEN`, `idempotencyKey.create()` (delegando para `uuid@^14`'s `v7()`), `withIdempotencyKey(key?)`, `isValidIdempotencyKey()`.
- `libs/shared-core/src/lib/http/api-result.interceptor.ts` (refator) — extraiu `appendContextHeaders(req)` que lê `VENDOR_MIME_TOKEN` e `IDEMPOTENCY_KEY_TOKEN` num único passo e anexa os headers correspondentes (`Accept`, `Idempotency-Key`). Mantém o pattern simétrico que era binding da decisão.
- `libs/shared-core/src/lib/http/index.ts` — re-exporta `IDEMPOTENCY_KEY_TOKEN`, `idempotencyKey`, `isValidIdempotencyKey`, `withIdempotencyKey`.
- `libs/shared-core/package.json` — `uuid` adicionada como peerDep `^14.0.0` (transitiva do projeto raiz; `@types/uuid` no root como devDep).
- `package.json` (raiz) — `uuid@^14`, `@types/uuid@^10` adicionados.
- `libs/shared-core/src/lib/http/idempotency.spec.ts` (criado) — 19 cenários: geração padrão de UUID v7, distinção entre chamadas, helper sem/com argumento, validação completa de keys (vazia, > 255, vírgula, ponto-e-vírgula, controle, acentuada).
- `libs/shared-core/src/lib/http/api-result.interceptor.spec.ts` (atualizado) — 3 testes novos cobrindo header presente, composição com vendor MIME no mesmo `HttpContext`, ausência do header sem declaração.

### Pontos não-óbvios capturados na implementação

- **`uuid@^14` é a versão atual da biblioteca** (lançada após v11 inicial citada na ADR como referência). `v7()` continua sendo o export recomendado.
- **Validação aplicada apenas a keys explícitas.** Keys geradas internamente (UUID v7) sempre passam — o draft IETF é tolerante a hex+hyphens.
- **`appendContextHeaders` é o ponto único de extensão** para futuros tokens HTTP-derivados (ex.: `X-Tenant-Id` se algum dia precisarmos): adicionar uma leitura ao Map. Sem necessidade de novo interceptor.
- **`uuid@14.x.x` é a versão atual** quando esta entrega foi feita; a peerDep do `shared-core` foi pinned em `^14.0.0`. Bumps semânticos seguem políticas normais de upgrade.

## Form-scoped key strategy aplicada — `EditaisCreatePage` (2026-05-06, F7)

A primeira página binding a aplicar a estratégia form-scoped foi `EditaisCreatePage` (Frente F7 do plano Milestone B; Story [#198](https://github.com/unifesspa-edu-br/uniplus-web/issues/198)). O pattern concretizado:

```ts
export class EditaisCreatePage {
  // Gerada 1× por inicialização do componente — vive no signal até reset.
  readonly idempotencyKeyAtual = signal<string>(idempotencyKey.create());

  enviar(): void {
    if (this.submitting() || this.form.invalid) {
      /* ... */ return;
    }
    this.submitting.set(true);

    this.api
      .criar(command, withIdempotencyKey(this.idempotencyKeyAtual()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        this.submitting.set(false);
        // Key nova no sucesso e na recusa definitiva; desfecho incerto mantém a key e o retry vira replay.
        if (result.ok || deveRotacionarIdempotencyKey(result.problem)) {
          this.idempotencyKeyAtual.set(idempotencyKey.create());
        }
        if (result.ok) {
          this.router.navigate(['/editais']);
          return;
        }
        this.aplicarFalha(result.problem);
      });
  }
}
```

### Decisões binding capturadas na aplicação

- **Key viva no `signal`, nunca em `localStorage`/`sessionStorage`** — aderência ao padrão #20.
- **Troca da key só na recusa definitiva** — o usuário corrige o mesmo "intent de submit" e a key acompanha o desfecho: fica mantida onde o comando pode ter sido executado e é renovada em `result.ok` e na recusa guardada pela API (ver a emenda de 2026-11-17).
- **Falha de rede / timeout** — caller pode chamar `enviar()` de novo com a mesma key; backend dedupa. Sem retry automático embutido na page (decisão do operador humano).
- **Cancelamento explícito (usuário clica "Cancelar"** ou navega para fora**)** — nesta page, `routerLink="/editais"` simplesmente abandona o componente; `takeUntilDestroyed` cancela qualquer subscribe pendente. A key gerada é descartada com o componente — sem necessidade de reset manual.

### Trade-off conhecido

A página exibe `errorMessage` (banner) ou erros inline por campo, mas **não dá feedback visual sobre estar reusando a mesma key em retries**. Para V1 isto é aceitável; se o cenário "double-submit acidental retornando 200 cacheado com `Idempotency-Replayed: true`" virar comum em telemetria, adicionar um indicador visual sutil pode ajudar UX (parqueado).
