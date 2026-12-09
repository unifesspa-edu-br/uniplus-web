import {
  SituacaoDoModeloDeDocumentoCodigo,
  type ArquivoDoModeloDto,
  type ModeloDeDocumentoDto,
} from '@uniplus/shared-data/configuracao';
import { faseDaSituacaoDoArquivo } from '@uniplus/shared-core/http';
import { rotuloDosFormatos } from '@uniplus/shared-ui/components';

export const FORMATOS_DO_MODELO = ['PDF', 'DOCX', 'XLSX', 'ODT', 'ODS'] as const;
export const TAMANHO_MAXIMO_DO_MODELO_MB = 10;
export const EXTENSOES_DO_MODELO = FORMATOS_DO_MODELO.map(
  (formato) => `.${formato.toLowerCase()}`,
).join(',');
export const ROTULO_DOS_FORMATOS = rotuloDosFormatos(EXTENSOES_DO_MODELO);
export const REGRAS_DO_ARQUIVO_DO_MODELO = {
  tamanhoMaximoMb: TAMANHO_MAXIMO_DO_MODELO_MB,
  extensoesAceitas: EXTENSOES_DO_MODELO,
  tiposMimeAceitos: [],
  soPelaExtensao: true,
} as const;
export type FormatoDoModelo = (typeof FORMATOS_DO_MODELO)[number];
export const ORIENTACAO_RETIRAR_ULTIMO =
  'Para retirar este arquivo, acrescente antes um arquivo de outro formato ou inative o modelo.';
export const ORIENTACAO_TROCAR_UNICO =
  'Cadastre um modelo novo com o arquivo novo e ative-o; o modelo anterior é inativado sozinho.';
export const ORIENTACAO_ACRESCENTAR_ATIVO =
  'O link aparece na página pública quando a cópia do arquivo termina.';
export const ORIENTACAO_TIPO_BLOQUEADO =
  'Este modelo está ativo. Para alterar o tipo de documento, inative o modelo primeiro.';

export const ORIENTACAO_ATIVAR =
  'Foi solicitada a ativação de um modelo sem nenhum arquivo confirmado. Envie e confirme ao menos um arquivo e ative o modelo de novo.';
export const ORIENTACAO_UM_POR_FORMATO = 'Envie um arquivo por formato.';
export const ORIENTACAO_TROCAR_FORMATO =
  'Para trocar um formato, retire o arquivo atual e envie outro neste modelo.';

export function podeAtivar(modelo: ModeloDeDocumentoDto): boolean {
  return arquivosConfirmados(modelo).length > 0;
}

export function arquivosParaMostrar(modelo: ModeloDeDocumentoDto): readonly ArquivoDoModeloDto[] {
  return modelo.arquivos.filter(
    (arquivo) => faseDaSituacaoDoArquivo(arquivo.situacao.codigo) !== null,
  );
}

export function arquivosConfirmados(modelo: ModeloDeDocumentoDto): readonly ArquivoDoModeloDto[] {
  return modelo.arquivos.filter(
    (arquivo) => faseDaSituacaoDoArquivo(arquivo.situacao.codigo) === 'confirmado',
  );
}

export function haArquivoEmVerificacao(modelo: ModeloDeDocumentoDto | null): boolean {
  return (
    modelo?.arquivos.some(
      (arquivo) => faseDaSituacaoDoArquivo(arquivo.situacao.codigo) === 'verificando',
    ) ?? false
  );
}

export function estaAtivo(modelo: ModeloDeDocumentoDto): boolean {
  return modelo.situacao.codigo === SituacaoDoModeloDeDocumentoCodigo.ATIVO;
}

export function podeRetirarArquivo(modelo: ModeloDeDocumentoDto): boolean {
  return !estaAtivo(modelo) || arquivosConfirmados(modelo).length > 1;
}
