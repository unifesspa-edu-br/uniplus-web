import type {
  FormularioDaConvocacaoResumoDto,
  ItemDoPedidoDeReenvioDto,
} from '@uniplus/shared-data/selecao';
import { campoDaExigencia } from '@uniplus/shared-inscricao/formulario';

import { impedimentoDoEnvio } from './impedimento-do-envio';
import { situacaoDoEnvio } from './situacao-do-envio';

export interface RestricaoDaConvocacao {
  readonly caso: 'envio-nao-aceito';
  readonly itens: readonly string[];
  readonly motivo: string;
}

export function restricaoDaConvocacao(
  resumo: FormularioDaConvocacaoResumoDto,
): RestricaoDaConvocacao | null {
  if (resumo.aceitaEnvio !== false) return null;
  const motivo = impedimentoDoEnvio(resumo) ?? situacaoDoEnvio(resumo).texto;
  return { caso: 'envio-nao-aceito', itens: [], motivo };
}

export function enderecoDo({ documento, dado, pessoa }: ItemDoPedidoDeReenvioDto): string {
  if (documento) return campoDaExigencia(documento.exigenciaId, pessoa?.ocorrenciaId ?? null);
  const grupo = dado?.grupoCodigo;
  const codigo = dado?.codigo ?? '';
  return grupo && pessoa ? `${grupo}.${pessoa.ocorrenciaId}.${codigo}` : codigo;
}
