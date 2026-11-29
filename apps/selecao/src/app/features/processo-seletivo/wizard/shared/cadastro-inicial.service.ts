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
  FormulariosDoProcessoApi,
  PublicacaoDoProcessoApi,
  PublicarProcessoSeletivoRequest,
  DefinirIdentificadorLegivelRequest,
  DefinirReferenciaTemporalFatosRequest,
} from '@uniplus/shared-data/selecao';

import type {
  FormularioLido,
  FormularioParaGravar,
} from '../passos/formulario/formulario-do-processo';
import { gravarFormulario } from './gravacao-do-formulario';
import { GravacaoDoProcesso } from './gravacao/gravacao-do-processo';
import type {
  ResultadoAplicacaoDeModelo,
  ResultadoCriacao,
  ResultadoDaGravacaoDoFormulario,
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
export class CadastroInicial {
  private readonly api = inject(ProcessosSeletivosApi);
  private readonly cronogramaApi = inject(CronogramaDoProcessoApi);
  private readonly vagasApi = inject(VagasDoProcessoApi);
  private readonly classificacaoApi = inject(ClassificacaoDoProcessoApi);
  private readonly formulariosApi = inject(FormulariosDoProcessoApi);
  private readonly publicacaoApi = inject(PublicacaoDoProcessoApi);
  private readonly gravacao = inject(GravacaoDoProcesso);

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
    return this.gravacao.gravar('taxa', request, (contexto) =>
      this.api.definirTaxaInscricao(processoSeletivoId, request, contexto),
    );
  }

  definirProvaPresencial(
    processoSeletivoId: string,
    request: DefinirProvaPresencialRequest,
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravar('provaPresencial', request, (contexto) =>
      this.api.definirProvaPresencial(processoSeletivoId, request, contexto),
    );
  }

  /** Substitui o conjunto inteiro: a oferta ausente do envio deixa de ter distribuição. */
  definirDistribuicaoVagas(
    processoSeletivoId: string,
    distribuicoes: readonly ConfiguracaoDistribuicaoVagasInput[],
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravar('distribuicao', distribuicoes, (contexto) =>
      this.vagasApi.definirDistribuicaoVagas(processoSeletivoId, distribuicoes, contexto),
    );
  }

  /** Chave própria: é gravado junto da distribuição, e a recusa de um não invalida a chave do outro. */
  definirOpcoesDeCurso(
    processoSeletivoId: string,
    request: DefinirOpcoesDeCursoRequest,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravar('opcoesDeCurso', request, (contexto) =>
      this.vagasApi.definirOpcoesDeCurso(processoSeletivoId, request, contexto),
    );
  }

  /** Remove a cascata quando `request` traz os quatro campos nulos. */
  definirCascataRemanejamento(
    processoSeletivoId: string,
    request: DefinirCascataRemanejamentoRequest,
  ): Promise<ResultadoGravacaoCascata> {
    return this.gravacao.gravar('cascata', request, (contexto) =>
      this.vagasApi.definirCascataRemanejamento(processoSeletivoId, request, contexto),
    );
  }

  /** Coleção vazia é estado válido: processo de classificação importada não tem etapa pontuada. */
  definirEtapas(
    processoSeletivoId: string,
    etapas: readonly EtapaProcessoInput[],
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravar('etapas', etapas, (contexto) =>
      this.cronogramaApi.definirEtapas(processoSeletivoId, etapas, contexto),
    );
  }

  /** Substitui as regras; uma lista vazia indica que o certame não coleta documentos. */
  definirDocumentosExigidos(
    processoSeletivoId: string,
    regrasDeComprovacao: readonly RegraDeComprovacaoInformada[],
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravar('documentosExigidos', regrasDeComprovacao, (contexto) =>
      this.cronogramaApi.definirDocumentosExigidos(
        processoSeletivoId,
        regrasDeComprovacao,
        contexto,
      ),
    );
  }

  /** Substitui a coleção inteira: a fase ausente do envio deixa de existir no processo. */
  definirCronogramaFases(
    processoSeletivoId: string,
    fases: readonly FaseCronogramaInput[],
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravar('cronograma', fases, (contexto) =>
      this.cronogramaApi.definirCronogramaFases(processoSeletivoId, fases, contexto),
    );
  }

  /** Só é chamada quando há escolha: o endpoint recusa código ou versão nulos. */
  definirAlgoritmoContagemPrazo(
    processoSeletivoId: string,
    request: DefinirAlgoritmoContagemPrazoRequest,
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravar('algoritmoContagem', request, (contexto) =>
      this.cronogramaApi.definirAlgoritmoContagemPrazo(processoSeletivoId, request, contexto),
    );
  }

  /** Regra de cálculo, precisão, ordem de alocação, opções e eliminação, num corpo só (UNI-REQ-0482). */
  definirClassificacao(
    processoSeletivoId: string,
    request: DefinirClassificacaoRequest,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravar('classificacao', request, (contexto) =>
      this.classificacaoApi.definirClassificacao(processoSeletivoId, request, contexto),
    );
  }

  definirOpcoesDeclaradas(
    processoSeletivoId: string,
    fatoCodigo: string,
    request: DefinirOpcoesDeclaradasRequest,
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravar('opcoesDeclaradas', { fatoCodigo, request }, (contexto) =>
      this.classificacaoApi.definirOpcoesDeclaradas(
        processoSeletivoId,
        fatoCodigo,
        request,
        contexto,
      ),
    );
  }

  /** Instante contra o qual a idade do candidato é apurada. */
  definirReferenciaTemporalFatos(
    processoSeletivoId: string,
    request: DefinirReferenciaTemporalFatosRequest,
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravar('referenciaTemporal', request, (contexto) =>
      this.formulariosApi.definirReferenciaTemporalFatos(processoSeletivoId, request, contexto),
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
    return this.gravacao.gravar('identificadorLegivel', request, (contexto) =>
      this.api.definirIdentificadorLegivel(processoSeletivoId, request, contexto),
    );
  }

  gravarFormulario(
    processoSeletivoId: string,
    codigo: string,
    servidor: FormularioLido | null,
    desejado: FormularioParaGravar & { readonly faseId: string },
  ): Promise<ResultadoDaGravacaoDoFormulario> {
    return gravarFormulario(
      { gravacao: this.gravacao, api: this.formulariosApi },
      { processoSeletivoId, codigo },
      servidor,
      desejado,
    );
  }

  /**
   * Remove o formulário do código, com os itens e os termos dele. A API só remove em rascunho, e
   * quem chama confere o desfecho relendo o processo.
   */
  removerFormulario(processoSeletivoId: string, codigo: string): Promise<ResultadoGravacao> {
    return this.gravacao.remover((contexto) =>
      this.formulariosApi.removerFormulario(processoSeletivoId, codigo, contexto),
    );
  }

  /**
   * O conteúdo do formulário, que já deve estar gravado, é substituído por inteiro pela cópia do
   * modelo. Devolve o relato da cópia (o que trouxe, manteve, descartou e derivou), que só o
   * servidor sabe.
   */
  async aplicarModeloDeFormulario(
    processoSeletivoId: string,
    modeloId: string,
    formularioCodigo: string,
  ): Promise<ResultadoAplicacaoDeModelo> {
    const corpo = { modeloId, formularioCodigo };
    const resultado = await this.gravacao.gravar('aplicacaoDeModelo', corpo, (contexto) =>
      this.formulariosApi.aplicarModeloDeFormulario(processoSeletivoId, corpo, contexto),
    );
    return resultado.ok ? { ok: true, relato: resultado.dados } : resultado;
  }

  /** `aplica: false` grava a declaração com os cinco campos do Fator de Atenuação nulos; `true` exige a configuração. */
  definirFada(processoSeletivoId: string, request: DefinirFadaRequest): Promise<ResultadoGravacao> {
    return this.gravacao.gravar('fada', request, (contexto) =>
      this.classificacaoApi.definirFada(processoSeletivoId, request, contexto),
    );
  }

  /** Critérios na ordem em que serão avaliados; coleção vazia é estado válido. */
  definirCriteriosDesempate(
    processoSeletivoId: string,
    criterios: readonly CriterioDesempateInput[],
  ): Promise<ResultadoGravacaoComInconclusiva> {
    return this.gravacao.gravar('desempate', criterios, (contexto) =>
      this.classificacaoApi.definirCriteriosDesempate(processoSeletivoId, criterios, contexto),
    );
  }

  /** Substitui a configuração inteira: lista vazia apaga o que estava declarado. */
  definirAtendimentoEspecializado(
    processoSeletivoId: string,
    request: DefinirAtendimentoEspecializadoRequest,
  ): Promise<ResultadoGravacao> {
    return this.gravacao.gravar('atendimento', request, (contexto) =>
      this.api.definirAtendimentoEspecializado(processoSeletivoId, request, contexto),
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
      this.publicacaoApi.publicar(processoSeletivoId, request, contexto),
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
