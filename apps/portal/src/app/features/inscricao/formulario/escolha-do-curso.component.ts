import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';

import { idsDescritivos } from '@uniplus/shared-inscricao/formulario';
import { CampoDeCursoComponent } from './campo-de-curso.component';

import type { OfertaDaInscricao } from '../oferta-da-inscricao';

/**
 * Os campos em que o candidato escolhe o curso: a 1ª opção e, quando o processo admite, a 2ª. Só mostra
 * o que recebe e diz o que o candidato escolheu; quem guarda a escolha é `EscolhaDoCurso`. O host não
 * tem caixa: os campos continuam itens do passo em que são projetados.
 */
@Component({
  selector: 'ptl-escolha-do-curso',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CampoDeCursoComponent],
  templateUrl: './escolha-do-curso.component.html',
  styleUrl: './escolha-do-curso.component.css',
})
export class EscolhaDoCursoComponent {
  readonly indicaLista = input(false);
  readonly alternativasLista = input<readonly OfertaDaInscricao[]>([]);
  readonly respostaLista = input<string | null>(null);
  readonly avisoLista = input<string | null>(null);
  readonly erroLista = input<string | null>(null);
  readonly escolherLista = output<string>();
  readonly ofertas = input.required<readonly OfertaDaInscricao[]>();
  /** As ofertas da 2ª opção: todas, menos a escolhida na 1ª. */
  readonly ofertasDaSegunda = input.required<readonly OfertaDaInscricao[]>();
  readonly ofertaEscolhida = input<string | null>(null);
  /** A 1ª opção está escolhida e ainda é uma das ofertas do processo. */
  readonly primeiraEscolhida = input(false);
  readonly segundaEscolhida = input<string | null>(null);
  readonly comSegundaOpcao = input(false);
  readonly erroDaOferta = input<string | null>(null);
  readonly erroDaSegundaOferta = input<string | null>(null);
  /** Por que a 2ª opção foi limpa, até o candidato escolher de novo. */
  readonly avisoDaSegundaLimpa = input<string | null>(null);

  readonly escolherOferta = output<string | null>();
  readonly escolherSegundaOferta = output<string | null>();

  private readonly grupoDaLista = viewChild<ElementRef<HTMLElement>>('grupoDaLista');
  private readonly seletorDaOferta = viewChild('seletorDaOferta', {
    read: ElementRef<HTMLElement>,
  });
  private readonly seletorDaSegundaOferta = viewChild('seletorDaSegundaOferta', {
    read: ElementRef<HTMLElement>,
  });

  protected readonly descricaoDaLista = computed(() =>
    idsDescritivos([
      this.alternativasLista().length ? 'lista-ajuda' : null,
      this.erroLista() ? 'lista-erro' : null,
    ]),
  );

  /** Os ids da ajuda e do aviso de que a 2ª opção foi limpa. */
  protected readonly descricaoDaSegunda = computed(() =>
    idsDescritivos([
      'inscricao-segunda-oferta-ajuda',
      this.avisoDaSegundaLimpa() ? 'inscricao-segunda-oferta-aviso' : null,
    ]),
  );

  campoPendente(): HTMLElement | null {
    if (!this.primeiraEscolhida()) return this.campoDaPrimeira();
    return this.grupoDaLista()?.nativeElement.querySelector('input') ?? this.campoDaPrimeira();
  }

  /** O campo da 1ª opção, onde o foco vai para o candidato escolher o curso. */
  campoDaPrimeira(): HTMLElement | null {
    return this.seletorDaOferta()?.nativeElement.querySelector('input') ?? null;
  }

  /** O primeiro campo recusado: a 2ª opção só quando a 1ª não foi recusada e a 2ª aceita escolha. */
  campoRecusado(primeiraRecusada: boolean): HTMLElement | null {
    if (this.erroLista() && !primeiraRecusada && !this.erroDaSegundaOferta())
      return this.campoDaLista();
    const segunda = this.seletorDaSegundaOferta()?.nativeElement.querySelector('input');
    return !primeiraRecusada && segunda && !segunda.disabled ? segunda : this.campoDaPrimeira();
  }

  private campoDaLista(): HTMLElement | null {
    const grupo = this.grupoDaLista()?.nativeElement;
    return grupo?.querySelector('input:checked') ?? grupo?.querySelector('input') ?? null;
  }
}
