import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  ExigenciaDoCalculoCodigo,
  type ImpedimentosDaPublicacaoDto,
  type ProdutoPrevistoDto,
} from '@uniplus/shared-data/selecao';

import type { ModoDaPublicacao } from '../modo-da-publicacao';
import type { PoliticaParaConfirmar } from '../previstos-do-edital';
import { PublicarDocumentoComponent } from '../publicar-documento.component';

/**
 * A publicação do resultado conferido, no mesmo formulário das demais publicações. O formulário
 * fica montado enquanto a tela relê, para não perder o que foi preenchido.
 */
@Component({
  selector: 'sel-publicacao-do-resultado',
  standalone: true,
  imports: [PublicarDocumentoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publicacao-do-resultado.component.html',
})
export class PublicacaoDoResultadoComponent {
  private readonly permissoes = inject(PermissoesService);

  readonly processoId = input.required<string>();
  readonly produtoId = input.required<string>();
  readonly item = input<ProdutoPrevistoDto | null>(null);
  readonly politica = input<PoliticaParaConfirmar | null>(null);
  readonly conferencia = input<ImpedimentosDaPublicacaoDto | null>(null);
  readonly lendo = input(false);
  /** O que está na tela falhou ao ser relido ou ficou antigo. */
  readonly incerta = input(false);
  readonly publicou = output<void>();
  readonly recusada = output<void>();

  protected readonly modo = signal<ModoDaPublicacao | null>(null);
  protected readonly aberto = signal(false);

  protected readonly podePublicar = computed(() =>
    this.permissoes.tem(PERMISSAO.selecao.processosPublicar),
  );
  /** A exigência da primeira publicação; `null` quando o item já saiu ou nada foi conferido. */
  private readonly porPublicar = computed(() => {
    const conferencia = this.conferencia();
    if (conferencia === null || conferencia.impedimentosDaPrimeiraPublicacao === null) return null;
    return conferencia.exigencia.codigo;
  });
  protected readonly peloSistema = computed(
    () => this.porPublicar() === ExigenciaDoCalculoCodigo.CALCULO_EXIGIDO,
  );
  protected readonly semCalculo = computed(
    () =>
      this.porPublicar() === ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA &&
      this.item()?.ato === null,
  );
  protected readonly bloqueio = computed(() => {
    const item = this.item();
    if (item !== null && !item.podePublicar) {
      return item.impedimento?.mensagem ?? 'Este item ainda não pode ser publicado.';
    }
    if (this.lendo()) return 'Aguarde: a tela está conferindo.';
    return this.incerta() ? 'Confira de novo o que falta antes de publicar.' : null;
  });

  constructor() {
    // O formulário é de um item: trocar de item o fecha, e reler o mesmo item não.
    effect(() => {
      this.processoId();
      this.produtoId();
      untracked(() => {
        this.aberto.set(false);
        this.modo.set(null);
      });
    });
  }

  protected publicar(): void {
    const item = this.item();
    const conferencia = this.conferencia();
    if (item === null || conferencia === null || this.bloqueio() !== null) return;
    const motivos = conferencia.causas.map((causa) => causa.mensagem);
    const resultado = { tipo: 'sem-calculo', motivos } as const;
    this.modo.set({
      tipo: 'previsto',
      item,
      politica: this.politica(),
      corrigido: null,
      resultado,
    });
    this.aberto.set(true);
  }
}
