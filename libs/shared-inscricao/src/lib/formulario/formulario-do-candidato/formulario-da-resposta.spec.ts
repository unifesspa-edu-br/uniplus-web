import { describe, expect, it, vi } from 'vitest';
import type { CodigoDoFormato, ValorDaResposta } from '../codigos-do-contrato';
import * as formatos from './interpretador/formatos';
import { formularioDaResposta, type FormularioNaResposta } from './formulario-da-resposta';

const codigoComRotulo = <C extends string>(codigo: C) => ({ codigo, rotulo: `${codigo} (da API)` });

interface Variacao {
  readonly tipoDeCampo: ValorDaResposta;
  readonly formato: ValorDaResposta<CodigoDoFormato> | null;
  readonly tipoDaPagina: ValorDaResposta;
  readonly bloco: ValorDaResposta | null;
}

const PADRAO: Variacao = {
  tipoDeCampo: 'TEXTO',
  formato: null,
  tipoDaPagina: 'SECAO',
  bloco: null,
};

function formulario(variacao: Partial<Variacao> = {}): FormularioNaResposta {
  const { tipoDeCampo, formato, tipoDaPagina, bloco } = { ...PADRAO, ...variacao };
  const apresentacao = { rotulo: 'Campo', ajuda: null, pedirConfirmacao: false, tipoDeCampo };
  return {
    titulo: 'Inscrição',
    paginas: [
      {
        codigo: 'CONTATO',
        ordem: 0,
        tipo: tipoDaPagina,
        bloco,
        apresentacao: { titulo: 'Contato', descricao: null, aviso: null },
      },
    ],
    termos: [],
    coleta: {
      itens: [{ dadoCodigo: 'TELEFONE', ordem: 0, apresentacao, formato }],
      grupos: [
        {
          codigo: 'FAMILIA',
          ordem: 1,
          rotulo: 'Familiares',
          ocorrencias: { minimo: 1, maximo: 2, incluiCandidato: false },
          subitens: [{ dadoCodigo: 'RENDA', ordem: 0, apresentacao }],
        },
      ],
    },
    regras: {},
    pressupostos: { dados: [{ dadoCodigo: 'TELEFONE_DO_CONTATO', tipoDeCampo, formato }] },
  };
}

function coletaEsperada(
  entrada: FormularioNaResposta,
  codigo: string,
  formato: { codigo: string } | null,
) {
  const apresentacao = {
    rotulo: 'Campo',
    ajuda: null,
    pedirConfirmacao: false,
    tipoDeCampo: { codigo },
  };
  const grupo = entrada.coleta.grupos[0];
  const subitens = [{ ...grupo.subitens[0], apresentacao, formato: null }];
  return {
    itens: [{ ...entrada.coleta.itens[0], apresentacao, formato }],
    grupos: [{ ...grupo, subitens }],
  };
}

function esperado(variacao: Partial<Variacao> = {}) {
  const entrada = formulario(variacao);
  const campo = { codigo: variacao.tipoDeCampo === undefined ? 'TEXTO' : 'NUMERO' };
  const formato = variacao.formato ? { codigo: 'TELEFONE' } : null;
  return {
    ...entrada,
    paginas: [{ ...entrada.paginas[0], tipo: { codigo: 'SECAO' }, bloco: null }],
    coleta: coletaEsperada(entrada, campo.codigo, formato),
    pressupostos: { dados: [{ ...entrada.pressupostos.dados[0], tipoDeCampo: campo, formato }] },
  };
}

describe('formulário da resposta da API', () => {
  it.each([
    ['como código e rótulo', codigoComRotulo('NUMERO')],
    ['como texto, enquanto o contrato gerado o traz assim', 'NUMERO'],
  ])('guarda só o código do tipo de campo %s, no campo, no subitem e no pressuposto', (_, tipo) => {
    const entrada = { tipoDeCampo: tipo };
    expect(formularioDaResposta(formulario(entrada))).toEqual(esperado(entrada));
  });

  it('guarda só o código do tipo e do bloco da página', () => {
    const variacao = {
      tipoDaPagina: codigoComRotulo('BLOCO'),
      bloco: codigoComRotulo('REVISAO_E_ACEITE'),
    };
    const entrada = formulario(variacao);
    const resultado = esperado(variacao);
    expect(formularioDaResposta(entrada)).toEqual({
      ...resultado,
      paginas: [
        { ...entrada.paginas[0], tipo: { codigo: 'BLOCO' }, bloco: { codigo: 'REVISAO_E_ACEITE' } },
      ],
    });
  });

  it('mantém sem bloco a página que a API devolve sem bloco', () => {
    expect(formularioDaResposta(formulario())).toEqual(esperado());
  });

  it('lê o formato conhecido como código e rótulo e como texto', () => {
    const comCodigoERotulo = { formato: codigoComRotulo('TELEFONE') };
    const comTexto = { formato: 'TELEFONE' as const };

    expect(formularioDaResposta(formulario(comCodigoERotulo))).toEqual(esperado(comCodigoERotulo));
    expect(formularioDaResposta(formulario(comTexto))).toEqual(esperado(comTexto));
  });

  it('recusa um formato que o interpretador não conhece', () => {
    const conferencia = vi.spyOn(formatos, 'ehFormatoConhecido').mockReturnValueOnce(false);
    expect(() => formularioDaResposta(formulario({ formato: 'TELEFONE' }))).toThrowError(
      "O formato de texto 'TELEFONE' não é do vocabulário do catálogo.",
    );
    conferencia.mockRestore();
  });

  it('mantém nulo o formato que a API não informa', () => {
    expect(formularioDaResposta(formulario())).toEqual(esperado());
  });
});
