import { linkedSignal, signal } from '@angular/core';
import { type AvisoAoLeitorDeTela, proximoAviso } from '@uniplus/shared-ui/components';

import { avisoDoReenvio } from './acesso-ao-reenvio';

interface InscricaoConvocada {
  readonly id: string;
  readonly nome: string;
}

interface InscricaoAAnunciar extends InscricaoConvocada {
  readonly itensAReenviar: number;
}

/**
 * Diz ao leitor de tela em quais inscrições há convocação, e quantos itens a análise pediu de volta, uma
 * única vez cada: os convites chegam depois da lista e são lidos de novo quando ela muda de visão ou de
 * filtro.
 */
export class AnuncioDasConvocacoes {
  private readonly convocadas = signal<readonly InscricaoAAnunciar[]>([]);

  /** Junta num só aviso as inscrições que chegaram desde o anterior, para uma não apagar a outra. */
  readonly aviso = linkedSignal<readonly InscricaoAAnunciar[], AvisoAoLeitorDeTela>({
    source: this.convocadas,
    computation: (convocadas, anterior) => {
      const novas = convocadas.slice(anterior?.source.length ?? 0);
      return proximoAviso(novas.map(fraseDaConvocacao).join(' '), anterior?.value);
    },
  }).asReadonly();

  registrar({ id, nome }: InscricaoConvocada, itensAReenviar: number): void {
    if (this.convocadas().some((convocada) => convocada.id === id)) return;
    this.convocadas.update((convocadas) => [...convocadas, { id, nome, itensAReenviar }]);
  }
}

function fraseDaConvocacao({ nome, itensAReenviar }: InscricaoAAnunciar): string {
  const convocacao = `Inscrição em ${nome}: você foi convocado para a habilitação.`;
  const reenvio = avisoDoReenvio(itensAReenviar);
  return reenvio ? `${convocacao} ${reenvio}.` : convocacao;
}
