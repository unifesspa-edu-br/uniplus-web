import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { item } from './editor-de-formulario.testing';
import { TIPOS_DE_RESTRICAO_DA_API } from './modelo/tipos-de-restricao.testing';
import { RestricoesDoCampoComponent } from './restricoes-do-campo';

describe('ids de descrição das restrições do campo', () => {
  it.each([
    { minimo: 1, recusas: [], esperado: null },
    { minimo: null, recusas: [], esperado: 'campo-FAIXA_NUMERICA-erro' },
    { minimo: 1, recusas: ['Recusa'], esperado: 'campo-FAIXA_NUMERICA-recusas' },
    {
      minimo: null,
      recusas: ['Recusa'],
      esperado: 'campo-FAIXA_NUMERICA-erro campo-FAIXA_NUMERICA-recusas',
    },
  ])('associa os erros e as recusas: $esperado', ({ minimo, recusas, esperado }) => {
    const fixture = TestBed.createComponent(RestricoesDoCampoComponent);
    fixture.componentRef.setInput('idBase', 'campo');
    fixture.componentRef.setInput(
      'item',
      item('IDADE', 0, {
        apresentacao: { tipoDeCampo: 'NUMERO' },
        regras: { restricoes: [{ tipo: 'FAIXA_NUMERICA', minimo }] },
      }),
    );
    fixture.componentRef.setInput('tiposDeRestricao', TIPOS_DE_RESTRICAO_DA_API);
    fixture.componentRef.setInput(
      'recusas',
      recusas.map((mensagem) => ({ tipo: 'FAIXA_NUMERICA', grupo: null, mensagem })),
    );
    fixture.detectChanges();
    const grupo = (fixture.nativeElement as HTMLElement).querySelector(
      'fieldset.editor-formulario__restricao',
    );
    expect(grupo).not.toBeNull();
    expect(grupo?.getAttribute('aria-describedby')).toBe(esperado);
  });

  it('associa a orientação antes do erro e da recusa quando o tipo está ausente', () => {
    const fixture = TestBed.createComponent(RestricoesDoCampoComponent);
    fixture.componentRef.setInput('idBase', 'campo');
    fixture.componentRef.setInput(
      'item',
      item('IDADE', 0, {
        regras: { restricoes: [{ tipo: 'FAIXA_NUMERICA', minimo: null }] },
      }),
    );
    fixture.componentRef.setInput('tiposDeRestricao', TIPOS_DE_RESTRICAO_DA_API);
    fixture.componentRef.setInput('recusas', [
      { tipo: 'FAIXA_NUMERICA', grupo: null, mensagem: 'Recusa' },
    ]);
    fixture.detectChanges();
    const grupo = (fixture.nativeElement as HTMLElement).querySelector(
      'fieldset.editor-formulario__restricao',
    );
    expect(grupo).not.toBeNull();
    expect(grupo?.getAttribute('aria-describedby')).toBe(
      'campo-FAIXA_NUMERICA-fora-da-lista campo-FAIXA_NUMERICA-erro campo-FAIXA_NUMERICA-recusas',
    );
  });
});
