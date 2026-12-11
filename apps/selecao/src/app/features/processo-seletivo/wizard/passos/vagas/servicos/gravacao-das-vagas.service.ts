import { inject, Injectable } from '@angular/core';
import {
  distribuirCausas,
  isApiOk,
  ProblemDetails,
  ProblemI18nService,
  referenciaDaRecusa,
  type ReferenciaAoSuporte,
} from '@uniplus/shared-core/http';
import { OrigemCandidatosCodigo, ProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { ValidacaoDoPasso } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CadastroInicial } from '../../../shared/cadastro-inicial.service';
import {
  GravacaoDosCamposPressupostos,
  dadosCitadosPelasModalidadesOfertadas,
} from '../../../shared/campos-pressupostos.service';
import {
  gravarNoPasso,
  RESPOSTA_DESCARTADA,
  RespostaDescartada,
} from '../../../shared/gravacao/gravacao-no-passo';
import { recusaDoServidor } from '../../../shared/gravacao/recusa-do-servidor';
import { comandoDaCascata, comandoDeRemocaoDaCascata } from '../cascata-de-remanejamento';
import type { CascataRemanejamentoComponent } from '../cascata-remanejamento.component';
import { comoComando } from '../distribuicao-para-comando';
import {
  CODIGO_ACIMA_DAS_OFERTAS,
  numeroDeOpcoesPrimeiro,
  recusadoPorOpcoesAcimaDasOfertas,
  TEXTO_OPCOES_ACIMA_DAS_OFERTAS,
} from '../opcoes-de-curso';
import { EstadoDoPassoDeVagas } from './estado-do-passo-de-vagas';

const MENSAGEM_CASCATA_INCOMPLETA =
  'Escolha a regra de remanejamento e confirme a matriz antes de gravar as vagas.';

/** Uma gravação do passo, na ordem em que o servidor a aceita, com o que diz ao concluir. */
interface EtapaDeGravacao {
  readonly gravada: string;
  readonly gravar: () => Promise<
    { ok: true } | { ok: false; problem: ProblemDetails; inconclusiva: boolean }
  >;
}

/**
 * A gravação do passo: o número de opções e a distribuição, depois a cascata de remanejamento e,
 * por fim, a releitura das regras que o servidor congelou nas modalidades ofertadas.
 *
 * Até aqui o quadro vive no rascunho: com vinte ofertas, gravar célula a célula transformaria o
 * preenchimento numa sequência de idas ao servidor. A cascata referencia modalidades que só
 * existem depois de a oferta ser gravada, e as duas chamadas são independentes: a falha de uma
 * não desfaz a outra, e a mensagem diz qual parte gravou.
 */
@Injectable()
export class GravacaoDasVagas {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly estado = inject(EstadoDoPassoDeVagas);
  private readonly api = inject(ProcessosSeletivosApi);
  private readonly cadastro = inject(CadastroInicial);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly camposPressupostos = inject(GravacaoDosCamposPressupostos);

  gravar(
    processoId: string,
    cascata: CascataRemanejamentoComponent | undefined,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    return gravarNoPasso(this.store, () => this.gravarVagasECascata(processoId, cascata));
  }

  private async gravarVagasECascata(
    processoId: string,
    cascata: CascataRemanejamentoComponent | undefined,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const geracao = this.store.geracao();
    this.limparRecusas(cascata);
    const recusa = await this.gravarOpcoesEDistribuicao(processoId, geracao);
    if (recusa !== null) return recusa;
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    const gravouACascata = await this.persistirCascata(processoId, cascata);
    return this.acompanharAposCascata(processoId, geracao, gravouACascata);
  }

  private async acompanharAposCascata(
    processoId: string,
    geracao: number,
    gravouACascata: ValidacaoDoPasso,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    const acompanhamento = await this.acompanharAsRegrasDasModalidades(processoId);
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (!gravouACascata.valid) return this.cascataNaoGravada(gravouACascata);
    return acompanhamento;
  }

  limparRecusas(cascata: CascataRemanejamentoComponent | undefined): void {
    this.estado.recusaDaApiNasOpcoes.set(null);
    cascata?.seletor.limparRecusa();
  }

