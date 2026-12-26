import { describe, expect, it } from 'vitest';

import type { DocumentoAvaliado } from './documentos-avaliados';
import { documento, documentoRepetido, e, ou } from './documentos-avaliados.testing';
import { situacoesEArquivosDosDocumentos } from './documentos-avaliados';
import { exigidasDe } from './documento-que-recebe';
import { contarObrigatorios } from './documentos-que-faltam';
import { arquivoVerificado } from './documentos-da-inscricao.testing';
import {
  documentosPorPessoa,
  regrasNaOrdemDaTela,
  temODocumento,
  tituloDoGrupoDaPessoa,
} from './documentos-por-pessoa';
import { COMPOSICAO_FAMILIAR, daPessoa, TRES_PESSOAS } from './documentos-por-pessoa.testing';
import {
  documentosDosItens,
  exigenciasPedidas,
  type ItemDeComprovacao,
  regrasDeDocumentos,
} from './regras-de-documentos';

const separar = (documentos: readonly DocumentoAvaliado[]) =>
  documentosPorPessoa(documentos, [COMPOSICAO_FAMILIAR], TRES_PESSOAS);

const rotulos = (regras: readonly ItemDeComprovacao[]) =>
  documentosDosItens(regras).map((d) => d.rotulo);

/** De cada tipo que a lista conhece: sem pessoa, por exigência, por grupo, em escolha e sem saber quem. */
const DE_TUDO: readonly DocumentoAvaliado[] = [
  documento('Foto'),
  daPessoa('CPF', 'o2'),
  daPessoa('CPF', 'o3'),
  daPessoa('Contracheque', 'o2', { grupos: [e('renda')] }),
  daPessoa('Extrato', 'o2', { grupos: [ou('identidade', 1, 'FAMILIA')] }),
  daPessoa('Declaração', 'o1', { grupos: [ou('unica')] }),
  daPessoa('Declaração', 'o2', { grupos: [ou('unica')] }),
  daPessoa('Laudo', 'o3', { situacao: 'PODE_SER_EXIGIDO' }),
  documento('Certidão', { grupoCodigo: 'FAMILIA', grupoDoFormularioParaRepeticao: 'FAMILIA' }),
];

describe('documentos separados por pessoa', () => {
  it('pede os mesmos documentos de antes, cada um uma única vez', () => {
    const antes = regrasDeDocumentos(DE_TUDO, [COMPOSICAO_FAMILIAR], TRES_PESSOAS);
    const { pessoas, semPessoa } = separar(DE_TUDO);
    const depois = [semPessoa, ...pessoas.map((p) => p.regras)];

    const pedidas = (itens: readonly ItemDeComprovacao[]) =>
      exigenciasPedidas(itens).map((e) => e.chave);
    expect(depois.flatMap(pedidas).sort()).toEqual(pedidas(antes).sort());
  });

  it('um grupo por pessoa com documento, na ordem da lista, e nenhum para quem não tem', () => {
    const { pessoas } = separar([daPessoa('RG', 'o3'), daPessoa('CPF', 'o2')]);

    expect(pessoas.map((p) => [p.titulo, rotulos(p.regras)])).toEqual([
      ['Marina Exemplo', ['CPF — Marina Exemplo']],
      ['Caio Exemplo', ['RG — Caio Exemplo']],
    ]);
  });

  it('a pessoa candidata é «Você» quando há documento ligado a ela', () => {
    const { pessoas, semPessoa } = separar([documento('Foto'), daPessoa('RG', 'o1')]);

    expect(pessoas.map((p) => p.titulo)).toEqual(['Você']);
    expect(rotulos(semPessoa)).toEqual(['Foto']);
  });

  it('sem pessoas informadas, o documento fica fora dos grupos', () => {
    const semSaberQuem = documento('RG', {
      grupoCodigo: 'FAMILIA',
      grupoDoFormularioParaRepeticao: 'FAMILIA',
    });

    expect(separar([semSaberQuem]).pessoas).toEqual([]);
    expect(rotulos(separar([semSaberQuem]).semPessoa)).toEqual([
      'RG — de cada integrante (composição familiar)',
    ]);
  });

  it('a escolha única que vale para várias pessoas fica fora dos grupos, inteira', () => {
    const grupos = [ou('unica')];
    const { pessoas, semPessoa } = separar([
      daPessoa('RG', 'o2', { grupos }),
      daPessoa('RG', 'o3', { grupos }),
      daPessoa('CNH', 'o2', { grupos }),
    ]);

    expect(pessoas).toEqual([]);
    expect(semPessoa.map((i) => i.forma)).toEqual(['QUANTIDADE_MINIMA_DE_ITENS']);
  });

  it('no grupo da pessoa ficam a escolha e o conjunto feitos por ela, e não o que junta pessoas', () => {
    const [marina] = separar([
      daPessoa('RG', 'o2', { grupos: [e('todos'), ou('identidade', 1, 'FAMILIA')] }),
      daPessoa('CNH', 'o2', { grupos: [e('todos'), ou('identidade', 1, 'FAMILIA')] }),
    ]).pessoas;

    expect(marina.regras).toHaveLength(1);
    const [escolha] = marina.regras;
    expect(escolha.forma === 'DOCUMENTO' ? null : [escolha.forma, escolha.chave]).toEqual([
      'QUANTIDADE_MINIMA_DE_ITENS',
      'identidade:o2',
    ]);
  });

  it('acha o grupo do documento pelo campo, ainda que não exigido', () => {
    const [marina, caio] = separar([
      daPessoa('RG', 'o2'),
      daPessoa('Laudo', 'o3', { situacao: 'PODE_SER_EXIGIDO' }),
    ]).pessoas;

    expect(temODocumento(marina, 'documentos.exigencia-RG.o2')).toBe(true);
    expect(temODocumento(marina, 'documentos.exigencia-RG')).toBe(true);
    expect(temODocumento(marina, 'documentos.exigencia-RG.o3')).toBe(false);
    expect(temODocumento(caio, 'documentos.exigencia-Laudo.o3')).toBe(true);
    expect(temODocumento(marina, 'PCD')).toBe(false);
  });
});

