import { TestBed } from '@angular/core/testing';
import { FormControlDirective } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { DocumentoExigidoComponent } from './documento-exigido';
import { documentoExigidoNovo } from './documentos-exigidos';

describe('formatos próprios do documento', () => {
  it('vincula controles reativos e sincroniza seleção e edição suspensa', () => {
    const tela = TestBed.createComponent(DocumentoExigidoComponent);
    tela.componentRef.setInput('documento', documentoExigidoNovo('FASE', 'DOC'));
    tela.componentRef.setInput('posicao', 1);
    tela.componentRef.setInput('fases', []);
    tela.componentRef.setInput('tipos', []);
    tela.componentRef.setInput('consequenciasOferecidas', []);
    tela.componentRef.setInput('dados', []);
    tela.componentRef.setInput('idBase', 'doc');
    tela.componentRef.setInput('formatosOferecidos', [{ codigo: 'PDF', nome: 'PDF' }]);
    tela.detectChanges();
    const caixa = tela.debugElement.query(By.css('#doc-formato-PDF'));
    expect(caixa.injector.get(FormControlDirective, null)).not.toBeNull();
    tela.componentRef.setInput('disabled', true);
    tela.detectChanges();
    expect(caixa.injector.get(FormControlDirective).control.disabled).toBe(true);
  });
  it('explica a herança e quando é necessário escolher formatos para envio', () => {
    const tela = TestBed.createComponent(DocumentoExigidoComponent);
    tela.componentRef.setInput('documento', documentoExigidoNovo('FASE', 'DOC'));
    tela.componentRef.setInput('posicao', 1);
    tela.componentRef.setInput('fases', []);
    tela.componentRef.setInput('tipos', []);
    tela.componentRef.setInput('consequenciasOferecidas', []);
    tela.componentRef.setInput('dados', []);
    tela.componentRef.setInput('idBase', 'doc');
    tela.componentRef.setInput('formatosOferecidos', [{ codigo: 'PDF', nome: 'PDF' }]);
    tela.detectChanges();
    const elemento: HTMLElement = tela.nativeElement;
    const ajuda = elemento.querySelector('#doc-formatos-ajuda');
    expect(ajuda?.textContent).toContain('vale o que o tipo de documento aceita');
    expect(ajuda?.textContent).toContain('PDF, JPEG e PNG');
    expect(ajuda?.textContent).toContain('marque os formatos aqui');
    expect(elemento.querySelector('fieldset')?.getAttribute('aria-describedby')).toBe(ajuda?.id);
  });
  it('mostra formato gravado fora das opções e permite desmarcá-lo', () => {
    const tela = TestBed.createComponent(DocumentoExigidoComponent);
    const documento = documentoExigidoNovo('FASE', 'DOC');
    tela.componentRef.setInput('documento', {
      ...documento,
      requisitos: { formatosPermitidos: ['PDF', 'DOCX'] },
    });
    tela.componentRef.setInput('posicao', 1);
    tela.componentRef.setInput('fases', []);
    tela.componentRef.setInput('tipos', []);
    tela.componentRef.setInput('consequenciasOferecidas', []);
    tela.componentRef.setInput('dados', []);
    tela.componentRef.setInput('idBase', 'doc');
    tela.componentRef.setInput('formatosOferecidos', [{ codigo: 'PDF', nome: 'PDF' }]);
    let alterado = documento;
    tela.componentInstance.documentoChange.subscribe((valor) => {
      alterado = valor;
    });
    tela.detectChanges();
    const caixa = tela.nativeElement.querySelector('#doc-formato-DOCX') as HTMLInputElement;
    expect(caixa?.checked).toBe(true);
    caixa.click();
    expect(alterado.requisitos?.formatosPermitidos).toEqual(['PDF']);
  });
});
