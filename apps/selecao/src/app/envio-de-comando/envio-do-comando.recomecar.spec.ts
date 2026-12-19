import { HttpHeaders } from '@angular/common/http';
import { apiFailure, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { Subject, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { EnvioDoComando } from './envio-do-comando';

const recusa = apiFailure(
  { type: '', title: 'Recusa', status: 422, code: 'recusa', traceId: '' },
  422,
  new HttpHeaders(),
);
const sucesso = apiOk({}, 200, new HttpHeaders());
const falha = apiFailure(
  { type: '', title: 'Falha', status: 503, code: 'falha', traceId: '' },
  503,
  new HttpHeaders(),
);

async function verificarChaveAposRespostaTardia(resultado: ApiResult<unknown>): Promise<void> {
  const { envio, antiga, nova, chaves, primeiro, segundo } = prepararDoisEnvios();
  nova.next(falha);
  expect(await segundo).toBe(false);
  expect(envio.incerta()).toBe(true);
  antiga.next(resultado);
  expect(await primeiro).toBe(false);
  await envio.enviar({}, (contexto) => {
    chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
    return of(sucesso);
  });
  expect(chaves[0]).toBeTruthy();
  expect(chaves[1]).not.toBe(chaves[0]);
  expect(chaves[2]).toBe(chaves[1]);
}

async function verificarRespostaTardia(resultado: ApiResult<unknown>): Promise<void> {
  const envio = new EnvioDoComando();
  const resposta = new Subject<ApiResult<unknown>>();
  const pendente = envio.enviar({}, () => resposta);
  envio.recomecar();
  resposta.next(resultado);
  expect(await pendente).toBe(false);
  expect(envio.recusa()).toBeNull();
  expect(envio.enviando()).toBe(false);
}

function prepararDoisEnvios() {
  const envio = new EnvioDoComando();
  const antiga = new Subject<ApiResult<unknown>>();
  const nova = new Subject<ApiResult<unknown>>();
  const chaves: (string | null)[] = [];
  const primeiro = enviarComChave(envio, antiga, chaves);
  envio.recomecar();
  const segundo = enviarComChave(envio, nova, chaves);
  return { envio, antiga, nova, chaves, primeiro, segundo };
}

function enviarComChave(
  envio: EnvioDoComando,
  resposta: Subject<ApiResult<unknown>>,
  chaves: (string | null)[],
): Promise<boolean> {
  return envio.enviar({}, (contexto) => {
    chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
    return resposta;
  });
}

describe('EnvioDoComando.recomecar', () => {
  it.each([sucesso, recusa])(
    'preserva a chave após resposta anterior conclusiva',
    async (resultado) => {
      await verificarChaveAposRespostaTardia(resultado);
    },
  );

  it('ignora sucesso tardio', async () => {
    await verificarRespostaTardia(sucesso);
  });

  it('ignora recusa tardia', async () => {
    await verificarRespostaTardia(recusa);
  });

  it('ignora exceção tardia', async () => {
    const envio = new EnvioDoComando();
    const resposta = new Subject<ApiResult<unknown>>();
    const pendente = envio.enviar({}, () => resposta);
    envio.recomecar();
    resposta.error(new Error('Falha'));
    expect(await pendente).toBe(false);
    expect(envio.recusa()).toBeNull();
    expect(envio.enviando()).toBe(false);
  });

  it('permite novo envio com outra chave e mantém seu estado diante da resposta anterior', async () => {
    const { envio, antiga, nova, chaves, primeiro, segundo } = prepararDoisEnvios();
    antiga.next(recusa);
    expect(await primeiro).toBe(false);
    expect(envio.enviando()).toBe(true);
    expect(envio.recusa()).toBeNull();
    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).not.toBe(chaves[0]);
    nova.next(sucesso);
    expect(await segundo).toBe(true);
    expect(envio.enviando()).toBe(false);
  });
});
