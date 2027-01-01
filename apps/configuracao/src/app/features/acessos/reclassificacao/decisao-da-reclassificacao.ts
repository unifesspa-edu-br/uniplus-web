import { ResultadoDaLiberacao } from '@uniplus/shared-data/autorizacao';
import { Injectable, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  distribuirCausas,
  separarCausas,
  type CausasDistribuidas,
  type ProblemDetails,
  textoDasCausas,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ReclassificacoesApi,
  type EtapaDaVersao,
  type ReclassificacaoDto,
  type ResultadoDaReclassificacao,
} from '@uniplus/shared-data/autorizacao';
import {
  falhaDeServidor,
  mensagemDaRecusa,
  textoDasCausasGeraisDoServidor,
} from '../falha-de-servidor';
import { ChavesPorComando } from '../versoes/chaves-por-comando';
import { CampoDoMotivo, campoDoMotivo } from '../versoes/campo-do-motivo';
import { EscritaDoPerfil } from '../versoes/escrita-do-perfil';
import { mensagemDaFalha } from './falha-da-leitura';
import { desfechoDaDecisao, type DesfechoDaDecisao } from './concessoes-da-etapa';

const RAIZ = 'uniplus.autorizacao.reclassificacao.';
const SUPERADA = `${RAIZ}superada`;
const DOCUMENTO_NAO_LIDO = `${RAIZ}documento_nao_lido`;
const CONFLITO = 409;
const SEM_CONCESSAO_MARCADA =
  'Marque ao menos uma concessão ou escolha decidir todas as pendentes da etapa.';
const SEM_ETAPA = 'Escolha a etapa que você decide.';

export type AlcanceDaDecisao = 'marcadas' | 'todas';

type CampoDaDecisao = 'concessoes' | 'motivo';

/**
 * A decisão de uma etapa sobre as concessões suspensas: as marcadas ou todas as pendentes, liberando
 * ou mantendo a suspensão com motivo. A decisão vale por inteiro ou não é gravada.
 */
