import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { chavesRepetidas } from './chaves-repetidas';
import { referenciasNaoResolvidas } from './referencias-nao-resolvidas';
import { formatoCompativel } from './formato-compativel';
import { incorporarPartes } from './partes-incorporadas';
import { partesDeixadasDeFora } from './partes-deixadas-de-fora';

export type ResultadoDaIncorporacao =
  | { readonly recusas: readonly string[] }
  | {
      readonly documento: DocumentoDaConfiguracao;
      readonly incorporado: readonly string[];
      readonly deixadoDeFora: readonly string[];
    };

export function incorporarConfiguracaoPreparada(
  base: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
): ResultadoDaIncorporacao {
  const incorporacao = incorporarPartes(base, preparada);
  const recusas = reunirRecusas(base, preparada, incorporacao.documento);
  if (recusas.length) return { recusas };
  return {
    ...incorporacao,
    deixadoDeFora: partesDeixadasDeFora(base, preparada),
  };
}

function identidadeDiferente(
  base: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
): boolean {
  const anterior = base.identificacao?.identificadorLegivel;
  const recebida = preparada.identificacao?.identificadorLegivel;
  return anterior !== undefined && recebida !== undefined && anterior !== recebida;
}

function reunirRecusas(
  base: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
  aceita: DocumentoDaConfiguracao,
): string[] {
  return [
    ...(!formatoCompativel(preparada) ? ['Formato ou versão incompatível.'] : []),
    ...(identidadeDiferente(base, preparada) ? ['O documento pertence a outro processo.'] : []),
    ...chavesRepetidas(preparada).map(() => 'O documento contém chave repetida.'),
    ...Array.from(
      { length: referenciasNaoResolvidas(base, preparada, aceita) },
      () => 'O documento contém referência não encontrada.',
    ),
  ];
}
