import { inject, Injectable } from '@angular/core';
import {
  distribuirCausas,
  ehFalhaDoServidor,
  isApiOk,
  motivoDaRecusa,
  ProblemDetails,
  ProblemI18nService,
  referenciaDaRecusa,
  type ReferenciaAoSuporte,
} from '@uniplus/shared-core/http';
import {
  OrigemCandidatosCodigo,
  ProcessosSeletivosApi,
  type DefinirPreenchimentoDasVagasRequest,
} from '@uniplus/shared-data/selecao';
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
import { regraEscolhida } from '../../../documento/regra-escolhida';
import { confirmarNaPrimeiraCausa } from '../../../shared/recusas/confirmacao-da-gravacao';
import { resumoDaGravacaoRecusada } from '../../../shared/recusas/texto-da-recusa-no-resumo';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import { comoComando } from '../distribuicao-para-comando';
import { lugarNaDistribuicao, lugarNoPreenchimento } from '../lugar-da-recusa-das-vagas';
import {
  CODIGO_ACIMA_DAS_OFERTAS,
  numeroDeOpcoesPrimeiro,
  recusadoPorOpcoesAcimaDasOfertas,
  TEXTO_OPCOES_ACIMA_DAS_OFERTAS,
} from '../opcoes-de-curso';
import { EstadoDoPassoDeVagas } from './estado-do-passo-de-vagas';
import { EscolhaDoPreenchimento } from './escolha-do-preenchimento.service';

const PREENCHIMENTO_SEM_CONFIRMACAO =
  'A distribuição de vagas foi gravada. Não foi possível confirmar se o preenchimento das vagas foi gravado; confira ao reabrir o passo.';
const PREENCHIMENTO_NAO_GRAVADO =
  'A distribuição de vagas foi gravada. O preenchimento das vagas não foi gravado.';

/** O que a gravação anterior deixou no servidor e o que a recusada ia gravar. */
interface PartesDaGravacao {
  readonly jaGravada: string | null;
  readonly naoGravada: string;
}

/** Uma gravação do passo, na ordem em que o servidor a aceita, com o que diz ao concluir. */
interface EtapaDeGravacao {
  readonly gravada: string;
  readonly naoGravada: string;
  readonly gravar: () => Promise<
    { ok: true } | { ok: false; problem: ProblemDetails; inconclusiva: boolean }
  >;
}

@Injectable()
export class GravacaoDasVagas {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly estado = inject(EstadoDoPassoDeVagas);
  private readonly api = inject(ProcessosSeletivosApi);
  private readonly cadastro = inject(CadastroInicial);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly camposPressupostos = inject(GravacaoDosCamposPressupostos);
  private readonly escolha = inject(EscolhaDoPreenchimento);
  private readonly catalogos = inject(CatalogosDeDistribuicao);

  gravar(
    processoId: string,
    bloco: DefinirPreenchimentoDasVagasRequest | null = null,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    return gravarNoPasso(this.store, () => this.gravarVagas(processoId, bloco));
  }

  private async gravarVagas(
    processoId: string,
    bloco: DefinirPreenchimentoDasVagasRequest | null,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const geracao = this.store.geracao();
    this.limparRecusas();
    const recusa = await this.gravarOpcoesEDistribuicao(processoId, geracao);
    if (recusa !== null) return recusa;
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    return this.gravarPreenchimentoEAcompanhar(processoId, bloco, geracao);
  }

  private async gravarPreenchimentoEAcompanhar(
    processoId: string,
    bloco: DefinirPreenchimentoDasVagasRequest | null,
    geracao: number,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const resultado = await this.gravarPreenchimento(processoId, bloco);
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (!resultado.ok) return this.recusaDoPreenchimento(resultado);
    this.escolha.limparRecusas();
    this.registrarMomentoAceito(bloco);
    const acompanhamento = await this.acompanharAsRegrasDasModalidades(processoId);
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    return acompanhamento;
  }

  private gravarPreenchimento(
    processoId: string,
    bloco: DefinirPreenchimentoDasVagasRequest | null,
  ) {
    return bloco === null
      ? Promise.resolve({ ok: true as const })
      : this.cadastro.definirPreenchimentoDasVagas(processoId, bloco);
  }

  private registrarMomentoAceito(bloco: DefinirPreenchimentoDasVagasRequest | null): void {
    if (bloco === null) return;
    const regra = regraEscolhida(bloco.regraDoMomentoDoRemanejamento);
    this.store.oferta.registrarMomentoGravado(regra);
  }

  private recusaDoPreenchimento(falha: {
    problem: ProblemDetails;
    inconclusiva: boolean;
  }): ValidacaoDoPasso {
    this.store.vagasGravadasDefasadas.set(true);
    const problema = semCausasDeFalhaDoServidor(falha.problem);
    this.escolha.receberRecusas(problema.errors ?? [], falha.problem);
    const linhas = falha.inconclusiva
      ? [PREENCHIMENTO_SEM_CONFIRMACAO]
      : linhasDoPreenchimento(problema);
    return recusaDoServidor(falha.problem, linhas);
  }

