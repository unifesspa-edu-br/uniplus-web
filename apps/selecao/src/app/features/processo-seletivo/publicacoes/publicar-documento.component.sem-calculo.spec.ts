import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ModoDaPublicacao } from './modo-da-publicacao';
import {
  DOCUMENTO_PRINCIPAL,
  PRINCIPAL,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  item,
  problema,
  tick,
} from './publicar-documento.component.testing';

const SEM_CALCULO: ModoDaPublicacao = {
  tipo: 'previsto',
  item: item({ papel: null }),
  politica: null,
  corrigido: null,
  resultado: { tipo: 'sem-calculo', motivos: ['A regra deste processo não tem cálculo.'] },
};

describe('PublicarDocumentoComponent — resultado sem cálculo no sistema', () => {
  let tela: TelaDePublicarDocumento;

  beforeEach(async () => {
    tela = new TelaDePublicarDocumento();
    await tela.abrir(SEM_CALCULO);
    tela.preencher({ assinante: 'Pró-reitoria de Ensino' });
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
  });

  afterEach(() => tela.controller.verify());

  const caixa = (): HTMLInputElement =>
    tela.host.querySelector('#pub-sem-calculo') as HTMLInputElement;

  const confirmar = (): void => {
    tela.clicar('button[type="submit"]');
    if (tela.confirmando()) tela.clicar('[data-testid="confirm-dialog-confirm"]');
  };

  it('avisa que as chamadas não serão montadas pelo sistema', () => {
    expect(tela.host.textContent?.replace(/\s+/g, ' ')).toContain(
      'as chamadas não poderão ser montadas pelo sistema',
    );
  });

  it('não publica sem a confirmação, e leva o foco a ela', async () => {
    confirmar();
    await tick();
    tela.fixture.detectChanges();

    tela.controller.expectNone(ROTA_PRODUTO);
    expect(caixa().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(caixa());
    expect(tela.host.querySelector('#pub-sem-calculo-erro')?.textContent).toContain(
      'sem o cálculo do sistema',
    );
  });

  it('envia a confirmação, sem apontar documento gerado, e avisa a recusa a quem hospeda', async () => {
    let recusas = 0;
    tela.fixture.componentInstance.recusada.subscribe(() => recusas++);
    caixa().click();

    confirmar();
    const pedido = tela.controller.expectOne(ROTA_PRODUTO);
    expect(pedido.request.body).toMatchObject({
      documentoPrincipalId: DOCUMENTO_PRINCIPAL,
      publicacaoSemCalculoConfirmada: true,
    });
    expect(pedido.request.body).not.toHaveProperty('documentoDoResultadoId');
    pedido.flush(problema(422, 'x', 'Recusado'), {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tick();

    expect(recusas).toBe(1);
    expect(tela.aberto()).toBe(true);
    expect(caixa().checked).toBe(true);
  });
});
