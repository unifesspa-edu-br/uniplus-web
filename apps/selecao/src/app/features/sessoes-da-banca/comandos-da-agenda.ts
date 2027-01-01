import {
  Injectable,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import type { RecusaDoComando } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  SessoesDaBancaApi,
  type LocalDaBancaDeAvaliacao,
  type SessaoAgendadaDto,
} from '@uniplus/shared-data/selecao';

import type { ValoresDaSessao } from './campos-da-sessao';
import { EnviosDaAgenda, type FaltasEnviadas, type RegistroEnviado } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { MarcacaoDePessoas, type PessoaMarcada } from './marcacao-de-pessoas';
import {
  listasDesatualizadas,
  outraPessoaMudouASessao,
  textoDaBancaEncerrada,
} from './recusas-da-agenda';

export type ComandoDaAgenda =
  | { readonly tipo: 'agendar' }
  | { readonly tipo: 'registrar-faltas' }
  | { readonly tipo: 'incluir'; readonly sessao: SessaoAgendadaDto }
  | { readonly tipo: 'alterar'; readonly sessao: SessaoAgendadaDto }
  | { readonly tipo: 'informar-links'; readonly sessao: SessaoAgendadaDto }
  | { readonly tipo: 'registrar'; readonly sessao: SessaoAgendadaDto };

/** O que a página diz quando a tela por trás já não era a que a pessoa via. */
export interface AvisoDeMudanca {
  readonly titulo: string;
  readonly texto: string;
}

const OUTRA_PESSOA_MUDOU: AvisoDeMudanca = {
  titulo: 'Outra pessoa mudou a sessão',
  texto: 'O seu pedido não foi salvo. As listas foram lidas de novo: confira antes de repetir.',
};

const SESSAO_NAO_ENCONTRADA: AvisoDeMudanca = {
  titulo: 'A sessão não foi encontrada',
  texto: 'Ela pode ter mudado. A lista de sessões foi lida de novo.',
};

/** Qual diálogo está aberto e o que acontece depois de cada gravação. */
@Injectable()
export class ComandosDaAgenda {
  private readonly estado = inject(EstadoDaAgenda);
  private readonly marcacao = inject(MarcacaoDePessoas);
  private readonly envios = inject(EnviosDaAgenda);
  private readonly notificacoes = inject(NotificationService);
  private readonly api = inject(SessoesDaBancaApi);
  readonly envioDasSalas = this.envios.salas;
  readonly envioDosLinks = this.envios.links;
  readonly sessaoDasSalas = signal<string | null>(null);
  readonly focoAposReleitura = signal(0);
  private readonly banca = computed(() => JSON.stringify(this.estado.local()));
  readonly aberto = linkedSignal<string, ComandoDaAgenda | null>({
    source: this.banca,
    computation: () => null,
  });
  /** Um objeto novo a cada ocorrência, para a página levar o foco ao aviso outra vez. */
  readonly avisoDeMudanca = linkedSignal<string, AvisoDeMudanca | null>({
    source: this.banca,
    computation: () => null,
  });
  /** Nula até se agendar a primeira sessão nesta banca. */
  readonly sugestaoDaProximaSessao = linkedSignal<string, ValoresDaSessao | null>({
    source: this.banca,
    computation: () => null,
  });
  /** Posição, na lista sem sessão, em que o foco cai depois de gravar. */
  readonly focoPendente = linkedSignal<string, number | null>({
    source: this.banca,
    computation: () => null,
  });
  /** Falso quando a tela por trás mudou: quem fecha o diálogo diz para onde o foco vai. */
  readonly devolverOFoco = signal(true);

  constructor() {
    effect(() => {
      this.banca();
      untracked(() => this.envios.descartar());
    });
  }

  /** O envio aceito se conclui mesmo sem a janela, salvo se a tela já é de outra banca. */
  daBancaEmVista(local: LocalDaBancaDeAvaliacao): boolean {
    return JSON.stringify(local) === this.banca();
  }

  abrir(comando: ComandoDaAgenda): void {
    this.avisoDeMudanca.set(null);
    this.devolverOFoco.set(true);
    this.aberto.set(comando);
  }

  fechar(): void {
    this.aberto.set(null);
  }

