import {
  BlocoSistemaCodigo,
  TipoDeCampoCodigo,
  TipoObrigatoriedadeCodigo,
  TipoPaginaFormularioCodigo,
  TipoRestricaoValorCodigo,
} from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { conteudoParaEnvio } from '@uniplus/shared-inscricao/formulario';
import { describe, expect, it } from 'vitest';
import { conteudoDoModelo, conteudoParaOModelo } from './conteudo-do-modelo';
import { modelo } from './modelo-formulario-edicao.page.testing';

const [nome, escola] = modelo.conteudo.itens;

const PAGINA = {
  ...modelo.conteudo.paginas[0],
  tipo: codigoComRotulo(TipoPaginaFormularioCodigo.BLOCO, 'Bloco (da API)'),
  bloco: codigoComRotulo(BlocoSistemaCodigo.REVISAO_E_ACEITE, 'Revisão (da API)'),
};

const RESTRICAO = {
  ...escola.regras.restricoes?.[0],
  tipo: codigoComRotulo(TipoRestricaoValorCodigo.OPCOES_PERMITIDAS, 'Opções fixas (da API)'),
};

const ITEM = {
  ...nome,
  apresentacao: {
    ...nome.apresentacao,
    tipoDeCampo: codigoComRotulo(TipoDeCampoCodigo.TEXTO, 'Texto (da API)'),
  },
  regras: {
    ...nome.regras,
    obrigatoriedade: {
      ...nome.regras.obrigatoriedade,
      tipo: codigoComRotulo(TipoObrigatoriedadeCodigo.SEMPRE, 'Sempre (da API)'),
    },
    restricoes: [RESTRICAO],
  },
};

const PAGINA_LIDA = {
  ...PAGINA,
  tipo: TipoPaginaFormularioCodigo.BLOCO,
  bloco: BlocoSistemaCodigo.REVISAO_E_ACEITE,
};
const ITEM_LIDO = {
  ...ITEM,
  apresentacao: { ...ITEM.apresentacao, tipoDeCampo: TipoDeCampoCodigo.TEXTO },
  regras: {
    ...ITEM.regras,
    obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
    restricoes: [{ ...RESTRICAO, tipo: TipoRestricaoValorCodigo.OPCOES_PERMITIDAS }],
  },
};
const CONTEUDO_DA_API = {
  ...modelo.conteudo,
  paginas: [PAGINA],
  itens: [ITEM],
  grupos: [],
  termos: [],
  conjuntoDeDocumentos: { documentosExigidos: [], gruposDeDocumentos: [] },
};
const CONTEUDO_LIDO = {
  titulo: modelo.conteudo.titulo,
  paginas: [PAGINA_LIDA],
  itens: [ITEM_LIDO],
  grupos: [],
  termos: [],
  pressupostos: [],
  documentosExigidos: [],
  gruposDeDocumentos: [],
};

describe('conteúdo do modelo com cada valor de enum com código e rótulo', () => {
  it('lê o conteúdo completo com os códigos', () => {
    expect(conteudoDoModelo(CONTEUDO_DA_API)).toEqual(CONTEUDO_LIDO);
  });

  it('grava o conteúdo completo com os códigos', () => {
    const conteudo = conteudoParaEnvio(conteudoDoModelo(CONTEUDO_DA_API));
    if (conteudo === null) throw new Error('Conteúdo inválido para gravação.');

    expect(conteudoParaOModelo(conteudo)).toEqual({
      titulo: modelo.conteudo.titulo,
      paginas: [PAGINA_LIDA],
      itens: [ITEM_LIDO],
      grupos: [],
      termos: [],
      pressupostos: [],
      conjuntoDeDocumentos: { documentosExigidos: [], gruposDeDocumentos: [] },
    });
  });
});
