import { TestBed } from '@angular/core/testing';
import { abrirAcessoComRecusa, type ApiResult } from '@uniplus/shared-core/http';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SITUACAO_DO_ANEXO, ok, pedido, recusa } from './testes';
import {
  GESTOR,
  abrirPedido,
  botao,
  clicar,
  decidirNoResumo,
  dublesDoPedido,
  esperar,
} from './pedido-detalhe.page.testing';

const RECUSA_DA_ABERTURA = 'O documento não pôde ser aberto.';
const ENDERECO = 'https://armazenamento.exemplo.test/get';

type Acesso = ApiResult<{ readonly url: string }>;

const comDocumento = pedido({
  anexos: [
    {
      id: 'a1',
      situacao: SITUACAO_DO_ANEXO.VERIFICADO,
      tamanhoDeclarado: 10,
      enviadoEm: '2026-10-28T12:30:00Z',
    },
  ],
});

describe('PedidoDetalhePage — abertura de documento em andamento', () => {
  const dubles = dublesDoPedido();
  const { api, anexos } = dubles;
  const abrir = abrirPedido(dubles);
  beforeEach(() => TestBed.resetTestingModule());
  afterEach(() => vi.restoreAllMocks());

  /** Abre o documento com a consulta em andamento; `responder` a conclui. */
  async function abrirDocumento() {
    const { fixture, host } = await abrir([GESTOR], comDocumento);
    const aba = { opener: {}, location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    let concluir: (acesso: Acesso) => void = () => undefined;
    const consulta = new Promise<Acesso>((resolver) => (concluir = resolver));
    anexos.abrir.mockImplementation((_pedido, _anexo, aindaVale: () => boolean) =>
      abrirAcessoComRecusa(
        () => consulta,
        aindaVale,
        () => RECUSA_DA_ABERTURA,
      ),
    );
    await clicar(fixture, botao(host, 'Abrir documento'));
    const responder = async (acesso: Acesso) => {
      concluir(acesso);
      await esperar(fixture);
    };
    return { fixture, host, aba, responder };
  }

  it('sem nada no meio, a recusa aparece na página', async () => {
    const { host, responder } = await abrirDocumento();

    await responder(recusa('uniplus.autorizacao.pedido.anexo_nao_verificado'));

    expect(host.textContent).toContain(RECUSA_DA_ABERTURA);
  });

  it.each(['Aprovar', 'Recusar'])(
    'depois de pedir a decisão "%s", a recusa atrasada não vira aviso',
    async (decisao) => {
      const { fixture, host, aba, responder } = await abrirDocumento();
      await decidirNoResumo(fixture, host, decisao);

      await responder(recusa('uniplus.autorizacao.pedido.anexo_nao_verificado'));

      expect(aba.close).toHaveBeenCalled();
      expect(host.textContent).not.toContain(RECUSA_DA_ABERTURA);
    },
  );

  it('depois de pedir uma decisão, o acesso atrasado não abre o documento', async () => {
    const { fixture, host, aba, responder } = await abrirDocumento();
    await decidirNoResumo(fixture, host, 'Aprovar');

    await responder(ok({ url: ENDERECO }));

    expect(aba.close).toHaveBeenCalled();
    expect(aba.location.href).toBe('');
  });

  it.each([
    ['recusa', recusa('uniplus.autorizacao.pedido.anexo_nao_verificado')],
    ['resposta com o endereço', ok({ url: ENDERECO })],
  ])('com outro pedido na tela, a %s do anterior é descartada', async (_caso, acesso) => {
    const { fixture, host, aba, responder } = await abrirDocumento();
    api.obter.mockReturnValue(of(ok(pedido({ id: 'pedido-2' }))));
    fixture.componentRef.setInput('id', 'pedido-2');
    await esperar(fixture);

    await responder(acesso);

    expect(aba.close).toHaveBeenCalled();
    expect(aba.location.href).toBe('');
    expect(host.textContent).not.toContain(RECUSA_DA_ABERTURA);
  });
});
