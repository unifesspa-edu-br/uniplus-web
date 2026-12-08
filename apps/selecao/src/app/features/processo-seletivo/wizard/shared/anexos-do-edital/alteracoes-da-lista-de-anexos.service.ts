import { computed, inject, Injectable, signal } from '@angular/core';
import {
  isApiOk,
  paginaDoErro,
  ProblemI18nService,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { DocumentosEAtosDoProcessoApi, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';
import type { ApiResult } from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import type { RecusaOrdenada } from '../recusas/ordem-das-recusas';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import {
  aplicarRespostaDaLista,
  pedidoDaListaDeAnexos,
  pedidoDaNovaOrdem,
  reconciliarAnexos,
  trocarPosicao,
  type Deslocamento,
} from './reconciliar-anexos';
import { separarRecusasDosAnexos } from './recusas-dos-anexos';

type Registro = {
  geracao: number;
  nomes: ReadonlyMap<string, string>;
  recusas: ReadonlyMap<string, readonly RecusaOrdenada[]>;
  aviso: readonly string[];
  recusasDaLista: readonly RecusaOrdenada[];
  falha: boolean;
};

type OrdemRecusada = { geracao: number; pedida: readonly string[]; aviso: string };

@Injectable()
export class AlteracoesDaListaDeAnexos {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly lista = inject(ListaDeAnexosDoRascunho);
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly numeracao = inject(NumeracaoDasRespostasRecusadas);
  private readonly mensagens = inject(ProblemI18nService);
  private readonly registro = signal<Registro | null>(null);
  private readonly avisosDeRetirada = signal<{
    geracao: number;
    itens: ReadonlyMap<string, string>;
  } | null>(null);
  private readonly retirada = signal<{ geracao: number; id: string; nome: string } | null>(null);
  private readonly geracaoDaTroca = signal<number | null>(null);
  private readonly ordemRecusada = signal<OrdemRecusada | null>(null);
  readonly trocandoOrdem = computed(() => this.geracaoDaTroca() === this.store.geracao());
  private gravacao: { geracao: number; promessa: Promise<void> } | null = null;
  private readonly vigente = computed(() => {
    const registro = this.registro();
    return registro?.geracao === this.store.geracao() ? registro : null;
  });
  readonly recusasPorDocumento = computed(() => {
    const registro = this.vigente();
    const resultado = new Map<string, readonly RecusaOrdenada[]>();
    for (const [id, recusas] of registro?.recusas ?? []) {
      const nome = this.anexos().find((anexo) => anexo.documentoAPublicarId === id)?.nome;
      resultado.set(
        id,
        recusas.map((recusa) => ({ ...recusa, aConferir: nome !== registro?.nomes.get(id) })),
      );
    }
    return resultado;
  });
  readonly avisoDaLista = computed(() => {
    const registro = this.vigente();
    const avisos = this.avisosDeRetirada();
    const retiradas = avisos?.geracao === this.store.geracao() ? [...avisos.itens.values()] : [];
    const anteriores = [...this.avisoDaOrdem(), ...retiradas];
    if (!registro) return anteriores;
    const ids = new Set(this.anexos().map((a) => a.documentoAPublicarId));
    const ausentes = [...registro.recusas].flatMap(([id, recusas]) => (ids.has(id) ? [] : recusas));
    const recusas = [...registro.recusasDaLista, ...ausentes].sort(
      (a, b) => a.resposta - b.resposta || a.ordem - b.ordem,
    );
    return [...anteriores, ...registro.aviso, ...recusas.map((r) => r.mensagem)];
  });
  readonly retiradaConcluida = computed(() => {
    const retirada = this.retirada();
    return retirada?.geracao === this.store.geracao() ? retirada : null;
  });
  readonly anuncio = computed(() => {
    const retirada = this.retiradaConcluida();
    return retirada ? `Anexo ${retirada.nome} retirado.` : '';
  });

  readonly nomePendente = computed(() => !!this.vigente()?.falha || this.haNomePendente());

  impedimentos(): string[] {
    return [
      ...(this.nomePendente() ? ['Nome ainda não guardado.'] : []),
      ...(this.anexos().some((a) => a.retirando) ? ['Aguarde a retirada do anexo.'] : []),
    ];
  }

  guardarNomes(): Promise<void> {
    const geracao = this.store.geracao();
    if (this.gravacao?.geracao === geracao) return this.gravacao.promessa;
    if (!this.podeEditar()) return Promise.resolve();
    if (!this.haNomePendente())
      return this.vigente()?.falha ? this.reconciliarFalha() : Promise.resolve();
    const promessa = this.executarGravacao(geracao).finally(() => {
      if (this.gravacao?.promessa === promessa) this.gravacao = null;
    });
    this.gravacao = { geracao, promessa };
    return promessa;
  }

  private async executarGravacao(geracao: number): Promise<void> {
    const falhou = await this.lista.enfileirar(() => this.gravar(geracao));
    if (falhou && geracao === this.store.geracao()) await this.reconciliarFalha();
  }

  private async reconciliarFalha(): Promise<void> {
    const geracao = this.store.geracao();
    const leu = await this.lista.reler();
    const registro = this.vigente();
    if (leu && geracao === this.store.geracao() && registro && !this.haNomePendente()) {
      this.registro.set({ ...registro, falha: false });
    }
  }

  private async gravar(geracao: number): Promise<boolean> {
    const id = this.store.processoSeletivoId();
    if (!id || !this.podeEditar() || !this.haNomePendente()) return false;
    const enviados = this.anexos().filter((a) => a.noServidor && a.documentoAPublicarId);
    try {
      const resposta = await this.enviarNomes(id, enviados);
      if (geracao !== this.store.geracao()) return false;
      return this.aplicarGravacao(resposta, enviados);
    } catch (erro) {
      if (geracao !== this.store.geracao()) return false;
      this.falhaDeGravacao(this.mensagens.mensagemDaFalha(erro));
      return true;
    }
  }

  private enviarNomes(id: string, enviados: readonly AnexoDoEdital[]) {
    return firstValueFrom(this.api.definirAnexosDoEdital(id, pedidoDaListaDeAnexos(enviados)));
  }

  private aplicarGravacao(
    resposta: ApiResult<readonly AnexoDoEditalDto[]>,
    enviados: readonly AnexoDoEdital[],
  ): boolean {
    if (!isApiOk(resposta)) return this.recusarGravacao(resposta.problem, enviados);
    this.registro.set(null);
    this.atualizar(aplicarRespostaDaLista(resposta.data, this.anexos(), enviados));
    return false;
  }

  private recusarGravacao(problema: ProblemDetails, enviados: readonly AnexoDoEdital[]): boolean {
    const recusas = this.recusasDaResposta(problema);
    const separadas = separarRecusasDosAnexos(recusas, enviados);
    this.registro.set({
      geracao: this.store.geracao(),
      recusas: separadas.porDocumento,
      nomes: new Map(enviados.map((a) => [a.documentoAPublicarId ?? '', a.nome])),
      aviso: [this.mensagens.resolve(problema).title],
      recusasDaLista: separadas.daLista,
      falha: true,
    });
    return true;
  }

  private recusasDaResposta(problema: ProblemDetails): RecusaOrdenada[] {
    const resposta = this.numeracao.proxima();
    return (problema.errors ?? []).map((erro, ordem) => ({
      campo: erro.field ?? '',
      codigo: erro.code,
      mensagem: erro.message,
      pagina: paginaDoErro(problema, erro.code),
      ordem,
      resposta,
      origem: 'gravacao',
      aConferir: false,
    }));
  }

  private falhaDeGravacao(aviso: string): void {
    const anterior = this.vigente();
    this.registro.set({
      geracao: this.store.geracao(),
      nomes: anterior?.nomes ?? new Map(),
      recusas: anterior?.recusas ?? new Map(),
      recusasDaLista: this.recusasDaListaAnteriores(),
      aviso: [aviso, ...(anterior?.aviso ?? [])],
      falha: true,
    });
  }

  /** Grava a nova ordem e só então a mostra; devolve se o servidor a guardou. */
  async mover(idLocalDoAnexo: string, deslocamento: Deslocamento): Promise<boolean> {
    if (this.trocandoOrdem() || !this.podeEditar()) return false;
    const geracao = this.store.geracao();
    this.geracaoDaTroca.set(geracao);
    this.ordemRecusada.set(null);
    try {
      const guardou = await this.lista.enfileirar(() =>
        this.gravarOrdem(idLocalDoAnexo, deslocamento),
      );
      if (guardou === false && geracao === this.store.geracao()) await this.lista.reler();
      return guardou === true && geracao === this.store.geracao();
    } finally {
      if (this.geracaoDaTroca() === geracao) this.geracaoDaTroca.set(null);
    }
  }

  /** `null` quando não havia o que gravar ou o processo em tela já é outro. */
  private async gravarOrdem(id: string, deslocamento: Deslocamento): Promise<boolean | null> {
    const processoId = this.store.processoSeletivoId();
    const ordenados = trocarPosicao(this.anexos(), id, deslocamento);
    if (!processoId || !ordenados || !this.podeEditar()) return null;
    const geracao = this.store.geracao();
    try {
      const resposta = await this.enviarOrdem(processoId, ordenados);
      return geracao === this.store.geracao() ? this.aplicarOrdem(resposta, ordenados) : null;
    } catch (erro) {
      if (geracao !== this.store.geracao()) return null;
      return this.recusarOrdem(ordenados, this.mensagens.mensagemDaFalha(erro));
    }
  }

  private enviarOrdem(processoId: string, ordenados: readonly AnexoDoEdital[]) {
    const pedido = pedidoDaNovaOrdem(ordenados);
    return firstValueFrom(this.api.definirAnexosDoEdital(processoId, pedido));
  }

  private aplicarOrdem(
    resposta: ApiResult<readonly AnexoDoEditalDto[]>,
    ordenados: readonly AnexoDoEdital[],
  ): boolean {
    if (!isApiOk(resposta))
      return this.recusarOrdem(ordenados, this.mensagens.resolve(resposta.problem).title);
    this.atualizar(reconciliarAnexos(resposta.data, this.anexos(), []));
    return true;
  }

  private recusarOrdem(ordenados: readonly AnexoDoEdital[], motivo: string): false {
    this.ordemRecusada.set({
      geracao: this.store.geracao(),
      pedida: ordenados.map((anexo) => anexo.id),
      aviso: `A nova ordem dos anexos não foi guardada. ${motivo}`,
    });
    return false;
  }

  /** Some quando a releitura mostra que o servidor ficou com a ordem pedida. */
  private avisoDaOrdem(): string[] {
    const recusada = this.ordemRecusada();
    if (!recusada || recusada.geracao !== this.store.geracao()) return [];
    const atual = this.anexos();
    const guardada = recusada.pedida.every((id, posicao) => atual[posicao]?.id === id);
    return guardada ? [] : [recusada.aviso];
  }

  async retirar(idLocalDoAnexo: string): Promise<void> {
    const anexo = this.anexos().find((a) => a.id === idLocalDoAnexo);
    if (!anexo || anexo.retirando || !this.podeEditar()) return;
    const geracao = this.store.geracao();
    this.alterar(idLocalDoAnexo, { retirando: true });
    const resultado = await this.lista.enfileirar(() => this.executarRetirada(anexo, geracao));
    if (resultado && geracao === this.store.geracao()) await this.reconciliarFalha();
  }

  private async executarRetirada(anexo: AnexoDoEdital, geracao: number): Promise<boolean> {
    const id = this.store.processoSeletivoId();
    if (!id || !this.podeEditar()) {
      this.alterar(anexo.id, { retirando: false });
      return false;
    }
    try {
      return await this.remover(anexo, id, geracao);
    } catch (erro) {
      return (
        geracao === this.store.geracao() &&
        this.falhaDeRetirada(anexo.id, this.mensagens.mensagemDaFalha(erro))
      );
    }
  }

  private async remover(anexo: AnexoDoEdital, id: string, geracao: number): Promise<boolean> {
    if (anexo.documentoAPublicarId) {
      const resposta = await firstValueFrom(
        this.api.removerDocumentoAPublicar(id, anexo.documentoAPublicarId),
      );
      if (geracao !== this.store.geracao()) return false;
      if (!isApiOk(resposta))
        return this.falhaDeRetirada(anexo.id, this.mensagens.resolve(resposta.problem).title);
    }
    this.limparAvisoDeRetirada(anexo.id);
    this.atualizar(this.anexos().filter((item) => item.id !== anexo.id));
    this.retirada.set({ geracao, id: anexo.id, nome: anexo.nome });
    return true;
  }

  private falhaDeRetirada(id: string, aviso: string): boolean {
    this.alterar(id, { retirando: false });
    const anterior = this.avisosDeRetirada();
    const geracao = this.store.geracao();
    const itens = new Map(anterior?.geracao === geracao ? anterior.itens : []);
    itens.set(id, aviso);
    this.avisosDeRetirada.set({ geracao, itens });
    return true;
  }

  private limparAvisoDeRetirada(id: string): void {
    const anterior = this.avisosDeRetirada();
    if (!anterior || anterior.geracao !== this.store.geracao()) return;
    const itens = new Map(anterior.itens);
    itens.delete(id);
    this.avisosDeRetirada.set({ ...anterior, itens });
  }

  private recusasDaListaAnteriores(): readonly RecusaOrdenada[] {
    return this.vigente()?.recusasDaLista ?? [];
  }
  private podeEditar(): boolean {
    return this.store.edicaoPermitida();
  }
  private anexos(): readonly AnexoDoEdital[] {
    return this.store.draft().publicacao.anexos;
  }
  private haNomePendente(): boolean {
    return this.anexos().some((a) => a.noServidor && a.nome !== a.noServidor.nome);
  }
  private atualizar(anexos: readonly AnexoDoEdital[]): void {
    this.store.projetarSecao('publicacao', { anexos: [...anexos] });
  }
  private alterar(id: string, alteracao: Partial<AnexoDoEdital>): void {
    this.atualizar(this.anexos().map((a) => (a.id === id ? { ...a, ...alteracao } : a)));
  }
}
