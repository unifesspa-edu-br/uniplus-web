import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import {
  ehFalhaDoCliente,
  isApiOk,
  ProblemI18nService,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { DocumentosEAtosDoProcessoApi, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';
import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import {
  AVISO_LISTA_SEM_CONFERENCIA,
  ListaDeAnexosDoRascunho,
} from './lista-de-anexos-do-rascunho.service';
import {
  anexosGuardados,
  mesmaOrdemDosAnexos,
  pedidoDaNovaOrdem,
  reconciliarAnexos,
  trocarPosicao,
  type Deslocamento,
} from './reconciliar-anexos';

type AvisoDaTroca =
  | { tipo: 'recusada'; geracao: number; avisos: readonly string[] }
  | {
      tipo: 'sem_confirmacao';
      geracao: number;
      avisos: readonly string[];
      pedida: readonly string[];
    };

@Injectable()
export class TrocaDeOrdemDosAnexos {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly lista = inject(ListaDeAnexosDoRascunho);
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly mensagens = inject(ProblemI18nService);
  private readonly geracaoDaTroca = signal<number | null>(null);
  private readonly avisoDaTroca = signal<AvisoDaTroca | null>(null);
  private readonly encerrarOrdemConfirmada = effect(() => {
    const aviso = this.avisoDaTroca();
    if (aviso?.tipo !== 'sem_confirmacao' || aviso.geracao !== this.store.geracao()) return;
    if (mesmaOrdemDosAnexos(this.lista.anexos(), aviso.pedida)) {
      untracked(() => this.avisoDaTroca.set(null));
    }
  });
  readonly trocando = computed(() => this.geracaoDaTroca() === this.store.geracao());
  readonly aviso = computed(() => {
    const aviso = this.avisoDaTroca();
    return aviso?.geracao === this.store.geracao() ? aviso.avisos : [];
  });

  posicaoDoAnexo(idLocalDoAnexo: string): { posicao: number; total: number } | null {
    const guardados = anexosGuardados(this.lista.anexos());
    const indice = guardados.findIndex((anexo) => anexo.id === idLocalDoAnexo);
    return indice < 0 ? null : { posicao: indice + 1, total: guardados.length };
  }

  podeMover(idLocalDoAnexo: string, deslocamento: Deslocamento): boolean {
    return trocarPosicao(this.lista.anexos(), idLocalDoAnexo, deslocamento) !== null;
  }

  /** Grava a nova ordem e só então a mostra; devolve se o servidor a guardou. */
  async mover(idLocalDoAnexo: string, deslocamento: Deslocamento): Promise<boolean> {
    if (this.trocando() || !this.lista.podeEditar()) return false;
    const geracao = this.store.geracao();
    this.geracaoDaTroca.set(geracao);
    try {
      const guardou = await this.lista.enfileirar(async () => {
        const resultado = await this.gravarOrdem(idLocalDoAnexo, deslocamento);
        if (resultado === false && geracao === this.store.geracao()) await this.lista.relerNaFila();
        return resultado;
      });
      return guardou === true && geracao === this.store.geracao();
    } finally {
      if (this.geracaoDaTroca() === geracao) this.geracaoDaTroca.set(null);
    }
  }

  /** `null` quando não havia o que gravar ou o processo em tela já é outro. */
  private async gravarOrdem(id: string, deslocamento: Deslocamento): Promise<boolean | null> {
    const processoId = this.store.processoSeletivoId();
    const ordenados = trocarPosicao(this.lista.anexos(), id, deslocamento);
    if (!processoId || !ordenados || !this.lista.podeEditar()) return null;
    const geracao = this.store.geracao();
    if (!this.lista.podeGravarALista()) return this.recusarListaSemConferencia(geracao);
    try {
      this.avisoDaTroca.set(null);
      const resposta = await this.enviarOrdem(processoId, ordenados);
      return geracao === this.store.geracao() ? this.aplicarOrdem(resposta, ordenados) : null;
    } catch (erro) {
      if (geracao !== this.store.geracao()) return null;
      return this.ordemIndefinida(ordenados, erro);
    }
  }

  private recusarListaSemConferencia(geracao: number): false {
    return this.recusarOrdem({
      tipo: 'recusada',
      geracao,
      avisos: [AVISO_LISTA_SEM_CONFERENCIA],
    });
  }

  private ordemIndefinida(ordenados: readonly AnexoDoEdital[], erro: unknown): false {
    return this.recusarOrdem({
      tipo: 'sem_confirmacao',
      geracao: this.store.geracao(),
      pedida: ordenados.map((anexo) => anexo.id),
      avisos: [
        'Não foi possível confirmar se a nova ordem foi guardada. Confira a ordem da lista e, se preciso, mova de novo.',
        this.mensagens.mensagemDaFalha(erro),
      ],
    });
  }

  private enviarOrdem(processoId: string, ordenados: readonly AnexoDoEdital[]) {
    const pedido = pedidoDaNovaOrdem(ordenados);
    return firstValueFrom(this.api.definirAnexosDoEdital(processoId, pedido));
  }

  private aplicarOrdem(
    resposta: ApiResult<readonly AnexoDoEditalDto[]>,
    ordenados: readonly AnexoDoEdital[],
  ): boolean {
    if (!isApiOk(resposta)) {
      if (ehFalhaDoCliente(resposta.problem)) return this.ordemIndefinida(ordenados, resposta);
      return this.recusarResposta(resposta.problem);
    }
    this.lista.atualizar(reconciliarAnexos(resposta.data, this.lista.anexos(), []));
    return true;
  }

  private recusarResposta(problema: ProblemDetails): false {
    return this.recusarOrdem({
      tipo: 'recusada',
      geracao: this.store.geracao(),
      avisos: [
        'A nova ordem dos anexos não foi guardada e a lista continua como estava. Confira o motivo abaixo e tente de novo.',
        this.mensagens.resolve(problema).title,
        ...(problema.errors ?? []).map((erro) => erro.message),
      ],
    });
  }

  private recusarOrdem(aviso: AvisoDaTroca): false {
    this.avisoDaTroca.set(aviso);
    return false;
  }
}
