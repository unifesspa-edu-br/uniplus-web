import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import { CapacidadesNaBancaApi } from '@uniplus/shared-data/selecao';
import type { CapacidadesNaBancaDto } from '@uniplus/shared-data/selecao';
import { HttpHeaders } from '@angular/common/http';
import { Observable, Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from './capacidades-na-banca.service';

const PROCESSO = '01960000-0000-7000-0000-000000000001';
const OUTRO_PROCESSO = '01960000-0000-7000-0000-000000000002';
const CABECALHOS = new HttpHeaders();

const DTO: CapacidadesNaBancaDto = {
  gerarEnvioAoInep: true,
  importarRetornoDoInep: false,
  consultarRetornoDoInep: true,
  consultarEnviosDoInep: false,
  decidirHomologacao: false,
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
  const obter = vi.fn<(id: string) => Observable<ApiResult<CapacidadesNaBancaDto>>>();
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

    expect(leitura.estado === 'lida' && Object.values(leitura.capacidades).every((v) => !v)).toBe(
      true,
    );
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

  it('descarta a memória e a resposta atrasada quando a pessoa muda', async () => {
    const atrasada = new Subject<ApiResult<CapacidadesNaBancaDto>>();
    obter.mockReturnValueOnce(atrasada);
    const antiga = servico.ler(PROCESSO);

    sessao.set('pessoa-b:1');
    obter.mockReturnValueOnce(of(ok({ ...DTO, gerarEnvioAoInep: false })));
    await servico.ler(PROCESSO);
    atrasada.next(ok(DTO));
    atrasada.complete();
    await antiga;

    const atual = servico.capacidadesDe(PROCESSO);
    expect(atual.estado === 'lida' && atual.capacidades.gerarEnvioAoInep).toBe(false);
  });
});
