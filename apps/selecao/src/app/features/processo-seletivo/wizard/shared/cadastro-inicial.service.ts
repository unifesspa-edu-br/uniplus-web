import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ConfiguracaoDistribuicaoVagasInput,
  DefinirOpcoesDeCursoRequest,
  CriarProcessoSeletivoCommand,
  CriterioDesempateInput,
  DefinirAlgoritmoContagemPrazoRequest,
  DefinirFadaRequest,
  DefinirCascataRemanejamentoRequest,
  DefinirClassificacaoRequest,
  DefinirOpcoesDeclaradasRequest,
  DefinirAtendimentoEspecializadoRequest,
  DefinirTaxaInscricaoRequest,
  DefinirProvaPresencialRequest,
  EtapaProcessoInput,
  FaseCronogramaInput,
  RegraDeComprovacaoInformada,
  ProcessosSeletivosApi,
  CronogramaDoProcessoApi,
  VagasDoProcessoApi,
  ClassificacaoDoProcessoApi,
  PublicacaoDoProcessoApi,
  PublicarProcessoSeletivoRequest,
  DefinirIdentificadorLegivelRequest,
  DefinirLocalidadeRequest,
} from '@uniplus/shared-data/selecao';

import { OPERACOES_DE_PUBLICACAO } from '../passos/revisao/operacoes-de-publicacao';
import { CadastroDeFormularios } from './cadastro-de-formularios';
import type {
  ResultadoCriacao,
  ResultadoGravacao,
  ResultadoGravacaoCascata,
  ResultadoGravacaoComInconclusiva,
} from './gravacao/resultado-da-gravacao';

export type {
  FalhaOperacao,
  ResultadoCriacao,
  ResultadoGravacao,
  ResultadoGravacaoCascata,
  ResultadoGravacaoComInconclusiva,
  ResultadoIniciacao,
} from './gravacao/resultado-da-gravacao';

/** Cadastro do Processo Seletivo: cada comando de gravação entra por `GravacaoDoProcesso`. */
@Injectable()
export class CadastroInicial extends CadastroDeFormularios {
  private readonly api = inject(ProcessosSeletivosApi);
  private readonly cronogramaApi = inject(CronogramaDoProcessoApi);
  private readonly vagasApi = inject(VagasDoProcessoApi);
  private readonly classificacaoApi = inject(ClassificacaoDoProcessoApi);
  private readonly publicacaoApi = inject(PublicacaoDoProcessoApi);
  private readonly operacoesDePublicacao = inject(OPERACOES_DE_PUBLICACAO);

  /**
   * Comando de uma criação sem resposta definitiva (rede ou 5xx). O servidor pode tê-la
   * executado, então a retentativa repete o **mesmo corpo com a mesma chave** para receber o
   * replay em vez de criar um segundo processo. Editar os campos nesse intervalo não muda o que
   * será reenviado, daí o congelamento na interface.
   */
  private criacaoPendente: CriarProcessoSeletivoCommand | null = null;

  temCriacaoPendente(): boolean {
    return this.criacaoPendente !== null;
  }

  /**
   * Esquece o cadastro acompanhado. A página do editor sobrevive à troca de endereço, e este
   * serviço com ela: sem esquecer, o próximo envio repetiria o comando antigo com a chave antiga
   * e receberia de volta o id do processo anterior.
   */
  descartarCadastroEmAndamento(): void {
    this.criacaoPendente = null;
    this.gravacao.descartar();
  }

  /** O comando recebido já é um instantâneo do rascunho: quem chama congela os campos antes. */
  async criar(command: CriarProcessoSeletivoCommand): Promise<ResultadoCriacao> {
    const geracao = this.gravacao.geracao();
    const comando = this.criacaoPendente ?? command;
    const resultado = await this.gravacao.gravarRetida('criacao', (contexto) =>
      this.api.criar(comando, contexto),
    );

    if (geracao === this.gravacao.geracao()) {
      this.criacaoPendente = this.gravacao.retidaPendente('criacao') ? comando : null;
    }
    return resultado.ok ? { ok: true, processoSeletivoId: resultado.dados } : resultado;
  }

  definirTaxaInscricao(
    processoSeletivoId: string,
    request: DefinirTaxaInscricaoRequest,
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravarPasso(
      'taxa',
      request,
      (corpoEnviado, contexto) =>
        this.api.definirTaxaInscricao(processoSeletivoId, corpoEnviado, contexto),
      'Pagamento',
    );
  }