  concluir(aviso: string, gravadas: readonly PessoaMarcada[]): void {
    const ids = new Set(gravadas.map(({ convocacaoId }) => convocacaoId));
    const posicao = this.estado.semSessao
      .itens()
      .findIndex(({ convocacaoId }) => ids.has(convocacaoId));
    this.focoPendente.set(Math.max(posicao, 0));
    this.fecharERecomecar();
    this.notificacoes.success(aviso);
  }

  /** A sessão continua na tela: o foco volta ao botão que abriu o diálogo. */
  concluirAlteracao(): void {
    this.fechar();
    this.estado.reler();
    this.notificacoes.success('Sessão alterada');
  }

  concluirLinks(): void {
    this.devolverOFoco.set(false);
    this.fechar();
    this.estado.reler();
    this.focoAposReleitura.update((valor) => valor + 1);
    this.notificacoes.success('Link informado');
  }

  concluirFaltas({ alvo }: FaltasEnviadas): void {
    this.marcacao.desmarcarConvocacoes(alvo.pessoas.map(({ convocacaoId }) => convocacaoId));
    this.devolverOFoco.set(false);
    this.fechar();
    this.estado.reler();
    this.focoAposReleitura.update((valor) => valor + 1);
    const quantidade = alvo.pessoas.length;
    this.notificacoes.success(
      `${quantidade} ${quantidade === 1 ? 'falta registrada' : 'faltas registradas'}`,
    );
  }

  async tentarSalas(sessao: SessaoAgendadaDto, periodo: string): Promise<void> {
    if (this.envioDasSalas.envio.enviando()) return;
    const retido = this.envioDasSalas.retido();
    if (retido && retido.sessao.id !== sessao.id) return;
    const pedido = retido ?? { local: this.estado.local(), sessao, periodo };
    this.sessaoDasSalas.set(pedido.sessao.id);
    const aceito = await this.envioDasSalas.enviar(pedido, pedido.sessao, (contexto) =>
      this.api.tentarSalasDeNovo(pedido.local, pedido.sessao, contexto),
    );
    if (!this.daBancaEmVista(pedido.local)) return;
    if (!aceito) return this.acompanharRecusa(this.envioDasSalas.envio.recusa());
    this.concluirTentativaDasSalas();
  }

  private concluirTentativaDasSalas(): void {
    this.estado.reler();
    this.focoAposReleitura.update((valor) => valor + 1);
    this.notificacoes.success(
      'Novo pedido feito. As salas e os convites são atualizados em alguns instantes.',
    );
  }

  concluirRegistro({ alvo, pedido }: RegistroEnviado): void {
    const participacoes = new Set(pedido.registros.map(({ participacaoId }) => participacaoId));
    const convocacoes = alvo.sessao.participantes
      .filter(({ participacaoId }) => participacoes.has(participacaoId))
      .map(({ convocacaoId }) => convocacaoId);
    this.marcacao.desmarcarConvocacoes(convocacoes);
    this.fechar();
    this.estado.reler();
    this.notificacoes.success('Frequência registrada.');
  }

  /** Só a lista de sessões é lida de novo: quem está marcado continua marcado. */
  sessaoNaoEncontrada(): void {
    this.avisoDeMudanca.set({ ...SESSAO_NAO_ENCONTRADA });
    this.estado.lista.reler();
  }

  /** Relê o que a recusa mostrou desatualizado e fecha o diálogo que já não vale. */
  acompanharRecusa(recusa: RecusaDoComando | null): void {
    const encerrada = textoDaBancaEncerrada(recusa);
    if (encerrada !== null) {
      this.acompanharEncerramento(encerrada);
    } else if (outraPessoaMudouASessao(recusa)) {
      this.fecharERecomecar();
      this.avisoDeMudanca.set({ ...OUTRA_PESSOA_MUDOU });
    } else if (listasDesatualizadas(recusa)) {
      this.marcacao.limpar();
      this.estado.reler();
      this.estado.relerResumo();
    }
  }

  /** A lista de quem não tem sessão não é pedida de novo: a banca encerrada não agenda. */
  private acompanharEncerramento(texto: string): void {
    this.devolverOFoco.set(false);
    this.fechar();
    this.marcacao.limpar();
    this.estado.lista.reler();
    this.estado.encerrar();
    this.avisoDeMudanca.set({ titulo: 'O seu pedido não foi salvo', texto });
  }

  private fecharERecomecar(): void {
    this.devolverOFoco.set(false);
    this.fechar();
    this.marcacao.limpar();
    this.estado.reler();
  }
}
