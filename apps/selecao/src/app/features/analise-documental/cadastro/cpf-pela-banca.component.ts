import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { ProblemI18nService, STATUS_HTTP, type ProblemDetails } from '@uniplus/shared-core/http';
import { CadastrosDaBancaApi, type LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  RegiaoDeAvisoComponent,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';
import { firstValueFrom } from 'rxjs';

import { ehRecusaSoDaAcao } from '../../../acesso/recusa-de-acesso';
import { SEM_PERMISSAO_PARA_A_ACAO } from '../../../acesso/textos-da-recusa';
import {
  AVISO_DE_REVELACAO_PENDENTE,
  DADO_NAO_DISPONIVEL,
} from '../../inscricoes/textos-da-revelacao';
import {
  LeituraDoCadastro,
  retiradaPorFaltaDeAcesso,
  type CadastroAAbrir,
} from './leitura-do-cadastro';

type EstadoDoCpf =
  | { readonly situacao: 'oculto' | 'pedindo' }
  | { readonly situacao: 'revelado'; readonly valor: string }
  | { readonly situacao: 'recusado'; readonly mensagem: string };

const CADASTRO_NAO_ENCONTRADO = 'uniplus.selecao.avaliacao.nao_encontrada';
const OCULTO: EstadoDoCpf = { situacao: 'oculto' };

/**
 * O CPF da pessoa candidata, mostrado a pedido. O número fica só neste componente: sai da tela ao
 * ocultar, ao trocar de cadastro e ao sair dele, e mostrar de novo é um novo pedido.
 */
@Component({
  selector: 'sel-cpf-pela-banca',
  standalone: true,
  imports: [AlertComponent, RegiaoDeAvisoComponent, ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-regiao-de-aviso [aviso]="anunciador.aviso()" />
    <ui-valor-em-consulta rotulo="CPF" seVazio="Oculto" [valor]="valor()" />
    <button
      type="button"
      class="btn btn--secondary btn--sm"
      [attr.aria-disabled]="pedindo() || null"
      (click)="alternar()"
    >
      {{ valor() ? 'Ocultar CPF' : 'Mostrar CPF' }}
    </button>
    @if (recusa(); as mensagem) {
      <ui-alert variant="danger" [dynamic]="false">{{ mensagem }}</ui-alert>
    }
  `,
})
export class CpfPelaBancaComponent {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly leitura = inject(LeituraDoCadastro);
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  readonly avaliacaoId = input.required<string>();

  protected readonly anunciador = new AnunciadorAoLeitorDeTela();
  private readonly cadastro = computed(() => JSON.stringify([this.local(), this.avaliacaoId()]));
  private readonly estado = linkedSignal<string, EstadoDoCpf>({
    source: this.cadastro,
    computation: () => OCULTO,
  });
  protected readonly pedindo = computed(() => this.estado().situacao === 'pedindo');
  protected readonly valor = computed(() => {
    const estado = this.estado();
    return estado.situacao === 'revelado' ? estado.valor : null;
  });
  protected readonly recusa = computed(() => {
    const estado = this.estado();
    return estado.situacao === 'recusado' ? estado.mensagem : null;
  });

  protected async alternar(): Promise<void> {
    if (this.pedindo()) return this.anunciador.dizer(AVISO_DE_REVELACAO_PENDENTE);
    if (this.valor() !== null) return this.mudar(OCULTO, 'CPF oculto');
    const cadastro = this.cadastro();
    const emTela = this.leitura.emTela();
    this.mudar({ situacao: 'pedindo' }, AVISO_DE_REVELACAO_PENDENTE);
    const desfecho = await this.pedir(emTela);
    // A resposta de um cadastro que já saiu da tela não se mostra no que entrou.
    if (desfecho === null || cadastro !== this.cadastro()) return;
    this.mudar(desfecho, anuncioDe(desfecho));
  }

  private mudar(estado: EstadoDoCpf, anuncio: string): void {
    this.estado.set(estado);
    this.anunciador.dizer(anuncio);
  }

  /** Nulo quando não há o que mostrar no cadastro em tela. */
  private async pedir(emTela: CadastroAAbrir | null): Promise<EstadoDoCpf | null> {
    try {
      const pedido = this.api.revelarCpf(this.local(), this.avaliacaoId());
      const resultado = await firstValueFrom(pedido);
      if (!resultado.ok) return this.recusado(resultado.problem, emTela);
      return { situacao: 'revelado', valor: resultado.data.valor };
    } catch (erro: unknown) {
      return { situacao: 'recusado', mensagem: this.problemI18n.mensagemDaFalha(erro) };
    }
  }

  private recusado(problema: ProblemDetails, emTela: CadastroAAbrir | null): EstadoDoCpf | null {
    // O 404 do campo não diz se faltou a permissão ou o dado; a tela também não. Já o do cadastro
    // encerra o acesso.
    const { status, code } = problema;
    if (status === STATUS_HTTP.NAO_ENCONTRADO && code !== CADASTRO_NAO_ENCONTRADO) {
      return { situacao: 'recusado', mensagem: DADO_NAO_DISPONIVEL };
    }
    if (ehRecusaSoDaAcao(problema)) return this.negado(emTela);
    const retirada = retiradaPorFaltaDeAcesso(problema);
    if (!retirada) return this.comOTituloDaApi(problema);
    // A recusa que chega depois de a pessoa trocar de cadastro não tira o outro da tela.
    if (this.leitura.emTela() === emTela) this.leitura.retirar(retirada);
    return null;
  }

  private comOTituloDaApi(problema: ProblemDetails): EstadoDoCpf {
    return { situacao: 'recusado', mensagem: this.problemI18n.resolve(problema).title };
  }

  private negado(emTela: CadastroAAbrir | null): EstadoDoCpf {
    if (this.leitura.emTela() === emTela) void this.leitura.conferirAcesso();
    return { situacao: 'recusado', mensagem: SEM_PERMISSAO_PARA_A_ACAO };
  }
}

function anuncioDe(desfecho: EstadoDoCpf): string {
  if (desfecho.situacao === 'revelado') return `CPF: ${desfecho.valor}`;
  return desfecho.situacao === 'recusado' ? desfecho.mensagem : '';
}
