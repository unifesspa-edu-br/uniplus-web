import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { avisoDoCriterioSemArea } from './aviso-do-criterio-sem-area';
import { computed, inject, Injectable } from '@angular/core';
import type { DefinirClassificacaoRequest } from '@uniplus/shared-data/selecao';
import { type ProblemDetails, ProblemI18nService, separarCausas } from '@uniplus/shared-core/http';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import type { ConfirmacaoDeGravacao } from '../../passo-do-wizard';
import { ValidacaoDoPasso } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import {
  gravarNoPasso,
  RESPOSTA_DESCARTADA,
  type RespostaDescartada,
} from '../../shared/gravacao/gravacao-no-passo';
import type { ResultadoGravacaoComInconclusiva } from '../../shared/gravacao/resultado-da-gravacao';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { recusaDoServidor } from '../../shared/gravacao/recusa-do-servidor';
import {
  resumoDaFalhaDoServidor,
  resumoDaRecusa,
  resumoOuAvisoDosCampos,
} from '../../shared/resumo-da-recusa';
import {
  conferirDesempateGravado,
  type PendenciaDoCriterioGravado,
} from '../desempate/conferencia-do-desempate-gravado';
import {
  recusasDoCorte,
  recusasDoCorteNaFalhaDoServidor,
  type CampoDaRegra,
} from '../eliminacao/recusas-da-eliminacao';
import { quadroDoCorte, rotuloDaArea } from '../eliminacao/regras-de-eliminacao';
import { confirmacaoDaClassificacao } from './confirmacao-da-classificacao';
import { LeituraDoCadastroDePesos } from './leitura-do-cadastro-de-pesos.service';
import { comoComandoDeClassificacao, recusaNoPassoDaFormula } from './classificacao-para-comando';
import {
  FATO_DA_EDICAO_DO_ENEM,
  comoOpcoesDasEdicoes,
  declaraEdicoesDoEnem,
} from './edicoes-do-enem';
import {
  type ControleDoCatalogo,
  recusasDoCatalogo,
  semARegraDeEliminacao,
  semOsControles,
} from './recusas-do-catalogo';
import { recusasDaFormula } from './recusas-da-formula';
import {
  recusasDaFormulaNaFalhaDoServidor,
  textoNaFalhaDoServidor,
} from './recusas-na-falha-do-servidor';
import {
  ficaNoCampoDoPasso,
  julgaOCatalogo,
  textoNoResumo,
  type PassoDaClassificacao,
} from './recusas-por-passo';
import { recusaPorCriterioGravadoSemQuadro } from '../desempate/recusas-do-desempate';

/** O resumo de cada passo quando todas as causas ficaram junto dos campos dele. */
const CORRIJA_OS_CAMPOS_MARCADOS: Readonly<Record<PassoDaClassificacao, string>> = {
  formula: 'O servidor recusou a fórmula e a precisão. Corrija os campos marcados.',
  eliminacao: 'O servidor recusou as regras de eliminação. Corrija os campos marcados.',
};

const MENSAGEM_SEM_CADASTRO_DO_PROCESSO =
  'O cadastro do processo precisa estar concluído antes de configurar a classificação.';

/**
 * A gravação da classificação inteira — regra de cálculo, precisão, ordem de alocação e o vetor de
 * eliminação — num comando só, e o que ela diz ao responder: as recusas por campo das regras, o
 * quadro de pesos que o servidor congelou e as edições do ENEM, gravadas depois.
 *
 * Os passos Fórmula e Eliminação gravam por aqui, cada um com o que o rascunho tem nos dois: o
 * comando substitui a classificação inteira, e não há gravação parcial dela.
 */
@Injectable()
export class GravacaoDaClassificacao {
  constructor() {
    inject(GravacaoDoProcesso, { optional: true })
      ?.gravacaoConfirmadaNaRepeticao.pipe(takeUntilDestroyed())
      .subscribe((aviso) => {
        if (aviso.recurso === 'classificacao') {
          this.registrarGravacaoConcluida(this.classificacao().resolucaoPesoAreaEnem || null, true);
        }
        if (aviso.recurso === 'opcoesDeclaradas') {
          this.edicoesAceitas(this.store.classificacao.edicoesGravadas() ?? []);
        }
      });
  }

  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cadastro = inject(CadastroInicial);
  private readonly cadastroDePesos = inject(LeituraDoCadastroDePesos);
  private readonly releitura = inject(ReleituraDoSnapshot);
  private readonly problemI18n = inject(ProblemI18nService);
  /** Só a classificação: uma tecla em outro passo não refaz a conferência do desempate. */
  private readonly classificacao = computed(() => this.store.draft().classificacao);
  /** As recusas a um campo de uma regra de eliminação ficam no estado da classificação, como as do catálogo. */
  private readonly recusasPorCampo = this.store.classificacao.recusasPorCampoDaEliminacao;

