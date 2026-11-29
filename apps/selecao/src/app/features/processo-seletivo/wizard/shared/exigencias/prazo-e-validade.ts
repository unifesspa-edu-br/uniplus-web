import {
  EscolhaDoPrazoDeEmissaoCodigo,
  EscolhaDaValidadeCodigo,
  UnidadeDoPrazoDeEmissaoCodigo,
  TipoDaDataDeReferenciaCodigo,
  EfeitoNaAnaliseDoDocumentoCodigo,
  type DocumentoExigidoDto,
  type ItemDocumentoExigidoInput,
} from '@uniplus/shared-data/selecao';
import { codigoExigidoDoContrato } from '@uniplus/shared-data/utils';
type RequisitosDto = DocumentoExigidoDto['requisitos'];
type RequisitosInput = NonNullable<ItemDocumentoExigidoInput['requisitos']>;
type PrazoDeEmissaoDto = RequisitosDto['prazoDeEmissao'];
type ValidadeDoDocumentoDto = RequisitosDto['validade'];
type DataDeReferenciaDoDocumentoDto = NonNullable<PrazoDeEmissaoDto>['referencia'];
type DataDeReferenciaDoDocumentoInput = NonNullable<
  NonNullable<RequisitosInput['prazoDeEmissao']>['referencia']
>;
import type { CriteriosDoComprovante, ReferenciaDoDocumento } from '../../processo-seletivo.models';

function lerReferencia(
  referencia: DataDeReferenciaDoDocumentoDto | null,
  codigos: ReadonlyMap<string, string>,
): ReferenciaDoDocumento | null {
  if (referencia === null) return null;
  const faseId = referencia.faseId;
  return {
    tipo: referencia.tipo?.codigo ?? null,
    data: referencia.data,
    faseCodigo: faseId === null ? null : (codigos.get(faseId) ?? null),
    faseIdLido: faseId !== null && !codigos.has(faseId) ? faseId : null,
  };
}

function lerPrazo(
  prazo: PrazoDeEmissaoDto | null | undefined,
  codigos: ReadonlyMap<string, string>,
) {
  if (prazo == null) return null;
  return {
    escolha: prazo.escolha.codigo,
    valor: prazo.valor,
    unidade: prazo.unidade?.codigo ?? null,
    referencia: lerReferencia(prazo.referencia, codigos),
    efeitoForaDoPrazo: prazo.efeitoForaDoPrazo?.codigo ?? null,
  };
}

function lerValidade(
  validade: ValidadeDoDocumentoDto | null | undefined,
  codigos: ReadonlyMap<string, string>,
) {
  if (validade == null) return null;
  return {
    escolha: validade.escolha.codigo,
    referencia: lerReferencia(validade.referencia, codigos),
    efeitoDoVencimento: validade.efeitoDoVencimento?.codigo ?? null,
  };
}

export function lerPrazoEValidade(
  requisitos: Pick<RequisitosDto, 'prazoDeEmissao' | 'validade'>,
  codigos: ReadonlyMap<string, string>,
): Pick<CriteriosDoComprovante, 'prazoDeEmissao' | 'validade'> {
  return {
    prazoDeEmissao: lerPrazo(requisitos.prazoDeEmissao, codigos),
    validade: lerValidade(requisitos.validade, codigos),
  };
}

/**
 * O tipo é obrigatório no pedido. A gravação confere antes (`referenciaSemTipo`) e não monta o
 * pedido de quem o deixou em branco; chegar aqui sem ele é erro de quem chamou, nunca valor a inventar.
 */
function tipoDaReferencia(codigo: string | null) {
  if (codigo === null) throw new Error('A data de referência sem tipo não vira pedido.');
  return codigoExigidoDoContrato(
    TipoDaDataDeReferenciaCodigo,
    codigo,
    'tipo da data de referência',
  );
}

/** Campo opcional do contrato: em branco segue em branco (nulo); preenchido tem de ser código conhecido. */
function codigoOpcionalDoContrato<E extends Record<string, string>>(
  contrato: E,
  codigo: string | null,
  oQue: string,
) {
  return codigo === null ? null : codigoExigidoDoContrato(contrato, codigo, oQue);
}
const escolhaDoPrazo = (codigo: string) =>
  codigoExigidoDoContrato(EscolhaDoPrazoDeEmissaoCodigo, codigo, 'escolha do prazo de emissão');
const escolhaDaValidade = (codigo: string) =>
  codigoExigidoDoContrato(EscolhaDaValidadeCodigo, codigo, 'escolha da validade');
const unidadeDoPrazo = (codigo: string | null) =>
  codigoOpcionalDoContrato(UnidadeDoPrazoDeEmissaoCodigo, codigo, 'unidade do prazo de emissão');
const efeitoForaDoPrazo = (codigo: string | null) =>
  codigoOpcionalDoContrato(EfeitoNaAnaliseDoDocumentoCodigo, codigo, 'efeito fora do prazo');

function referenciaParaEnvio(
  referencia: ReferenciaDoDocumento | null,
  fases: ReadonlyMap<string, string>,
): DataDeReferenciaDoDocumentoInput | null {
  if (referencia === null) return null;
  const faseId =
    referencia.faseCodigo === null
      ? (referencia.faseIdLido ?? null)
      : (fases.get(referencia.faseCodigo) ?? null);
  return {
    tipo: tipoDaReferencia(referencia.tipo),
    data: referencia.data,
    faseId,
  };
}

function prazoParaEnvio(
  prazo: NonNullable<CriteriosDoComprovante['prazoDeEmissao']>,
  fases: ReadonlyMap<string, string>,
) {
  return {
    ...prazo,
    escolha: escolhaDoPrazo(prazo.escolha),
    unidade: unidadeDoPrazo(prazo.unidade),
    efeitoForaDoPrazo: efeitoForaDoPrazo(prazo.efeitoForaDoPrazo),
    referencia: referenciaParaEnvio(prazo.referencia, fases),
  };
}

function validadeParaEnvio(
  validade: NonNullable<CriteriosDoComprovante['validade']>,
  fases: ReadonlyMap<string, string>,
) {
  return {
    ...validade,
    escolha: escolhaDaValidade(validade.escolha),
    efeitoDoVencimento: codigoOpcionalDoContrato(
      EfeitoNaAnaliseDoDocumentoCodigo,
      validade.efeitoDoVencimento,
      'efeito do vencimento',
    ),
    referencia: referenciaParaEnvio(validade.referencia, fases),
  };
}

export function prazoEValidadeParaEnvio(
  criterios: CriteriosDoComprovante,
  fases: ReadonlyMap<string, string>,
): Pick<RequisitosInput, 'prazoDeEmissao' | 'validade'> {
  const { prazoDeEmissao, validade } = criterios;
  return {
    prazoDeEmissao: prazoDeEmissao === null ? null : prazoParaEnvio(prazoDeEmissao, fases),
    validade: validade === null ? null : validadeParaEnvio(validade, fases),
  };
}
