import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ModeloFormularioCriacaoComponent } from './modelo-formulario-criacao.component';
import { criarFormularioDeModelo } from './modelo-formulario-form';

describe('descrição do código do modelo', () => {
  it('inclui o aviso somente quando há texto', () => {
    const fixture = TestBed.createComponent(ModeloFormularioCriacaoComponent);
    const entradas = {
      aberto: true,
      form: criarFormularioDeModelo(),
      salvando: false,
      erroDaCriacao: null,
      anuncio: '',
      tiposDeProcesso: [],
      leituraDosTipos: { visivel: signal(false) },
      modelos: [],
    };
    for (const [nome, valor] of Object.entries(entradas))
      fixture.componentRef.setInput(nome, valor);
    fixture.detectChanges();
    const campo: HTMLInputElement | null = fixture.nativeElement.querySelector(
      'input[formControlName="codigo"]',
    );
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'cfg-modelo-codigo-nota cfg-modelo-codigo-erro',
    );
    fixture.componentRef.setInput('avisoDoNome', 'Aviso');
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'cfg-modelo-codigo-nota cfg-modelo-codigo-erro cfg-modelo-codigo-aviso',
    );
    fixture.componentRef.setInput('avisoDoNome', '');
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'cfg-modelo-codigo-nota cfg-modelo-codigo-erro',
    );
  });
});
