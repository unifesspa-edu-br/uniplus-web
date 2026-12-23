import { linkedSignal, signal } from '@angular/core';
import { type AvisoAoLeitorDeTela, proximoAviso } from '@uniplus/shared-ui/components';

interface InscricaoConvocada {
  readonly id: string;
  readonly nome: string;
}

/**
 * Diz ao leitor de tela em quais inscrições há convocação, uma única vez cada: os convites chegam
 * depois da lista e são lidos de novo quando ela muda de visão ou de filtro.
 */
export class AnuncioDasConvocacoes {
  private readonly convocadas = signal<readonly InscricaoConvocada[]>([]);

  /** Junta num só aviso as inscrições que chegaram desde o anterior, para uma não apagar a outra. */
  readonly aviso = linkedSignal<readonly InscricaoConvocada[], AvisoAoLeitorDeTela>({
    source: this.convocadas,
    computation: (convocadas, anterior) => {
      const novas = convocadas.slice(anterior?.source.length ?? 0);
      return proximoAviso(novas.map(fraseDaConvocacao).join(' '), anterior?.value);
    },
  }).asReadonly();

  registrar({ id, nome }: InscricaoConvocada): void {
    if (this.convocadas().some((convocada) => convocada.id === id)) return;
    this.convocadas.update((convocadas) => [...convocadas, { id, nome }]);
  }
}

function fraseDaConvocacao({ nome }: InscricaoConvocada): string {
  return `Inscrição em ${nome}: você foi convocado para a habilitação.`;
}
