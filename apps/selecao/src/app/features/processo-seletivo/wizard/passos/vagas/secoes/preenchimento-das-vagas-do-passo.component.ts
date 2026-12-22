import {
  avisoDaRegraDoMomento,
  mesmaRegra,
} from '../../../shared/preenchimento-das-vagas/escolha-do-preenchimento';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
} from '@angular/core';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { paradaDaEdicaoDoPasso } from '../../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { regraPorChave } from '../../../shared/regra-por-chave';
import { OrdemDeOcupacaoComponent } from '../../../shared/preenchimento-das-vagas/ordem-de-ocupacao.component';
import { QuadroDeRemanejamentoComponent } from '../../../shared/preenchimento-das-vagas/quadro-de-remanejamento.component';
import { RegraDoPreenchimentoComponent } from '../../../shared/preenchimento-das-vagas/regra-do-preenchimento.component';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import { EscolhaDoPreenchimento } from '../servicos/escolha-do-preenchimento.service';
import type { RecusaDoCampo as RecusaDaEscolha } from '../servicos/escolha-do-preenchimento.service';
import { RecusaDoCampoComponent, type RecusaDoCampo } from '@uniplus/shared-ui/components';
import { EstadoDoPassoDeVagas } from '../servicos/estado-do-passo-de-vagas';
import { CatalogoDasRegrasDoPreenchimento } from '../../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { rotulosDasModalidades } from '../../../shared/preenchimento-das-vagas/rotulos-das-modalidades';
import { focarAposATrocaDePasso } from '../../../shared/foco-apos-renderizar';
import { RecusasDaPublicacao } from '../../../shared/recusas/recusas-da-publicacao.service';
import { passoPeloRotulo } from '../../revisao/destino-das-pendencias';
import { campoDasVagasNaRecusa, type CampoDasVagas } from '../ida-ao-campo-das-vagas';

const ID_DA_RECUSA = 'preenchimento-recusa';

/** Os destinos do foco, do preferido ao de reserva. */
const DESTINOS_DO_FOCO: Record<CampoDasVagas, readonly string[]> = {
  momento: ['preenchimento-limitacao', 'preenchimento-momento-grupo', 'preenchimento-das-vagas'],
  preenchimento: ['preenchimento-limitacao', 'preenchimento-das-vagas'],
};

