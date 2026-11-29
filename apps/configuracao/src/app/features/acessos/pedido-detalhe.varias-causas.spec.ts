import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import {
  CAUSAS_SEM_LUGAR_NA_TELA,
  MENSAGENS_DO_CAMPO,
  duasCausasDoCampo,
} from '../../shared/formulario/recusas.testing';
import {
  GESTOR,
  abrirPedido,
  dialogoMotivoAlerta,
  dublesDoPedido,
  esperar,
  recusarComMotivo,
} from './pedido-detalhe.page.testing';
import { recusaComCausas } from './testes';

describe('PedidoDetalhePage — várias causas na recusa da decisão', () => {
  const dubles = dublesDoPedido();
  const abrir = abrirPedido(dubles);

  it('marca no campo todas as recusas do motivo e mostra no diálogo as demais causas', async () => {
    const { fixture, host } = await abrir([GESTOR]);
    dubles.api.recusar.mockReturnValue(
      of(recusaComCausas([...duasCausasDoCampo('Motivo'), ...CAUSAS_SEM_LUGAR_NA_TELA])),
    );

    await recusarComMotivo(fixture, host, 'Motivo');
    await esperar(fixture);

    const doCampo = host.querySelector('cfg-motivo-dialog .field__error')?.textContent;
    for (const mensagem of MENSAGENS_DO_CAMPO) expect(doCampo).toContain(mensagem);
    const alerta = dialogoMotivoAlerta(host);
    for (const causa of CAUSAS_SEM_LUGAR_NA_TELA) expect(alerta).toContain(causa.message);
    for (const mensagem of MENSAGENS_DO_CAMPO) expect(alerta).not.toContain(mensagem);
  });
});
