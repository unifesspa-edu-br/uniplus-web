import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { dadosOferecidos } from '../editor-de-formulario/modelo/citacoes';
import type { DadoDoFormulario } from '../editor-de-formulario/modelo/tipos';
import { EditorDeCondicoesComponent } from './editor-de-condicoes';

const DADO = {
  codigo: 'CONVOCACAO',
  nome: 'Modalidade de convocação',
  binding: 'CLASSIFICACAO:MODALIDADE',
  dominio: { codigo: 'OPCAO', rotulo: 'Opção' },
  pontoResolucao: 'CONVOCACAO',
  operadoresAdmitidos: [
    { codigo: 'IGUAL', rotulo: 'é' },
    { codigo: 'DIFERENTE', rotulo: 'não é' },
  ],
  cardinalidade: { codigo: 'VALOR_UNICO', rotulo: 'Único' },
  fonteValores: null,
  escopo: 'CANDIDATO',
  ativo: true,
} as DadoDoFormulario;
const CONDICAO = { clausula: 1, dado: DADO.codigo, operador: 'IGUAL', valor: 'AC' };

@Component({
  standalone: true,
  imports: [EditorDeCondicoesComponent],
  template: `<insc-editor-de-condicoes
    idBase="teste"
    [dados]="dados"
    [condicoes]="condicoes()"
    (condicoesChange)="condicoes.set($event)"
  />`,
})
class Hospedeiro {
  readonly condicoes = signal<readonly (typeof CONDICAO)[]>([CONDICAO]);
  readonly dados = dadosOferecidos([DADO], new Set(), [[[CONDICAO]]], {
    comMunicipios: false,
    lugar: { pontosConhecidos: new Set(['INSCRICAO']) },
  });
}

describe('condição incompleta fora do alcance', () => {
  it('mostra o nome e mantém os controles disponíveis para edição', () => {
    const fixture = TestBed.createComponent(Hospedeiro);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const opcao = raiz.querySelector<HTMLOptionElement>('#teste-0-dado option[value="CONVOCACAO"]');
    expect(opcao?.selected).toBe(true);
    expect(opcao?.disabled).toBe(false);
    expect(opcao?.textContent).toContain('Modalidade de convocação');
    const operador = raiz.querySelector<HTMLSelectElement>('#teste-0-operador');
    expect(operador?.disabled).toBe(false);
    expect(raiz.querySelector<HTMLSelectElement>('#teste-0-valor')?.value).toBe('AC');
    if (!operador) throw new Error('Operador ausente');
    operador.value = 'DIFERENTE';
    operador.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.condicoes()).toEqual([{ ...CONDICAO, operador: 'DIFERENTE' }]);
  });
});
