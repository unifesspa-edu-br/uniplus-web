import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { criarFormulario } from './termo-consentimento-form';
import { TermoConsentimentoFormularioComponent } from './termo-consentimento-formulario.component';

describe('Descrição do texto do novo termo', () => {
  it('associa a dica e acrescenta ou retira o erro conforme o campo', () => {
    const fixture = TestBed.createComponent(TermoConsentimentoFormularioComponent);
    const form = criarFormulario();
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('criando', false);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('[formcontrolname="texto"]');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('termo-novo-texto-dica');
    form.controls.texto.setErrors({ maxlength: { requiredLength: 1, actualLength: 2 } });
    form.controls.texto.markAsTouched();
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'termo-novo-texto-dica termo-novo-texto-erro',
    );
    form.controls.texto.setErrors(null);
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe('termo-novo-texto-dica');
  });
});
