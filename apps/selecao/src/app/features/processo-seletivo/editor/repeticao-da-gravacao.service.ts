import { effect, inject, Injectable, signal } from '@angular/core';
import { ehFalhaDoServidor, motivoDaRecusa, type ProblemDetails } from '@uniplus/shared-core/http';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import type { ErroDoPasso } from '../wizard/processo-seletivo.models';
import {
  GravacaoDoProcesso,
  RecursoDoProcesso,
} from '../wizard/shared/gravacao/gravacao-do-processo';
import { NOMES_DAS_GRAVACOES } from '../wizard/shared/gravacao/nomes-das-gravacoes';
import { confirmarNaPrimeiraCausa } from '../wizard/shared/recusas/confirmacao-da-gravacao';
import { recusaDoServidor } from '../wizard/shared/gravacao/recusa-do-servidor';
import { resumoDaGravacaoRecusada } from '../wizard/shared/recusas/texto-da-recusa-no-resumo';
import { ReleituraDoSnapshot } from '../wizard/shared/releitura-do-snapshot.service';
import { ReleituraDosIdentificadores } from '../wizard/passos/cronograma/servicos/releitura-dos-identificadores.service';
import { ConducaoDoWizard } from './conducao-do-wizard.service';
import { FocoDoEditor } from './foco-do-editor.service';

const RELEITURA_FALHOU =
  'Não foi possível reler o processo. Tente novamente a leitura antes de editar.';

/** O pedido repetido: o recurso, o passo de origem e o que a tela tinha antes de o enviar. */
interface GravacaoRepetida {
  readonly recurso: RecursoDoProcesso;
  readonly passo: string;
  readonly partes: readonly RecursoDoProcesso[];
  readonly caixaAnterior: ErroDoPasso | null;
}

type RecusaDaRepeticao = GravacaoRepetida & { readonly problema: ProblemDetails };

type RespostaDaRepeticao = Exclude<
  Awaited<ReturnType<GravacaoDoProcesso['repetirGravacaoPendente']>>,
  null
>;

@Injectable()
export class RepeticaoDaGravacao {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly gravacao = inject(GravacaoDoProcesso);
  private readonly releitura = inject(ReleituraDoSnapshot);
  private readonly identificadores = inject(ReleituraDosIdentificadores);
  private readonly foco = inject(FocoDoEditor);
  private readonly conducao = inject(ConducaoDoWizard);
  private escopoDosIdentificadores: 'fases' | 'etapas' | null = null;
  readonly mensagemDaGravacao = signal('');
  readonly releituraFalhou = signal(false);
  private avisoPendente: { recurso: RecursoDoProcesso; passo: string } | null = null;
  private mensagemDoAceite = '';
  private recusaAMostrar: RecusaDaRepeticao | null = null;

  constructor() {
    effect(() => {
      this.store.geracao();
      this.mensagemDaGravacao.set('');
      this.releituraFalhou.set(false);
      this.mensagemDoAceite = '';
      this.recusaAMostrar = null;
      this.escopoDosIdentificadores = null;
      this.avisoPendente = null;
    });
  }

  async repetirGravacao(): Promise<void> {
    const recurso = this.gravacao.gravacaoSemResposta();
    const passo = this.gravacao.passoDaGravacaoPendente();
    if (recurso === null || passo === null || this.store.operacaoEmAndamento()) return;
    const partes = this.gravacao.partesGravadasAntesDaPendencia();
    const caixaAnterior = this.store.erroDoPasso();
    await this.executarRepeticao({ recurso, passo, partes, caixaAnterior });
  }

  private async executarRepeticao(repetida: GravacaoRepetida): Promise<void> {
    this.store.salvando.set(true);
    const geracao = this.store.geracao();
    try {
      const resposta = await this.gravacao.repetirGravacaoPendente();
      if (resposta === null || geracao !== this.store.geracao() || respostaInconclusiva(resposta))
        return;
      this.receberResposta(repetida, resposta);
      await this.relerAposResposta(geracao);
    } finally {
      if (geracao === this.store.geracao()) this.store.salvando.set(false);
    }
  }

  private receberResposta(repetida: GravacaoRepetida, resposta: RespostaDaRepeticao): void {
    if (resposta.ok) return this.receberAceite(repetida);
    this.avisoPendente = null;
    this.escopoDosIdentificadores = null;
    this.mensagemDoAceite = '';
    this.recusaAMostrar = { ...repetida, problema: resposta.problem };
  }