@Injectable()
export class DecisaoDaReclassificacao {
  private readonly api = inject(ReclassificacoesApi);
  private readonly escrita = inject(EscritaDoPerfil);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);
  private chaves = new ChavesPorComando();
  readonly motivo = new CampoDoMotivo();
  readonly etapa = signal<EtapaDaVersao | undefined>(undefined);
  readonly alcance = signal<AlcanceDaDecisao>('marcadas');
  readonly marcadas = signal<ReadonlySet<string>>(new Set());
  readonly pedindoMotivo = signal(false);
  /** A recusa da API, junto à ação; o motivo recusado aparece no campo do diálogo. */
  readonly erro = signal<string | null>(null);
  /** A recusa das concessões da decisão, junto ao campo que as escolhe: a da tela ou a da API. */
  readonly erroDasConcessoes = signal<string | null>(null);
  /** Cresce a cada erro das concessões, para levar o foco ao grupo que as escolhe. */
  readonly pedidoDeFocoNasConcessoes = signal(0);
  /** Cresce a cada erro para o qual a ação pede o foco. */
  readonly pedidoDeFocoNoErro = signal(0);
  /** Cresce quando a decisão exige a leitura do documento, que a tela mostra em seguida. */
  readonly pedidoDeLeitura = signal(0);
  readonly superada = signal(false);
  readonly desfecho = signal<DesfechoDaDecisao | null>(null);

  /** Nada escolhido, digitado ou enviado para uma reclassificação vale para outra. */
  abandonar(): void {
    this.chaves = new ChavesPorComando();
    this.etapa.set(undefined);
    this.alcance.set('marcadas');
    this.marcadas.set(new Set());
    this.pedindoMotivo.set(false);
    this.motivo.reiniciar();
    this.erro.set(null);
    this.erroDasConcessoes.set(null);
    this.superada.set(false);
    this.desfecho.set(null);
    this.esquecerPedidosDeFoco();
  }

  /** O componente remontado atende o pedido acima de zero: o da anterior levaria o foco na nova. */
  private esquecerPedidosDeFoco(): void {
    this.pedidoDeFocoNoErro.set(0);
    this.pedidoDeFocoNasConcessoes.set(0);
    this.pedidoDeLeitura.set(0);
  }

  escolherAlcance(alcance: AlcanceDaDecisao): void {
    this.alcance.set(alcance);
    this.erroDasConcessoes.set(null);
  }

  alternar(concessaoId: string): void {
    this.erroDasConcessoes.set(null);
    this.marcadas.update((atuais) => {
      const proximas = new Set(atuais);
      if (!proximas.delete(concessaoId)) proximas.add(concessaoId);
      return proximas;
    });
  }

  escolherEtapa(etapa: EtapaDaVersao): void {
    this.etapa.set(etapa);
    this.marcadas.set(new Set());
  }

  liberar(reclassificacao: ReclassificacaoDto): Promise<void> {
    return this.enviar(reclassificacao, ResultadoDaLiberacao.LIBERADA, null);
  }

  pedirManutencao(): void {
    if (this.escrita.gravando()) return;
    if (this.semAlvo()) {
      this.recusarConcessoes(SEM_CONCESSAO_MARCADA);
      return;
    }
    this.erro.set(null);
    this.motivo.reiniciar();
    this.pedindoMotivo.set(true);
  }

  manter(reclassificacao: ReclassificacaoDto): Promise<void> {
    const motivo = this.motivo.exigir();
    return motivo === null
      ? Promise.resolve()
      : this.enviar(reclassificacao, ResultadoDaLiberacao.MANTIDA, motivo);
  }

  private enviar(
    reclassificacao: ReclassificacaoDto,
    resultado: ResultadoDaReclassificacao,
    motivo: string | null,
  ): Promise<void> {
    const etapa = this.etapa();
    if (etapa === undefined) return this.recusarSemEtapa();
    if (this.semAlvo()) {
      this.recusarConcessoes(SEM_CONCESSAO_MARCADA);
      return Promise.resolve();
    }
    return this.executar(reclassificacao, etapa, resultado, motivo);
  }

  private recusarSemEtapa(): Promise<void> {
    this.falhar(SEM_ETAPA);
    return Promise.resolve();
  }

  private executar(
    reclassificacao: ReclassificacaoDto,
    etapa: EtapaDaVersao,
    resultado: ResultadoDaReclassificacao,
    motivo: string | null,
  ): Promise<void> {
    const corpo = this.corpo(etapa, resultado, motivo);
    return this.escrita.executar(
      'decisao',
      () => this.gravar(reclassificacao, corpo),
      (mensagem) => this.falhar(mensagem),
    );
  }

  private corpo(
    etapa: EtapaDaVersao,
    resultado: ResultadoDaReclassificacao,
    motivo: string | null,
  ) {
    const todas = this.alcance() === 'todas';
    return {
      etapa,
      resultado,
      todas,
      ...(todas ? {} : { concessoes: [...this.marcadas()] }),
      ...(motivo === null ? {} : { motivo }),
    };
  }

  private semAlvo(): boolean {
    return this.alcance() === 'marcadas' && this.marcadas().size === 0;
  }

  private async gravar(
    reclassificacao: ReclassificacaoDto,
    corpo: Parameters<ReclassificacoesApi['decidir']>[1],
  ): Promise<void> {
    this.limparRecusas();
    const chaves = this.chaves;
    const { resultado } = await chaves.enviar(`decidir:${reclassificacao.id}`, corpo, (c) =>
      this.api.decidir(reclassificacao.id, corpo, c),
    );
    if (chaves !== this.chaves) return;
    if (resultado.ok) this.concluir(desfechoDaDecisao(resultado.data, reclassificacao.concessoes));
    else this.recusar(resultado.problem);
  }

  private limparRecusas(): void {
    this.erro.set(null);
    this.erroDasConcessoes.set(null);
    this.desfecho.set(null);
  }

  private concluir(desfecho: DesfechoDaDecisao): void {
    this.pedindoMotivo.set(false);
    this.marcadas.set(new Set());
    this.desfecho.set(desfecho);
    this.notificacoes.success('Decisão registrada');
    this.escrita.recarregar();
  }

  /**
   * Primeiro decide se o diálogo do motivo fecha, depois distribui as causas: as das concessões vão
   * ao campo que as escolhe; a do motivo, ao campo do diálogo enquanto ele segue aberto; as demais,
   * à área geral, junto à ação. Sem causa num campo, a recusa vai toda à ação. Com o diálogo
   * fechado, o código da recusa decide o passo seguinte, haja ou não causa em campo.
   */
  private recusar(problema: ProblemDetails): void {
    if (falhaDeServidor(problema)) {
      this.recusarFalhaDeServidor(problema);
      return;
    }
    const fecha = this.fechaODialogo(problema);
    if (fecha) this.pedindoMotivo.set(false);
    const { porCampo, gerais } = distribuirCausas(problema.errors, (campo) =>
      campoDaDecisao(campo, fecha),
    );
    this.marcarNosCampos(porCampo);
    const texto = this.textoDaAreaGeral(problema, gerais, porCampo.size > 0);
    if (fecha) this.seguirOCodigo(problema.code, texto);
    else if (texto !== null) this.falhar(texto);
  }

  /**
   * O diálogo fecha quando não está aberto, quando a reclassificação mudou desde a leitura
   * (conflito, decisão superada), quando há causa nas concessões, que ficam fora dele, ou quando
   * falta ler o documento e não há o que corrigir no motivo.
   */
  private fechaODialogo(problema: ProblemDetails): boolean {
    const causas = problema.errors ?? [];
    return (
      !this.pedindoMotivo() ||
      problema.status === CONFLITO ||
      problema.code === SUPERADA ||
      causas.some((causa) => ehDasConcessoes(causa.field)) ||
      (problema.code === DOCUMENTO_NAO_LIDO && !causas.some((c) => ehDoMotivo(c.field)))
    );
  }

  private marcarNosCampos(porCampo: CausasDistribuidas<CampoDaDecisao>['porCampo']): void {
    const dasConcessoes = porCampo.get('concessoes');
    const textoDasConcessoes = textoDasCausas(dasConcessoes);
    if (textoDasConcessoes !== null) this.recusarConcessoes(textoDasConcessoes);
    const doMotivo = porCampo.get('motivo');
    if (doMotivo !== undefined) this.motivo.marcar(doMotivo);
  }

  /**
   * Sem causa em campo, a recusa inteira; com o documento por ler e o diálogo aberto, as demais
   * causas seguidas da orientação do código, que não se perde; nos outros casos, as demais causas.
   */
  private textoDaAreaGeral(
    problema: ProblemDetails,
    gerais: ProblemDetails['errors'],
    algumaEmCampo: boolean,
  ): string | null {
    const comOrientacao = problema.code === DOCUMENTO_NAO_LIDO && this.pedindoMotivo();
    if (algumaEmCampo && !comOrientacao) return textoDasCausas(gerais);
    const errors = algumaEmCampo ? gerais : problema.errors;
    return mensagemDaRecusa(this.problemas, this.notificacoes, { ...problema, errors });
  }

  /** A decisão superada sai da tela; o documento por ler é mostrado; o resto vai à área geral. */
  private seguirOCodigo(codigo: string, texto: string | null): void {
    if (codigo === SUPERADA) this.superada.set(true);
    if (codigo === DOCUMENTO_NAO_LIDO) {
      this.erro.set(texto);
      this.pedidoDeLeitura.update((n) => n + 1);
    } else if (texto !== null) {
      this.falhar(texto);
    }
  }

  /**
   * A falha de servidor segue o tratamento de antes da distribuição das causas: com o diálogo aberto
   * e causa no motivo, marca no motivo só a primeira delas e mostra só as causas gerais; senão, vai à ação pelo código.
   * As concessões não são marcadas.
   */
  private recusarFalhaDeServidor(problema: ProblemDetails): void {
    const doMotivo = separarCausas(problema.errors).deCampo.find((c) => ehDoMotivo(c.field));
    if (this.pedindoMotivo() && doMotivo !== undefined) {
      this.motivo.marcar([doMotivo]);
      const gerais = textoDasCausasGeraisDoServidor(problema);
      if (gerais !== null) this.falhar(gerais);
      return;
    }
    this.recusarDaAcaoPeloCodigo(problema);
  }

  private recusarDaAcaoPeloCodigo(problema: ProblemDetails): void {
    const { titulo, texto } = textoDaFalha(problema);
    this.notificacoes.errorFromProblem(problema, { title: titulo });
    if (problema.code === DOCUMENTO_NAO_LIDO) {
      this.pedindoMotivo.set(false);
      this.erro.set(texto);
      this.pedidoDeLeitura.update((n) => n + 1);
      return;
    }
    if (problema.code === SUPERADA) {
      this.superada.set(true);
      this.pedindoMotivo.set(false);
    }
    this.falhar(texto);
  }

  private recusarConcessoes(mensagem: string): void {
    this.erroDasConcessoes.set(mensagem);
    this.pedidoDeFocoNasConcessoes.update((n) => n + 1);
  }

  private falhar(mensagem: string): void {
    this.erro.set(mensagem);
    this.pedidoDeFocoNoErro.update((n) => n + 1);
  }
}

/**
 * O campo da decisão que a causa aponta, inclusive cada concessão da lista (`concessoes[0]`); com o
 * diálogo fechado, o motivo não tem campo na tela.
 */
function campoDaDecisao(campo: string, dialogoFechado: boolean): CampoDaDecisao | null {
  if (ehDasConcessoes(campo)) return 'concessoes';
  return dialogoFechado ? null : campoDoMotivo(campo);
}

function ehDoMotivo(campo: string | undefined): boolean {
  return campo !== undefined && campoDoMotivo(campo) !== null;
}

function ehDasConcessoes(campo: string | undefined): boolean {
  const raiz = campo?.toLowerCase() ?? '';
  return raiz === 'concessoes' || raiz.startsWith('concessoes[');
}

function textoDaFalha(problema: ProblemDetails): { titulo: string; texto: string } {
  const { title } = mensagemDaFalha(problema);
  const causa = textoDasCausasGeraisDoServidor(problema);
  return { titulo: title, texto: causa ?? title };
}
