import type {
  AlternativaDeCondicoesDto,
  AlternativaDeCondicoesInput,
  CondicaoDeHomologacaoDto,
  CondicaoDeHomologacaoInput,
  RegraDeHomologacaoDto,
  RegraDeHomologacaoInput,
  TipoDeCondicaoDeHomologacaoCodigo,
} from '@uniplus/shared-data/selecao';
import { OPERADOR_ALGUM_DE, OPERADOR_IGUAL } from '../fixtures/valor-do-enum';

type CondicaoDaResposta = NonNullable<CondicaoDeHomologacaoDto['enquadramento']>[number][number];
type CondicaoDoPedido = NonNullable<CondicaoDeHomologacaoInput['enquadramento']>[number][number];

const ROTULOS_DOS_OPERADORES: Readonly<Record<string, string>> = {
  [OPERADOR_IGUAL.codigo]: OPERADOR_IGUAL.rotulo,
  [OPERADOR_ALGUM_DE.codigo]: OPERADOR_ALGUM_DE.rotulo,
};

function exigir<T>(valor: T | null | undefined, campo: string): T {
  if (valor === null || valor === undefined) {
    throw new Error(`O servidor simulado recebeu a regra de homologação sem ${campo}.`);
  }
  return valor;
}

/**
 * Os tipos de condição que o contrato admite. O teste não importa o enum como valor: o pacote do
 * cliente gerado carrega código Angular, que o Playwright não executa.
 */
const TIPOS_DE_CONDICAO: Readonly<Record<`${TipoDeCondicaoDeHomologacaoCodigo}`, true>> = {
  RESULTADO_NO_RETORNO_DO_INEP: true,
};

function tipoNoPedido(tipo: string): TipoDeCondicaoDeHomologacaoCodigo {
  const conhecido = Object.keys(TIPOS_DE_CONDICAO).find((t) => t === tipo) as
    | TipoDeCondicaoDeHomologacaoCodigo
    | undefined;
  return exigir(conhecido, `o tipo de condição conhecido (recebeu ${tipo})`);
}

function condicaoNoPedido(condicao: CondicaoDaResposta): CondicaoDoPedido {
  return { ...condicao, operador: condicao.operador.codigo };
}

function condicaoNaResposta(condicao: CondicaoDoPedido): CondicaoDaResposta {
  const rotulo = ROTULOS_DOS_OPERADORES[condicao.operador];
  if (rotulo === undefined) {
    throw new Error(`O servidor simulado não conhece o rótulo do operador ${condicao.operador}.`);
  }
  return { ...condicao, operador: { codigo: condicao.operador, rotulo } };
}

function homologacaoNoPedido(condicao: CondicaoDeHomologacaoDto): CondicaoDeHomologacaoInput {
  return {
    ...condicao,
    tipo: tipoNoPedido(condicao.tipo),
    enquadramento: condicao.enquadramento?.map((c) => c.map(condicaoNoPedido)) ?? null,
  };
}

function homologacaoNaResposta(condicao: CondicaoDeHomologacaoInput): CondicaoDeHomologacaoDto {
  return {
    tipo: exigir(condicao.tipo, 'o tipo da condição'),
    edicaoDoExame: exigir(condicao.edicaoDoExame, 'a edição do exame'),
    motivoDesfavoravelCodigo: condicao.motivoDesfavoravelCodigo ?? null,
    enquadramento: condicao.enquadramento?.map((c) => c.map(condicaoNaResposta)) ?? null,
  };
}

function alternativaNaResposta(
  alternativa: AlternativaDeCondicoesInput,
): AlternativaDeCondicoesDto {
  return { condicoes: (alternativa.condicoes ?? []).map(homologacaoNaResposta) };
}

/** A regra lida, no formato em que a tela a devolve ao gravar: o operador viaja só pelo código. */
export function regraNoPedido(regra: RegraDeHomologacaoDto): RegraDeHomologacaoInput {
  const alternativas = regra.alternativas.map(({ condicoes }) => ({
    condicoes: condicoes.map(homologacaoNoPedido),
  }));
  return { resultadoAtoCodigo: regra.resultadoAtoCodigo, alternativas };
}

/** A regra enviada, como o servidor a devolve na leitura seguinte. */
export function regraNaResposta(regra: RegraDeHomologacaoInput): RegraDeHomologacaoDto {
  return {
    resultadoAtoCodigo: regra.resultadoAtoCodigo ?? null,
    alternativas: (regra.alternativas ?? []).map(alternativaNaResposta),
  };
}
