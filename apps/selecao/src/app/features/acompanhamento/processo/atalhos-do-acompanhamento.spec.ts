import {
  SituacaoDoProcessoSeletivoCodigo,
  ModoDeDeliberacao,
  PapelDaBancaCodigo,
  type BancaDeAvaliacaoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import {
  atalhosDasBancasDaPessoa,
  atalhosDoAcompanhamento,
  type PermissoesDosAtalhos,
} from './atalhos-do-acompanhamento';

const com = (status: string) => ({
  id: 'p1',
  situacao: { codigo: status as SituacaoDoProcessoSeletivoCodigo, rotulo: status },
});
const NADA: PermissoesDosAtalhos = {
  configurar: false,
  publicacoes: false,
  classificacao: false,
  convocadosDaBiopsicossocial: false,
  resultadoPreliminar: false,
  notasDoEnem: false,
  conflitosDoInep: false,
  decisoesDaHomologacao: [],
  analisesDocumentais: [],
  agendas: [],
  pareceresDaClassificacao: [],
};
const BANCA_DE_AVALIACAO = {
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  nome: 'Banca 1',
  podeConduzir: false,
  papel: PapelDaBancaCodigo.AVALIA_O_MERITO,
  modoDeDeliberacao: ModoDeDeliberacao.ATO_INDIVIDUAL,
};
const CONFIGURAR: PermissoesDosAtalhos = { ...NADA, configurar: true, publicacoes: true };
const NOTAS: PermissoesDosAtalhos = { ...NADA, notasDoEnem: true };
const agenda = (bancaId: string, etapaId: string, nome = 'Banca de avaliação') => ({
  faseId: 'f',
  etapaId,
  bancaId,
  nome,
  podeAgendar: false,
  podeAbrirLinks: false,
  encerrada: false,
});
const rotulos = (status: string, pode: PermissoesDosAtalhos) =>
  atalhosDoAcompanhamento(com(status), pode).map((a) => a.rotulo);

describe('atalhosDoAcompanhamento', () => {
  it('oferece recursos nas duas formas de decisão informadas nas capacidades', () => {
    const banca = {
      faseId: 'f',
      bancaId: 'b',
      nome: 'Recursos',
      podePresidir: false,
      decididoPorUmaPessoa: false,
    };
    const capacidades = {
      ...SEM_CAPACIDADES,
      bancasDeRecurso: [banca, { ...banca, bancaId: 'outra', decididoPorUmaPessoa: true }],
    };
    const pode = { ...NADA, ...atalhosDasBancasDaPessoa(capacidades) };
    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      {
        rotulo: 'Recursos — Recursos',
        destino: ['/processo-seletivo', 'p1', 'fases', 'f', 'bancas', 'b', 'recursos'],
      },
      {
        rotulo: 'Recursos — Recursos',
        destino: ['/processo-seletivo', 'p1', 'fases', 'f', 'bancas', 'outra', 'recursos'],
      },
    ]);
  });
  it('só oferece a banca da classificação a quem pode emitir parecer', () => {
    const bancas = [{ faseId: 'f1', bancaId: 'b1', nome: 'Banca avaliadora' }];
    const capacidades = { ...SEM_CAPACIDADES, bancasDaClassificacao: bancas };
    expect(atalhosDasBancasDaPessoa(capacidades).pareceresDaClassificacao).toEqual([]);
    expect(
      atalhosDasBancasDaPessoa({ ...capacidades, emitirParecerDaClassificacao: true })
        .pareceresDaClassificacao,
    ).toEqual(bancas);
  });
  it('oferece o parecer da classificação após a publicação', () => {
    const bancas = [{ faseId: 'f1', bancaId: 'b1', nome: 'Banca avaliadora' }];
    const pode = { ...NADA, pareceresDaClassificacao: bancas };
    const base = ['/processo-seletivo', 'p1', 'fases', 'f1', 'bancas', 'b1'];
    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      { rotulo: 'Parecer da classificação', destino: [...base, 'parecer-da-classificacao'] },
    ]);
    expect(rotulos('RASCUNHO', pode)).toEqual([]);
  });
  it('com mais de uma banca da classificação, o atalho traz o nome de cada uma', () => {
    const bancas = [
      { faseId: 'f1', bancaId: 'b1', nome: 'Banca 1' },
      { faseId: 'f1', bancaId: 'b2', nome: 'Banca 2' },
    ];
    expect(rotulos('PUBLICADO', { ...NADA, pareceresDaClassificacao: bancas })).toEqual([
      'Parecer da classificação — Banca 1',
      'Parecer da classificação — Banca 2',
    ]);
  });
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
  it('oferece a classificação a quem a consulta, somente após a publicação', () => {
    const pode = { ...NADA, classificacao: true };

    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      { rotulo: 'Classificação', destino: ['/processo-seletivo', 'p1', 'classificacao'] },
    ]);
    expect(rotulos('RASCUNHO', pode)).toEqual([]);
  });

  it('oferece os convocados para a avaliação biopsicossocial somente após a publicação', () => {
    const pode = { ...NADA, convocadosDaBiopsicossocial: true };

    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      {
        rotulo: 'Convocados PcD: avaliação biopsicossocial',
        destino: ['/processo-seletivo', 'p1', 'convocados-da-avaliacao-biopsicossocial'],
      },
    ]);
    expect(rotulos('RASCUNHO', pode)).toEqual([]);
  });

  it('oferece o resultado preliminar a quem publica na fase, somente após a publicação', () => {
    const pode = { ...NADA, resultadoPreliminar: true };

    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      {
        rotulo: 'Resultado preliminar',
        destino: ['/processo-seletivo', 'p1', 'resultados-preliminares'],
      },
    ]);
    expect(rotulos('RASCUNHO', pode)).toEqual([]);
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
    const pode = { ...CONFIGURAR, notasDoEnem: true };
    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode).map((a) => a.destino)).toEqual([
      ['/processo-seletivo', 'p1'],
      ['/processo-seletivo', 'p1', 'publicacoes'],
      ['/processo-seletivo', 'p1', 'notas-do-enem'],
    ]);
  });

  it('oferece cada banca de avaliação pelo nome, só depois da publicação', () => {
    const banca = BANCA_DE_AVALIACAO;
    const pode = { ...NADA, analisesDocumentais: [banca] };

    expect(rotulos('RASCUNHO', pode)).toEqual([]);
    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      {
        rotulo: 'Banca 1',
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

  it('com mais de uma banca de avaliação, cada uma tem o seu link', () => {
    const banca = BANCA_DE_AVALIACAO;
    const outra = { ...banca, bancaId: 'b2', nome: 'Banca 2' };

    expect(rotulos('PUBLICADO', { ...NADA, analisesDocumentais: [banca, outra] })).toEqual([
      'Banca 1',
      'Banca 2',
    ]);
  });

  it('leva a banca de pré-análise à tela dela e separa os nomes por trabalho', () => {
    const analise: BancaDeAvaliacaoDto = {
      faseId: 'f',
      etapaId: 'e',
      bancaId: 'b',
      nome: 'Banca',
      podeConduzir: false,
      papel: PapelDaBancaCodigo.AVALIA_O_MERITO,
      modoDeDeliberacao: ModoDeDeliberacao.ATO_INDIVIDUAL,
    };
    const pre: BancaDeAvaliacaoDto = {
      ...analise,
      bancaId: 'pre',
      papel: PapelDaBancaCodigo.CONFERE_E_PEDE_REENVIO,
    };

    const atalhos = atalhosDoAcompanhamento(com('PUBLICADO'), {
      ...NADA,
      analisesDocumentais: [analise, pre],
    });

    expect(atalhos.map(({ rotulo, destino }) => [rotulo, destino.at(-1)])).toEqual([
      ['Pré-análise dos documentos', 'pre-analise'],
      ['Banca', 'analise-documental'],
    ]);
    expect(atalhos[0].destino).toContain('pre');
  });

  it('leva a banca que decide por votação à lista da votação, pelo nome da banca', () => {
    const queVota: BancaDeAvaliacaoDto = {
      faseId: 'f',
      etapaId: 'e',
      bancaId: 'b',
      nome: 'Banca',
      podeConduzir: false,
      papel: PapelDaBancaCodigo.AVALIA_O_MERITO,
      modoDeDeliberacao: ModoDeDeliberacao.COLEGIADA_COM_VOTACAO,
    };

    const atalhos = atalhosDoAcompanhamento(com('PUBLICADO'), {
      ...NADA,
      analisesDocumentais: [queVota],
    });

    expect(atalhos.map(({ rotulo, destino }) => [rotulo, destino.at(-1)])).toEqual([
      ['Banca', 'votacao'],
    ]);
  });

  it('oferece a agenda de cada banca com sessões, com o nome dela, só depois da publicação', () => {
    const pode = { ...NADA, agendas: [agenda('b', 'e', 'Banca 1')] };

    expect(rotulos('RASCUNHO', pode)).toEqual([]);
    expect(atalhosDoAcompanhamento(com('PUBLICADO'), pode)).toEqual([
      {
        rotulo: 'Sessões — Banca 1',
        destino: [
          '/processo-seletivo',
          'p1',
          'fases',
          'f',
          'etapas',
          'e',
          'bancas',
          'b',
          'sessoes',
        ],
      },
    ]);
  });

  it('bancas de mesmo nome em etapas diferentes têm links com a etapa no nome', () => {
    const etapas = [
      { id: 'e1', identificacao: { nome: 'Entrevista' } },
      { id: 'e2', identificacao: { nome: 'Prova oral' } },
    ];
    const pode = { ...NADA, agendas: [agenda('b1', 'e1'), agenda('b2', 'e2')] };
    const atalhos = atalhosDoAcompanhamento({ ...com('PUBLICADO'), etapas }, pode);

    expect(atalhos.map((atalho) => atalho.rotulo)).toEqual([
      'Sessões — Banca de avaliação (Entrevista)',
      'Sessões — Banca de avaliação (Prova oral)',
    ]);
  });

  it('bancas que nem a etapa distingue são numeradas', () => {
    const pode = { ...NADA, agendas: [agenda('b1', 'e1'), agenda('b2', 'e1')] };

    expect(rotulos('PUBLICADO', pode)).toEqual([
      'Sessões — Banca de avaliação 1',
      'Sessões — Banca de avaliação 2',
    ]);
  });
});
