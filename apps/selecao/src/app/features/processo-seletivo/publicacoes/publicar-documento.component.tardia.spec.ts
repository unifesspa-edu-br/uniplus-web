import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DOCUMENTO_PRINCIPAL,
  PRINCIPAL,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  item,
  tick,
} from './publicar-documento.component.testing';

const previstos = ROTA_PRODUTO.replace(
  /\/produtos-previstos\/[^/]+\/publicacoes$/,
  '/produtos-previstos',
);

function respostaDaFase(produto: ReturnType<typeof item>) {
  return {
    fases: [
      {
        id: 'fase-1',
        inicioDaFase: '2099-01-01T12:00:00Z',
        produtos: [{ ...produto, cabeRecurso: false, prazoPrevistoDoRecurso: null }],
        etapas: [],
      },
    ],
  };
}

async function prepararFormulario(
  tela: TelaDePublicarDocumento,
  produto: ReturnType<typeof item>,
): Promise<void> {
  await tela.abrir({
    tipo: 'previsto',
    faseId: 'fase-1',
    item: produto,
    politica: null,
    corrigido: null,
  });
  tela.preencher({ assinante: 'Reitoria' });
  await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
  document.body.appendChild(tela.host);
}

describe('cancelamento durante leitura antes de publicar', () => {
  let tela: TelaDePublicarDocumento;
  beforeEach(() => {
    tela = new TelaDePublicarDocumento();
  });
  afterEach(() => {
    tela.host.remove();
    tela.controller.verify();
  });

  it('ignora resposta anterior e publica uma vez após confirmação expressa', async () => {
    expect(previstos).not.toBe(ROTA_PRODUTO);
    const produto = item();
    await prepararFormulario(tela, produto);
    const publicar = tela.host.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(publicar).not.toBeNull();
    publicar?.focus();
    tela.clicar('button[type="submit"]');
    const anterior = tela.controller.expectOne({ method: 'GET', url: previstos });
    const cancelar = tela.host.querySelector<HTMLButtonElement>(
      '[data-testid="confirm-dialog-cancel"]',
    );
    if (!cancelar) throw new Error('Botão de cancelamento ausente.');
    cancelar.focus();
    expect(document.activeElement).toBe(cancelar);
    tela.clicar('[data-testid="confirm-dialog-cancel"]');
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
    expect(tela.confirmando()).toBe(false);
    expect(document.activeElement).toBe(publicar);
    expect(tela.valorDe('#pub-assinante')).toBe('Reitoria');
    tela.controller.expectNone(ROTA_PRODUTO);
    tela.clicar('button[type="submit"]');
    const atual = tela.controller.expectOne({ method: 'GET', url: previstos });
    atual.flush(respostaDaFase(produto));
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.textContent).toContain('Quero publicar antes da data prevista');
    expect(anterior.cancelled).toBe(false);
    anterior.flush({ fases: [] });
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.textContent).toContain('Quero publicar antes da data prevista');
    expect(tela.valorDe('#pub-assinante')).toBe('Reitoria');
    tela.controller.expectNone(ROTA_PRODUTO);
    const confirmacao = tela.host.querySelector<HTMLInputElement>(
      'input[type="checkbox"][aria-labelledby~="pub-antecipacao-rotulo"]',
    );
    if (!confirmacao) throw new Error('Confirmação antecipada ausente.');
    expect(confirmacao.getAttribute('aria-labelledby')?.split(/\s+/)).toContain(
      'pub-antecipacao-rotulo',
    );
    confirmacao.click();
    tela.fixture.detectChanges();
    expect(confirmacao.checked).toBe(true);
    tela.controller.expectNone(ROTA_PRODUTO);
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const pedido = tela.controller.expectOne(ROTA_PRODUTO);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body.assinante).toBe('Reitoria');
    tela.controller.expectNone(ROTA_PRODUTO);
    pedido.flush({ atoId: 'ato' }, { status: 201, statusText: 'Created' });
    await tick();
  });
});
