import {
  type ProblemDetails,
  type ProblemValidationError,
  motivoDaRecusa,
} from '@uniplus/shared-core/http';
import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import type { ErroDoServidor, SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';
import {
  type RecusaNoFormulario,
  recusasPorFormulario,
} from '../formulario/recusas-por-formulario';
import { FORA_DO_PRAZO } from './situacao-do-recurso';

export const RECUSAS_POR_VERSAO_ANTERIOR: ReadonlySet<string> = new Set([
  'uniplus.selecao.recurso.precondicao_falhou',
  'uniplus.selecao.recurso.precondicao_requerida',
  'uniplus.selecao.recurso.ja_apresentado',
  'uniplus.selecao.recurso.conflito_de_concorrencia',
]);

export interface ConteudoEnviado {
  readonly formulario: FormularioApresentadoDoProcessoDto;
  readonly simulacao: SimulacaoDoFormulario;
  readonly nomesDasDecisoes: readonly (string | null)[];
}

export interface RecusasDoRecurso {
  readonly foraDoPrazo: boolean;
  readonly doFormulario: readonly ErroDoServidor[];
  readonly dasDecisoes: readonly string[];
  readonly gerais: readonly string[];
  readonly emTexto: readonly string[];
}

const CAMPO_DAS_DECISOES = /^decisoes(?:\[(\d+)\])?$/;

export function recusasDoRecurso(
  problema: ProblemDetails,
  enviado: ConteudoEnviado,
): RecusasDoRecurso {
  const causas = problema.errors?.length ? problema.errors : [causaPrincipal(problema)];
  const outras = causas.filter((causa) => causa.code !== FORA_DO_PRAZO);
  const decisoes = outras.filter((causa) => CAMPO_DAS_DECISOES.test(causa.field ?? ''));
  const campos = outras.filter((causa) => causa.field && !CAMPO_DAS_DECISOES.test(causa.field));
  const gerais = outras.filter((causa) => !causa.field).map((causa) => causa.message);
  const dasDecisoes = decisoes.map((causa) => textoDaDecisao(causa, enviado));
  return {
    foraDoPrazo: causas.some((causa) => causa.code === FORA_DO_PRAZO),
    ...agruparRecusas(localizarCampos(campos, enviado), dasDecisoes, gerais),
  };
}

function agruparRecusas(
  localizadas: ReturnType<typeof recusasPorFormulario>,
  dasDecisoes: readonly string[],
  gerais: readonly string[],
): Omit<RecusasDoRecurso, 'foraDoPrazo'> {
  return {
    doFormulario: [...localizadas.porFormulario.values()].flat(),
    dasDecisoes,
    gerais: [...gerais, ...localizadas.gerais.map((r) => r.mensagem)],
    emTexto: [...dasDecisoes, ...localizadas.itens.map(comRotulo), ...gerais],
  };
}

function localizarCampos(campos: readonly ProblemValidationError[], enviado: ConteudoEnviado) {
  const localizadas = recusasPorFormulario(
    campos.map((c) => ({ campo: c.field ?? '', mensagem: c.message })),
    {
      formularios: [enviado.formulario],
      documentos: [],
      simulacao: enviado.simulacao,
    },
  );
  return localizadas;
}

function causaPrincipal(problema: ProblemDetails): ProblemValidationError {
  return { code: problema.code, message: motivoDaRecusa(problema) };
}

function textoDaDecisao(causa: ProblemValidationError, enviado: ConteudoEnviado): string {
  const posicao = CAMPO_DAS_DECISOES.exec(causa.field ?? '')?.[1];
  const nome = posicao === undefined ? null : enviado.nomesDasDecisoes[Number(posicao)];
  return nome ? `${nome}: ${causa.message}` : causa.message;
}

function comRotulo({ rotulo, mensagem }: RecusaNoFormulario): string {
  return rotulo ? `${rotulo}: ${mensagem}` : mensagem;
}
