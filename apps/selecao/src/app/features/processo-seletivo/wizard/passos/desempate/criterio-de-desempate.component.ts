import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { CondicaoDeDadoComponent } from '@uniplus/shared-inscricao/formulario';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import type { CriterioDesempateConfigurado, EtapaPontuada } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import {
  alcanceDaCondicao,
  comparaComLista,
  RESPOSTAS_BOOLEANAS,
  rotuloDoOperador,
  valorEscalarDe,
  valoresDeListaDe,
  type CondicaoDeDado,
  type DadoEscolhivel,
} from '../../shared/gatilho-de-exigencia';
import { descricaoDaIndisponibilidade } from '../../shared/motivo-da-indisponibilidade/descricao-da-indisponibilidade';
import { paradaDaEdicaoDoPasso } from '../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { ID_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS } from '../../shared/motivo-da-indisponibilidade/texto-do-carregamento-dos-catalogos-de-regras';
import { leituraDoCampoDecimal } from '../../shared/numero-do-campo';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { regrasEscolhiveis, rotuloDaRegraEscolhida } from '../classificacao/regra-escolhivel';
import { AreasDoDesempate } from './areas-do-desempate.service';
import {
  desempateTemShapeConhecido,
  desempateUsaAreas,
  desempateUsaEtapa,
  desempateUsaIdadeMinima,
  desempateUsaPredicadoDado,
} from './desempate-para-comando';
import { OrdemDasAreasComponent, type MovimentoDeArea } from './ordem-das-areas.component';
import { RecusaAnunciadaComponent } from '../../shared/recusas/recusa-anunciada.component';
import type { CampoDoCriterio, RecusasDoCriterio } from './recusas-do-desempate';

/**
 * Um critério de desempate: a regra e os campos que ela usa — a etapa, a idade mínima, o dado do
 * candidato com a comparação, ou a ordem das áreas do ENEM —, com os botões que o sobem, descem e
 * removem. Em consulta, o critério como o processo o gravou.
 *
 * Quem altera a lista é o passo: o componente emite o que o operador pediu.
 */
@Component({
  selector: 'sel-criterio-de-desempate',
  imports: [
    ValorEmConsultaComponent,
    CondicaoDeDadoComponent,
    OrdemDasAreasComponent,
    RecusaAnunciadaComponent,
  ],
  templateUrl: './criterio-de-desempate.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host { display: block; }'],
})
export class CriterioDeDesempateComponent {
  protected readonly paradaDaEdicao = paradaDaEdicaoDoPasso();
  protected readonly descricaoDaRegra = computed(() =>
    idsDeDescricao(
      this.idDaRecusa('regra'),
      this.catalogos.desempate.carregando() ? ID_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS : null,
    ),
  );
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly catalogos = inject(CatalogosDeClassificacao);
  protected readonly areas = inject(AreasDoDesempate);

  readonly indice = input.required<number>();
  readonly criterio = input.required<CriterioDesempateConfigurado>();
  readonly ultimo = input.required<boolean>();
  /** As etapas já persistidas do cronograma, que um critério pode citar. */
  readonly etapas = input.required<readonly EtapaPontuada[]>();
  /** O vocabulário de dados do candidato que um critério pode citar. */
  readonly dados = input.required<readonly DadoEscolhivel[]>();
  /** O catálogo de dados foi lido: só então se pode dizer que um dado saiu dele. */
  readonly dadosLidos = input.required<boolean>();
  /** A área escolhida no seletor da ordem das áreas e ainda não incluída. */
  readonly escolhaDeArea = input('');
  /** As recusas da última gravação junto dos campos deste critério. */
  readonly recusas = input<RecusasDoCriterio>(new Map());

  readonly alterar = output<Partial<CriterioDesempateConfigurado>>();
  readonly regraEscolhida = output<string>();
  readonly mover = output<number>();
  readonly remover = output();
  readonly areaEscolhida = output<string>();
  readonly areaAcrescentada = output();
  readonly areaRemovida = output<number>();
  readonly areaMovida = output<MovimentoDeArea>();

  protected readonly usaEtapa = computed(() => desempateUsaEtapa(this.criterio().regraCodigo));
  protected readonly usaIdadeMinima = computed(() =>
    desempateUsaIdadeMinima(this.criterio().regraCodigo),
  );
  protected readonly usaPredicadoDado = computed(() =>
    desempateUsaPredicadoDado(this.criterio().regraCodigo),
  );
  protected readonly usaAreas = computed(() => desempateUsaAreas(this.criterio().regraCodigo));

