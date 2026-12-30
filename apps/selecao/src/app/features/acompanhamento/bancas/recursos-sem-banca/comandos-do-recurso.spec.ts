import { HttpHeaders, type HttpContext } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import { RecursosSemBancaApi } from '@uniplus/shared-data/selecao';
import { mockProblemDetails } from '@uniplus/shared-testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  EncaminhamentoDoRecurso,
  aLinhaPodeTerMudado,
  complementoDaRecusa,
} from './encaminhamento-do-recurso';
import { IndicacaoDaBancaDoRecurso } from './indicacao-da-banca-do-recurso';

const recurso = { local: { processoId: 'p', faseId: 'f' }, recursoId: 'j', descricao: 'recurso' };
const headers = new HttpHeaders();
const textosDoContexto = (contexto: HttpContext) =>
  Array.from(contexto.keys(), (chave) => contexto.get(chave)).filter(
    (valor): valor is string => typeof valor === 'string',
  );

describe('Comandos do recurso', () => {
  const api = { encaminhar: vi.fn(), indicarBanca: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        EncaminhamentoDoRecurso,
        IndicacaoDaBancaDoRecurso,
        { provide: RecursosSemBancaApi, useValue: api },
      ],
    });
  });

  it('impede outro encaminhamento durante o envio', async () => {
    const resposta = new Subject<ApiResult<void>>();
    api.encaminhar.mockReturnValue(resposta);
    const envio = TestBed.inject(EncaminhamentoDoRecurso).envio;
    const primeiro = envio.enviar(recurso);
    expect(await envio.enviar(recurso)).toBeNull();
    resposta.next(apiOk(undefined, 204, headers));
    expect(await primeiro).toBe('aceito');
    expect(api.encaminhar).toHaveBeenCalledTimes(1);
  });

  it('repete a indicação incerta com a mesma banca e chave', async () => {
    const problema = mockProblemDetails({ status: 500 });
    api.indicarBanca.mockReturnValueOnce(of(apiFailure(problema, 500, headers)));
    api.indicarBanca.mockReturnValueOnce(of(apiOk(undefined, 204, headers)));
    const envio = TestBed.inject(IndicacaoDaBancaDoRecurso).envio;
    const comando = { ...recurso, bancaId: 'b' };
    expect(await envio.enviar(comando)).toBe('sem-confirmacao');
    expect(envio.semConfirmacao()).toEqual(comando);
    expect(await envio.enviar(comando)).toBe('aceito');
    const [primeiro, segundo] = api.indicarBanca.mock.calls;
    expect(primeiro.slice(0, 3)).toEqual(['p', 'j', 'b']);
    expect(segundo.slice(0, 3)).toEqual(primeiro.slice(0, 3));
    expect(textosDoContexto(primeiro[3])).toHaveLength(1);
    expect(textosDoContexto(segundo[3])).toEqual(textosDoContexto(primeiro[3]));
  });

  it('impede outra indicação enquanto aguarda a resposta', async () => {
    const resposta = new Subject<ApiResult<void>>();
    api.indicarBanca.mockReturnValue(resposta);
    const envio = TestBed.inject(IndicacaoDaBancaDoRecurso).envio;
    const comando = { ...recurso, bancaId: 'b' };
    const primeiro = envio.enviar(comando);
    expect(await envio.enviar({ ...comando, bancaId: 'outra' })).toBeNull();
    resposta.next(apiOk(undefined, 204, headers));
    expect(await primeiro).toBe('aceito');
    expect(api.indicarBanca).toHaveBeenCalledTimes(1);
  });

  it.each([
    'ja_encaminhado',
    'sem_banca_apta',
    'banca_nao_apta',
    'destino_nao_definido',
    'analise_manual',
    'analise_automatica',
    'banca_encerrada',
  ])('relê quando a API informa %s', (codigo) => {
    expect(
      aLinhaPodeTerMudado(mockProblemDetails({ code: `uniplus.selecao.recurso.${codigo}` })),
    ).toBe(true);
  });

  it('explica que outro comando encaminhou o recurso', () => {
    const problema = mockProblemDetails({ code: 'uniplus.selecao.recurso.ja_encaminhado' });
    expect(complementoDaRecusa(problema)).toContain('Outra operação já encaminhou');
  });

  it('relê quando uma causa acumulada informa que a banca foi encerrada', () => {
    const problema = mockProblemDetails({
      code: 'uniplus.selecao.recurso.recusado',
      errors: [{ code: 'uniplus.selecao.recurso.banca_encerrada', message: 'Banca encerrada.' }],
    });
    expect(aLinhaPodeTerMudado(problema)).toBe(true);
  });

  it.each(['analise_automatica', 'banca_nao_apta', 'banca_encerrada', 'ja_encaminhado'])(
    'mostra a recusa da indicação: %s',
    async (codigo) => {
      const problem = mockProblemDetails({
        status: 409,
        code: `uniplus.selecao.recurso.${codigo}`,
        detail: 'Motivo informado pela API.',
        title: 'Indicação recusada',
      });
      api.indicarBanca.mockReturnValue(of(apiFailure(problem, 409, headers)));
      const indicacao = TestBed.inject(IndicacaoDaBancaDoRecurso);
      expect(await indicacao.envio.enviar({ ...recurso, bancaId: 'b' })).toBe('recusado');
      expect(
        indicacao.recusa().gerais.some((causa) => causa.mensagem.includes('Motivo informado')),
      ).toBe(true);
    },
  );

  it('libera o comando depois de recusa definitiva na repetição', async () => {
    const incerto = mockProblemDetails({ status: 500 });
    const recusado = mockProblemDetails({
      status: 409,
      code: 'uniplus.selecao.recurso.ja_encaminhado',
    });
    api.encaminhar.mockReturnValueOnce(of(apiFailure(incerto, 500, headers)));
    api.encaminhar.mockReturnValueOnce(of(apiFailure(recusado, 409, headers)));
    const envio = TestBed.inject(EncaminhamentoDoRecurso).envio;
    expect(await envio.enviar(recurso)).toBe('sem-confirmacao');
    expect(envio.semConfirmacao()).toEqual(recurso);
    expect(await envio.enviar(recurso)).toBe('recusado');
    expect(envio.semConfirmacao()).toBeNull();
  });
});
