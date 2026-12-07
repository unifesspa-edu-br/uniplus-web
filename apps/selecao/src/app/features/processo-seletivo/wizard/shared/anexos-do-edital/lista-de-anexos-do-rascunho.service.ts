import { effect, inject, Injectable, signal, untracked } from '@angular/core';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { acompanharVerificacao, isApiOk } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  FinalidadeDoDocumentoCodigo,
  type AnexoDoEditalDto,
  type DocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { processoJaPublicado } from '../../passos/revisao/servicos/publicacao-do-processo.service';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { mensagensDosAnexos } from './anexos-do-edital';
import { anexoNaoGuardado, mesmaListaGuardada, reconciliarAnexos } from './reconciliar-anexos';

type EstadoDaLista = 'nao_lida' | 'lendo' | 'falha' | 'lida';
type Leitura = {
  anexos: readonly AnexoDoEditalDto[];
  documentos: readonly DocumentoAPublicarDto[];
};

@Injectable()
export class ListaDeAnexosDoRascunho {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly permissoes = inject(PermissoesService);
  private readonly estadoInterno = signal<EstadoDaLista>('nao_lida');
  private readonly pendentes = signal(0);
  private geracaoDaFila = this.store.geracao();
  private fila: Promise<void> = Promise.resolve();
  readonly estado = this.estadoInterno.asReadonly();

  constructor() {
    effect(() => {
      this.store.geracao();
      untracked(() => this.atualizarGeracao());
    });
    effect(() => {
      if (this.podeLer() && this.estado() === 'nao_lida') untracked(() => void this.ler());
    });
    acompanharVerificacao({
      haArquivoEmVerificacao: () =>
        this.podeLer() && this.anexos().some((a) => a.fase === 'verificando'),
      consultar: () => this.enfileirar(() => this.executarLeitura(true)),
    });
  }

  private atualizarGeracao(): void {
    const geracao = this.store.geracao();
    if (geracao === this.geracaoDaFila) return;
    this.geracaoDaFila = geracao;
    this.fila = Promise.resolve();
    this.pendentes.set(0);
    this.estadoInterno.set('nao_lida');
  }

  private podeLer(): boolean {
    return (
      this.store.processoSeletivoId() !== null &&
      this.store.isLast() &&
      !this.store.hidratando() &&
      !processoJaPublicado(this.store.remoteSnapshot()) &&
      this.permissoes.tem(PERMISSAO.selecao.processosPublicar)
    );
  }

  private anexos() {
    return this.store.draft().publicacao.anexos;
  }

  async enfileirar<T>(tarefa: () => Promise<T>): Promise<T | undefined> {
    this.atualizarGeracao();
    const geracao = this.geracaoDaFila;
    this.pendentes.update((valor) => valor + 1);
    const resultado = this.fila.then(async () => {
      if (geracao !== this.store.geracao()) return undefined;
      const valor = await tarefa();
      return geracao === this.store.geracao() ? valor : undefined;
    });
    this.fila = resultado.then(
      () => undefined,
      () => undefined,
    );
    return this.terminarTarefa(resultado, geracao);
  }

  private async terminarTarefa<T>(resultado: Promise<T>, geracao: number): Promise<T> {
    try {
      return await resultado;
    } finally {
      if (geracao === this.store.geracao()) this.pendentes.update((valor) => valor - 1);
    }
  }

  async aguardarPendentes(): Promise<void> {
    this.atualizarGeracao();
    await this.fila;
  }

  async ler(): Promise<boolean> {
    if (!this.podeLer()) return false;
    this.estadoInterno.set('lendo');
    return (await this.enfileirar(() => this.executarLeitura(false))) ?? false;
  }

  async reler(): Promise<boolean> {
    if (!this.podeLer()) return false;
    return (await this.enfileirar(() => this.executarLeitura(false))) ?? false;
  }

  impedimentos(): string[] {
    if (!this.permissoes.tem(PERMISSAO.selecao.processosPublicar)) return [];
    return [
      ...(this.estado() === 'lida'
        ? []
        : ['A lista de anexos do edital precisa ser carregada antes de publicar.']),
      ...(this.pendentes() ? ['Aguarde a conclusão das alterações nos anexos do edital.'] : []),
      ...(this.anexos().some(anexoNaoGuardado)
        ? ['Há anexo ou nome de anexo ainda não guardado.']
        : []),
      ...mensagensDosAnexos(this.anexos()),
    ];
  }

  async conferirAntesDePublicar(): Promise<boolean> {
    if (!this.podeLer()) return false;
    return (
      (await this.enfileirar(async () => {
        const geracao = this.store.geracao();
        const leitura = await this.obterLeitura();
        if (leitura === null || geracao !== this.store.geracao()) return false;
        const iguais = mesmaListaGuardada(this.anexos(), leitura.anexos);
        this.aplicarLeitura(leitura);
        return iguais;
      })) ?? false
    );
  }

  private async executarLeitura(ignorarFalha: boolean): Promise<boolean> {
    const geracao = this.store.geracao();
    const leitura = await this.obterLeitura(ignorarFalha);
    if (leitura === null || geracao !== this.store.geracao()) return false;
    this.aplicarLeitura(leitura);
    return true;
  }

  private async obterLeitura(ignorarFalha = false): Promise<Leitura | null> {
    const id = this.store.processoSeletivoId();
    const geracao = this.store.geracao();
    if (id === null || !this.podeLer()) return null;
    try {
      const resposta = await firstValueFrom(this.api.listarAnexosDoEdital(id));
      if (geracao !== this.store.geracao()) return null;
      if (!isApiOk(resposta)) return this.falhou(ignorarFalha);
      return await this.completarLeitura(id, resposta.data, ignorarFalha);
    } catch {
      return geracao === this.store.geracao() ? this.falhou(ignorarFalha) : null;
    }
  }

  private async completarLeitura(
    id: string,
    anexos: readonly AnexoDoEditalDto[],
    ignorarFalha: boolean,
  ): Promise<Leitura | null> {
    const geracao = this.store.geracao();
    const documentos = await this.documentosNaoConfirmados(id, anexos);
    if (geracao !== this.store.geracao()) return null;
    return documentos === null ? this.falhou(ignorarFalha) : { anexos, documentos };
  }

  private async documentosNaoConfirmados(id: string, anexos: readonly AnexoDoEditalDto[]) {
    if (anexos.every((item) => item.situacao.codigo === 'CONFIRMADO')) return [];
    const resposta = await firstValueFrom(
      this.api.listarDocumentosAPublicar(id, FinalidadeDoDocumentoCodigo.ANEXO_DO_EDITAL),
    );
    return isApiOk(resposta) ? resposta.data : null;
  }

  private falhou(ignorarFalha: boolean): null {
    if (!ignorarFalha) this.estadoInterno.set('falha');
    return null;
  }

  private aplicarLeitura(leitura: Leitura): void {
    this.store.projetarSecao('publicacao', {
      anexos: reconciliarAnexos(leitura.anexos, this.anexos(), leitura.documentos),
    });
    this.estadoInterno.set('lida');
  }
}
