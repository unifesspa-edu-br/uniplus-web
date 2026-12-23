import {
  ChangeDetectionStrategy,
  Component,
  ErrorHandler,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { type Observable, catchError, map, of } from 'rxjs';
import { type ApiResult, ProblemI18nService } from '@uniplus/shared-core/http';
import { type ConvocacaoDaInscricaoDto, ConvocacoesApi } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DadoDirective,
  FalhaDeLeituraComponent,
  ListaDeDadosComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { type ConviteDaConvocacao, convitesDaInscricao } from './convite-da-convocacao';

type LeituraDosConvites =
  | { readonly tipo: 'lida'; readonly convites: readonly ConviteDaConvocacao[] }
  | { readonly tipo: 'falha'; readonly mensagem: string };

/**
 * As convocações de uma inscrição enviada, cada uma com o caminho para o formulário enquanto o prazo de
 * envio está aberto. Quem não foi convocado não vê nada. A falha fica dentro da inscrição a que
 * pertence, sem atingir o resto da página.
 */
@Component({
  selector: 'ptl-convites-da-inscricao',
  standalone: true,
  imports: [
    AlertComponent,
    DadoDirective,
    FalhaDeLeituraComponent,
    ListaDeDadosComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './convites-da-inscricao.component.html',
  styleUrl: './convites-da-inscricao.component.css',
  host: { '[hidden]': 'semConteudo()' },
})
export class ConvitesDaInscricaoComponent {
  private readonly api = inject(ConvocacoesApi);
  private readonly problemas = inject(ProblemI18nService);
  private readonly erros = inject(ErrorHandler);

  readonly processoId = input.required<string>();
  /** Recebe o foco quando a nova tentativa dá certo, porque o aviso sai da tela com o botão. */
  readonly destinoDoFoco = input.required<HTMLElement>();
  /**
   * A leitura trouxe convocação, com este total de itens a reenviar; quem mostra a lista é que a
   * anuncia ao leitor de tela.
   */
  readonly convocada = output<number>();

  private readonly leitura = rxResource({
    params: () => this.processoId(),
    stream: ({ params: processoId }) => this.ler(processoId),
  });

  protected readonly convites = computed(() => {
    const leitura = this.leitura.value();
    return leitura?.tipo === 'lida' ? leitura.convites : [];
  });
  protected readonly acompanhamento = acompanharLeitura({
    falha: computed(() => {
      const leitura = this.leitura.value();
      return leitura?.tipo === 'falha' ? leitura.mensagem : null;
    }),
    pendente: this.leitura.isLoading,
    recarregar: () => this.leitura.reload(),
    destino: () => this.destinoDoFoco(),
  });
  protected readonly semConteudo = computed(
    () => this.convites().length === 0 && !this.acompanhamento.visivel(),
  );

  constructor() {
    effect(() => {
      const convites = this.convites();
      if (convites.length === 0) return;
      const somar = (total: number, { reenvio }: ConviteDaConvocacao): number =>
        total + (reenvio?.itensAReenviar ?? 0);
      this.convocada.emit(convites.reduce(somar, 0));
    });
  }

  private ler(processoId: string): Observable<LeituraDosConvites> {
    return this.api.listar(processoId).pipe(
      map((resultado) => this.desfecho(processoId, resultado)),
      catchError(() => of(this.respostaIlegivel())),
    );
  }

  private desfecho(
    processoId: string,
    resultado: ApiResult<readonly ConvocacaoDaInscricaoDto[]>,
  ): LeituraDosConvites {
    if (!resultado.ok) {
      return { tipo: 'falha', mensagem: this.problemas.resolve(resultado.problem).title };
    }
    return { tipo: 'lida', convites: convitesDaInscricao(processoId, resultado.data) };
  }

  /** O erro registrado não leva a resposta nem a causa: as duas podem trazer dado pessoal. */
  private respostaIlegivel(): LeituraDosConvites {
    this.erros.handleError(new Error('Não foi possível montar as convocações da inscrição.'));
    return { tipo: 'falha', mensagem: this.problemas.semResposta().title };
  }
}
