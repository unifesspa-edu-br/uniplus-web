import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { NOME_DO_CAMPO_DA_ETAPA } from './nome-do-campo-da-etapa';

describe('Nomes dos campos no editor da etapa', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it.each([
    ['label[for="cr-etapa-nota-0"]', 'notaMinima'],
    ['label[for="cr-etapa-nota-maxima-0"]', 'notaMaxima'],
    ['label[for="cr-etapa-passo-0"]', 'passoDoLancamento'],
    ['input[name="cr-etapa-forma-0"]', 'formaDeAvaliacao'],
    ['input[name="cr-etapa-regra-0"]', 'regraConsolidacao'],
  ] as const)('mostra o nome da tabela para %s', (seletor, campo) => {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    const etapa = tela.cronograma.etapas.at(0);
    tela.edicao.escolherCarater(etapa, 'AMBAS');
    tela.edicao.escolherFormaDeAvaliacao(etapa, 'HUMANA');
    tela.detectar();

    const elemento = tela.nativo.querySelector(seletor);
    const rotulo =
      elemento?.tagName === 'INPUT'
        ? elemento.closest('fieldset')?.querySelector('legend')
        : elemento;
    expect(rotulo?.textContent?.trim()).toBe(NOME_DO_CAMPO_DA_ETAPA[campo]);
  });
});
