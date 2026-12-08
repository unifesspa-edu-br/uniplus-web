import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { DialogoDeConfirmacaoDaPublicacaoComponent } from './dialogo-de-confirmacao-da-publicacao.component';

describe('Diálogo de confirmação da publicação', () => {
  it('mostra o resumo e emite a confirmação', () => {
    const tela = TestBed.createComponent(DialogoDeConfirmacaoDaPublicacaoComponent);
    const confirmar = vi.fn();
    tela.componentInstance.confirmar.subscribe(confirmar);
    tela.componentRef.setInput('confirmacao', {
      titulo: 'Confirmar publicação',
      aviso: 'Confira os dados.',
      itens: [{ rotulo: 'Documento', valor: 'Edital' }],
      rotuloDeConfirmar: 'Publicar',
    });
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Confira os dados.');
    expect(elemento.textContent).toContain('Edital');
    elemento.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    expect(confirmar).toHaveBeenCalledOnce();
  });
});
