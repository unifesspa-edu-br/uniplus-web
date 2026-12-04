import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  inject,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { IconButtonComponent } from '@uniplus/shared-ui/components';
import { SISTEMA_DO_COMPUTADOR, ehMac } from './sistema-do-computador';
import { BOTOES_DE_DESTAQUE, BOTOES_DE_FORMATACAO } from './comandos-de-formatacao';
import { formatacaoAtiva, type Alternancia } from './estado-da-formatacao';
import type { EstadoDeEdicao } from './aplicar-comando';
import type { AcaoDoEditor } from './atalhos-do-editor';

@Component({
  selector: 'ui-barra-de-formatacao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconButtonComponent],
  templateUrl: './barra-de-formatacao.html',
})
export class BarraDeFormatacaoComponent {
  readonly campoId = input.required<string>();
  readonly estadoAtivo = input<EstadoDeEdicao>({ texto: '', inicio: 0, fim: 0 });
  readonly podeDesfazer = input(false);
  readonly podeRefazer = input(false);
  readonly desabilitado = input(false);
  readonly comando = output<AcaoDoEditor>();
  private readonly mac = ehMac(inject(SISTEMA_DO_COMPUTADOR));
  protected readonly botoes = BOTOES_DE_FORMATACAO;
  protected readonly destaques = BOTOES_DE_DESTAQUE;
  protected readonly posicao = signal<AcaoDoEditor>('desfazer');
  private readonly elementos = viewChildren('item', { read: ElementRef<HTMLElement> });
  private readonly itens: AcaoDoEditor[] = [
    ...BOTOES_DE_FORMATACAO.map((b) => b.comando),
    ...BOTOES_DE_DESTAQUE.map((b) => b.comando),
  ];

  protected pressionado(acao: AcaoDoEditor): boolean | null {
    const alternancias: string[] = [
      'negrito',
      'italico',
      'titulo',
      'subtitulo',
      'lista',
      'numerada',
    ];
    return alternancias.includes(acao)
      ? formatacaoAtiva(this.estadoAtivo(), acao as Alternancia)
      : null;
  }
  protected dica(rotulo: string, atalho?: string): string {
    if (!atalho) return rotulo;
    const prefixo = this.mac ? 'Cmd' : 'Ctrl';
    const alternativa = rotulo === 'Refazer' ? ` ou ${prefixo}+Y` : '';
    return `${rotulo} (${prefixo}+${atalho}${alternativa})`;
  }
  protected atalhoAria(atalho?: string): string {
    if (!atalho) return '';
    const prefixo = this.mac ? 'Meta' : 'Control';
    const alternativa = atalho === 'Shift+Z' ? ` ${prefixo}+Y` : '';
    return `${prefixo}+${atalho}${alternativa}`;
  }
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
    this.elementos()[destino]?.nativeElement.querySelector('button')?.focus();
  }
}
