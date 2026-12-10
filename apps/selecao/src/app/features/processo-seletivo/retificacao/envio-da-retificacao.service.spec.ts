import { HttpHeaders, type HttpContext } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFailure, apiOk, type ApiResult, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  CODIGO_ESPERA_ESGOTADA,
  IDEMPOTENCY_KEY_TOKEN,
  IDEMPOTENCY_PROBLEM_CODES,
} from '@uniplus/shared-core/idempotency';
import { RetificacaoDoProcessoApi, type PedidoDeRetificacao } from '@uniplus/shared-data/selecao';

import { EnvioDaRetificacao } from './envio-da-retificacao.service';

const PEDIDO: PedidoDeRetificacao = {
  motivo: 'Correção das datas',
  documentoEditalId: 'documento',
  ato: {
    orgao: 'Reitoria',
    serie: '1',
    ano: 2027,
    dataDoAto: '2027-01-15',
    assinante: 'Reitoria',
    tipoAtoCodigo: 'PORTARIA',
  },
  configuracao: { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 },
};
const ETAG = 'W/"versao:1"';

function problema(status: number, code = 'recusa'): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Falha no envio',
    detail: 'Tente novamente.',
    status,
    code,
    traceId: '',
  };
}

describe('EnvioDaRetificacao', () => {
  let envio: EnvioDaRetificacao;
  let respostas: Subject<ApiResult<void>>[];
  let retificar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    respostas = [];
    retificar = vi.fn(() => {
      const resposta = new Subject<ApiResult<void>>();
      respostas.push(resposta);
      return resposta.asObservable();
    });
    TestBed.configureTestingModule({
      providers: [
        EnvioDaRetificacao,
        { provide: RetificacaoDoProcessoApi, useValue: { retificar } },
      ],
    });
    envio = TestBed.inject(EnvioDaRetificacao);
  });

  function chave(indice: number): string | null {
    const contexto = retificar.mock.calls[indice][3] as HttpContext;
    return contexto.get(IDEMPOTENCY_KEY_TOKEN);
  }

  function recusar(indice: number, falha: ProblemDetails): void {
    respostas[indice].next(apiFailure(falha, falha.status, new HttpHeaders()));
  }

  function concluir(indice: number, etag = '"nova"'): void {
    respostas[indice].next(apiOk(undefined, 204, new HttpHeaders({ ETag: etag })));
  }

  it('conclui com ETag e renova a chave para o próximo envio', async () => {
    const primeira = envio.enviar('processo', PEDIDO, ETAG);
    concluir(0);
    await primeira;
    expect(envio.estado()).toEqual({ estado: 'concluido', etag: '"nova"' });
    const segunda = envio.enviar('processo', PEDIDO, ETAG);
    expect(chave(1)).not.toBe(chave(0));
    concluir(1);
    await segunda;
  });

  it.each([
    [0, 'rede'],
    [500, 'servidor'],
    [409, IDEMPOTENCY_PROBLEM_CODES.PROCESSING_CONFLICT],
  ])(
    'resposta %i inconclusiva conserva pedido, ETag e chave na repetição',
    async (status, codigo) => {
      const pedido = { ...structuredClone(PEDIDO), motivo: PEDIDO.motivo };
      const primeira = envio.enviar('processo', pedido, ETAG);
      recusar(0, problema(status, codigo));
      await primeira;
      expect(envio.estado()).toMatchObject({ estado: 'naoConfirmado', problema: { code: codigo } });
      expect(envio.bloqueiaEdicao()).toBe(true);
      pedido.motivo = 'Alterado depois do envio';
      await envio.enviar('outro', pedido, 'outra');
      expect(retificar).toHaveBeenCalledTimes(1);
      const repeticao = envio.repetir();
      expect(retificar.mock.calls[1].slice(0, 3)).toEqual(['processo', PEDIDO, ETAG]);
      expect(chave(1)).toBe(chave(0));
      concluir(1);
      await repeticao;
    },
  );

  it('espera esgotada é definitiva e usa chave nova no próximo envio', async () => {
    const primeira = envio.enviar('processo', PEDIDO, ETAG);
    recusar(0, problema(503, CODIGO_ESPERA_ESGOTADA));
    await primeira;
    expect(envio.estado().estado).toBe('recusado');
    const segunda = envio.enviar('processo', PEDIDO, ETAG);
    expect(chave(1)).not.toBe(chave(0));
    concluir(1);
    await segunda;
  });

  it('guarda a falha completa quando a versão mudou', async () => {
    const primeira = envio.enviar('processo', PEDIDO, ETAG);
    const falha = problema(412);
    recusar(0, falha);
    await primeira;
    expect(envio.estado()).toMatchObject({ estado: 'versaoMudou', problema: falha });
  });

  it('preserva as duas causas de 422 e renova a chave', async () => {
    const primeira = envio.enviar('processo', PEDIDO, ETAG);
    const falha = {
      ...problema(422),
      errors: [
        { field: 'motivo', code: 'invalido', message: 'Informe o motivo.' },
        { field: '/etapas/0/inicio', code: 'data', message: 'Corrija a data.' },
      ],
    };
    recusar(0, falha);
    await primeira;
    expect(envio.estado()).toEqual({ estado: 'recusado', problema: falha, pedido: PEDIDO });
    const segunda = envio.enviar('processo', PEDIDO, ETAG);
    expect(chave(1)).not.toBe(chave(0));
    concluir(1);
    await segunda;
  });

  it('ignora envio duplicado enquanto aguarda resposta', async () => {
    const primeira = envio.enviar('processo', PEDIDO, ETAG);
    expect(envio.bloqueiaEdicao()).toBe(true);
    await envio.enviar('processo', PEDIDO, ETAG);
    expect(retificar).toHaveBeenCalledTimes(1);
    concluir(0);
    await primeira;
  });

  it('descarta resposta abandonada sem interferir no novo envio', async () => {
    const primeira = envio.enviar('processo', PEDIDO, ETAG);
    envio.reiniciar();
    const segunda = envio.enviar('outro', PEDIDO, ETAG);
    expect(chave(1)).not.toBe(chave(0));
    concluir(0);
    await primeira;
    expect(envio.estado().estado).toBe('enviando');
    concluir(1);
    await segunda;
    expect(envio.estado().estado).toBe('concluido');
  });
});
