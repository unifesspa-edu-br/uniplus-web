import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { Operacao } from './gravacao-da-inscricao.tipo';
import type { RecusaDoResumo } from './preenchimento-dos-formularios';

/**
 * O fim da tela de inscrição: o que ainda impede o envio e os botões de
 * salvar o rascunho, sair depois de salvar e enviar. Os botões indisponíveis continuam focáveis e marcam a gravação em
 * curso, para o foco não sair do que foi acionado.
 */
@Component({
  selector: 'ptl-acoes-da-inscricao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './acoes-da-inscricao.component.html',
  styleUrl: './acoes-da-inscricao.component.css',
})
export class AcoesDaInscricaoComponent {
  /** Só o que se resolve aqui; a contagem de pendências não se repete no fechamento. */
  readonly motivoDoEnvioBloqueado = input<string | null>(null);
  readonly faltaCorrigir = input(false);
  /** As recusas do envio, de todos os formulários, na ordem da API. */
  readonly recusas = input<readonly RecusaDoResumo[]>([]);
  /** Só com mais de um formulário o resumo diz de qual é cada linha. */
  readonly comVariosFormularios = input(false);
  /** O processo com mais de uma oferta pede o curso antes de seguir. */
  readonly semCurso = input(false);
  readonly enviada = input(false);
  /** Uma gravação ou releitura em andamento, ou a página que precisa ser recarregada. */
  readonly bloqueada = input(false);
  readonly operacao = input<Operacao | null>(null);

  readonly salvar = output<void>();
  readonly salvarESair = output<void>();
  readonly enviar = output<void>();
  readonly irAoCurso = output<void>();
  readonly irARecusa = output<RecusaDoResumo>();

  protected readonly envioIndisponivel = computed(
    () =>
      this.bloqueada() ||
      ((this.motivoDoEnvioBloqueado() !== null || this.faltaCorrigir()) && !this.semCurso()),
  );
  protected readonly descricaoDoEnvio = computed(() => {
    const ids = [
      this.motivoDoEnvioBloqueado() ? 'inscricao-motivo-envio' : null,
      this.faltaCorrigir() ? 'inscricao-pendencias-envio' : null,
      this.semCurso() && !this.bloqueada() ? 'inscricao-ir-ao-curso' : null,
      this.enviada() ? 'inscricao-correcao' : null,
    ].filter((id) => id !== null);
    return ids.length > 0 ? ids.join(' ') : null;
  });

  protected pedirParaSalvar(): void {
    if (!this.bloqueada()) this.salvar.emit();
  }

  protected pedirParaSalvarESair(): void {
    if (!this.bloqueada()) this.salvarESair.emit();
  }

  protected pedirParaEnviar(): void {
    if (!this.envioIndisponivel()) this.enviar.emit();
  }
}
