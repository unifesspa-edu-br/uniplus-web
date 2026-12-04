import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { BOTOES_DE_DESTAQUE, BOTOES_DE_FORMATACAO } from './comandos-de-formatacao';
import type { AcaoDoEditor } from './atalhos-do-editor';

@Component({
  selector: 'ui-barra-de-formatacao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barra-de-formatacao.html',
})
export class BarraDeFormatacaoComponent {
  readonly campoId = input.required<string>();
  readonly podeDesfazer = input(false);
  readonly podeRefazer = input(false);
  readonly desabilitado = input(false);
  readonly comando = output<AcaoDoEditor>();
  protected readonly historico: AcaoDoEditor[] = ['desfazer', 'refazer'];
  protected readonly botoes = BOTOES_DE_FORMATACAO;
  protected readonly destaques = BOTOES_DE_DESTAQUE;
  protected readonly posicao = signal<AcaoDoEditor>('desfazer');
  private readonly elementos = viewChildren<ElementRef<HTMLButtonElement>>('item');
  private readonly itens: AcaoDoEditor[] = [
    'desfazer',
    'refazer',
    ...BOTOES_DE_FORMATACAO.map((b) => b.comando),
    ...BOTOES_DE_DESTAQUE.map((b) => b.comando),
  ];

  protected indisponivel(acao: AcaoDoEditor): boolean {
    return (
      this.desabilitado() ||
      (acao === 'desfazer' && !this.podeDesfazer()) ||
      (acao === 'refazer' && !this.podeRefazer())
    );
  }
  protected emitir(acao: AcaoDoEditor): void {
    if (!this.indisponivel(acao)) this.comando.emit(acao);
  }
  protected navegar(evento: KeyboardEvent): void {
    const atual = this.itens.indexOf(this.posicao());
    const destinos: Record<string, number> = {
      ArrowRight: (atual + 1) % this.itens.length,
      ArrowLeft: (atual + this.itens.length - 1) % this.itens.length,
      Home: 0,
      End: this.itens.length - 1,
    };
    const destino = destinos[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    this.elementos()[destino]?.nativeElement.focus();
  }
}
