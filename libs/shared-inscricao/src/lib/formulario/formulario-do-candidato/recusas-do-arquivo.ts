import { diaDoCalendario } from '@uniplus/shared-utils';
import type {
  ApresentacaoDaPagina,
  ApresentacaoDoCampo,
} from '../editor-de-formulario/modelo/tipos';
import type {
  CampoApresentado,
  ColetaDoFormulario,
  ConteudoDoTermo,
  FormularioDoCandidato,
  GrupoApresentado,
  PressupostoDoFormulario,
  PressupostosDoFormulario,
  PaginaApresentada,
  ValorDeEnumDaResposta,
  TermoApresentado,
  ValorSelecionavel,
} from './formulario-do-candidato.model';
import type {
  DataDeReferenciaDoDado,
  OcorrenciasDoGrupoDasRegras,
} from './interpretador/regras-do-formulario';

/** O primeiro problema de um arquivo importado: onde está e o que há de errado. */
export interface RecusaDoArquivo {
  readonly caminho: string;
  readonly mensagem: string;
}

type Objeto = Record<string, unknown>;
type Conferencia = (valor: unknown, caminho: string) => RecusaDoArquivo | null;
type Obrigatorias<T> = { [K in keyof T]-?: undefined extends T[K] ? never : K }[keyof T];
/** Uma conferência por propriedade do modelo: as obrigatórias têm de constar, as opcionais podem. */
type FormaDe<T> = Readonly<Record<Obrigatorias<T>, Conferencia>> &
  Readonly<Partial<Record<Exclude<keyof T, Obrigatorias<T>>, Conferencia>>>;

export function ehObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function juntar(caminho: string, propriedade: string): string {
  return caminho === '' ? propriedade : `${caminho}.${propriedade}`;
}

function conferirTipo(ok: boolean): Conferencia {
  return (_valor, caminho) =>
    ok ? null : { caminho, mensagem: 'A propriedade falta ou tem outra forma.' };
}

const texto: Conferencia = (v, caminho) => conferirTipo(typeof v === 'string')(v, caminho);
const booleano: Conferencia = (v, caminho) => conferirTipo(typeof v === 'boolean')(v, caminho);
const numero: Conferencia = (v, caminho) =>
  conferirTipo(typeof v === 'number' || (typeof v === 'string' && /^-?[0-9]+$/.test(v)))(
    v,
    caminho,
  );
const numeroEstrito: Conferencia = (v, caminho) => conferirTipo(typeof v === 'number')(v, caminho);
// As regras já foram conferidas por `lerRegras`, antes de a apresentação ser olhada.
const regrasJaLidas: Conferencia = () => null;

function opcional(conferir: Conferencia): Conferencia {
  return (valor, caminho) =>
    valor === null || valor === undefined ? null : conferir(valor, caminho);
}

function lista(conferir: Conferencia): Conferencia {
  return (valor, caminho) => {
    if (!Array.isArray(valor)) return { caminho, mensagem: 'O formulário traz esta lista.' };
    for (const [i, elemento] of valor.entries()) {
      const recusa = conferir(elemento, `${caminho}[${i}]`);
      if (recusa) return recusa;
    }
    return null;
  };
}

function objeto<T>(forma: FormaDe<T>): Conferencia {
  const conferencias: Readonly<Record<string, Conferencia | undefined>> = forma;
  return (valor, caminho) => {
    if (!ehObjeto(valor)) return { caminho, mensagem: 'O elemento é um objeto.' };
    for (const [propriedade, conferir] of Object.entries(conferencias)) {
      const recusa = conferir?.(valor[propriedade], juntar(caminho, propriedade));
      if (recusa) return recusa;
    }
    return null;
  };
}

const VALOR = objeto<ValorSelecionavel>({
  codigo: texto,
  ordem: numero,
  descricao: opcional(texto),
  orientacao: opcional(texto),
});
const VALORES = opcional(lista(VALOR));
/** O valor de enum como a API o devolve: o código e, quando há, o rótulo. */
const VALOR_DE_ENUM = objeto<ValorDeEnumDaResposta>({ codigo: texto, rotulo: opcional(texto) });
const APRESENTACAO_DO_CAMPO = objeto<ApresentacaoDoCampo>({
  rotulo: texto,
  tipoDeCampo: VALOR_DE_ENUM,
  pedirConfirmacao: booleano,
  ajuda: opcional(texto),
});
const CAMPO = objeto<CampoApresentado>({
  dadoCodigo: texto,
  ordem: numero,
  apresentacao: APRESENTACAO_DO_CAMPO,
  valoresSelecionaveis: VALORES,
  formato: opcional(VALOR_DE_ENUM),
});
const OCORRENCIAS = objeto<OcorrenciasDoGrupoDasRegras>({
  minimo: numero,
  incluiCandidato: booleano,
  maximo: opcional(numeroEstrito),
});
const GRUPO = objeto<GrupoApresentado>({
  codigo: texto,
  ordem: numero,
  rotulo: texto,
  ocorrencias: OCORRENCIAS,
  subitens: lista(CAMPO),
});
const APRESENTACAO_DA_PAGINA = objeto<ApresentacaoDaPagina>({
  titulo: texto,
  descricao: opcional(texto),
  aviso: opcional(texto),
});
const SECAO = objeto<PaginaApresentada>({
  codigo: texto,
  ordem: numero,
  tipo: VALOR_DE_ENUM,
  apresentacao: APRESENTACAO_DA_PAGINA,
  codigoNasRegras: opcional(texto),
  bloco: opcional(VALOR_DE_ENUM),
});
const CONTEUDO_DO_TERMO = objeto<ConteudoDoTermo>({
  nome: texto,
  texto,
  baseLegal: texto,
});
const TERMO = objeto<TermoApresentado>({
  codigo: texto,
  codigoNasRegras: texto,
  ordem: numero,
  conteudo: CONTEUDO_DO_TERMO,
});
const PRESSUPOSTO = objeto<PressupostoDoFormulario>({
  dadoCodigo: texto,
  rotulo: opcional(texto),
  tipoDeCampo: opcional(VALOR_DE_ENUM),
  formato: opcional(VALOR_DE_ENUM),
  calculadoDe: opcional(lista(texto)),
  valoresSelecionaveis: VALORES,
});
const COLETA = objeto<ColetaDoFormulario>({
  itens: lista(CAMPO),
  grupos: lista(GRUPO),
});
const DADO_DE_REFERENCIA: Conferencia = (valor, caminho) =>
  typeof valor === 'string' ? null : { caminho, mensagem: 'O dado deve ser informado como texto.' };
