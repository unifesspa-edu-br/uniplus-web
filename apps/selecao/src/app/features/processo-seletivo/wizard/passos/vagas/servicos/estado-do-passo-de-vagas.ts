import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ModalidadeDto } from '@uniplus/shared-data/configuracao';
import { ConfiguracaoDistribuicaoVagasDto } from '@uniplus/shared-data/selecao';
import { Subscription } from 'rxjs';

import { DistribuicaoDeVagas } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { regraPorChave } from '../../../shared/regra-por-chave';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import { ehRamoFederal, quantidadeEhDeclarada } from '../composicao-de-vagas';
import { comPadraoAplicado } from '../edicao-do-quadro';
import { comAlteracaoDaOferta, comConfiguracaoPropria, seguindoOPadrao } from '../oferta-propria';
import { leituraDoPadrao } from '../leitura-do-padrao';
import {
  modalidadesDoRol,
  modalidadesGravadasPorId,
  nomeDaModalidade,
} from '../modalidades-da-distribuicao';
import { erroDasOpcoes, rotuloDasOpcoes } from '../opcoes-de-curso';
import { PadraoDoEdital, padraoDaOferta } from '../padrao-do-edital';

const PADRAO_VAZIO: PadraoDoEdital = {
  regraDistribuicaoCodigo: '',
  regraDistribuicaoVersao: '',
  ramoDaDistribuicao: null,
  regraAjusteCodigo: null,
  regraAjusteVersao: null,
  referenciaReservaDemograficaId: null,
  modalidades: [],
  pr: '',
};

/** A modalidade do padrão como a tela a lê; sem `composicaoVagas`, nem o processo nem o catálogo a dizem. */
export type ModalidadeDoPadrao = Pick<ModalidadeDto, 'id' | 'codigo' | 'nome'> & {
  readonly composicaoVagas?: string;
};

/**
 * O estado local do passo de vagas: o que o operador está fazendo e não vive no rascunho, e o que
 * se deriva dele. É o único dono desse estado e do descarte dele na troca de processo.
 */
@Injectable()
export class EstadoDoPassoDeVagas {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly catalogos = inject(CatalogosDeDistribuicao);

  /** Enquanto não há oferta, o padrão declarado fica aqui. */
  private readonly padraoPendente = signal<PadraoDoEdital>(PADRAO_VAZIO);

  readonly ofertasMarcadas = signal<ReadonlySet<string>>(new Set());
  readonly filtroDeOferta = signal('');
  /** Oferta que o operador pediu para remover, aguardando confirmação. */
  readonly remocaoPendente = signal<string | null>(null);
  readonly trocaDeRegraPendente = signal<{ codigo: string; versao: string } | null>(null);
  readonly reaplicarRolPendente = signal(false);

  /** O erro do número de opções só aparece depois de uma tentativa de avançar. */
  readonly opcoesConferidas = signal(false);
  /** O estado em que a API recusou: o erro vale enquanto o número e o quadro continuam os mesmos. */
  readonly recusaDaApiNasOpcoes = signal<{ numero: string; ofertas: number; texto: string } | null>(
    null,
  );

  /** Quadro como a regra o calcula, por oferta. Vazio até simular. */
  readonly simulacao = signal<ReadonlyMap<string, ConfiguracaoDistribuicaoVagasDto>>(new Map());
  readonly simulacaoEmVoo = signal<Subscription | null>(null);
  readonly erroDaSimulacao = signal<string | null>(null);
  /** Avança a cada edição; identifica o quadro que originou uma simulação. */
  private versao = 0;
  private readonly quadroAlteradoNaSessao = signal(false);
  /** O quadro foi editado desde que o processo foi aberto; o quadro gravado, sem edição, não pede simulação. */
  readonly quadroAlterado = this.quadroAlteradoNaSessao.asReadonly();

  readonly distribuicoes = computed(() => this.store.draft().vagas.ofertas);

  /**
   * O padrão vem da primeira oferta que o segue: é o rascunho que persiste, e guardá-lo num estado
   * próprio criaria duas fontes para o mesmo dado. Sem oferta que o siga, vale o declarado em tela.
   */
  readonly padrao = computed<PadraoDoEdital>(() => {
    const seguidora = this.distribuicoes().find((oferta) => oferta.propria !== true);
    return seguidora === undefined ? this.padraoPendente() : padraoDaOferta(seguidora);
  });

  readonly ehFederal = computed(() => ehRamoFederal(this.padrao().ramoDaDistribuicao));

