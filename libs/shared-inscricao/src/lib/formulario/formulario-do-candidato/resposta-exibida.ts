import { formatarDataBr, formatarTelefone } from '@uniplus/shared-utils';

import { FORMATO_TELEFONE, type CodigoDoFormato } from '../codigos-do-contrato';
import { estaVazia } from './interpretador/logica';
import type { ValorJson } from './interpretador/regras-do-formulario';
import { lerMunicipio, municipioParaExibir } from './valor-de-municipio-gravado';

/** O que a exibição precisa saber do campo para mostrar a resposta. */
export interface CampoExibido {
  readonly apresentacao: { readonly tipoDeCampo: { readonly codigo: string } };
  /** O formato de texto do catálogo, como TELEFONE. */
  readonly formato?: { readonly codigo: CodigoDoFormato } | null;
  readonly valoresSelecionaveis?: readonly { codigo: string; descricao?: string | null }[] | null;
}

interface CidadeDoEndereco {
  readonly nome?: string | null;
  readonly uf?: string | null;
}

interface EnderecoRespondido {
  readonly cep?: string | null;
  readonly logradouro?: string | null;
  readonly numero?: string | null;
  readonly complemento?: string | null;
  readonly bairro?: string | null;
  readonly cidade?: CidadeDoEndereco | null;
}

type Exibicao = (campo: CampoExibido, valor: unknown) => string;

/** No inteiro, o separador de milhar só a partir de cinco algarismos: um ano não vira «2.019». */
const numeroExibido = (valor: number): string =>
  valor.toLocaleString('pt-BR', {
    useGrouping: !Number.isInteger(valor) || Math.abs(valor) >= 10_000,
    maximumFractionDigits: 20,
  });

const selecaoExibida: Exibicao = (campo, valor) =>
  (Array.isArray(valor) ? valor : [valor]).map((c) => opcao(campo, String(c))).join(', ');

const EXIBICAO_POR_TIPO: Readonly<Record<string, Exibicao>> = {
  SIM_OU_NAO: (_, valor) => (valor === true ? 'Sim' : 'Não'),
  DATA: (_, valor) => formatarDataBr(String(valor)) || String(valor),
  NUMERO: (_, valor) => numeroExibido(Number(valor)),
  ESCOLHA_UNICA: selecaoExibida,
  ESCOLHA_MULTIPLA: selecaoExibida,
  MUNICIPIO: (_, valor) => municipioExibido(valor),
  ENDERECO: (_, valor) => endereco(valor as EnderecoRespondido),
};

const textoExibido: Exibicao = (campo, valor) =>
  campo.formato?.codigo === FORMATO_TELEFONE ? formatarTelefone(String(valor)) : String(valor);

/**
 * A resposta como texto, pelo tipo do campo; a opção aparece pelo nome quando o formulário o traz, e o
 * município pelo nome que ficou gravado no envio.
 */
export function respostaExibida(campo: CampoExibido, valor: unknown): string {
  return (EXIBICAO_POR_TIPO[campo.apresentacao.tipoDeCampo.codigo] ?? textoExibido)(campo, valor);
}

/**
 * A resposta de um campo que só se lê. O município aparece pelo nome que quem chama conhece: a
 * resposta guarda só o código.
 */
export function respostaEmLeitura(
  campo: CampoExibido,
  resposta: ValorJson | undefined,
  nomeDoMunicipio: (codigo: string) => string,
): string {
  if (estaVazia(resposta)) return 'Sem resposta';
  if (campo.apresentacao.tipoDeCampo.codigo === 'MUNICIPIO' && typeof resposta === 'string')
    return nomeDoMunicipio(resposta);
  return respostaExibida(campo, resposta);
}

function municipioExibido(valor: unknown): string {
  const municipio = lerMunicipio(valor);
  return municipio ? municipioParaExibir(municipio) : String(valor);
}

function opcao(campo: CampoExibido, codigo: string): string {
  return campo.valoresSelecionaveis?.find((v) => v.codigo === codigo)?.descricao ?? codigo;
}

function endereco(e: EnderecoRespondido): string {
  const cidade = [e.cidade?.nome, e.cidade?.uf].filter(Boolean).join('/');
  return [
    [e.logradouro, e.numero].filter(Boolean).join(', '),
    e.complemento,
    e.bairro,
    cidade,
    e.cep ? `CEP ${e.cep}` : null,
  ]
    .filter(Boolean)
    .join(' — ');
}
