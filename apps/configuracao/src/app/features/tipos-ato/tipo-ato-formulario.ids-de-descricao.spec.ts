import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { criarFormularioDeAto } from './tipo-ato-form';
import { TipoAtoFormularioComponent } from './tipo-ato-formulario.component';

describe('ids de descrição do formulário de tipo de ato', () => {
  it.each([
    { nome: 'ehResultado', seletor: 'input[aria-describedby^="ehResultado-ajuda"]' },
    {
      nome: 'publicavelComoAvulso',
      seletor: 'fieldset[aria-labelledby="publicavelComoAvulso-legenda"]',
    },
  ] as const)('associa a ajuda e o erro de $nome conforme a validação', ({ nome, seletor }) => {
    const form = criarFormularioDeAto();
    const fixture = TestBed.createComponent(TipoAtoFormularioComponent);
    fixture.componentRef.setInput('aberto', true);
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('modo', 'criar');
    fixture.componentRef.setInput('titulo', 'Tipo de ato');
    fixture.componentRef.setInput('erro', null);
    fixture.componentRef.setInput('anuncio', '');
    fixture.componentRef.setInput('salvando', false);
    form.controls[nome].setErrors(null);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector(seletor);
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(`${nome}-ajuda`);
    form.controls[nome].setErrors({ required: true });
    form.controls[nome].markAsTouched();
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(`${nome}-ajuda ${nome}-erro`);
    form.controls[nome].setErrors(null);
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(`${nome}-ajuda`);
  });
});