  readonly regraDistribuicaoEscolhida = computed(() =>
    regraPorChave(
      this.catalogos.regrasDistribuicao(),
      this.padrao().regraDistribuicaoCodigo,
      this.padrao().regraDistribuicaoVersao,
    ),
  );

  /** O rol que a regra escolhida admite. `null` é rol aberto, inclusive enquanto não há regra. */
  readonly rolDaRegraEscolhida = computed(
    () => this.regraDistribuicaoEscolhida()?.modalidadesAdmitidas ?? null,
  );

  /** As modalidades que a seção oferece: o rol da regra, ou o catálogo inteiro quando ele é aberto. */
  readonly modalidadesOferecidas = computed(() =>
    modalidadesDoRol(this.catalogos.modalidades(), this.rolDaRegraEscolhida()),
  );

  /** A seleção do padrão bate exatamente com o rol fechado da regra escolhida; rol aberto sempre bate. */
  readonly selecaoBateComORol = computed(() => {
    const rol = this.rolDaRegraEscolhida();
    if (rol === null) return true;

    const selecionados = new Set(this.padrao().modalidades.map((m) => m.codigo));
    return rol.length === selecionados.size && rol.every((codigo) => selecionados.has(codigo));
  });

  /**
   * Em consulta, as do snapshot gravado, com o catálogo só a complementar o que ele não traz;
   * fora dela, as do catálogo que o padrão seleciona.
   */
  readonly modalidadesDoPadrao = computed(() => this.modalidadesComoNaTela(this.padrao()));

  /** As do padrão e as que só uma oferta com configuração própria oferece: são as colunas do quadro. */
  readonly modalidadesDoQuadro = computed(() =>
    this.modalidadesComoNaTela({
      modalidades: uniaoDasModalidades(this.padrao(), this.ofertasProprias()),
    }),
  );

  readonly colunasDeQuantidade = computed(() =>
    this.modalidadesDoQuadro().filter((modalidade) => this.ehDeclarada(modalidade)),
  );

  /**
   * Em consulta, as colunas saem do que o processo gravou, com ou sem catálogo. Só quando a
   * composição é desconhecida (nem o snapshot nem o catálogo a dizem) vale ter quantidade gravada
   * em alguma oferta; senão o rodapé leria "0" vagas.
   */
  readonly colunasDoQuadro = computed(() => {
    if (!this.store.emConsulta()) return this.colunasDeQuantidade();

    const comQuantidade = new Set(
      this.distribuicoes().flatMap((item) => item.quadro.map((q) => q.modalidadeId)),
    );
    return this.modalidadesDoQuadro().filter((modalidade) =>
      modalidade.composicaoVagas === undefined
        ? comQuantidade.has(modalidade.id)
        : this.ehDeclarada(modalidade),
    );
  });

  /** O que a regra calcula, e por isso o edital não preenche. */
  readonly modalidadesCalculadas = computed(() =>
    this.modalidadesDoQuadro().filter(
      (modalidade) => modalidade.composicaoVagas !== undefined && !this.ehDeclarada(modalidade),
    ),
  );

  readonly resumoDasCalculadas = computed(() => {
    const quantas = this.modalidadesCalculadas().length;
    const sujeito = quantas === 1 ? '1 modalidade tem' : `${quantas} modalidades têm`;

    return `${sujeito} a quantidade calculada pela regra, a partir do total de vagas e do percentual de reserva. O edital não fixa esse valor: ele aparece no quadro depois da simulação.`;
  });

  readonly padraoLido = computed(() =>
    leituraDoPadrao({
      padrao: this.padrao(),
      modalidades: this.modalidadesDoPadrao(),
      referencias: this.catalogos.referencias(),
      catalogoLido: this.catalogos.situacao() === 'lido',
      motivoDaAusencia: this.catalogos.motivoDaAusencia(),
    }),
  );

  readonly ofertasDisponiveis = computed(() => {
    const usadas = new Set(this.distribuicoes().map((item) => item.ofertaCursoId));
    return this.catalogos.ofertas().filter((oferta) => !usadas.has(oferta.id));
  });

  readonly ofertasParaEscolher = computed(() => {
    const termo = this.filtroDeOferta().trim().toLowerCase();
    const disponiveis = this.ofertasDisponiveis();
    if (termo === '') return disponiveis;

    return disponiveis.filter((oferta) =>
      this.catalogos.rotuloDaOfertaOuSemNome(oferta.id).toLowerCase().includes(termo),
    );
  });

