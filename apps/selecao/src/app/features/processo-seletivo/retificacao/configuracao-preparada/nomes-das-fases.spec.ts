import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { comNomesDasFases, nomesDosTiposDeFase } from './nomes-das-fases';

const fase = (chave: string, tipoFaseCodigo: string, tipoFaseNome?: string) => ({
  chave,
  tipoFaseCodigo,
  tipoFaseNome,
  noMesmoMomentoDaAnterior: false,
});
const documento = (...fases: ReturnType<typeof fase>[]): DocumentoDaConfiguracao => ({
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: { fases },
});
const cadastro = [
  { codigo: 'INSCRICAO', nome: 'Inscrição no cadastro' },
  { codigo: 'HABILITACAO', nome: 'Habilitação' },
] as TipoFaseDto[];

describe('nomes das fases do arquivo', () => {
  it('usa o nome publicado e, na falta dele, o do cadastro, sem mudar o documento', () => {
    const nomes = nomesDosTiposDeFase(cadastro, documento(fase('a', 'INSCRICAO', 'Inscrição')));
    const arquivo = documento(
      fase('a', 'INSCRICAO'),
      fase('b', 'HABILITACAO'),
      fase('c', 'DESCONHECIDA'),
      fase('d', 'HABILITACAO', 'Nome do arquivo'),
    );
    const copia = structuredClone(arquivo);

    const comNomes = comNomesDasFases(arquivo, nomes);

    expect(comNomes.cronograma?.fases?.map(({ tipoFaseNome }) => tipoFaseNome)).toEqual([
      'Inscrição',
      'Habilitação',
      'sem nome no catálogo',
      'Nome do arquivo',
    ]);
    expect(arquivo).toEqual(copia);
  });

  it('devolve o próprio documento quando nenhum nome falta', () => {
    const completo = documento(fase('a', 'INSCRICAO', 'Inscrição'));
    expect(comNomesDasFases(completo, new Map())).toBe(completo);
    const semFases = documento();
    expect(comNomesDasFases(semFases, new Map())).toBe(semFases);
  });
});
