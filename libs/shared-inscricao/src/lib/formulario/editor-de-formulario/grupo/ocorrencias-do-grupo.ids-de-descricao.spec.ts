import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { OcorrenciasDoGrupoComponent } from './ocorrencias-do-grupo';

describe('ids de descrição das ocorrências', () => {
  it.each([
    {
      minimo: 0,
      maximo: null,
      candidato: false,
      base: 'grupo',
      campo: null,
      min: null,
      max: 'grupo-maximo-nota',
    },
    {
      minimo: 0,
      maximo: null,
      candidato: true,
      base: 'grupo',
      campo: null,
      min: 'grupo-candidato-nota',
      max: 'grupo-maximo-nota',
    },
    {
      minimo: -1,
      maximo: 0,
      candidato: true,
      base: 'grupo',
      campo: 'grupo-minimo-erro grupo-maximo-erro',
      min: 'grupo-candidato-nota grupo-minimo-erro',
      max: 'grupo-maximo-nota grupo-maximo-erro',
    },
    {
      minimo: 2,
      maximo: 1,
      candidato: false,
      base: 'grupo',
      campo: 'grupo-ocorrencias-erro',
      min: null,
      max: 'grupo-maximo-nota grupo-ocorrencias-erro',
    },
    {
      minimo: 0,
      maximo: null,
      candidato: false,
      base: '',
      campo: null,
      min: null,
      max: '-maximo-nota',
    },
  ])('associa as descrições conforme os erros e a inclusão do candidato', (caso) => {
    const fixture = TestBed.createComponent(OcorrenciasDoGrupoComponent);
    fixture.componentRef.setInput('idBase', caso.base);
    fixture.componentRef.setInput('grupo', {
      ocorrencias: { minimo: caso.minimo, maximo: caso.maximo, incluiCandidato: caso.candidato },
    });
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    const grupo = elemento.querySelector('fieldset');
    const minimo = elemento.querySelector('input[inputmode="numeric"]');
    const maximo = elemento.querySelectorAll('input[inputmode="numeric"]').item(1);
    expect(grupo).not.toBeNull();
    expect(minimo).not.toBeNull();
    expect(maximo).not.toBeNull();
    expect(grupo?.getAttribute('aria-describedby')).toBe(caso.campo);
    expect(minimo?.getAttribute('aria-describedby')).toBe(caso.min);
    expect(maximo?.getAttribute('aria-describedby')).toBe(caso.max);
  });
});
