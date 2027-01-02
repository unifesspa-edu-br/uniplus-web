import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  type DecisaoContestavelDto,
  type IdentificacaoDoRecurso,
  RecursosDaInscricaoApi,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DadoDirective,
  FalhaDeLeituraComponent,
  ListaDeDadosComponent,
} from '@uniplus/shared-ui/components';
import { map } from 'rxjs';
import { instanteEmBelem } from '../instante-em-belem';
import { desfechoDe } from './carga-do-recurso';
import { decisaoPublicadaDe, nomeDaDecisao } from './decisoes-do-recurso';
import { lerNaPagina } from './leitura-da-pagina';

/**
 * A resposta publicada a cada decisão contestada. Lê o recurso por conta própria, para a falha
 * desta leitura não esconder o restante da página.
 */
@Component({
  selector: 'ptl-decisao-do-recurso',
  imports: [AlertComponent, DadoDirective, FalhaDeLeituraComponent, ListaDeDadosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './decisao-do-recurso.component.html',
  styleUrl: './recursos.css',
})
export class DecisaoDoRecursoComponent {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  readonly identificacao = input.required<IdentificacaoDoRecurso>();
  readonly contestaveis = input.required<readonly DecisaoContestavelDto[]>();
  protected readonly data = instanteEmBelem;
  protected readonly leitura = lerNaPagina({
    parametros: () => this.identificacao(),
    ler: (identificacao) => this.api.obter(identificacao).pipe(map(desfechoDe)),
    registro: computed(() => {
      const { processoSeletivoId, prazoDeRecursoId } = this.identificacao();
      return `${processoSeletivoId}|${prazoDeRecursoId}`;
    }),
    destino: () => this.titulo()?.nativeElement,
  });
  protected readonly decisoes = computed(() => {
    const recurso = this.leitura.dado();
    return (recurso?.decisoes ?? []).map((decisao) => ({
      nome: nomeDaDecisao(this.contestaveis(), decisao) ?? 'Decisão contestada',
      publicada: decisaoPublicadaDe(recurso?.decisoesPublicadas ?? [], decisao),
    }));
  });
}
