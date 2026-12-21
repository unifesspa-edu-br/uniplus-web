import { expect } from 'vitest';
import { signal } from '@angular/core';
import { VocabulariosDaDeliberacaoService } from './vocabularios-da-deliberacao.service';
import {
  CriterioDeVotacaoCodigo,
  DesempateDaVotacaoCodigo,
  EncerramentoDaVotacaoCodigo,
  ModoDeDeliberacao,
  ResultadoSemUnanimidadeCodigo,
} from '@uniplus/shared-data/selecao';
import type { RegraDeDeliberacaoDaBanca } from '../../modelos/deliberacao.models';

export const MODOS = {
  colegiadaComVotacao: {
    codigo: ModoDeDeliberacao.COLEGIADA_COM_VOTACAO,
    rotulo: 'Colegiada, com votação',
  },
  atoIndividual: { codigo: ModoDeDeliberacao.ATO_INDIVIDUAL, rotulo: 'Ato individual' },
};
export const CRITERIOS = {
  maioriaSimples: { codigo: CriterioDeVotacaoCodigo.MAIORIA_SIMPLES, rotulo: 'Maioria simples' },
  maioriaAbsoluta: { codigo: CriterioDeVotacaoCodigo.MAIORIA_ABSOLUTA, rotulo: 'Maioria absoluta' },
  unanimidade: { codigo: CriterioDeVotacaoCodigo.UNANIMIDADE, rotulo: 'Unanimidade' },
};
export const DESEMPATES = {
  votoDaPresidencia: {
    codigo: DesempateDaVotacaoCodigo.VOTO_DA_PRESIDENCIA,
    rotulo: 'Voto da presidência',
  },
  novaVotacao: { codigo: DesempateDaVotacaoCodigo.NOVA_VOTACAO, rotulo: 'Nova votação' },
};
export const ENCERRAMENTOS = {
  todosOsTitulares: {
    codigo: EncerramentoDaVotacaoCodigo.TODOS_OS_TITULARES,
    rotulo: 'Todos os titulares votam',
  },
  presidenciaNoQuorum: {
    codigo: EncerramentoDaVotacaoCodigo.PRESIDENCIA_NO_QUORUM,
    rotulo: 'A presidência encerra ao atingir o quórum',
  },
};
export const RESULTADOS = {
  favoravel: { codigo: ResultadoSemUnanimidadeCodigo.FAVORAVEL, rotulo: 'Favorável' },
  desfavoravel: { codigo: ResultadoSemUnanimidadeCodigo.DESFAVORAVEL, rotulo: 'Desfavorável' },
  novaVotacao: { codigo: ResultadoSemUnanimidadeCodigo.NOVA_VOTACAO, rotulo: 'Nova votação' },
};
export const COLEGIADA: RegraDeDeliberacaoDaBanca = {
  modo: MODOS.colegiadaComVotacao.codigo,
  integrantes: '5',
  suplentes: '2',
  quorum: '3',
  criterio: CRITERIOS.maioriaSimples.codigo,
  desempate: DESEMPATES.votoDaPresidencia.codigo,
  encerramento: ENCERRAMENTOS.presidenciaNoQuorum.codigo,
  semUnanimidade: '',
};
export const ATO_INDIVIDUAL: RegraDeDeliberacaoDaBanca = {
  modo: MODOS.atoIndividual.codigo,
  integrantes: '1',
  suplentes: '0',
  quorum: '',
  criterio: '',
  desempate: '',
  encerramento: '',
  semUnanimidade: '',
};
export const comRegra = (
  parcial: Partial<RegraDeDeliberacaoDaBanca>,
  base: RegraDeDeliberacaoDaBanca = COLEGIADA,
): RegraDeDeliberacaoDaBanca => ({ ...base, ...parcial });

const opcoesParaTeste = {
  modos: [MODOS.colegiadaComVotacao, MODOS.atoIndividual],
  criterios: [CRITERIOS.maioriaSimples, CRITERIOS.maioriaAbsoluta, CRITERIOS.unanimidade],
  desempates: [DESEMPATES.votoDaPresidencia, DESEMPATES.novaVotacao],
  encerramentos: [ENCERRAMENTOS.todosOsTitulares, ENCERRAMENTOS.presidenciaNoQuorum],
  resultados: [RESULTADOS.favoravel, RESULTADOS.desfavoravel, RESULTADOS.novaVotacao],
};

export function proverVocabulariosDaDeliberacao() {
  return {
    provide: VocabulariosDaDeliberacaoService,
    useValue: {
      opcoes: signal(opcoesParaTeste),
      carregando: signal(false),
      erro: signal(false),
    },
  };
}

export const REGRA_COM_FAIXA = {
  ...ATO_INDIVIDUAL,
  integrantes: '',
  faixaDeIntegrantes: { minimo: 2, maximo: 4 },
};

export function conferirDica(elemento: HTMLElement, temFaixa: boolean): void {
  const campo = elemento.querySelector<HTMLInputElement>('input[id$="-integrantes"]');
  const dica = elemento.querySelector<HTMLElement>('[id$="-integrantes-dica"]');
  expect(Boolean(dica)).toBe(temFaixa);
  if (temFaixa) {
    expect(dica?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Hoje esta banca tem de 2 a 4 titulares. Um número fixo digitado aqui substitui essa faixa.',
    );
    expect(campo?.getAttribute('aria-describedby')).toContain(dica?.id);
  } else {
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
  }
}

export function digitarEApagar(campo: HTMLInputElement, detectar: () => void): void {
  campo.value = '3';
  campo.dispatchEvent(new Event('input'));
  detectar();
  campo.value = '';
  campo.dispatchEvent(new Event('input'));
  detectar();
}

export function conferirErroDeTitulares(elemento: HTMLElement, campo: HTMLInputElement): void {
  expect(elemento.querySelector(`[id="${campo.id}-erro"]`)?.textContent?.trim()).toBe(
    'Informe quantos titulares a banca tem: um número inteiro, de 1 até 2.147.483.647.',
  );
  expect(campo.getAttribute('aria-invalid')).toBe('true');
  expect(campo.getAttribute('aria-describedby')).toContain(campo.id + '-erro');
}
