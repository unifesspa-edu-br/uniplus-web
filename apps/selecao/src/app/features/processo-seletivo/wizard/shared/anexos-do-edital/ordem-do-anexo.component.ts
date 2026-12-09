import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
} from '@angular/core';
import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { focarAposRenderizarSeSemFoco } from '../foco-apos-renderizar';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';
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
  readonly troca = inject(TrocaDeOrdemDosAnexos);
  private readonly anuncio = inject(AnuncioDaConclusao);
  private readonly injector = inject(Injector);

  readonly anexo = input.required<AnexoDoEdital>();
  readonly bloqueado = input(false);
  readonly posicaoNaLista = computed(() => this.troca.posicaoDoAnexo(this.anexo().id));
  readonly nomeExibido = computed(() => this.anexo().nome || this.anexo().nomeArquivo);

  indisponivel(deslocamento: Deslocamento): boolean {
    return (
      this.bloqueado() ||
      this.troca.trocando() ||
      !this.troca.podeMover(this.anexo().id, deslocamento)
    );
  }

  async mover(deslocamento: Deslocamento, idDoBotao: string): Promise<void> {
    if (this.indisponivel(deslocamento)) return;
    const id = this.anexo().id;
    if (await this.troca.mover(id, deslocamento)) {
      const posicao = this.posicaoNaLista();
      if (posicao) {
        this.anuncio.anunciar(
          `${this.nomeExibido()} agora é o anexo ${posicao.posicao} de ${posicao.total}.`,
        );
      }
    }
    focarAposRenderizarSeSemFoco(this.injector, idDoBotao);
  }
}
