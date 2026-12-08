import { Injectable, inject, signal } from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import {
  LeituraDaVersaoVigente,
  type ResultadoDaReleitura,
} from './leitura-da-versao-vigente.service';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import type { DataQueMudouNaBase } from './retificacao-em-edicao';

@Injectable()
export class ReleituraDaRetificacao {
  private readonly leitura = inject(LeituraDaVersaoVigente);
  private readonly publicacao = inject(PublicacaoDaRetificacao);
  private processoId: string | null = null;
  private geracao = 0;
  readonly relendo = signal(false);
  readonly falha = signal<ProblemDetails | null>(null);
  readonly datasQueMudaram = signal<readonly DataQueMudouNaBase[]>([]);
  readonly anexosSubstituidos = signal(false);
  readonly anexosNaoLidosAposEdicao = signal(false);
  readonly naoSeRetificaMais = signal(false);

  trocarProcesso(id: string): void {
    this.processoId = id;
    this.geracao++;
    this.relendo.set(false);
    this.falha.set(null);
    this.datasQueMudaram.set([]);
    this.anexosSubstituidos.set(false);
    this.anexosNaoLidosAposEdicao.set(false);
    this.naoSeRetificaMais.set(false);
  }

  async carregar(): Promise<void> {
    const id = this.processoId;
    if (!id || this.relendo()) return;
    const geracao = this.geracao;
    this.relendo.set(true);
    this.falha.set(null);
    try {
      const resultado = await this.leitura.relerVersaoAtual();
      if (geracao === this.geracao) await this.tratar(id, geracao, resultado);
    } finally {
      if (geracao === this.geracao) this.relendo.set(false);
    }
  }

  private async tratar(
    id: string,
    geracao: number,
    resultado: ResultadoDaReleitura,
  ): Promise<void> {
    if (resultado.resultado === 'falha') this.falha.set(resultado.problema);
    if (resultado.resultado === 'naoSeRetificaMais') this.naoSeRetificaMais.set(true);
    if (resultado.resultado === 'versaoTrocada') {
      this.datasQueMudaram.set(resultado.datas);
      await this.relerAnexos(id, geracao);
    }
  }

  private async relerAnexos(id: string, geracao: number): Promise<void> {
    const arquivos = this.publicacao.arquivos;
    const estavaAlterando = arquivos.alterando();
    const substituidos = await arquivos.relerAnexosDaVersaoVigente(id);
    if (geracao !== this.geracao) return;
    this.anexosSubstituidos.set(substituidos);
    this.anexosNaoLidosAposEdicao.set(estavaAlterando && arquivos.leitura() === 'falha');
    this.publicacao.envio.reiniciar();
  }
}
