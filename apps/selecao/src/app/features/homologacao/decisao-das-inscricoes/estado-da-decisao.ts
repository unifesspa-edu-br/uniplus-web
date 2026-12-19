import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { useApiResource, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SugestaoNaApuracaoCodigo,
  SituacaoDoParecerNaApuracaoCodigo,
  apuracaoDaHomologacaoRequest,
  type FiltroDaApuracao,
  type ItemDaApuracaoDto,
  type LocalDaDecisao,
} from '@uniplus/shared-data/selecao';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import {
  podeDecidirAHomologacao,
  type CapacidadesNaBanca,
} from '../../../acesso/capacidades-na-banca';
import { ListaDeInscricoesPorCursor } from '../../inscricoes/lista-de-inscricoes-por-cursor';
import { FILTRO_PADRAO_DAS_DECISOES } from './filtro-das-decisoes';
import { linhaDaDecisao } from './linha-da-decisao';
import { idsParaDeferirNaPagina } from './pedido-de-deferimento';
import { type EscopoDoDeferimento } from './deferimento-em-conjunto';

type Acesso = 'verificando' | 'permitido' | 'negado' | 'indisponivel';
type EscopoPagina = Extract<EscopoDoDeferimento, { tipo: 'pagina' }>;
type EscopoFiltro = Extract<EscopoDoDeferimento, { tipo: 'filtro' }>;
const CODIGO_CONFIGURACAO = 'uniplus.selecao.ato_da_banca.configuracao_mudou';

function numeroRecusado(problema: ProblemDetails): boolean {
  return (
    problema.status === 422 &&
    !!problema.errors?.some(
      (erro) =>
        erro.field === 'numeroDaInscricao' &&
        (problema.code.startsWith('uniplus.validacao') ||
          erro.code.startsWith('uniplus.validacao')),
    )
  );
}

@Injectable()
export class EstadoDaDecisao {
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly local = signal<LocalDaDecisao | null>(null);
  private geracao = 0;
  readonly acesso = signal<Acesso>('verificando');
  readonly nomeDaBanca = signal<string | null>(null);
  readonly importarRetornoDoInep = signal(false);
  readonly filtro = signal<FiltroDaApuracao>(FILTRO_PADRAO_DAS_DECISOES);
  readonly erroDoNumero = signal<string | null>(null);
  readonly configuracaoMudou = signal(false);
  private readonly publicacaoDescoberta = signal(false);
  private respostaAntesDaConsulta: ReturnType<typeof this.lista.resposta>;
  private aguardandoConsulta = false;
  private readonly escopo = computed(() => {
    const local = this.local();
    return this.acesso() === 'permitido' && local ? JSON.stringify([local, this.filtro()]) : null;
  });
  readonly lista = new ListaDeInscricoesPorCursor<ItemDaApuracaoDto>({
    escopo: this.escopo,
    pedido: (pagina) => {
      const local = this.local();
      return local
        ? apuracaoDaHomologacaoRequest(this.basePath, local, this.filtro(), pagina)
        : undefined;
    },
  });
  readonly linhas = computed(() => this.lista.inscricoes().map(linhaDaDecisao));
  readonly resultadoPublicado = computed(
    () => this.publicacaoDescoberta() || this.lista.resultadoPublicado(),
  );
  readonly total = this.lista.total;
  private readonly contagem = useApiResource<readonly ItemDaApuracaoDto[]>(() => {
    const local = this.local();
    if (
      this.acesso() !== 'permitido' ||
      !local ||
      this.filtro().sugestao === SugestaoNaApuracaoCodigo.SEM_SUGESTAO
    )
      return undefined;
    return apuracaoDaHomologacaoRequest(
      this.basePath,
      local,
      {
        sugestao: SugestaoNaApuracaoCodigo.SEM_SUGESTAO,
        situacaoDoParecer: null,
        numeroDaInscricao: null,
      },
      { limit: 1 },
    );
  });
  readonly quantidadeSemSugestao = computed(() => {
    if (this.filtro().sugestao === SugestaoNaApuracaoCodigo.SEM_SUGESTAO) return this.total();
    const resultado = this.contagem.value();
    if (!resultado?.ok) return null;
    const valor = resultado.headers?.get('X-Total-Count');
    if (!valor || !/^\d+$/.test(valor)) return null;
    const quantidade = Number(valor);
    return Number.isSafeInteger(quantidade) ? quantidade : null;
  });
  readonly temApuracaoNaoConcluida = computed(
    () =>
      (this.quantidadeSemSugestao() ?? 0) > 0 ||
      this.linhas().some((linha) => linha.situacaoDaSugestao === 'sem-sugestao'),
  );
  readonly quantidadeParaDeferirNaPagina = computed(
    () => idsParaDeferirNaPagina(this.linhas()).length,
  );
  readonly filtroPermiteTodas = computed(
    () =>
      this.filtro().sugestao === SugestaoNaApuracaoCodigo.DEFERIR &&
      this.filtro().situacaoDoParecer === SituacaoDoParecerNaApuracaoCodigo.SEM_PARECER,
  );
  readonly podeAgir = computed(
    () => this.acesso() === 'permitido' && !this.configuracaoMudou() && !this.resultadoPublicado(),
  );