@Component({
  selector: 'sel-preenchimento-das-vagas-do-passo',
  standalone: true,
  imports: [
    OrdemDeOcupacaoComponent,
    QuadroDeRemanejamentoComponent,
    RecusaDoCampoComponent,
    RegraDoPreenchimentoComponent,
  ],
  templateUrl: './preenchimento-das-vagas-do-passo.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreenchimentoDasVagasDoPassoComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly estado = inject(EstadoDoPassoDeVagas);
  protected readonly escolha = inject(EscolhaDoPreenchimento);
  protected readonly catalogo = inject(CatalogoDasRegrasDoPreenchimento);
  protected readonly parada = paradaDaEdicaoDoPasso();
  private readonly injector = inject(Injector);
  private readonly publicacao = inject(RecusasDaPublicacao, { optional: true });
  protected readonly avisoDoMomento = computed(() =>
    this.escolha.temOfertaAberta()
      ? null
      : avisoDaRegraDoMomento(this.escolha.escolha().regraDoMomento, this.escolha.opcoes().momento),
  );

  /** As da gravação e, enquanto a escolha é a que a publicação conferiu, as dela. */
  protected readonly recusasDoMomento = computed(() => [
    ...this.converter(this.escolha.recusasDe('momento')),
    ...this.momentoRecusadoNaPublicacao(),
  ]);

  /** Com a leitura do catálogo em falta e sem opção guardada, o campo do momento não aparece. */
  protected readonly momentoNaTela = computed(
    () => this.catalogo.situacao() === 'pronta' || this.escolha.opcoes().momento.length > 0,
  );

  /** Sem o campo do momento, a recusa dele aparece na seção. */
  protected readonly recusasDoBloco = computed(() => [
    ...(this.publicacao?.rascunhoAlterado() ? [] : this.daPublicacao('preenchimento')),
    ...(this.momentoNaTela() ? [] : this.recusasDoMomento()),
  ]);

  protected readonly idDaRecusaDoBloco = computed(() =>
    this.recusasDoBloco().length > 0 ? ID_DA_RECUSA : null,
  );

  protected readonly descricaoDaSecao = computed(() =>
    idsDeDescricao(this.parada.idDoMotivo(), this.idDaRecusaDoBloco()),
  );

  constructor() {
    effect(() => this.levarAoCampoPedido());
  }

  private momentoRecusadoNaPublicacao(): RecusaDoCampo[] {
    const conferida = this.publicacao?.preenchimentoDaResposta()?.regraDoMomento ?? null;
    const atual = this.escolha.escolha().regraDoMomento;
    return mesmaRegra(conferida, atual) ? this.daPublicacao('momento') : [];
  }

  private daPublicacao(campo: CampoDasVagas): RecusaDoCampo[] {
    const recusas = this.publicacao?.recusas() ?? [];
    return recusas.filter((recusa) => campoDasVagasNaRecusa(recusa.campo) === campo);
  }

  /** Espera o catálogo, porque é dele que saem as opções que recebem o foco. */
  private levarAoCampoPedido(): void {
    const campo = this.store.campoDasVagasEmFoco();
    if (campo === null) return;
    const noPasso = this.store.passoAtual() === passoPeloRotulo('Vagas').indice;
    if (noPasso && this.catalogo.situacao() === 'carregando') return;
    this.store.campoDasVagasEmFoco.set(null);
    if (noPasso) focarAposATrocaDePasso(this.injector, ...DESTINOS_DO_FOCO[campo]);
  }

  protected recarregarCatalogo(): void {
    if (this.parada.parada()) return;
    this.catalogo.carregar();
  }

  protected converter(recusas: readonly RecusaDaEscolha[]): RecusaDoCampo[] {
    return recusas.map((r) => ({ mensagem: r.texto, codigo: r.codigo, pagina: r.pagina ?? null }));
  }

  protected recusasPorLinha(
    grupo: 'ordem' | 'quadro',
    tamanho: number,
  ): Record<number, RecusaDoCampo[]> {
    return Object.fromEntries(
      Array.from({ length: tamanho }, (_, i) => [
        i,
        this.converter(this.escolha.recusasDaLinha(grupo, i)),
      ]),
    );
  }
  private readonly catalogos = inject(CatalogosDeDistribuicao);
  protected readonly rotulos = computed(() => rotulosDasModalidades(this.catalogos.modalidades()));
  protected readonly gravado = computed(() => this.store.remoteSnapshot()?.preenchimentoDasVagas);
  protected readonly ocupacao = computed(() => {
    const regra = this.escolha.escolha().regraDeOcupacao;
    return regraPorChave(
      this.escolha.opcoes().ocupacao,
      regra?.codigo ?? null,
      regra?.versao ?? null,
    );
  });
  protected readonly quadro = computed(() => {
    const regra = this.escolha.escolha().regraDoQuadro;
    return regraPorChave(
      this.escolha.opcoes().quadro,
      regra?.codigo ?? null,
      regra?.versao ?? null,
    );
  });
  protected readonly ligacoes = computed(() =>
    this.catalogos
      .modalidades()
      .filter((m) => this.escolha.conjunto().includes(m.codigo))
      .map((m) => ({ modalidadeCodigo: m.codigo, id: m.id })),
  );
  protected readonly semCadastro = computed(() =>
    this.escolha
      .conjunto()
      .filter((codigo) => !this.ligacoes().some((m) => m.modalidadeCodigo === codigo)),
  );
  // As linhas do conjunto aberto ainda aguardam decisão sobre sua composição.
  protected readonly gravacaoAbertaIndisponivel = computed(
    () => this.escolha.temOfertaAberta() && this.escolha.bloco() === null,
  );
}
