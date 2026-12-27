import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import {
  RascunhoDaConferenciaApi,
  type CadastroAbertoDto,
  type LocalDaBancaDeAvaliacao,
  type ParecerPreliminarDoRascunhoDto,
  type PedidoNoRascunhoDto,
  type RascunhoGravadoDto,
  type RespostaDaConferencia,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { avisarAoFecharAJanelaEnquanto } from '../../processo-seletivo/wizard/shared/aviso-ao-fechar-a-janela';
import type { MarcacaoFeita } from './conferencia';
import { emAnaliseComigo } from './em-analise-comigo';
import type { CadastroAAbrir } from './leitura-do-cadastro';
import { mesmoMotivoETexto } from './mesmo-motivo-e-texto';
import type { LeituraDasMudancas, Mudancas } from './mudancas-por-gravar';
import { CHAVE_DO_PARECER, PartesDoRascunho, type CorpoDoEnvio } from './partes-do-rascunho';
import { chaveDoItem } from './pontos-do-cadastro';
import type { ProvidenciaDaRecusa } from './providencia-da-recusa';
import {
  FORA_DE_ANALISE,
  MUDOU_EM_OUTRA_ABA,
  desfechoSemGravacao,
  providenciaDaGravacao,
  type RecusaDoPedido,
} from './recusas-do-rascunho';
import { SEM_ROTULOS, comOsNomesAnteriores, rotulosDoRascunho } from './rotulos-do-rascunho';

/** As mudanças feitas dentro deste intervalo vão no mesmo envio. */
export const ESPERA_PARA_JUNTAR_MUDANCAS_EM_MS = 800;

export interface LeituraParaGravar {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly etag: string;
  readonly cadastro: CadastroAbertoDto;
}

interface CadastroEmGravacao extends CadastroAAbrir {
  readonly etag: string;
}

/** O que a gravação pede a quem lê o cadastro; o problema falta quando não houve resposta. */
export interface PedidoALeitura {
  readonly providencia: Exclude<ProvidenciaDaRecusa, 'nenhuma'>;
  readonly problema: ProblemDetails | null;
}

/**
 * A gravação parcial do que a pessoa prepara em um cadastro: junta as mudanças, envia um pedido por
 * vez, só com o que mudou, e guarda o que ainda não foi gravado. Provida pela página.
 */
@Injectable()
export class GravacaoDoRascunho {
  private readonly api = inject(RascunhoDaConferenciaApi);
  private readonly partes = new PartesDoRascunho();
  private readonly nomes = signal(SEM_ROTULOS);
  private readonly ultimoPedidoALeitura = signal<PedidoALeitura | null>(null);
  private readonly encerrada = signal(false);
  private readonly recusaDoMotivo = signal<
    { mensagem: string; parecer: NonNullable<CorpoDoEnvio['parecerPreliminar']> } | undefined
  >(undefined);
  private readonly recusasDosPedidos = signal<Readonly<Record<string, RecusaDoPedido>>>({});
  private destino: CadastroEmGravacao | null = null;
  private versao: string | undefined;
  private envio: Promise<void> | null = null;
  private espera: ReturnType<typeof setTimeout> | undefined;
  private suspensa = false;
  private lendo = false;
  private readonly pausas = new Set<object>();
  /** O que está gravado deixou de ser conhecido: nada é enviado antes de uma leitura. */
  private aguardaLeitura: 'conferir' | 'reler' | null = null;
  private semEsperar = false;
  private geracao = 0;
  private gravacoes = 0;

  readonly marcacoes: LeituraDasMudancas<RespostaDaConferencia> = this.partes.marcacoes;
  readonly pedidos: LeituraDasMudancas<PedidoNoRascunhoDto> = this.partes.pedidos;
  readonly parecer: LeituraDasMudancas<ParecerPreliminarDoRascunhoDto> = this.partes.parecer;
  /** Continuam disponíveis depois de o cadastro sair da tela, para nomear o que não foi gravado. */
  readonly rotulos = this.nomes.asReadonly();
  /** O cadastro saiu da tela ou da análise da pessoa: o que não foi gravado não será mais. */
  readonly gravacaoEncerrada = this.encerrada.asReadonly();
  /** Encerrada a gravação, o que ficou escrito já não espera por ela. */
  readonly pendente = computed(() => !this.encerrada() && this.partes.pendente());
  /** Há texto que não será mais gravado e ainda pode ser copiado. */
  readonly temTextoPorCopiar = computed(
    () =>
      Object.values(this.semGravar(this.pedidos)).some((pedido) => pedido?.explicacao) ||
      Object.values(this.semGravar(this.parecer)).some((parecer) => parecer?.texto),
  );
  readonly temFalha = this.partes.temFalha;
  readonly quantosSemItem = this.partes.quantosSemItem;
  readonly pedidoALeitura = this.ultimoPedidoALeitura.asReadonly();
  readonly motivoDoParecerRecusado = computed(() => {
    const recusa = this.recusaDoMotivo();
    const parecer = this.partes.parecer.emTela()[CHAVE_DO_PARECER];
    if (!recusa || !parecer) return undefined;
    return mesmoMotivoETexto(
      parecer.motivoId,
      parecer.texto,
      recusa.parecer.motivoId,
      recusa.parecer.texto,
    )
      ? recusa.mensagem
      : undefined;
  });
  readonly pedidosRecusados = this.recusasDosPedidos.asReadonly();

  constructor() {
    avisarAoFecharAJanelaEnquanto(this.pendente);
    inject(DestroyRef).onDestroy(() => this.descartar());
  }

  /** A versão do que está gravado, que a conclusão também envia. */
  versaoDasMarcacoes(): string | undefined {
    return this.versao;
  }

  gravacaoAtual(): number | null {
    return this.envio ? null : this.gravacoes;
  }

  /** O que é de um cadastro não passa para outro. */
  abrir({ local, avaliacaoId }: CadastroAAbrir): void {
    const mesmo =
      this.destino?.local.bancaId === local.bancaId && this.destino.avaliacaoId === avaliacaoId;
    if (this.destino && !mesmo) this.descartar();
  }

  sincronizar({ local, etag, cadastro }: LeituraParaGravar): void {
    this.abrir({ local, avaliacaoId: cadastro.avaliacaoId });
    const primeiraLeitura = this.destino === null;
    this.destino = { local, etag, avaliacaoId: cadastro.avaliacaoId };
    this.encerrada.set(!emAnaliseComigo(cadastro));
    this.aguardaLeitura = null;
    this.nomes.update((nomes) => comOsNomesAnteriores(rotulosDoRascunho(cadastro), nomes));
    const mudouEmOutraAba = this.receberGravado(cadastro) && !primeiraLeitura;
    if (this.encerrada()) this.partes.pararTudo(FORA_DE_ANALISE);
    else if (mudouEmOutraAba) this.partes.pararTudo(MUDOU_EM_OUTRA_ABA);
    this.agendar();
  }

  /** O que foi escrito naquela parte e não será mais gravado. */
  semGravar<T>({ semItem, porGravar }: LeituraDasMudancas<T>): Mudancas<T> {
    return { ...semItem(), ...(this.encerrada() ? porGravar() : {}) } as Mudancas<T>;
  }

  marcar({ chave, resposta }: MarcacaoFeita): void {
    this.partes.marcacoes.mudar(chave, resposta);
    this.agendar();
  }

  /** O pedido substitui o que houver do mesmo item e segue sem a espera das marcações. */
  pedirReenvio(pedido: PedidoNoRascunhoDto): void {
    this.partes.pedidos.mudar(chaveDoItem(pedido), pedido);
    this.enviarLogo();
  }

  retirarPedido(chave: string): void {
    this.partes.pedidos.mudar(chave, null);
    this.enviarLogo();
  }

  descartarAlteracaoDoPedido(chave: string): void {
    this.recusasDosPedidos.update((recusas) =>
      Object.fromEntries(Object.entries(recusas).filter(([atual]) => atual !== chave)),
    );
    this.partes.pedidos.desfazer(chave);
  }

  /** Nulo retira o parecer gravado. */
  escreverParecer(parecer: ParecerPreliminarDoRascunhoDto | null): void {
    this.partes.parecer.mudar(CHAVE_DO_PARECER, parecer);
    this.enviarLogo();
  }

  descartarAlteracaoDoParecer(): void {
    this.recusaDoMotivo.set(undefined);
    this.partes.parecer.desfazer(CHAVE_DO_PARECER);
  }

  /** Envia tudo o que falta, inclusive o que falhou, assim que não houver envio nem leitura em curso. */
  gravarPendentes(): void {
    this.partes.permitirOQueFalhou();
    this.enviarLogo();
  }

  /** O que falta só segue por ação da pessoa: outro comando mostrou que o cadastro mudou. */
  pararTudo(motivo: string): void {
    this.partes.pararTudo(motivo);
  }

  /**
   * Para de enviar e espera o envio em curso, antes de outro comando sobre o cadastro. Quem suspende
   * lê o cadastro de novo antes do comando.
   */
  async suspender(): Promise<void> {
    this.suspensa = true;
    clearTimeout(this.espera);
    await this.envio;
  }

  retomar(): void {
    this.suspensa = false;
    this.agendar();
  }

  pausarParaAtualizar(): { envioEmCurso: Promise<unknown>; terminar(): void } {
    const pausa = {};
    this.pausas.add(pausa);
    clearTimeout(this.espera);
    return {
      envioEmCurso: this.envio ?? Promise.resolve(),
      terminar: () => {
        if (this.pausas.delete(pausa)) this.agendar();
      },
    };
  }

  /** Enquanto o cadastro é lido, a versão dele pode estar vencida. */
  pausarEnquanto(lendo: boolean): void {
    this.lendo = lendo;
    if (!lendo) this.agendar();
  }

  acessoConfirmado(pedido: CadastroAAbrir): void {
    if (
      this.aguardaLeitura !== 'conferir' ||
      this.destino?.avaliacaoId !== pedido.avaliacaoId ||
      this.destino.local.bancaId !== pedido.local.bancaId
    )
      return;
    this.aguardaLeitura = null;
    this.agendar();
  }

  /** Um registro final guardou tudo o que estava em tela. */
  confirmar(): void {
    this.partes.confirmarTudo();
    this.versao = undefined;
  }

  /** O cadastro saiu da tela: nada mais é enviado, e o que a pessoa escreveu continua guardado. */
  encerrar(): void {
    clearTimeout(this.espera);
    this.encerrada.set(true);
  }

  descartar(): void {
    this.pausas.clear();
    this.esquecerRecusas();
    this.geracao += 1;
    clearTimeout(this.espera);
    this.destino = null;
    this.versao = undefined;
    this.suspensa = false;
    this.aguardaLeitura = null;
    this.semEsperar = false;
    this.encerrada.set(false);
    this.partes.descartar();
    this.nomes.set(SEM_ROTULOS);
    this.ultimoPedidoALeitura.set(null);
  }

  private esquecerRecusas(): void {
    this.recusaDoMotivo.set(undefined);
    this.recusasDosPedidos.set({});
  }

  /** Responde se outra aba gravou depois do último gravado que esta conhecia. */
  private receberGravado(cadastro: CadastroAbertoDto): boolean {
    const conhecida = this.versao;
    this.versao = cadastro.rascunhoDaConferencia?.versaoDasMarcacoes;
    const veioDaqui = this.partes.receberGravado(cadastro);
    return this.versao !== conhecida && !veioDaqui;
  }

  private enviarLogo(): void {
    this.semEsperar = true;
    this.enviar();
  }

  private agendar(): void {
    clearTimeout(this.espera);
    const espera = this.semEsperar ? 0 : ESPERA_PARA_JUNTAR_MUDANCAS_EM_MS;
    this.espera = setTimeout(() => this.enviar(), espera);
  }

  private podeEnviar(): boolean {
    const parada = this.suspensa || this.encerrada();
    return !parada && !this.envio && !this.lendo && !this.aguardaLeitura && !this.pausas.size;
  }

  private enviar(): void {
    if (!this.destino || !this.podeEnviar()) return;
    clearTimeout(this.espera);
    this.semEsperar = false;
    const corpo = this.partes.comecarEnvio();
    if (!corpo) return;
    this.gravacoes += 1;
    this.recusaDoMotivo.set(undefined);
    this.limparRecusasDosPedidosEnviados(corpo);
    this.envio = this.transmitir(this.destino, corpo).then(() => {
      this.envio = null;
      this.agendar();
    });
  }

  private limparRecusasDosPedidosEnviados(corpo: CorpoDoEnvio): void {
    const chaves = new Set((corpo.pedidos ?? []).map(chaveDoItem));
    this.recusasDosPedidos.update((recusas) =>
      Object.fromEntries(Object.entries(recusas).filter(([chave]) => !chaves.has(chave))),
    );
  }

  private async transmitir(destino: CadastroEmGravacao, corpo: CorpoDoEnvio): Promise<void> {
    const geracao = this.geracao;
    const resultado = await this.pedir(destino, corpo);
    if (geracao !== this.geracao) return;
    if (resultado?.ok) this.aplicar(resultado.data);
    else this.recusar(corpo, resultado?.problem ?? null);
  }

  private async pedir(
    { local, avaliacaoId, etag }: CadastroEmGravacao,
    corpo: CorpoDoEnvio,
  ): Promise<ApiResult<RascunhoGravadoDto> | null> {
    const versao = this.versao ? { versaoDasMarcacoes: this.versao } : {};
    const gravacao = { avaliacaoId, etag, pedido: { ...versao, ...corpo } };
    try {
      return await firstValueFrom(this.api.gravar(local, gravacao));
    } catch {
      return null;
    }
  }

  /** A leitura que começou antes do fim do envio pode não trazer o que ele gravou. */
  private aplicar({ versaoDasMarcacoes }: RascunhoGravadoDto): void {
    this.versao = versaoDasMarcacoes ?? undefined;
    this.partes.confirmarEnvio();
    if (this.lendo) this.pedirALeitura('reler', null);
  }

  private recusar(corpo: CorpoDoEnvio, problema: ProblemDetails | null): void {
    const desfecho = desfechoSemGravacao(problema, corpo);
    const mensagem = desfecho.tipo === 'recusar' ? desfecho.motivoDoParecer : undefined;
    const parecer = corpo.parecerPreliminar;
    this.recusaDoMotivo.set(mensagem && parecer ? { mensagem, parecer } : undefined);
    if (desfecho.tipo === 'recusar') {
      this.recusasDosPedidos.update((anteriores) => ({
        ...anteriores,
        ...desfecho.recusasDosPedidos,
      }));
    }
    this.partes.receberDesfecho(desfecho);
    const providencia = providenciaDaGravacao(problema);
    if (providencia !== 'nenhuma') this.pedirALeitura(providencia, problema);
  }

  private pedirALeitura(
    providencia: PedidoALeitura['providencia'],
    problema: ProblemDetails | null,
  ): void {
    if (this.encerrada()) return;
    if (providencia === 'retirar') this.encerrar();
    else this.aguardaLeitura = providencia;
    if (providencia === 'reler' && this.suspensa) return;
    this.ultimoPedidoALeitura.set({ providencia, problema });
  }
}