  private cascataNaoGravada(resultado: ValidacaoDoPasso): ValidacaoDoPasso {
    this.store.vagasGravadasDefasadas.set(true);
    return {
      ...resultado,
      messages: [
        `A distribuição de vagas foi gravada. A cascata de remanejamento não: ${(resultado.messages ?? []).join(' ')}`,
      ],
    };
  }

  /**
   * Grava o número de opções e a distribuição, sempre os dois, na ordem que o servidor aceita: ver
   * {@link numeroDeOpcoesPrimeiro}. `null` quando as duas gravações deram certo.
   */
  private async gravarOpcoesEDistribuicao(
    processoId: string,
    geracao: number,
  ): Promise<ValidacaoDoPasso | null> {
    if (this.store.vagasGravadasDefasadas()) {
      const releitura = await this.reler(processoId, geracao);
      if (releitura !== null) return releitura;
    }

    const comandos = this.estado.distribuicoes().map(comoComando);
    const etapas = this.etapasNaOrdemDoServidor(processoId, geracao, comandos);

    return this.gravarEtapas(etapas, geracao);
  }

  private async gravarEtapas(
    etapas: EtapaDeGravacao[],
    geracao: number,
  ): Promise<ValidacaoDoPasso | null> {
    let jaGravada: string | null = null;
    for (const etapa of etapas) {
      const resultado = await etapa.gravar();
      if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
      if (!resultado.ok) return this.recusaDaGravacao(resultado, jaGravada);
      jaGravada = etapa.gravada;
    }
    return null;
  }

  private async reler(processoId: string, geracao: number): Promise<ValidacaoDoPasso | null> {
    const detalhe = await firstValueFrom(this.api.obter(processoId));
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (!isApiOk(detalhe)) {
      return recusaDoServidor(detalhe.problem, [this.problemI18n.resolve(detalhe.problem).title]);
    }
    this.store.registrarVagasGravadas(detalhe.data);
    return null;
  }

  private etapasNaOrdemDoServidor(
    processoId: string,
    geracao: number,
    comandos: ReturnType<typeof comoComando>[],
  ): EtapaDeGravacao[] {
    const etapas = this.etapasDeGravacao(processoId, geracao, comandos);
    const distribuicaoPrimeiro = !numeroDeOpcoesPrimeiro(
      this.store.opcoesDeCursoGravadas(),
      comandos.length,
    );
    return distribuicaoPrimeiro ? etapas.reverse() : etapas;
  }

  private etapasDeGravacao(
    processoId: string,
    geracao: number,
    comandos: ReturnType<typeof comoComando>[],
  ): EtapaDeGravacao[] {
    return [
      this.etapaDeOpcoes(processoId, geracao),
      {
        gravada: 'A distribuição de vagas foi gravada.',
        gravar: () => this.cadastro.definirDistribuicaoVagas(processoId, comandos),
      },
    ];
  }

  private etapaDeOpcoes(processoId: string, geracao: number): EtapaDeGravacao {
    const numero = Number(this.estado.numeroDeOpcoes());
    return {
      gravada: 'O número de opções de curso foi gravado.',
      gravar: () => this.gravarNumeroDeOpcoes(processoId, geracao, numero),
    };
  }

  private async gravarNumeroDeOpcoes(processoId: string, geracao: number, numero: number) {
    const resultado = await this.cadastro.definirOpcoesDeCurso(processoId, {
      numero,
      indicaCursoDaListaDeEspera: this.estado.indicaCursoDaListaDeEspera(),
    });
    if (resultado.ok && geracao === this.store.geracao()) {
      this.store.opcoesDeCursoGravadas.set(numero);
    }
    return resultado;
  }

  /** A recusa por número acima das ofertas é do campo; as demais seguem a mensagem da API. */
  private recusaDaGravacao(
    falha: { problem: ProblemDetails; inconclusiva: boolean },
    jaGravada: string | null,
  ): ValidacaoDoPasso {
    // Sem resposta conclusiva o servidor pode ter aplicado o comando: o que ele tem só uma
    // releitura diz.
    if (falha.inconclusiva) this.store.vagasGravadasDefasadas.set(true);

    const dizendoOQueGravou = (mensagem: string): string =>
      jaGravada === null ? mensagem : `${jaGravada} ${mensagem}`;

    const mensagem = this.mensagemDaRecusa(falha.problem);
    return recusaDoServidor(falha.problem, [dizendoOQueGravou(mensagem).trim()].filter(Boolean));
  }

