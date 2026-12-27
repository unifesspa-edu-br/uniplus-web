import {
  type ProblemDetails,
  type ProblemValidationError,
  motivoDaRecusa,
} from '@uniplus/shared-core/http';
import type {
  DocumentoAceitoNoRecursoDto,
  DocumentoNaoAceitoNoRecursoDto,
  FormularioApresentadoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  campoDaExigencia,
  ehCampoDeDocumento,
  type ErroDoServidor,
  type SimulacaoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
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
  readonly documentosNaoAceitos?: readonly DocumentoNaoAceitoNoRecursoDto[];
  readonly documentosAceitos?: readonly DocumentoAceitoNoRecursoDto[];
}

export interface RecusasDoRecurso {
  readonly foraDoPrazo: boolean;
  readonly doFormulario: readonly ErroDoServidor[];
  readonly dosDocumentos: readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[];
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
  const prazo = causas.filter((causa) => causa.code === FORA_DO_PRAZO);
  const recusas = distribuirRecusas(causas, enviado);
  return {
    foraDoPrazo: prazo.length > 0,
    ...recusas,
    dosDocumentos: recusasDosDocumentos(causas),
    emTexto: [...prazo.map((causa) => causa.message), ...recusas.emTexto],
  };
}

function recusasDosDocumentos(causas: readonly ProblemValidationError[]) {
  return causas
    .filter((causa) => causa.code !== FORA_DO_PRAZO && ehCampoDeDocumento(causa.field ?? ''))
    .map((causa) => ({ campo: causa.field ?? '', mensagem: causa.message }));
}

function distribuirRecusas(causas: readonly ProblemValidationError[], enviado: ConteudoEnviado) {
  const outras = causas.filter((causa) => causa.code !== FORA_DO_PRAZO);
  const decisoes = outras.filter((causa) => CAMPO_DAS_DECISOES.test(causa.field ?? ''));
  const campos = outras.filter(
    (causa) =>
      causa.field && !CAMPO_DAS_DECISOES.test(causa.field) && !ehCampoDeDocumento(causa.field),
  );
  const gerais = mensagensGerais(outras, enviado);
  const dasDecisoes = decisoes.map((causa) => textoDaDecisao(causa, enviado));
  return agruparRecusas(localizarCampos(campos, enviado), dasDecisoes, gerais);
}

function mensagensGerais(causas: readonly ProblemValidationError[], enviado: ConteudoEnviado) {
  return [
    ...causas.filter((causa) => !causa.field).map((causa) => causa.message),
    ...causas
      .filter((causa) => ehCampoDeDocumento(causa.field ?? ''))
      .map((causa) => textoDoDocumento(causa, enviado)),
  ];
}

function textoDoDocumento(causa: ProblemValidationError, enviado: ConteudoEnviado): string {
  const lista = enviado.documentosNaoAceitos ?? [];
  const documento = lista.find(
    (d) => campoDaExigencia(d.exigenciaId, d.ocorrenciaId) === causa.field,
  );
  if (documento) {
    const nome = [documento.nomeDoDocumento, documento.pessoaDaFamilia].filter(Boolean).join(' — ');
    return `${nome}: ${causa.message}`;
  }
  const nome = nomeDaExigencia(causa.field, enviado);
  return nome ? `${nome}: ${causa.message}` : causa.message;
}

function nomeDaExigencia(campo: string | undefined, enviado: ConteudoEnviado): string | undefined {
  const porExigencia = enviado.documentosNaoAceitos?.find(
    (d) => campoDaExigencia(d.exigenciaId, null) === campo,
  );
  const aceito = enviado.documentosAceitos?.find(
    (d) => campoDaExigencia(d.exigenciaId, null) === campo,
  );
  return porExigencia?.nomeDoDocumento ?? aceito?.nome;
}

function agruparRecusas(
  localizadas: ReturnType<typeof recusasPorFormulario>,
  dasDecisoes: readonly string[],
  gerais: readonly string[],
): Omit<RecusasDoRecurso, 'foraDoPrazo' | 'dosDocumentos'> {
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
