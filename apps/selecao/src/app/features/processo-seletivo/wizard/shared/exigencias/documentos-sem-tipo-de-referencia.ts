import type { ReferenciaDoDocumento, ExigenciasDoRascunho } from '../../processo-seletivo.models';
import { exigenciasLocalizadas } from './consulta-das-exigencias';
import type { RecusaDaExigencia } from './gravacao-das-exigencias-documentais.service';

export const MENSAGEM_REFERENCIA_SEM_TIPO = 'Escolha a data de referência.';
const CODIGO_OBRIGATORIO = 'uniplus.validacao.obrigatorio';

function semTipo(referencia: ReferenciaDoDocumento | null | undefined): boolean {
  return referencia != null && referencia.tipo === null;
}

function recusa(
  identificadorDaRegra: string,
  criterio: 'prazoDeEmissao' | 'validade',
): RecusaDaExigencia {
  return {
    identificadorDaRegra,
    campo: `documento.requisitos.${criterio}.referencia.tipo`,
    codigo: CODIGO_OBRIGATORIO,
    mensagem: MENSAGEM_REFERENCIA_SEM_TIPO,
  };
}

/**
 * A data de referência do prazo ou da validade que a pessoa abriu e deixou sem tipo. O tipo é
 * obrigatório no pedido: não há o que enviar, e cada recusa aponta o campo para a tela dizer o que falta.
 */
export function recusasDaReferenciaSemTipo(
  exigencias: ExigenciasDoRascunho,
): readonly RecusaDaExigencia[] {
  return exigenciasLocalizadas(exigencias).flatMap(({ identificadorNoRascunho, documento }) => [
    ...(semTipo(documento.prazoDeEmissao?.referencia)
      ? [recusa(identificadorNoRascunho, 'prazoDeEmissao')]
      : []),
    ...(semTipo(documento.validade?.referencia)
      ? [recusa(identificadorNoRascunho, 'validade')]
      : []),
  ]);
}
