import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { CondicaoDeDadoComponent } from './condicao-de-dado';
import { condicaoNova } from './condicoes/condicoes-em-clausulas';
import { problemaDaCondicao } from './condicoes/conferencia-da-condicao';
import {
  dadoEscolhivel,
  dadosEscolhiveis,
  operadorPadrao,
  rotuloDoOperador,
  type DadoDoCatalogo,
  type DadoEscolhivel,
} from './condicoes/dados-escolhiveis';
import { descreverCondicao } from './leitura-de-condicoes';

const OFERTA_DA_API = [
  { codigo: 'MAIOR_IGUAL', rotulo: 'a partir de' },
  { codigo: 'IGUAL', rotulo: 'exatamente' },
];

const IDADE: DadoDoCatalogo = {
  codigo: 'IDADE',
  nome: 'Idade',
  dominio: { codigo: 'NUMERICO', rotulo: 'NUMERICO' },
  binding: 'ATRIBUTO_CANDIDATO:IDADE',
  operadoresAdmitidos: OFERTA_DA_API,
};

const escolhivel = (dado: DadoDoCatalogo): DadoEscolhivel => dadoEscolhivel(dado) as DadoEscolhivel;

describe('as comparações que a API admite para o dado', () => {
  it('a condição nova começa pela primeira comparação da lista', () => {
    expect(operadorPadrao(escolhivel(IDADE))).toBe('MAIOR_IGUAL');
    expect(condicaoNova(escolhivel(IDADE), 1).operador).toBe('MAIOR_IGUAL');
  });

  it('a conferência recusa a comparação fora da lista do dado', () => {
    const dados = new Map([['IDADE', escolhivel(IDADE)]]);

    const recusa = problemaDaCondicao(
      { dado: 'IDADE', operador: 'MENOR_IGUAL', valor: '18' },
      dados,
    );

    expect(recusa).toBe('"Idade" não admite a comparação escolhida');
    expect(problemaDaCondicao({ dado: 'IDADE', operador: 'IGUAL', valor: '18' }, dados)).toBeNull();
  });

  it('a leitura usa o rótulo da API e cai para o código quando ele não vem', () => {
    const dado = escolhivel(IDADE);

    expect(rotuloDoOperador(dado, 'IGUAL')).toBe('exatamente');
    expect(rotuloDoOperador(dado, 'MENOR_IGUAL')).toBe('MENOR_IGUAL');
    expect(descreverCondicao({ dado: 'IDADE', operador: 'IGUAL', valor: '18' }, dado)).toBe(
      'Idade exatamente 18',
    );
  });

  it('o dado sem comparação admitida não é oferecido em condição', () => {
    const semOperadores = { ...IDADE, codigo: 'NOME', operadoresAdmitidos: [] };

    expect(dadosEscolhiveis([IDADE, semOperadores]).map((dado) => dado.codigo)).toEqual(['IDADE']);
    expect(operadorPadrao(escolhivel(semOperadores))).toBe('');
  });

  it('o seletor oferece as comparações do dado na ordem e com o rótulo da API', () => {
    const fixture = TestBed.createComponent(CondicaoDeDadoComponent);
    fixture.componentRef.setInput('condicao', { dado: 'IDADE', operador: 'IGUAL', valor: '' });
    fixture.componentRef.setInput('dados', [escolhivel(IDADE)]);
    fixture.componentRef.setInput('idBase', 'teste');
    fixture.detectChanges();

    const opcoes = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLOptionElement>(
        '#teste-operador option',
      ),
    );

    expect(opcoes.map((opcao) => [opcao.value, opcao.textContent?.trim()])).toEqual([
      ['MAIOR_IGUAL', 'a partir de'],
      ['IGUAL', 'exatamente'],
    ]);
  });
});
