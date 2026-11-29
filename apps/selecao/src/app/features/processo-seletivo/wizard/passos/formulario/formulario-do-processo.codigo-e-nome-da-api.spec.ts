import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { describe, expect, it } from 'vitest';
import {
  TipoRestricaoValorCodigo,
  TipoPaginaFormularioCodigo,
  TipoObrigatoriedadeCodigo,
  TipoDeCampoCodigo,
  type FormularioDto,
} from '@uniplus/shared-data/selecao';
import { conteudoDoFormulario, itensParaEnvio } from './formulario-do-processo';
import { GRAVADO, pagina } from './formulario-gravado.testing';

describe('formulário do processo lê o código quando a API devolve código e nome', () => {
  const [nome] = GRAVADO.coleta.itens;
  const comCodigosERotulos: FormularioDto = {
    ...GRAVADO,
    paginas: [
      {
        ...pagina('S1', 0),
        tipo: codigoComRotulo(TipoPaginaFormularioCodigo.SECAO, 'Seção (da API)'),
      },
    ],
    coleta: {
      ...GRAVADO.coleta,
      grupos: [],
      itens: [
        {
          ...nome,
          paginaCodigo: 'S1',
          apresentacao: {
            ...nome.apresentacao,
            tipoDeCampo: codigoComRotulo(TipoDeCampoCodigo.TEXTO, 'Texto (da API)'),
          },
          regras: {
            ...nome.regras,
            obrigatoriedade: {
              tipo: codigoComRotulo(TipoObrigatoriedadeCodigo.SEMPRE, 'Sempre (da API)'),
              predicado: null,
            },
            restricoes: [
              {
                tipo: codigoComRotulo(
                  TipoRestricaoValorCodigo.FAIXA_NUMERICA,
                  'Intervalo (da API)',
                ),
                minimo: 1,
                maximo: null,
                entradas: null,
                fatos: null,
                dataMinima: null,
                dataMaxima: null,
              },
            ],
          },
        },
      ],
    },
  };

  const itemLido = {
    fatoCodigo: nome.fatoCodigo,
    ordem: nome.ordem,
    paginaCodigo: 'S1',
    apresentacao: { ...nome.apresentacao, tipoDeCampo: TipoDeCampoCodigo.TEXTO },
    regras: {
      exibicao: null,
      obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
      restricoes: [
        {
          tipo: TipoRestricaoValorCodigo.FAIXA_NUMERICA,
          minimo: 1,
          maximo: null,
          entradas: null,
          fatos: null,
          dataMinima: null,
          dataMaxima: null,
        },
      ],
      impedimento: null,
    },
  };
  const conteudoEsperado = {
    titulo: GRAVADO.titulo,
    paginas: [{ ...pagina('S1', 0), tipo: TipoPaginaFormularioCodigo.SECAO, bloco: null }],
    itens: [itemLido],
    grupos: [],
    termos: [],
    pressupostos: [],
  };

  it('entrega ao editor o conteúdo completo com os códigos', () => {
    expect(conteudoDoFormulario(comCodigosERotulos)).toEqual(conteudoEsperado);
  });

  it('envia os itens completos com o código da restrição', () => {
    expect(
      itensParaEnvio(
        conteudoDoFormulario(comCodigosERotulos),
        conteudoDoFormulario(comCodigosERotulos),
        [],
      ),
    ).toEqual({
      itens: [itemLido],
      grupos: [],
    });
  });
});
