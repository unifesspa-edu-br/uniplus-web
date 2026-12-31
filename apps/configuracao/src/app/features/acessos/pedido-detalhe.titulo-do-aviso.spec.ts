import { TestBed } from '@angular/core/testing';
import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { SITUACAO_DO_ANEXO, pedido, recusa } from './testes';
import {
  GESTOR,
  abrirPedido,
  botao,
  clicar,
  confirmarNoDialogo,
  decidirNoResumo,
  dialogoDeConfirmacao,
  dublesDoPedido,
  type Cena,
} from './pedido-detalhe.page.testing';

const SEM_RESPOSTA = 'Sem resposta do servidor';
const RECUSADA = 'Não foi possível concluir';

const textos = (titulos: Iterable<Element>): string[] =>
  Array.from(titulos, (titulo) => titulo.textContent?.trim() ?? '');

const noDialogo = (host: HTMLElement) =>
  textos(dialogoDeConfirmacao(host)?.querySelectorAll('.alert--danger .alert__title') ?? []);

/** Os avisos da própria página, fora do diálogo. */
const naPagina = (host: HTMLElement) =>
  textos(host.querySelectorAll(':scope > ui-alert .alert--danger .alert__title'));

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

describe('PedidoDetalhePage — título do aviso', () => {
  const dubles = dublesDoPedido();
  const { api, anexos } = dubles;
  const abrir = abrirPedido(dubles);
  beforeEach(() => TestBed.resetTestingModule());

  async function aprovar(fixture: Cena, host: HTMLElement): Promise<void> {
    await decidirNoResumo(fixture, host, 'Aprovar');
    await confirmarNoDialogo(fixture, host);
  }

  const voltar = (fixture: Cena, host: HTMLElement) =>
    clicar(fixture, botao(dialogoDeConfirmacao(host), 'Voltar'));

  it.each([
    ['sem resposta', 'uniplus.client.network_error', 0, SEM_RESPOSTA],
    ['recusada', 'uniplus.autorizacao.pedido.perfil_alterado', 409, RECUSADA],
  ])('decisão %s: o título no diálogo e na página', async (_caso, code, status, titulo) => {
    const { fixture, host } = await abrir([GESTOR]);
    api.aprovar.mockReturnValue(of(recusa(code, status)));

    await aprovar(fixture, host);
    expect(noDialogo(host)).toEqual([titulo]);

    await voltar(fixture, host);
    expect(naPagina(host)).toEqual([titulo]);
  });

  it('abrir o documento sem resposta é uma consulta: o título não é o de um envio', async () => {
    const { fixture, host } = await abrir([GESTOR], comDocumento);
    anexos.abrir.mockResolvedValue({ recusa: MENSAGEM_SEM_RESPOSTA });

    await clicar(fixture, botao(host, 'Abrir documento'));

    expect(host.textContent).toContain(MENSAGEM_SEM_RESPOSTA);
    expect(naPagina(host)).toEqual([RECUSADA]);
  });

  it('o erro de abrir o documento sai quando a pessoa pede uma decisão', async () => {
    const { fixture, host } = await abrir([GESTOR], comDocumento);
    anexos.abrir.mockResolvedValue({ recusa: MENSAGEM_SEM_RESPOSTA });
    api.aprovar.mockReturnValue(of(recusa('uniplus.client.network_error', 0)));

    await clicar(fixture, botao(host, 'Abrir documento'));
    await aprovar(fixture, host);
    await voltar(fixture, host);

    expect(naPagina(host)).toEqual([SEM_RESPOSTA]);
  });
});