  limparRecusas(): void {
    this.estado.recusaDaApiNasOpcoes.set(null);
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

    return this.gravarEtapas(etapas, geracao, this.rotulosDasOfertas(comandos));
  }

  private rotulosDasOfertas(comandos: ReturnType<typeof comoComando>[]): string[] {
    return comandos.map((comando) => this.catalogos.rotuloDaOfertaOuSemNome(comando.ofertaCursoId));
  }

  private async gravarEtapas(
    etapas: EtapaDeGravacao[],
    geracao: number,
    ofertas: readonly string[],
  ): Promise<ValidacaoDoPasso | null> {
    let jaGravada: string | null = null;
    for (const etapa of etapas) {
      const resultado = await etapa.gravar();
      if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
      if (!resultado.ok) return this.recusaDaGravacao(resultado, { ...etapa, jaGravada }, ofertas);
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
        naoGravada: 'A distribuição de vagas não foi gravada.',
        gravar: () => this.cadastro.definirDistribuicaoVagas(processoId, comandos),
      },
    ];
  }

  private etapaDeOpcoes(processoId: string, geracao: number): EtapaDeGravacao {
    const numero = Number(this.estado.numeroDeOpcoes());
    return {
      gravada: 'O número de opções de curso foi gravado.',
      naoGravada: 'O número de opções de curso não foi gravado.',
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

  private recusaDaGravacao(
    falha: { problem: ProblemDetails; inconclusiva: boolean },
    partes: PartesDaGravacao,
    ofertas: readonly string[],
  ): ValidacaoDoPasso {
    // Sem resposta conclusiva o servidor pode ter aplicado o comando: o que ele tem só uma
    // releitura diz.
    if (falha.inconclusiva) this.store.vagasGravadasDefasadas.set(true);
    const linhas = this.linhasDaRecusa(falha.problem, ofertas);
    return recusaDoServidor(falha.problem, comOQueFoiGravado(linhas, partes, falha));
  }

  /** Uma linha por causa; a do número de opções fica marcada também no campo dele. */
  private linhasDaRecusa(problem: ProblemDetails, ofertas: readonly string[]): string[] {
    const problema = comNumeroDeOpcoesNoCampo(semCausasDeFalhaDoServidor(problem));
    this.marcarRecusaNasOpcoes(problema);
    return resumoDaGravacaoRecusada(
      problema,
      { doCodigo: textoDoCodigo(problema), motivo: () => motivoDaRecusa(problema) },
      (campo) => lugarNaDistribuicao(campo, ofertas),
      'causas recebidas',
    );
  }

  private marcarRecusaNasOpcoes(problema: ProblemDetails): void {
    const { porCampo } = distribuirCausas(problema.errors, (campo) =>
      campo === 'numero' ? campo : null,
    );
    const doCampo = porCampo.get('numero')?.map((causa) => causa.message) ?? [];
    const texto = textoDoCodigo(problema) ?? doCampo.join(' ');
    if (texto === '') return;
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
}

/** A falha do servidor é explicada pelo título: as causas dela não são do que a pessoa informou. */
function semCausasDeFalhaDoServidor(problema: ProblemDetails): ProblemDetails {
  return ehFalhaDoServidor(problema.status) ? { ...problema, errors: [] } : problema;
}

/** A causa do número acima das ofertas é do campo do número, venha com que `field` vier. */
function comNumeroDeOpcoesNoCampo(problema: ProblemDetails): ProblemDetails {
  const errors = problema.errors?.map((causa) =>
    causa.code === CODIGO_ACIMA_DAS_OFERTAS ? { ...causa, field: 'numero' } : causa,
  );
  return { ...problema, errors };
}

/** O texto da tela para o código da resposta, só quando ela não traz causas. */
function textoDoCodigo(problema: ProblemDetails): string | null {
  if (problema.errors?.length || ehFalhaDoServidor(problema.status)) return null;
  return recusadoPorOpcoesAcimaDasOfertas(problema) ? TEXTO_OPCOES_ACIMA_DAS_OFERTAS : null;
}

/**
 * Diz primeiro o que a gravação anterior deixou no servidor. Sem resposta conclusiva, não afirma
 * que o resto ficou por gravar.
 */
function comOQueFoiGravado(
  linhas: string[],
  partes: PartesDaGravacao,
  falha: { inconclusiva: boolean },
): string[] {
  if (partes.jaGravada === null) return linhas;
  if (falha.inconclusiva) return [`${partes.jaGravada} ${linhas.join(' ')}`];
  return confirmarNaPrimeiraCausa(`${partes.jaGravada} ${partes.naoGravada}`, linhas);
}

function linhasDoPreenchimento(problema: ProblemDetails): string[] {
  const causas = resumoDaGravacaoRecusada(
    problema,
    { doCodigo: null, motivo: () => motivoDaRecusa(problema) },
    lugarNoPreenchimento,
    'causas recebidas',
  );
  return confirmarNaPrimeiraCausa(PREENCHIMENTO_NAO_GRAVADO, causas);
}
