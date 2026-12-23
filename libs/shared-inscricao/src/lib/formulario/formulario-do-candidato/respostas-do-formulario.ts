import { computed, linkedSignal, type Signal } from '@angular/core';

import { aCadaPartida } from './a-cada-partida';
import type {
  ErroDoServidor,
  RespostaFixa,
  TermoApresentado,
} from './formulario-do-candidato.model';
import { estaVazia } from './interpretador/logica';
import type {
  OcorrenciaSimulada,
  SimulacaoDoFormulario,
  ValorJson,
} from './interpretador/regras-do-formulario';
import { erroEm } from './formulario-do-candidato.model';
import { atualizarRecusaDoGrupo } from './recusas-do-servidor';
import { atualizarRecusasDaLista } from './recusas-da-lista';

export type Fixas = Readonly<Partial<Record<string, RespostaFixa>>>;

export function gruposDe(
  inicial: SimulacaoDoFormulario | null,
): Readonly<Record<string, readonly OcorrenciaSimulada[]>> {
  return Object.fromEntries(
    Object.entries(inicial?.grupos ?? {}).map(([codigo, lista]) => [codigo, lista ?? []]),
  );
}

export function comAsFixas(respostas: Readonly<Record<string, ValorJson>>, fixas: Fixas) {
  return {
    ...respostas,
    ...Object.fromEntries(
      Object.entries(fixas).flatMap(([dado, f]) => (f ? [[dado, f.valor]] : [])),
    ),
  };
}

export function fixasSemResposta(fixas: Fixas): ReadonlySet<string> {
  return new Set(
    Object.entries(fixas)
      .filter(([, fixa]) => fixa && estaVazia(fixa.valor))
      .map(([dado]) => dado),
  );
}

/** De onde as respostas partem, e o que muda a partida. */
export interface FontesDasRespostas {
  /** Cada partida nova — outro formulário, outra simulação inicial — recomeça tudo. */
  readonly partida: Signal<unknown>;
  readonly inicial: Signal<SimulacaoDoFormulario | null>;
  readonly termosAceitosIniciais: Signal<readonly string[]>;
  readonly errosDoServidor: Signal<readonly ErroDoServidor[]>;
  readonly respostasFixas: Signal<Fixas>;
  readonly identidadeDasRecusas: Signal<unknown>;
}

/**
 * Tudo o que o candidato disse ao formulário e o que o servidor recusou: as respostas, as ocorrências
 * dos grupos, as confirmações digitadas, os termos aceitos e as recusas ainda de pé. É a única dona
 * desse estado: a resposta mudada leva a recusa dela.
 */
export class RespostasDoFormulario {
  readonly respostas = aCadaPartida(
    () => this.fontes.partida(),
    () => ({ ...(this.fontes.inicial()?.respostas ?? {}) }),
  );
  readonly grupos = aCadaPartida(
    () => this.fontes.partida(),
    () => gruposDe(this.fontes.inicial()),
  );
  /** A confirmação digitada persiste ao trocar de seção e é conferida no envio. */
  readonly confirmacoes = aCadaPartida<Readonly<Partial<Record<string, string>>>>(
    () => this.fontes.partida(),
    () => ({}),
  );
  /** Os termos aceitos não entram na simulação como dados. */
  readonly aceitos = aCadaPartida<ReadonlySet<string>>(
    () => this.fontes.partida(),
    () => new Set(this.fontes.termosAceitosIniciais()),
  );
  private readonly descartadas = linkedSignal({
    source: () => this.fontes.identidadeDasRecusas(),
    computation: () => new Set<string>(),
  });
  /** As recusas do servidor ainda não descartadas. */
  readonly errosRecebidos = linkedSignal({
    source: () => ({
      erros: this.fontes.errosDoServidor(),
      identidade: this.fontes.identidadeDasRecusas(),
    }),
    computation: ({ erros }): readonly ErroDoServidor[] =>
      erros.filter((erro) => !this.descartadas().has(chaveDaRecusa(erro))),
  });
  /** As respostas fixas da conta prevalecem sobre as dadas pelo candidato. */
  readonly respostasComAsFixas = computed(() =>
    comAsFixas(this.respostas(), this.fontes.respostasFixas()),
  );
  /** Respostas fixas ausentes da conta são recusadas pelo servidor. */
  readonly fixasSemResposta = computed(() => fixasSemResposta(this.fontes.respostasFixas()));

  constructor(private readonly fontes: FontesDasRespostas) {}

  confirmar(caminho: string, texto: string): void {
    this.confirmacoes.update((atuais) => ({ ...atuais, [caminho]: texto }));
  }

  responder(dado: string, valor: ValorJson | undefined): void {
    this.atualizarErrosDaLista(dado, valor);
    this.respostas.update((atual) => {
      const novas = { ...atual };
      if (valor === undefined) delete novas[dado];
      else novas[dado] = valor;
      return novas;
    });
  }

  private atualizarErrosDaLista(dado: string, valor: ValorJson | undefined): void {
    this.errosRecebidos.update((erros) => {
      const restantes = atualizarRecusasDaLista(erros, dado, this.respostas()[dado], valor);
      this.registrarDescartadas(
        erros.filter(
          (erro) => !restantes.some((restante) => chaveDaRecusa(restante) === chaveDaRecusa(erro)),
        ),
      );
      return restantes;
    });
  }

  responderGrupo(codigo: string, ocorrencias: readonly OcorrenciaSimulada[] | undefined): void {
    this.errosRecebidos.update((atuais) => {
      return atuais.flatMap((erro) => this.atualizarErroDoGrupo(erro, codigo, ocorrencias));
    });
    this.grupos.update((atual) => {
      const novos = { ...atual };
      if (ocorrencias === undefined) delete novos[codigo];
      else novos[codigo] = ocorrencias;
      return novos;
    });
  }

  private atualizarErroDoGrupo(
    erro: ErroDoServidor,
    codigo: string,
    ocorrencias: readonly OcorrenciaSimulada[] | undefined,
  ): readonly ErroDoServidor[] {
    if (!erroEm(erro, codigo)) return [erro];
    const atualizadas = atualizarRecusaDoGrupo(erro, codigo, this.grupos()[codigo], ocorrencias);
    if (!atualizadas.length || atualizadas[0].campo !== erro.campo)
      this.registrarDescartadas([erro]);
    return atualizadas;
  }

  /** O aceite é pelo código do termo; a recusa dele, que o servidor cita pelo código nas regras, se desfaz. */
  alternarAceite(termo: TermoApresentado, aceito: boolean): void {
    this.descartarErros(termo.codigoNasRegras);
    this.aceitos.update((atual) => {
      const novos = new Set(atual);
      if (aceito) novos.add(termo.codigo);
      else novos.delete(termo.codigo);
      return novos;
    });
  }

  private descartarErros(codigo: string): void {
    const descartadas = this.errosRecebidos().filter((e) => erroEm(e, codigo));
    if (!descartadas.length) return;
    this.registrarDescartadas(descartadas);
    this.errosRecebidos.update((atuais) => atuais.filter((e) => !erroEm(e, codigo)));
  }
  private registrarDescartadas(erros: readonly ErroDoServidor[]): void {
    if (erros.length)
      this.descartadas.update((atuais) => new Set([...atuais, ...erros.map(chaveDaRecusa)]));
  }
}

function chaveDaRecusa(erro: ErroDoServidor): string {
  return JSON.stringify([erro.campo, erro.mensagem]);
}
