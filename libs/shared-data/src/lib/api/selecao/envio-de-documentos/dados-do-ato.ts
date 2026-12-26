import { TAMANHO_MAXIMO_DO_ANEXO_MB } from './regras-dos-anexos';

/** O teto do documento principal é o mesmo dos anexos. */
export const TAMANHO_MAXIMO_DO_DOCUMENTO_PRINCIPAL_MB = TAMANHO_MAXIMO_DO_ANEXO_MB;

export const TAMANHO_MAXIMO_DO_NUMERO_DO_ATO = 60;
export const TAMANHO_MAXIMO_DO_ASSINANTE_DO_ATO = 200;

/** O que se declara de qualquer ato, além dos arquivos. */
export interface DadosComunsDoAto {
  readonly numero: string;
  readonly dataDoAto: string;
  readonly assinante: string;
}

/** Um anexo já confirmado, com o nome com que a pessoa o recebe no download. */
export interface AnexoConfirmado {
  readonly documentoAPublicarId: string;
  readonly nome: string;
}

/** Lista de anexos vazia vai ausente: é assim que o servidor a trata. */
function anexosDoCorpo(anexos: readonly AnexoConfirmado[]) {
  if (anexos.length === 0) return {};
  return {
    anexos: anexos.map((anexo) => ({
      documentoId: anexo.documentoAPublicarId,
      nome: anexo.nome.trim(),
    })),
  };
}

/** A parte do corpo que todo ato publicado leva; número em branco vai ausente. */
export function corpoComumDoAto(
  dados: DadosComunsDoAto,
  documentoPrincipalId: string,
  anexos: readonly AnexoConfirmado[],
) {
  const numero = dados.numero.trim();
  return {
    numero: numero === '' ? null : numero,
    dataDoAto: dados.dataDoAto,
    assinante: dados.assinante.trim(),
    documentoPrincipalId,
    ...anexosDoCorpo(anexos),
  };
}
