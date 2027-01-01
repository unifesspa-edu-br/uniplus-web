import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  analisesComBancasDoProcessoRequest,
  type AnalisesComBancasDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  PageHeaderComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { rotaDoAcompanhamento } from '../../processo/aba-do-processo';
import { fasesComBancas } from '../bancas-do-processo';
import { RecursosDaFaseComponent } from './recursos-da-fase.component';
import { quantidadeQueAguarda } from './situacao-da-consulta';

@Component({
  selector: 'sel-recursos-sem-banca-page',
  standalone: true,
  imports: [
    RouterLink,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    PageHeaderComponent,
    SpinnerComponent,
    RecursosDaFaseComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recursos-sem-banca.page.html',
})
export class RecursosSemBancaPage {
  readonly id = input.required<string>();
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly permissoes = inject(PermissoesService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly secoes = viewChildren(RecursosDaFaseComponent);
  protected readonly podeConsultar = computed(() =>
    this.permissoes.temAlguma(PERMISSAO.selecao.bancasConsultar),
  );
  protected readonly rotaDoProcesso = computed(() => rotaDoAcompanhamento(this.id()));
  private readonly analises = useApiResource<AnalisesComBancasDoProcessoDto>(() =>
    this.podeConsultar() ? analisesComBancasDoProcessoRequest(this.basePath, this.id()) : undefined,
  );
  protected readonly leitura = acompanharLeituraDaTela(
    this.analises,
    () => this.host.nativeElement.querySelector('h1'),
    { registro: this.id },
  );
  protected readonly fases = computed(() => fasesComBancas(this.analises.data()?.analises ?? []));
  protected readonly todasRecusadas = computed(() => {
    const secoes = this.secoes();
    return (
      secoes.length > 0 &&
      secoes.length === this.fases().length &&
      secoes.every((secao) => secao.recusaDaLista() !== null)
    );
  });
  protected readonly total = computed(() => {
    const secoes = this.secoes();
    const total = secoes.reduce(
      (soma, secao) => soma + (secao.recusaDaLista() ? 0 : (secao.lista.total() ?? 0)),
      0,
    );
    const parcial =
      secoes.length !== this.fases().length ||
      secoes.some((secao) => secao.recusaDaLista() !== null || secao.lista.total() === null);
    if (parcial && total === 0) {
      return 'Nenhum recurso aguarda banca nas fases já consultadas. Total parcial.';
    }
    return `${quantidadeQueAguarda(total)}${parcial ? ' Total parcial.' : ''}`;
  });
}
