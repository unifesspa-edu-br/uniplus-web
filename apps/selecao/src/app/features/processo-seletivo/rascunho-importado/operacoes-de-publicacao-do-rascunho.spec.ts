import { HttpContext, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

function provedorDaLeitura(conferirRevisao: ReturnType<typeof vi.fn>) {
  const estado = { tipo: 'aberto', etag: '"2"' };
  return {
    provide: RascunhoAbertoService,
    useValue: {
      estado: () => estado,
      idDoRascunho: () => 'id',
      revisaoDivergente: () => false,
      atualizando: () => false,
      registrarRecusa: vi.fn(),
      conferirRevisao,
    },
  };
}

function provedorDaApi(publicar: ReturnType<typeof vi.fn>) {
  const diagnostico = apiOk({ itens: [] }, 200, new HttpHeaders({ 'X-Revisao-Do-Rascunho': '2' }));
  return {
    provide: RascunhosDeProcessosSeletivosApi,
    useValue: {
      obterConformidade: () => of(diagnostico),
      obterConformidadeLegal: () => of(diagnostico),
      publicar,
    },
  };
}

async function conferirDiagnosticos(
  operacoes: OperacoesDePublicacaoDoRascunho,
  conferirRevisao: ReturnType<typeof vi.fn>,
) {
  await firstValueFrom(operacoes.obterConformidade('id'));
  await firstValueFrom(operacoes.obterConformidadeLegal('id'));
  expect(conferirRevisao).toHaveBeenCalledTimes(2);
  expect(conferirRevisao).toHaveBeenCalledWith('2');
}

function configurarOperacoes(
  publicar: ReturnType<typeof vi.fn>,
  conferirRevisao: ReturnType<typeof vi.fn>,
) {
  TestBed.configureTestingModule({
    providers: [
      OperacoesDePublicacaoDoRascunho,
      provedorDaLeitura(conferirRevisao),
      provedorDaApi(publicar),
    ],
  });
}

describe('Operações de publicação do rascunho', () => {
  it('compara a revisão de cada diagnóstico e preserva o contexto e o ETag na publicação', async () => {
    const publicar = vi.fn(() => of(apiOk({}, 201, new HttpHeaders())));
    const conferirRevisao = vi.fn();
    configurarOperacoes(publicar, conferirRevisao);
    const operacoes = TestBed.inject(OperacoesDePublicacaoDoRascunho);
    await conferirDiagnosticos(operacoes, conferirRevisao);
    const contexto = new HttpContext();
    const pedido = {} as Parameters<typeof operacoes.publicar>[1];
    const resposta = await firstValueFrom(operacoes.publicar('id', pedido, contexto));
    expect(publicar).toHaveBeenCalledWith('id', pedido, '"2"', contexto);
    expect(resposta.ok).toBe(true);
  });
});
