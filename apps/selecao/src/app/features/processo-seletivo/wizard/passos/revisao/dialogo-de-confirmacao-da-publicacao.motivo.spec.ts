import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../../shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import { DialogoDeConfirmacaoDaPublicacaoComponent } from './dialogo-de-confirmacao-da-publicacao.component';

const identificador = 'motivo-da-confirmacao-da-publicacao';

function criarDialogo(salvando: boolean, aberto = true) {
  const tela = TestBed.createComponent(DialogoDeConfirmacaoDaPublicacaoComponent);
  tela.componentRef.setInput(
    'confirmacao',
    aberto
      ? {
          titulo: 'Confirmar publicação',
          aviso: 'Confira os dados.',
          itens: [{ rotulo: 'Documento', valor: 'Edital' }],
          rotuloDeConfirmar: 'Publicar',
        }
      : null,
  );
  tela.componentRef.setInput('salvando', salvando);
  tela.detectChanges();
  return tela;
}

function botaoDeVoltar(): HTMLButtonElement {
  const botao = Array.from(document.querySelectorAll('button')).find(
    (botao) => botao.textContent?.trim() === 'Voltar e corrigir',
  );
  if (!botao) {
    throw new Error('Botão de voltar não encontrado.');
  }
  return botao;
}

describe('Motivo da indisponibilidade no diálogo de publicação', () => {
  it.each([
    ['aberto e gravando', true, true],
    ['aberto e não gravando', true, false],
    ['fechado e gravando', false, true],
    ['fechado e não gravando', false, false],
  ])('mantém as referências válidas: %s', (_rotulo, aberto, salvando) => {
    const tela = criarDialogo(salvando, aberto);
    const elementos: NodeListOf<HTMLElement> =
      tela.nativeElement.querySelectorAll('[aria-describedby]');
    elementos.forEach((elemento) =>
      elemento
        .getAttribute('aria-describedby')
        ?.split(/\s+/)
        .forEach((id) => expect(document.getElementById(id)).not.toBeNull()),
    );
    const botoes: NodeListOf<HTMLButtonElement> = tela.nativeElement.querySelectorAll(
      '.uni-dialog__footer button',
    );
    const botao = botoes[0];
    expect(botao.getAttribute('aria-disabled')).toBe(salvando ? 'true' : null);
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(botao.getAttribute('aria-describedby')).toBe(aberto && salvando ? identificador : null);
    expect(document.getElementById(identificador)?.textContent ?? null).toBe(
      aberto && salvando ? TEXTO_DA_ACAO_EM_ANDAMENTO : null,
    );
  });
  it('mantém o botão focalizável e associado ao motivo durante a gravação', () => {
    criarDialogo(true);
    const botao = botaoDeVoltar();
    expect(botao.hasAttribute('disabled')).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe(identificador);
  });

  it('mostra o motivo durante a gravação', () => {
    criarDialogo(true);
    expect(document.getElementById(identificador)?.textContent).toContain(
      TEXTO_DA_ACAO_EM_ANDAMENTO,
    );
  });

  it('não cancela ao clicar durante a gravação', () => {
    const tela = criarDialogo(true);
    const cancelar = vi.fn();
    tela.componentInstance.cancelar.subscribe(cancelar);
    botaoDeVoltar().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(cancelar).not.toHaveBeenCalled();
    expect(botaoDeVoltar().getAttribute('aria-disabled')).toBe('true');
  });

  it('permite cancelar sem motivo nem atributos de indisponibilidade quando não grava', () => {
    const tela = criarDialogo(false);
    const cancelar = vi.fn();
    tela.componentInstance.cancelar.subscribe(cancelar);
    const botao = botaoDeVoltar();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
    expect(document.getElementById(identificador)).toBeNull();
    botao.click();
    expect(cancelar).toHaveBeenCalledOnce();
    tela.componentRef.setInput('salvando', true);
    tela.detectChanges();
    expect(document.getElementById(identificador)).not.toBeNull();
  });

  it('remove a ligação e o motivo quando a gravação termina', () => {
    const tela = criarDialogo(true);
    expect(document.getElementById(identificador)).not.toBeNull();
    tela.componentRef.setInput('salvando', false);
    tela.detectChanges();
    expect(botaoDeVoltar().hasAttribute('aria-describedby')).toBe(false);
    expect(document.getElementById(identificador)).toBeNull();
  });
});
