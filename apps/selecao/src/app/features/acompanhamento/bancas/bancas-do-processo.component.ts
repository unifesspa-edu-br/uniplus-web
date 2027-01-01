import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  analisesComBancasDoProcessoRequest,
  type AnalisesComBancasDoProcessoDto,
  type BancaComSessoesDto,
  type BancaDeRecursoDto,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { rotaDasSessoes } from '../../analise-documental/rota-da-analise-documental';
import { rotaDosRecursos } from '../../../acesso/capacidades-na-banca';
import { fasesComBancas } from './bancas-do-processo';
import { CadastroDasBancasComponent } from './cadastro/cadastro-das-bancas.component';
import { DistribuicaoEntreBancasComponent } from './distribuicao/distribuicao-entre-bancas.component';
import { fasesComAnalises } from './distribuicao/fases-com-analises';
import { MudancasNasBancas } from './mudancas-nas-bancas';
import { PortariasDoProcessoComponent } from './portaria/portarias-do-processo.component';
import { rotaDaTelaDosRecursos } from './recursos-sem-banca/rota-da-tela-dos-recursos';

/** Se a conta pode ver as bancas: `verificando` enquanto as permissões carregam. */
type AcessoAsBancas = 'verificando' | 'negado' | 'concedido';

/**
 * As bancas que o processo publicado declara e de que a unidade da pessoa cuida, por fase e por
 * etapa, no conteúdo da aba Bancas do acompanhamento. Só consulta com a permissão de consultar
 * bancas; a API decide pela unidade que cuida de cada análise.
 */
@Component({
  selector: 'sel-bancas-do-processo',
  standalone: true,
  imports: [
    AlertComponent,
    CadastroDasBancasComponent,
    DistribuicaoEntreBancasComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    PortariasDoProcessoComponent,
    RouterLink,
    SpinnerComponent,
  ],
  providers: [MudancasNasBancas],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bancas-do-processo.component.html',
  styleUrl: './bancas-do-processo.component.css',
})
export class BancasDoProcessoComponent {
  readonly processo = input.required<ProcessoSeletivoDto>();
  /** As bancas cuja agenda a pessoa pode abrir. */
  readonly bancasComSessoes = input<readonly BancaComSessoesDto[]>([]);
  readonly bancasDeRecurso = input<readonly BancaDeRecursoDto[]>([]);

  private readonly permissoes = inject(PermissoesService);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly acesso = computed<AcessoAsBancas>(() => {
    const estado = this.permissoes.estado();
    if (estado === 'pendente' || estado === 'carregando') return 'verificando';
    return this.permissoes.temAlguma(PERMISSAO.selecao.bancasConsultar) ? 'concedido' : 'negado';
  });

  /** Um processo em rascunho ainda não tem configuração publicada: a API não tem bancas a mostrar. */
  protected readonly publicado = computed(() => this.processo().situacao.codigo !== 'RASCUNHO');

  protected readonly processoId = computed(() => this.processo().id);

  private readonly recurso = useApiResource<AnalisesComBancasDoProcessoDto>(() =>
    this.acesso() === 'concedido' && this.publicado()
      ? analisesComBancasDoProcessoRequest(this.basePath, this.processoId())
      : undefined,
  );
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => this.host.nativeElement.querySelector('h3'),
    { registro: this.processoId },
  );

  protected readonly analises = computed(() => this.recurso.data()?.analises ?? []);
  protected readonly fases = computed(() => fasesComAnalises(this.analises()));
  /** Destino da agenda, pelo identificador de cada banca que a tem. */
  protected readonly destinosDasSessoes = computed(() => {
    const processoId = this.processoId();
    return new Map(
      this.bancasComSessoes().map((banca) => [
        banca.bancaId,
        rotaDasSessoes({ ...banca, processoId }),
      ]),
    );
  });
  protected readonly destinosDosRecursos = computed(
    () =>
      new Map(
        this.bancasDeRecurso().map((banca) => [
          `${banca.faseId}/${banca.bancaId}`,
          rotaDosRecursos(this.processoId(), banca),
        ]),
      ),
  );
  /** As fases em que a unidade pode ter recurso a encaminhar. */
  protected readonly rotaDosRecursosSemBanca = computed(() =>
    this.acesso() === 'concedido' &&
    this.permissoes.temAlguma(PERMISSAO.selecao.bancasIndicar) &&
    fasesComBancas(this.analises()).length > 0
      ? rotaDaTelaDosRecursos(this.processoId())
      : null,
  );
}
