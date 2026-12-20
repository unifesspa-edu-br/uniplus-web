import { segmentosDoPonteiro } from '../../wizard/documento/ponteiro/segmentos-do-ponteiro';
import {
  campoDaRecusa,
  type CampoDoPreenchimento,
} from '../../wizard/shared/preenchimento-das-vagas/campo-da-recusa-do-preenchimento';

export function campoDoPonteiroDoPreenchimento(ponteiro: string): CampoDoPreenchimento | null {
  const leitura = segmentosDoPonteiro(ponteiro);
  if (!leitura.lido || leitura.segmentos[0] !== 'preenchimentoDasVagas') return null;
  const campo = leitura.segmentos
    .slice(1)
    .reduce(
      (texto, parte) =>
        texto + (/^(0|[1-9]\d*)$/.test(parte) ? `[${parte}]` : `${texto ? '.' : ''}${parte}`),
      '',
    );
  return campoDaRecusa(campo);
}

export function grupoDaRecusaDoPreenchimento(
  campo: string,
): 'ocupacao' | 'quadro' | 'momento' | 'geral' | null {
  if (!/^\/preenchimentoDasVagas(?:\/|$)/.test(campo)) return null;
  const destino = campoDoPonteiroDoPreenchimento(campo);
  if (destino && typeof destino === 'object')
    return destino.linha === 'ordem' ? 'ocupacao' : 'quadro';
  if (destino === 'ocupacao' || destino === 'ordem') return 'ocupacao';
  if (destino === 'regra-do-quadro' || destino === 'quadro') return 'quadro';
  return destino === 'momento' ? 'momento' : 'geral';
}