  private mensagemDaRecusa(problem: ProblemDetails): string {
    if (problem.errors?.length) return this.mensagensDasCausas(problem);
    if (!recusadoPorOpcoesAcimaDasOfertas(problem)) return this.problemI18n.resolve(problem).title;
    this.estado.recusaDaApiNasOpcoes.set({
      numero: this.estado.numeroDeOpcoes(),
      ofertas: this.estado.distribuicoes().length,
      texto: TEXTO_OPCOES_ACIMA_DAS_OFERTAS,
    });
    return '';
  }

  private mensagensDasCausas(problem: ProblemDetails): string {
    const erros = problem.errors?.map((c) => ({
      ...c,
      field: c.code === CODIGO_ACIMA_DAS_OFERTAS || c.field === 'numero' ? 'opcoes' : '',
    }));
    const { porCampo, gerais } = distribuirCausas(erros, (campo) => campo);
    const campo = porCampo.get('opcoes') ?? [];
    if (campo.length) this.marcarOpcoes(campo.map((c) => c.message).join(' '));
    return gerais.map((c) => c.message).join(' ');
  }

  private marcarOpcoes(texto: string): void {
    this.estado.recusaDaApiNasOpcoes.set({
      numero: this.estado.numeroDeOpcoes(),
      ofertas: this.estado.distribuicoes().length,
      texto,
    });
  }

  /**
   * Relê o processo depois de gravar o quadro: as regras que o servidor congelou nas modalidades
   * ofertadas passam a valer para a tela, e o formulário de inscrição recebe as perguntas que elas
   * citam quando é da inscrição que a modalidade do candidato se deriva.
   *
   * Sem fase de inscrição no cronograma, as perguntas esperam: o formulário que as coleta ainda
   * não tem onde existir, e o cronograma as põe ao ganhar a fase.
   */
  private async acompanharAsRegrasDasModalidades(processoId: string): Promise<ValidacaoDoPasso> {
    const geracao = this.store.geracao();
    const detalhe = await firstValueFrom(this.api.obter(processoId));
    if (geracao !== this.store.geracao()) return { valid: true };

    if (!isApiOk(detalhe)) return this.falhaAoRelerModalidades(detalhe.problem);
    this.store.oferta.registrarLida(detalhe.data);
    this.store.registrarVagasGravadas(detalhe.data);
    if (!this.derivaAModalidade()) return { valid: true };

    return this.garantirCamposDasModalidades(processoId, detalhe.data, geracao);
  }

  private falhaAoRelerModalidades(problema: ProblemDetails): ValidacaoDoPasso {
    this.store.vagasGravadasDefasadas.set(true);
    return this.derivaAModalidade()
      ? this.gravadaMas(this.problemI18n.resolve(problema).title, referenciaDaRecusa(problema))
      : { valid: true };
  }

  private async garantirCamposDasModalidades(
    processoId: string,
    detalhe: Parameters<GravacaoDosCamposPressupostos['garantirCampos']>[1],
    geracao: number,
  ): Promise<ValidacaoDoPasso> {
    const campos = await this.camposPressupostos.garantirCampos(
      processoId,
      detalhe,
      dadosCitadosPelasModalidadesOfertadas(detalhe),
      'Vagas',
    );
    if (geracao !== this.store.geracao()) return { valid: true };
    if (campos.tipo !== 'recusados') return { valid: true };
    return this.gravadaMas(campos.motivo, campos.referenciaAoSuporte);
  }

  private gravadaMas(motivo: string, referencia?: ReferenciaAoSuporte | null): ValidacaoDoPasso {
    const recusa = { valid: false, messages: [`A distribuição de vagas foi gravada. ${motivo}`] };
    return referencia ? { ...recusa, referenciaAoSuporte: referencia } : recusa;
  }