  /**
   * As regras que o seletor oferece: as do catálogo cujos argumentos esta tela sabe montar, mais a
   * que já está escolhida — mesmo desconhecida, ela precisa continuar visível, senão o critério
   * gravado aparece sem regra nenhuma.
   */
  protected readonly opcoesDaRegra = computed(() =>
    regrasEscolhiveis(
      this.catalogos
        .criteriosDesempate()
        .filter(
          (regra) =>
            desempateTemShapeConhecido(regra.codigo) ||
            regra.codigo === this.criterio().regraCodigo,
        ),
      this.criterio().regraCodigo,
      this.criterio().regraVersao,
    ),
  );

  private readonly dado = computed(() =>
    this.dados().find((candidato) => candidato.codigo === this.criterio().dado),
  );

  /** O que o predicado alcança — a mesma leitura que a exigência documental oferece. */
  protected readonly alcance = computed(() => {
    const dado = this.dado();
    return dado === undefined ? '' : alcanceDaCondicao(this.criterio(), dado);
  });

  /** O critério como se lê em consulta, com o rótulo de cada escolha. */
  protected readonly leituraDoCriterio = computed(() => {
    const criterio = this.criterio();
    const etapa = this.etapas().find((item) => item.id === criterio.etapaRef);
    return {
      regra: rotuloDaRegraEscolhida(this.opcoesDaRegra()),
      etapa: etapa === undefined ? null : etapa.nome || 'Etapa sem nome',
      idadeMinima: leituraDoCampoDecimal(criterio.idadeMinima),
      dado: this.rotuloDoDado(criterio),
      comparacao: this.rotuloDaComparacao(criterio),
      ...this.leituraDoValor(criterio),
      areas: criterio.areas.map((codigo) => this.areas.rotuloDaArea(codigo)),
    };
  });

  private rotuloDoDado(criterio: CriterioDesempateConfigurado): string | null {
    const nome = this.dado()?.nome;
    if (nome !== undefined) return nome;
    if (criterio.dado === '') return null;
    return this.dadosLidos() ? `${criterio.dado} — fora do catálogo` : criterio.dado;
  }

  private rotuloDaComparacao(criterio: CriterioDesempateConfigurado): string | null {
    const dado = this.dado();
    if (criterio.operador === '') return null;
    return dado === undefined ? criterio.operador : rotuloDoOperador(dado, criterio.operador);
  }

  private leituraDoValor(criterio: CriterioDesempateConfigurado) {
    if (comparaComLista(criterio.operador)) {
      return { rotuloDoValor: 'Valores', valor: valoresDeListaDe(criterio) };
    }
    const escalar = valorEscalarDe(criterio);
    if (this.dado()?.tipoDominio === 'BOOLEANO') {
      const resposta = RESPOSTAS_BOOLEANAS.find((opcao) => opcao.valor === escalar);
      return { rotuloDoValor: 'Resposta', valor: resposta?.rotulo ?? escalar };
    }
    return { rotuloDoValor: 'Valor', valor: escalar };
  }

  protected idDoMotivoDoLimite(direcao: 'subir' | 'descer'): string {
    return `desemp-${direcao}-motivo-${this.indice()}`;
  }

  protected motivoDoLimite(limite: boolean, direcao: 'subir' | 'descer'): string | null {
    return descricaoDaIndisponibilidade(
      this.paradaDaEdicao,
      limite ? this.idDoMotivoDoLimite(direcao) : null,
    );
  }

  protected recusaDe(campo: CampoDoCriterio): string | null {
    return this.recusas().get(campo) ?? null;
  }

  /** O id do texto da recusa do campo, para o `aria-describedby`, quando há recusa. */
  protected idDaRecusa(campo: CampoDoCriterio): string | null {
    return this.recusaDe(campo) === null ? null : this.idDoTexto(campo);
  }

  /** O id do texto da recusa do campo, que fica na tela mesmo sem recusa. */
  protected idDoTexto(campo: CampoDoCriterio): string {
    return `desemp-${campo}-erro-${this.indice()}`;
  }

  /** A condição que o componente devolve: só os três campos do predicado entram no critério. */
  protected alterarCondicao(condicao: CondicaoDeDado): void {
    this.alterar.emit({ dado: condicao.dado, operador: condicao.operador, valor: condicao.valor });
  }
}
