import type { ConferenciaDoResultadoPreliminar } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

export interface DadoDaConferencia {
  readonly rotulo: string;
  readonly valor: string;
}

/** O `fim` é o primeiro instante recusado. */
function prazoDeRecurso({ prazoPrevisto }: ConferenciaDoResultadoPreliminar): string {
  if (!prazoPrevisto) return 'Não há prazo previsto para mostrar.';
  const inicio = formatarDataBr(prazoPrevisto.inicio, 'datetime');
  const fim = formatarDataBr(prazoPrevisto.fim, 'datetime');
  return [
    `Se o resultado fosse publicado agora, o recurso seria aceito a partir de ${inicio} e antes de ${fim}.`,
    'Se o resultado desta chamada já foi publicado, vale o prazo aberto na publicação, e não esta previsão.',
  ].join(' ');
}

export function resumoDaConferencia(
  conferencia: ConferenciaDoResultadoPreliminar,
): readonly DadoDaConferencia[] {
  return [
    { rotulo: 'Fim do envio', valor: formatarDataBr(conferencia.fimDoEnvio, 'datetime') },
    { rotulo: 'Pessoas convocadas', valor: String(conferencia.totalDePessoas) },
    { rotulo: 'Prazo de recurso previsto', valor: prazoDeRecurso(conferencia) },
  ];
}
