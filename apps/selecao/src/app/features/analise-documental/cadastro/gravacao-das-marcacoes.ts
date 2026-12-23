import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import {
  MarcacoesDaConferenciaApi,
  type CadastroAbertoDto,
  type LocalDaBancaDeAvaliacao,
  type MarcacaoDaConferenciaDto,
  type MarcacoesGravadasDto,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { avisarAoFecharAJanelaEnquanto } from '../../processo-seletivo/wizard/shared/aviso-ao-fechar-a-janela';
import type { EscolhasPorGravar, MarcacaoFeita, RespostasDaConferencia } from './conferencia';
import {
  comAsEscolhas,
  estadosDaGravacao,
  marcacoesAEnviar,
  motivosDaRecusa,
  respostasDosItens,
  soOQueDifere,
  somenteAsChaves,
  type FalhasDaGravacao,
} from './marcacoes-por-gravar';

/** Os cliques dentro deste intervalo vão no mesmo envio. */
export const ESPERA_PARA_JUNTAR_MARCACOES_EM_MS = 800;

export interface LeituraParaGravar {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly etag: string;
  readonly cadastro: CadastroAbertoDto;
}

interface CadastroEmGravacao {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
  readonly etag: string;
}

/** Sem resposta, ou com falha do servidor, não se sabe se o envio foi gravado. */
function podeTerGravado(problema: ProblemDetails | null): boolean {
  return problema === null || problema.status === 0 || problema.status >= 500;
}

function mesmoCadastro(atual: CadastroEmGravacao, { local, cadastro }: LeituraParaGravar): boolean {
  return atual.local.bancaId === local.bancaId && atual.avaliacaoId === cadastro.avaliacaoId;
}

/**
 * A gravação parcial das marcações de um cadastro: junta os cliques, envia um pedido por vez, só
 * com o que mudou, e guarda o que ainda não foi gravado. Provida pela página.
 */
@Injectable()
export class GravacaoDasMarcacoes {
  private readonly api = inject(MarcacoesDaConferenciaApi);
  private readonly gravadas = signal<RespostasDaConferencia>({});
  private readonly escolhas = signal<EscolhasPorGravar>({});
  private readonly falhas = signal<FalhasDaGravacao>({});
  private readonly emEnvio = signal<readonly string[]>([]);
  private readonly ultimaRecusa = signal<ProblemDetails | null>(null);
  private destino: CadastroEmGravacao | null = null;
  private versao: string | undefined;
  private envio: Promise<void> | null = null;
  private espera: ReturnType<typeof setTimeout> | undefined;
  private suspensa = false;
  private lendo = false;
  private geracao = 0;
  /** Itens de um envio sem resposta certa: o servidor pode tê-los gravado. */
  private incertas: readonly string[] = [];

  readonly respostasGravadas = this.gravadas.asReadonly();
  readonly porGravar = this.escolhas.asReadonly();
  /** O que a pessoa vê marcado: o gravado mais o que ainda não foi. */
  readonly respostasEmTela = computed(() => comAsEscolhas(this.gravadas(), this.escolhas()));
  readonly estados = computed(() =>
    estadosDaGravacao(this.escolhas(), this.emEnvio(), this.falhas()),
  );
  readonly pendente = computed(() => Object.keys(this.escolhas()).length > 0);
  readonly temFalha = computed(() => Object.keys(this.falhas()).length > 0);
  /** A recusa do último envio, para a tela ler o cadastro de novo ou retirá-lo. */
  readonly recusa = this.ultimaRecusa.asReadonly();

  constructor() {
    avisarAoFecharAJanelaEnquanto(this.pendente);
    inject(DestroyRef).onDestroy(() => this.descartar());
  }

  /** A versão do que está gravado, que a conclusão também envia. */
  versaoDasMarcacoes(): string | undefined {
    return this.versao;
  }

  /** Recebe uma leitura do cadastro; a de outro cadastro abandona o que era do anterior. */
  sincronizar(leitura: LeituraParaGravar): void {
    if (this.destino && !mesmoCadastro(this.destino, leitura)) this.descartar();
    const { local, etag, cadastro } = leitura;
    this.destino = { local, etag, avaliacaoId: cadastro.avaliacaoId };
    this.versao = cadastro.rascunhoDaConferencia?.versaoDasMarcacoes;
    this.receberGravadas(cadastro);
    this.agendar();
  }

  marcar({ chave, resposta }: MarcacaoFeita): void {
    this.falhas.update((falhas) => somenteAsChaves(falhas, this.chavesSem(falhas, chave)));
    this.escolhas.update((atuais) =>
      soOQueDifere({ ...atuais, [chave]: resposta }, this.gravadas(), this.semComparacao()),
    );
    this.agendar();
  }

  /** Envia agora tudo o que falta, inclusive o que falhou. */
  async gravarPendentes(): Promise<void> {
    clearTimeout(this.espera);
    await this.envio;
    this.falhas.set({});
    await this.enviar();
  }

  /** Para de enviar e espera o envio em curso, antes de outro comando sobre o cadastro. */
  async suspender(): Promise<void> {
    this.suspensa = true;
    clearTimeout(this.espera);
    await this.envio;
  }

  retomar(): void {
    this.suspensa = false;
    this.agendar();
  }

  /** Enquanto o cadastro é lido, a versão dele pode estar vencida. */
  pausarEnquanto(lendo: boolean): void {
    this.lendo = lendo;
    if (!lendo) this.agendar();
  }

  /** Um registro final guardou tudo o que estava em tela. */
  confirmar(): void {
    this.gravadas.set(this.respostasEmTela());
    this.escolhas.set({});
    this.falhas.set({});
    this.versao = undefined;
    this.incertas = [];
  }

  descartar(): void {
    this.geracao += 1;
    clearTimeout(this.espera);
    this.destino = null;
    this.suspensa = false;
    this.gravadas.set({});
    this.escolhas.set({});
    this.falhas.set({});
    this.emEnvio.set([]);
    this.ultimaRecusa.set(null);
    this.incertas = [];
  }

  /** O que não se compara com o gravado, porque o que está no servidor não é conhecido. */
  private semComparacao(): readonly string[] {
    return [...this.emEnvio(), ...this.incertas];
  }

  private chavesSem(campos: FalhasDaGravacao, chave: string): ReadonlySet<string> {
    return new Set(Object.keys(campos).filter((outra) => outra !== chave));
  }

  private receberGravadas({ itensDeConferencia }: CadastroAbertoDto): void {
    const gravadas = respostasDosItens(itensDeConferencia);
    const chaves = new Set(itensDeConferencia.map((item) => item.chave));
    this.gravadas.set(gravadas);
    this.incertas = [];
    this.escolhas.update((atuais) =>
      soOQueDifere(somenteAsChaves(atuais, chaves), gravadas, this.emEnvio()),
    );
    const restantes = new Set(Object.keys(this.escolhas()));
    this.falhas.update((falhas) => somenteAsChaves(falhas, restantes));
  }

  private agendar(): void {
    clearTimeout(this.espera);
    if (marcacoesAEnviar(this.escolhas(), this.falhas()).length === 0) return;
    this.espera = setTimeout(() => void this.enviar(), ESPERA_PARA_JUNTAR_MARCACOES_EM_MS);
  }

  private async enviar(): Promise<void> {
    if (this.envio || this.suspensa || this.lendo || !this.destino) return;
    const marcacoes = marcacoesAEnviar(this.escolhas(), this.falhas());
    if (marcacoes.length === 0) return;
    this.envio = this.transmitir(this.destino, marcacoes);
    await this.envio;
    this.envio = null;
    this.agendar();
  }

  private async transmitir(
    destino: CadastroEmGravacao,
    marcacoes: readonly MarcacaoDaConferenciaDto[],
  ): Promise<void> {
    const geracao = this.geracao;
    this.emEnvio.set(marcacoes.map((marcacao) => marcacao.chave));
    const resultado = await this.pedir(destino, marcacoes);
    if (geracao !== this.geracao) return;
    this.emEnvio.set([]);
    if (resultado?.ok) this.aplicar(marcacoes, resultado.data);
    else this.recusar(marcacoes, resultado?.problem ?? null);
  }

  private async pedir(
    { local, avaliacaoId, etag }: CadastroEmGravacao,
    marcacoes: readonly MarcacaoDaConferenciaDto[],
  ): Promise<ApiResult<MarcacoesGravadasDto> | null> {
    const versao = this.versao ? { versaoDasMarcacoes: this.versao } : {};
    const gravacao = { avaliacaoId, etag, pedido: { ...versao, marcacoes } };
    try {
      return await firstValueFrom(this.api.gravar(local, gravacao));
    } catch {
      return null;
    }
  }

  private aplicar(
    marcacoes: readonly MarcacaoDaConferenciaDto[],
    { versaoDasMarcacoes }: MarcacoesGravadasDto,
  ): void {
    this.versao = versaoDasMarcacoes;
    const enviadas = Object.fromEntries(marcacoes.map((m) => [m.chave, m.resposta]));
    this.gravadas.update((gravadas) => comAsEscolhas(gravadas, enviadas));
    this.incertas = this.incertas.filter((chave) => !(chave in enviadas));
    this.escolhas.update((atuais) => soOQueDifere(atuais, this.gravadas(), this.incertas));
  }

  private recusar(
    marcacoes: readonly MarcacaoDaConferenciaDto[],
    problema: ProblemDetails | null,
  ): void {
    if (podeTerGravado(problema)) {
      this.incertas = [...this.incertas, ...marcacoes.map((marcacao) => marcacao.chave)];
    }
    this.escolhas.update((atuais) => soOQueDifere(atuais, this.gravadas(), this.incertas));
    const restantes = new Set(Object.keys(this.escolhas()));
    const motivos = somenteAsChaves(motivosDaRecusa(problema, marcacoes), restantes);
    this.falhas.update((falhas) => ({ ...falhas, ...motivos }));
    this.ultimaRecusa.set(problema);
  }
}
