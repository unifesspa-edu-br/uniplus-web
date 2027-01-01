import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { ListaDeAnexosDoRascunho } from '../../../shared/anexos-do-edital/lista-de-anexos-do-rascunho.service';
import {
  computed,
  effect,
  ErrorHandler,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import {
  ProblemDetails,
  ProblemI18nService,
  textoDoServidorPodeSerExibido,
  tituloDaFalhaParaExibir,
} from '@uniplus/shared-core/http';
import { AtoNormativoDto, AtosApi } from '@uniplus/shared-data/publicacoes';
import {
  ProcessoSeletivoDto,
  PublicarProcessoSeletivoRequest,
  SnapshotVigenteDto,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { acompanharLeitura } from '@uniplus/shared-ui/components';
import { firstValueFrom } from 'rxjs';

import { ValidacaoDoPasso } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { encerrarLeituraComFalha } from '../../../leituras-do-servidor';
import { CadastroInicial } from '../../../shared/cadastro-inicial.service';
import { processoJaPublicado } from '../../../shared/processo-ja-publicado';
import { ehGeoIndisponivel, MENSAGEM_GEO_INDISPONIVEL } from '../../../shared/geo-indisponivel';
import { publicacaoSemRespostaConclusiva } from '../../../shared/publicacao-sem-resposta';
import { RecusasDaPublicacao } from '../../../shared/recusas/recusas-da-publicacao.service';
import {
  gravarNoPasso,
  RESPOSTA_DESCARTADA,
  RespostaDescartada,
} from '../../../shared/gravacao/gravacao-no-passo';
import { recusaDoServidor } from '../../../shared/gravacao/recusa-do-servidor';
import { resumoDaGravacaoRecusada } from '../../../shared/recusas/texto-da-recusa-no-resumo';
import { CatalogoDeFases } from '../../cronograma/catalogos/catalogo-de-fases.service';
import { comoComandoDePublicacao } from '../comando-de-publicacao';
import { lugarDaCausaNaPublicacao } from '../lugar-da-causa-na-publicacao';
import { ConferenciaDaPublicacao } from './conferencia-da-publicacao.service';

/**
 * O ato vigente de um processo já publicado. A tela o lê do servidor ao abrir, porque o
 * formulário do ato só guarda o que esta sessão transcreveu antes de publicar.
 */
export type AtoPublicado =
  | { readonly estado: 'lendo' }
  | { readonly estado: 'lido'; readonly ato: AtoNormativoDto }
  | { readonly estado: 'falha' };

const PUBLICADO_SEM_LEITURA =
  'A publicação foi aceita, mas esta tela não conseguiu ler o conteúdo do processo. Não é preciso publicar de novo.';

export const PUBLICACAO_NAO_CONFIRMADA =
  'A publicação foi aceita, mas não foi possível confirmar o estado do processo. Recarregue a página para conferir.';

function recusado(mensagem: string): ValidacaoDoPasso {
  return { valid: false, messages: [mensagem] };
}

/**
 * A publicação do processo e o que ela produz: o comando, a releitura que a confirma e o ato
 * vigente de um processo já publicado.
 */
@Injectable()
export class PublicacaoDoProcesso {
  private readonly listaDeAnexos = inject(ListaDeAnexosDoRascunho);
  private readonly permissoes = inject(PermissoesService);
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly erros = inject(ErrorHandler);
  private readonly conferencia = inject(ConferenciaDaPublicacao);
  private readonly recusasDoServidor = inject(RecusasDaPublicacao);
  private readonly cadastro = inject(CadastroInicial);
  private readonly atos = inject(AtosApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly catalogoDeFases = inject(CatalogoDeFases);

  /** O snapshot lido depois do `204`: só existe quando esta sessão acabou de publicar. */
  readonly snapshotConfirmado = signal<SnapshotVigenteDto | null>(null);

  /** O ato vigente, para processo publicado; `null` enquanto não há o que ler. */
  readonly atoPublicado = signal<AtoPublicado | null>(null);

  /** A falha de ler o ato vigente, com a nova tentativa; o foco volta ao título do bloco do ato. */
  readonly leituraDoAto = acompanharLeitura({
    falha: computed(() =>
      this.atoPublicado()?.estado === 'falha'
        ? 'Não foi possível ler o ato publicado deste processo.'
        : null,
    ),
    pendente: computed(() => this.atoPublicado()?.estado === 'lendo'),
    registro: computed(() => this.store.processoSeletivoId()),
    recarregar: () => this.relerAtoPublicado(),
    destino: () => document.getElementById('revisao-documento-titulo'),
  });

  /**
   * Se o processo tem versão publicada e, portanto, um ato vigente a mostrar no lugar do
   * formulário. Só `publicado` garante isso: cancelado ou encerrado não dizem se houve publicação,
   * e ler o snapshot vigente de um rascunho cancelado falharia e esconderia a transcrição que ele guarda.
   */
  readonly jaPublicado = computed(() => processoJaPublicado(this.store.remoteSnapshot()));

  /** O ato da versão vigente, quando já foi lido: é nele que estão os anexos publicados do edital. */
  readonly atoVigenteId = computed(() => {
    const leitura = this.atoPublicado();
    return leitura?.estado === 'lido' ? leitura.ato.id : null;
  });

  constructor() {
    this.esquecerAoMudarOProcesso();
    this.lerOAtoDoProcessoPublicado();
  }

  private esquecerAoMudarOProcesso(): void {
    effect(() => {
      this.store.geracao();
      untracked(() => {
        this.snapshotConfirmado.set(null);
        this.atoPublicado.set(null);
      });
    });
  }

  /** Processo publicado: o ato que vale é o do servidor, lido uma vez ao entrar no passo. */
  private lerOAtoDoProcessoPublicado(): void {
    effect(() => {
      const id = this.store.processoSeletivoId();
      if (id === null || !this.store.isLast() || !this.jaPublicado()) return;
      if (untracked(() => this.atoPublicado()) !== null) return;
      untracked(() => void this.lerAtoPublicado(id));
    });
  }

  /** Repete a leitura do ato vigente do processo aberto; `false` quando não há processo. */
  private relerAtoPublicado(): boolean {
    const id = this.store.processoSeletivoId();
    if (id === null) return false;
    void this.lerAtoPublicado(id);
    return true;
  }

  /**
   * Lê o ato vigente: o `atoId` vem do snapshot publicado, e o ato, da Publicações. Quando esta
   * sessão acabou de publicar, o snapshot já relido serve, sem ler de novo.
   */
  async lerAtoPublicado(processoId: string): Promise<void> {
    const geracao = this.store.geracao();
    this.atoPublicado.set({ estado: 'lendo' });

    const leitura = await this.leituraDoAtoVigente(processoId, geracao);
    if (leitura !== null) this.atoPublicado.set(leitura);
  }

  /** A leitura do ato, ou `null` quando o processo mudou no meio e ela não vale mais. */
  private async leituraDoAtoVigente(
    processoId: string,
    geracao: number,
  ): Promise<AtoPublicado | null> {
    const atoId =
      this.snapshotConfirmado()?.atoId ?? (await this.atoIdDoSnapshotVigente(processoId));
    if (geracao !== this.store.geracao()) return null;
    if (atoId === null) return { estado: 'falha' };

    const ato = await firstValueFrom(this.atos.obter(atoId));
    if (geracao !== this.store.geracao()) return null;
    return ato.ok ? { estado: 'lido', ato: ato.data } : { estado: 'falha' };
  }

  /** Publica e, com `204`, confirma o snapshot antes de devolver sucesso. */
  async persistir(pedidoPendente?: PublicarProcessoSeletivoRequest): Promise<ValidacaoDoPasso> {
    if (!this.permissoes.tem(PERMISSAO.selecao.processosPublicar))
      return recusado('Você não tem permissão para publicar este processo.');
    const processoId = this.store.processoSeletivoId();
    if (processoId === null)
      return recusado('Conclua a identificação do processo antes de publicar.');

    if (pedidoPendente) return this.repetir(processoId, pedidoPendente);
    return this.iniciarPublicacao(processoId);
  }

  private iniciarPublicacao(processoId: string): Promise<ValidacaoDoPasso> | ValidacaoDoPasso {
    const conferencia = this.conferencia.validar();
    if (!conferencia.valid) return conferencia;
    const documentoId = this.conferencia.documentoAPublicarId();
    if (documentoId === null) return { valid: false, messages: [] };

    return gravarNoPasso(this.store, () => this.publicar(processoId, documentoId));
  }

  private repetir(processoId: string, pedido: PublicarProcessoSeletivoRequest) {
    return gravarNoPasso(this.store, () =>
      this.enviarPublicacao(processoId, pedido, this.store.geracao()),
    );
  }

  private async publicar(
    processoId: string,
    documentoEditalId: string,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const geracao = this.store.geracao();
    const conferencia = await this.conferirAnexos(geracao);
    if (conferencia !== null) return conferencia;
    return this.enviarPublicacao(processoId, this.comando(documentoEditalId), geracao);
  }

  private async enviarPublicacao(
    processoId: string,
    pedido: PublicarProcessoSeletivoRequest,
    geracao: number,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const resultado = await this.cadastro.publicar(processoId, pedido);
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (!resultado.ok) return this.recusada(resultado.problem);

    this.recusasDoServidor.limpar();
    return this.confirmada(processoId, geracao);
  }

  private async conferirAnexos(
    geracao: number,
  ): Promise<ValidacaoDoPasso | RespostaDescartada | null> {
    const igual = await this.listaDeAnexos.conferirAntesDePublicar();
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (igual) return null;
    const mensagem =
      this.listaDeAnexos.estado() === 'falha'
        ? (this.listaDeAnexos.erro() ?? this.problemI18n.semResposta().title)
        : 'A lista de anexos mudou. Confira a lista antes de publicar.';
    return recusado(mensagem);
  }

  private comando(documentoEditalId: string) {
    return comoComandoDePublicacao(
      this.store.draft(),
      documentoEditalId,
      this.catalogoDeFases.fasePorId(),
    );
  }

  private async confirmada(
    processoId: string,
    geracao: number,
  ): Promise<ValidacaoDoPasso | RespostaDescartada> {
    const confirmado = await this.confirmarPublicacao(processoId, geracao);
    if (geracao !== this.store.geracao() || this.store.falhaDeLeitura() !== null)
      return RESPOSTA_DESCARTADA;
    return confirmado ? { valid: true } : recusado(PUBLICACAO_NAO_CONFIRMADA);
  }

  private recusada(problem: ProblemDetails): ValidacaoDoPasso {
    const semResposta = publicacaoSemRespostaConclusiva(problem);
    this.store.publicacaoNaoConfirmada.set(semResposta);
    if (ehGeoIndisponivel(problem)) return recusaDoServidor(problem, [MENSAGEM_GEO_INDISPONIVEL]);
    const titulo = tituloDaFalhaParaExibir(problem);
    if (semResposta) return recusaDoServidor(problem, [titulo]);
    this.registrarRecusaConclusiva(problem, titulo);
    return recusaDoServidor(problem, this.linhasDaRecusa(problem, titulo));
  }

  /** Uma linha por causa; o título fica sozinho quando o texto do servidor não pode ser exibido. */
  private linhasDaRecusa(problem: ProblemDetails, titulo: string): string[] {
    if (!textoDoServidorPodeSerExibido(problem)) return [titulo];
    const lugar = lugarDaCausaNaPublicacao(
      this.store.draft().cronograma,
      (tipoFaseId) => this.catalogoDeFases.fasePorId().get(tipoFaseId)?.nome,
    );
    const raiz = { doCodigo: null, motivo: () => titulo };
    return resumoDaGravacaoRecusada(problem, raiz, lugar, 'causas recebidas');
  }

  /**
   * O servidor respondeu que recusa: `errors[]` diz onde corrigir, e o checklist é relido como
   * resumo do que ele exige, sem ligar um item ao outro. Sem resposta conclusiva nada disso muda:
   * reler o checklist agora não diz se a publicação chegou a ser executada.
   */
  private registrarRecusaConclusiva(problem: ProblemDetails, titulo: string): void {
    const paraRegistro = textoDoServidorPodeSerExibido(problem)
      ? problem
      : { ...problem, errors: [], pendencias: [], obrigatoriedadesReprovadas: [] };
    this.recusasDoServidor.registrar(paraRegistro, titulo);
    void this.conferencia.atualizar();
    void this.listaDeAnexos.reler();
  }

  /**
   * Relê o detalhe e o snapshot vigente depois do `204`. A hidratação do detalhe é o que leva o
   * wizard a somente leitura, e por isso não espera pelo snapshot: o processo pode já estar
   * publicado, mesmo que a leitura do snapshot falhe.
   */
  private async confirmarPublicacao(processoId: string, geracao: number): Promise<boolean> {
    const [detalhe, snapshot] = await this.releituraDaPublicacao(processoId);
    if (geracao !== this.store.geracao()) return false;

    if (!detalhe.ok || detalhe.data.situacao.codigo === SituacaoDoProcessoSeletivoCodigo.RASCUNHO) {
      return this.semConfirmacao();
    }

    if (!this.montarProcessoPublicado(detalhe.data)) return false;
    if (!snapshot.ok) return false;

    this.snapshotConfirmado.set(snapshot.data);
    return detalhe.data.situacao.codigo === SituacaoDoProcessoSeletivoCodigo.PUBLICADO;
  }

  private montarProcessoPublicado(detalhe: ProcessoSeletivoDto): boolean {
    try {
      this.store.hidratar(detalhe);
      return true;
    } catch (erro: unknown) {
      this.erros.handleError(erro);
      encerrarLeituraComFalha(this.store, 'falhaTemporaria', PUBLICADO_SEM_LEITURA);
      return false;
    }
  }

  private releituraDaPublicacao(processoId: string) {
    return Promise.all([
      this.cadastro.obterDetalhe(processoId),
      this.cadastro.obterSnapshotVigente(processoId),
    ]);
  }

  /**
   * Sem o detalhe, ou com ele ainda em rascunho (réplica que não viu a escrita, ou falha real), não
   * há como confirmar nem descartar a publicação. A edição segue travada até uma releitura mostrar
   * um status definitivo.
   */
  private semConfirmacao(): false {
    this.store.publicacaoNaoConfirmada.set(true);
    return false;
  }

  private async atoIdDoSnapshotVigente(processoId: string): Promise<string | null> {
    const snapshot = await this.cadastro.obterSnapshotVigente(processoId);
    return snapshot.ok ? snapshot.data.atoId : null;
  }
}
