import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
} from '@angular/core';
import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';

import { ehRecusaSoDaAcao } from '../../../acesso/recusa-de-acesso';
import { LeituraDoCadastro, retiradaPorFaltaDeAcesso } from '../cadastro/leitura-do-cadastro';
import { DevolucaoDoCadastro } from './devolucao-do-cadastro';
import { DevolverCadastroDialogComponent } from './devolver-cadastro-dialog.component';

/**
 * A devolução do cadastro para nova análise, para quem a API diz que conduz a banca: o botão, o
 * que impede e o diálogo com a justificativa.
 */
@Component({
  selector: 'sel-devolver-cadastro',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective, DevolverCadastroDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './devolver-cadastro.component.html',
})
export class DevolverCadastroComponent {
  private readonly devolucao = inject(DevolucaoDoCadastro);
  protected readonly leitura = inject(LeituraDoCadastro);
  protected readonly aberto = signal(false);
  /** Depois de um envio aceito ou recusado, o que a página lê além do cadastro pode ter mudado. */
  readonly cadastroMudou = output<void>();
  /** Ausente para quem não conduz a banca: nada da devolução aparece. */
  protected readonly conhecida = computed(() => this.leitura.cadastro()?.podeDevolver != null);
  /** O envio sem resposta se repete mesmo que a releitura diga que já não se pode devolver. */
  protected readonly podeAbrir = computed(
    () => !!this.leitura.cadastro()?.podeDevolver || !!this.devolucao.envio.semConfirmacao(),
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
    effect(() => {
      this.leitura.emTela();
      untracked(() => this.recomecar());
    });
    // Sem acesso ao cadastro, ou sem conduzir a banca, não há o que enviar nem o que perder.
    effect(() => {
      const perdeu = this.leitura.cadastro() !== null && !this.conhecida();
      if (perdeu || this.leitura.retirada()) untracked(() => this.recomecar());
    });
  }

  protected acionar(): void {
    if (!this.podeAbrir()) return;
    // A recusa de um envio anterior não volta com o diálogo reaberto.
    if (!this.devolucao.envio.semConfirmacao()) this.devolucao.descartar();
    this.aberto.set(true);
  }

  protected concluir(): void {
    this.leitura.concluirAcao('Cadastro devolvido para nova análise.');
    this.cadastroMudou.emit();
  }

  protected reagirARecusa(): void {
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

  private recomecar(): void {
    this.devolucao.descartar();
    this.aberto.set(false);
  }
}