  recusaDoCampo(indice: number, campo: CampoDaRegra): string | null {
    return this.recusasPorCampo().get(`${indice}.${campo}`) ?? null;
  }
  /** As recusas do catálogo ficam no estado da classificação, que a troca de processo reinicia. */
  private readonly recusasDoCatalogo = this.store.classificacao.recusasDoCatalogo;

  recusasDoControle(controle: ControleDoCatalogo): readonly RecusaDoCampo[] {
    return this.recusasDoCatalogo().get(controle) ?? [];
  }

  esquecerRecusasDoControle(controle: ControleDoCatalogo): void {
    if (this.recusasDoCatalogo().has(controle))
      this.recusasDoCatalogo.update((mapa) => semOsControles(mapa, (chave) => chave === controle));
  }
  /**
   * Remover a regra da posição muda as seguintes: a recusa dela sai, as das posteriores descem uma
   * posição e as anteriores ficam. As do corte, guardadas por índice, são todas esquecidas.
   */
  removerRecusasDaRegraDeEliminacao(indice: number): void {
    this.recusasPorCampo.set(new Map());
    this.recusasDoCatalogo.update((mapa) => semARegraDeEliminacao(mapa, indice));
  }

  esquecerRecusasDa(indice: number): void {
    const restantes = [...this.recusasPorCampo()].filter(
      ([chave]) => !chave.startsWith(`${indice}.`),
    );
    if (restantes.length < this.recusasPorCampo().size)
      this.recusasPorCampo.set(new Map(restantes));
  }
  /**
   * As áreas que o cadastro lido não tem em todos os grupos da resolução do rascunho. Só avisa: a
   * gravação copia o quadro do cadastro que o servidor tem, que pode ter mudado depois da leitura,
   * e quem julga é ele.
   */
  readonly avisoDoDesempatePorArea = computed(() => {
    // Só para consulta não há gravação a avisar.
    if (!this.store.edicaoPermitida()) return [];
    const resolucao = this.classificacao().resolucaoPesoAreaEnem;
    return this.pendenciasDoDesempateGravado()
      .filter(({ semQuadro }) => !semQuadro)
      .map((pendencia) => avisoDoCriterioSemArea(pendencia, resolucao));
  });

  private readonly pendenciasDoDesempateGravado = computed<readonly PendenciaDoCriterioGravado[]>(
    () => {
      // Depois de uma gravação do desempate sem resposta conclusiva, só o servidor sabe o que tem.
      const gravados = this.store.classificacao.criteriosDesempateGravados();
      if (gravados === null) return [];
      const conferencia = conferirDesempateGravado(
        gravados,
        this.classificacao(),
        this.cadastroDePesos.leitura(),
      );
      return conferencia.resultado === 'com-pendencias' ? conferencia.pendencias : [];
    },
  );
  /**
   * O resumo do que a gravação envia, ou `null` quando ela já se sabe recusada: sem confirmação, o
   * `gravar()` mostra a recusa sem chamar a API.
   */
  confirmacao(): ConfirmacaoDeGravacao | null {
    if (this.recusasCertasPeloDesempate().length > 0) return null;

    return confirmacaoDaClassificacao({
      draft: this.store.draft(),
      avisosDoDesempate: this.avisoDoDesempatePorArea(),
      criteriosAdiados: this.criteriosAdiados(),
      rotuloDaArea: (codigo) => rotuloDaArea(this.quadroDoCorte(), codigo),
    });
  }
  /**
   * O passo Desempate adia a gravação dos critérios por área até a classificação: é aqui que eles
   * saem, e quem confirma precisa ver quais são.
   */
  private criteriosAdiados() {
    return this.store.classificacao.desempatePendenteDeGravacao()
      ? this.store.draft().desempate
      : [];
  }

