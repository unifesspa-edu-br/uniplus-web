import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { CondicaoDeDadoComponent } from './condicao-de-dado';
import { dadoEscolhivel, type DadoEscolhivel } from './condicoes/dados-escolhiveis';
import { type CondicaoDeDado } from './condicoes/valor-da-condicao';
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
const inicial: CondicaoDeDado = { dado: 'RESTRITO', operador: 'IGUAL', valor: 'true' };

describe('CondicaoDeDadoComponent', () => {
  let fixture: ComponentFixture<CondicaoDeDadoComponent>;
  let raiz: HTMLElement;
  let emitidas: CondicaoDeDado[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CondicaoDeDadoComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(CondicaoDeDadoComponent);
    fixture.componentRef.setInput('idBase', 'condicao');
    fixture.componentRef.setInput('condicao', inicial);
    fixture.componentRef.setInput('dados', []);
    emitidas = [];
    fixture.componentInstance.condicaoChange.subscribe((condicao) => emitidas.push(condicao));
    fixture.detectChanges();
    raiz = fixture.nativeElement as HTMLElement;
  });

  function catalogo(dados: readonly DadoEscolhivel[]): void {
    fixture.componentRef.setInput('dados', dados);
    fixture.detectChanges();
  }

  function escolher(codigo: string): void {
    const select = raiz.querySelector<HTMLSelectElement>('#condicao-dado') as HTMLSelectElement;
    select.value = codigo;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function trocarERetirarDoCatalogo(): void {
    catalogo([restrito, comum]);
    escolher('COMUM');
    fixture.componentRef.setInput('condicao', emitidas[0]);
    catalogo([comum]);
  }

  it('mantém o dado restrito habilitado e permite escolhê-lo novamente após sair do catálogo', () => {
    trocarERetirarDoCatalogo();
    const opcao = raiz.querySelector<HTMLOptionElement>('option[value="RESTRITO"]');
    expect(opcao?.disabled).toBe(false);
    expect(opcao?.textContent).toContain('fora do alcance desta fase');
    escolher('RESTRITO');
    expect(emitidas[1]).toEqual({ ...inicial, valor: '' });
  });

  it('impede outra condição de escolher o dado restrito que não citava ao chegar', () => {
    catalogo([restrito, comum]);
    fixture.componentRef.setInput('idBase', 'outra');
    fixture.componentRef.setInput('condicao', { ...inicial, dado: 'COMUM' });
    fixture.detectChanges();
    expect(raiz.querySelector<HTMLOptionElement>('option[value="RESTRITO"]')?.disabled).toBe(true);
    const select = raiz.querySelector<HTMLSelectElement>('#outra-dado') as HTMLSelectElement;
    select.value = 'RESTRITO';
    select.dispatchEvent(new Event('change'));
    expect(emitidas).toEqual([]);
  });

  it('mantém rótulos associados aos selects nativos ao recuperar o dado preservado', () => {
    trocarERetirarDoCatalogo();
    escolher('RESTRITO');
    expect(emitidas[1]).toBeDefined();
    fixture.componentRef.setInput('condicao', emitidas[1]);
    fixture.detectChanges();
    const selects = Array.from(raiz.querySelectorAll('select'));
    expect(selects).toHaveLength(3);
    for (const select of selects) {
      expect(select.id).not.toBe('');
      expect(raiz.querySelector(`label[for="${select.id}"]`)).not.toBeNull();
    }
  });
});
