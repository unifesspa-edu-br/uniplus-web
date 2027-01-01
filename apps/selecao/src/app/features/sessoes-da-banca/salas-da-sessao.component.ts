import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  STATUS_HTTP,
  abrirAcessoEmNovaAba,
  enderecoHttps,
  motivoDaRecusa,
  type ApiResult,
  type DesfechoDaAbertura,
} from '@uniplus/shared-core/http';
import {
  SessoesDaBancaApi,
  type LinksDaSessaoDto,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';
import { IndisponivelPeloMotivoDirective, SpinnerComponent } from '@uniplus/shared-ui/components';
import { firstValueFrom } from 'rxjs';

import type { LinhaDaSessao } from './linha-da-sessao';

type CampoDoLink = keyof LinksDaSessaoDto;
type LinkInutilizavel = 'ausente' | 'inseguro' | null;

const SALAS = [
  { campo: 'linkDaEntrevista', rotulo: 'Abrir a sala da entrevista' },
  { campo: 'linkDaDiscussao', rotulo: 'Abrir a sala da discussão' },
] as const;

const INDICADOR = {
  linkDaEntrevista: 'linkDaEntrevistaInformado',
  linkDaDiscussao: 'linkDaDiscussaoInformado',
} as const;

const AVISOS = {
  bloqueada: 'O navegador bloqueou a nova aba. Permita pop-ups para este endereço e tente de novo.',
  ausente: 'O link não está mais informado nesta sessão.',
  inseguro: 'O link informado não é um endereço seguro. Avise a unidade responsável.',
};

/** Só o endereço `https` é aberto. */
function inutilidade(endereco: string): LinkInutilizavel {
  if (endereco === '') return 'ausente';
  return enderecoHttps(endereco) === null ? 'inseguro' : null;
}

let semente = 0;

/**
 * Os botões que abrem as salas de uma sessão. O endereço é pedido a cada clique e vai direto para a
 * aba: a tela não o guarda nem o escreve.
 */
@Component({
  selector: 'sel-salas-da-sessao',
  standalone: true,
  imports: [IndisponivelPeloMotivoDirective, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (salas().length > 0) {
      <div class="table-responsive__pilha">
        @for (sala of salas(); track sala.campo) {
          <button
            type="button"
            class="btn btn--secondary btn--sm"
            [uiIndisponivelPeloMotivo]="abrindo() ? idDoMotivo : null"
            [attr.aria-busy]="abrindo() === sala.campo ? 'true' : null"
            (click)="abrir(sala.campo)"
          >
            @if (abrindo() === sala.campo) {
              <ui-spinner spinnerSize="sm" [decorativo]="true" />
            }
            {{ sala.rotulo }}<span class="sr-only">, {{ linha().nome }}, abre em nova aba</span>
          </button>
        }
        @if (abrindo()) {
          <p class="field__hint" [id]="idDoMotivo">Aguarde a sala abrir.</p>
        }
        @if (falha(); as mensagem) {
          <p class="field__error" role="alert">{{ mensagem }}</p>
        }
      </div>
    }
  `,
})
export class SalasDaSessaoComponent {
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  readonly linha = input.required<LinhaDaSessao>();
  /** A sessão não foi mais encontrada: a linha some, e quem a mostra é que avisa. */
  readonly sessaoNaoEncontrada = output<void>();

  private readonly api = inject(SessoesDaBancaApi);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly idDoMotivo = `sel-sala-abrindo-${++semente}`;
  protected readonly abrindo = signal<CampoDoLink | null>(null);
  protected readonly falha = signal<string | null>(null);
  protected readonly salas = computed(() =>
    SALAS.filter(({ campo }) => this.linha().sessao[INDICADOR[campo]] === true),
  );

  protected async abrir(campo: CampoDoLink): Promise<void> {
    if (this.abrindo() !== null) return;
    this.abrindo.set(campo);
    this.falha.set(null);
    try {
      this.falha.set(await this.abrirNaNovaAba(campo));
    } finally {
      this.abrindo.set(null);
    }
  }

  /** Chamado dentro do clique: a aba nasce antes da primeira espera. */
  private async abrirNaNovaAba(campo: CampoDoLink): Promise<string | null> {
    let inutil: LinkInutilizavel = null;
    const desfecho = await abrirAcessoEmNovaAba(
      async () => {
        const acesso = await this.pedirAcesso(campo);
        if (acesso.ok) inutil = inutilidade(acesso.data.url);
        return acesso;
      },
      () => inutil === null && !this.destroyRef.destroyed,
    );
    return inutil === null ? this.avisoDoDesfecho(desfecho) : AVISOS[inutil];
  }

  private async pedirAcesso(campo: CampoDoLink): Promise<ApiResult<{ readonly url: string }>> {
    const { id } = this.linha().sessao;
    const resposta = await firstValueFrom(this.api.links(this.local(), id));
    return resposta.ok ? { ...resposta, data: { url: resposta.data[campo] ?? '' } } : resposta;
  }

  private avisoDoDesfecho(desfecho: DesfechoDaAbertura): string | null {
    if (desfecho.situacao === 'bloqueada') return AVISOS.bloqueada;
    if (desfecho.situacao !== 'recusada') return null;
    if (desfecho.problem.status !== STATUS_HTTP.NAO_ENCONTRADO) {
      return motivoDaRecusa(desfecho.problem);
    }
    this.sessaoNaoEncontrada.emit();
    return null;
  }
}
