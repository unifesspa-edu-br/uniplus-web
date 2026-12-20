import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { criarFormularioRascunho } from './termo-consentimento-form';
import { TermoConsentimentoDetalheComponent } from './termo-consentimento-detalhe.component';

describe('Descrição do texto do rascunho', () => {
  it('associa a dica e acrescenta ou retira o erro conforme o campo', () => {
    const fixture = TestBed.createComponent(TermoConsentimentoDetalheComponent);
    const form = criarFormularioRascunho();
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('termo', null);
    fixture.componentRef.setInput('processando', false);
    fixture.componentRef.setInput('acaoEmAndamento', null);
    fixture.componentRef.setInput('leituraDefasada', false);
    fixture.componentRef.setInput('podeRevisar', true);
    fixture.componentRef.setInput('podePromover', true);
    fixture.componentRef.setInput('podeRemover', true);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('[formcontrolname="texto"]');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('termo-rascunho-texto-dica');
    form.controls.texto.setErrors({ maxlength: { requiredLength: 1, actualLength: 2 } });
    form.controls.texto.markAsTouched();
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'termo-rascunho-texto-dica termo-rascunho-texto-erro',
    );
    form.controls.texto.setErrors(null);
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe('termo-rascunho-texto-dica');
  });
});