  private quadroDoCorte() {
    return quadroDoCorte(
      this.classificacao(),
      this.cadastroDePesos.leitura(),
      this.store.classificacao.gravada(),
    );
  }
  /**
   * O servidor recusa a classificação que deixa sem nota de área um critério de desempate já
   * gravado que a cita. Com o rascunho fora do ENEM pela média ponderada, a recusa é certa, e a
   * gravação nem é tentada. Confere o que está gravado, e por isso fica fora do `validar()` dos
   * passos: a publicação valida todos antes de gravá-los, e o Desempate, gravado antes, pode
   * resolver a pendência.
   */
  private recusasCertasPeloDesempate(): string[] {
    return this.pendenciasDoDesempateGravado()
      .filter(({ semQuadro }) => semQuadro)
      .map(({ posicao }) => recusaPorCriterioGravadoSemQuadro(posicao));
  }
  /**
   * Grava a classificação do rascunho e, dando certo, as edições do ENEM aceitas. `passo` é o que
   * gravou: o resumo dele traz também as recusas dos campos do outro passo.
   */
  gravar(passo: PassoDaClassificacao): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const processoId = this.store.processoSeletivoId();
    if (processoId === null) return recusada([MENSAGEM_SEM_CADASTRO_DO_PROCESSO]);

