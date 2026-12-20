import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../../shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import { DialogoDeConfirmacaoDaPublicacaoComponent } from './dialogo-de-confirmacao-da-publicacao.component';

const identificador = 'motivo-da-confirmacao-da-publicacao';

function criarDialogo(salvando: boolean) {
  const tela = TestBed.createComponent(DialogoDeConfirmacaoDaPublicacaoComponent);
  tela.componentRef.setInput('confirmacao', {
    titulo: 'Confirmar publicação',
    aviso: 'Confira os dados.',
    itens: [{ rotulo: 'Documento', valor: 'Edital' }],
    rotuloDeConfirmar: 'Publicar',
  });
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
