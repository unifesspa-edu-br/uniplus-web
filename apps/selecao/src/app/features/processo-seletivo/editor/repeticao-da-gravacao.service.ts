import { effect, inject, Injectable, signal } from '@angular/core';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import {
  GravacaoDoProcesso,
  RecursoDoProcesso,
} from '../wizard/shared/gravacao/gravacao-do-processo';
import { NOMES_DAS_GRAVACOES } from '../wizard/shared/gravacao/nomes-das-gravacoes';
import { ReleituraDoSnapshot } from '../wizard/shared/releitura-do-snapshot.service';
import { ReleituraDosIdentificadores } from '../wizard/passos/cronograma/servicos/releitura-dos-identificadores.service';
import { FocoDoEditor } from './foco-do-editor.service';

@Injectable()
export class RepeticaoDaGravacao {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly gravacao = inject(GravacaoDoProcesso);
  private readonly releitura = inject(ReleituraDoSnapshot);
  private readonly identificadores = inject(ReleituraDosIdentificadores);
  private readonly foco = inject(FocoDoEditor);
  private escopoDosIdentificadores: 'fases' | 'etapas' | null = null;
  readonly mensagemDaGravacao = signal('');
  readonly recusaDaGravacao = signal(false);
  private avisoPendente: { recurso: RecursoDoProcesso; passo: string } | null = null;
  private mensagemDaResposta = '';
  private respostaRecusada = false;

  constructor() {
    effect(() => {
      this.store.geracao();
      this.mensagemDaGravacao.set('');
      this.recusaDaGravacao.set(false);
      this.mensagemDaResposta = '';
      this.respostaRecusada = false;
      this.escopoDosIdentificadores = null;
      this.avisoPendente = null;
    });
  }

  async repetirGravacao(): Promise<void> {
    const recurso = this.gravacao.gravacaoSemResposta();
    const passo = this.gravacao.passoDaGravacaoPendente();
    if (recurso === null || passo === null || this.store.operacaoEmAndamento()) return;
    await this.executarRepeticao(recurso, passo);
  }

  private async executarRepeticao(recurso: RecursoDoProcesso, passo: string): Promise<void> {
    const partes = this.gravacao.partesGravadasAntesDaPendencia();
    this.store.salvando.set(true);
    const geracao = this.store.geracao();
    try {
      const resultado = await this.gravacao.repetirGravacaoPendente();
      if (resultado === null || geracao !== this.store.geracao() || respostaInconclusiva(resultado))
        return;
      await this.concluirResposta(recurso, resultado, geracao, { passo, partes });
    } finally {
      if (geracao === this.store.geracao()) this.store.salvando.set(false);
    }
  }

  private concluirResposta(
    recurso: RecursoDoProcesso,
    resultado: Exclude<Awaited<ReturnType<GravacaoDoProcesso['repetirGravacaoPendente']>>, null>,
    geracao: number,
    contexto: { passo: string; partes: readonly RecursoDoProcesso[] },
  ): Promise<void> {
    this.avisoPendente = resultado.ok ? { recurso, passo: contexto.passo } : null;
    this.escopoDosIdentificadores = resultado.ok ? escopoDoCronograma(recurso) : null;
    const motivo = resultado.ok ? null : (resultado.problem.detail ?? resultado.problem.title);
    return this.concluirRepeticao(recurso, motivo, geracao, contexto);
  }

  private async concluirRepeticao(
    recurso: RecursoDoProcesso,
    motivo: string | null,
    geracao: number,
    contexto: { passo: string; partes: readonly RecursoDoProcesso[] },
  ): Promise<void> {
    this.store.releituraPendente.set(true);
    const lido = await this.relerAposRepeticao();
    if (geracao !== this.store.geracao()) return;
    if (lido) this.emitirConfirmacao();
    this.store.releituraPendente.set(!lido);
    this.apresentarResultado(recurso, motivo, contexto, lido);
  }

  private apresentarResultado(
    recurso: RecursoDoProcesso,
    motivo: string | null,
    contexto: { passo: string; partes: readonly RecursoDoProcesso[] },
    lido: boolean,
  ): void {
    this.respostaRecusada = motivo !== null;
    this.mensagemDaResposta = mensagemDaRepeticao(recurso, motivo, contexto);
    this.recusaDaGravacao.set(motivo !== null || !lido);
    this.mensagemDaGravacao.set(mensagemComLeitura(this.mensagemDaResposta, lido));
    this.foco.focarResultadoDaGravacao();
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
    this.mensagemDaGravacao.set(this.mensagemDaResposta);
    this.recusaDaGravacao.set(this.respostaRecusada);
    this.foco.focarResultadoDaGravacao();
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

function mensagemDaRepeticao(
  recurso: RecursoDoProcesso,
  motivo: string | null,
  contexto: { passo: string; partes: readonly RecursoDoProcesso[] },
): string {
  const nomes = NOMES_DAS_GRAVACOES[recurso];
  return motivo === null
    ? `Foi concluída a gravação: ${nomes.oQue}. Falta gravar novamente o passo ${contexto.passo} para concluir o restante.`
    : `${mensagemDasPartesGravadas(contexto.partes)}A gravação de ${nomes.oQue} foi recusada. Motivo: ${motivo} Grave novamente o passo ${contexto.passo} para concluir o restante.`;
}

function mensagemDasPartesGravadas(partes: readonly RecursoDoProcesso[]): string {
  if (partes.length === 0) return '';
  const nomes = [...new Set(partes)].map((parte) => NOMES_DAS_GRAVACOES[parte].oQue);
  return `Já foi gravado: ${nomes.join(', ')}. `;
}

function mensagemComLeitura(mensagem: string, lido: boolean): string {
  return lido
    ? mensagem
    : `${mensagem} Não foi possível reler o processo. Tente novamente a leitura antes de editar.`;
}
