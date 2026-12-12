import type { DadoRevelavel } from '@uniplus/shared-utils';

import type { CodigoDoFormato } from '../codigos-do-contrato';
import type {
  ApresentacaoDaPagina,
  ApresentacaoDoCampo,
} from '../editor-de-formulario/modelo/tipos';
import type {
  DataDeReferenciaDoDado,
  OcorrenciasDoGrupoDasRegras,
  RegrasDoFormulario,
  ValorJson,
} from './interpretador/regras-do-formulario';

/**
 * O formulário que o candidato vê, como a API o publica no formulário apresentado: a apresentação de
 * cada seção, campo, grupo e termo, mais as regras que o interpretador avalia. Espelha o contrato; quem
 * hospeda passa o tipo gerado do OpenAPI.
 */
export interface ValorSelecionavel {
  readonly codigo: string;
  /** O nome da opção. */
  readonly descricao?: string | null;
  readonly ordem: number;
  /** O que o candidato precisa saber sobre a opção, mostrado abaixo dela. */
  readonly orientacao?: string | null;
}

export interface CampoApresentado {
  readonly dadoCodigo: string;
  readonly ordem: number;
  readonly apresentacao: ApresentacaoDoCampo<ValorDeEnumDaResposta>;
  readonly formato?: ValorDeEnumDaResposta<CodigoDoFormato> | null;
  readonly valoresSelecionaveis?: readonly ValorSelecionavel[] | null;
  readonly ajudaDaOpcaoSim?: string | null;
  readonly quantidadeMinimaDeEscolhas?: number | null;
  readonly quantidadeMaximaDeEscolhas?: number | null;
}

export interface GrupoApresentado {
  readonly codigo: string;
  readonly ordem: number;
  readonly rotulo: string;
  readonly ocorrencias: OcorrenciasDoGrupoDasRegras;
  readonly subitens: readonly CampoApresentado[];
}

/**
 * Um valor de enum como a API o devolve na resposta: o código, que a lógica lê, e o rótulo, que a
 * tela mostra. O rótulo falta nas seções que o formulário monta a partir das regras, sem resposta
 * da API por trás.
 */
export interface ValorDeEnumDaResposta<C extends string = string> {
  readonly codigo: C;
  readonly rotulo?: string;
}

export interface PaginaApresentada {
  readonly codigo: string;
  /** O código com que a seção aparece nas regras; nulo nos blocos do sistema, que não têm regra. */
  readonly codigoNasRegras?: string | null;
  readonly ordem: number;
  /** `SECAO` ou `BLOCO`. */
  readonly tipo: ValorDeEnumDaResposta;
  readonly bloco?: ValorDeEnumDaResposta | null;
  readonly apresentacao: ApresentacaoDaPagina;
}

export interface ConteudoDoTermo {
  readonly nome: string;
  readonly texto: string;
  readonly baseLegal: string;
}

export interface TermoApresentado {
  readonly codigo: string;
  readonly codigoNasRegras: string;
  readonly ordem: number;
  readonly conteudo: ConteudoDoTermo;
}

/**
 * Um dado que o formulário cita sem perguntar: respondido em outro formulário — com a apresentação de
 * lá —, ou calculado pelo sistema a partir de outros dados, que `calculadoDe` lista.
 */
export interface PressupostoDoFormulario {
  readonly dadoCodigo: string;
  readonly rotulo?: string | null;
  readonly tipoDeCampo?: ValorDeEnumDaResposta | null;
  readonly formato?: ValorDeEnumDaResposta<CodigoDoFormato> | null;
  readonly valoresSelecionaveis?: readonly ValorSelecionavel[] | null;
  readonly calculadoDe?: readonly string[] | null;
}

/** O que o formulário pergunta: os dados soltos e os grupos de ocorrências. */
export interface ColetaDoFormulario {
  readonly itens: readonly CampoApresentado[];
  readonly grupos: readonly GrupoApresentado[];
}

export interface PressupostosDoFormulario {
  readonly datasDeReferenciaDosDados?: readonly DataDeReferenciaDoDado[];
  /** Os dados citados que o formulário não pergunta; a simulação os informa à parte. */
  readonly dados: readonly PressupostoDoFormulario[];
}

export interface FormularioDoCandidato {
  readonly titulo?: string | null;
  readonly paginas: readonly PaginaApresentada[];
  readonly termos: readonly TermoApresentado[];
  readonly coleta: ColetaDoFormulario;
  readonly regras: RegrasDoFormulario;
  readonly pressupostos: PressupostosDoFormulario;
}

/**
 * O envelope em que o processo entrega o formulário; aqui, só o que o formulário do candidato lê dele.
 */
export interface FormularioNoProcesso {
  /** O código do formulário no processo; os documentos da avaliação o citam por ele. Nulo fora de um processo. */
  readonly codigo?: string | null;
  /** A fase do cronograma que o formulário responde; nula fora de um processo, como no simulador. */
  readonly faseId?: string | null;
  /**
   * As respostas de que a avaliação da API depende, só pelos códigos (ADR-0143): os dados — o subitem
   * de grupo como `GRUPO.DADO` — e os grupos cujas ocorrências contam.
   */
  readonly dependenciasDaAvaliacao?: DependenciasDaAvaliacao | null;
  /**
   * As respostas do Fator de Atenuação, só pelos códigos, com a mesma forma das dependências da
   * avaliação: o dado do pedido e os campos que o completam. Nulo no formulário que não o tem; vazio
   * quando o processo não tem Fator.
   */
  readonly dependenciasDoFator?: DependenciasDaAvaliacao | null;
}

