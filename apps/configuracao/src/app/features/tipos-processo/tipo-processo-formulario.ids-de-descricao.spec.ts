import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { criarFormularioDeTipoProcesso } from './tipo-processo-form';
import { TipoProcessoFormularioComponent } from './tipo-processo-formulario.component';

describe('descrição do código do tipo de processo', () => {
  it.each([
    { erro: false, aviso: false, esperado: 'cfg-tproc-codigo-dica' },
    { erro: true, aviso: false, esperado: 'cfg-tproc-codigo-dica cfg-tproc-codigo-erro' },
    { erro: false, aviso: true, esperado: 'cfg-tproc-codigo-dica cfg-tproc-codigo-aviso' },
    {
      erro: true,
      aviso: true,
      esperado: 'cfg-tproc-codigo-dica cfg-tproc-codigo-erro cfg-tproc-codigo-aviso',
    },
  ])('associa a dica, o erro $erro e o aviso $aviso', ({ erro, aviso, esperado }) => {
    const fixture = TestBed.createComponent(TipoProcessoFormularioComponent);
    const form = criarFormularioDeTipoProcesso();
    if (erro) form.controls.codigo.markAsTouched();
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('aberto', true);
    fixture.componentRef.setInput('modo', 'criar');
    fixture.componentRef.setInput('titulo', 'Tipo de processo');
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
