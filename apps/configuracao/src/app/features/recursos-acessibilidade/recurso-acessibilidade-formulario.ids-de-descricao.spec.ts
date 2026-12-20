import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { criarFormularioDeRecurso } from './recurso-acessibilidade-form';
import { RecursoAcessibilidadeFormularioComponent } from './recurso-acessibilidade-formulario.component';

describe('descrição do código do recurso', () => {
  it.each([
    { erro: false, aviso: false, esperado: 'cfg-ra-codigo-dica' },
    { erro: true, aviso: false, esperado: 'cfg-ra-codigo-dica cfg-ra-codigo-erro' },
    { erro: false, aviso: true, esperado: 'cfg-ra-codigo-dica cfg-ra-codigo-aviso' },
    {
      erro: true,
      aviso: true,
      esperado: 'cfg-ra-codigo-dica cfg-ra-codigo-erro cfg-ra-codigo-aviso',
    },
  ])('associa a dica, o erro $erro e o aviso $aviso', ({ erro, aviso, esperado }) => {
    const fixture = TestBed.createComponent(RecursoAcessibilidadeFormularioComponent);
    const form = criarFormularioDeRecurso();
    if (erro) form.controls.codigo.markAsTouched();
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('aberto', true);
    fixture.componentRef.setInput('modo', 'criar');
    fixture.componentRef.setInput('titulo', 'Recurso');
    fixture.componentRef.setInput('erro', null);
    fixture.componentRef.setInput('anuncio', '');
    fixture.componentRef.setInput('salvando', false);
    fixture.componentRef.setInput('avisoDoNome', aviso ? 'Aviso' : '');
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector(
      '[formcontrolname="codigo"]',
    );
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(esperado);
  });
});
