import { computed, linkedSignal, type Signal, untracked, type WritableSignal } from '@angular/core';

import { arquivosAnexados, chavesComArquivoRecusado } from './documentos-anexados';
import {
  type DocumentosDaPessoa,
  type DocumentosPorPessoa,
  temODocumento,
  tituloDoGrupoDaPessoa,
} from './documentos-por-pessoa';
import {
  type ContagemDosObrigatorios,
  contarObrigatorios,
  contarRecusados,
  type FontesDosDocumentosQueFaltam,
} from './documentos-que-faltam';
import type { ArquivoEnviado, EnvioDeDocumentos, SituacaoDaExigencia } from './envio-de-documentos';
import type { ErroDoServidor } from './formulario-do-candidato.model';
import type { PermissaoDeEdicao } from './permissao-de-edicao';
import { type ExigenciaPedida, exigenciasPedidas } from './regras-de-documentos';

/** O que os grupos por pessoa leem da lista de documentos. */
export interface FontesDosGrupos {
  readonly porPessoa: Signal<DocumentosPorPessoa | null>;
  readonly situacoes: Signal<Readonly<Partial<Record<string, SituacaoDaExigencia>>>>;
  readonly arquivosEnviados: Signal<readonly ArquivoEnviado[]>;
  readonly envioDeDocumentos: Signal<EnvioDeDocumentos | null>;
  readonly permissao: Signal<PermissaoDeEdicao | null>;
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
  private readonly anexados = computed(() =>
    arquivosAnexados(this.fontes.arquivosEnviados(), this.fontes.envioDeDocumentos()),
  );
  private readonly recusadas = computed(() =>
    chavesComArquivoRecusado(this.fontes.arquivosEnviados()),
  );
  readonly grupos = computed(() =>
    (this.fontes.porPessoa()?.pessoas ?? []).map((pessoa) => ({
      ...pessoa,
      titulo: tituloDoGrupoDaPessoa(pessoa.titulo, this.contagemDe(pessoa)),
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

  private contagemDe(pessoa: DocumentosDaPessoa): ContagemDosObrigatorios | null {
    if (this.fontes.envioDeDocumentos() === null) return null;
    return contarObrigatorios(this.fontesDe(pessoa), this.recusadas());
  }

  private fontesDe({ regras }: DocumentosDaPessoa): FontesDosDocumentosQueFaltam {
    return {
      regras,
      situacoes: this.fontes.situacoes(),
      arquivos: this.anexados(),
      permissao: this.fontes.permissao(),
    };
  }

  /** Há no grupo o que resolver: arquivo recusado, recusa do servidor ou correção pedida. */
  private pedeAtencao(pessoa: DocumentosDaPessoa): boolean {
    return (
      contarRecusados(this.fontesDe(pessoa), this.recusadas()) > 0 ||
      this.fontes.errosDoServidor().some((erro) => temODocumento(pessoa, erro.campo)) ||
      exigenciasPedidas(pessoa.regras).some(this.fontes.pedeCorrecao)
    );
  }
}
