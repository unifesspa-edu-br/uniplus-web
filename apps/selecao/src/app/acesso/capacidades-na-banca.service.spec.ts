import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  apiFailure,
  apiOk,
} from '@uniplus/shared-core/http';
import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import { CapacidadesNaBancaApi } from '@uniplus/shared-data/selecao';
import type { CapacidadesNaBancaDto } from '@uniplus/shared-data/selecao';
import { HttpContext, HttpHeaders } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEM_CAPACIDADES } from './capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from './capacidades-na-banca.service';

const PROCESSO = '01960000-0000-7000-0000-000000000001';
const OUTRO_PROCESSO = '01960000-0000-7000-0000-000000000002';
const CABECALHOS = new HttpHeaders();

const DTO: CapacidadesNaBancaDto = {
  gerarEnvioAoInep: true,
  importarRetornoDoInep: false,
  consultarRetornoDoInep: true,
  consultarEnviosDoInep: false,
  resolverConflitoDoInep: true,
  decidirHomologacao: false,
  bancasDeHomologacao: [],
  bancasDeAvaliacao: [],
  emitirParecerDaClassificacao: false,
  bancasDaClassificacao: [],
  bancasDeRecurso: [],
  bancasComSessoes: [],
};

const ok = (data: CapacidadesNaBancaDto): ApiResult<CapacidadesNaBancaDto> =>
  apiOk(data, 200, CABECALHOS);
const falha = (status: number): ApiResult<CapacidadesNaBancaDto> =>
  apiFailure(
    { status, code: 'x', title: 'x', type: 'x', traceId: '' } as ProblemDetails,
    status,
    CABECALHOS,
  );

