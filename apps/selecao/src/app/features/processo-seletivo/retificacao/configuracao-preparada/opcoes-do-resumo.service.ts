import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import {
  RegrasCatalogoApi,
  type DocumentoDaConfiguracaoReferenciaDeRegra,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeAtos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-atos.service';
import { LeituraDeCatalogo } from '../../wizard/passos/cronograma/catalogos/leitura-de-catalogo';
import { VocabulariosDaRegra } from '../../wizard/shared/deliberacao/vocabularios-da-regra.service';
import { nomeDaRegra } from '../../wizard/shared/nome-da-regra';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { chaveDaCategoria } from '../bancas/texto-dos-campos-da-banca';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';

const REGRAS_SEM_NOME = 'Não foi possível carregar os nomes das regras de preenchimento das vagas.';

type Regra = DocumentoDaConfiguracaoReferenciaDeRegra;

/** Os nomes das regras de vagas e das opções das bancas, que o arquivo identifica só pelo código. */
@Injectable()
export class OpcoesDoResumo {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly injetor = inject(Injector);
  private readonly api = inject(RegrasCatalogoApi);
  private readonly consequencias = inject(CatalogoDasConsequenciasDeIndeferimento);
  private readonly documentos = inject(CatalogoDeDocumentos);
  private readonly atos = inject(CatalogoDeAtos);
  private readonly regrasDoPreenchimento = inject(CatalogoDasRegrasDoPreenchimento);
  /** O serviço lê as listas assim que nasce: só nasce quando há um arquivo em uso. */
  private readonly deliberacao = signal<VocabulariosDaRegra | null>(null);

  /** A regra de remanejamento da forma antiga, que o catálogo do preenchimento não traz. */
  private readonly regraAntiga = computed(
    () => this.edicao.base()?.documento.ordemDeRemanejamento?.regra,
  );
  private readonly pediuARegraAntiga = signal(false);
  private readonly regraAntigaLida = signal<RegraCatalogoDto | null>(null);
  private readonly leituraDaRegraAntiga = new LeituraDeCatalogo({
    buscar: () =>
      this.api.obterVersao(this.regraAntiga()?.codigo ?? '', this.regraAntiga()?.versao ?? ''),
    aplicar: (regra) => this.regraAntigaLida.set(regra),
  });

  readonly carregando = computed(
    () =>
      this.consequencias.carregando() ||
      this.atos.carregando() ||
      this.regrasDoPreenchimento.situacao() === 'carregando' ||
      this.lendoADeliberacao() ||
      (this.pediuARegraAntiga() && this.leituraDaRegraAntiga.carregando()),
  );
  readonly erro = computed(
    () =>
      this.consequencias.erro() ??
      this.deliberacao()?.mensagem() ??
      this.leituraDaRegraAntiga.erro() ??
      (this.regrasDoPreenchimento.situacao() === 'falhou' ? REGRAS_SEM_NOME : null),
  );
  /** Vazia até que haja um arquivo em uso. */
  readonly opcoes = computed(() => {
    const deliberacao = this.deliberacao();
    if (!deliberacao) return [];
    const categorias = this.documentos.categorias();
    return [
      ...opcoesDaDeliberacao(deliberacao),
      ...this.consequencias.consequencias(),
      ...this.atos
        .atos()
        .map(({ codigo, nome }) => ({ codigo: chaveDoTipoDeAto(codigo), rotulo: nome })),
      ...categorias.map(({ codigo, nome }) => ({ codigo: chaveDaCategoria(codigo), rotulo: nome })),
    ];
  });

  carregar(): void {
    this.consequencias.carregar();
    this.atos.carregar();
    if (this.regraAntiga()) {
      this.pediuARegraAntiga.set(true);
      this.leituraDaRegraAntiga.carregar();
    }
    if (this.regrasDoPreenchimento.situacao() !== 'pronta') this.regrasDoPreenchimento.carregar();
    const deliberacao = this.injetor.get(VocabulariosDaRegra);
    deliberacao.recarregarIndisponiveis();
    this.deliberacao.set(deliberacao);
  }

  /** Sem nome no catálogo, mostra o código com a versão. */
  nomeDaRegra(regra: Regra): string {
    const lidas = [...this.regrasDoPreenchimento.regras(), this.regraAntigaLida()];
    const doCatalogo = lidas.find(
      (lida) => lida?.codigo === regra.codigo && lida?.versao === regra.versao,
    );
    return `${nomeDaRegra({ codigo: regra.codigo ?? '', rotulo: doCatalogo?.rotulo })}, versão ${regra.versao?.replace(/^v/i, '')}`;
  }

  private lendoADeliberacao(): boolean {
    const deliberacao = this.deliberacao();
    return !!deliberacao && !deliberacao.pronta() && !deliberacao.indisponivel();
  }
}

export function chaveDoTipoDeAto(codigo: string): string {
  return `ato:${codigo}`;
}

function opcoesDaDeliberacao(listas: VocabulariosDaRegra) {
  return [
    listas.modos(),
    listas.criterios(),
    listas.desempates(),
    listas.encerramentos(),
    listas.resultados(),
  ].flatMap(({ opcoes }) => opcoes);
}
