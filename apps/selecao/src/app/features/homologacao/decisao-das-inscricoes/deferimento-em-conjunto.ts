import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { coletarPaginas, type ApiResult, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  ResultadoDaDecisaoDaHomologacaoCodigo,
  SugestaoNaApuracaoCodigo,
  SituacaoDoParecerNaApuracaoCodigo,
  DecisoesDaHomologacaoApi,
  IdentificadoresDaApuracaoApi,
  type FiltroDaApuracao,
  type IdentificadorDaInscricaoDto,
  type LocalDaDecisao,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom, tap } from 'rxjs';
import { EnvioDoComando } from '../../../envio-de-comando/envio-do-comando';
import { blocosDoPedido, textoDoProgresso } from './pedido-de-deferimento';
import { mudouConfiguracao, recusasPorPosicao } from './recusas-da-decisao';

export type EscopoDoDeferimento =
  | {
      tipo: 'pagina';
      ids: readonly string[];
      numeroPorId?: Readonly<Record<string, string | null>>;
    }
  | { tipo: 'filtro'; filtro: FiltroDaApuracao; quantidade: number };

type Etapa =
  | 'ocioso'
  | 'lendo'
  | 'enviando'
  | 'concluido'
  | 'interrompido'
  | 'contagem-mudou'
  | 'falha-na-leitura';
class ResultadoPublicado extends Error {}
function verificarPublicacao(resultado: ApiResult<readonly IdentificadorDaInscricaoDto[]>): void {
  if (resultado.ok && resultado.headers.get('X-Resultado-Publicado') === 'true')
    throw new ResultadoPublicado();
}
interface InscricaoRecusada {
  inscricaoId: string;
  numero: string | null;
  mensagens: readonly string[];
}

@Injectable()
export class DeferimentoEmConjunto {
  private descartes = 0;
  private readonly decisoes = inject(DecisoesDaHomologacaoApi);
  private readonly identificadores = inject(IdentificadoresDaApuracaoApi);
  private readonly envio = new EnvioDoComando();
  private local!: LocalDaDecisao;
  private motivoId = '';
  private blocos: string[][] = [];
  private numeros: Readonly<Record<string, string | null>> = {};
  private indice = 0;
  readonly deveParar = signal(false);
  readonly etapa = signal<Etapa>('ocioso');
  readonly feitas = signal(0);
  readonly total = signal(0);
  readonly novaQuantidade = signal<number | null>(null);
  readonly resultadoPublicado = signal(false);
  readonly recusa = this.envio.recusa;
  readonly incerta = this.envio.incerta;
  readonly inscricoesRecusadas = signal<readonly InscricaoRecusada[]>([]);
  readonly progresso = computed(() => textoDoProgresso(this.feitas(), this.total()));
  readonly textoDaFalhaNaLeitura =
    'Não foi possível ler as inscrições do filtro. Atualize a lista e tente de novo.';

  constructor() {
    inject(DestroyRef).onDestroy(() => this.descartar());
  }

  async executar(
    local: LocalDaDecisao,
    motivoId: string,
    escopo: EscopoDoDeferimento,
  ): Promise<void> {
    if (this.etapa() !== 'ocioso') return;
    const marca = this.descartes;
    this.local = local;
    this.motivoId = motivoId;
    const ids = escopo.tipo === 'pagina' ? this.prepararPagina(escopo) : await this.ler(escopo);
    if (ids === null || marca !== this.descartes) return;
    this.blocos = blocosDoPedido(ids);
    this.total.set(ids.length);
    await this.enviarRestantes();
  }

  async repetir(): Promise<void> {
    if (this.etapa() !== 'interrompido' || this.blocos.length === 0) return;
    this.deveParar.set(false);
    await this.enviarRestantes();
  }

  parar(): void {
    if (this.etapa() === 'enviando') this.deveParar.set(true);
  }

  recomecar(): void {
    if (this.etapa() === 'enviando' || this.etapa() === 'lendo' || this.incerta()) return;
    this.limpar();
  }

  descartar(): void {
    this.descartes++;
    this.limpar();
  }

  private limpar(): void {
    this.envio.recomecar();
    this.blocos = [];
    this.numeros = {};
    this.indice = 0;
    this.deveParar.set(false);
    this.feitas.set(0);
    this.total.set(0);
    this.novaQuantidade.set(null);
    this.resultadoPublicado.set(false);
    this.inscricoesRecusadas.set([]);
    this.etapa.set('ocioso');
  }

  private prepararPagina(
    escopo: Extract<EscopoDoDeferimento, { tipo: 'pagina' }>,
  ): readonly string[] {
    this.numeros = escopo.numeroPorId ?? {};
    return [...escopo.ids];
  }

