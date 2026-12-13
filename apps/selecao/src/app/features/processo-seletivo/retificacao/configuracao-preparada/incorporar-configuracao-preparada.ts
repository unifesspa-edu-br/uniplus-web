import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { chavesRepetidas } from './chaves-repetidas';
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
  const recusas = [
    ...(!formatoCompativel(preparada) ? ['Formato ou versão incompatível.'] : []),
    ...(identidadeDiferente(base, preparada) ? ['O documento pertence a outro processo.'] : []),
    ...chavesRepetidas(preparada).map(() => 'O documento contém chave repetida.'),
  ];
  if (recusas.length) return { recusas };
  return {
    ...incorporarPartes(base, preparada),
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
