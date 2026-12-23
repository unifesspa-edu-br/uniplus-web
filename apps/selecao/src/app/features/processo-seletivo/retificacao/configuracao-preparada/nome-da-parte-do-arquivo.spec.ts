import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { SEM_NOME_NO_CATALOGO } from '../nome-da-fase';
import { nomeDaParteDoArquivo } from './nome-da-parte-do-arquivo';

const documento = {
  cronograma: {
    fases: [
      {
        chave: 'a',
        tipoFaseNome: 'Resultado final',
        bancasRequeridas: [{ chave: 'b', tipoBancaCodigo: 'RECURSO' }],
      },
      { chave: 'c', tipoFaseNome: SEM_NOME_NO_CATALOGO },
    ],
  },
  etapas: [
    {
      chave: 'd',
      nome: 'Análise documental',
      bancas: [
        { chave: 'e', tipoBancaCodigo: 'ANALISE' },
        { chave: 'f', tipoBancaCodigo: 'RECURSO' },
        { chave: 'g', tipoBancaCodigo: 'ANALISE' },
      ],
    },
  ],
  formularios: [{ codigo: 'FORMULARIO', titulo: 'Inscrição' }],
} as unknown as DocumentoDaConfiguracao;

describe('nomeDaParteDoArquivo', () => {
  it.each([
    ['/cronograma/fases/0/recurso/prazo', 'Fase Resultado final'],
    [
      '/cronograma/fases/0/bancasRequeridas/0/tipoBancaCodigo',
      'Banca RECURSO, fase Resultado final',
    ],
    ['/cronograma/fases/1', 'Fase sem nome no catálogo'],
    ['/cronograma/fases/9', 'Cronograma'],
    ['/cronograma/fases', 'Cronograma'],
    ['/etapas/0/faseChave', 'Etapa Análise documental'],
    ['/etapas/0/bancas', 'Etapa Análise documental'],
    ['/etapas/0/bancas/1', 'Banca RECURSO, etapa Análise documental'],
    ['/etapas/0/bancas/2/chave', 'Banca ANALISE (2ª de 2), etapa Análise documental'],
    ['/etapas/9', 'Etapas'],
    ['/formularios/0/itens/3', 'Formulário: Inscrição'],
    ['/formularios', 'Formulários'],
    ['/preenchimentoDasVagas/ordemDeOcupacao', 'Preenchimento das vagas'],
    ['/parteDesconhecida/0', null],
    ['', null],
    ['semBarra', null],
  ])('%s: %s', (ponteiro, nome) => {
    expect(
      nomeDaParteDoArquivo(ponteiro, documento, (banca) => `Banca ${banca?.tipoBancaCodigo}`),
    ).toBe(nome);
  });
});
