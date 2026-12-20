import { TestBed } from '@angular/core/testing';
import { BUSCA_DE_MUNICIPIOS } from '@uniplus/shared-ui/components';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { UnidadeCidadeCampoComponent } from './unidade-cidade-campo.component';

describe('descrição da cidade', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: BUSCA_DE_MUNICIPIOS, useValue: () => of({ ok: true, data: [] }) }],
    });
  });
  it.each([
    { erro: null, esperado: 'cfg-unidade-cidade-hint' },
    { erro: 'Cidade inválida', esperado: 'cfg-unidade-cidade-hint cfg-unidade-cidade-erro' },
  ])('associa a descrição com erro $erro', ({ erro, esperado }) => {
    const fixture = TestBed.createComponent(UnidadeCidadeCampoComponent);
    fixture.componentRef.setInput('selecionada', {
      codigoIbge: '1501402',
      nome: 'Belém',
      uf: 'PA',
    });
    fixture.componentRef.setInput('erroDoSalvamento', erro);
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector('#cfg-unidade-cidade-busca');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(esperado);
  });

  it.each([
    { erro: null, esperado: ['cfg-unidade-cidade-hint'] },
    { erro: 'Cidade inválida', esperado: ['cfg-unidade-cidade-hint', 'cfg-unidade-cidade-erro'] },
  ])('associa a descrição da busca sem cidade escolhida com erro $erro', ({ erro, esperado }) => {
    const fixture = TestBed.createComponent(UnidadeCidadeCampoComponent);
    fixture.componentRef.setInput('selecionada', null);
    fixture.componentRef.setInput('erroDoSalvamento', erro);
    fixture.detectChanges();
    const nativo = fixture.nativeElement as HTMLElement;
    const campo = nativo.querySelector('input[role="combobox"]');
    const contagem = nativo.querySelector('[role="status"]');
    expect(campo).not.toBeNull();
    expect(contagem).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')?.split(' ')).toEqual([
      contagem?.id,
      ...esperado,
    ]);
  });
});
