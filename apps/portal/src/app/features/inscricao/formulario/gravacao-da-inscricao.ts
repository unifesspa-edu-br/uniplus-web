import { textoDoAnuncioDeConflito } from './texto-do-anuncio-de-conflito';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, type Observable, defer, filter, map, tap } from 'rxjs';
import { type ApiFailure, type ApiResult, ProblemI18nService } from '@uniplus/shared-core/http';
import {
  type ReciboDaInscricaoDto,
  type InscricaoDto,
  type InscricaoRequest,
  SituacaoInscricaoCodigo,
} from '@uniplus/shared-data/selecao';
import type { ErroDoServidor } from '@uniplus/shared-inscricao/formulario';

import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import {
  confirmacaoDaGravacao,
  corpoDaAvaliacao,
  corpoDaGravacao,
  mesmoConteudoGravado,
} from './corpo-da-inscricao';
import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import { edicoesNaoSalvas, type EdicoesNaoSalvas } from './edicoes-nao-salvas';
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
  ORIENTACAO_DA_GRAVACAO_INCERTA,
  RecusaGeral,
  TITULO_DA_GRAVACAO_INCERTA,
  TITULO_DA_RECUSA,
} from './gravacao-da-inscricao.tipo';
import { anuncioDaRecusa, recusaGeralComCausa } from './recusa-gravacao-da-inscricao';

/**
 * Tudo o que a tela escreve na inscrição: salvar o rascunho, enviar e reler a revisão depois de uma
 * chamada de documento. É a única dona do que está em curso: enquanto uma escrita corre, nenhuma
 * outra parte, e a tela fica bloqueada. Provida pela página.
 */
@Injectable()
export class GravacaoDaInscricao {
  private readonly servico = inject(InscricaoDoCandidatoService);
  private readonly problemas = inject(ProblemI18nService);
  private readonly documentos = inject(EnvioDeDocumentosDaInscricao);
  private readonly leitura = inject(LeituraDaInscricao);
  private readonly escolha = inject(EscolhaDoCurso);
  private readonly avaliacao = inject(AvaliacaoDaInscricaoEstado);
  private readonly anuncio = inject(AnuncioDaInscricao);
  private readonly destroyRef = inject(DestroyRef);

