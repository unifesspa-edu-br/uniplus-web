import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { REGRA_DE_HOMOLOGACAO } from '../../../shared/homologacao/regra-de-homologacao.testing';
import { usarFase, type ContextoDaFase } from '../fase-passo.testing';
import { fase } from '../fase.testing';
import {
  SUFIXO_DO_RESULTADO,
  SUFIXO_DO_BOTAO_DE_DECLARAR,
  SUFIXO_DO_BOTAO_DE_INCLUIR_ALTERNATIVA,
  sufixoDaCondicao,
  sufixoDoBotaoDeIncluirCondicao,
} from './ids-da-homologacao';
import { RegraDeHomologacaoDaFase } from './regra-de-homologacao-da-fase';

const posicao = { alternativa: 0, condicao: 0 };
const apoio = document.createElement('div');

const operacoes: [string, (regra: RegraDeHomologacaoDaFase) => void][] = [
  ['declarar', (regra) => regra.declarar()],
  ['retirar', (regra) => regra.retirar()],
  ['apontar resultado', (regra) => regra.apontarResultado('OUTRO')],
  ['incluir alternativa', (regra) => regra.incluirAlternativa()],
  ['remover alternativa', (regra) => regra.removerAlternativa(0)],
  ['incluir condição', (regra) => regra.incluirCondicao(0)],
  ['remover condição', (regra) => regra.removerCondicao(posicao)],
  ['trocar tipo', (regra) => regra.trocarTipo(posicao, 'OUTRO')],
  ['trocar edição', (regra) => regra.trocarEdicao(posicao, '2026')],
  ['trocar motivo', (regra) => regra.trocarMotivo(posicao, 'OUTRO')],
  ['trocar enquadramento', (regra) => regra.trocarEnquadramento(posicao, [])],
];

describe('edição da regra de homologação', () => {
  let tela: ContextoDaFase;
  usarFase((montada) => {
    tela = montada;
  });
  afterEach(() => {
    apoio.replaceChildren();
    apoio.remove();
  });

  it.each(operacoes)('não escreve nem move o foco ao %s com a edição parada', async (_, operar) => {
    tela.comCronograma(fase({ regraDeHomologacao: REGRA_DE_HOMOLOGACAO }));
    const regra = tela.elementoDaTela.injector.get(RegraDeHomologacaoDaFase);
    tela.detectar();
    const anterior = JSON.stringify(tela.store.draft().cronograma.fases[0]);
    tela.nativo.remove();
    const foco = prepararFoco(regra);
    tela.store.salvando.set(true);
    operar(regra);
    tela.detectar();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(document.activeElement).toBe(foco);
    expect(JSON.stringify(tela.store.draft().cronograma.fases[0])).toBe(anterior);
  });

  it('escreve a regra de homologação com a edição liberada', () => {
    tela.comCronograma(fase({ regraDeHomologacao: REGRA_DE_HOMOLOGACAO }));
    const regra = tela.elementoDaTela.injector.get(RegraDeHomologacaoDaFase);
    regra.apontarResultado('OUTRO');
    tela.detectar();
    expect(tela.store.draft().cronograma.fases[0].regraDeHomologacao?.resultadoAtoCodigo).toBe(
      'OUTRO',
    );
  });
});

function criarDestinos(regra: RegraDeHomologacaoDaFase): void {
  for (const sufixo of [
    SUFIXO_DO_RESULTADO,
    SUFIXO_DO_BOTAO_DE_DECLARAR,
    SUFIXO_DO_BOTAO_DE_INCLUIR_ALTERNATIVA,
    sufixoDoBotaoDeIncluirCondicao(0),
    sufixoDaCondicao(2, 0, 'edicaoDoExame'),
    sufixoDaCondicao(0, 2, 'edicaoDoExame'),
  ]) {
    const destino = document.createElement('button');
    destino.id = regra.idDaFase(sufixo);
    apoio.append(destino);
  }
}

function prepararFoco(regra: RegraDeHomologacaoDaFase): HTMLButtonElement {
  const foco = document.createElement('button');
  apoio.append(foco);
  document.body.prepend(apoio);
  foco.focus();
  expect(document.activeElement).toBe(foco);
  criarDestinos(regra);
  return foco;
}
