import { describe, expect, it } from 'vitest';
import { ModoDeDeliberacao, ModoDaDeliberacao } from '@uniplus/shared-data/selecao';
import { regraNova } from '../../shared/deliberacao/regra-de-deliberacao';
import { bancaParaDocumento, bancaParaModelo } from './banca.adaptador';

const banca = {
  chave: 'banca-1',
  tipoBancaCodigo: 'TIPO',
  regraDeDeliberacao: { integrantes: 3, suplentes: 2, quorum: 2, temVicePresidente: true },
};
const regra = {
  ...regraNova(ModoDeDeliberacao.COLEGIADA_COM_VOTACAO),
  suplentes: '',
};

describe('adaptador da banca sem modo anterior', () => {
  it('grava lista vazia de modalidades quando estava ausente', () => {
    const atual = { chave: 'banca-2', tipoBancaCodigo: 'TIPO' };
    const resultado = bancaParaDocumento(atual, {
      ...bancaParaModelo(atual),
      modalidadesDaConvocacao: [],
    });
    expect(resultado.modalidadesDaConvocacao).toEqual([]);
  });

  it('retira a lista vazia de modalidades quando passa a estar ausente', () => {
    const atual = { chave: 'banca-2', tipoBancaCodigo: 'TIPO', modalidadesDaConvocacao: [] };
    const resultado = bancaParaDocumento(atual, {
      ...bancaParaModelo(atual),
      modalidadesDaConvocacao: undefined,
    });
    expect(resultado).not.toHaveProperty('modalidadesDaConvocacao');
  });

  it('preserva valores preenchidos ao escolher o modo com campos vazios', () => {
    expect(bancaParaModelo(banca).regraDeDeliberacao).toBeNull();
    const resultado = bancaParaDocumento(banca, {
      ...bancaParaModelo(banca),
      regraDeDeliberacao: regra,
    });
    expect(resultado.regraDeDeliberacao).toEqual({
      ...banca.regraDeDeliberacao,
      modo: ModoDeDeliberacao.COLEGIADA_COM_VOTACAO,
    });
  });

  it('preserva integrantes ao escolher o modo com a regra inicial da tela', () => {
    const resultado = bancaParaDocumento(banca, {
      ...bancaParaModelo(banca),
      regraDeDeliberacao: regraNova(ModoDeDeliberacao.COLEGIADA_COM_VOTACAO),
    });
    expect(resultado.regraDeDeliberacao).toMatchObject({ integrantes: 3, suplentes: 0, quorum: 2 });
  });

  it('grava valores digitados e remove valores apagados depois da escolha do modo', () => {
    const escolhida = bancaParaDocumento(banca, {
      ...bancaParaModelo(banca),
      regraDeDeliberacao: { ...regra, integrantes: '5', suplentes: '1', quorum: '4' },
    });
    expect(escolhida.regraDeDeliberacao).toMatchObject({ integrantes: 5, suplentes: 1, quorum: 4 });
    const modelo = bancaParaModelo(escolhida);
    if (!modelo.regraDeDeliberacao) throw new Error('Regra ausente');
    const apagada = bancaParaDocumento(escolhida, {
      ...modelo,
      regraDeDeliberacao: {
        ...modelo.regraDeDeliberacao,
        integrantes: '',
        suplentes: '',
        quorum: '',
      },
    });
    expect(apagada.regraDeDeliberacao).not.toHaveProperty('integrantes');
    expect(apagada.regraDeDeliberacao).not.toHaveProperty('suplentes');
    expect(apagada.regraDeDeliberacao).not.toHaveProperty('quorum');
  });
});

describe('nomes copiados da banca', () => {
  it('remove o nome antigo ao trocar o tipo e preserva quando não muda', () => {
    const original = { ...banca, tipoBancaNome: 'Tipo antigo' };
    expect(bancaParaDocumento(original, bancaParaModelo(original)).tipoBancaNome).toBe(
      'Tipo antigo',
    );
    expect(
      bancaParaDocumento(original, { ...bancaParaModelo(original), tipoBancaId: 'NOVO' }),
    ).not.toHaveProperty('tipoBancaNome');
  });
  it('remove nomes das categorias apenas quando os códigos mudam', () => {
    const original = {
      ...banca,
      categoriasDocumentoCodigos: ['A'],
      categoriasDocumentoNomes: ['Antiga'],
    };
    expect(
      bancaParaDocumento(original, bancaParaModelo(original)).categoriasDocumentoNomes,
    ).toEqual(['Antiga']);
    const alterada = { ...bancaParaModelo(original), categoriasDocumentoIds: ['B'] };
    expect(bancaParaDocumento(original, alterada)).not.toHaveProperty('categoriasDocumentoNomes');
  });
});

it('preserva suplentes e quórum gravados ao receber texto inválido', () => {
  const original = {
    ...banca,
    regraDeDeliberacao: {
      ...banca.regraDeDeliberacao,
      modo: ModoDaDeliberacao.COLEGIADA_COM_VOTACAO,
    },
  };
  const modelo = bancaParaModelo(original);
  if (!modelo.regraDeDeliberacao) throw new Error('Regra ausente');
  for (const texto of ['2.5', 'abc', '-1']) {
    const resultado = bancaParaDocumento(original, {
      ...modelo,
      regraDeDeliberacao: { ...modelo.regraDeDeliberacao, suplentes: texto, quorum: texto },
    });
    expect(resultado.regraDeDeliberacao).toMatchObject({ suplentes: 2, quorum: 2 });
  }
});
