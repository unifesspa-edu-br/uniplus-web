import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GravacaoDoProcesso } from '../../../shared/gravacao/gravacao-do-processo';
import { computed, inject, Injectable, Injector, signal } from '@angular/core';
import { valorExigido } from '../../../shared/valor-exigido';
import { type ProblemDetails, ProblemI18nService } from '@uniplus/shared-core/http';
import { OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { ValidacaoDoPasso } from '../../../processo-seletivo.models';
import type { LocalidadeSelecionada } from '../../../modelos/identificacao.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CadastroInicial } from '../../../shared/cadastro-inicial.service';
import {
  gravarNoPasso,
  RESPOSTA_DESCARTADA,
  respostaFoiDescartada,
} from '../../../shared/gravacao/gravacao-no-passo';
import { recusaDoServidor } from '../../../shared/gravacao/recusa-do-servidor';
import { focarAposRenderizar } from '../../../shared/foco-apos-renderizar';
import { normalizarIdentificadorLegivel } from '../../../shared/identificador-legivel';
import { motivosDaIdentificacao } from '../motivos-da-identificacao';
import {
  CAMPOS_NA_ORDEM_DA_TELA,
  type CampoDaIdentificacao,
  ID_DO_CAMPO,
  idDaRecusaDoCampo,
  recusasDosCampos,
  recusasDoMunicipio,
  resumoDasRecusas,
} from '../recusas-da-criacao';
import type { ResultadoDaValidacao } from '../validacao-da-identificacao';
import { GravacaoDoMunicipio } from './gravacao-do-municipio.service';
import { reunirResultados } from './reunir-resultados-da-identificacao';

const AVISO_DE_CRIACAO_INDEFINIDA =
  'Não é possível saber se o cadastro chegou a ser criado; use "Repetir a gravação" para repetir o mesmo envio.';

/**
 * A recusa de um campo do passo: as que o servidor fez, com código e página, ou o texto da
 * conferência local, que não tem código nem página.
 */
export interface ErroDoCampo {
  readonly recusas: readonly RecusaDoCampo[];
  readonly local: string | null;
}

/**
 * A gravação da identificação: cria o processo ao concluir o passo e, com o processo criado,
 * declara o identificador legível e o município quando eles mudaram.
 */
@Injectable()
export class GravacaoDaIdentificacao {
  private limparRecusas(): void {
    this.recusasDoServidor.set(new Map());
  }

  constructor() {
    this.gravacao?.gravacaoConfirmadaNaRepeticao.pipe(takeUntilDestroyed()).subscribe((aviso) => {
      if (aviso.recurso === 'identificadorLegivel') {
        this.recusasDoServidor.update(
          (erros) => new Map([...erros].filter(([campo]) => campo === 'localidade')),
        );
        this.concluirIdentificador(this.identificadorGravado());
      }
      if (aviso.recurso === 'localidade') {
        this.municipio.registrarConfirmadaNaRepeticao();
        this.retirarRecusa('localidade');
      }
    });
  }

  private readonly gravacao = inject(GravacaoDoProcesso, { optional: true });
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cadastro = inject(CadastroInicial);
  private readonly municipio = inject(GravacaoDoMunicipio);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly injector = inject(Injector);
  private readonly motivo = motivosDaIdentificacao();

  /** Resumo da recusa da criação, exibido no passo: uma mensagem por recusa, na ordem recebida. */
  readonly errosDaCriacao = signal<readonly string[]>([]);

  /** A resposta do servidor que recusou a criação; some quando a criação é tentada de novo. */
  private problemaDaCriacao: ProblemDetails | null = null;

  /** A recusa que o servidor fez a cada campo na última resposta; vale até o campo ser corrigido. */
  private readonly recusasDoServidor = signal<
    ReadonlyMap<CampoDaIdentificacao, readonly RecusaDoCampo[]>
  >(new Map());

  /** O que a conferência local achou na última validação. */
  private readonly camposInvalidosLocais = signal<ReadonlySet<string>>(new Set());
  private readonly erroLocalDoIdentificador = signal<string | null>(null);

  /** A recusa de cada campo do passo, local ou do servidor, exibida junto ao campo. */
  readonly errosDosCampos = computed<ReadonlyMap<CampoDaIdentificacao, ErroDoCampo>>(() => {
    const local = this.erroLocalDoIdentificador();
    const doServidor = new Map<CampoDaIdentificacao, ErroDoCampo>(
      [...this.recusasDoServidor()].map(([campo, recusas]) => [campo, { recusas, local: null }]),
    );
    return local === null
      ? doServidor
      : doServidor.set('identificadorLegivel', { recusas: [], local });
  });

  /** Campos marcados como inválidos: os que a conferência local achou e os que o servidor recusou. */
  readonly camposInvalidos = computed<ReadonlySet<string>>(
    () => new Set([...this.camposInvalidosLocais(), ...this.recusasDoServidor().keys()]),
  );

  /**
   * O valor que o servidor tem, contra o qual se decide se há o que gravar ao avançar. Vem do
   * detalhe lido e é atualizado por cada gravação aceita nesta sessão, que o detalhe só
   * refletiria numa releitura.
   *
   * `undefined` quando não se sabe: uma gravação sem resposta conclusiva pode ter aplicado o
   * valor enviado, e comparar com o anterior deixaria de reenviar justamente quando o operador
   * voltasse a ele — o processo publicaria com o valor que o servidor gravou, não com o da tela.
   */
  private readonly identificadorGravado = this.store.identificadorGravado;

  readonly identificadorDeclaravel = this.store.declaracaoDaIdentificacaoPermitida;

  readonly identificadorEditavel = this.store.identificacaoEditavel;

  erroDoCampo(campo: CampoDaIdentificacao): ErroDoCampo | null {
    return this.errosDosCampos().get(campo) ?? null;
  }

  /** Os ids que descrevem o campo: a recusa dele, quando há, e a dica que ele já tinha. */
  descritoPor(campo: CampoDaIdentificacao, dica: string | null = null): string | null {
    return idsDeDescricao(
      this.motivo.doCampo(campo),
      this.erroDoCampo(campo) === null ? null : idDaRecusaDoCampo(campo),
      dica,
    );
  }

  /**
   * A conferência local atualiza só o que ela mesma achou: a recusa do servidor a um campo que a
   * pessoa não corrigiu continua à vista, porque só uma nova resposta do servidor a desfaz.
   */
  registrarValidacaoLocal(resultado: ResultadoDaValidacao): void {
    this.camposInvalidosLocais.set(resultado.camposInvalidos);
    this.erroLocalDoIdentificador.set(resultado.erroDoIdentificador ?? null);
  }

  /** Corrigir um campo retira a recusa dele; as dos outros campos permanecem. */
  retirarRecusa(campo: CampoDaIdentificacao): void {
    this.recusasDoServidor.update((erros) => new Map([...erros].filter(([c]) => c !== campo)));
    this.camposInvalidosLocais.update((campos) => new Set([...campos].filter((c) => c !== campo)));
    if (campo === 'identificadorLegivel') this.erroLocalDoIdentificador.set(null);
  }

  /** Campos que compõem o comando de criação e ainda estão vazios. */
  camposFaltantesDoComando(): string[] {
    const identificacao = this.store.draft().identificacao;
    const faltando: string[] = [];
    if (!this.store.draft().tipoProcesso.selected) faltando.push('tipo do processo (passo 1)');
    if (!identificacao.nome.trim()) faltando.push('nome do processo seletivo');
    if (!identificacao.unidadeAdministradoraId) faltando.push('unidade administradora');
    if (!identificacao.origemCandidatos) faltando.push('origem dos candidatos');
    if (identificacao.localidade === null) faltando.push('município que rege os prazos');
    if (normalizarIdentificadorLegivel(identificacao.identificadorLegivel) === '') {
      faltando.push('identificador legível');
    }
    return faltando;
  }

  /**
   * O identificador que precisa ir ao servidor, ou `null` quando o servidor já tem o que está na
   * tela (ou quando o campo está travado e não há o que gravar).
   */
  identificadorAGravar(): string | null {
    if (!this.identificadorDeclaravel()) return null;
    const desejado = normalizarIdentificadorLegivel(
      this.store.draft().identificacao.identificadorLegivel,
    );
    const gravado = this.identificadorGravado();
    if (gravado === undefined) return desejado;
    return desejado === (gravado ?? '') ? null : desejado;
  }

  /**
   * Commit assíncrono do passo: cria o cadastro inicial ao concluir a identificação. É aqui que o
   * processo nasce. Idempotente: repetir o passo não cria um segundo.
   */
  async persistir(): Promise<ValidacaoDoPasso> {
    const existente = this.store.processoSeletivoId();
    if (existente !== null) return this.gravarAlteracoes(existente);

    const processoId = await this.garantirProcessoCriado();
    if (processoId === null) return this.recusaDaCriacao();
    return { valid: true };
  }

  private recusaDaCriacao(): ValidacaoDoPasso {
    const mensagens = [...this.resumoDaFalhaDaCriacao()];
    return this.problemaDaCriacao === null
      ? { valid: false, messages: mensagens }
      : recusaDoServidor(this.problemaDaCriacao, mensagens);
  }

  private resumoDaFalhaDaCriacao(): readonly string[] {
    const erros = this.errosDaCriacao();
    return erros.length > 0 ? erros : [this.problemI18n.semResposta().title];
  }

  /**
   * Cria o processo se ainda não existe, a partir de um instantâneo do rascunho: os campos ficam
   * bloqueados durante a requisição, para que a resposta nunca descreva um estado diferente do enviado.
   */
  private async garantirProcessoCriado(): Promise<string | null> {
    const existente = this.store.processoSeletivoId();
    if (existente !== null) return existente;
    if (this.store.salvando()) return null;

    this.problemaDaCriacao = null;
    const faltando = this.camposFaltantesDoComando();
    if (faltando.length > 0) {
      this.errosDaCriacao.set([`Para avançar, preencha: ${faltando.join(', ')}.`]);
      return null;
    }

    const criado = await gravarNoPasso(this.store, () => this.criar());
    return respostaFoiDescartada(criado) ? null : criado;
  }

  private async criar(): Promise<string | null> {
    const geracao = this.store.geracao();
    const identificador = normalizarIdentificadorLegivel(
      this.store.draft().identificacao.identificadorLegivel,
    );
    const resultado = await this.cadastro.criar(this.comandoDeCriacao(identificador));

    if (geracao !== this.store.geracao()) return null;
    if (!resultado.ok) {
      this.registrarRecusaDaCriacao(resultado.problem);
      return null;
    }

    return this.registrarCriacao(resultado.processoSeletivoId, identificador);
  }

  private registrarCriacao(processoId: string, identificador: string): string {
    this.limparRecusas();
    this.store.criacaoIndefinida.set(false);
    this.identificadorGravado.set(identificador);
    this.municipio.registrarCriada();
    this.store.processoSeletivoId.set(processoId);
    return processoId;
  }

  private comandoDeCriacao(identificador: string) {
    const identificacao = this.store.draft().identificacao;
    const localidade = valorExigido(identificacao.localidade, 'o município que rege os prazos');
    return {
      nome: identificacao.nome.trim(),
      identificadorLegivel: identificador,
      tipoProcessoOrigemId: this.store.draft().tipoProcesso.selected,
      origemCandidatos: identificacao.origemCandidatos as OrigemCandidatosCodigo,
      unidadeAdministradoraOrigemId: identificacao.unidadeAdministradoraId,
      localidadeCodigoIbge: localidade.codigoIbge,
      localidadeNome: localidade.nome,
      localidadeUf: localidade.uf,
    };
  }

  private registrarRecusaDaCriacao(problem: ProblemDetails): void {
    this.store.criacaoIndefinida.set(this.cadastro.temCriacaoPendente());
    this.problemaDaCriacao = problem;
    this.apontarRecusasDosCampos(problem);
    const resumo = this.resumoDaRecusa(problem);
    this.errosDaCriacao.set(
      this.store.criacaoIndefinida() ? [...resumo, AVISO_DE_CRIACAO_INDEFINIDA] : resumo,
    );
  }

  /** Cada recusa, uma vez, na ordem recebida — inclusive a que não aponta campo deste passo. */
  private resumoDaRecusa(problem: ProblemDetails): string[] {
    return resumoDasRecusas(problem, this.problemI18n.resolve(problem).title);
  }

  /** Há o que gravar num processo já criado. */
  temAlteracaoAGravar(): boolean {
    return this.identificadorAGravar() !== null || this.municipio.aGravar() !== null;
  }

  private async gravarAlteracoes(processoId: string): Promise<ValidacaoDoPasso> {
    if (!this.temAlteracaoAGravar()) return { valid: true };
    if (this.store.salvando()) return { valid: false, messages: [] };

    return gravarNoPasso(this.store, () => this.gravarEmOrdem(processoId));
  }

  /** Grava os campos independentes, interrompendo apenas quando há resposta pendente. */
  private async gravarEmOrdem(processoId: string): Promise<ValidacaoDoPasso> {
    const recusas = new Map<CampoDaIdentificacao, readonly RecusaDoCampo[]>();
    const resultado = await this.gravarCampos(processoId, recusas);
    if (!respostaFoiDescartada(resultado)) this.apontar(recusas);
    return resultado;
  }

  private async gravarCampos(
    processoId: string,
    recusas: Map<CampoDaIdentificacao, readonly RecusaDoCampo[]>,
  ): Promise<ValidacaoDoPasso> {
    const identificador = this.identificadorAGravar();
    const localidade = this.municipio.aGravar();
    const resultado =
      identificador === null
        ? { valid: true }
        : await this.declararIdentificador(processoId, identificador, recusas);
    if (respostaFoiDescartada(resultado) || this.gravacao?.gravacaoSemResposta()) return resultado;
    if (localidade === null) return resultado;
    const municipio = await this.declararMunicipio(processoId, localidade, recusas);
    return reunirResultados(resultado, municipio);
  }

  private async declararMunicipio(
    processoId: string,
    localidade: LocalidadeSelecionada,
    recusas: Map<CampoDaIdentificacao, readonly RecusaDoCampo[]>,
  ): Promise<ValidacaoDoPasso> {
    const geracao = this.store.geracao();
    const resultado = await this.municipio.gravar(processoId, localidade);
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (!resultado.ok && resultado.inconclusiva)
      return recusaDoServidor(resultado.problem, this.resumoDaRecusa(resultado.problem));
    if (!resultado.ok) return this.recusaDoMunicipio(resultado.problem, recusas);
    this.retirarRecusa('localidade');
    return { valid: true };
  }

  private recusaDoMunicipio(
    problem: ProblemDetails,
    recusas: Map<CampoDaIdentificacao, readonly RecusaDoCampo[]>,
  ): ValidacaoDoPasso {
    const erros = recusasDoMunicipio(problem);
    this.acrescentarRecusas(recusas, erros);
    return recusaDoServidor(problem, this.resumoDaRecusa(problem));
  }

  private async declararIdentificador(
    processoId: string,
    identificador: string,
    recusas: Map<CampoDaIdentificacao, readonly RecusaDoCampo[]>,
  ) {
    const geracao = this.store.geracao();
    const resultado = await this.cadastro.definirIdentificadorLegivel(processoId, {
      identificadorLegivel: identificador,
    });
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (!resultado.ok) return this.recusaDoIdentificador(resultado, recusas);
    this.concluirIdentificador(identificador);
    return { valid: true };
  }

  private concluirIdentificador(identificador: string | null | undefined): void {
    this.retirarRecusa('identificadorLegivel');
    this.identificadorGravado.set(identificador);
  }

  private recusaDoIdentificador(
    resultado: { readonly problem: ProblemDetails; readonly inconclusiva: boolean },
    recusas: Map<CampoDaIdentificacao, readonly RecusaDoCampo[]>,
  ): ValidacaoDoPasso {
    if (resultado.inconclusiva) this.identificadorGravado.set(undefined);
    this.acrescentarRecusas(
      recusas,
      recusasDosCampos(resultado.problem, this.problemI18n.resolve(resultado.problem).title),
    );
    return recusaDoServidor(resultado.problem, this.resumoDaRecusa(resultado.problem));
  }

  /** Cada recusa que aponta um campo do passo vai para junto dele, e o foco vai ao primeiro. */
  private apontarRecusasDosCampos(problem: ProblemDetails): void {
    const erros = recusasDosCampos(problem, this.problemI18n.resolve(problem).title);
    this.apontar(erros);
  }

  private acrescentarRecusas(
    destino: Map<CampoDaIdentificacao, readonly RecusaDoCampo[]>,
    novas: ReadonlyMap<CampoDaIdentificacao, readonly RecusaDoCampo[]>,
  ): void {
    for (const [campo, recusas] of novas) {
      destino.set(campo, [...(destino.get(campo) ?? []), ...recusas]);
    }
  }

  private apontar(erros: ReadonlyMap<CampoDaIdentificacao, readonly RecusaDoCampo[]>): void {
    this.recusasDoServidor.set(erros);
    const primeiro = CAMPOS_NA_ORDEM_DA_TELA.find((campo) => this.recusasDoServidor().has(campo));
    if (primeiro !== undefined) focarAposRenderizar(this.injector, ID_DO_CAMPO[primeiro]);
  }
}