  /** As ofertas com configuração própria, que o padrão não reescreve. */
  readonly ofertasProprias = computed(() =>
    this.distribuicoes().filter((item) => item.propria === true),
  );

  /** A simulação cobre todas as ofertas do quadro; uma edição descarta o resultado. */
  readonly simulacaoCobreOQuadro = computed(() =>
    this.distribuicoes().every((item) => this.simulacao().has(item.ofertaCursoId)),
  );

  /** Só o quadro alterado precisa ser simulado: o gravado e intacto já foi conferido ao gravar. */
  readonly faltaSimular = computed(() => this.quadroAlterado() && !this.simulacaoCobreOQuadro());

  readonly indicaCursoDaListaDeEspera = computed(
    () => this.store.draft().opcoesDeCurso.indicaCursoDaListaDeEspera,
  );
  readonly numeroDeOpcoes = computed(() => this.store.draft().opcoesDeCurso.numero);
  readonly opcoesLidas = computed(() => rotuloDasOpcoes(this.numeroDeOpcoes()));

  readonly erroDasOpcoes = computed<string | null>(() => {
    const recusa = this.recusaDaApiNasOpcoes();
    const numero = this.numeroDeOpcoes();
    const ofertas = this.distribuicoes().length;
    if (recusa !== null && recusa.numero === numero && recusa.ofertas === ofertas) {
      return recusa.texto;
    }
    return this.opcoesConferidas() ? erroDasOpcoes(numero, ofertas) : null;
  });

  constructor() {
    // A rota é reusada entre processos e `store.reset()` não alcança signal de serviço. Sem
    // descartar o que é local, o processo seguinte abriria com a simulação, o padrão e as
    // confirmações do anterior; e a simulação antiga valeria como cobertura, porque a checagem é
    // por id de oferta e dois processos do mesmo catálogo compartilham as ofertas.
    effect(() => {
      this.store.geracao();
      untracked(() => this.descartarEstadoLocal());
    });
    this.observarRecusaDasOpcoes();
  }

  private observarRecusaDasOpcoes(): void {
    effect(() => {
      const numero = this.numeroDeOpcoes();
      const ofertas = this.distribuicoes().length;
      untracked(() => {
        const recusa = this.recusaDaApiNasOpcoes();
        if (recusa && (recusa.numero !== numero || recusa.ofertas !== ofertas)) {
          this.recusaDaApiNasOpcoes.set(null);
        }
      });
    });
  }

  versaoDoQuadro(): number {
    return this.versao;
  }

  /** Uma edição depois da simulação torna o resultado obsoleto e solta a requisição a caminho. */
  descartarSimulacao(): void {
    this.versao += 1;
    this.abandonarSimulacaoEmVoo();
    if (this.simulacao().size > 0) this.simulacao.set(new Map());
  }

  abandonarSimulacaoEmVoo(): void {
    this.simulacaoEmVoo()?.unsubscribe();
    this.simulacaoEmVoo.set(null);
  }

  /** Troca as ofertas do rascunho; o quadro mudou, então a simulação deixa de valer. */
  substituir(ofertas: readonly DistribuicaoDeVagas[]): void {
    this.quadroAlteradoNaSessao.set(true);
    this.descartarSimulacao();
    this.store.patchObjectSection('vagas', { ofertas: [...ofertas] });
  }

  alterarPadrao(patch: Partial<PadraoDoEdital>): void {
    const proximo = { ...this.padrao(), ...patch };
    this.padraoPendente.set(proximo);
    this.substituir(
      comPadraoAplicado(this.distribuicoes(), proximo, this.catalogos.modalidadePorId()),
    );
  }

  /** A oferta passa a ter configuração própria, partindo do que tem agora. */
  tornarPropria(ofertaCursoId: string): void {
    this.padraoPendente.set(this.padrao());
    this.substituir(comConfiguracaoPropria(this.distribuicoes(), ofertaCursoId));
  }

  /** A oferta volta a seguir o padrão em tela e perde o que tinha de próprio. */
  voltarAoPadrao(ofertaCursoId: string): void {
    const ofertas = this.distribuicoes();
    this.substituir(
      seguindoOPadrao(ofertas, ofertaCursoId, this.padrao(), this.catalogos.modalidadePorId()),
    );
  }

  alterarOferta(ofertaCursoId: string, patch: Partial<PadraoDoEdital>): void {
    const ofertas = this.distribuicoes();
    this.substituir(
      comAlteracaoDaOferta(ofertas, { ofertaCursoId, patch }, this.catalogos.modalidadePorId()),
    );
  }

