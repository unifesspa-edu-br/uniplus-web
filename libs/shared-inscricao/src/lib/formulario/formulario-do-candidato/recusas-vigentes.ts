import { computed, effect, linkedSignal, type Signal, untracked } from '@angular/core';

import type { DecisoesDaAvaliacao } from './decisoes-da-avaliacao';
import { ehCampoDeDocumento } from './envio-de-documentos';
import { type ErroDoServidor, erroEm } from './formulario-do-candidato.model';
import type { PassoDoFormulario } from './passos-do-formulario';
import { contemOCampo } from './recusas-do-servidor';
import {
  acompanharDocumentos,
  type DocumentosAcompanhados,
  type DocumentosConferidos,
  recusaDeDocumentoVale,
} from './vigencia-das-recusas-de-documento';

/** De onde vêm as recusas, e para onde levar o candidato quando chegam novas. */
export interface FontesDasRecusas {
  /** As recusas que quem hospeda entregou. */
  readonly doServidor: Signal<readonly ErroDoServidor[]>;
  /** As que ainda não foram descartadas por uma resposta mudada. */
  readonly recebidas: Signal<readonly ErroDoServidor[]>;
  readonly identidade: Signal<unknown>;
  /** Muda a cada resposta do servidor, ainda sem recusa entregue: dela parte o que se sabe dos documentos. */
  readonly resposta: Signal<unknown>;
  readonly decisoes: DecisoesDaAvaliacao;
  /** A chave do passo em que quem hospeda já apontou a recusa que lhe cabe. */
  readonly passoDaRecusa: Signal<string | null>;
  readonly irAoCampo: (campo: string) => void;
}

/**
 * As recusas do servidor que ainda valem. A de um documento é comparada com o que a avaliação dizia
 * dele quando ela chegou.
 */
export class RecusasVigentes {
  readonly erros: Signal<readonly ErroDoServidor[]>;
  private ultimaEntrega: unknown;
  private readonly acompanhados: Signal<DocumentosAcompanhados>;

  constructor(fontes: FontesDasRecusas) {
    this.acompanhados = documentosDesdeAChegada(fontes);
    this.erros = computed(() => this.asQueValem(fontes.recebidas()));
    effect(() => {
      const erros = fontes.doServidor();
      const identidade = fontes.identidade();
      const aposDoHost = fontes.passoDaRecusa() !== null;
      untracked(() => this.levarAoPrimeiroCampo(erros, identidade, aposDoHost, fontes.irAoCampo));
    });
  }

  /**
   * Só uma nova entrega leva a algum lugar: a mudança de `passoDaRecusa` sozinha não move ninguém. A recusa
   * que quem hospeda já apontou no passo dele prevalece: as demais seguem marcadas nas seções, mas o
   * candidato não é levado para longe do passo que o hospedeiro mostrou.
   */
  private levarAoPrimeiroCampo(
    erros: readonly ErroDoServidor[],
    identidade: unknown,
    aposDoHost: boolean,
    irAoCampo: (campo: string) => void,
  ): void {
    if (identidade === this.ultimaEntrega) return;
    this.ultimaEntrega = identidade;
    const [primeiro] = erros;
    if (primeiro && !aposDoHost) irAoCampo(primeiro.campo);
  }

  /** A recusa do campo ainda vale; a de um documento deixa de valer quando a causa é resolvida. */
  vale(campo: string): boolean {
    const acompanhados = this.acompanhados();
    return !ehCampoDeDocumento(campo) || recusaDeDocumentoVale(campo, acompanhados);
  }

  /** Lê o acompanhamento mesmo sem recusa: a situação dos documentos é a de quando o servidor respondeu. */
  private asQueValem(todas: readonly ErroDoServidor[]): readonly ErroDoServidor[] {
    this.acompanhados();
    return todas.filter((e) => this.vale(e.campo));
  }

  /** As recusas do campo, grupo ou termo de código dado, ou de dentro dele. */
  em(codigo: string): readonly ErroDoServidor[] {
    return this.erros().filter((e) => erroEm(e, codigo));
  }

  /** Quantas respostas da seção o servidor recusou; zero não mostra o aviso do topo. */
  daSecao(passo: PassoDoFormulario): number {
    return this.erros().filter((e) => contemOCampo(passo, e.campo)).length;
  }
}

/** O que a avaliação diz dos documentos desde a resposta do servidor; outra resposta recomeça. */
function documentosDesdeAChegada({
  resposta,
  decisoes,
}: FontesDasRecusas): Signal<DocumentosAcompanhados> {
  return linkedSignal<
    { resposta: unknown; conferidos: DocumentosConferidos | null },
    DocumentosAcompanhados
  >({
    source: () => ({ resposta: resposta(), conferidos: decisoes.documentosConferidos() }),
    computation: ({ resposta: atual, conferidos }, anterior) => {
      const daResposta = anterior?.source.resposta === atual ? anterior?.value : undefined;
      return acompanharDocumentos(daResposta ?? new Map(), conferidos);
    },
  });
}
