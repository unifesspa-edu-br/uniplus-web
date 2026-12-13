import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';

type Andamento = Pick<LeituraDaVersaoVigente, 'andamentoConhecido' | 'faseConcluida'>;

export function faseEmConsulta(
  andamento: Andamento | null,
  chave: string,
  base?: DocumentoDaConfiguracao | null,
): boolean {
  if (base && chave && !base.cronograma?.fases?.some((fase) => fase.chave === chave)) return false;
  return !andamento?.andamentoConhecido(chave) || andamento.faseConcluida(chave);
}

export function mensagemDaFaseEmConsulta(andamento: Andamento | null, chave: string): string {
  return andamento?.faseConcluida(chave)
    ? 'Fase concluída: só consulta.'
    : 'Andamento da fase indisponível: só consulta.';
}
