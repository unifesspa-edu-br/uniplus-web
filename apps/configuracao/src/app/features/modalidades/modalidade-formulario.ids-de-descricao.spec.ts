import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { marcarRecusaDoServidor } from '../../shared/formulario';
import { criarFormularioDeModalidade } from './modalidade-form';
import { ModalidadeFormularioComponent } from './modalidade-formulario.component';

describe('descrição do nome da modalidade', () => {
  it('associa a ajuda e a recusa, acrescentando o erro quando o nome é obrigatório', () => {
    const fixture = TestBed.createComponent(ModalidadeFormularioComponent);
    const form = criarFormularioDeModalidade();
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('salvando', false);
    fixture.componentRef.setInput('erro', null);
    fixture.componentRef.setInput('conferencias', 0);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('#cfg-mod-nome');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-mod-nome-ajuda cfg-mod-nome-erro');
    form.controls.nome.markAsTouched();
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'cfg-mod-nome-ajuda cfg-mod-nome-erro cfg-mod-nome-obrigatorio',
    );
    marcarRecusaDoServidor(form.controls.nome, 'recusado', 'Nome recusado.');
    fixture.componentRef.setInput('conferencias', 1);
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-mod-nome-ajuda cfg-mod-nome-erro');
    form.controls.nome.updateValueAndValidity();
    fixture.componentRef.setInput('conferencias', 2);
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'cfg-mod-nome-ajuda cfg-mod-nome-erro cfg-mod-nome-obrigatorio',
    );
    form.controls.nome.setValue('Modalidade');
    fixture.detectChanges();
    expect(campo?.getAttribute('aria-describedby')).toBe('cfg-mod-nome-ajuda cfg-mod-nome-erro');
  });
});