  /** O candidato se inscreve no processo: é da inscrição que a modalidade dele se deriva. */
  private derivaAModalidade(): boolean {
    return (
      this.store.draft().identificacao.origemCandidatos === OrigemCandidatosCodigo.INSCRICAO_PROPRIA
    );
  }

  /**
   * A cascata é única por processo: só é enviada quando a seção se aplica (oferta federal com
   * modalidade `SEGUE_CASCATA`) **e** a regra está escolhida com a matriz reconhecida. Quando deixa
   * de se aplicar, envia a remoção **se o servidor pode ter uma cascata gravada**
   * (`existeNoServidor()`), para não deixar cascata órfã referenciando modalidade que o quadro já
   * não oferta. A checagem não é sobre o rascunho: limpar o seletor de regra não apaga nada no
   * servidor.
   */
  private async persistirCascata(
    processoId: string,
    secao: CascataRemanejamentoComponent | undefined,
  ): Promise<ValidacaoDoPasso> {
    if (secao === undefined || !secao.precisaExibir()) {
      return secao?.existeNoServidor() ? this.removerCascata(processoId, secao) : { valid: true };
    }

    return this.gravarCascataSePronta(processoId, secao);
  }

  private async gravarCascataSePronta(
    processoId: string,
    secao: CascataRemanejamentoComponent,
  ): Promise<ValidacaoDoPasso> {
    const cascata = this.store.draft().vagas.cascata;
    if (cascata === null || !secao.pronta()) {
      return { valid: false, messages: [MENSAGEM_CASCATA_INCOMPLETA] };
    }

    const matriz = secao.matriz();
    if (matriz === null) return { valid: false, messages: [secao.mensagemDeMatrizIndisponivel()] };
    return this.gravarCascata(processoId, secao, cascata, matriz);
  }

  private async gravarCascata(
    processoId: string,
    secao: CascataRemanejamentoComponent,
    cascata: NonNullable<ReturnType<ProcessoSeletivoStore['draft']>['vagas']['cascata']>,
    matriz: NonNullable<ReturnType<CascataRemanejamentoComponent['matriz']>>,
  ): Promise<ValidacaoDoPasso> {
    const resultado = await this.cadastro.definirCascataRemanejamento(
      processoId,
      comandoDaCascata(cascata, matriz),
    );
    // Uma recusa inconclusiva não prova que o servidor não aplicou o comando: marcar como presente
    // garante que uma mudança futura que torne a cascata desnecessária dispare a remoção.
    if (resultado.ok || resultado.inconclusiva) secao.existeNoServidor.set(true);
    return this.validacaoDa(resultado, secao);
  }

  private async removerCascata(
    processoId: string,
    secao: CascataRemanejamentoComponent,
  ): Promise<ValidacaoDoPasso> {
    const resultado = await this.cadastro.definirCascataRemanejamento(
      processoId,
      comandoDeRemocaoDaCascata(),
    );
    if (resultado.ok) secao.existeNoServidor.set(false);
    return this.validacaoDa(resultado, secao);
  }

  private validacaoDa(
    resultado: { ok: true } | { ok: false; problem: ProblemDetails },
    secao: CascataRemanejamentoComponent,
  ): ValidacaoDoPasso {
    if (resultado.ok) return { valid: true };
    const texto = this.causasDaCascata(resultado.problem, secao);
    return recusaDoServidor(
      resultado.problem,
      resultado.problem.errors?.length
        ? [texto].filter(Boolean)
        : [this.problemI18n.resolve(resultado.problem).title],
    );
  }

  private causasDaCascata(problem: ProblemDetails, secao: CascataRemanejamentoComponent): string {
    const { porCampo, gerais } = distribuirCausas(problem.errors, (campo) =>
      secao.precisaExibir() && (campo === 'regraCodigo' || campo === 'regraVersao')
        ? 'regra'
        : null,
    );
    const campo = porCampo.get('regra') ?? [];
    if (campo.length) secao.seletor.marcarRecusa(campo.map((c) => c.message).join(' '));
    return gerais.map((c) => c.message).join(' ');
  }
}
