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
import { motivoDaInclusao } from './configuracao-preparada/recuperacao-de-inclusao';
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
  readonly preenchimentoDescartado = signal(false);
  readonly identificadorDescartado = signal<string | null>(null);
  readonly arquivoDescartado = signal(false);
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
    this.limparAvisosDaConfiguracao();
    this.anexosSubstituidos.set(false);
    this.anexosNaoLidosAposEdicao.set(false);
    this.falha.set(null);
  }

  /** Retira os avisos sobre a configuração em edição; os que tratam dos anexos continuam. */
  limparAvisosDaConfiguracao(): void {
    this.ciente();
    this.datasQueMudaram.set([]);
    this.preenchimentoDescartado.set(false);
    this.identificadorDescartado.set(null);
    this.arquivoDescartado.set(false);
  }

  ciente(): void {
    this.publicacao.edicao.confirmarVersaoAtual();
    this.inclusoesEmConflito.set([]);
  }

  incluirDeNovo(inclusao: InclusaoEmConflito): void {
    if (this.faseEmConflito(inclusao) || !this.publicacao.edicao.incluirDeNovo(inclusao)) {
      this.falhaDaInclusao.set(inclusao);
      return;
    }
    this.falhaDaInclusao.set(null);
    this.inclusoesEmConflito.update((itens) =>
      itens.filter((item) => item !== inclusao && !this.vinculoRecuperado(item, inclusao)),
    );
    if (!this.inclusoesEmConflito().length) this.publicacao.edicao.confirmarVersaoAtual();
  }

  private vinculoRecuperado(item: InclusaoEmConflito, inclusao: InclusaoEmConflito): boolean {
    if (item.parte !== 'formulario' || inclusao.parte !== 'etapa') return false;
    const formulario = this.publicacao.edicao
      .documento()
      ?.formularios?.find((atual) => atual.codigo === item.chave);
    const pendente = this.publicacao.edicao
      .inclusoesPendentes()
      ?.formularios?.find((anterior) => anterior.codigo === item.chave);
    return (
      formulario?.etapaProdutoraChave === inclusao.chave &&
      pendente?.etapaProdutoraChave === inclusao.chave
    );
  }

  motivoDaInclusao(inclusao: InclusaoEmConflito): string {
    const atual = this.publicacao.edicao.documento();
    const pendente = this.publicacao.edicao.inclusoesPendentes();
    const fase = this.faseEmConflito(inclusao);
    if (fase) return `A fase de destino mudou: ${fase.nome}.`;
    return (
      (atual && pendente && motivoDaInclusao(atual, pendente, inclusao)) ||
      'Não foi possível incluir esta parte. Confira suas alterações.'
    );
  }

  private faseEmConflito(inclusao: InclusaoEmConflito): InclusaoEmConflito | undefined {
    if (inclusao.parte !== 'etapa') return undefined;
    const edicao = this.publicacao.edicao;
    const etapa = edicao
      .inclusoesPendentes()
      ?.etapas?.find((item) => item.chave === inclusao.chave);
    const chave = etapa?.faseChave;
    if (!edicao.documento()?.cronograma?.fases?.some((fase) => fase.chave === chave))
      return undefined;
    return this.inclusoesEmConflito().find((item) => item.parte === 'fase' && item.chave === chave);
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
      this.registrarTroca(resultado);
      await this.relerAnexos(id, atual);
    }
  }

  private registrarTroca(
    resultado: Extract<ResultadoDaReleitura, { resultado: 'versaoTrocada' }>,
  ): void {
    this.datasQueMudaram.set(resultado.datas);
    this.preenchimentoDescartado.update(
      (anterior) => anterior || resultado.preenchimentoDescartado === true,
    );
    this.identificadorDescartado.set(resultado.identificadorDescartado ?? null);
    this.arquivoDescartado.update((anterior) => anterior || resultado.arquivoDescartado === true);
    this.acumularInclusoes(resultado.inclusoesEmConflito);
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
