import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';
import { chavesDoDocumento } from '../../wizard/documento/chaves-tomadas';
import { chavesCitadas } from '../../wizard/documento/exigencias/regras-no-documento';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoExigencia,
  DocumentoDaConfiguracaoRegraDeComprovacao,
} from '@uniplus/shared-data/selecao';

import type { ExigenciasNoDocumento } from './alteracoes-das-exigencias';

type Regra = DocumentoDaConfiguracaoRegraDeComprovacao;
type Exigencia = DocumentoDaConfiguracaoExigencia;
type Declaracao = { versao: number; documento: DocumentoDaConfiguracao; exigencia: Exigencia };

export interface ExigenciaRestauravel {
  readonly restauracao: ExigenciasNoDocumento;
  readonly voltaForaDoGrupo: boolean;
}

export interface ExigenciasRetiradasAntes {
  readonly chavesDeVersoesAnteriores: readonly string[];
  readonly restauraveis: readonly ExigenciaRestauravel[];
}

export function exigenciasRetiradasAntes(
  anteriores: readonly DocumentoDaConfiguracao[],
  base: DocumentoDaConfiguracao,
): ExigenciasRetiradasAntes {
  const declaracoes = ultimasDeclaracoes([...anteriores, base]);
  const chavesDeVersoesAnteriores = [...new Set(anteriores.flatMap(chavesDoDocumento))];
  const presentes = new Set((base.documentosExigidos?.exigencias ?? []).map(({ chave }) => chave));
  const retiradas = [...declaracoes.values()].filter(
    ({ exigencia }) => !presentes.has(exigencia.chave),
  );
  return { chavesDeVersoesAnteriores, restauraveis: restauracoes(retiradas, declaracoes) };
}

function ultimasDeclaracoes(
  documentos: readonly DocumentoDaConfiguracao[],
): Map<string, Declaracao> {
  const resultado = new Map<string, Declaracao>();
  documentos.forEach((documento, versao) => {
    for (const exigencia of documento.documentosExigidos?.exigencias ?? []) {
      resultado.set(exigencia.chave, { versao, documento, exigencia });
    }
  });
  return resultado;
}

function restauracoes(
  retiradas: readonly Declaracao[],
  declaracoes: ReadonlyMap<string, Declaracao>,
): ExigenciaRestauravel[] {
  const resultado: ExigenciaRestauravel[] = [];
  const incluidas = new Set<string>();
  for (const declaracao of retiradas) {
    if (incluidas.has(declaracao.exigencia.chave)) continue;
    const item = restauracaoDaExigencia(declaracao, declaracoes);
    resultado.push(item);
    for (const exigencia of item.restauracao.exigencias) incluidas.add(exigencia.chave);
  }
  return resultado;
}

function restauracaoDaExigencia(
  declaracao: Declaracao,
  declaracoes: ReadonlyMap<string, Declaracao>,
): ExigenciaRestauravel {
  const { regras, chaves } = conjuntoDeRegras(declaracao);
  if (!regras.length) return isolada(declaracao, [], false);
  if ([...chaves].every((atual) => declaracoes.get(atual)?.versao === declaracao.versao))
    return grupoRestauravel(chaves, regras, declaracoes);
  return isolada(
    declaracao,
    regrasUnicas(regras.flatMap((regra) => regrasDoDocumento(regra, declaracao.exigencia.chave))),
    true,
  );
}

function conjuntoDeRegras(declaracao: Declaracao): { regras: Regra[]; chaves: Set<string> } {
  const disponiveis = declaracao.documento.documentosExigidos?.regrasDeComprovacao ?? [];
  const chaves = new Set([declaracao.exigencia.chave]);
  const selecionadas = new Set<Regra>();
  let tamanho = 0;
  while (tamanho !== chaves.size) {
    tamanho = chaves.size;
    disponiveis.forEach((regra) => incluirRegra(regra, chaves, selecionadas));
  }
  return { regras: disponiveis.filter((regra) => selecionadas.has(regra)), chaves };
}

function incluirRegra(regra: Regra, chaves: Set<string>, selecionadas: Set<Regra>): void {
  const citadas = [...chavesCitadas([regra])];
  if (!citadas.some((chave) => chaves.has(chave))) return;
  selecionadas.add(regra);
  citadas.forEach((chave) => chaves.add(chave));
}

function regrasUnicas(regras: readonly Regra[]): Regra[] {
  return regras.filter(
    (regra, indice) =>
      !regras.slice(0, indice).some((anterior) => !versoesDiferentes(anterior, regra)),
  );
}

function isolada(
  declaracao: Declaracao,
  regras: readonly Regra[],
  voltaForaDoGrupo: boolean,
): ExigenciaRestauravel {
  return { restauracao: { exigencias: [declaracao.exigencia], regras }, voltaForaDoGrupo };
}

function grupoRestauravel(
  chaves: ReadonlySet<string>,
  regras: readonly Regra[],
  declaracoes: ReadonlyMap<string, Declaracao>,
): ExigenciaRestauravel {
  const exigencias = [...chaves].flatMap((chave) => declaracoes.get(chave)?.exigencia ?? []);
  return { restauracao: { exigencias, regras }, voltaForaDoGrupo: false };
}

function regrasDoDocumento(regra: Regra, chave: string, repeticao?: string): Regra[] {
  const grupo = regra.grupoDoFormularioParaRepeticao ?? repeticao;
  if (regra.forma === 'DOCUMENTO' && regra.exigenciaChave === chave)
    return [
      grupo === undefined || regra.grupoDoFormularioParaRepeticao !== undefined
        ? regra
        : { ...regra, grupoDoFormularioParaRepeticao: grupo },
    ];
  return (regra.itens ?? []).flatMap((item) => regrasDoDocumento(item, chave, grupo));
}
