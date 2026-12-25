import type { AnexoDoEditalDto, OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import type { EstadoDoEnvio, FaseUpload } from '@uniplus/shared-data/envio-de-documentos';

export type { FaseUpload };

/**
 * Origem dos candidatos no rascunho: `''` é "ainda não escolhida". `OrigemCandidatosCodigo.nenhuma`
 * existe no contrato, mas a criação a recusa, então não é oferecida.
 */
export type OrigemCandidatosSelecionada =
  | ''
  | OrigemCandidatosCodigo.INSCRICAO_PROPRIA
  | OrigemCandidatosCodigo.IMPORTACAO_EXTERNA;

export interface UploadItem extends EstadoDoEnvio {
  id: string;
  name: string;
  /** O contrato do documento do edital aceita somente PDF. */
  extension: 'pdf';
}

/**
 * Um anexo do edital no rascunho da publicação. Segue as fases do documento do edital, e só o
 * confirmado entra na publicação, porque é imutável e é o que o edital atesta.
 */
export interface AnexoDoEdital extends Omit<UploadItem, 'extension' | 'name'> {
  /** O arquivo como o operador o escolheu; identifica o anexo na lista de envio. */
  nomeArquivo: string;
  /** O nome com que a pessoa recebe o anexo no download, editável até publicar. */
  nome: string;
  noServidor?: Pick<AnexoDoEditalDto, 'nome' | 'formato' | 'situacao'>;
  envioEmAberto?: boolean;
  retirando?: boolean;
}

/**
 * Snapshot da cidade escolhida no seletor da Geo. Os três campos viajam juntos porque o backend
 * valida a coerência do trio; `nome` e `uf` são cache de exibição e não entram em cálculo de prazo.
 */
export interface LocalidadeSelecionada {
  readonly codigoIbge: string;
  readonly nome: string;
  readonly uf: string;
}
