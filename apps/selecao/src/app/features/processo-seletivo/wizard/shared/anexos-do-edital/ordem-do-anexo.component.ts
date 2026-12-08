import { ChangeDetectionStrategy, Component, inject, Injector, input } from '@angular/core';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { focarAposRenderizarSeSemFoco } from '../foco-apos-renderizar';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import type { Deslocamento } from './reconciliar-anexos';

/**
 * A posição do anexo e as ações que a trocam. O botão sem destino fica com `aria-disabled`, e não
 * `disabled`, para o foco continuar nele quando o anexo chega a uma das pontas.
 */
@Component({
  selector: 'sel-ordem-do-anexo',
  standalone: true,
  templateUrl: './ordem-do-anexo.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'anexos-edital__ordem' },
})
export class OrdemDoAnexoComponent {
  readonly alteracoes = inject(AlteracoesDaListaDeAnexos);
  private readonly permissoes = inject(PermissoesService);
  private readonly anuncio = inject(AnuncioDaConclusao);
  private readonly injector = inject(Injector);

  readonly anexo = input.required<AnexoDoEdital>();
  /** Começa em 1. */
  readonly posicao = input.required<number>();
  readonly total = input.required<number>();
  readonly bloqueado = input(false);

  podePublicar(): boolean {
    return this.permissoes.tem(PERMISSAO.selecao.processosPublicar);
  }

  indisponivel(deslocamento: Deslocamento): boolean {
    const destino = this.posicao() + deslocamento;
    return (
      this.bloqueado() || this.alteracoes.trocandoOrdem() || destino < 1 || destino > this.total()
    );
  }

  async mover(deslocamento: Deslocamento, idDoBotao: string): Promise<void> {
    if (this.indisponivel(deslocamento)) return;
    const { id, nome, nomeArquivo } = this.anexo();
    const destino = this.posicao() + deslocamento;
    const total = this.total();
    if (await this.alteracoes.mover(id, deslocamento)) {
      this.anuncio.anunciar(`${nome || nomeArquivo} agora é o anexo ${destino} de ${total}.`);
    }
    focarAposRenderizarSeSemFoco(this.injector, idDoBotao);
  }
}
