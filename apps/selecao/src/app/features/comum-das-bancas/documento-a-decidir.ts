import type { DadoDeclaradoDto } from '@uniplus/shared-data/selecao';

import type { ArquivoNaBanca } from './arquivos-do-documento.component';
import type { CampoDeData } from './datas-do-documento';

/** De quem é o documento e o CPF completo dessa pessoa. */
export interface CpfDoDono {
  readonly nome: string;
  readonly cpf: string;
}

/** O que a decisão por documento precisa saber de um documento, seja qual for a consulta. */
export interface DocumentoADecidir {
  readonly itemId: string;
  readonly exigencia: string;
  readonly pessoa: { readonly id: string; readonly rotulo: string } | null;
  /** Como as mensagens citam o documento: a exigência e, quando há, a pessoa da família. */
  readonly titulo: string;
  /** A situação de entrega por escrito. */
  readonly entrega: string;
  readonly aviso?: string;
  /** Só as consultas que informam o reenvio a trazem. */
  readonly arquivoReenviado?: boolean;
  readonly semAcesso: boolean;
  readonly datasQuandoAceito: readonly CampoDeData[];
  readonly arquivos: readonly ArquivoNaBanca[];
  readonly cpfDoDono: CpfDoDono | null;
  readonly dadosComprovados: readonly DadoDeclaradoDto[];
}

export interface MotivoDaDecisao {
  readonly motivoDeDecisaoId: string;
  readonly descricao: string;
  readonly sentido: { readonly codigo: string };
}
