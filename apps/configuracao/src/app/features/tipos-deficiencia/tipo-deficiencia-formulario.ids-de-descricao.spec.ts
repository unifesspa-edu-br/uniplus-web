import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { criarFormularioDeTipoDeficiencia } from './tipo-deficiencia-form';
import { TipoDeficienciaFormularioComponent } from './tipo-deficiencia-formulario.component';

describe('Descrição do código do tipo de deficiência', () => {
  it('combina a dica com o erro e o aviso quando aparecem', () => {
    const fixture = TestBed.createComponent(TipoDeficienciaFormularioComponent);
    const form = criarFormularioDeTipoDeficiencia();
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('aberto', true);
    fixture.componentRef.setInput('titulo', 'Novo tipo');
    fixture.componentRef.setInput('erro', null);
    fixture.componentRef.setInput('anuncio', '');
    fixture.componentRef.setInput('modo', 'criar');
    fixture.componentRef.setInput('salvando', false);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector(
      '[formcontrolname="codigo"]',
    );
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-td-codigo-dica');
    fixture.componentRef.setInput('avisoDoNome', 'Aviso');
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-td-codigo-dica cfg-td-codigo-aviso');
    form.controls.codigo.setErrors({ required: true });
    form.controls.codigo.markAsTouched();
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'cfg-td-codigo-dica cfg-td-codigo-erro cfg-td-codigo-aviso',
    );
    fixture.componentRef.setInput('avisoDoNome', '');
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-td-codigo-dica cfg-td-codigo-erro');
    form.controls.codigo.setErrors(null);
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-td-codigo-dica');
  });
});
