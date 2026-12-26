import { describe, expect, it } from 'vitest';

import { arquivoVerificado, documento } from './documentos-da-inscricao.testing';
import { ou } from './documentos-avaliados.testing';
import {
  type ArquivoDoDocumento,
  chaveDaExigencia,
  type DocumentoAvaliado,
  type DocumentoEmDia,
  situacoesEArquivosDosDocumentos,
} from './documentos-avaliados';
import { alteracoesPorConsiderar, documentosEmDia } from './documentos-em-dia';
import type { AlteracoesDosArquivos } from './envio-de-documentos';

type Situacao = ArquivoDoDocumento['situacao'];
const ID = 'a1';
const NOME = 'Contracheque';
const CHAVE = `exigencia-${NOME}:`;
const CONFIRMADO: AlteracoesDosArquivos = new Map([[ID, { tipo: 'CONFIRMADO' }]]);
const RETIRADO: AlteracoesDosArquivos = new Map([[ID, { tipo: 'RETIRADO' }]]);
const NADA: AlteracoesDosArquivos = new Map();

const arquivo = (situacao: Situacao, outros: Partial<ArquivoDoDocumento> = {}) => ({
  ...arquivoVerificado(ID),
  situacao,
  ...outros,
});
const comArquivos = (...arquivos: ArquivoDoDocumento[]) => documento(NOME, { arquivos });

/** Os documentos em dia com a avaliação dada, o que a página fez e o que a avaliação já considera. */
const emDia = (
  documentos: readonly DocumentoAvaliado[],
  alteracoes: AlteracoesDosArquivos,
  consideradas?: AlteracoesDosArquivos,
): readonly DocumentoEmDia[] => {
  const confirmado = { ...arquivo('EM_VERIFICACAO'), chave: CHAVE, tamanhoBytes: 7 };
  return documentosEmDia(documentos, {
    confirmados: alteracoes.get(ID)?.tipo === 'CONFIRMADO' ? [confirmado] : [],
    porConsiderar: alteracoesPorConsiderar(alteracoes, consideradas),
  });
};
const situacoesDe = (documentos: readonly DocumentoEmDia[]): Situacao[] =>
  documentos.flatMap((d) => d.arquivos.map((a) => a.situacao));

describe('o arquivo confirmado nesta página diante da avaliação', () => {
  it.each([
    ['ainda não considera', undefined],
    ['já considera', CONFIRMADO],
  ])('vale o resultado que a avaliação traz, mesmo quando ela %s a confirmação', (_, marca) => {
    const recusado = comArquivos(arquivo('RECUSADO', { tamanhoBytes: null }));

    const [{ arquivos }] = emDia([recusado], CONFIRMADO, marca);

    expect(arquivos).toHaveLength(1);
    expect(arquivos[0]).toMatchObject({ situacao: 'RECUSADO', tamanhoBytes: 7 });
  });

  it('o pendente de uma avaliação anterior cede à confirmação', () => {
    expect(situacoesDe(emDia([comArquivos(arquivo('PENDENTE'))], CONFIRMADO))).toEqual([
      'EM_VERIFICACAO',
    ]);
  });

  it('o pendente de uma avaliação que considera a confirmação fica pendente', () => {
    const documentos = [comArquivos(arquivo('PENDENTE'))];

    expect(situacoesDe(emDia(documentos, CONFIRMADO, CONFIRMADO))).toEqual(['PENDENTE']);
  });

  it('entra no documento enquanto a avaliação não o considera', () => {
    expect(situacoesDe(emDia([documento(NOME)], CONFIRMADO, NADA))).toEqual(['EM_VERIFICACAO']);
  });

  it('sai do documento quando a avaliação que o considera não o traz', () => {
    expect(situacoesDe(emDia([documento(NOME)], CONFIRMADO, CONFIRMADO))).toEqual([]);
  });

  it('não faz aparecer o documento que a avaliação não pede', () => {
    const outro = documento('Identidade');

    expect(emDia([outro], CONFIRMADO)).toEqual([outro]);
  });
});

