import { HttpContext } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import type { ApiResult } from '@uniplus/shared-core/http';
import { AsyncSubject, of, type Observable } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { EnvioConferido, type RespostaDaConsulta } from './envio-conferido';

const SEM_RESPOSTA: ApiResult<void> = {
  ok: false,
  status: 0,
  headers: {} as never,
  problem: { type: 'about:blank', title: 'Sem conexão', status: 0, code: 'rede', traceId: 't' },
};

const RECUSADO: ApiResult<void> = {
  ...SEM_RESPOSTA,
  status: 422,
  problem: { ...SEM_RESPOSTA.problem, status: 422 },
};

const ACEITO: ApiResult<void> = { ok: true, status: 204, headers: {} as never, data: undefined };

function envioQueRecebe(
  resultado: ApiResult<void>,
  resposta: Observable<ApiResult<void>> = of(resultado),
) {
  return TestBed.runInInjectionContext(
    () =>
      new EnvioConferido<string, void>({
        chamar: (_comando: string, _contexto: HttpContext) => resposta,
        identificar: () => 'ato',
      }),
  );
}

describe('EnvioConferido', () => {
  it.each<RespostaDaConsulta>(['registrado', 'diferente', 'sem-acesso'])(
    'depois de a consulta concluir «%s», não a guarda para repetir',
    async (resposta) => {
      const envio = envioQueRecebe(SEM_RESPOSTA);
      const consulta = vi.fn(async () => resposta);

      await envio.enviar('comando', consulta);

      expect(await envio.consultarDeNovo()).toBeNull();
      expect(consulta).toHaveBeenCalledTimes(1);
    },
  );

  it.each<RespostaDaConsulta>(['sem-consulta', 'nao-registrado'])(
    'depois de a consulta concluir «%s», permite consultar de novo',
    async (resposta) => {
      const envio = envioQueRecebe(SEM_RESPOSTA);
      const consulta = vi.fn(async () => resposta);

      await envio.enviar('comando', consulta);

      expect(await envio.consultarDeNovo()).toBe(resposta);
      expect(consulta).toHaveBeenCalledTimes(2);
    },
  );

  it.each([
    ['aceite', ACEITO, 'registrado'],
    ['recusa', RECUSADO, 'recusado'],
  ])(
    'acesso encerrado durante o envio, depois do %s nada do enviado fica guardado',
    async (_caso, resultado, esperado) => {
      const resposta = new AsyncSubject<ApiResult<void>>();
      const envio = envioQueRecebe(resultado, resposta);
      const enviando = envio.enviar('comando', async () => 'registrado');

      envio.encerrarAcesso();
      resposta.next(resultado);
      resposta.complete();

      expect(await enviando).toBe(esperado);
      expect(envio.enviado()).toBeNull();
    },
  );

  it('recusado no primeiro envio, não guarda a consulta nem o comando que ela leva', async () => {
    const envio = envioQueRecebe(RECUSADO);
    const consulta = vi.fn(async (): Promise<RespostaDaConsulta> => 'registrado');

    expect(await envio.enviar('comando', consulta)).toBe('recusado');

    expect(await envio.consultarDeNovo()).toBeNull();
    expect(consulta).not.toHaveBeenCalled();
  });
});
