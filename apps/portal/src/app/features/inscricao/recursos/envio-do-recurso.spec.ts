import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CODIGO_ESPERA_ESGOTADA, IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { mockProblemDetails, okResult } from '@uniplus/shared-testing';
import { FORMULARIO_DE_INSCRICAO_MOCK } from '../formulario/inscricao-do-candidato.testing';
import { EnvioDoRecurso } from './envio-do-recurso';
import { LeituraDoRecurso } from './leitura-do-recurso';
import { CLASSIFICACAO } from './recurso.testing';

const preenchimento = {
  simulacao: { respostas: { JUSTIFICATIVA: 'Peço a análise.' } },
  termosAceitos: [],
  decisoesMarcadas: [CLASSIFICACAO.decisao],
};

function preparar() {
  const apresentar = vi.fn();
  const relerGravado = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [
      EnvioDoRecurso,
      { provide: RecursosDaInscricaoApi, useValue: { apresentar } },
      {
        provide: LeituraDoRecurso,
        useValue: {
          identificacao: () => ({ processoSeletivoId: 'processo', prazoDeRecursoId: 'prazo' }),
          partida: () => ({ formulario: FORMULARIO_DE_INSCRICAO_MOCK }),
          documentos: () => null,
          modo: () => 'apresentar',
          eTag: () => null,
          contestadasNoGravado: () => [],
          decisoesMarcaveis: () => [CLASSIFICACAO],
          decisoesContestaveis: () => [CLASSIFICACAO],
          relerGravado,
        },
      },
    ],
  });
  return { envio: TestBed.inject(EnvioDoRecurso), apresentar, relerGravado };
}

describe('envio do recurso', () => {
  it('bloqueia a edição e repete o pedido e a chave após falha de rede', async () => {
    const { envio, apresentar } = preparar();
    apresentar.mockReturnValueOnce(throwError(() => new Error('Sem resposta')));
    apresentar.mockReturnValueOnce(of(okResult({ versao: 1 })));
    await envio.enviar(preenchimento);
    expect(envio.edicaoBloqueada()).toBe(true);
    await envio.enviar({
      ...preenchimento,
      simulacao: { respostas: { JUSTIFICATIVA: 'Outro texto' } },
    });
    expect(apresentar).toHaveBeenCalledTimes(1);
    await envio.repetir();
    expect(apresentar.mock.calls[1][1]).toEqual(apresentar.mock.calls[0][1]);
    expect(apresentar.mock.calls[1][2].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      apresentar.mock.calls[0][2].get(IDEMPOTENCY_KEY_TOKEN),
    );
    expect(envio.edicaoBloqueada()).toBe(false);
  });

  it('oferece leitura da última versão após 412', async () => {
    const { envio, apresentar, relerGravado } = preparar();
    apresentar.mockReturnValue(of({ ok: false, problem: mockProblemDetails({ status: 412 }) }));
    await envio.enviar(preenchimento);
    expect(envio.conflito()).toBe(true);
    expect(relerGravado).not.toHaveBeenCalled();
    expect(await envio.carregarUltimaVersao()).toBe(true);
    expect(envio.conflito()).toBe(false);
  });

  it('mantém a repetição disponível quando uma resposta posterior não esclarece o envio anterior', async () => {
    const { envio, apresentar, relerGravado } = preparar();
    apresentar.mockReturnValueOnce(throwError(() => new Error('Sem resposta')));
    apresentar.mockReturnValueOnce(of({ ok: false, problem: mockProblemDetails({ status: 412 }) }));
    apresentar.mockReturnValueOnce(of(okResult({ versao: 1 })));
    await envio.enviar(preenchimento);
    await envio.repetir();
    expect(envio.edicaoBloqueada()).toBe(true);
    expect(await envio.carregarUltimaVersao()).toBe(false);
    expect(relerGravado).not.toHaveBeenCalled();
    await envio.repetir();
    expect(apresentar.mock.calls[2][1]).toEqual(apresentar.mock.calls[0][1]);
    expect(envio.edicaoBloqueada()).toBe(false);
  });

  it('troca a chave quando a espera pela concorrência se esgota', async () => {
    const { envio, apresentar } = preparar();
    apresentar.mockReturnValueOnce(
      of({
        ok: false,
        problem: mockProblemDetails({ status: 503, code: CODIGO_ESPERA_ESGOTADA }),
      }),
    );
    apresentar.mockReturnValueOnce(of(okResult({ versao: 1 })));
    await envio.enviar(preenchimento);
    await envio.enviar(preenchimento);
    expect(apresentar.mock.calls[1][2].get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      apresentar.mock.calls[0][2].get(IDEMPOTENCY_KEY_TOKEN),
    );
  });
});
