import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SituacaoDoResultadoPreliminarCodigo,
  SELECAO_BASE_PATH,
  resultadosPreliminaresRequest,
  type ResultadoPreliminarDaChamada,
} from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  EstadoDaLeituraComponent,
  PageHeaderComponent,
  TagComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { acompanharTrilha, lerNomeDoProcesso } from '../../classificacao/trilha-da-classificacao';

/** Os resultados preliminares por chamada das fases que a conta alcança. */
@Component({
  selector: 'sel-resultados-preliminares',
  standalone: true,
  imports: [
    EmptyStateComponent,
    EstadoDaLeituraComponent,
    PageHeaderComponent,
    RouterLink,
    TagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resultados-preliminares.page.html',
  styleUrl: './resultados-preliminares.page.css',
})
export class ResultadosPreliminaresPage {
  readonly id = input.required<string>();

  protected readonly publicado = SituacaoDoResultadoPreliminarCodigo.PUBLICADO;

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly area = viewChild<ElementRef<HTMLElement>>('area');
  private readonly usuario = inject(UserContextService);
  /** Com a conta, para o que uma não vê não ficar na tela quando entra outra. */
  private readonly conta = computed(() => idDaContaAutenticada(this.usuario));
  private readonly recurso = useApiResource<readonly ResultadoPreliminarDaChamada[]>(() =>
    this.conta() === null ? undefined : resultadosPreliminaresRequest(this.basePath, this.id()),
  );
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.area()?.nativeElement,
    { registro: this.id },
  );
  protected readonly resultados = computed(() => {
    const resposta = this.recurso.value();
    return resposta?.ok ? resposta.data : [];
  });

  constructor() {
    acompanharTrilha(lerNomeDoProcesso(this.id), () => [{ label: 'Resultado preliminar' }]);
  }
}
