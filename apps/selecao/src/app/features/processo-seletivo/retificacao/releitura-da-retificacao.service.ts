import { Injectable, inject, signal } from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { FalhaLocalDaRetificacao } from './falha-local-da-retificacao';
import {
  LeituraDaVersaoVigente,
  type ResultadoDaReleitura,
} from './leitura-da-versao-vigente.service';
import { LeiturasEmOrdem } from '../leitura';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import type { InclusaoEmConflito } from './configuracao-preparada/conflitos-com-edicao';
import type { DataQueMudouNaBase } from './retificacao-em-edicao';

@Injectable()
export class ReleituraDaRetificacao {
  private readonly leitura = inject(LeituraDaVersaoVigente);
  private readonly publicacao = inject(PublicacaoDaRetificacao);
  private processoId: string | null = null;
  private readonly leituras = new LeiturasEmOrdem();
  readonly relendo = signal(false);
  readonly falha = signal<ProblemDetails | FalhaLocalDaRetificacao | null>(null);
  readonly inclusoesEmConflito = signal<readonly InclusaoEmConflito[]>([]);
  readonly falhaDaInclusao = signal<InclusaoEmConflito | null>(null);
  readonly datasQueMudaram = signal<readonly DataQueMudouNaBase[]>([]);
  readonly anexosSubstituidos = signal(false);
  readonly anexosNaoLidosAposEdicao = signal(false);
  readonly naoSeRetificaMais = signal(false);

  trocarProcesso(id: string): void {
    this.processoId = id;
    this.leituras.descartar();
    this.relendo.set(false);
    this.falha.set(null);
    this.limparAvisos();
    this.naoSeRetificaMais.set(false);
  }

  limparAvisos(): void {
    this.ciente();
    this.datasQueMudaram.set([]);
    this.anexosSubstituidos.set(false);
    this.anexosNaoLidosAposEdicao.set(false);
    this.falha.set(null);
  }

  ciente(): void {
    this.publicacao.edicao.confirmarVersaoAtual();
    this.inclusoesEmConflito.set([]);
  }

  incluirDeNovo(inclusao: InclusaoEmConflito): void {
    if (!this.publicacao.edicao.incluirDeNovo(inclusao)) {
      this.falhaDaInclusao.set(inclusao);
      return;
    }
    this.falhaDaInclusao.set(null);
    this.inclusoesEmConflito.update((itens) => itens.filter((item) => item !== inclusao));
    if (!this.inclusoesEmConflito().length) this.publicacao.edicao.confirmarVersaoAtual();
  }

  async carregar(): Promise<void> {
    const id = this.processoId;
    if (!id || this.relendo()) return;
    const atual = this.leituras.iniciar();
    this.relendo.set(true);
    this.falha.set(null);
    try {
      const resultado = await this.leitura.relerVersaoAtual();
      if (atual()) await this.tratar(id, atual, resultado);
    } finally {
      if (atual()) this.relendo.set(false);
    }
  }

  private async tratar(
    id: string,
    atual: () => boolean,
    resultado: ResultadoDaReleitura,
  ): Promise<void> {
    if (resultado.resultado === 'falha') this.falha.set(resultado.problema);
    if (resultado.resultado === 'naoSeRetificaMais') this.naoSeRetificaMais.set(true);
    if (resultado.resultado === 'versaoTrocada') {
      this.datasQueMudaram.set(resultado.datas);
      this.acumularInclusoes(resultado.inclusoesEmConflito);
      await this.relerAnexos(id, atual);
    }
  }

  private acumularInclusoes(inclusoes: readonly InclusaoEmConflito[]): void {
    this.inclusoesEmConflito.update((anteriores) => [...anteriores, ...inclusoes]);
  }

  private async relerAnexos(id: string, atual: () => boolean): Promise<void> {
    const arquivos = this.publicacao.arquivos;
    const estavaAlterando = arquivos.alterando();
    const substituidos = await arquivos.relerAnexosDaVersaoVigente(id);
    if (!atual()) return;
    this.anexosSubstituidos.set(substituidos);
    this.anexosNaoLidosAposEdicao.set(estavaAlterando && arquivos.leitura() === 'falha');
    this.publicacao.envio.reiniciar();
  }
}
