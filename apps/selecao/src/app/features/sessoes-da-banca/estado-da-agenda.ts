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
  resumoDasSessoesDaBancaRequest,
  sessoesDaBancaRequest,
  type BancaComSessoesDto,
  type LocalDaBancaDeAvaliacao,
  type ResumoDasSessoesDaBancaDto,
  type SessaoAgendadaDto,
} from '@uniplus/shared-data/selecao';

import { bancaComSessoes } from '../../acesso/capacidades-na-banca';
import {
  CapacidadesNaBancaDoProcesso,
  type LeituraDeCapacidades,
} from '../../acesso/capacidades-na-banca.service';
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
const CODIGO_DE_INSCRITO = 'uniplus.auth.impedido_por_inscricao_no_processo';

function ehRecusaDeAcesso(problema: ProblemDetails | null): problema is ProblemDetails {
  return (
    problema?.status === STATUS_HTTP.SEM_PERMISSAO ||
    problema?.status === STATUS_HTTP.NAO_ENCONTRADO
  );
}

function acessoRecusado({ status, code }: ProblemDetails): AcessoAAgenda {
  if (status === STATUS_HTTP.NAO_ENCONTRADO) return 'nao-encontrada';
  return code === CODIGO_DE_INSCRITO ? 'inscrito' : 'sem-permissao';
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
  readonly banca = computed(() => this.designacao().banca);
  private readonly localPermitido = computed(() =>
    this.designacao().acesso === 'permitido' ? this.local() : null,
  );
  readonly lista = new ListaPorCursor<SessaoAgendadaDto>({
    escopo: computed(() => this.escopoDaLista()),
    pedido: (pagina) => {
      const local = this.localPermitido();
      return local
        ? sessoesDaBancaRequest(this.basePath, local, this.chamadaId(), pagina)
        : undefined;
    },
  });
  private readonly releiturasDoResumo = signal(0);
  private readonly leituraDoResumo = useApiResource<ResumoDasSessoesDaBancaDto>(() => {
    this.releiturasDoResumo();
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
    const recusa = [this.lista.problem(), this.leituraDoResumo.problem()].find(ehRecusaDeAcesso);
    return recusa ? acessoRecusado(recusa) : this.designacao().acesso;
  });

  constructor() {
    effect(() => {
      const local = this.local();
      untracked(() => void this.lerDesignacao(local));
    });
  }

  tentarDeNovo(): void {
    void this.lerDesignacao(this.local());
  }

  recarregarResumo(): boolean {
    return this.leituraDoResumo.reload();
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
