import { computed, linkedSignal, type Signal, untracked, type WritableSignal } from '@angular/core';

import {
  type DocumentosDaPessoa,
  type DocumentosPorPessoa,
  temODocumento,
  tituloDoGrupoDaPessoa,
} from './documentos-por-pessoa';
import type { ContagemDosObrigatorios } from './documentos-que-faltam';
import type { ErroDoServidor } from './formulario-do-candidato.model';
import { type ExigenciaPedida, exigenciasPedidas } from './regras-de-documentos';

/** O que os grupos por pessoa leem da lista de documentos. */
export interface FontesDosGrupos {
  readonly porPessoa: Signal<DocumentosPorPessoa | null>;
  /** A contagem de cada pessoa, pela ocorrência dela; vazia na tela que não envia arquivo. */
  readonly contagemPorPessoa: Signal<ReadonlyMap<string, ContagemDosObrigatorios>>;
  readonly errosDoServidor: Signal<readonly ErroDoServidor[]>;
  /** O documento a que se pediu para ir; um objeto a cada pedido. */
  readonly documentoProcurado: Signal<{ readonly campo: string } | null>;
  /** Se há correção pedida para o arquivo do documento. */
  readonly pedeCorrecao: (exigida: ExigenciaPedida) => boolean;
}

/**
 * Os grupos das pessoas na lista de documentos: o título de cada um, com a contagem, e quais estão
 * abertos. É a única dona do que a pessoa abriu e fechou.
 */
export class GruposPorPessoa {
  readonly grupos = computed(() =>
    (this.fontes.porPessoa()?.pessoas ?? []).map((pessoa) => ({
      ...pessoa,
      titulo: tituloDoGrupoDaPessoa(pessoa.titulo, this.contagemDe(pessoa) ?? null),
    })),
  );
  private readonly quePedemSerAbertos = computed(() =>
    this.grupos()
      .filter((grupo, _, todos) => todos.length === 1 || this.pedeAtencao(grupo))
      .map((grupo) => grupo.ocorrenciaId),
  );
  /** Só acrescenta: o grupo não se fecha com a pessoa dentro quando a causa se resolve. */
  private readonly abertosPelaSituacao = linkedSignal<readonly string[], ReadonlySet<string>>({
    source: this.quePedemSerAbertos,
    computation: (ids, anterior) => new Set([...(anterior?.value ?? []), ...ids]),
  });
  /** O que a pessoa abriu e fechou; ir a um documento abre o grupo dele outra vez. */
  private readonly escolhas: WritableSignal<ReadonlyMap<string, boolean>> = linkedSignal<
    { readonly campo: string } | null,
    ReadonlyMap<string, boolean>
  >({
    source: () => this.fontes.documentoProcurado(),
    computation: (pedido, anterior) =>
      untracked(() => this.abrindo(anterior?.value ?? new Map(), pedido?.campo ?? '')),
  });

  constructor(private readonly fontes: FontesDosGrupos) {}

  aberto(ocorrenciaId: string): boolean {
    return this.escolhas().get(ocorrenciaId) ?? this.abertosPelaSituacao().has(ocorrenciaId);
  }

  escolher(ocorrenciaId: string, aberto: boolean): void {
    this.escolhas.update((atual) => new Map(atual).set(ocorrenciaId, aberto));
  }

  /** Abre o grupo que tem o documento do campo. */
  abrirOQueTem(campo: string): void {
    this.escolhas.update((atual) => this.abrindo(atual, campo));
  }

  private abrindo(
    escolhas: ReadonlyMap<string, boolean>,
    campo: string,
  ): ReadonlyMap<string, boolean> {
    const donos = (this.fontes.porPessoa()?.pessoas ?? []).filter((p) => temODocumento(p, campo));
    return new Map([...escolhas, ...donos.map((p) => [p.ocorrenciaId, true] as const)]);
  }

  private contagemDe({ ocorrenciaId }: DocumentosDaPessoa): ContagemDosObrigatorios | undefined {
    return this.fontes.contagemPorPessoa().get(ocorrenciaId);
  }

  /** Há no grupo o que resolver: arquivo recusado, recusa do servidor ou correção pedida. */
  private pedeAtencao(pessoa: DocumentosDaPessoa): boolean {
    return (
      (this.contagemDe(pessoa)?.recusados ?? 0) > 0 ||
      this.fontes.errosDoServidor().some((erro) => temODocumento(pessoa, erro.campo)) ||
      exigenciasPedidas(pessoa.regras).some(this.fontes.pedeCorrecao)
    );
  }
}
