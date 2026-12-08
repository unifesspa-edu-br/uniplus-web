import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { Subject, firstValueFrom, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

describe('Resposta de conformidade de outro rascunho', () => {
  it.each(['estrutural', 'legal'] as const)(
    'não altera a revisão nem a falha %s do rascunho aberto',
    async (tipo) => {
      const resposta = new Subject<ApiResult<never>>();
      const problema = { type: 'about:blank', title: 'Recusa', code: '', traceId: '', status: 400 };
      TestBed.configureTestingModule({
        providers: [
          RascunhoAbertoService,
          OperacoesDePublicacaoDoRascunho,
          {
            provide: RascunhosDeProcessosSeletivosApi,
            useValue: {
              obter: () =>
                of(
                  apiOk(
                    { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 },
                    200,
                    new HttpHeaders({ ETag: '2' }),
                  ),
                ),
              obterConformidade: () => resposta,
              obterConformidadeLegal: () => resposta,
            },
          },
        ],
      });
      const leitura = TestBed.inject(RascunhoAbertoService);
      const operacoes = TestBed.inject(OperacoesDePublicacaoDoRascunho);
      leitura.carregar('primeiro');
      const resultado =
        tipo === 'estrutural'
          ? firstValueFrom(operacoes.obterConformidade('primeiro'))
          : firstValueFrom(operacoes.obterConformidadeLegal('primeiro'));
      leitura.carregar('segundo');
      resposta.next(apiFailure(problema, 400, new HttpHeaders({ 'X-Revisao-Do-Rascunho': '1' })));
      expect(await resultado).toMatchObject({ ok: false, problem: problema });
      expect(leitura.revisaoDivergente()).toBe(false);
      expect(operacoes.falhaEstrutural()).toBeNull();
      expect(operacoes.falhaLegal()).toBeNull();
    },
  );
});
