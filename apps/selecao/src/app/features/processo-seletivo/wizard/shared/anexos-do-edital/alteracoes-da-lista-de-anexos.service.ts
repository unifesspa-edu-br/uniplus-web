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
import {
  AVISO_LISTA_SEM_CONFERENCIA,
  ListaDeAnexosDoRascunho,
} from './lista-de-anexos-do-rascunho.service';
import {
  anexosGuardados,
  aplicarRespostaDaLista,
  pedidoDaListaDeAnexos,
} from './reconciliar-anexos';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';
import { separarRecusasDosAnexos } from '@uniplus/shared-data/envio-de-documentos';

type Registro = {
  geracao: number;
  nomes: ReadonlyMap<string, string>;
  recusas: ReadonlyMap<string, readonly RecusaOrdenada[]>;
  aviso: readonly string[];
  recusasDaLista: readonly RecusaOrdenada[];
  falha: boolean;
};

@Injectable()
export class AlteracoesDaListaDeAnexos {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly lista = inject(ListaDeAnexosDoRascunho);
  private readonly troca = inject(TrocaDeOrdemDosAnexos);
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly numeracao = inject(NumeracaoDasRespostasRecusadas);
  private readonly mensagens = inject(ProblemI18nService);
  private readonly registro = signal<Registro | null>(null);
  private readonly avisosDeRetirada = signal<{
    geracao: number;
    itens: ReadonlyMap<string, string>;
  } | null>(null);
  private readonly retirada = signal<{ geracao: number; id: string; nome: string } | null>(null);
  private gravacao: { geracao: number; promessa: Promise<void> } | null = null;
  private readonly vigente = computed(() => {
    const registro = this.registro();
    return registro?.geracao === this.store.geracao() ? registro : null;
  });
  readonly recusasPorDocumento = computed(() => {
    const registro = this.vigente();
    const resultado = new Map<string, readonly RecusaOrdenada[]>();
    for (const [id, recusas] of registro?.recusas ?? []) {
      const nome = this.lista.anexos().find((anexo) => anexo.documentoAPublicarId === id)?.nome;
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
    const anteriores = [...this.troca.aviso(), ...retiradas];
    if (!registro) return anteriores;
    const ids = new Set(this.lista.anexos().map((a) => a.documentoAPublicarId));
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
      ...(this.lista.anexos().some((a) => a.retirando) ? ['Aguarde a retirada do anexo.'] : []),
    ];
  }

  guardarNomes(): Promise<void> {
    const geracao = this.store.geracao();
    if (this.gravacao?.geracao === geracao) return this.gravacao.promessa;
    if (!this.lista.podeEditar()) return Promise.resolve();
    if (!this.haNomePendente())
      return this.vigente()?.falha ? this.reconciliarFalha() : Promise.resolve();
    const promessa = this.executarGravacao(geracao).finally(() => {
      if (this.gravacao?.promessa === promessa) this.gravacao = null;
    });
    this.gravacao = { geracao, promessa };
    return promessa;
  }

  private async executarGravacao(geracao: number): Promise<void> {
    const leu = await this.lista.enfileirar(async () => {
      const falhou = await this.gravar(geracao);
      return this.relerNaFilaSeNecessario(falhou, geracao);
    });
    this.baixarFalhaAposLeitura(leu === true, geracao);
  }

  private async relerNaFilaSeNecessario(necessario: boolean, geracao: number): Promise<boolean> {
    return necessario && geracao === this.store.geracao() && this.lista.relerNaFila();
  }

  private async reconciliarFalha(): Promise<void> {
    const geracao = this.store.geracao();
    const leu = await this.lista.reler();
    this.baixarFalhaAposLeitura(leu, geracao);
  }

  private baixarFalhaAposLeitura(leu: boolean, geracao: number): void {
    const registro = this.vigente();
    if (leu && geracao === this.store.geracao() && registro && !this.haNomePendente()) {
      this.registro.set(this.mudouOQueFoiEnviado(registro) ? null : { ...registro, falha: false });
    }
  }

  private mudouOQueFoiEnviado({ nomes }: Registro): boolean {
    const atuais = new Map(this.lista.anexos().map((a) => [a.documentoAPublicarId, a.nome]));
    return [...nomes].some(([id, enviado]) => atuais.get(id) !== enviado);
  }

  private async gravar(geracao: number): Promise<boolean> {
    const id = this.store.processoSeletivoId();
    if (!id || !this.lista.podeEditar() || !this.haNomePendente()) return false;
    if (!this.lista.podeGravarALista()) return this.recusarListaSemConferencia();
    const enviados = anexosGuardados(this.lista.anexos());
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

  private recusarListaSemConferencia(): true {
    this.falhaDeGravacao(AVISO_LISTA_SEM_CONFERENCIA);
    return true;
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
    this.lista.atualizar(aplicarRespostaDaLista(resposta.data, this.lista.anexos(), enviados));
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

  async retirar(idLocalDoAnexo: string): Promise<void> {
    const anexo = this.lista.anexos().find((a) => a.id === idLocalDoAnexo);
    if (!anexo || anexo.retirando || !this.lista.podeEditar()) return;
    const geracao = this.store.geracao();
    this.alterar(idLocalDoAnexo, { retirando: true });
    const leu = await this.lista.enfileirar(async () => {
      const resultado = await this.executarRetirada(anexo, geracao);
      return this.relerNaFilaSeNecessario(resultado, geracao);
    });
    this.baixarFalhaAposLeitura(leu === true, geracao);
  }

  private async executarRetirada(anexo: AnexoDoEdital, geracao: number): Promise<boolean> {
    const id = this.store.processoSeletivoId();
    if (!id || !this.lista.podeEditar()) {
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
    this.lista.atualizar(this.lista.anexos().filter((item) => item.id !== anexo.id));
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
  private haNomePendente(): boolean {
    return this.lista.anexos().some((a) => a.noServidor && a.nome !== a.noServidor.nome);
  }
  private alterar(id: string, alteracao: Partial<AnexoDoEdital>): void {
    this.lista.atualizar(
      this.lista.anexos().map((a) => (a.id === id ? { ...a, ...alteracao } : a)),
    );
  }
}
