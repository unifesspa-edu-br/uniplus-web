import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type InscricaoDto, SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { AlertComponent } from '@uniplus/shared-ui/components';
import type { FocoDoLink } from './abertura-por-ancora';
import { DescarteDasAlteracoesDeArquivosComponent } from './descarte-das-alteracoes-de-arquivos.component';
import { caminhoDoComprovante, type ItemDaLista } from '../inscricao-lista.model';

let proximoAviso = 0;

@Component({
  selector: 'ptl-aviso-da-situacao-da-inscricao',
  standalone: true,
  imports: [AlertComponent, RouterLink, DescarteDasAlteracoesDeArquivosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aviso-da-situacao-da-inscricao.component.html',
})
export class AvisoDaSituacaoDaInscricaoComponent {
  protected readonly caminhoDoComprovante = caminhoDoComprovante;
  readonly inscricao = input<ItemDaLista | null>(null);
  readonly semConfirmacao = input(false);
  readonly alteracaoNaoEnviada = input<InscricaoDto['alteracaoNaoEnviada']>(null);
  readonly prazoDaAlteracaoEncerrado = input(false);
  readonly titulosDosFormularios = input<readonly { codigo: string; titulo: string }[]>([]);
  readonly focoDoLink = input<FocoDoLink>('livre');
  protected readonly titulosAlterados = computed(() => {
    const codigos = this.alteracaoNaoEnviada()?.formulariosComArquivoAlterado ?? [];
    return this.titulosDosFormularios()
      .filter((formulario) => codigos.includes(formulario.codigo))
      .map((formulario) => formulario.titulo);
  });
  private readonly grupo = viewChild<ElementRef<HTMLElement>>('grupo');
  protected readonly descricaoId = `descricao-situacao-inscricao-${++proximoAviso}`;
  protected readonly estado = computed(() => {
    if (this.semConfirmacao()) return 'incerta';
    const item = this.inscricao();
    if (item?.situacao.codigo === SituacaoInscricaoCodigo.ENVIADA) return 'enviada';
    if (item && !item.acoes.podeContinuar) return 'fechada';
    return null;
  });
  private readonly chaveDoFoco = computed(() => {
    const estado = this.estado();
    return estado ? JSON.stringify([estado, this.inscricao()?.numeroDoComprovante ?? null]) : null;
  });

  protected focarASituacao(): void {
    this.grupo()?.nativeElement.focus();
  }

  private chaveDecidida: string | null = null;

  constructor() {
    const injector = inject(Injector);
    effect(() => this.decidirOFoco(this.chaveDoFoco(), this.focoDoLink(), injector));
  }

  /**
   * Decide uma vez por situação e comprovante. Na inscrição enviada, o link que abriu a página tem
   * precedência: enquanto não se sabe se ele leva a algum lugar, a decisão fica em aberto.
   */
  private decidirOFoco(chave: string | null, link: FocoDoLink, injector: Injector): void {
    const enviada = this.estado() === 'enviada';
    if (chave === this.chaveDecidida || (enviada && link === 'a-resolver')) return;
    this.chaveDecidida = chave;
    if (!chave || (enviada && link === 'atendendo')) return;
    afterNextRender(() => this.focarASituacao(), { injector });
  }
}
