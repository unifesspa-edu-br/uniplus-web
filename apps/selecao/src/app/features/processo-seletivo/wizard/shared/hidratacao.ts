import { FundamentoIsencao, OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import type { FundamentoIsencaoCodigo, ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

import type {
  FormularioDeInscricao,
  OrigemCandidatosSelecionada,
  RegrasDaClassificacao,
  WizardDraft,
} from '../processo-seletivo.models';
import { formulariosDoServidor } from '../passos/formulario/formularios-do-rascunho';
import { exigenciasDe } from './exigencias/leitura-das-exigencias';
import { comoTexto } from './hidratacao/campos-lidos';
import {
  atendimentoDe,
  fadaDe,
  classificacaoDe,
  desempateDe,
} from './hidratacao/hidratacao-da-classificacao';
import { provaPresencialDe } from './hidratacao/hidratacao-da-prova-presencial';
import { cronogramaDe } from './hidratacao/hidratacao-do-cronograma';
import { distribuicoesDe, preenchimentoDe } from './hidratacao/hidratacao-das-vagas';
import { formatarValorEmReais } from './valor-em-reais';

export { desempateDe } from './hidratacao/hidratacao-da-classificacao';
export { etapasDe } from './hidratacao/hidratacao-do-cronograma';
export {
  classificarDocumentos,
  descreverDocumento,
  TIPO_DE_MIDIA_DO_EDITAL,
  uploadItemDe,
  type ReadbackDocumentos,
} from './hidratacao/documentos-do-edital';

/**
 * Projeta o `ProcessoSeletivoDto` (fonte durável) sobre o rascunho editável. Toda dimensão que o
 * wizard grava precisa ser lida de volta aqui: o que não for mapeado é reescrito em branco na
 * gravação seguinte, porque os comandos substituem a coleção inteira.
 */
export function hidratarDraft(draft: WizardDraft, dto: ProcessoSeletivoDto): WizardDraft {
  return {
    ...draft,
    tipoProcesso: tipoProcessoDe(dto),
    pagamento: pagamentoDe(dto),
    provaPresencial: provaPresencialDe(dto),
    ...ofertaDe(dto),
    cronograma: cronogramaDe(dto),
    ...regrasDaClassificacaoDe(dto),
    atendimento: atendimentoDe(dto),
    documentos: exigenciasDe(dto),
    formulario: formularioDe(dto),
    identificacao: identificacaoDe(draft.identificacao, dto),
  };
}

function ofertaDe(dto: ProcessoSeletivoDto): Pick<WizardDraft, 'opcoesDeCurso' | 'vagas'> {
  return {
    opcoesDeCurso: {
      numero: comoTexto(dto.opcoesDeCurso?.numero),
      indicaCursoDaListaDeEspera: dto.opcoesDeCurso?.indicaCursoDaListaDeEspera ?? false,
    },
    vagas: { ofertas: distribuicoesDe(dto), preenchimento: preenchimentoDe(dto) },
  };
}

function regrasDaClassificacaoDe(dto: ProcessoSeletivoDto): RegrasDaClassificacao {
  return {
    classificacao: classificacaoDe(dto),
    fada: fadaDe(dto),
    desempate: desempateDe(dto),
  };
}

function tipoProcessoDe(dto: ProcessoSeletivoDto): WizardDraft['tipoProcesso'] {
  return {
    selected: dto.tipoProcesso.origemId,
    rotulo: dto.tipoProcesso.nome,
    codigo: dto.tipoProcesso.codigo,
  };
}

function identificacaoDe(
  identificacao: WizardDraft['identificacao'],
  dto: ProcessoSeletivoDto,
): WizardDraft['identificacao'] {
  return {
    ...identificacao,
    nome: dto.nome,
    identificadorLegivel: dto.identificadorLegivel ?? '',
    unidadeAdministradoraId: dto.unidadeAdministradora.origemId,
    origemCandidatos: decodificarOrigemCandidatos(dto.origemCandidatos.codigo),
    localidade: dto.localidade,
  };
}

/**
 * Os formulários do processo, cada um pelo seu código (conteúdo pelo mesmo mapeamento da gravação,
 * fase em que é respondido, obrigatoriedade e consequência da falta de envio), a política que ancora a apuração de idade e as regras de derivação. As fases
 * voltam como CÓDIGO: o id não sobrevive a uma gravação de cronograma que remova e reacrescente
 * a fase.
 */
function formularioDe(dto: ProcessoSeletivoDto): FormularioDeInscricao {
  return {
    ...formulariosDoServidor({
      formularios: dto.formularios ?? [],
      cronogramaFases: dto.cronogramaFases ?? [],
    }),
    referenciaTemporal: referenciaTemporalDe(dto),
    derivacao: (dto.regrasDerivacao ?? []).map((config) => ({
      codigoDado: config.codigoDado,
      regras: config.regras,
    })),
  };
}

function referenciaTemporalDe(
  dto: ProcessoSeletivoDto,
): FormularioDeInscricao['referenciaTemporal'] {
  const referencia = dto.referenciaTemporalDados;
  return {
    tipo: referencia?.tipo.codigo ?? '',
    data: referencia?.data ?? '',
    faseCodigo: codigoDaFaseDe(dto, referencia?.faseId),
  };
}

function codigoDaFaseDe(dto: ProcessoSeletivoDto, faseId: string | null | undefined): string {
  if (faseId === null || faseId === undefined) return '';
  return (dto.cronogramaFases ?? []).find((fase) => fase.id === faseId)?.codigo ?? '';
}

/**
 * Projeta a taxa gravada. Ausente é "ainda não declarado", diferente de declarar que não cobra, e
 * vira `cobra: null` para o passo continuar exigindo a declaração. O valor volta como texto, com a
 * vírgula decimal que o operador digita.
 */
function pagamentoDe(dto: ProcessoSeletivoDto): WizardDraft['pagamento'] {
  const config = dto.configuracaoTaxaInscricao;
  if (config === null || config === undefined) {
    return { cobra: null, valor: '', fundamentos: [] };
  }

  return {
    cobra: config.cobra,
    valor: valorGravadoComoTexto(config.valor),
    fundamentos: fundamentosDe(config.fundamentos),
  };
}

function fundamentosDe(
  fundamentos: NonNullable<ProcessoSeletivoDto['configuracaoTaxaInscricao']>['fundamentos'],
): FundamentoIsencaoCodigo[] {
  return fundamentos
    .map(({ codigo }) => Object.values(FundamentoIsencao).find((valor) => String(valor) === codigo))
    .filter((valor): valor is FundamentoIsencaoCodigo => valor !== undefined);
}

/** O valor gravado chega como número do JSON, não como a escrita do operador. */
function valorGravadoComoTexto(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '';
  return Number.isFinite(valor) ? formatarValorEmReais(valor) : '';
}

export function decodificarOrigemCandidatos(valor: string): OrigemCandidatosSelecionada {
  if (valor === OrigemCandidatosCodigo.INSCRICAO_PROPRIA) {
    return OrigemCandidatosCodigo.INSCRICAO_PROPRIA;
  }
  if (valor === OrigemCandidatosCodigo.IMPORTACAO_EXTERNA) {
    return OrigemCandidatosCodigo.IMPORTACAO_EXTERNA;
  }
  return '';
}
