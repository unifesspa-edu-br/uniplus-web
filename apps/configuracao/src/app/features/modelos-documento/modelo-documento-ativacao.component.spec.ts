import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ModeloDocumentoAtivacaoComponent } from './modelo-documento-ativacao.component';
import { MODELO } from './modelos-documento.testing';

describe('ModeloDocumentoAtivacaoComponent', () => {
  it('identifica o modelo que será inativado', () => {
    const fixture = TestBed.createComponent(ModeloDocumentoAtivacaoComponent);
    fixture.componentRef.setInput('modeloAtivo', { ...MODELO, nome: 'Modelo fictício' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Modelo fictício será inativado',
    );
  });

  it('avisa quando não há outro modelo ativo', () => {
    const fixture = TestBed.createComponent(ModeloDocumentoAtivacaoComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Não há outro modelo ativo',
    );
  });
});
