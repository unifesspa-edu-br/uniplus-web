import { textoDoAnuncioDeConflito } from './texto-do-anuncio-de-conflito';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, type Observable, Subject, defer, map, takeUntil, tap } from 'rxjs';
import { deveRotacionarIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { type ApiFailure, type ApiResult, ProblemI18nService } from '@uniplus/shared-core/http';
import {
  type ReciboDaInscricaoDto,
  type InscricaoDto,
  type InscricaoRequest,
  SituacaoInscricaoCodigo,
} from '@uniplus/shared-data/selecao';
import type { ErroDoServidor } from '@uniplus/shared-inscricao/formulario';

import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { AvaliacaoDaInscricaoEstado, type SituacaoNoPedido } from './avaliacao-da-inscricao.estado';
import {
  confirmacaoDaGravacao,
  corpoDaAvaliacao,
  corpoDaGravacao,
  mesmoConteudoGravado,
} from './corpo-da-inscricao';
import { ConferenciaDaGravacao, correcaoPendenteEncerrou } from './conferencia-da-gravacao';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import { edicoesDaTela } from './edicoes-nao-salvas';
import { EscolhaDoCurso, type RecusasMostradas } from './escolha-do-curso';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import {
  CONFLITOS,
  TEXTOS_DO_CONFLITO,
  causaDoConflito,
  type RecusaDaSegundaOpcao,
  juntarTextos,
  separarRecusas,
} from './recusas-da-inscricao';
import {
  CausaDoConflito,
  ConfiguracaoDaGravacao,
  FormularioParaConflito,
  FormularioParaGravar,
  InscricaoAGravar,
  Operacao,
  RecusaGeral,
  TentativaDeGravacao,
} from './gravacao-da-inscricao.tipo';
import {
  anuncioDaRecusa,
  RECUSA_ESPERA_ESGOTADA,
  RECUSA_ESPERA_SEM_SITUACAO,
  esperaEsgotada,
  resultadoDaGravacaoSemResposta,
  recusaGeralComCausa,
  recusaDoPrazoDoEnvio,
  recusarSemOndeApontar,
} from './recusa-gravacao-da-inscricao';

/**
 * Tudo o que a tela escreve na inscrição: salvar o rascunho, enviar e reler a revisão depois de uma
 * chamada de documento. Enquanto uma escrita corre, nenhuma outra parte e a tela fica bloqueada.
 */
@Injectable()
export class GravacaoDaInscricao {
  private readonly servico = inject(InscricaoDoCandidatoService);
  private readonly problemas = inject(ProblemI18nService);
  private readonly documentos = inject(EnvioDeDocumentosDaInscricao);
  private readonly leitura = inject(LeituraDaInscricao);
  readonly conferencia = inject(ConferenciaDaGravacao);
  private readonly escolha = inject(EscolhaDoCurso);
  private readonly avaliacao = inject(AvaliacaoDaInscricaoEstado);
  private readonly anuncio = inject(AnuncioDaInscricao);
  private readonly destroyRef = inject(DestroyRef);

  /** O que está sendo gravado agora, ou `null`. */
  readonly operacao = signal<Operacao | null>(null);
  readonly ocupada = computed(() => this.operacao() !== null);
  /** O ETag está sendo relido depois de uma chamada de documento: gravar agora sairia com o velho. */
  private readonly relendoARevisao = signal(false);
  private readonly releituraMaisNova = new Subject<void>();

  /** O envio dos arquivos dos documentos exigidos, no processo desta tela. */
  readonly envioDeDocumentos = computed(() => {
    const processoId = this.leitura.processoId();
    return processoId === null ? null : this.documentos.paraOProcesso(processoId);
  });

  readonly bloqueada = computed(
    () =>
      this.ocupada() ||
      this.relendoARevisao() ||
      (this.envioDeDocumentos()?.ocupado() ?? false) ||
      this.leitura.precisaRecarregar(),
  );

  readonly errosDoServidor = signal<readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[]>([]);
  readonly recusaGeral = signal<RecusaGeral | null>(null);
  readonly conflito = signal<string | null>(null);
  readonly recibo = signal<ReciboDaInscricaoDto | null>(null);
  /** Confirmação visual persistente até a próxima tentativa de gravação. */
  readonly rascunhoSalvo = signal(false);

  /** A inscrição enviada só muda por novo envio, que emite novo comprovante: não há rascunho dela. */
  readonly enviada = computed(
    () =>
      this.recibo() !== null ||
      this.leitura.inscricao()?.situacao.codigo === SituacaoInscricaoCodigo.ENVIADA,
  );

  salvar(formulario: FormularioParaGravar, aposSalvar?: () => void): void {
    const pedido = this.avaliacao.situacaoNoPedido();
    this.gravar({
      formulario,
      operacao: 'salvando',
      chamada: (processoId, request, eTag) => this.servico.salvar(processoId, request, eTag),
      concluir: (inscricao) => this.concluirOSalvar(inscricao, pedido),
      aposConcluir: aposSalvar,
    });
  }

  enviar(formulario: FormularioParaGravar): void {
    if (this.bloqueada() || formulario.concluirTodas() > 0) return;
    this.gravar({
      formulario,
      operacao: 'enviando',
      chamada: (processoId, request, eTag) => this.servico.submeter(processoId, request, eTag),
      concluir: (recibo) => this.concluirOEnvio(recibo),
    });
  }

  /**
   * Cada chamada de documento avança a revisão da inscrição. O ETag da tela é relido sem trocar as
   * respostas dela, ou o próximo salvar seria recusado e as respostas não salvas se perderiam. Emite
   * quando a releitura mais recente termina; ela cancela a anterior, que poria na tela um ETag mais
   * velho.
   */
  relerARevisao(formulario?: FormularioParaConflito): Observable<void> {
    return defer(() => {
      const processoId = this.leitura.processoId();
      if (processoId === null) return EMPTY;
      this.relendoARevisao.set(true);
      this.releituraMaisNova.next();
      return this.conferencia.consulta
        .acompanhar(() => this.servico.obter(processoId))
        .pipe(
          takeUntil(this.releituraMaisNova),
          tap((resultado) => this.adotarARevisaoRelida(resultado, formulario)),
          map(() => undefined),
        );
    });
  }

  private adotarARevisaoRelida(
    resultado: ApiResult<InscricaoDto>,
    formulario?: FormularioParaConflito,
  ): void {
    this.relendoARevisao.set(false);
    // Com o ETag velho na tela, o próximo salvar seria recusado e as respostas se perderiam.
    if (!resultado.ok) return this.leitura.motivoDoRecarregar.set('incerta');
    const atual = this.leitura.inscricao();
    if (correcaoPendenteEncerrou(atual, resultado.data))
      this.envioDeDocumentos()?.esquecerOQueFoiEnviado();
    if (atual && mesmoConteudoGravado(atual, resultado.data))
      this.leitura.adotarRevisao(resultado.data);
    else this.recarregarPorConflito(formulario, 'outra');
  }

  private concluirOSalvar(inscricao: InscricaoDto, pedido: SituacaoNoPedido): void {
    this.leitura.adotar(inscricao);
    this.avaliacao.aplicarDaGravacao(inscricao.avaliacao, pedido);
    const rascunho = inscricao.situacao.codigo === SituacaoInscricaoCodigo.RASCUNHO;
    this.rascunhoSalvo.set(rascunho);
    this.anuncio.dizer(confirmacaoDaGravacao(inscricao));
    this.operacao.set(null);
  }

  private concluirOEnvio(recibo: ReciboDaInscricaoDto): void {
    this.recibo.set(recibo);
    // O formulário só se libera com o ETag novo: antes disso, uma correção sairia com o velho.
    this.conferencia
      .relerAGravada()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lida) => {
        this.operacao.set(null);
        if (!lida) this.leitura.motivoDoRecarregar.set('envio');
      });
  }

  /**
   * Começa a escrita se a tela pode gravar. Sem inscrição lida, sem processo ou bloqueada, devolve
   * `null` sem tocar na tela.
   */
  private comecarAEscrita(operacao: Operacao): InscricaoAGravar | null {
    const inscricao = this.leitura.inscricao();
    const processoId = this.leitura.processoId();
    if (!inscricao || processoId === null || this.bloqueada()) return null;
    this.recomecar(operacao);
    return { processoId, inscricao };
  }

  private requestDaGravacao(
    inscricao: InscricaoDto,
    formulario: FormularioParaGravar,
  ): InscricaoRequest {
    const corpo = corpoDaAvaliacao(inscricao, formulario.simulacao(), this.escolha.escolhidas());
    const formularios = this.leitura.formularios().map((f) => f.formulario);
    const indicacao = this.escolha.respostaDaLista();
    return corpoDaGravacao(corpo, formulario.termosAceitosPorFormulario(), formularios, indicacao);
  }

  /** Quem conclui o sucesso libera o formulário: o envio espera a releitura do ETag. */
  private gravar<T>(configuracao: ConfiguracaoDaGravacao<T>): void {
    const alvo = this.comecarAEscrita(configuracao.operacao);
    if (alvo === null) return;
    const request = this.requestDaGravacao(alvo.inscricao, configuracao.formulario);
    this.executarGravacao(alvo, request, configuracao);
  }

  private executarGravacao<T>(
    alvo: InscricaoAGravar,
    request: InscricaoRequest,
    configuracao: ConfiguracaoDaGravacao<T>,
  ): void {
    configuracao
      .chamada(alvo.processoId, request, alvo.inscricao.eTag)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.aoReceberResultado(resultado, configuracao));
  }

  private aoReceberResultado<T>(
    resultado: ApiResult<T>,
    configuracao: ConfiguracaoDaGravacao<T>,
  ): void {
    if (resultado.ok) {
      configuracao.concluir(resultado.data);
      configuracao.aposConcluir?.();
      return;
    }
    this.tratarRecusa(resultado, configuracao.formulario, configuracao.aposConcluir);
  }

  /** Começa uma escrita: tudo o que a anterior deixou na tela some. */
  private recomecar(operacao: Operacao): void {
    this.rascunhoSalvo.set(false);
    this.operacao.set(operacao);
    this.conflito.set(null);
    this.recusaGeral.set(null);
    this.errosDoServidor.set([]);
    this.escolha.limparRecusas();
    this.anuncio.limpar();
  }

  /** Libera o formulário ao fim, exceto na falha ambígua, que só o libera quando a releitura termina. */
  private tratarRecusa(
    falha: ApiFailure,
    formulario: FormularioParaGravar,
    aposSalvar?: () => void,
  ): void {
    if (CONFLITOS.has(falha.problem.code)) {
      this.tratarConflito(falha, formulario);
      return;
    }
    if (esperaEsgotada(falha, this.operacao())) {
      this.tratarEsperaEsgotada();
      return;
    }
    this.tratarFalhaDeGravacao(falha, aposSalvar);
  }

  private tratarConflito(falha: ApiFailure, formulario: FormularioParaGravar): void {
    this.operacao.set(null);
    const causa = falha.problem.code.endsWith('rascunho_so_antes_do_envio') ? 'envio' : 'outra';
    this.recarregarPorConflito(formulario, causa);
  }

  private tratarFalhaDeGravacao(falha: ApiFailure, aposSalvar?: () => void): void {
    const ambigua = falha.status >= 500 || !deveRotacionarIdempotencyKey(falha.problem);
    const operacao = this.operacao();
    const tentativa =
      ambigua && operacao
        ? this.conferencia.tentativa(operacao, this.recibo()?.numeroDoComprovante ?? null)
        : null;
    if (ambigua && this.operacao() === 'enviando') this.recibo.set(null);
    // O formulário volta a aceitar foco antes de as recusas o levarem ao campo recusado.
    if (!ambigua) this.operacao.set(null);
    this.exibirRecusa(falha, ambigua);
    if (tentativa) this.confirmarGravacao(tentativa, aposSalvar);
  }

  private recarregarPorConflito(
    formulario: FormularioParaConflito | undefined,
    causa: CausaDoConflito,
  ): void {
    this.conflito.set(TEXTOS_DO_CONFLITO[causa]);
    const versao = this.leitura.inscricao()?.formulario.versaoFormularioId;
    const jaEnviada = this.enviada();
    const edicoes = edicoesDaTela(this.leitura.baseDaComparacao(), formulario, this.escolha);
    this.leitura.recarregar(edicoes, (inscricao) => {
      const texto = TEXTOS_DO_CONFLITO[causaDoConflito(inscricao, versao, causa, jaEnviada)];
      this.conflito.set(texto);
      this.anuncio.dizer(textoDoAnuncioDeConflito(texto, this.leitura.resultadoDasEdicoes()));
    });
  }

  private tratarEsperaEsgotada(): void {
    this.recusaGeral.set(RECUSA_ESPERA_ESGOTADA);
    this.conferencia
      .relerComSituacao('enviando', this.leitura.inscricao()?.eTag)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lida) => this.concluirEsperaEsgotada(lida));
  }

  private concluirEsperaEsgotada(lida: boolean): void {
    this.operacao.set(null);
    if (lida) return;
    this.leitura.motivoDoRecarregar.set('espera');
    this.recusaGeral.set(RECUSA_ESPERA_SEM_SITUACAO);
  }

  private confirmarGravacao(tentativa: TentativaDeGravacao, aposSalvar?: () => void): void {
    this.conferencia
      .relerComSituacao(tentativa.operacao, tentativa.eTag)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lida) => this.concluirAGravacaoIncerta(lida, tentativa, aposSalvar));
  }

  private concluirAGravacaoIncerta(
    lida: boolean,
    tentativa: TentativaDeGravacao,
    aposSalvar?: () => void,
  ): void {
    this.operacao.set(null);
    if (!lida) {
      this.marcarReleituraIncerta();
      return;
    }
    this.aplicarResultadoDaReleitura(tentativa, aposSalvar);
  }

  private aplicarResultadoDaReleitura(
    tentativa: TentativaDeGravacao,
    aposSalvar?: () => void,
  ): void {
    const inscricao = this.leitura.inscricao();
    const resultado = resultadoDaGravacaoSemResposta(
      tentativa,
      this.conferencia.situacaoRelida(),
      this.recusaGeral(),
    );
    this.recusaGeral.set(resultado.recusa);
    if (resultado.confirmada && inscricao)
      this.aplicarConfirmacao(inscricao, tentativa, aposSalvar);
  }

  private aplicarConfirmacao(
    inscricao: InscricaoDto,
    tentativa: TentativaDeGravacao,
    aposSalvar?: () => void,
  ): void {
    const rascunho = inscricao.situacao.codigo === SituacaoInscricaoCodigo.RASCUNHO;
    this.rascunhoSalvo.set(tentativa.operacao === 'salvando' && rascunho);
    const naLista = this.leitura.inscricaoNaLista()?.situacao.codigo;
    if (tentativa.operacao === 'salvando' || naLista !== SituacaoInscricaoCodigo.ENVIADA)
      this.anuncio.dizer(confirmacaoDaGravacao(inscricao));
    if (tentativa.operacao === 'salvando' && rascunho) aposSalvar?.();
  }

  private marcarReleituraIncerta(): void {
    this.leitura.motivoDoRecarregar.set('incerta');
    this.recusaGeral.set(null);
  }

  /** Mostra recusas nos campos, nas ofertas ou na mensagem geral. */
  private exibirRecusa(falha: ApiFailure, ambigua: boolean): void {
    const recusas = separarRecusas(falha.problem.errors);
    const campos = this.escolha.separarRecusasDaLista?.(recusas.porCampo) ?? recusas.porCampo;
    const dasOfertas = this.mostrarRecusasDasOfertas(recusas.daOferta, recusas.daSegunda);
    if (campos.length > 0) this.errosDoServidor.set(campos);
    const textoGeral = juntarTextos([dasOfertas.textoGeral, ...recusas.gerais]);
    if (textoGeral !== null) this.recusaGeral.set(recusaGeralComCausa(textoGeral, ambigua));
    const total = recusas.porCampo.length + dasOfertas.mostradas;
    if (total > 0 || textoGeral !== null)
      this.anuncio.dizer(anuncioDaRecusa(total, textoGeral !== null, ambigua));
    else this.recusaGeral.set(this.recusaSemOndeApontar(falha, ambigua));
  }

  private recusaSemOndeApontar(falha: ApiFailure, ambigua: boolean): RecusaGeral {
    if (falha.problem.code.endsWith('envio_fora_do_prazo')) {
      return recusaDoPrazoDoEnvio(this.enviada());
    }
    return recusarSemOndeApontar(falha, ambigua, this.problemas, this.operacao() === 'enviando');
  }

  private mostrarRecusasDasOfertas(
    daOferta: string | null,
    daSegunda: RecusaDaSegundaOpcao | null,
  ): RecusasMostradas {
    if (daOferta === null && daSegunda === null) return { textoGeral: null, mostradas: 0 };
    return this.escolha.mostrarRecusas(daOferta, daSegunda);
  }
}
