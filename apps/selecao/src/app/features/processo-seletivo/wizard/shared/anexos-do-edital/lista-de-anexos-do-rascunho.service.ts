import { effect, inject, Injectable, signal, untracked } from '@angular/core';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { acompanharVerificacao, isApiOk, ProblemI18nService } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  FinalidadeDoDocumentoCodigo,
  type AnexoDoEditalDto,
  type DocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';
import { comPontoFinal } from '@uniplus/shared-utils';
import { firstValueFrom } from 'rxjs';

import { processoJaPublicado } from '../processo-ja-publicado';
import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { mensagensDosAnexos } from './anexos-do-edital';
import { anexoNaoGuardado, mesmaListaGuardada, reconciliarAnexos } from './reconciliar-anexos';

export const AVISO_LISTA_SEM_CONFERENCIA =
  'Não foi enviado: a lista de anexos não pôde ser conferida com o servidor. Carregue a lista de novo e repita; o que você digitou foi mantido.';

type EstadoDaLista = 'nao_lida' | 'lendo' | 'falha' | 'lida';
type Leitura = {
  anexos: readonly AnexoDoEditalDto[];
  documentos: readonly DocumentoAPublicarDto[];
};

function todosConfirmados(anexos: readonly AnexoDoEditalDto[]): boolean {
  return anexos.every((item) => item.situacao.codigo === 'CONFIRMADO');
}

@Injectable()
export class ListaDeAnexosDoRascunho {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly permissoes = inject(PermissoesService);
  private readonly problemas = inject(ProblemI18nService);
  private readonly erroInterno = signal<string | null>(null);
  readonly erro = this.erroInterno.asReadonly();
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
    this.erroInterno.set(null);
  }

  private podeLer(): boolean {
    return this.store.isLast() && this.podeConsultar();
  }

  podePublicar(): boolean {
    return this.permissoes.tem(PERMISSAO.selecao.processosPublicar);
  }

  private podeConsultar(): boolean {
    return (
      this.store.processoSeletivoId() !== null &&
      !this.store.hidratando() &&
      !processoJaPublicado(this.store.remoteSnapshot()) &&
      this.podePublicar()
    );
  }

  podeEditar(): boolean {
    return this.store.edicaoPermitida() && this.podePublicar();
  }

  podeGravarALista(): boolean {
    return this.podeEditar() && this.estado() === 'lida';
  }

  anexos() {
    return this.store.draft().publicacao.anexos;
  }

  atualizar(anexos: readonly AnexoDoEdital[]): void {
    this.store.projetarSecao('publicacao', { anexos: [...anexos] });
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

  async relerNaFila(): Promise<boolean> {
    if (this.podeConsultar()) return this.executarLeitura(false);
    this.falhou(false, 'A consulta não está disponível');
    return false;
  }

  impedimentos(): string[] {
    if (!this.podePublicar()) return [];
    return [
      ...this.impedimentoDaLeitura(),
      ...(this.pendentes() ? ['Aguarde a conclusão das alterações nos anexos do edital.'] : []),
      ...(this.anexos().some(anexoNaoGuardado)
        ? ['Há anexo ou nome de anexo ainda não guardado.']
        : []),
      ...mensagensDosAnexos(this.anexos()),
    ];
  }

  private impedimentoDaLeitura(): string[] {
    if (this.estado() === 'lida') return [];
    const falha = this.estado() === 'falha' ? this.erro() : null;
    return [falha ?? 'A lista de anexos do edital precisa ser carregada antes de publicar.'];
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
    if (id === null || !this.podeConsultar()) return null;
    const geracao = this.store.geracao();
    try {
      const resposta = await firstValueFrom(this.api.listarAnexosDoEdital(id));
      if (geracao !== this.store.geracao()) return null;
      if (!isApiOk(resposta))
        return this.falhou(ignorarFalha, this.problemas.resolve(resposta.problem).title);
      return await this.completarLeitura(id, resposta.data, ignorarFalha);
    } catch (erro) {
      return this.falhaNaGeracao(geracao, ignorarFalha, erro);
    }
  }

  private falhaNaGeracao(geracao: number, ignorarFalha: boolean, erro: unknown): null {
    return geracao === this.store.geracao()
      ? this.falhou(ignorarFalha, this.problemas.mensagemDaFalha(erro))
      : null;
  }

  private async completarLeitura(
    id: string,
    anexos: readonly AnexoDoEditalDto[],
    ignorarFalha: boolean,
  ): Promise<Leitura | null> {
    if (todosConfirmados(anexos)) return { anexos, documentos: [] };
    const geracao = this.store.geracao();
    const resposta = await firstValueFrom(
      this.api.listarDocumentosAPublicar(id, FinalidadeDoDocumentoCodigo.ANEXO_DO_EDITAL),
    );
    if (geracao !== this.store.geracao()) return null;
    if (!isApiOk(resposta))
      return this.falhou(ignorarFalha, this.problemas.resolve(resposta.problem).title);
    return { anexos, documentos: resposta.data };
  }

  private falhou(ignorarFalha: boolean, mensagem: string): null {
    if (!ignorarFalha) {
      const motivo = comPontoFinal(mensagem);
      this.erroInterno.set(
        `Não foi possível ler os anexos do edital. ${motivo} A publicação fica impedida até a lista carregar.`,
      );
      this.estadoInterno.set('falha');
    }
    return null;
  }

  private aplicarLeitura(leitura: Leitura): void {
    this.store.projetarSecao('publicacao', {
      anexos: reconciliarAnexos(leitura.anexos, this.anexos(), leitura.documentos),
    });
    this.erroInterno.set(null);
    this.estadoInterno.set('lida');
  }
}
