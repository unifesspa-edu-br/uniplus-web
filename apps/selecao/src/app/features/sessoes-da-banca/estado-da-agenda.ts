import {
  Injectable,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import {
  ListaPorCursor,
  ProblemI18nService,
  STATUS_HTTP,
  useApiResource,
  type ProblemDetails,
  textoDaFalhaDaLeitura,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  convocacoesSemSessaoRequest,
  resumoDasSessoesDaBancaRequest,
  sessoesDaBancaRequest,
  type BancaComSessoesDto,
  type ConvocacaoSemSessaoDto,
  type LocalDaBancaDeAvaliacao,
  type ResumoDasSessoesDaBancaDto,
  type SessaoAgendadaDto,
} from '@uniplus/shared-data/selecao';

import { bancaComSessoes } from '../../acesso/capacidades-na-banca';
import {
  CapacidadesNaBancaDoProcesso,
  type LeituraDeCapacidades,
} from '../../acesso/capacidades-na-banca.service';
import { ehImpedimentoPorInscricao, ehRecusaDeAcesso } from '../../acesso/recusa-de-acesso';
import { localDaRota } from '../analise-documental/local-da-rota';
import { linhaDaSessao } from './linha-da-sessao';

/** `nao-encontrada` cobre a banca inexistente e a sem acesso: a API responde o mesmo às duas. */
export type AcessoAAgenda =
  | 'verificando'
  | 'permitido'
  | 'nao-encontrada'
  | 'sem-permissao'
  | 'inscrito'
  | 'indisponivel';

interface Designacao {
  readonly acesso: AcessoAAgenda;
  readonly banca: BancaComSessoesDto | null;
}

const VERIFICANDO: Designacao = { acesso: 'verificando', banca: null };
function acessoRecusado(problema: ProblemDetails): AcessoAAgenda {
  if (problema.status === STATUS_HTTP.NAO_ENCONTRADO) return 'nao-encontrada';
  return ehImpedimentoPorInscricao(problema) ? 'inscrito' : 'sem-permissao';
}

function designacaoDaLeitura(
  leitura: LeituraDeCapacidades,
  local: LocalDaBancaDeAvaliacao,
): Designacao {
  if (leitura.estado !== 'lida') {
    const acesso = leitura.estado === 'indisponivel' ? 'indisponivel' : 'sem-permissao';
    return { acesso, banca: null };
  }
  const banca = bancaComSessoes(leitura.capacidades, local);
  return { acesso: banca ? 'permitido' : 'nao-encontrada', banca };
}

/** A agenda da banca do endereço, com a chamada escolhida em `?chamada=`. */
@Injectable()
export class EstadoDaAgenda {
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly rota = inject(ActivatedRoute);
  private readonly parametros = toSignal(this.rota.paramMap, { requireSync: true });
  private readonly consulta = toSignal(this.rota.queryParamMap, { requireSync: true });
  private geracao = 0;
  readonly local = computed(() => localDaRota(this.parametros()));
  readonly chamadaId = computed(() => this.consulta().get('chamada'));
  /** Volta a verificar assim que a banca muda, antes de qualquer pedido à nova. */
  private readonly designacao = linkedSignal<LocalDaBancaDeAvaliacao, Designacao>({
    source: this.local,
    computation: () => VERIFICANDO,
  });
  /** As bancas que uma recusa mostrou encerradas: o encerramento não se desfaz. */
  private readonly encerradasNaRecusa = signal<ReadonlySet<string>>(new Set());
  readonly banca = computed(() => this.bancaDesignada());
  private readonly localPermitido = computed(() =>
    this.designacao().acesso === 'permitido' ? this.local() : null,
  );
  /** O que está em vista: a banca, já confirmada, e a chamada. */
  readonly escopo = computed(() => this.escopoDaLista());
  readonly lista = new ListaPorCursor<SessaoAgendadaDto>({
    escopo: this.escopo,
    pedido: (pagina) => {
      const local = this.localPermitido();
      return local
        ? sessoesDaBancaRequest(this.basePath, local, this.chamadaId(), pagina)
        : undefined;
    },
  });
  /** Só quem agenda lê as pessoas que ainda não têm sessão. */
  readonly semSessao = new ListaPorCursor<ConvocacaoSemSessaoDto>({
    escopo: computed(() => (this.banca()?.podeAgendar ? this.escopo() : null)),
    pedido: (pagina) => {
      const local = this.localPermitido();
      return local
        ? convocacoesSemSessaoRequest(this.basePath, local, this.chamadaId(), pagina)
        : undefined;
    },
  });
  private readonly leituraDoResumo = useApiResource<ResumoDasSessoesDaBancaDto>(() => {
    const local = this.localPermitido();
    return local ? resumoDasSessoesDaBancaRequest(this.basePath, local) : undefined;
  });
  readonly resumo = this.leituraDoResumo.data;
  readonly carregandoResumo = this.leituraDoResumo.isLoading;
  readonly falhaDoResumo = computed(() => this.mensagemDaFalhaDoResumo());
  readonly linhas = computed(() => {
    const chamadas = this.resumo()?.chamadas ?? [];
    return this.lista.itens().map((sessao) => linhaDaSessao(sessao, chamadas));
  });
  readonly chamadasEmVista = computed(() => {
    const chamadas = this.resumo()?.chamadas ?? [];
    const escolhida = this.chamadaId();
    return chamadas.filter((chamada) => escolhida === null || chamada.id === escolhida);
  });
  /** A recusa de qualquer leitura vale sobre a designação: os dados saem da tela. */
  readonly acesso = computed<AcessoAAgenda>(() => {
    const problemas = [
      this.lista.problem(),
      this.semSessao.problem(),
      this.leituraDoResumo.problem(),
    ];
    const recusa = problemas.find(ehRecusaDeAcesso);
    return recusa ? acessoRecusado(recusa) : this.designacao().acesso;
  });

  constructor() {
    effect(() => {
      const local = this.local();
      untracked(() => void this.lerDesignacao(local));
    });
  }

  /** Depois de uma gravação ou de uma recusa que mostrou a tela desatualizada. */
  reler(): void {
    this.lista.reler();
    this.semSessao.reler();
  }

  tentarDeNovo(): void {
    void this.lerDesignacao(this.local());
  }

  /** A API recusou pelo encerramento: a tela passa a só consulta sem esperar outra leitura. */
  encerrar(): void {
    const id = this.banca()?.bancaId;
    if (id) this.encerradasNaRecusa.update((ids) => new Set(ids).add(id));
  }

  recarregarResumo(): boolean {
    return this.leituraDoResumo.reload();
  }

  /** Depois de uma recusa: a leitura em curso pode ter partido antes dela e não serve. */
  relerResumo(): void {
    this.leituraDoResumo.reler();
  }

  private bancaDesignada(): BancaComSessoesDto | null {
    const { banca } = this.designacao();
    if (!banca || !this.encerradasNaRecusa().has(banca.bancaId)) return banca;
    return { ...banca, podeAgendar: false, encerrada: true };
  }

  private escopoDaLista(): string | null {
    const local = this.localPermitido();
    return local ? JSON.stringify([local, this.chamadaId()]) : null;
  }

  private mensagemDaFalhaDoResumo(): string | null {
    const problema = this.leituraDoResumo.problem();
    if (problema && ehRecusaDeAcesso(problema)) return null;
    return textoDaFalhaDaLeitura(this.leituraDoResumo, this.problemI18n);
  }

  private async lerDesignacao(local: LocalDaBancaDeAvaliacao): Promise<void> {
    const geracao = ++this.geracao;
    this.designacao.set(VERIFICANDO);
    const leitura = await this.capacidades.ler(local.processoId, true);
    if (geracao === this.geracao) this.designacao.set(designacaoDaLeitura(leitura, local));
  }
}