describe('título do grupo da pessoa', () => {
  const contagem = { total: 7, enviados: 4, faltam: 3, emVerificacao: 0, recusados: 0 };
  const enviados = { ...contagem, enviados: 7, faltam: 0 };

  it.each([
    [contagem, 'Marina: faltam 3 de 7'],
    [{ ...contagem, faltam: 1 }, 'Marina: falta 1 de 7'],
    [enviados, 'Marina: 7 de 7 enviados'],
    [{ ...enviados, total: 8 }, 'Marina: 7 de 8 enviados'],
    [{ ...enviados, total: 1, enviados: 1 }, 'Marina: 1 de 1 enviado'],
    [{ ...contagem, emVerificacao: 1 }, 'Marina: faltam 3 de 7, 1 em verificação'],
    [{ ...contagem, recusados: 1 }, 'Marina: faltam 3 de 7, 1 recusado'],
    [{ ...contagem, recusados: 2 }, 'Marina: faltam 3 de 7, 2 recusados'],
    [{ ...contagem, total: 0, enviados: 0, faltam: 0 }, 'Marina'],
    [{ ...contagem, total: 0, enviados: 0, faltam: 0, recusados: 1 }, 'Marina: 1 recusado'],
    [null, 'Marina'],
  ])('com %o, diz «%s»', (dados, titulo) => {
    expect(tituloDoGrupoDaPessoa('Marina', dados)).toBe(titulo);
  });
});

function contar(documentos: readonly DocumentoAvaliado[]) {
  const regras = regrasNaOrdemDaTela(separar(documentos));
  const { situacoes, arquivos } = situacoesEArquivosDosDocumentos(documentos);
  const fontes = { regras, exigidas: exigidasDe(regras), situacoes, arquivos, permissao: null };
  return contarObrigatorios(fontes, new Set());
}

describe('contagem da escolha única da família com um documento também pedido sozinho', () => {
  const comArquivo = (pessoa: string, situacao: 'VERIFICADO' | 'EM_VERIFICACAO') => ({
    ...documentoRepetido('RG', pessoa, situacao === 'VERIFICADO' ? 'SATISFEITA' : 'PENDENTE'),
    arquivos: [{ ...arquivoVerificado(`rg-${pessoa}`), situacao }],
  });

  it('não conta outra vez a escolha que os documentos pedidos sozinhos já representam', () => {
    const pelo = (pessoa: string, situacao: string) =>
      daPessoa('Cadastro', pessoa, { exigenciaDeEnvioId: 'exigencia-RG', situacao });
    const documentos = [
      pelo('o2', 'SATISFEITA'),
      pelo('o3', 'PENDENTE'),
      comArquivo('o2', 'VERIFICADO'),
      comArquivo('o3', 'EM_VERIFICACAO'),
      documentoRepetido('CNH', 'o2'),
      documentoRepetido('CNH', 'o3'),
    ];

    expect(contar(documentos)).toMatchObject({ total: 2, enviados: 2, emVerificacao: 1 });
  });

  it('espera a verificação do RG do pai, ainda que o da mãe já cumpra outro pedido', () => {
    const documentos = [
      daPessoa('Cadastro', 'o2', { exigenciaDeEnvioId: 'exigencia-RG', situacao: 'SATISFEITA' }),
      comArquivo('o2', 'VERIFICADO'),
      comArquivo('o3', 'EM_VERIFICACAO'),
      documentoRepetido('CNH', 'o2'),
      documentoRepetido('CNH', 'o3'),
    ];
    expect(contar(documentos)).toMatchObject({
      total: 2,
      enviados: 2,
      faltam: 0,
      emVerificacao: 1,
    });
  });
});

describe('contagem diante da dispensa pelo conjunto', () => {
  it.each([false, true])('é a mesma com a dispensa %s', (dispensadoPeloGrupo) => {
    const documentos = [
      daPessoa('Identidade', 'o2', { grupos: [ou('b1')], situacao: 'SATISFEITA' }),
      daPessoa('Passaporte', 'o2', { grupos: [ou('b1')], dispensadoPeloGrupo }),
    ];

    expect(contar(documentos)).toMatchObject({ total: 1, enviados: 1, faltam: 0 });
  });
});