  constructor() {
    effect(() => {
      const problema = this.lista.problem();
      if (problema) untracked(() => this.tratarProblema(problema));
    });
    effect(() => {
      const resposta = this.lista.resposta();
      if (this.aguardandoConsulta && resposta && resposta !== this.respostaAntesDaConsulta) {
        this.aguardandoConsulta = false;
        if (resposta.ok && resposta.headers?.get('X-Resultado-Publicado') === 'false')
          this.publicacaoDescoberta.set(false);
      }
    });
  }

  iniciar(local: LocalDaDecisao): void {
    this.publicacaoDescoberta.set(false);
    this.local.set(local);
    void this.lerCapacidades(local);
  }

  private async lerCapacidades(local: LocalDaDecisao): Promise<void> {
    const geracao = ++this.geracao;
    this.acesso.set('verificando');
    this.nomeDaBanca.set(null);
    this.importarRetornoDoInep.set(false);
    const leitura = await this.capacidades.ler(local.processoId, true);
    if (geracao !== this.geracao) return;
    if (leitura.estado !== 'lida') {
      this.acesso.set(leitura.estado === 'indisponivel' ? 'indisponivel' : 'negado');
      return;
    }
    this.aplicarCapacidades(local, leitura.capacidades);
  }

  private aplicarCapacidades(local: LocalDaDecisao, capacidades: CapacidadesNaBanca): void {
    const banca = capacidades.bancasDeHomologacao.find(
      (item) => item.faseId === local.faseId && item.bancaId === local.bancaId,
    );
    this.nomeDaBanca.set(banca?.nome ?? null);
    this.importarRetornoDoInep.set(capacidades.importarRetornoDoInep);
    this.acesso.set(banca && podeDecidirAHomologacao(capacidades) ? 'permitido' : 'negado');
  }

  private tratarProblema(problema: ProblemDetails): void {
    if (problema.status === 403 || problema.status === 404) this.acesso.set('negado');
    if (numeroRecusado(problema)) this.erroDoNumero.set('Confira o número de inscrição informado.');
    if (problema.status === 409 && problema.code === CODIGO_CONFIGURACAO)
      this.configuracaoMudou.set(true);
  }

  aplicarFiltro(filtro: FiltroDaApuracao): void {
    this.registrarConsulta();
    this.erroDoNumero.set(null);
    this.filtro.set(filtro);
    this.lista.recomecar();
  }

  tentarDeNovo(): void {
    const local = this.local();
    if (local) void this.lerCapacidades(local);
  }

  atualizar(): void {
    this.registrarConsulta();
    this.configuracaoMudou.set(false);
    this.lista.recomecar();
    this.contagem.reload();
    this.tentarDeNovo();
  }

  reler(): void {
    this.lista.tentarNovamente();
    this.contagem.reload();
  }

  descobrirPublicacao(): void {
    this.publicacaoDescoberta.set(true);
    this.aguardandoConsulta = false;
    this.reler();
  }

  private registrarConsulta(): void {
    this.respostaAntesDaConsulta = this.lista.resposta();
    this.aguardandoConsulta = true;
  }

  escopoDaPagina(): EscopoPagina {
    const linhas = this.linhas();
    return {
      tipo: 'pagina',
      ids: idsParaDeferirNaPagina(linhas),
      numeroPorId: Object.fromEntries(
        linhas.map(({ inscricao }) => [inscricao.id, inscricao.numero]),
      ),
    };
  }

  escopoDoFiltro(): EscopoFiltro {
    return { tipo: 'filtro', filtro: this.filtro(), quantidade: this.total() ?? 0 };
  }
}
