import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CausasNoDocumentoComponent } from './causas-no-documento.component';

const problema = { type: 'https://exemplo.org/erros/problema', code: 'problema' };
const causas = [
  { field: 'nome', code: 'primeira', message: 'Primeira mensagem' },
  { field: 'data', code: 'segunda', message: 'Segunda mensagem' },
  { field: 'nome', code: 'primeira', message: 'Primeira mensagem' },
];

const itensEsperados = [
  [
    'Ponto do documento: nome',
    'Primeira mensagem',
    'primeira',
    'https://exemplo.org/erros/primeira',
  ],
  ['Ponto do documento: data', 'Segunda mensagem', 'segunda', 'https://exemplo.org/erros/segunda'],
  [
    'Ponto do documento: nome',
    'Primeira mensagem',
    'primeira',
    'https://exemplo.org/erros/primeira',
  ],
];

function montar(lista: unknown) {
  const fixture = TestBed.createComponent(CausasNoDocumentoComponent);
  fixture.componentRef.setInput('causas', lista);
  return fixture;
}

function dadosDoItem(item: HTMLElement) {
  return [
    item.querySelector('p')?.textContent?.trim(),
    item.querySelector('.field__error > span')?.textContent?.trim(),
    item.querySelector('code')?.textContent?.replace(/\s/g, ''),
    item.querySelector('a')?.getAttribute('href'),
  ];
}

describe('CausasNoDocumentoComponent', () => {
  it('mostra todas as causas na ordem recebida com ponto, código e link', () => {
    const fixture = montar(causas);
    fixture.componentRef.setInput('problema', problema);
    fixture.detectChanges();
    const itens = Array.from(fixture.nativeElement.querySelectorAll('li')) as HTMLElement[];
    expect(itens.map(dadosDoItem)).toEqual(itensEsperados);
  });

  it('distingue causa sem ponto da causa do documento inteiro', () => {
    const fixture = montar([
      { code: 'a', message: 'Geral' },
      { field: '', code: 'b', message: 'Raiz' },
      { field: null, code: 'c', message: 'Geral' },
    ]);
    fixture.detectChanges();
    const itens = Array.from(fixture.nativeElement.querySelectorAll('li')) as HTMLElement[];
    expect(itens.map((item) => item.textContent?.includes('Documento inteiro'))).toEqual([
      false,
      true,
      false,
    ]);
    expect(itens.every((item) => !item.textContent?.includes('Ponto do documento'))).toBe(true);
  });

  it('mostra linha e coluna quando informadas', () => {
    const fixture = montar([
      { ...causas[0], posicaoNoArquivo: { linha: 12, coluna: 3 } },
      { ...causas[1], posicaoNoArquivo: { linha: 4 } },
    ]);
    fixture.detectChanges();
    const itens = Array.from(fixture.nativeElement.querySelectorAll('li')) as HTMLElement[];
    expect(
      Array.from(itens[0].querySelectorAll(':scope > p'), (p) => p.textContent?.trim()),
    ).toEqual(['Ponto do documento: nome', 'Linha: 12, coluna: 3']);
    expect(itens[1].querySelectorAll('p')[1].textContent?.trim()).toBe('Linha: 4');
  });

  it('mostra o código sem link quando não recebe problema', () => {
    const fixture = montar(causas);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('code')?.textContent.replace(/\s/g, '')).toBe(
      'primeira',
    );
    expect(fixture.nativeElement.querySelector('a')).toBeNull();
  });
});