describe('o arquivo retirado nesta página diante da avaliação', () => {
  const atendido = (nome = NOME, outros: Partial<DocumentoAvaliado> = {}) =>
    documento(nome, { arquivos: [arquivo('VERIFICADO')], ...outros, situacao: 'SATISFEITA' });

  it('fica retirado e sem remoção enquanto a avaliação não considera a retirada', () => {
    const [{ arquivos }] = emDia([atendido()], RETIRADO);

    expect(arquivos).toHaveLength(1);
    expect(arquivos[0]).toMatchObject({ situacao: 'RETIRADO', acoes: { podeRemover: false } });
  });

  it('segue o que a avaliação que considera a retirada traz', () => {
    const daAvaliacao = atendido();

    expect(emDia([daAvaliacao], RETIRADO, RETIRADO)).toEqual([daAvaliacao]);
  });

  it('a segunda retirada do mesmo arquivo vale, mesmo depois de considerada a primeira', () => {
    const segunda: AlteracoesDosArquivos = new Map([[ID, { tipo: 'RETIRADO' }]]);

    const emDiaDeNovo = emDia([atendido()], segunda, RETIRADO);

    expect(situacoesDe(emDiaDeNovo)).toEqual(['RETIRADO']);
    expect(situacoesEArquivosDosDocumentos(emDiaDeNovo).situacoes).toEqual({});
  });

  it('a confirmação considerada antes não encobre a retirada feita depois', () => {
    expect(situacoesDe(emDia([atendido()], RETIRADO, CONFIRMADO))).toEqual(['RETIRADO']);
  });

  it('a situação deixa de valer para o documento e para os que usam o arquivo dele', () => {
    const usa = atendido('Comprovante de matrícula', {
      exigenciaDeEnvioId: `exigencia-${NOME}`,
      arquivos: [],
    });
    const outro = atendido('Identidade', { arquivos: [arquivoVerificado('a2')] });

    const { situacoes } = situacoesEArquivosDosDocumentos(
      emDia([atendido(), usa, outro], RETIRADO),
    );

    expect(Object.keys(situacoes)).toEqual([chaveDaExigencia(outro)]);
  });
});

describe('o documento dispensado pelo conjunto diante da retirada', () => {
  const noConjunto = (grupoId: string) => ({ grupos: [ou(grupoId)] });
  const dispensado = (nome: string, grupoId = 'c1') =>
    documento(nome, { ...noConjunto(grupoId), dispensadoPeloGrupo: true });
  const enviado = (outros: Partial<DocumentoAvaliado> = noConjunto('c1')) =>
    documento(NOME, { arquivos: [arquivo('VERIFICADO')], ...outros, situacao: 'SATISFEITA' });
  const semSituacao = (documentos: readonly DocumentoAvaliado[]) =>
    emDia(documentos, RETIRADO).map((d) => d.situacao === null);

  it('deixa de afirmar a dispensa no mesmo conjunto, e só nele', () => {
    const documentos = [enviado(), dispensado('Identidade'), dispensado('Diploma', 'c2')];

    expect(semSituacao(documentos)).toEqual([true, true, false]);
  });

  it('vale também quando o conjunto foi atendido pelo arquivo de outro documento', () => {
    const usa = documento('Comprovante de matrícula', {
      ...noConjunto('c1'),
      exigenciaDeEnvioId: `exigencia-${NOME}`,
      situacao: 'SATISFEITA',
    });

    expect(semSituacao([enviado({}), usa, dispensado('Identidade')])).toEqual([true, true, true]);
  });

  it('volta ao que a API diz quando a avaliação considera a retirada', () => {
    const daAvaliacao = [enviado(), dispensado('Identidade')];

    expect(emDia(daAvaliacao, RETIRADO, RETIRADO)).toEqual(daAvaliacao);
  });
});