  private receberAceite({ recurso, passo, caixaAnterior }: GravacaoRepetida): void {
    if (this.store.erroDoPasso() === caixaAnterior) this.store.definirErroDoPasso(null);
    this.avisoPendente = { recurso, passo };
    this.escopoDosIdentificadores = escopoDoCronograma(recurso);
    this.mensagemDoAceite = `Foi concluída a gravação: ${NOMES_DAS_GRAVACOES[recurso].oQue}. Falta gravar novamente o passo ${passo} para concluir o restante.`;
    this.recusaAMostrar = null;
  }

  private async relerAposResposta(geracao: number): Promise<void> {
    this.store.releituraPendente.set(true);
    const lido = await this.relerAposRepeticao();
    if (geracao !== this.store.geracao()) return;
    if (lido) this.emitirConfirmacao();
    this.store.releituraPendente.set(!lido);
    this.apresentarResultado(lido);
  }

  private apresentarResultado(lido: boolean): void {
    this.releituraFalhou.set(!lido);
    const falha = lido ? '' : RELEITURA_FALHOU;
    this.mensagemDaGravacao.set([this.mensagemDoAceite, falha].filter(Boolean).join(' '));
    if (this.recusaAMostrar === null) return this.foco.focarResultadoDaGravacao();
    this.mostrarRecusa(this.recusaAMostrar);
    // Sem a releitura, a recusa é mostrada de novo quando ela der certo.
    if (lido) this.recusaAMostrar = null;
  }

  private mostrarRecusa(recusa: RecusaDaRepeticao): void {
    const indice = this.store.labels.findIndex((rotulo) => rotulo === recusa.passo);
    this.conducao.mostrarRecusaDoPasso(
      recusaDoServidor(recusa.problema, linhasDaRecusa(recusa)),
      indice < 0 ? undefined : indice,
    );
    this.gravacao.recusarRepeticao({ recurso: recusa.recurso, passo: recusa.passo });
  }

  async tentarReleitura(): Promise<void> {
    if (this.store.operacaoEmAndamento()) return;
    this.store.salvando.set(true);
    const geracao = this.store.geracao();
    try {
      if ((await this.relerAposRepeticao()) && geracao === this.store.geracao()) {
        this.concluirReleitura();
      }
    } finally {
      if (geracao === this.store.geracao()) this.store.salvando.set(false);
    }
  }

  private concluirReleitura(): void {
    this.emitirConfirmacao();
    this.store.releituraPendente.set(false);
    this.apresentarResultado(true);
  }

  private emitirConfirmacao(): void {
    if (this.avisoPendente === null) return;
    this.gravacao.confirmarRepeticao(this.avisoPendente);
    this.avisoPendente = null;
  }

  private async relerAposRepeticao(): Promise<boolean> {
    if ((await this.releitura.reler()) !== 'lida') return false;
    const escopo = this.escopoDosIdentificadores;
    if (escopo === null) return true;
    const processoId = this.store.processoSeletivoId();
    if (processoId === null) return false;
    const geracao = this.store.geracao();
    const resultado = await this.identificadores.recolher(processoId, escopo);
    if (geracao !== this.store.geracao() || resultado === 'falha') return false;
    this.escopoDosIdentificadores = null;
    return true;
  }
}

function respostaInconclusiva(resultado: { ok: boolean; inconclusiva?: boolean }): boolean {
  return !resultado.ok && resultado.inconclusiva === true;
}

function escopoDoCronograma(recurso: RecursoDoProcesso): 'fases' | 'etapas' | null {
  if (recurso === 'cronograma') return 'fases';
  if (recurso === 'etapas') return 'etapas';
  return null;
}

/**
 * Uma linha por causa; a primeira abre com o que já foi gravado, o que foi recusado e o passo a
 * gravar de novo. O corpo enviado não é exposto, por isso as causas não nomeiam o campo.
 */
function linhasDaRecusa({ recurso, passo, partes, problema }: RecusaDaRepeticao): string[] {
  const errors = ehFalhaDoServidor(problema.status) ? [] : problema.errors;
  const causas = resumoDaGravacaoRecusada(
    { ...problema, errors },
    { doCodigo: null, motivo: () => motivoDaRecusa(problema) },
    undefined,
    'causas recebidas',
  );
  const recusada = `Foi recusada a gravação: ${NOMES_DAS_GRAVACOES[recurso].oQue}. Grave novamente o passo ${passo} para concluir o restante.`;
  return confirmarNaPrimeiraCausa(`${mensagemDasPartesGravadas(partes)}${recusada}`, causas);
}

function mensagemDasPartesGravadas(partes: readonly RecursoDoProcesso[]): string {
  if (partes.length === 0) return '';
  const nomes = [...new Set(partes)].map((parte) => NOMES_DAS_GRAVACOES[parte].oQue);
  return `Já foi gravado: ${nomes.join(', ')}. `;
}
