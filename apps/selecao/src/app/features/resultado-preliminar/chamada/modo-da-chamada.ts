import type {
  ChamadaDoResultado,
  ConferenciaDoResultadoPreliminar,
} from '@uniplus/shared-data/selecao';

import type { ModoDaChamada } from '../../processo-seletivo/publicacoes/modo-da-publicacao';
import type { PoliticaParaConfirmar } from '../../processo-seletivo/publicacoes/previstos-do-edital';

/** O que o formulário publica; `null` enquanto a conferência não traz a lista ou a política. */
export function modoDaChamada(
  chamada: ChamadaDoResultado,
  conferencia: ConferenciaDoResultadoPreliminar,
  politica: PoliticaParaConfirmar | null,
): ModoDaChamada | null {
  const { lista } = conferencia;
  return lista && politica ? { tipo: 'chamada', chamada, conferencia, lista, politica } : null;
}
