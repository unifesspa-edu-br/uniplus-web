import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FaixaDeDatasComponent } from './faixa-de-datas';

describe('ids de descrição da faixa de datas', () => {
  it.each([
    { data: '2000-01-01', recusas: [], esperado: 'faixa-dica' },
    { data: '', recusas: [], esperado: 'faixa-dica faixa-dataMinima-erro' },
    { data: '2000-01-01', recusas: ['Recusa'], esperado: 'faixa-dica faixa-recusas' },
    { data: '', recusas: ['Recusa'], esperado: 'faixa-dica faixa-dataMinima-erro faixa-recusas' },
  ])('associa a dica, o erro do limite e as recusas: $esperado', ({ data, recusas, esperado }) => {
    const fixture = TestBed.createComponent(FaixaDeDatasComponent);
    fixture.componentRef.setInput('idBase', 'faixa');
    fixture.componentRef.setInput('restricao', {
      tipo: 'FAIXA_DE_DATA',
      dataMinima: null,
      dataMaxima: null,
    });
    fixture.componentRef.setInput('recusas', recusas);
    fixture.componentInstance.limiteChange.subscribe(({ valor }) => {
      fixture.componentRef.setInput('restricao', {
        tipo: 'FAIXA_DE_DATA',
        dataMinima: valor,
        dataMaxima: null,
      });
    });
    fixture.detectChanges();
    const selecao = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(
      '#faixa-dataMinima-contado-de',
    );
    expect(selecao).not.toBeNull();
    if (!selecao) throw new Error('Seleção não encontrada');
    selecao.value = 'DATA_FIXA';
    selecao.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const entrada = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#faixa-dataMinima-data',
    );
    expect(entrada).not.toBeNull();
    if (!entrada) throw new Error('Campo de data não encontrado');
    entrada.value = data;
    entrada.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector(
      '#faixa-dataMinima-contado-de',
    );
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe(esperado);
  });

  it('associa o erro da faixa depois da dica', () => {
    const fixture = TestBed.createComponent(FaixaDeDatasComponent);
    fixture.componentRef.setInput('idBase', 'faixa');
    fixture.componentRef.setInput('restricao', {
      tipo: 'FAIXA_DE_DATA',
      dataMinima: null,
      dataMaxima: null,
    });
    fixture.detectChanges();
    const campo = (fixture.nativeElement as HTMLElement).querySelector(
      '#faixa-dataMinima-contado-de',
    );
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBe('faixa-dica faixa-erro');
  });
});
