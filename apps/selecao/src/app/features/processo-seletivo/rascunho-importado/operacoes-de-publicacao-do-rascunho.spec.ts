import { HttpContext, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

describe('Operações de publicação do rascunho', () => {
  it('não envia publicação quando a revisão diverge', async () => {
    const publicar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        OperacoesDePublicacaoDoRascunho,
        {
          provide: RascunhoAbertoService,
          useValue: {
            estado: () => ({ tipo: 'aberto', etag: '1' }),
            revisaoDivergente: () => true,
          },
        },
        { provide: RascunhosDeProcessosSeletivosApi, useValue: { publicar } },
      ],
    });
    const operacoes = TestBed.inject(OperacoesDePublicacaoDoRascunho);
    const resultado = await firstValueFrom(
      operacoes.publicar('id', {} as Parameters<typeof operacoes.publicar>[1], new HttpContext()),
    );
    expect(resultado.ok).toBe(false);
    expect(resultado.status).toBe(412);
    expect(publicar).not.toHaveBeenCalled();
  });
  it('compara a revisão de cada diagnóstico e preserva o contexto e o ETag na publicação', async () => {
    const diagnostico = apiOk(
      { itens: [] },
      200,
      new HttpHeaders({ 'X-Revisao-Do-Rascunho': '2' }),
    );
    const publicar = vi.fn(() => of(apiOk({}, 201, new HttpHeaders())));
    const conferirRevisao = vi.fn();
    const estado = { tipo: 'aberto', etag: '"2"' };
    TestBed.configureTestingModule({
      providers: [
        OperacoesDePublicacaoDoRascunho,
        {
          provide: RascunhoAbertoService,
          useValue: {
            estado: () => estado,
            idDoRascunho: () => 'id',
            revisaoDivergente: () => false,
            conferirRevisao,
          },
        },
        {
          provide: RascunhosDeProcessosSeletivosApi,
          useValue: {
            obterConformidade: () => of(diagnostico),
            obterConformidadeLegal: () => of(diagnostico),
            publicar,
          },
        },
      ],
    });
    const operacoes = TestBed.inject(OperacoesDePublicacaoDoRascunho);
    await firstValueFrom(operacoes.obterConformidade('id'));
    await firstValueFrom(operacoes.obterConformidadeLegal('id'));
    expect(conferirRevisao).toHaveBeenCalledTimes(2);
    expect(conferirRevisao).toHaveBeenCalledWith('2');
    const contexto = new HttpContext();
    const pedido = {} as Parameters<typeof operacoes.publicar>[1];
    const resposta = await firstValueFrom(operacoes.publicar('id', pedido, contexto));
    expect(publicar).toHaveBeenCalledWith('id', pedido, '"2"', contexto);
    expect(resposta.ok).toBe(true);
  });
});
