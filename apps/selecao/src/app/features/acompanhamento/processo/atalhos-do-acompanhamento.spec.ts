import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { atalhosDoAcompanhamento, type PermissoesDosAtalhos } from './atalhos-do-acompanhamento';

const com = (status: string) => ({
  id: 'p1',
  situacao: { codigo: status as SituacaoDoProcessoSeletivoCodigo, rotulo: status },
});
const NADA: PermissoesDosAtalhos = {
  configurar: false,
  notasDoEnem: false,
  conflitosDoInep: false,
  decisoesDaHomologacao: [],
  analisesDocumentais: [],
};
const CONFIGURAR: PermissoesDosAtalhos = { ...NADA, configurar: true };
const NOTAS: PermissoesDosAtalhos = { ...NADA, notasDoEnem: true };
const rotulos = (status: string, pode: PermissoesDosAtalhos) =>
  atalhosDoAcompanhamento(com(status), pode).map((a) => a.rotulo);

describe('atalhosDoAcompanhamento', () => {
  it('oferece conflitos somente quando não age nas notas', () => {
    const pode = { ...NADA, conflitosDoInep: true };
    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      {
        rotulo: 'Conflitos do retorno do INEP',
        destino: ['/processo-seletivo', 'p1', 'notas-do-enem'],
      },
    ]);
    expect(rotulos('PUBLICADO', { ...pode, notasDoEnem: true })).toEqual(['Notas do ENEM']);
  });

  it('oferece um destino para cada banca somente após publicação', () => {
    const bancas = [
      { faseId: 'f1', bancaId: 'b1', nome: 'Banca 1' },
      { faseId: 'f2', bancaId: 'b2', nome: 'Banca 2' },
    ];
    const pode = { ...NADA, decisoesDaHomologacao: bancas };
    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      {
        rotulo: 'Decisão das inscrições — Banca 1',
        destino: [
          '/processo-seletivo',
          'p1',
          'fases',
          'f1',
          'bancas',
          'b1',
          'decisao-da-homologacao',
        ],
      },
      {
        rotulo: 'Decisão das inscrições — Banca 2',
        destino: [
          '/processo-seletivo',
          'p1',
          'fases',
          'f2',
          'bancas',
          'b2',
          'decisao-da-homologacao',
        ],
      },
    ]);
    expect(rotulos('RASCUNHO', pode)).toEqual([]);
    expect(rotulos('ENCERRADO', { ...pode, decisoesDaHomologacao: bancas.slice(0, 1) })).toEqual([
      'Decisão das inscrições',
    ]);
  });
  it('sem a permissão de configurar nem a capacidade nas notas do ENEM não oferece nada', () => {
    expect(rotulos('PUBLICADO', NADA)).toEqual([]);
  });

  it.each(['PUBLICADO', 'ENCERRADO', 'CANCELADO'])('%s oferece editar e publicações', (status) => {
    expect(rotulos(status, CONFIGURAR)).toEqual(['Editar processo', 'Publicações']);
  });

  it.each(['RASCUNHO', 'nenhum', 'desconhecido'])('%s oferece só editar', (status) => {
    expect(rotulos(status, CONFIGURAR)).toEqual(['Editar processo']);
  });

  it('aponta para as rotas do editor e das publicações', () => {
    const destinos = atalhosDoAcompanhamento(com('PUBLICADO'), CONFIGURAR).map((a) => a.destino);
    expect(destinos).toEqual([
      ['/processo-seletivo', 'p1'],
      ['/processo-seletivo', 'p1', 'publicacoes'],
    ]);
  });

  it.each(['PUBLICADO', 'ENCERRADO', 'CANCELADO'])(
    '%s oferece as notas do ENEM a quem gera o envio ou importa o retorno, sem configurar',
    (status) => {
      expect(rotulos(status, NOTAS)).toEqual(['Notas do ENEM']);
    },
  );

  it.each(['RASCUNHO', 'nenhum', 'desconhecido'])('%s não oferece as notas do ENEM', (status) => {
    expect(rotulos(status, NOTAS)).toEqual([]);
  });

  it('com as duas, mantém editar e publicações e acrescenta as notas do ENEM por último', () => {
    const pode = { ...NADA, configurar: true, notasDoEnem: true };
    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode).map((a) => a.destino)).toEqual([
      ['/processo-seletivo', 'p1'],
      ['/processo-seletivo', 'p1', 'publicacoes'],
      ['/processo-seletivo', 'p1', 'notas-do-enem'],
    ]);
  });

  it('oferece a análise documental de cada banca de avaliação, só depois da publicação', () => {
    const banca = { faseId: 'f', etapaId: 'e', bancaId: 'b', nome: 'Banca 1', podeConduzir: false };
    const pode = { ...NADA, analisesDocumentais: [banca] };

    expect(rotulos('RASCUNHO', pode)).toEqual([]);
    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      {
        rotulo: 'Análise documental',
        destino: [
          '/processo-seletivo',
          'p1',
          'fases',
          'f',
          'etapas',
          'e',
          'bancas',
          'b',
          'analise-documental',
        ],
      },
    ]);
  });

  it('com mais de uma banca de avaliação, cada link leva o nome da banca', () => {
    const banca = { faseId: 'f', etapaId: 'e', bancaId: 'b', nome: 'Banca 1', podeConduzir: false };
    const outra = { ...banca, bancaId: 'b2', nome: 'Banca 2' };

    expect(rotulos('PUBLICADO', { ...NADA, analisesDocumentais: [banca, outra] })).toEqual([
      'Análise documental — Banca 1',
      'Análise documental — Banca 2',
    ]);
  });

  it('leva a banca de pré-análise à tela dela e separa os nomes por trabalho', () => {
    const analise = { faseId: 'f', etapaId: 'e', bancaId: 'b', nome: 'Banca', podeConduzir: false };
    const pre = { ...analise, bancaId: 'pre', papel: 'CONFERE_E_PEDE_REENVIO' as const };

    const atalhos = atalhosDoAcompanhamento(com('PUBLICADO'), {
      ...NADA,
      analisesDocumentais: [analise, pre],
    });

    expect(atalhos.map(({ rotulo, destino }) => [rotulo, destino.at(-1)])).toEqual([
      ['Pré-análise dos documentos', 'pre-analise'],
      ['Análise documental', 'analise-documental'],
    ]);
    expect(atalhos[0].destino).toContain('pre');
  });
});
