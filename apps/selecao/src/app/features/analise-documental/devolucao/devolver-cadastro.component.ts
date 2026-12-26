import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import { ehRecusaSoDaAcao } from '../../../acesso/recusa-de-acesso';
import type { ResultadoDoEnvio } from '../../comum-das-bancas/envio-conferido';
import { SituacaoDoEnvioComponent } from '../../comum-das-bancas/situacao-do-envio.component';
import {
  EscritosPorCopiarComponent,
  type EscritoPorCopiar,
} from '../cadastro/escritos-por-copiar.component';
import { LeituraDoCadastro, retiradaPorFaltaDeAcesso } from '../cadastro/leitura-do-cadastro';
import {
  CADASTRO_DEVOLVIDO,
  DEVOLUCAO_SEM_ACESSO,
  DevolucaoDoCadastro,
  MENSAGENS_DA_DEVOLUCAO,
} from './devolucao-do-cadastro';
import { DevolverCadastroDialogComponent } from './devolver-cadastro-dialog.component';

/**
 * A devolução do cadastro para nova análise, para quem a API diz que conduz a banca: o botão, o
 * que impede e o diálogo com a justificativa.
 */
@Component({
  selector: 'sel-devolver-cadastro',
  standalone: true,
  imports: [
    IndisponivelPeloMotivoDirective,
    DevolverCadastroDialogComponent,
    EscritosPorCopiarComponent,
    SituacaoDoEnvioComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './devolver-cadastro.component.html',
})
export class DevolverCadastroComponent {
  protected readonly devolucao = inject(DevolucaoDoCadastro);
  private readonly dialogo = viewChild(DevolverCadastroDialogComponent);
  protected readonly mensagens = MENSAGENS_DA_DEVOLUCAO;
  protected readonly leitura = inject(LeituraDoCadastro);
  protected readonly aberto = signal(false);
  /** Depois de um envio aceito ou recusado, o que a página lê além do cadastro pode ter mudado. */
  readonly cadastroMudou = output<void>();
  /** A justificativa que o diálogo fechado por uma consulta já não mostra. */
  protected readonly paraCopiar = computed<readonly EscritoPorCopiar[]>(() => {
    const texto = this.devolucao.textoGuardado();
    return texto ? [{ titulo: 'Justificativa', linhas: [texto] }] : [];
  });
  /** Ausente para quem não conduz a banca: nada da devolução aparece. */
  protected readonly conhecida = computed(() => this.leitura.cadastro()?.podeDevolver != null);
  /** Sem saber o resultado, quem conduz abre o diálogo mesmo que já não possa devolver. */
  protected readonly podeAbrir = computed(
    () =>
      !!this.leitura.cadastro()?.podeDevolver ||
      (this.conhecida() && this.devolucao.envio.emAndamento()),
  );
  /** Os motivos de quem conduz e não pode devolver agora; nulo quando pode. */
  protected readonly impedimentos = computed(() => {
    const cadastro = this.leitura.cadastro();
    if (!cadastro || cadastro.podeDevolver) return null;
    const mensagens = (cadastro.impedimentosDaDevolucao ?? []).map(({ mensagem }) => mensagem);
    return mensagens.length > 0 ? mensagens : ['Não é possível devolver este cadastro agora.'];
  });
  /** Impedida, a ação só aparece no cadastro concluído, para dizer o motivo. */
  protected readonly oferecida = computed(() => {
    const cadastro = this.leitura.cadastro();
    if (this.podeAbrir()) return true;
    const concluido = cadastro?.situacao === SituacaoDoCadastroCodigo.CONCLUIDA;
    return concluido && this.conhecida();
  });

  constructor() {
    this.devolucao.envio.acompanhar((resultado) => this.reagir(resultado));
    inject(DestroyRef).onDestroy(() => this.devolucao.envio.descartar());
    effect(() => {
      this.leitura.emTela();
      untracked(() => this.recomecar());
    });
    effect(() => {
      if (this.leitura.retirada()) untracked(() => this.encerrarAcesso());
    });
    effect(() => {
      const perdeu = this.leitura.cadastro() !== null && !this.conhecida();
      if (perdeu) untracked(() => this.fecharPorNaoConduzir());
    });
  }

  protected acionar(): void {
    if (!this.podeAbrir()) return;
    // A recusa de um envio anterior não volta com o diálogo reaberto.
    if (!this.devolucao.envio.emAndamento()) this.devolucao.descartar();
    this.aberto.set(true);
  }

  protected mudarAbertura(aberto: boolean): void {
    this.aberto.set(aberto);
    if (aberto) return;
    // Sem saber o resultado, fechar não desiste: o que foi enviado não se perde.
    if (this.devolucao.envio.emAndamento()) this.devolucao.guardarOEscrito();
    // Fechar sem o cadastro aparecer devolvido desiste da devolução.
    if (this.devolucao.envio.situacao() === 'nao-registrado') this.devolucao.envio.descartar();
  }

  private reagir(resultado: ResultadoDoEnvio): void {
    if (resultado === 'aceito') this.concluir('Cadastro devolvido para nova análise.');
    else if (resultado === 'registrado') this.concluir(CADASTRO_DEVOLVIDO);
    else if (resultado === 'recusado' || resultado === 'nao-registrado') this.reagirARecusa();
    else if (resultado === 'diferente') this.mostrarOQueVale();
    else if (resultado === 'sem-acesso') this.leitura.informarNaRetirada(DEVOLUCAO_SEM_ACESSO);
  }

  /** Depois da retirada, nada se lê de novo: fica só a notícia da devolução. */
  private concluir(aviso: string): void {
    if (this.leitura.retirada()) {
      this.leitura.informarNaRetirada(CADASTRO_DEVOLVIDO);
      return;
    }
    this.devolucao.guardarOQueNaoFoiEnviado();
    this.dialogo()?.fecharSemDevolverOFoco();
    this.devolucao.rascunho.set('');
    this.leitura.concluirAcao(aviso);
    this.cadastroMudou.emit();
  }

  private mostrarOQueVale(): void {
    this.devolucao.guardarOEscrito();
    this.dialogo()?.fecharSemDevolverOFoco();
    this.reler();
  }

  private reagirARecusa(): void {
    // O diálogo aberto já mostra o texto: cancelar passa a desistir dele.
    if (this.aberto()) this.devolucao.textoGuardado.set('');
    const problema = this.devolucao.envio.recusa()?.problema ?? null;
    if (problema && ehRecusaSoDaAcao(problema)) {
      void this.conferirAcesso();
      return;
    }
    const retirada = retiradaPorFaltaDeAcesso(problema);
    if (retirada) this.leitura.retirar(retirada);
    else this.reler();
  }

  private async conferirAcesso(): Promise<void> {
    if (await this.leitura.conferirAcesso()) this.cadastroMudou.emit();
  }

  private reler(): void {
    this.leitura.reler();
    this.cadastroMudou.emit();
  }

  private encerrarAcesso(): void {
    this.aberto.set(false);
    this.devolucao.esquecerOEscrito();
    this.devolucao.envio.encerrarAcesso();
  }

  /** Quem deixa de conduzir a banca não envia, mas ainda fica sabendo do que enviou. */
  private fecharPorNaoConduzir(): void {
    this.devolucao.guardarOEscrito();
    this.aberto.set(false);
    this.devolucao.rascunho.set('');
    const situacao = this.devolucao.envio.situacao();
    if (situacao === 'livre' || situacao === 'nao-registrado') this.devolucao.envio.descartar();
  }

  private recomecar(): void {
    this.devolucao.descartar();
    this.aberto.set(false);
  }
}
