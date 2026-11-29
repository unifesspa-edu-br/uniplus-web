import { FATO_DOCUMENTO_IDENTIFICACAO, SECAO_DADOS_BASICOS } from './constantes';
import { RESTRICAO_OPCOES_PERMITIDAS } from './restricoes-de-valor';
import {
  ConteudoDoFormulario,
  GrupoDoFormulario,
  ItemDoFormulario,
  LimiteDeDataNoWire,
  NumeroDigitado,
} from './tipos';

/** O conteúdo sem a seção dos dados básicos: a API a repõe, e o envio que a altera é recusado. */
export function semDadosBasicos(conteudo: ConteudoDoFormulario): ConteudoDoFormulario {
  return {
    ...conteudo,
    paginas: (conteudo.paginas ?? []).filter((pagina) => pagina.codigo !== SECAO_DADOS_BASICOS),
    itens: (conteudo.itens ?? []).filter((item) => item.paginaCodigo !== SECAO_DADOS_BASICOS),
  };
}

/** Preserva somente o documento básico quando suas opções efetivas foram alteradas. */
export function semDadosBasicosInalterados(
  conteudo: ConteudoDoFormulario,
  lido: ConteudoDoFormulario,
  valoresDoDocumento: readonly string[] | null,
): ConteudoDoFormulario {
  const atual = documentoBasico(conteudo);
  const original = documentoBasico(lido);
  const semBasicos = semDadosBasicos(conteudo);
  if (!atual || !original || opcoesIguais(atual, original, valoresDoDocumento)) return semBasicos;
  const pagina = lido.paginas?.find((entrada) => entrada.codigo === SECAO_DADOS_BASICOS);
  if (!pagina) return semBasicos;
  return incluirDocumento(semBasicos, pagina, { ...atual, ordem: original.ordem });
}

function incluirDocumento(
  conteudo: ConteudoDoFormulario,
  pagina: NonNullable<ConteudoDoFormulario['paginas']>[number],
  documento: ItemDoFormulario,
): ConteudoDoFormulario {
  return {
    ...conteudo,
    paginas: [...(conteudo.paginas ?? []), pagina],
    itens: [...(conteudo.itens ?? []), documento],
  };
}

function documentoBasico(conteudo: ConteudoDoFormulario): ItemDoFormulario | undefined {
  return conteudo.itens?.find(
    (item) =>
      item.paginaCodigo === SECAO_DADOS_BASICOS && item.fatoCodigo === FATO_DOCUMENTO_IDENTIFICACAO,
  );
}

function opcoesEfetivas(
  item: ItemDoFormulario,
  valoresDoDocumento: readonly string[],
): Set<string> {
  const restricao = item.regras.restricoes?.find(
    (entrada) => entrada.tipo === RESTRICAO_OPCOES_PERMITIDAS,
  );
  return new Set(
    restricao
      ? (restricao.entradas ?? []).flatMap((entrada) => entrada.valores)
      : valoresDoDocumento,
  );
}

function opcoesIguais(
  atual: ItemDoFormulario,
  original: ItemDoFormulario,
  valoresDoDocumento: readonly string[] | null,
): boolean {
  if (valoresDoDocumento === null) return opcoesIguaisSemCatalogo(atual, original);
  const atuais = opcoesEfetivas(atual, valoresDoDocumento);
  const lidas = opcoesEfetivas(original, valoresDoDocumento);
  return atuais.size === lidas.size && [...atuais].every((valor) => lidas.has(valor));
}

function opcoesIguaisSemCatalogo(atual: ItemDoFormulario, original: ItemDoFormulario): boolean {
  const restricaoAtual = atual.regras.restricoes?.find(
    (r) => r.tipo === RESTRICAO_OPCOES_PERMITIDAS,
  );
  const restricaoOriginal = original.regras.restricoes?.find(
    (r) => r.tipo === RESTRICAO_OPCOES_PERMITIDAS,
  );
  if (!restricaoAtual || !restricaoOriginal) return restricaoAtual === restricaoOriginal;
  const atuais = new Set((restricaoAtual.entradas ?? []).flatMap((entrada) => entrada.valores));
  const lidas = new Set((restricaoOriginal.entradas ?? []).flatMap((entrada) => entrada.valores));
  return atuais.size === lidas.size && [...atuais].every((valor) => lidas.has(valor));
}

class NaoENumero extends Error {}

function comoNumero(valor: NumeroDigitado): number;
function comoNumero(valor: NumeroDigitado | null): number | null;
function comoNumero(valor: NumeroDigitado | null | undefined): number | null | undefined;
function comoNumero(valor: NumeroDigitado | null | undefined): number | null | undefined {
  if (numeroDigitadoInvalido(valor)) throw new NaoENumero();
  return valor === null || valor === undefined ? valor : Number(valor);
}

/** O que foi digitado e não é número: o texto vazio, ou o que não se converte. Ausente não é inválido. */
export function numeroDigitadoInvalido(valor: NumeroDigitado | null | undefined): boolean {
  return typeof valor === 'string' && (valor.trim() === '' || !Number.isFinite(Number(valor)));
}

function limiteParaEnvio(
  limite: LimiteDeDataNoWire | null | undefined,
): LimiteDeDataNoWire<number> | null | undefined {
  return limite === null || limite === undefined
    ? limite
    : { ...limite, anos: comoNumero(limite.anos), dias: comoNumero(limite.dias) };
}

function restricoesParaEnvio(regras: ItemDoFormulario['regras']) {
  return regras.restricoes?.map((restricao) => ({
    ...restricao,
    minimo: comoNumero(restricao.minimo),
    maximo: comoNumero(restricao.maximo),
    dataMinima: limiteParaEnvio(restricao.dataMinima),
    dataMaxima: limiteParaEnvio(restricao.dataMaxima),
  }));
}

function itemParaEnvio(item: ItemDoFormulario): ItemDoFormulario<number> {
  return {
    ...item,
    regras: { ...item.regras, restricoes: restricoesParaEnvio(item.regras) },
  };
}

function grupoParaEnvio(grupo: GrupoDoFormulario): GrupoDoFormulario<number> {
  return {
    ...grupo,
    ocorrencias: {
      ...grupo.ocorrencias,
      minimo: comoNumero(grupo.ocorrencias.minimo),
      maximo: comoNumero(grupo.ocorrencias.maximo),
    },
    subitens: grupo.subitens.map(itemParaEnvio),
  };
}

/**
 * O conteúdo com todo número como número, para a gravação. O texto digitado que não é número (limites,
 * deslocamentos, mínimo e máximo do grupo) não se converte: devolve `null`, em vez de mandar número em
 * texto à API.
 */
export function conteudoParaEnvio(
  conteudo: ConteudoDoFormulario,
): ConteudoDoFormulario<number> | null {
  try {
    return {
      ...conteudo,
      itens: conteudo.itens?.map(itemParaEnvio) ?? null,
      grupos: conteudo.grupos?.map(grupoParaEnvio),
    };
  } catch (erro) {
    if (erro instanceof NaoENumero) return null;
    throw erro;
  }
}
