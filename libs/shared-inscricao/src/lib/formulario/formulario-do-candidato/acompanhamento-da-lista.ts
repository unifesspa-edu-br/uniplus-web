import { computed, linkedSignal, signal, type Signal } from '@angular/core';

import {
  chaveDaExigencia,
  type DocumentoAvaliado,
  type DocumentoEmDia,
} from './documentos-avaliados';
import { arquivosAnexados } from './documentos-anexados';
import { chaveDeQuemRecebe } from './documentos-em-dia';
import { iguaisPorJson } from './documentos-na-avaliacao';
import {
  type DocumentosComArquivo,
  type ListasComparadas,
  type MontagemDasRegras,
  type MudancaNaLista,
  mudancasNaLista,
} from './mudancas-na-lista-de-documentos';

/** O que o acompanhamento lê da avaliação. */
export interface FontesDaLista {
  /** Os documentos como a avaliação os traz; nulos antes da primeira. */
  readonly documentos: Signal<readonly DocumentoAvaliado[] | null>;
  /** Os mesmos documentos, com os arquivos que a API confirmou depois. */
  readonly emDia: Signal<readonly DocumentoEmDia[]>;
  readonly emRegras: MontagemDasRegras;
}

/** Os documentos de uma avaliação, com os arquivos em dia. */
interface ListaDaAvaliacao {
  readonly documentos: readonly DocumentoAvaliado[] | null;
  readonly emDia: readonly DocumentoEmDia[];
}

interface ListaAcompanhada {
  readonly documentos: readonly DocumentoAvaliado[] | null;
  readonly comArquivo: DocumentosComArquivo;
  /** Os documentos que ganharam ou perderam arquivo desde a última mudança: o dito sobre eles já não vale. */
  readonly alterados: ReadonlySet<string>;
  readonly ultimaMudanca: ListasComparadas | null;
}

const SEM_LISTA: ListaAcompanhada = {
  documentos: null,
  comArquivo: new Map(),
  alterados: new Set(),
  ultimaMudanca: null,
};

/**
 * Acompanha a lista de documentos de uma avaliação para a outra e guarda a última mudança dela. Compara
 * só o que é pedido: enviar, retirar ou verificar um arquivo não é mudança.
 */
export class AcompanhamentoDaLista {
  private readonly acompanhada = linkedSignal<ListaDaAvaliacao, ListaAcompanhada>({
    source: computed(() => ({
      documentos: this.fontes.documentos(),
      emDia: this.fontes.emDia(),
    })),
    computation: (atual, anterior) =>
      acompanhar(anterior?.value ?? SEM_LISTA, atual, this.fontes.emRegras),
  });
  /** O mesmo objeto enquanto a lista não muda outra vez: é por ele que se sabe se há o que dizer de novo. */
  readonly ultimaMudanca = computed(() => this.acompanhada().ultimaMudanca);
  /** O que dizer dela, com os nomes que as pessoas têm agora e sem o que era de quem já saiu. */
  readonly mudancas = computed<readonly MudancaNaLista[]>(
    () => {
      const ultima = this.ultimaMudanca();
      const { comArquivo, alterados } = this.acompanhada();
      const agora = { comArquivo, alterados };
      return ultima === null ? [] : mudancasNaLista(ultima, this.fontes.emRegras, agora);
    },
    { equal: iguaisPorJson },
  );

  /** A mudança cujo aviso a pessoa fechou: outra mudança volta a abri-lo. */
  private readonly avisoFechado = signal<ListasComparadas | null>(null);
  /** O que o aviso visível mostra; vazio depois de fechado. */
  readonly noAviso = computed(() =>
    this.ultimaMudanca() === this.avisoFechado() ? [] : this.mudancas(),
  );

  constructor(private readonly fontes: FontesDaLista) {}

  fecharAviso(): void {
    this.avisoFechado.set(this.ultimaMudanca());
  }
}

function acompanhar(
  anterior: ListaAcompanhada,
  { documentos, emDia }: ListaDaAvaliacao,
  emRegras: MontagemDasRegras,
): ListaAcompanhada {
  if (documentos === null) return SEM_LISTA;
  const arquivos = arquivosDeAgora(anterior, emDia);
  const semComparacao = { ...anterior, ...arquivos, documentos };
  if (anterior.documentos === null || anterior.documentos === documentos) return semComparacao;
  const { comArquivo } = arquivos;
  const listas = { antes: anterior.documentos, depois: documentos, comArquivo };
  if (mudancasNaLista(listas, emRegras).length === 0) return semComparacao;
  return { ...semComparacao, alterados: SEM_LISTA.alterados, ultimaMudanca: listas };
}

/** Os arquivos lembrados agora, somando aos alterados quem ganhou ou perdeu um. */
function arquivosDeAgora(
  { comArquivo: antes, alterados }: ListaAcompanhada,
  emDia: readonly DocumentoEmDia[],
): Pick<ListaAcompanhada, 'comArquivo' | 'alterados'> {
  const comArquivo = comOsArquivosDeAgora(antes, emDia);
  const perderam = [...antes.keys()].filter((chave) => !comArquivo.has(chave));
  const ganharam = [...comArquivo.keys()].filter((chave) => !antes.has(chave));
  return { comArquivo, alterados: new Set([...alterados, ...perderam, ...ganharam]) };
}

/**
 * O documento que saiu da lista continua lembrado, porque a API deixa de trazê-lo com os arquivos dele: a
 * pessoa pode passar por uma resposta em que nenhum dos dois é pedido. O que está na lista vale como está
 * nela, e assim o arquivo retirado ou recusado sai.
 */
function comOsArquivosDeAgora(
  anteriores: DocumentosComArquivo,
  documentos: readonly DocumentoEmDia[],
): DocumentosComArquivo {
  const queTem = new Set(documentos.filter(temArquivo).map(chaveDaExigencia));
  const lembrados = new Map(anteriores);
  for (const documento of documentos) {
    const chave = chaveDaExigencia(documento);
    if (queTem.has(chave) || queTem.has(chaveDeQuemRecebe(documento)))
      lembrados.set(chave, documento);
    else lembrados.delete(chave);
  }
  return lembrados;
}

/** O envio sem confirmação ainda não tem o arquivo; o documento atendido o tem, ainda que em outro. */
function temArquivo({ atendido, arquivos }: DocumentoEmDia): boolean {
  return atendido || arquivosAnexados(arquivos).some((a) => a.situacao !== 'PENDENTE');
}
