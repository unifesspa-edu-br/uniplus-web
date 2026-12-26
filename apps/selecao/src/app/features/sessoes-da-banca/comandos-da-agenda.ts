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
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';

import { EnviosDaAgenda } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { MarcacaoDePessoas, type PessoaMarcada } from './marcacao-de-pessoas';
import { listasDesatualizadas, outraPessoaMudouASessao } from './recusas-da-agenda';

export type ComandoDaAgenda =
  | { readonly tipo: 'agendar' }
  | { readonly tipo: 'incluir'; readonly sessao: SessaoAgendadaDto };

/** O que se repete de uma sessão para a seguinte; os links nunca. */
export interface UltimosDados {
  readonly inicio: string;
  readonly termino: string;
  readonly local: string;
}

const SEM_DADOS: UltimosDados = { inicio: '', termino: '', local: '' };

/** Qual diálogo está aberto e o que acontece depois de cada gravação. */
@Injectable()
export class ComandosDaAgenda {
  private readonly estado = inject(EstadoDaAgenda);
  private readonly marcacao = inject(MarcacaoDePessoas);
  private readonly envios = inject(EnviosDaAgenda);
  private readonly notificacoes = inject(NotificationService);
  private readonly banca = computed(() => JSON.stringify(this.estado.local()));
  readonly aberto = linkedSignal<string, ComandoDaAgenda | null>({
    source: this.banca,
    computation: () => null,
  });
  readonly outraPessoaMudou = linkedSignal({ source: this.banca, computation: () => false });
  readonly ultimosDados = linkedSignal({ source: this.banca, computation: () => SEM_DADOS });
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

  abrir(comando: ComandoDaAgenda): void {
    this.outraPessoaMudou.set(false);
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

  /** Relê o que a recusa mostrou desatualizado e fecha o diálogo que já não vale. */
  acompanharRecusa(recusa: RecusaDoComando | null): void {
    if (outraPessoaMudouASessao(recusa)) {
      this.fecharERecomecar();
      this.outraPessoaMudou.set(true);
    } else if (listasDesatualizadas(recusa)) {
      this.marcacao.limpar();
      this.estado.reler();
      this.estado.relerResumo();
    }
  }

  private fecharERecomecar(): void {
    this.devolverOFoco.set(false);
    this.fechar();
    this.marcacao.limpar();
    this.estado.reler();
  }
}
