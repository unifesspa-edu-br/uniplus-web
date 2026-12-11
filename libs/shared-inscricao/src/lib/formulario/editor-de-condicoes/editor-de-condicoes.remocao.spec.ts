import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { EditorDeCondicoesComponent } from './editor-de-condicoes';
import { type CondicaoEmClausula } from './condicoes/condicoes-em-clausulas';
import { dadoEscolhivel, type DadoEscolhivel } from './condicoes/dados-escolhiveis';
import { SO_IGUALDADE } from './operadores-de-exemplo.testing';

const comum = dadoEscolhivel({
  codigo: 'COMUM',
  nome: 'Dado comum',
  dominio: { codigo: 'SIM_OU_NAO', rotulo: 'SIM_OU_NAO' },
  binding: 'CAMPO_FORMULARIO:COMUM',
  operadoresAdmitidos: SO_IGUALDADE,
}) as DadoEscolhivel;
const restrito: DadoEscolhivel = {
  ...comum,
  codigo: 'RESTRITO',
  nome: 'Dado restrito',
  soSeMantemOndeJaCitado: 'FORA_DO_ALCANCE',
};

@Component({
  standalone: true,
  imports: [EditorDeCondicoesComponent],
  template: `
    <insc-editor-de-condicoes
      idBase="teste"
      [condicoes]="condicoes()"
      [dados]="dados()"
      (condicoesChange)="condicoes.set($event)"
    />
  `,
})
class HospedeiroDeTeste {
  readonly condicoes = signal<readonly CondicaoEmClausula[]>([
    { clausula: 1, dado: 'RESTRITO', operador: 'IGUAL', valor: 'true' },
    { clausula: 1, dado: 'COMUM', operador: 'IGUAL', valor: 'false' },
  ]);
  readonly dados = signal<readonly DadoEscolhivel[]>([restrito, comum]);
}

describe('remoção de condição no editor', () => {
  it('não oferece à condição restante o dado fora do catálogo que pertencia à removida', async () => {
    await TestBed.configureTestingModule({ imports: [HospedeiroDeTeste] }).compileComponents();
    const fixture = TestBed.createComponent(HospedeiroDeTeste);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;

    fixture.componentInstance.dados.set([comum]);
    fixture.detectChanges();
    expect(raiz.querySelector('#teste-0-dado option[value="RESTRITO"]')).not.toBeNull();
    expect(raiz.querySelector('#teste-1-dado option[value="RESTRITO"]')).toBeNull();

    const remover = raiz.querySelector<HTMLButtonElement>(
      'button[aria-label="Remover a condição sobre RESTRITO"]',
    );
    expect(remover).not.toBeNull();
    remover?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.condicoes().map((condicao) => condicao.dado)).toEqual([
      'COMUM',
    ]);
    expect(raiz.querySelector('#teste-0-dado option[value="COMUM"]')).not.toBeNull();
    expect(raiz.querySelector('#teste-0-dado option[value="RESTRITO"]')).toBeNull();
  });

  it('recria as condições restantes ao remover uma alternativa', async () => {
    await TestBed.configureTestingModule({ imports: [HospedeiroDeTeste] }).compileComponents();
    const fixture = TestBed.createComponent(HospedeiroDeTeste);
    fixture.componentInstance.condicoes.set([
      { clausula: 1, dado: 'RESTRITO', operador: 'IGUAL', valor: 'true' },
      { clausula: 2, dado: 'COMUM', operador: 'IGUAL', valor: 'false' },
      { clausula: 2, dado: 'COMUM', operador: 'IGUAL', valor: 'true' },
    ]);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const anteriores = Array.from(raiz.querySelectorAll('insc-condicao-de-dado'));
    fixture.componentInstance.dados.set([comum]);
    fixture.detectChanges();
    expect(raiz.querySelector('#teste-0-dado option[value="RESTRITO"]')).not.toBeNull();

    const alternativa = raiz.querySelector('[aria-label="Alternativa 1"]');
    const remover = Array.from(alternativa?.querySelectorAll('button') ?? []).find((botao) =>
      botao.textContent?.includes('Remover esta alternativa'),
    );
    expect(remover).toBeDefined();
    remover?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.condicoes().map((condicao) => condicao.dado)).toEqual([
      'COMUM',
      'COMUM',
    ]);
    const restantes = Array.from(raiz.querySelectorAll('insc-condicao-de-dado'));
    expect(restantes).toHaveLength(2);
    for (const restante of restantes) expect(anteriores).not.toContain(restante);
    expect(raiz.querySelector('#teste-0-dado option[value="COMUM"]')).not.toBeNull();
    expect(raiz.querySelector('#teste-0-dado option[value="RESTRITO"]')).toBeNull();
  });

  it('mantém as condições ao trocar o dado e permite voltar ao dado anterior', async () => {
    await TestBed.configureTestingModule({ imports: [HospedeiroDeTeste] }).compileComponents();
    const fixture = TestBed.createComponent(HospedeiroDeTeste);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const anteriores = Array.from(raiz.querySelectorAll('insc-condicao-de-dado'));
    fixture.componentInstance.dados.set([comum]);
    fixture.detectChanges();

    const seletor = raiz.querySelector<HTMLSelectElement>('#teste-0-dado');
    expect(seletor).not.toBeNull();
    if (!seletor) throw new Error('Seletor de dado não encontrado');
    seletor.value = 'COMUM';
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.componentInstance.condicoes()[0].dado).toBe('COMUM');
    raiz.querySelectorAll('insc-condicao-de-dado').forEach((elemento, indice) => {
      expect(elemento).toBe(anteriores[indice]);
    });
    const opcaoAnterior = seletor.querySelector<HTMLOptionElement>('option[value="RESTRITO"]');
    expect(opcaoAnterior).not.toBeNull();
    expect(opcaoAnterior?.disabled).toBe(false);
    seletor.value = 'RESTRITO';
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.componentInstance.condicoes()[0].dado).toBe('RESTRITO');
    raiz.querySelectorAll('insc-condicao-de-dado').forEach((elemento, indice) => {
      expect(elemento).toBe(anteriores[indice]);
    });
  });

  it('mantém as condições ao trocar o valor', async () => {
    await TestBed.configureTestingModule({ imports: [HospedeiroDeTeste] }).compileComponents();
    const fixture = TestBed.createComponent(HospedeiroDeTeste);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const anteriores = Array.from(raiz.querySelectorAll('insc-condicao-de-dado'));
    const seletor = raiz.querySelector<HTMLSelectElement>('#teste-0-valor');
    expect(seletor).not.toBeNull();
    if (!seletor) throw new Error('Seletor de valor não encontrado');
    seletor.value = 'false';
    seletor.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.componentInstance.condicoes()[0].valor).toBe('false');
    raiz.querySelectorAll('insc-condicao-de-dado').forEach((elemento, indice) => {
      expect(elemento).toBe(anteriores[indice]);
    });
  });
});