describe('CapacidadesNaBancaDoProcesso', () => {
  const sessao = signal<string | null>('pessoa-a:1');
  const obter =
    vi.fn<
      (id: string, contexto?: HttpContext) => Observable<ApiResult<Partial<CapacidadesNaBancaDto>>>
    >();
  let servico: CapacidadesNaBancaDoProcesso;

  beforeEach(() => {
    sessao.set('pessoa-a:1');
    obter.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: CapacidadesNaBancaApi, useValue: { obter } },
        { provide: AuthService, useValue: { sessao } },
      ],
    });
    servico = TestBed.inject(CapacidadesNaBancaDoProcesso);
  });

  it('antes de qualquer leitura, o processo está lendo', () => {
    expect(servico.capacidadesDe(PROCESSO)).toEqual({ estado: 'lendo' });
  });

  it('guarda o que a API devolveu e o entrega pelo tipo próprio', async () => {
    obter.mockReturnValue(of(ok(DTO)));

    const leitura = await servico.ler(PROCESSO);

    expect(leitura).toEqual({ estado: 'lida', capacidades: DTO });
    expect(servico.capacidadesDe(PROCESSO)).toEqual(leitura);
    expect(servico.capacidadesDe(OUTRO_PROCESSO)).toEqual({ estado: 'lendo' });
  });

  it('preserva as bancas informadas pela API', async () => {
    const bancas = [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca' }];
    obter.mockReturnValue(of(ok({ ...DTO, bancasDeHomologacao: bancas })));
    expect(await servico.ler(PROCESSO)).toEqual({
      estado: 'lida',
      capacidades: { ...DTO, bancasDeHomologacao: bancas },
    });
  });

  it('trata a ausência das bancas como lista vazia', async () => {
    const { bancasDeHomologacao, ...antigo } = DTO;
    expect(bancasDeHomologacao).toEqual([]);
    obter.mockReturnValue(of(ok(antigo as CapacidadesNaBancaDto)));
    expect(await servico.ler(PROCESSO)).toEqual({ estado: 'lida', capacidades: DTO });
  });

  it('trata a ausência das bancas de avaliação, na API que não as informa, como lista vazia', async () => {
    const { bancasDeAvaliacao, ...antigo } = DTO;
    expect(bancasDeAvaliacao).toEqual([]);
    obter.mockReturnValue(of(apiOk(antigo, 200, CABECALHOS)));
    expect(await servico.ler(PROCESSO)).toEqual({ estado: 'lida', capacidades: DTO });
  });

  it('trata a ausência das bancas com sessões, na API que não as informa, como lista vazia', async () => {
    const { bancasComSessoes, ...antigo } = DTO;
    expect(bancasComSessoes).toEqual([]);
    obter.mockReturnValue(of(apiOk(antigo, 200, CABECALHOS)));
    expect(await servico.ler(PROCESSO)).toEqual({ estado: 'lida', capacidades: DTO });
  });

  it('trata a ausência das bancas da classificação como lista vazia', async () => {
    const { bancasDaClassificacao, ...antigo } = DTO;
    expect(bancasDaClassificacao).toEqual([]);
    obter.mockReturnValue(of(apiOk(antigo, 200, CABECALHOS)));
    expect(await servico.ler(PROCESSO)).toEqual({ estado: 'lida', capacidades: DTO });
  });

  it('trata a ausência das bancas de recurso como lista vazia', async () => {
    const { bancasDeRecurso, ...antigo } = DTO;
    expect(bancasDeRecurso).toEqual([]);
    obter.mockReturnValue(of(ok(antigo as CapacidadesNaBancaDto)));
    expect(await servico.ler(PROCESSO)).toEqual({ estado: 'lida', capacidades: DTO });
  });

  it('lê de novo a cada chamada de ler, porque a API não guarda cache', async () => {
    obter.mockReturnValue(of(ok(DTO)));
    await servico.ler(PROCESSO);
    await servico.ler(PROCESSO);

    expect(obter).toHaveBeenCalledTimes(2);
  });

  it('divide a mesma leitura entre chamadas ao mesmo tempo', async () => {
    const resposta = new Subject<ApiResult<CapacidadesNaBancaDto>>();
    obter.mockReturnValue(resposta);

    const primeira = servico.ler(PROCESSO);
    const segunda = servico.ler(PROCESSO);
    resposta.next(ok(DTO));
    resposta.complete();

    expect(await primeira).toBe(await segunda);
    expect(obter).toHaveBeenCalledTimes(1);
  });

  it('trata 404 como sem nenhuma capacidade', async () => {
    obter.mockReturnValue(of(falha(404)));

    const leitura = await servico.ler(PROCESSO);

    expect(leitura).toEqual({ estado: 'lida', capacidades: SEM_CAPACIDADES });
  });

  it.each([401, 403])('trata %i como recusada', async (status) => {
    obter.mockReturnValue(of(falha(status)));

    expect(await servico.ler(PROCESSO)).toEqual({ estado: 'recusada' });
  });

  it.each([503, 500, 406])('trata %i como indisponível', async (status) => {
    obter.mockReturnValue(of(falha(status)));

    expect((await servico.ler(PROCESSO)).estado).toBe('indisponivel');
  });

  it('trata a falha de rede como indisponível', async () => {
    obter.mockReturnValue(throwError(() => new Error('sem rede')));

    expect((await servico.ler(PROCESSO)).estado).toBe('indisponivel');
  });

  it('mantém a memória na renovação do token', async () => {
    obter.mockReturnValue(of(ok(DTO)));
    await servico.ler(PROCESSO);

    sessao.set('pessoa-a:2');

    expect(servico.capacidadesDe(PROCESSO).estado).toBe('lida');
  });

  it('a resposta atrasada de outra pessoa não decide: quem esperava recebe a leitura da pessoa atual', async () => {
    const atrasada = new Subject<ApiResult<CapacidadesNaBancaDto>>();
    obter.mockReturnValueOnce(atrasada);
    const antiga = servico.ler(PROCESSO);

    sessao.set('pessoa-b:1');
    obter.mockReturnValue(of(ok({ ...DTO, gerarEnvioAoInep: false })));
    atrasada.next(ok(DTO));
    atrasada.complete();
    const leitura = await antiga;

    expect(leitura.estado === 'lida' && leitura.capacidades.gerarEnvioAoInep).toBe(false);
    expect(obter).toHaveBeenCalledTimes(2);
    const guardada = servico.capacidadesDe(PROCESSO);
    expect(guardada.estado === 'lida' && guardada.capacidades.gerarEnvioAoInep).toBe(false);
  });

  it('descarta a memória quando a pessoa muda, sem esperar outra leitura', async () => {
    obter.mockReturnValue(of(ok(DTO)));
    await servico.ler(PROCESSO);

    sessao.set('pessoa-b:1');

    expect(servico.capacidadesDe(PROCESSO)).toEqual({ estado: 'lendo' });
  });

  it('enquanto lê de novo, o valor guardado fica lendo e não oferece o que já foi concedido', async () => {
    obter.mockReturnValueOnce(of(ok(DTO)));
    await servico.ler(PROCESSO);
    const releitura = new Subject<ApiResult<CapacidadesNaBancaDto>>();
    obter.mockReturnValueOnce(releitura);

    const pendente = servico.ler(PROCESSO);

    expect(servico.capacidadesDe(PROCESSO)).toEqual({ estado: 'lendo' });
    releitura.next(ok({ ...DTO, gerarEnvioAoInep: false }));
    releitura.complete();
    await pendente;
    const guardada = servico.capacidadesDe(PROCESSO);
    expect(guardada.estado === 'lida' && guardada.capacidades.gerarEnvioAoInep).toBe(false);
  });

  it('quem só apoia a tela marca a recusa de permissão como tratada na chamada', async () => {
    const contextos: (boolean | undefined)[] = [];
    obter.mockImplementation((_id, contexto) => {
      contextos.push(contexto?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA));
      return of(ok(DTO));
    });

    await servico.ler(PROCESSO, true);
    await servico.ler(OUTRO_PROCESSO);

    expect(contextos).toEqual([true, undefined]);
  });

  it('não divide a leitura da guarda com a de apoio, porque a recusa é tratada de outro modo', async () => {
    const resposta = new Subject<ApiResult<CapacidadesNaBancaDto>>();
    obter.mockReturnValue(resposta);

    const daGuarda = servico.ler(PROCESSO);
    const deApoio = servico.ler(PROCESSO, true);
    resposta.next(ok(DTO));
    resposta.complete();
    await Promise.all([daGuarda, deApoio]);

    expect(obter).toHaveBeenCalledTimes(2);
  });
});
