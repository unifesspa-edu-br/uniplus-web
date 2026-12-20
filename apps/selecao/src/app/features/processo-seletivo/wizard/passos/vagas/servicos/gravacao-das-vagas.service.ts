import { inject, Injectable } from '@angular/core';
import {
  distribuirCausas,
  isApiOk,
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
import { comoComando } from '../distribuicao-para-comando';
import {
  CODIGO_ACIMA_DAS_OFERTAS,
  numeroDeOpcoesPrimeiro,
  recusadoPorOpcoesAcimaDasOfertas,
  TEXTO_OPCOES_ACIMA_DAS_OFERTAS,
} from '../opcoes-de-curso';
import { EstadoDoPassoDeVagas } from './estado-do-passo-de-vagas';
import { EscolhaDoPreenchimento } from './escolha-do-preenchimento.service';

/** Uma gravação do passo, na ordem em que o servidor a aceita, com o que diz ao concluir. */
interface EtapaDeGravacao {
  readonly gravada: string;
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

  private recusaDoPreenchimento(falha: {
    problem: ProblemDetails;
    inconclusiva: boolean;
  }): ValidacaoDoPasso {
    this.store.vagasGravadasDefasadas.set(true);
    this.escolha.receberRecusas(falha.problem.errors ?? [], falha.problem);
    const texto =
      falha.problem.errors?.map((causa) => causa.message).join(' ') ||
      this.problemI18n.resolve(falha.problem).title;
    return recusaDoServidor(falha.problem, [
      falha.inconclusiva
        ? 'A distribuição de vagas foi gravada. Não foi possível confirmar se o preenchimento das vagas foi gravado; confira ao reabrir o passo.'
        : `A distribuição de vagas foi gravada. O preenchimento das vagas não: ${texto}`,
    ]);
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
}
