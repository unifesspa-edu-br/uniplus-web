import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type InscricaoDto, SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { formatarPrazoDaCorrecao } from '@uniplus/shared-inscricao/comprovante';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { caminhoDoComprovante, type ItemDaLista } from '../inscricao-lista.model';

let proximoAviso = 0;

@Component({
  selector: 'ptl-aviso-da-situacao-da-inscricao',
  standalone: true,
  imports: [AlertComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './aviso-da-situacao-da-inscricao.component.html',
})
export class AvisoDaSituacaoDaInscricaoComponent {
  protected readonly caminhoDoComprovante = caminhoDoComprovante;
  readonly inscricao = input<ItemDaLista | null>(null);
  readonly semConfirmacao = input(false);
  readonly alteracaoNaoEnviada = input<InscricaoDto['alteracaoNaoEnviada']>(null);
  readonly prazoDaCorrecao = input<InscricaoDto['prazoDaCorrecao']>(null);
  readonly prazoDaAlteracaoEncerrado = input(false);
  readonly titulosDosFormularios = input<readonly { codigo: string; titulo: string }[]>([]);
  protected readonly titulosAlterados = computed(() => {
    const codigos = this.alteracaoNaoEnviada()?.formulariosComArquivoAlterado ?? [];
    return this.titulosDosFormularios()
      .filter((formulario) => codigos.includes(formulario.codigo))
      .map((formulario) => formulario.titulo);
  });
  protected readonly textoDoPrazo = computed(() => formatarPrazoDaCorrecao(this.prazoDaCorrecao()));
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

  constructor() {
    effect(() => {
      if (this.chaveDoFoco()) queueMicrotask(() => this.grupo()?.nativeElement.focus());
    });
  }
}
