import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { Subject, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ok, pedido, recusa } from './testes';
import {
  GESTOR,
  abrirPedido,
  botao,
  campoDoMotivo,
  confirmarNoDialogo,
  confirmarRecusa,
  decidirNoResumo,
  dublesDoPedido,
  esperar,
  recusarComMotivo,
  solicitadoPorMim,
  type Cena,
} from './pedido-detalhe.page.testing';

const OUTRO = '01960000-0000-7000-0000-0000000000f2';

const semResposta = () => of(recusa('uniplus.internal.unexpected', 503, 'Servidor indisponível'));

describe('PedidoDetalhePage — troca do pedido aberto', () => {
  const dubles = dublesDoPedido();
  const { api, notificacoes } = dubles;
  const abrir = abrirPedido(dubles);

  async function trocar(fixture: Cena, resposta = pedido()): Promise<void> {
    api.obter.mockReturnValue(of(ok({ ...resposta, id: OUTRO })));
    fixture.componentRef.setInput('id', OUTRO);
    await esperar(fixture);
    await esperar(fixture);
  }

  const dialogoAberto = (host: HTMLElement) => host.querySelector('dialog[open]');

  it('a confirmação sem resposta fecha, e a decisão do outro pedido leva chave nova', async () => {
    const { fixture, host } = await abrir([GESTOR]);
    api.aprovar.mockReturnValue(semResposta());
    await decidirNoResumo(fixture, host, 'Aprovar');
    await confirmarNoDialogo(fixture, host);

    await trocar(fixture);

    expect(dialogoAberto(host)).toBeNull();
    expect(host.textContent).not.toContain('Servidor indisponível');
    await decidirNoResumo(fixture, host, 'Aprovar');
    await confirmarNoDialogo(fixture, host);
    const [primeira, segunda] = api.aprovar.mock.calls;
    expect(segunda[0]).toBe(OUTRO);
    expect(segunda[1].get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(primeira[1].get(IDEMPOTENCY_KEY_TOKEN));
  });

  it('a recusa sem resposta fecha, e o motivo não aparece no outro pedido', async () => {
    const { fixture, host } = await abrir([GESTOR]);
    api.recusar.mockReturnValue(semResposta());
    await recusarComMotivo(fixture, host, 'Motivo do primeiro pedido');

    await trocar(fixture);

    expect(dialogoAberto(host)).toBeNull();
    await decidirNoResumo(fixture, host, 'Recusar');
    expect(campoDoMotivo(host)?.value).toBe('');
    expect(host.textContent).not.toContain('Servidor indisponível');
    expect(api.recusar).toHaveBeenCalledTimes(1);
  });

  it.each(['aprovar', 'recusar'] as const)(
    'sem trocar, a repetição mantém pedido, corpo e chave: %s',
    async (acao) => {
      const { fixture, host } = await abrir([GESTOR]);
      api[acao].mockReturnValue(semResposta());
      if (acao === 'aprovar') {
        await decidirNoResumo(fixture, host, 'Aprovar');
        await confirmarNoDialogo(fixture, host);
        await confirmarNoDialogo(fixture, host);
      } else {
        await recusarComMotivo(fixture, host, 'Motivo');
        await confirmarRecusa(fixture, host);
      }

      const chaveEm = acao === 'aprovar' ? 1 : 2;
      const [primeira, segunda] = api[acao].mock.calls;
      expect(segunda[0]).toBe(primeira[0]);
      expect(segunda[acao === 'aprovar' ? 2 : 1]).toEqual(primeira[acao === 'aprovar' ? 2 : 1]);
      expect(segunda[chaveEm].get(IDEMPOTENCY_KEY_TOKEN)).toBe(
        primeira[chaveEm].get(IDEMPOTENCY_KEY_TOKEN),
      );
    },
  );

  it.each([
    ['aprovar', 'aceita'],
    ['aprovar', 'recusada'],
    ['recusar', 'aceita'],
    ['recusar', 'recusada'],
  ] as const)(
    '%s do pedido anterior, %s depois da troca, não muda nem fecha o novo',
    async (acao, desfecho) => {
      const { fixture, host } = await abrir([GESTOR]);
      const resposta = new Subject<unknown>();
      api[acao].mockReturnValue(resposta);
      if (acao === 'aprovar') {
        await decidirNoResumo(fixture, host, 'Aprovar');
        await confirmarNoDialogo(fixture, host);
      } else await recusarComMotivo(fixture, host, 'Motivo');
      await trocar(fixture);
      await decidirNoResumo(fixture, host, 'Aprovar');
      const leituras = api.obter.mock.calls.length;

      resposta.next(
        desfecho === 'aceita'
          ? ok(pedido({ justificativa: 'Texto que só o anterior tem' }))
          : recusa('uniplus.x', 422, 'Recusa do pedido anterior'),
      );
      resposta.complete();
      await esperar(fixture);

      expect(dialogoAberto(host)).not.toBeNull();
      expect(host.textContent).not.toContain('Recusa do pedido anterior');
      expect(host.textContent).not.toContain('Texto que só o anterior tem');
      expect(notificacoes.success).not.toHaveBeenCalled();
      expect(api.obter.mock.calls.length).toBe(leituras);
    },
  );

  it.each(['aceito', 'recusado'])(
    'o cancelamento do pedido anterior, %s depois da troca, não navega nem avisa',
    async (desfecho) => {
      const { fixture, host, navegar } = await abrir([], solicitadoPorMim());
      const resposta = new Subject<unknown>();
      api.cancelar.mockReturnValue(resposta);
      await decidirNoResumo(fixture, host, 'Cancelar o pedido');
      await confirmarNoDialogo(fixture, host);
      await trocar(fixture, solicitadoPorMim());

      resposta.next(
        desfecho === 'aceito' ? ok(undefined) : recusa('uniplus.x', 422, 'Recusa do anterior'),
      );
      resposta.complete();
      await esperar(fixture);

      expect(navegar).not.toHaveBeenCalled();
      expect(notificacoes.success).not.toHaveBeenCalled();
      expect(host.textContent).not.toContain('Recusa do anterior');
      expect(botao(host, 'Cancelar o pedido')).toBeDefined();
    },
  );
});