  private async ler(
    escopo: Extract<EscopoDoDeferimento, { tipo: 'filtro' }>,
  ): Promise<readonly string[] | null> {
    const marca = this.descartes;
    this.etapa.set('lendo');
    try {
      const resultado = await this.lerIdentificadores(escopo.filtro, marca);
      if (marca !== this.descartes) return null;
      if (!resultado.ok) return this.falhaDaLeitura(resultado.problem);
      return this.prepararResultado(resultado.data, escopo.quantidade);
    } catch (erro) {
      return marca === this.descartes ? this.tratarErroDaLeitura(erro) : null;
    }
  }

  private tratarErroDaLeitura(erro: unknown): null {
    if (erro instanceof ResultadoPublicado) this.resultadoPublicado.set(true);
    this.etapa.set('falha-na-leitura');
    return null;
  }

  private verificarResposta(
    resultado: ApiResult<readonly IdentificadorDaInscricaoDto[]>,
    marca: number,
  ): void {
    if (marca !== this.descartes) throw new Error('Leitura interrompida');
    verificarPublicacao(resultado);
  }

  private prepararResultado(
    dados: readonly { inscricaoId: string; numeroInscricao?: string | null }[],
    quantidade: number,
  ): readonly string[] | null {
    this.numeros = Object.fromEntries(dados.map((i) => [i.inscricaoId, i.numeroInscricao ?? null]));
    if (dados.length !== quantidade) return this.contagemMudou(dados.length);
    return dados.map((i) => i.inscricaoId);
  }

  private lerIdentificadores(filtro: FiltroDaApuracao, marca: number) {
    const filtroDeferivel: FiltroDaApuracao = {
      ...filtro,
      sugestao: SugestaoNaApuracaoCodigo.DEFERIR,
      situacaoDoParecer: SituacaoDoParecerNaApuracaoCodigo.SEM_PARECER,
    };
    return firstValueFrom(
      coletarPaginas((cursor) =>
        this.identificadores
          .listar(this.local, filtroDeferivel, cursor)
          .pipe(tap((resultado) => this.verificarResposta(resultado, marca))),
      ),
    );
  }

  private falhaDaLeitura(problema: ProblemDetails): null {
    if (
      [400, 409, 410].includes(problema.status) &&
      (['uniplus.paginacao.cursor_invalido', 'uniplus.paginacao.cursor_expirado'].includes(
        problema.code,
      ) ||
        mudouConfiguracao({ problema, incerta: false }))
    ) {
      this.recusa.set({ problema, incerta: false });
      this.etapa.set('interrompido');
    } else this.etapa.set('falha-na-leitura');
    return null;
  }

  private contagemMudou(quantidade: number): null {
    this.novaQuantidade.set(quantidade);
    this.etapa.set('contagem-mudou');
    return null;
  }

  private async enviarRestantes(): Promise<void> {
    const marca = this.descartes;
    this.etapa.set('enviando');
    while (this.indice < this.blocos.length && !this.deveParar()) {
      if (!(await this.enviarAtual())) return;
    }
    if (marca === this.descartes)
      this.etapa.set(this.indice === this.blocos.length ? 'concluido' : 'interrompido');
  }

  private async enviarAtual(): Promise<boolean> {
    const marca = this.descartes;
    const ids = this.blocos[this.indice];
    const pedido = this.criarPedido(ids);
    const aceito = await this.envio.enviar(pedido, (contexto) =>
      this.decisoes.decidir(this.local, pedido, contexto),
    );
    if (marca !== this.descartes) return false;
    if (!aceito) return this.registrarRecusa(ids);
    this.feitas.update((valor) => valor + ids.length);
    this.indice++;
    return true;
  }

  private criarPedido(ids: string[]) {
    return {
      resultado: ResultadoDaDecisaoDaHomologacaoCodigo.DEFERIDA,
      motivoId: this.motivoId,
      inscricaoIds: ids,
    };
  }

  private registrarRecusa(ids: readonly string[]): false {
    const problema = this.recusa()?.problema;
    const posicoes = problema ? recusasPorPosicao(problema) : new Map();
    this.inscricoesRecusadas.set(
      [...posicoes].flatMap(([posicao, mensagens]) => {
        const inscricaoId = ids[posicao];
        return inscricaoId === undefined
          ? []
          : [{ inscricaoId, numero: this.numeros[inscricaoId] ?? null, mensagens }];
      }),
    );
    this.etapa.set('interrompido');
    return false;
  }
}