  definirProvaPresencial(
    processoSeletivoId: string,
    request: DefinirProvaPresencialRequest,
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravarPasso(
      'provaPresencial',
      request,
      (corpoEnviado, contexto) =>
        this.api.definirProvaPresencial(processoSeletivoId, corpoEnviado, contexto),
      'Prova presencial',
    );
  }

  /** Substitui o conjunto inteiro: a oferta ausente do envio deixa de ter distribuição. */
  definirDistribuicaoVagas(
    processoSeletivoId: string,
    distribuicoes: readonly ConfiguracaoDistribuicaoVagasInput[],
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravarPasso(
      'distribuicao',
      distribuicoes,
      (corpoEnviado, contexto) =>
        this.vagasApi.definirDistribuicaoVagas(processoSeletivoId, corpoEnviado, contexto),
      'Vagas',
    );
  }

  /** Chave própria: é gravado junto da distribuição, e a recusa de um não invalida a chave do outro. */
  definirOpcoesDeCurso(
    processoSeletivoId: string,
    request: DefinirOpcoesDeCursoRequest,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravarPasso(
      'opcoesDeCurso',
      request,
      (corpoEnviado, contexto) =>
        this.vagasApi.definirOpcoesDeCurso(processoSeletivoId, corpoEnviado, contexto),
      'Vagas',
    );
  }

  /** Remove a cascata quando `request` traz os quatro campos nulos. */
  definirCascataRemanejamento(
    processoSeletivoId: string,
    request: DefinirCascataRemanejamentoRequest,
  ): Promise<ResultadoGravacaoCascata> {
    return this.gravacao.gravarPasso(
      'cascata',
      request,
      (corpoEnviado, contexto) =>
        this.vagasApi.definirCascataRemanejamento(processoSeletivoId, corpoEnviado, contexto),
      'Vagas',
    );
  }

  /** Coleção vazia é estado válido: processo de classificação importada não tem etapa pontuada. */
  definirEtapas(
    processoSeletivoId: string,
    etapas: readonly EtapaProcessoInput[],
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravarPasso(
      'etapas',
      etapas,
      (corpoEnviado, contexto) =>
        this.cronogramaApi.definirEtapas(processoSeletivoId, corpoEnviado, contexto),
      'Cronograma',
    );
  }

  /** Substitui as regras; uma lista vazia indica que o certame não coleta documentos. */
  definirDocumentosExigidos(
    processoSeletivoId: string,
    regrasDeComprovacao: readonly RegraDeComprovacaoInformada[],
    passo: string,
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravarPasso(
      'documentosExigidos',
      regrasDeComprovacao,
      (corpoEnviado, contexto) =>
        this.cronogramaApi.definirDocumentosExigidos(processoSeletivoId, corpoEnviado, contexto),
      passo,
    );
  }

  /** Substitui a coleção inteira: a fase ausente do envio deixa de existir no processo. */
  definirCronogramaFases(
    processoSeletivoId: string,
    fases: readonly FaseCronogramaInput[],
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravarPasso(
      'cronograma',
      fases,
      (corpoEnviado, contexto) =>
        this.cronogramaApi.definirCronogramaFases(processoSeletivoId, corpoEnviado, contexto),
      'Cronograma',
    );
  }

  /** Só é chamada quando há escolha: o endpoint recusa código ou versão nulos. */
  definirAlgoritmoContagemPrazo(
    processoSeletivoId: string,
    request: DefinirAlgoritmoContagemPrazoRequest,
  ): Promise<ResultadoGravacao> {
    const enviar = this.cronogramaApi.definirAlgoritmoContagemPrazo.bind(
      this.cronogramaApi,
      processoSeletivoId,
    );
    return this.gravacao.gravarPasso('algoritmoContagem', request, enviar, 'Cronograma');
  }

  /** Regra de cálculo, precisão, ordem de alocação, opções e eliminação, num corpo só (UNI-REQ-0482). */
  definirClassificacao(
    processoSeletivoId: string,
    request: DefinirClassificacaoRequest,
    passo?: 'formula' | 'eliminacao',
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravarPasso(
      'classificacao',
      request,
      (corpoEnviado, contexto) =>
        this.classificacaoApi.definirClassificacao(processoSeletivoId, corpoEnviado, contexto),
      passo === 'eliminacao' ? 'Eliminação' : 'Fórmula e precisão',
    );
  }