  /** Tirar a última oferta que segue o padrão não leva o padrão junto. */
  removerOferta(ofertaCursoId: string): void {
    const restantes = this.distribuicoes().filter((item) => item.ofertaCursoId !== ofertaCursoId);
    this.padraoPendente.set(this.padrao());

    this.substituir(restantes);
  }

  modalidadeSelecionada(modalidadeId: string): boolean {
    return this.padrao().modalidades.some((modalidade) => modalidade.id === modalidadeId);
  }

  /**
   * A oferta oferece a modalidade e o edital declara a quantidade dela no ramo da oferta: só então
   * a célula do quadro pede número.
   */
  declaradaNaOferta(oferta: DistribuicaoDeVagas, modalidadeId: string): boolean {
    const composicao = this.modalidadesDoQuadro().find(
      (m) => m.id === modalidadeId,
    )?.composicaoVagas;
    return (
      composicao !== undefined &&
      oferta.modalidades.some((modalidade) => modalidade.id === modalidadeId) &&
      quantidadeEhDeclarada(composicao, ehRamoFederal(oferta.ramoDaDistribuicao))
    );
  }

  /** A coluna é do edital quando alguma oferta que a oferece a declara; sem oferta, vale o padrão. */
  private ehDeclarada(modalidade: ModalidadeDoPadrao): boolean {
    if (modalidade.composicaoVagas === undefined) return false;
    const ofertas = this.distribuicoes();
    if (ofertas.length === 0) {
      return quantidadeEhDeclarada(modalidade.composicaoVagas, this.ehFederal());
    }
    return ofertas.some((oferta) => this.declaradaNaOferta(oferta, modalidade.id));
  }

  private modalidadesComoNaTela(
    selecao: Pick<PadraoDoEdital, 'modalidades'>,
  ): ModalidadeDoPadrao[] {
    if (!this.store.emConsulta()) {
      return modalidadesSelecionadas(selecao, this.catalogos.modalidades());
    }

    return modalidadesDoPadraoGravado(
      selecao,
      this.distribuicoes(),
      this.catalogos.modalidades(),
      this.catalogos.modalidadePorId(),
    );
  }

  private descartarEstadoLocal(): void {
    this.quadroAlteradoNaSessao.set(false);
    this.descartarSimulacao();
    this.erroDaSimulacao.set(null);
    this.padraoPendente.set(PADRAO_VAZIO);
    this.ofertasMarcadas.set(new Set());
    this.filtroDeOferta.set('');
    this.remocaoPendente.set(null);
    this.trocaDeRegraPendente.set(null);
    this.reaplicarRolPendente.set(false);
    this.opcoesConferidas.set(false);
    this.recusaDaApiNasOpcoes.set(null);
  }
}

function modalidadesDoPadraoGravado(
  padrao: Pick<PadraoDoEdital, 'modalidades'>,
  distribuicoes: readonly DistribuicaoDeVagas[],
  modalidades: readonly ModalidadeDto[],
  catalogo: ReturnType<CatalogosDeDistribuicao['modalidadePorId']>,
): ModalidadeDoPadrao[] {
  const vigentes = new Map(modalidades.map((modalidade) => [modalidade.id, modalidade]));
  const gravadas = modalidadesGravadasPorId(distribuicoes, catalogo);
  return padrao.modalidades.map((modalidade) => ({
    id: modalidade.id,
    codigo: modalidade.codigo,
    nome: nomeDaModalidade(modalidade.nome, vigentes.get(modalidade.id)?.nome),
    composicaoVagas: gravadas.get(modalidade.id)?.composicaoVagas || undefined,
  }));
}

function modalidadesSelecionadas(
  padrao: Pick<PadraoDoEdital, 'modalidades'>,
  modalidades: readonly ModalidadeDto[],
): ModalidadeDoPadrao[] {
  const selecionadas = new Set(padrao.modalidades.map((modalidade) => modalidade.id));
  return modalidades
    .filter((modalidade) => selecionadas.has(modalidade.id))
    .map((modalidade) => ({ ...modalidade, composicaoVagas: modalidade.composicaoVagas.codigo }));
}

function uniaoDasModalidades(
  padrao: PadraoDoEdital,
  proprias: readonly DistribuicaoDeVagas[],
): PadraoDoEdital['modalidades'] {
  const porId = new Map(
    [...padrao.modalidades, ...proprias.flatMap((oferta) => oferta.modalidades)].map(
      (modalidade) => [modalidade.id, modalidade] as const,
    ),
  );
  return [...porId.values()];
}
