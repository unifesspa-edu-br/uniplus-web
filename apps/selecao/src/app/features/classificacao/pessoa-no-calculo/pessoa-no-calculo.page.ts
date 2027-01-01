import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  pessoaNoCalculoRequest,
  type DetalheDaPessoaDoCalculoDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DadoDirective,
  EmptyStateComponent,
  EstadoDaLeituraComponent,
  ListaDeDadosComponent,
  PageHeaderComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { avisosDeDadosEscondidos } from '../pessoas-do-curso/curso-no-calculo';
import { linhaDaPessoa } from '../pessoas-do-curso/linha-da-pessoa';
import {
  acompanharTrilha,
  lerNomeDoProcesso,
  nivelDaClassificacao,
  nivelDoCalculo,
  rotaDoItem,
} from '../trilha-da-classificacao';
import { edicaoNaTela } from './edicao-da-pessoa';
import { resumoDaPessoa } from './resumo-da-pessoa';

/** O que a consulta omite é o que a conta não pode ver. */
function vistaDaPessoa(pessoa: DetalheDaPessoaDoCalculoDto) {
  const linha = linhaDaPessoa(pessoa, null);
  const podeVerModalidade = pessoa.modalidades != null;
  return {
    titulo: `Inscrição ${linha.numeroInscricao}${linha.nome ? ` — ${linha.nome}` : ''}`,
    avisos: avisosDeDadosEscondidos({ podeVerNome: pessoa.nome !== undefined, podeVerModalidade }),
    resumo: resumoDaPessoa(linha, podeVerModalidade),
    edicoes: pessoa.edicoes.map(edicaoNaTela),
  };
}

/** Uma inscrição num curso do cálculo, com cada edição do ENEM que foi comparada. */
@Component({
  selector: 'sel-pessoa-no-calculo',
  standalone: true,
  imports: [
    AlertComponent,
    DadoDirective,
    EmptyStateComponent,
    EstadoDaLeituraComponent,
    ListaDeDadosComponent,
    PageHeaderComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pessoa-no-calculo.page.html',
  styleUrl: './pessoa-no-calculo.page.css',
})
export class PessoaNoCalculoPage {
  readonly id = input.required<string>();
  readonly produtoId = input.required<string>();
  readonly calculoId = input.required<string>();
  readonly ofertaId = input.required<string>();
  readonly inscricaoId = input.required<string>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly rota = inject(ActivatedRoute);

  private readonly usuario = inject(UserContextService);
  /** Com a conta, para o que uma não vê não ficar na tela quando entra outra. */
  private readonly conta = computed(() => idDaContaAutenticada(this.usuario));

  private readonly recurso = useApiResource<DetalheDaPessoaDoCalculoDto>(() => {
    if (this.conta() === null) return undefined;
    const item = { processoId: this.id(), produtoId: this.produtoId() };
    const curso = { calculoId: this.calculoId(), ofertaCursoOrigemId: this.ofertaId() };
    const consulta = { ...item, ...curso, inscricaoId: this.inscricaoId() };
    return pessoaNoCalculoRequest(this.basePath, consulta);
  });
  protected readonly leitura = acompanharLeituraDaTela(
    this.recurso,
    () => document.getElementById('pessoa-titulo'),
    {
      registro: computed(
        () =>
          `${this.id()}|${this.produtoId()}|${this.calculoId()}|${this.ofertaId()}|${this.inscricaoId()}`,
      ),
    },
  );
  private readonly pessoa = computed(() => {
    const resultado = this.recurso.value();
    return resultado?.ok ? resultado.data : null;
  });
  protected readonly vista = computed(() => {
    const pessoa = this.pessoa();
    return pessoa === null ? null : vistaDaPessoa(pessoa);
  });

  constructor() {
    acompanharTrilha(lerNomeDoProcesso(this.id), () => [
      nivelDaClassificacao(this.id()),
      nivelDoCalculo(this.id(), this.produtoId()),
      {
        label: 'Pessoas do curso',
        routerLink: this.rotaDoCurso(),
        queryParams: this.rota.snapshot.queryParams,
      },
      { label: 'Inscrição' },
    ]);
  }

  private rotaDoCurso(): readonly string[] {
    const item = rotaDoItem(this.id(), this.produtoId());
    return [...item, 'calculos', this.calculoId(), 'cursos', this.ofertaId()];
  }
}