  definirOpcoesDeclaradas(
    processoSeletivoId: string,
    dadoCodigo: string,
    request: DefinirOpcoesDeclaradasRequest,
    passo?: 'formula' | 'eliminacao',
  ): Promise<ResultadoGravacaoComInconclusiva> {
    const enviar = this.envioDasOpcoes(processoSeletivoId);
    return this.gravacao.gravarPasso(
      'opcoesDosDados',
      { dadoCodigo, request },
      (corpoEnviado, contexto) => enviar(corpoEnviado.dadoCodigo, corpoEnviado.request, contexto),
      passo === 'eliminacao' ? 'Eliminação' : 'Fórmula e precisão',
    );
  }

  private envioDasOpcoes(processoSeletivoId: string) {
    return this.classificacaoApi.definirOpcoesDeclaradas.bind(
      this.classificacaoApi,
      processoSeletivoId,
    );
  }

  /**
   * Endereço público do certame. Na recusa inconclusiva o servidor pode ter gravado o valor
   * enviado, e quem chama não pode mais tomar o anterior como o que o servidor tem.
   */
  definirIdentificadorLegivel(
    processoSeletivoId: string,
    request: DefinirIdentificadorLegivelRequest,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravarPasso(
      'identificadorLegivel',
      request,
      (corpoEnviado, contexto) =>
        this.api.definirIdentificadorLegivel(processoSeletivoId, corpoEnviado, contexto),
      'Identificação',
    );
  }

  /**
   * Município cujo calendário rege os prazos. Depois de uma gravação sem resposta conclusiva,
   * não se sabe qual município o servidor tem.
   */
  definirLocalidade(
    processoSeletivoId: string,
    request: DefinirLocalidadeRequest,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravarPasso(
      'localidade',
      request,
      (corpoEnviado, contexto) =>
        this.api.definirLocalidade(processoSeletivoId, corpoEnviado, contexto),
      'Identificação',
    );
  }

  /** `aplica: false` grava a declaração com os cinco campos do Fator de Atenuação nulos; `true` exige a configuração. */
  definirFada(processoSeletivoId: string, request: DefinirFadaRequest): Promise<ResultadoGravacao> {
    return this.gravacao.gravarPasso(
      'fada',
      request,
      (corpoEnviado, contexto) =>
        this.classificacaoApi.definirFada(processoSeletivoId, corpoEnviado, contexto),
      'Fator de atenuação',
    );
  }

  /** Critérios na ordem em que serão avaliados; coleção vazia é estado válido. */
  definirCriteriosDesempate(
    processoSeletivoId: string,
    criterios: readonly CriterioDesempateInput[],
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravarPasso(
      'desempate',
      criterios,
      (corpoEnviado, contexto) =>
        this.classificacaoApi.definirCriteriosDesempate(processoSeletivoId, corpoEnviado, contexto),
      'Desempate',
    );
  }

  /** Substitui a configuração inteira: lista vazia apaga o que estava declarado. */
  definirAtendimentoEspecializado(
    processoSeletivoId: string,
    request: DefinirAtendimentoEspecializadoRequest,
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravarPasso(
      'atendimento',
      request,
      (corpoEnviado, contexto) =>
        this.api.definirAtendimentoEspecializado(processoSeletivoId, corpoEnviado, contexto),
      'Atendimento especializado',
    );
  }

  /**
   * Depois de um 422 a próxima tentativa gira a chave; conflito de processamento, rede e 5xx a
   * preservam. A tela de Revisão usa `inconclusiva` para manter a edição travada: um retry com o
   * corpo editado giraria a chave e deixaria de ser o replay seguro do comando incerto.
   */
  publicar(
    processoSeletivoId: string,
    request: PublicarProcessoSeletivoRequest,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravar('publicacao', request, (contexto) =>
      this.operacoesDePublicacao.publicar(processoSeletivoId, request, contexto),
    );
  }

  /** Releitura pós-publicação: confirma `status === publicado` depois do `204`. */
  obterDetalhe(processoSeletivoId: string) {
    return firstValueFrom(this.api.obter(processoSeletivoId));
  }

  /** O `configuracao` do snapshot não vira comando de gravação: a tela só confirma que congelou. */
  obterSnapshotVigente(processoSeletivoId: string) {
    return firstValueFrom(this.publicacaoApi.obterSnapshotVigente(processoSeletivoId));
  }
}