export interface DependenciasDaAvaliacao {
  readonly dados: readonly string[];
  readonly grupos: readonly string[];
}

/** Uma resposta que o candidato não altera, como o CPF da conta: o valor e como ele aparece. */
export interface RespostaFixa {
  readonly valor: ValorJson;
  readonly exibicao: string;
  /** O dado sensível que o titular revela para conferir; presente, aparece no lugar da exibição. */
  readonly revelavel?: DadoRevelavel;
}

/**
 * Um passo que quem hospeda o formulário preenche antes das seções, como a escolha do curso na
 * inscrição. O formulário o mostra no indicador de passos e no título; o conteúdo é de quem hospeda.
 */
export interface PassoPrefixado {
  readonly chave: string;
  readonly titulo: string;
  readonly descricao?: string | null;
  readonly concluido?: boolean;
  readonly comErro?: boolean;
  /** O que a Revisão mostra do passo, com a volta a ele; sem linhas, a Revisão não o cita. */
  readonly resumo?: readonly { readonly rotulo: string; readonly valor: string }[];
}

/**
 * Uma recusa do servidor ligada a uma parte do formulário. O campo é o código do dado, do grupo ou o
 * código do termo nas regras; dentro de um grupo, `grupo.ocorrência` ou `grupo.ocorrência.dado`.
 */
export type DestinoDaRecusa =
  | {
      readonly tipo: 'campo-da-ocorrencia';
      readonly grupo: string;
      readonly identificador: string;
      readonly dado: string;
    }
  | { readonly tipo: 'ocorrencia'; readonly grupo: string; readonly identificador: string }
  | { readonly tipo: 'grupo'; readonly grupo: string }
  | { readonly tipo: 'campo' }
  | { readonly tipo: 'sem-localizacao' };

export interface ErroDoServidor {
  readonly campo: string;
  readonly mensagem: string;
  readonly destino: DestinoDaRecusa;
}

/** O campo pertence à parte de código dado: é ela, ou está dentro dela, como `grupo.ocorrência.dado`. */
export function campoEm(campo: string, codigo: string): boolean {
  return campo === codigo || campo.startsWith(`${codigo}.`) || campoIndexado(campo, codigo);
}

export function campoIndexado(campo: string, codigo: string): boolean {
  return campo.startsWith(`${codigo}[`) && /^\d+\]$/.test(campo.slice(codigo.length + 1));
}

/** O campo do erro pertence à parte de código dado: é ela, ou está dentro dela. */
export function erroEm(erro: ErroDoServidor, codigo: string): boolean {
  return campoEm(erro.campo, codigo);
}

/** O que a localização lê do formulário: só os nomes, que não dependem de como o contrato traz os enums. */
export interface FormularioComRotulos {
  readonly coleta: {
    readonly itens: readonly {
      readonly dadoCodigo: string;
      readonly apresentacao: { readonly rotulo: string };
    }[];
    readonly grupos: readonly { readonly codigo: string; readonly rotulo: string }[];
  };
  readonly termos: readonly {
    readonly codigoNasRegras: string;
    readonly conteudo: { readonly nome: string };
  }[];
}

/**
 * O rótulo com que a tela chama o campo da recusa, ou `null` quando o formulário não o tem: o dado, o
 * grupo — ele ou algo de dentro dele — ou o termo, que a recusa cita pelo código nas regras.
 */
export function localizarCampo(formulario: FormularioComRotulos, campo: string): string | null {
  const { itens, grupos } = formulario.coleta;
  return (
    itens.find(
      (item) =>
        campo === item.dadoCodigo ||
        campoIndexado(campo, item.dadoCodigo) ||
        campo === `${item.dadoCodigo}.bairro` ||
        campo === `${item.dadoCodigo}.logradouro`,
    )?.apresentacao.rotulo ??
    grupos.find((grupo) => campoEm(campo, grupo.codigo))?.rotulo ??
    formulario.termos.find((termo) => termo.codigoNasRegras === campo)?.conteudo.nome ??
    null
  );
}

/** As mensagens dos erros cujo campo é exatamente este, numa frase só; nula quando não há. */
export function mensagemDosErros(erros: readonly ErroDoServidor[], campo: string): string | null {
  const mensagens = erros
    .filter((e) => e.campo === campo || campoIndexado(e.campo, campo))
    .map((e) => e.mensagem);
  return mensagens.length === 0 ? null : mensagens.join(' ');
}

export const BLOCO_MODALIDADES_CALCULADAS = 'MODALIDADES_CALCULADAS';
export const BLOCO_COMPROVACAO_DOCUMENTAL = 'COMPROVACAO_DOCUMENTAL';
export const BLOCO_REVISAO_E_ACEITE = 'REVISAO_E_ACEITE';
