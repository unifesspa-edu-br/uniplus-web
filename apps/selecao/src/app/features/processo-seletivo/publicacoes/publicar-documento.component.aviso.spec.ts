import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DOCUMENTO_PRINCIPAL,
  PRINCIPAL,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  item,
  tick,
} from './publicar-documento.component.testing';

describe('Aviso antes de publicar', () => {
  let tela: TelaDePublicarDocumento;
  beforeEach(() => {
    tela = new TelaDePublicarDocumento();
  });
  afterEach(() => tela.controller.verify());

  async function abrir(avisoAntesDePublicar: string | null): Promise<void> {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ avisoAntesDePublicar }),
      politica: null,
      corrigido: null,
    });
    tela.preencher({ assinante: 'Reitoria' });
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    tela.clicar('button[type="submit"]');
    expect(tela.confirmando()).toBe(true);
    await tela.responderPrevistos();
  }

  it('associa o aviso recebido ao diálogo e permite publicar', async () => {
    await abrir('Confira o resultado.');
    const dialogo = tela.host.querySelector('dialog.uni-dialog') as HTMLDialogElement;
    const aviso = dialogo.querySelector('#pub-aviso-antes-de-publicar') as HTMLElement;
    const botao = dialogo.querySelector('[data-testid="confirm-dialog-confirm"]') as HTMLElement;
    expect(aviso.textContent).toContain('Confira o resultado.');
    expect(dialogo.getAttribute('aria-describedby')?.split(' ')).toContain(aviso.id);
    expect(aviso.compareDocumentPosition(botao) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    tela.controller
      .expectOne(ROTA_PRODUTO)
      .flush({ atoId: 'ato' }, { status: 201, statusText: 'Created' });
    await tick();
    expect(tela.publicados).toBe(1);
  });

  it('não cria aviso nem descrição adicional quando a API retorna nulo', async () => {
    await abrir(null);
    const dialogo = tela.host.querySelector('dialog.uni-dialog') as HTMLDialogElement;
    expect(dialogo.querySelector('#pub-aviso-antes-de-publicar')).toBeNull();
    expect(dialogo.querySelector('#pub-aviso-antecipacao')).toBeNull();
    const descricao = dialogo.querySelector('.uni-dialog__body > p') as HTMLParagraphElement;
    expect(descricao.textContent).toContain('A publicação não pode ser desfeita.');
    expect(dialogo.getAttribute('aria-describedby')?.split(' ')).toEqual([descricao.id]);
  });
});
