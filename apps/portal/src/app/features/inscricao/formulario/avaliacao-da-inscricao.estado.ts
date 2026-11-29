import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, map, switchMap } from 'rxjs';
import {
  type ApiResult,
  type ProblemDetails,
  ProblemI18nService,
  textoDasCausasOuTitulo,
} from '@uniplus/shared-core/http';
import type {
  AvaliacaoDaInscricaoDto,
  AvaliacaoDaInscricaoRequest,
} from '@uniplus/shared-data/selecao';
import type {
  AvaliacaoNaTela,
  DependenciasDaAvaliacao,
  DocumentosAvaliados,
  ModalidadesAvaliadas,
  SimulacaoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
import { apresentarDocumentos } from './documentos-da-avaliacao';

/** O tempo sem nova mudança antes de consultar: quem digita não dispara uma consulta por tecla. */
export const ESPERA_DA_CONSULTA_MS = 400;

const FORA_DO_PERIODO = 'uniplus.selecao.inscricao.fora_do_periodo';
const FALHA_GENERICA = 'Não foi possível atualizar agora.';

interface Consulta {
  readonly revisao: number;
  readonly corpo: AvaliacaoDaInscricaoRequest;
}

/** O que a inscrição já traz para a avaliação começar sem consultar. */
export interface InicioDaAvaliacao {
  readonly processoId: string;
  readonly avaliacao: AvaliacaoDaInscricaoDto;
  readonly dependencias: DependenciasDaAvaliacao | null | undefined;
  readonly simulacao: SimulacaoDoFormulario;
  readonly oferta: string | null;
  readonly segundaOferta: string | null;
}

/**
 * O que a API calcula das respostas da inscrição (ADR-0143), compartilhado pelos blocos que o mostram.
 * Consulta só quando muda uma resposta de que a avaliação depende, e guarda a revisão dessas respostas:
 * uma avaliação calculada sobre respostas que já mudaram nunca sobrescreve a mais nova.
 */
@Injectable()
export class AvaliacaoDaInscricaoEstado {
  private readonly servico = inject(InscricaoDoCandidatoService);
  private readonly problemas = inject(ProblemI18nService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly modalidades = signal<ModalidadesAvaliadas | null>(null);
  private readonly modalidadesSegundaOpcao = signal<ModalidadesAvaliadas | null>(null);
  private readonly documentos = signal<DocumentosAvaliados | null>(null);
  private readonly calculando = signal(false);
  private readonly erro = signal<string | null>(null);
  private readonly consultasConcluidas = signal(0);
  /**
   * Quantas consultas já terminaram, com resultado ou com erro. Quem acompanha a verificação dos arquivos
   * reage a ela: a avaliação não muda quando a consulta falha, e a próxima ainda precisa ser agendada.
   */
  readonly respondidas = this.consultasConcluidas.asReadonly();

  /** O estado que os blocos mostram; nulo antes da primeira avaliação. */
  readonly naTela = computed<AvaliacaoNaTela | null>(() => {
    const modalidades = this.modalidades();
    const modalidadesSegundaOpcao = this.modalidadesSegundaOpcao();
    const documentos = this.documentos();
    const vazia = modalidades === null && documentos === null;
    if (vazia && !this.calculando() && this.erro() === null) return null;
    return {
      modalidades,
      modalidadesSegundaOpcao,
      documentos,
      calculando: this.calculando(),
      erro: this.erro(),
    };
  });

  private processoId = '';
  private dependencias: DependenciasDaAvaliacao | null = null;
  private impressao: string | null = null;
  private oferta: string | null = null;
  private segundaOferta: string | null = null;
  private ultimoCorpo: AvaliacaoDaInscricaoRequest | null = null;
  private revisaoAtual = 0;
  private readonly consultas = new Subject<Consulta>();

  constructor() {
    this.consultas
      .pipe(
        debounceTime(ESPERA_DA_CONSULTA_MS),
        switchMap((consulta) =>
          this.servico
            .avaliar(this.processoId, consulta.corpo)
            .pipe(map((resultado) => ({ consulta, resultado }))),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ consulta, resultado }) => this.adotarAResposta(consulta, resultado));
  }

  /** Parte da avaliação que veio com a inscrição, sem consultar. */
  iniciar(inicio: InicioDaAvaliacao): void {
    const { processoId, avaliacao, dependencias, simulacao, oferta, segundaOferta } = inicio;
    this.processoId = processoId;
    this.oferta = oferta;
    this.segundaOferta = segundaOferta;
    this.dependencias = dependencias ?? null;
    this.impressao = impressaoDasDependencias(simulacao, this.dependencias);
    this.ultimoCorpo = null;
    this.revisaoAtual++;
    this.calculando.set(false);
    this.aplicar(avaliacao);
  }

  /**
   * As respostas mudaram. Só consulta se mudou uma de que a avaliação depende; o corpo é montado só
   * nesse caso.
   */
  respostasMudaram(
    simulacao: SimulacaoDoFormulario,
    corpo: () => AvaliacaoDaInscricaoRequest,
  ): void {
    if (this.dependencias === null) return;
    const impressao = impressaoDasDependencias(simulacao, this.dependencias);
    if (impressao === this.impressao) return;
    this.impressao = impressao;
    this.revisaoAtual++;
    this.consultar(corpo());
  }

  /**
   * O candidato trocou a 1ª ou a 2ª opção de curso na tela, sem gravar. Cada oferta tem as próprias
   * modalidades e documentos, então a avaliação mostrada deixa de valer e a consulta sai com as ofertas
   * novas — mesmo que nenhuma resposta tenha mudado. O corpo é montado só quando uma oferta de fato mudou.
   */
  ofertaMudou(
    oferta: string | null,
    segundaOferta: string | null,
    corpo: () => AvaliacaoDaInscricaoRequest,
  ): void {
    if (oferta === this.oferta && segundaOferta === this.segundaOferta) return;
    this.descartarModalidadesQueNaoValem(oferta, segundaOferta);
    this.oferta = oferta;
    this.segundaOferta = segundaOferta;
    this.revisaoAtual++;
    this.consultar(corpo());
  }

  /** A revisão das respostas agora — quem grava a guarda para aplicar a avaliação que voltar. */
  revisao(): number {
    return this.revisaoAtual;
  }

  /**
   * A avaliação que voltou do salvar ou da releitura. Vale só se nenhuma resposta de que ela depende
   * mudou desde que o pedido saiu: senão ela descreve respostas que o candidato já trocou.
   */
  aplicarDaGravacao(avaliacao: AvaliacaoDaInscricaoDto, revisaoNoPedido: number): void {
    if (revisaoNoPedido !== this.revisaoAtual) return;
    this.calculando.set(false);
    this.aplicar(avaliacao);
  }

  tentarDeNovo(): void {
    if (this.ultimoCorpo !== null) this.consultar(this.ultimoCorpo);
  }

  /**
   * Consulta de novo com as respostas da tela: o que mudou foi o que o candidato enviou ou removeu, e a
   * situação de cada documento vem da avaliação. Vale sobre a que está à vista, mesmo a inicial.
   */
  reavaliar(corpo: () => AvaliacaoDaInscricaoRequest): void {
    this.revisaoAtual++;
    this.consultar(corpo());
  }

  private consultar(corpo: AvaliacaoDaInscricaoRequest): void {
    this.ultimoCorpo = corpo;
    this.erro.set(null);
    this.calculando.set(true);
    this.consultas.next({ revisao: this.revisaoAtual, corpo });
  }

  /** A resposta de uma consulta vale só se nenhuma resposta de que ela depende mudou desde que saiu. */
  private adotarAResposta(consulta: Consulta, resultado: ApiResult<AvaliacaoDaInscricaoDto>): void {
    if (consulta.revisao !== this.revisaoAtual) return;
    this.calculando.set(false);
    this.consultasConcluidas.update((n) => n + 1);
    if (resultado.ok) this.aplicar(resultado.data);
    else this.erro.set(this.mensagemDaFalha(resultado.problem));
  }

  /**
   * As causas que a API deu; sem elas, o título da recusa (4xx), e o do período fechado tem
   * orientação própria na tradução do problema. Fora da recusa (5xx e rede), só o período fechado
   * mostra o título; o resto, e a recusa sem título, fica com o texto genérico.
   */
  private mensagemDaFalha(problem: ProblemDetails): string {
    if (!ehRecusaDaApi(problem)) {
      return problem.code === FORA_DO_PERIODO
        ? this.problemas.resolve(problem).title
        : FALHA_GENERICA;
    }
    return textoDasCausasOuTitulo(problem, this.problemas.resolve(problem).title || FALHA_GENERICA);
  }

  // As modalidades de uma opção cujo curso mudou não valem para o curso novo, e com duas opções elas
  // estão sob o título do curso: não ficam à vista enquanto a nova avaliação não chega.
  private descartarModalidadesQueNaoValem(
    oferta: string | null,
    segundaOferta: string | null,
  ): void {
    if (segundaOferta !== this.segundaOferta) this.modalidadesSegundaOpcao.set(null);
    const primeiraMudou = oferta !== this.oferta;
    if (primeiraMudou && (segundaOferta !== null || this.segundaOferta !== null)) {
      this.modalidades.set(null);
    }
  }

  private aplicar(avaliacao: AvaliacaoDaInscricaoDto): void {
    this.erro.set(null);
    this.modalidades.set({
      ...avaliacao.modalidades,
      situacao: avaliacao.modalidades.situacao?.codigo ?? null,
    });
    const segunda = avaliacao.modalidadesSegundaOpcao;
    this.modalidadesSegundaOpcao.set(
      segunda ? { ...segunda, situacao: segunda.situacao?.codigo ?? null } : null,
    );
    this.documentos.set(apresentarDocumentos(avaliacao.documentos));
  }
}

/**
 * As respostas de que a avaliação depende, numa forma comparável: os fatos, os subitens das ocorrências
 * (`GRUPO.FATO`) e as ocorrências de cada grupo. Duas simulações com a mesma impressão dão a mesma
 * avaliação.
 */
export function impressaoDasDependencias(
  simulacao: SimulacaoDoFormulario,
  dependencias: DependenciasDaAvaliacao | null,
): string | null {
  if (dependencias === null) return null;
  const grupos = simulacao.grupos ?? {};
  const fatos = dependencias.fatos.map((fato) => [fato, respostaDoFato(simulacao, fato)]);
  const ocorrencias = dependencias.grupos.map((grupo) => [
    grupo,
    (grupos[grupo] ?? []).map((o) => o.id),
  ]);
  return JSON.stringify([fatos, ocorrencias]);
}

/** A resposta de um fato direto, ou as respostas do subitem (`GRUPO.FATO`) em cada ocorrência do grupo. */
function respostaDoFato(simulacao: SimulacaoDoFormulario, fato: string): unknown {
  const [grupo, subitem] = fato.split('.');
  if (subitem === undefined) return (simulacao.respostas ?? {})[fato] ?? null;
  return ((simulacao.grupos ?? {})[grupo] ?? []).map((o) => [o.id, o.respostas?.[subitem] ?? null]);
}

/** A recusa da API (4xx), que explica o motivo; a falha do servidor e a de rede não explicam. */
function ehRecusaDaApi(problem: ProblemDetails): boolean {
  return problem.status >= 400 && problem.status < 500;
}