    const certas = this.recusasCertasPeloDesempate();
    if (certas.length > 0) return recusada(certas);
    this.esquecerRecusas();
    return gravarNoPasso(this.store, () => this.enviarClassificacao(processoId, passo));
  }

  private async enviarClassificacao(
    processoId: string,
    passo: PassoDaClassificacao,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const geracao = this.store.geracao();
    const comando = comoComandoDeClassificacao(this.classificacao());
    const resultado = await this.releitura.gravando(() =>
      this.definirClassificacao(processoId, comando, geracao, passo),
    );

    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (!resultado.ok)
      return recusaDoServidor(resultado.problem, this.resumo(resultado.problem, passo));
    return this.gravarEdicoesDoEnem(processoId, geracao, passo);
  }
  /**
   * Sem resposta conclusiva o servidor pode ter gravado, com ou sem quadro: o que ele tem fica
   * desconhecido.
   */
  private async definirClassificacao(
    processoId: string,
    comando: DefinirClassificacaoRequest,
    geracao: number,
    passo: PassoDaClassificacao,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    const resposta = await this.cadastro.definirClassificacao(processoId, comando, passo);
    if (geracao !== this.store.geracao()) return resposta;
    if (resposta.ok) this.registrarGravacaoConcluida(comando.resolucaoPesoAreaEnem ?? null);
    else if (resposta.inconclusiva) this.store.classificacao.marcarDesconhecida();
    return resposta;
  }
  /** As recusas julgaram o envio anterior: o reenvio e a gravação aceita as tiram dos campos. */
  private esquecerRecusas(): void {
    this.recusasPorCampo.set(new Map());
    this.recusasDoCatalogo.set(new Map());
    this.store.classificacao.descartarRecusas();
    this.store.classificacao.recusaDaEscalaDaNotaFinal.set(null);
    this.store.classificacao.recusaDasCasasArredondamento.set(null);
  }

  private registrarGravacaoConcluida(resolucaoGravada: string | null, jaRelida = false): void {
    this.esquecerRecusas();
    if (!jaRelida) this.registrarQuadroCongelado(resolucaoGravada);
    this.retirarEdicoesSeSemEnem();
  }
  /** A classificação gravada sem a nota do ENEM faz o servidor retirar as edições que tinha. */
  private retirarEdicoesSeSemEnem(): void {
    if (!this.classificacao().baseadoEmEnem) this.store.classificacao.edicoesGravadas.set([]);
  }
  /**
   * As edições do ENEM escolhidas na fórmula, gravadas depois da classificação: o servidor só as
   * aceita de processo cuja classificação gravada é baseada em ENEM. Sem edição escolhida não há o
   * que gravar, e a pendência de publicação diz que falta declará-las.
   */
  private async gravarEdicoesDoEnem(
    processoId: string,
    geracao: number,
    passo: PassoDaClassificacao,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const draft = this.store.draft();
    const edicoes = draft.classificacao.edicoesEnem;
    if (!declaraEdicoesDoEnem(draft) || edicoes.length === 0) return { valid: true };

    const resposta = await this.enviarEdicoes(processoId, edicoes, passo);
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    return resposta.ok
      ? this.edicoesAceitas(edicoes)
      : this.edicoesRecusadas(resposta.problem, resposta.inconclusiva);
  }

  private enviarEdicoes(
    processoId: string,
    edicoes: readonly string[],
    passo: PassoDaClassificacao,
  ) {
    return this.cadastro.definirOpcoesDeclaradas(
      processoId,
      FATO_DA_EDICAO_DO_ENEM,
      {
        opcoes: comoOpcoesDasEdicoes(edicoes),
      },
      passo,
    );
  }

  private edicoesAceitas(enviadas: readonly string[]): ValidacaoDoPasso {
    this.store.classificacao.edicoesGravadas.set(enviadas);
    this.store.classificacao.recusaDasEdicoesDoEnem.set(null);
    return { valid: true };
  }
  /** Sem resposta conclusiva o servidor pode ter aceitado a lista: o que ele tem fica desconhecido. */
  private edicoesRecusadas(problema: ProblemDetails, inconclusiva: boolean): ValidacaoDoPasso {
    if (inconclusiva) this.store.classificacao.edicoesGravadas.set(null);
    const titulo = this.problemI18n.resolve(problema).title;
    const recusa = problema.status >= 500 ? (problema.detail ?? titulo) : titulo;
    this.store.classificacao.recusaDasEdicoesDoEnem.set(recusa);
    return recusaDoServidor(problema, [recusaNoPassoDaFormula('Edições do ENEM', recusa)]);
  }

  /**
   * O resumo da recusa no passo que gravou: as causas que os passos Fórmula e precisão e
   * Eliminação mostram junto do campo ficam lá, guardadas por `guardarRecusas`, e as do outro passo
   * também entram no resumo, com o nome dele; as demais vêm com o texto da tela, quando ela as
   * explica, ou com a mensagem da API. Com todas no campo, o resumo traz o aviso que os aponta. Na
   * falha do servidor (status 500 ou mais) o resumo explica todas as causas, nos dois passos.
   */
  private resumo(problema: ProblemDetails, passo: PassoDaClassificacao): string[] {
    this.guardarRecusas(problema);
    if (problema.status >= 500) return this.resumoDaFalha(problema);
    const classificacao = this.classificacao();
    const resumo = resumoDaRecusa(
      problema,
      (erro) => textoNoResumo(erro, problema, passo, classificacao),
      (erro) => ficaNoCampoDoPasso(erro, problema, passo, classificacao),
      () => this.problemI18n.resolve(problema).title,
    );
    return resumoOuAvisoDosCampos(resumo, CORRIJA_OS_CAMPOS_MARCADOS[passo]);
  }

  private resumoDaFalha(problema: ProblemDetails): string[] {
    const explicar = textoNaFalhaDoServidor(separarCausas(problema.errors).deCampo);
    return resumoDaFalhaDoServidor(
      problema,
      explicar,
      () => this.problemI18n.resolve(problema).title,
    );
  }

  private guardarRecusas(problema: ProblemDetails): void {
    const { doCorte, daFormula } = this.recusasDosCampos(problema);
    this.recusasPorCampo.set(doCorte);
    if (julgaOCatalogo(problema)) this.recusasDoCatalogo.set(recusasDoCatalogo(problema));
    const { classificacao } = this.store;
    classificacao.registrarRecusasDaFormula(daFormula, this.cadastroDePesos.leitura().pedida);
  }

  /**
   * Abaixo de 500, as causas vão aos campos que a tela mostra; na falha do servidor, só as que a
   * tela reconhece pelo código, sem conferir o que o rascunho mostra.
   */
  private recusasDosCampos(problema: ProblemDetails) {
    const erros = separarCausas(problema.errors).deCampo;
    if (problema.status >= 500)
      return {
        doCorte: recusasDoCorteNaFalhaDoServidor(erros),
        daFormula: recusasDaFormulaNaFalhaDoServidor(erros),
      };
    const classificacao = this.classificacao();
    return {
      doCorte: recusasDoCorte(erros, classificacao.regrasEliminacao),
      daFormula: recusasDaFormula(erros, classificacao),
    };
  }

  /**
   * A gravação que deu certo diz o que o processo passou a ter: sem resolução, nenhum quadro; com
   * ela, o quadro que o cadastro do servidor tinha para a resolução. O cadastro lido aqui dá a
   * cópia presumida, por confirmar na releitura que `gravando` faz — ou que a publicação faz no fim
   * da varredura; sem ele lido, só a releitura diz o que foi copiado.
   */
  private registrarQuadroCongelado(resolucaoGravada: string | null): void {
    const cadastro = this.cadastroDePesos.leitura();
    const quadro = cadastro.lido ? cadastro.quadroDaResolucaoEscolhida : [];
    if (resolucaoGravada === null) this.store.classificacao.registrarGravadaSemQuadro();
    else if (quadro.length > 0)
      this.store.classificacao.registrarGravadaComQuadro(resolucaoGravada, quadro);
    else this.store.classificacao.marcarDesconhecida();
  }
}

function recusada(messages: string[]): Promise<ValidacaoDoPasso> {
  return Promise.resolve({ valid: false, messages });
}