const DATA_DE_REFERENCIA: Conferencia = (valor, caminho) =>
  typeof valor === 'string' && diaDoCalendario(valor) !== null
    ? null
    : { caminho, mensagem: 'A data deve ser uma data real no formato AAAA-MM-DD.' };
const ITEM_DE_REFERENCIA = objeto<DataDeReferenciaDoDado>({
  dado: DADO_DE_REFERENCIA,
  data: DATA_DE_REFERENCIA,
});
const DATAS_DE_REFERENCIA = opcional((valor, caminho) =>
  Array.isArray(valor)
    ? lista((item, caminhoDoItem) =>
        ehObjeto(item)
          ? ITEM_DE_REFERENCIA(item, caminhoDoItem)
          : { caminho: caminhoDoItem, mensagem: 'Cada data de referência deve ser um objeto.' },
      )(valor, caminho)
    : { caminho, mensagem: 'As datas de referência devem ser uma lista de objetos.' },
);
const PRESSUPOSTOS = objeto<PressupostosDoFormulario>({
  dados: lista(PRESSUPOSTO),
  datasDeReferenciaDosDados: DATAS_DE_REFERENCIA,
});
const FORMULARIO = objeto<FormularioDoCandidato>({
  paginas: lista(SECAO),
  termos: lista(TERMO),
  coleta: COLETA,
  regras: regrasJaLidas,
  pressupostos: PRESSUPOSTOS,
  titulo: opcional(texto),
});

/**
 * A apresentação do formulário apresentado, conferida no que o formulário do candidato lê: cada seção,
 * campo, grupo e termo com os códigos e textos dele. O primeiro problema sai com o caminho.
 */
export function recusaDaApresentacao(conteudo: Objeto): RecusaDoArquivo | null {
  return FORMULARIO(conteudo, '');
}

/**
 * As respostas de um caso, conferidas na forma que a simulação lê: respostas e pressupostos são objetos,
 * as ocorrências de cada grupo são listas de objetos, e as seções concluídas, uma lista de códigos.
 */
export function recusaDaSimulacao(caso: Objeto): RecusaDoArquivo | null {
  for (const chave of ['respostas', 'pressupostos', 'grupos'] as const) {
    if (caso[chave] !== undefined && caso[chave] !== null && !ehObjeto(caso[chave])) {
      return { caminho: chave, mensagem: 'O caso traz este campo como objeto.' };
    }
  }
  return (
    DATAS_DE_REFERENCIA(caso['datasDeReferenciaDosDados'], 'datasDeReferenciaDosDados') ??
    recusaDasOcorrencias(caso['grupos'] as Objeto | null) ??
    recusaDasConcluidas(caso)
  );
}

function recusaDasOcorrencias(grupos: Objeto | null): RecusaDoArquivo | null {
  for (const [grupo, ocorrencias] of Object.entries(grupos ?? {})) {
    if (ocorrencias === null) continue;
    if (!Array.isArray(ocorrencias))
      return { caminho: `grupos.${grupo}`, mensagem: 'As ocorrências do grupo são uma lista.' };
    const errada = ocorrencias.findIndex((o) => !ocorrenciaValida(o));
    if (errada >= 0)
      return {
        caminho: `grupos.${grupo}[${errada}]`,
        mensagem: 'A ocorrência deve ter um identificador e respostas em um objeto.',
      };
  }
  return null;
}

function ocorrenciaValida(ocorrencia: unknown): boolean {
  if (!ehObjeto(ocorrencia)) return false;
  if (typeof ocorrencia['id'] !== 'string') return false;
  const respostas = ocorrencia['respostas'];
  return respostas === undefined || respostas === null || ehObjeto(respostas);
}

function recusaDasConcluidas(caso: Objeto): RecusaDoArquivo | null {
  const concluidas = caso['paginasConcluidas'];
  if (concluidas === undefined || concluidas === null) return null;
  if (Array.isArray(concluidas) && concluidas.every((c) => typeof c === 'string')) return null;
  return {
    caminho: 'paginasConcluidas',
    mensagem: 'As seções concluídas são uma lista de códigos.',
  };
}
