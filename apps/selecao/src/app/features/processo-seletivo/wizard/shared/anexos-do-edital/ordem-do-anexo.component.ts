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
import { primeiroMotivoAtivo } from '../motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { IDS_DO_MOTIVO_DOS_ANEXOS } from './motivo-do-bloqueio-dos-anexos';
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
  readonly motivoDaLista = input<string | null>(null);
  readonly posicaoNaLista = computed(() => this.troca.posicaoDoAnexo(this.anexo().id));
  readonly nomeExibido = computed(() => this.anexo().nome || this.anexo().nomeArquivo);

  /** As razões de cada botão: o bloqueio e o motivo saem desta mesma lista, na ordem em que valem. */
  private razoesDe(deslocamento: Deslocamento) {
    const { id } = this.anexo();
    const idDaPonta = `anexo-${deslocamento < 0 ? 'subir' : 'descer'}-${id}-motivo`;
    return [
      { ativa: () => this.bloqueado(), valor: this.motivoDaLista() },
      { ativa: () => this.troca.trocando(), valor: IDS_DO_MOTIVO_DOS_ANEXOS.troca },
      { ativa: () => this.naPonta(deslocamento), valor: idDaPonta },
      { ativa: () => !this.troca.podeMover(id, deslocamento), valor: null },
    ];
  }

  private naPonta(deslocamento: Deslocamento): boolean {
    const posicao = this.posicaoNaLista();
    if (posicao === null) return false;
    return deslocamento < 0 ? posicao.posicao === 1 : posicao.posicao === posicao.total;
  }

  motivoParaSubir(): string | null {
    return primeiroMotivoAtivo(this.razoesDe(-1));
  }

  motivoParaDescer(): string | null {
    return primeiroMotivoAtivo(this.razoesDe(1));
  }

  indisponivel(deslocamento: Deslocamento): boolean {
    return this.razoesDe(deslocamento).some((razao) => razao.ativa());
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
