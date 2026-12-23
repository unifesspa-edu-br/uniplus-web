import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  INGRESSO_BASE_PATH,
  convocadosDaPropostaRequest,
  type ConvocadosDaPropostaDto,
  type CursoDaPropostaDto,
  type FaseDeChamadas,
} from '@uniplus/shared-data/ingresso';

import { convocadoNaTela } from './convocado-na-tela';
import { EstadoDaLeituraComponent, acompanharLeituraDaTela } from '@uniplus/shared-ui/components';

/** As pessoas de um curso na lista proposta, para conferir antes de publicar. */
@Component({
  selector: 'ing-convocados-da-proposta',
  standalone: true,
  imports: [EstadoDaLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './convocados-da-proposta.component.html',
})
export class ConvocadosDaPropostaComponent {
  readonly endereco = input.required<FaseDeChamadas>();
  readonly numero = input.required<number>();
  readonly curso = input.required<CursoDaPropostaDto['curso']>();
  /** O resumo da proposta que os totais mostram. */
  readonly resumo = input.required<string>();
  readonly propostaMudou = output<void>();
  readonly fechar = output<void>();

  private readonly basePath = inject(INGRESSO_BASE_PATH);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly titulo = () => this.elemento.nativeElement.querySelector('h3');

  private readonly recurso = useApiResource<ConvocadosDaPropostaDto>(() => {
    // Totais novos pedem a lista de novo, embora o resumo não vá no endereço.
    this.resumo();
    return convocadosDaPropostaRequest(this.basePath, this.endereco(), {
      numero: this.numero(),
      ofertaCursoId: this.curso().ofertaCursoId,
    });
  });
  protected readonly leitura = acompanharLeituraDaTela(this.recurso, this.titulo);
  /** Só a lista que bate com os totais aparece: a outra não é a que se vai publicar. */
  protected readonly lista = computed(() => {
    const lida = this.recurso.data();
    if (!lida || lida.resumoDaProposta !== this.resumo()) return null;
    const linhas = lida.convocados.map(convocadoNaTela);
    return {
      linhas,
      comIdentificacao: linhas.some(({ nome, cpf }) => nome !== null || cpf !== null),
      comFada: linhas.some(({ fada }) => fada !== null),
    };
  });
  protected readonly anuncio = computed(() => {
    const lista = this.lista();
    return lista ? `Lista lida: ${lista.linhas.length} convocados.` : '';
  });

  constructor() {
    this.avisarQuandoAListaMudar();
    this.levarOFocoAoCurso();
  }

  /** Depende só da resposta: um resumo novo na tela não repete o aviso sobre a resposta antiga. */
  private avisarQuandoAListaMudar(): void {
    effect(() => {
      const lida = this.recurso.data();
      untracked(() => {
        if (lida && lida.resumoDaProposta !== this.resumo()) this.propostaMudou.emit();
      });
    });
  }

  private levarOFocoAoCurso(): void {
    effect(() => {
      this.curso();
      afterNextRender(() => this.titulo()?.focus(), { injector: this.injector });
    });
  }
}