  /** O que está sendo gravado agora, ou `null`. */
  readonly operacao = signal<Operacao | null>(null);
  readonly ocupada = computed(() => this.operacao() !== null);
  /** O ETag está sendo relido depois de uma chamada de documento: gravar agora sairia com o velho. */
  private readonly relendoARevisao = signal(false);
  private ultimaReleituraDaRevisao = 0;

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
    const revisao = this.avaliacao.revisao();
    this.gravar({
      formulario,
      operacao: 'salvando',
      chamada: (processoId, request, eTag) => this.servico.salvar(processoId, request, eTag),
      concluir: (inscricao) => this.concluirOSalvar(inscricao, revisao),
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
   * quando a releitura mais recente termina; uma resposta antiga não pode pôr na tela um ETag mais
   * velho, e por isso não emite.
   */
  relerARevisao(formulario?: FormularioParaConflito): Observable<void> {
    return defer(() => {
      const processoId = this.leitura.processoId();
      if (processoId === null) return EMPTY;
      this.relendoARevisao.set(true);
      const releitura = ++this.ultimaReleituraDaRevisao;
      return this.servico.obter(processoId).pipe(
        filter(() => releitura === this.ultimaReleituraDaRevisao),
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
    if (!resultado.ok) {
      // Com o ETag velho na tela, o próximo salvar seria recusado e as respostas se perderiam.
      this.leitura.motivoDoRecarregar.set('incerta');
      return;
    }
    const atual = this.leitura.inscricao();
    if (atual && mesmoConteudoGravado(atual, resultado.data)) {
      this.leitura.adotarETag(resultado.data.eTag);
    } else this.recarregarPorConflito(formulario, 'outra');
  }

  private concluirOSalvar(inscricao: InscricaoDto, revisao: number): void {
    this.leitura.adotar(inscricao);
    this.avaliacao.aplicarDaGravacao(inscricao.avaliacao, revisao);
    const rascunho = inscricao.situacao.codigo === SituacaoInscricaoCodigo.RASCUNHO;
    this.rascunhoSalvo.set(rascunho);
    this.anuncio.definir(confirmacaoDaGravacao(inscricao));
    this.operacao.set(null);
  }

  private concluirOEnvio(recibo: ReciboDaInscricaoDto): void {
    this.recibo.set(recibo);
    this.anuncio.definir(`Inscrição enviada. Número ${recibo.numeroInscricao}.`);
    // O formulário só se libera com o ETag novo: antes disso, uma correção sairia com o velho.
    this.relerAGravada((lida) => {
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
    this.anuncio.definir('');
  }

  /**
   * O envio devolve o recibo, não a inscrição: sem reler, a próxima correção sairia com o ETag velho.
   * `aoTerminar` diz se a releitura trouxe a inscrição. Com `eTagDaTentativa`, a releitura só substitui
   * a inscrição e a avaliação da tela se o ETag mudou: com o mesmo, nada foi gravado, e a avaliação
   * gravada descreve respostas mais antigas que as da tela.
   */
  private relerAGravada(aoTerminar: (lida: boolean) => void, eTagDaTentativa?: string): void {
    const processoId = this.leitura.processoId();
    if (processoId === null) return;
    const revisao = this.avaliacao.revisao();
    this.servico
      .obter(processoId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        if (resultado.ok && resultado.data.eTag !== eTagDaTentativa) {
          this.leitura.adotar(resultado.data);
          this.avaliacao.aplicarDaGravacao(resultado.data.avaliacao, revisao);
        }
        aoTerminar(resultado.ok);
      });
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
    this.tratarFalhaDeGravacao(falha, aposSalvar);
  }

  private tratarConflito(falha: ApiFailure, formulario: FormularioParaGravar): void {
    this.operacao.set(null);
    const causa = falha.problem.code.endsWith('rascunho_so_antes_do_envio') ? 'envio' : 'outra';
    this.recarregarPorConflito(formulario, causa);
  }

  private tratarFalhaDeGravacao(falha: ApiFailure, aposSalvar?: () => void): void {
    const ambigua = falha.status === 0 || falha.status >= 500;
    // O formulário volta a aceitar foco antes de as recusas o levarem ao campo recusado.
    if (!ambigua) this.operacao.set(null);
    this.exibirRecusa(falha, ambigua);
    if (ambigua) this.confirmarGravacao(aposSalvar);
  }

  private recarregarPorConflito(
    formulario: FormularioParaConflito | undefined,
    causa: CausaDoConflito,
  ): void {
    this.conflito.set(TEXTOS_DO_CONFLITO[causa]);
    const versao = this.leitura.inscricao()?.formulario.versaoFormularioId;
    const jaEnviada = this.enviada();
    this.leitura.recarregar(this.edicoesDaTela(formulario), (inscricao) => {
      const texto = TEXTOS_DO_CONFLITO[causaDoConflito(inscricao, versao, causa, jaEnviada)];
      this.conflito.set(texto);
      this.anuncio.repetir(textoDoAnuncioDeConflito(texto, this.leitura.resultadoDasEdicoes()));
    });
  }

  private edicoesDaTela(formulario?: FormularioParaConflito): EdicoesNaoSalvas | undefined {
    const carregada = this.leitura.baseDaComparacao();
    if (!formulario || !carregada) return undefined;
    return edicoesNaoSalvas(carregada, {
      simulacao: formulario.simulacao(),
      termosAceitos: formulario.termosAceitosPorFormulario(),
      ofertas: this.escolha.escolhidas(),
      respostaDaLista: this.escolha.respostaDaLista(),
    });
  }

  /**
   * A gravação pode ter acontecido sem a resposta chegar: o formulário só se libera com o ETag relido.
   * Uma mudança de ETag atualiza a tela; se a releitura falha, o aviso orienta a recarregar.
   */
  private confirmarGravacao(aposSalvar?: () => void): void {
    const eTagDaTentativa = this.leitura.inscricao()?.eTag;
    this.relerAGravada(
      (lida) => this.concluirAGravacaoIncerta(lida, eTagDaTentativa, aposSalvar),
      eTagDaTentativa,
    );
  }

  private concluirAGravacaoIncerta(
    lida: boolean,
    eTagDaTentativa: string | undefined,
    aposSalvar?: () => void,
  ): void {
    const operacao = this.operacao();
    this.operacao.set(null);
    if (!lida) {
      this.marcarReleituraIncerta();
      return;
    }
    this.confirmarSeETagMudou(eTagDaTentativa, operacao, aposSalvar);
  }

  private marcarReleituraIncerta(): void {
    this.leitura.motivoDoRecarregar.set('incerta');
    this.recusaGeral.set(null);
  }

  private confirmarSeETagMudou(
    eTagDaTentativa: string | undefined,
    operacao: Operacao | null,
    aposSalvar?: () => void,
  ): void {
    const relida = this.leitura.inscricao();
    if (!relida || relida.eTag === eTagDaTentativa) return;
    const rascunho = relida.situacao.codigo === SituacaoInscricaoCodigo.RASCUNHO;
    if (operacao === 'enviando' && rascunho) return;
    this.recusaGeral.set(null);
    this.rascunhoSalvo.set(operacao === 'salvando' && rascunho);
    this.anuncio.definir(confirmacaoDaGravacao(relida));
    if (operacao === 'salvando' && rascunho) aposSalvar?.();
  }

  /**
   * Mostra a recusa no campo, numa das ofertas ou, sem onde apontar, como recusa geral. As causas
   * gerais da API vão para a recusa geral, junto do que não tem campo na tela.
   */
  private exibirRecusa(falha: ApiFailure, ambigua: boolean): void {
    const recusas = separarRecusas(falha.problem.errors);
    const campos = this.escolha.separarRecusasDaLista?.(recusas.porCampo) ?? recusas.porCampo;
    const dasOfertas = this.mostrarRecusasDasOfertas(recusas.daOferta, recusas.daSegunda);
    if (campos.length > 0) this.errosDoServidor.set(campos);
    const textoGeral = juntarTextos([dasOfertas.textoGeral, ...recusas.gerais]);
    if (textoGeral !== null) this.recusaGeral.set(recusaGeralComCausa(textoGeral, ambigua));
    const total = recusas.porCampo.length + dasOfertas.mostradas;
    if (total > 0 || textoGeral !== null)
      this.anuncio.definir(anuncioDaRecusa(total, textoGeral !== null, ambigua));
    else this.recusarSemOndeApontar(falha, ambigua);
  }

  private recusarSemOndeApontar(falha: ApiFailure, ambigua: boolean): void {
    if (ambigua) {
      this.recusaGeral.set({
        titulo: TITULO_DA_GRAVACAO_INCERTA,
        texto: ORIENTACAO_DA_GRAVACAO_INCERTA,
      });
      return;
    }
    const mensagem = this.problemas.resolve(falha.problem);
    this.recusaGeral.set({ titulo: TITULO_DA_RECUSA, texto: mensagem.title });
  }

  private mostrarRecusasDasOfertas(
    daOferta: string | null,
    daSegunda: RecusaDaSegundaOpcao | null,
  ): RecusasMostradas {
    if (daOferta === null && daSegunda === null) return { textoGeral: null, mostradas: 0 };
    return this.escolha.mostrarRecusas(daOferta, daSegunda);
  }
}
