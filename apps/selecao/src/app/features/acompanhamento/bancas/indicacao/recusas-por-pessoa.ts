import type { RecusaDoComando } from '@uniplus/shared-core/http';
import type { ConvocacaoDaAnaliseDto } from '@uniplus/shared-data/selecao';

import { recusasPorPosicao } from '../../../parecer-da-banca/recusas-do-ato';
import type { IndicacaoEnviada } from './envios-da-indicacao';
import { identificacaoDaPessoa } from './identificacao-da-pessoa';
import { TEXTOS_DAS_RECUSAS_DA_INDICACAO } from './textos-da-indicacao';

/** Quem a API recusou e por quê; a posição vale sobre o que foi enviado, não sobre a tela. */
function recusadas(
  recusa: RecusaDoComando | null,
  enviada: IndicacaoEnviada | null,
): readonly (readonly [ConvocacaoDaAnaliseDto, readonly string[]])[] {
  if (!recusa?.problema || enviada === null) return [];
  const porPosicao = recusasPorPosicao(
    recusa.problema,
    TEXTOS_DAS_RECUSAS_DA_INDICACAO,
    'convocacaoIds',
  );
  return [...porPosicao].flatMap(([posicao, motivos]) => {
    const pessoa = enviada.pessoas[posicao];
    return pessoa ? [[pessoa, motivos] as const] : [];
  });
}

export function motivosPorPessoa(
  recusa: RecusaDoComando | null,
  enviada: IndicacaoEnviada | null,
): readonly string[] {
  return recusadas(recusa, enviada).map(
    ([pessoa, motivos]) => `${identificacaoDaPessoa(pessoa)}: ${motivos.join(' ')}`,
  );
}

export function convocacoesRecusadas(
  recusa: RecusaDoComando | null,
  enviada: IndicacaoEnviada | null,
): readonly string[] {
  return recusadas(recusa, enviada).map(([pessoa]) => pessoa.convocacaoId);
}
