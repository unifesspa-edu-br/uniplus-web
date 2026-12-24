import { type TestRequest, HttpTestingController } from '@angular/common/http/testing';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo,
} from '@uniplus/shared-data/selecao';

import { CenarioDaConvocacao, recusaDaApi } from '../convocacao.testing';
import { LeituraDosPedidos } from './leitura-dos-pedidos';
import {
  CONVOCACAO_DOS_PEDIDOS,
  EXPLICACAO,
  URL_DOS_PEDIDOS,
  itemEm,
  TEXTO_DO_PARECER,
  umaConferencia,
  umParecer,
  umPedido,
} from './pedidos-de-reenvio.testing';

const SEM_RESPOSTA = 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.';
const PRORROGADO = '2027-02-06T02:59:00Z';
const AVISO_DA_PRORROGACAO =
  'O prazo de Habilitação agora termina em 05/02/2027, 23:59, horário de Belém.';

describe('LeituraDosPedidos', () => {
  let leitura: LeituraDosPedidos;
  let cenario: CenarioDaConvocacao;
  let http: HttpTestingController;
  const erros = { handleError: vi.fn() };

  beforeEach(() => {
    erros.handleError.mockClear();
    cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [
        ...cenario.provedores(),
        LeituraDosPedidos,
        { provide: ErrorHandler, useValue: erros },
      ],
    });
    leitura = TestBed.inject(LeituraDosPedidos);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    cenario.conferirPedidos();
    vi.restoreAllMocks();
  });

  /** Cada leitura pede também a lista das convocações, respondida já. */
  const pedidoDaLeitura = (): TestRequest => {
    cenario.pedidoDaLista().flush([...cenario.convocacoes]);
    return http.expectOne(URL_DOS_PEDIDOS);
  };
  const abrirCom = (...pedidos: PedidoDeReenvioDto[]): void => {
    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);
    pedidoDaLeitura().flush(umaConferencia(pedidos));
  };
  const fins = (): (string | null)[] => {
    const estado = leitura.estado();
    if (estado.tipo !== 'pronto') return [];
    return estado.formularios.flatMap((f) => f.pedidos.map((p) => p.fimDoPrazo));
  };
  const mudarAVisibilidade = (visibilidade: DocumentVisibilityState): void => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibilidade);
    document.dispatchEvent(new Event('visibilitychange'));
  };

  it('fica carregando até a resposta, e então tem os pedidos por formulário', () => {
    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);
    expect(leitura.estado()).toEqual({ tipo: 'carregando' });

    pedidoDaLeitura().flush(umaConferencia([umPedido()]));

    expect(leitura.estado()).toMatchObject({
      tipo: 'pronto',
      formularios: [{ titulo: 'Habilitação' }],
    });
  });

  it('o 404 da API diz que não existe', () => {
    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);

    pedidoDaLeitura().flush(...recusaDaApi(404, 'Convocação não encontrada'));

    expect(leitura.estado()).toEqual({
      tipo: 'inexistente',
      mensagem: 'Convocação não encontrada',
    });
  });

  it.each([403, 422])('a recusa %i da API é falha, com o título dela', (status) => {
    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);

    pedidoDaLeitura().flush(...recusaDaApi(status, 'Recusa de teste'));

    expect(leitura.estado()).toEqual({ tipo: 'falha', mensagem: 'Recusa de teste' });
  });

  it('a falta de resposta é falha com a mensagem padrão', () => {
    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);

    pedidoDaLeitura().error(new ProgressEvent('error'));

    expect(leitura.estado()).toEqual({ tipo: 'falha', mensagem: SEM_RESPOSTA });
  });

  it('a resposta que a tela não entende é registrada sem o conteúdo nem a causa', () => {
    const semItens = { ...umPedido(), itens: null, explicacao: EXPLICACAO };

    abrirCom(semItens as unknown as PedidoDeReenvioDto);

    expect(leitura.estado()).toEqual({ tipo: 'falha', mensagem: SEM_RESPOSTA });
    expect(erros.handleError.mock.calls).toEqual([
      [new Error('Não foi possível montar os pedidos de reenvio.')],
    ]);
  });

  it('reler conserva a tela, anuncia o prazo que mudou e troca os pedidos', () => {
    abrirCom(umPedido());

    expect(leitura.reler()).toBe(true);
    expect(leitura.relendo()).toBe(true);
    expect(leitura.estado().tipo).toBe('pronto');
    pedidoDaLeitura().flush(umaConferencia([umPedido({ fimDoPrazo: PRORROGADO })]));

    expect(leitura.relendo()).toBe(false);
    expect(fins()).toEqual(['05/02/2027, 23:59, horário de Belém']);
    expect(leitura.anuncio.aviso().texto).toBe(AVISO_DA_PRORROGACAO);
  });

  it('a releitura sem mudança de prazo não anuncia nada', () => {
    abrirCom(umPedido());

    leitura.reler();
    pedidoDaLeitura().flush(umaConferencia([umPedido()]));

    expect(leitura.anuncio.aviso().texto).toBe('');
  });

  it('a releitura que falha deixa a tela como estava e guarda o motivo', () => {
    abrirCom(umPedido());
    const antes = leitura.estado();

    leitura.reler();
    pedidoDaLeitura().error(new ProgressEvent('error'));

    expect(leitura.estado()).toBe(antes);
    expect(leitura.falhaDaReleitura()).toBe(SEM_RESPOSTA);
    expect(leitura.reler()).toBe(true);
    expect(leitura.falhaDaReleitura()).toBeNull();
    pedidoDaLeitura().flush(umaConferencia([umPedido()]));
  });

  it('a releitura que já não acha a convocação diz que não existe', () => {
    abrirCom(umPedido());

    leitura.reler();
    pedidoDaLeitura().flush(...recusaDaApi(404, 'Convocação não encontrada'));

    expect(leitura.estado().tipo).toBe('inexistente');
  });

  it('não relê enquanto carrega nem com outra releitura em curso', () => {
    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);
    expect(leitura.reler()).toBe(false);
    pedidoDaLeitura().flush(umaConferencia([umPedido()]));

    leitura.reler();
    expect(leitura.reler()).toBe(false);
    pedidoDaLeitura().flush(umaConferencia([umPedido()]));
  });

  it('relê quando a pessoa volta à aba, e não quando a deixa', () => {
    abrirCom(umPedido());

    mudarAVisibilidade('hidden');
    http.expectNone(URL_DOS_PEDIDOS);
    mudarAVisibilidade('visible');

    pedidoDaLeitura().flush(umaConferencia([umPedido({ fimDoPrazo: PRORROGADO })]));
    expect(leitura.anuncio.aviso().texto).toBe(AVISO_DA_PRORROGACAO);
  });

  it('a volta à aba durante a abertura é atendida uma vez, depois da resposta', () => {
    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);
    const abertura = pedidoDaLeitura();
    mudarAVisibilidade('visible');
    mudarAVisibilidade('visible');
    http.expectNone(URL_DOS_PEDIDOS);

    abertura.flush(umaConferencia([umPedido()]));
    pedidoDaLeitura().flush(umaConferencia([umPedido({ fimDoPrazo: PRORROGADO })]));

    expect(fins()).toEqual(['05/02/2027, 23:59, horário de Belém']);
    expect(leitura.relendo()).toBe(false);
    http.expectNone(URL_DOS_PEDIDOS);
  });

  it.each([
    ['dá certo', (pedido: TestRequest) => pedido.flush(umaConferencia([umPedido()]))],
    ['falha', (pedido: TestRequest) => pedido.error(new ProgressEvent('error'))],
  ])('a volta à aba durante uma releitura que %s é atendida uma vez, depois', (_, responder) => {
    abrirCom(umPedido());
    leitura.reler();
    const emCurso = pedidoDaLeitura();
    mudarAVisibilidade('visible');
    mudarAVisibilidade('visible');
    http.expectNone(URL_DOS_PEDIDOS);

    responder(emCurso);
    pedidoDaLeitura().flush(umaConferencia([umPedido({ fimDoPrazo: PRORROGADO })]));

    expect(fins()).toEqual(['05/02/2027, 23:59, horário de Belém']);
    expect(leitura.falhaDaReleitura()).toBeNull();
    http.expectNone(URL_DOS_PEDIDOS);
  });

  it('a volta à aba guardada não sobrevive à abertura que falha', () => {
    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);
    const abertura = pedidoDaLeitura();
    mudarAVisibilidade('visible');

    abertura.error(new ProgressEvent('error'));

    http.expectNone(URL_DOS_PEDIDOS);
    expect(leitura.estado().tipo).toBe('falha');
  });

  it('trocar de convocação descarta a volta à aba guardada', () => {
    const outra = { ...CONVOCACAO_DOS_PEDIDOS, convocacaoId: 'outra-convocacao' };
    abrirCom(umPedido());
    leitura.reler();
    const emCurso = pedidoDaLeitura();
    mudarAVisibilidade('visible');

    leitura.abrir(outra);
    expect(emCurso.cancelled).toBe(true);
    http
      .expectOne(URL_DOS_PEDIDOS.replace(CONVOCACAO_DOS_PEDIDOS.convocacaoId, outra.convocacaoId))
      .flush(umaConferencia());
    cenario.pedidoDaLista().flush([]);

    http.expectNone(() => true);
  });

  it('reler anuncia num só aviso o prazo e a situação que mudaram, sem o texto do pedido', () => {
    abrirCom(umPedido());

    leitura.reler();
    const encerrado = itemEm(SituacaoDoItemDoPedidoCodigo.PRAZO_ENCERRADO);
    pedidoDaLeitura().flush(
      umaConferencia([umPedido({ fimDoPrazo: PRORROGADO, itens: [encerrado] })]),
    );

    expect(leitura.anuncio.aviso().texto).toBe(
      `${AVISO_DA_PRORROGACAO} Comprovante de residência: O prazo terminou em 05/02/2027, 23:59, horário de Belém. Vale o que você enviou antes.`,
    );
    expect(leitura.anuncio.aviso().texto).not.toContain(EXPLICACAO);
  });

  it('abrir de novo cancela a releitura em curso', () => {
    abrirCom(umPedido());
    leitura.reler();
    const releitura = pedidoDaLeitura();

    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);

    expect(releitura.cancelled).toBe(true);
    expect(leitura.relendo()).toBe(false);
    pedidoDaLeitura().flush(umaConferencia());
  });

  it('a recusa da lista das convocações é falha, com o título dela', () => {
    leitura.abrir(CONVOCACAO_DOS_PEDIDOS);

    cenario.pedidoDaLista().flush(...recusaDaApi(403, 'Recusa de teste'));
    http.expectOne(URL_DOS_PEDIDOS).flush(umaConferencia());

    expect(leitura.estado()).toEqual({ tipo: 'falha', mensagem: 'Recusa de teste' });
  });

  it('reler anuncia o parecer que mudou, sem o motivo nem o texto', () => {
    abrirCom(umPedido());

    leitura.reler();
    pedidoDaLeitura().flush(umaConferencia([umPedido()], [umParecer()]));

    expect(leitura.anuncio.aviso().texto).toBe('O parecer preliminar foi atualizado.');
    expect(leitura.anuncio.aviso().texto).not.toContain(TEXTO_DO_PARECER);
  });
});
