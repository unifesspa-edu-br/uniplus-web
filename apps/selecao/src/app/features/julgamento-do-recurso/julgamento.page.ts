import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  Injector,
  viewChild,
} from '@angular/core';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { useApiResource, motivoDaRecusa } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  julgamentoDeRecursoRequest,
  type JulgamentoDeRecursoParaABancaDto,
} from '@uniplus/shared-data/selecao';
import { acompanharLeitura, FalhaDeLeituraComponent } from '@uniplus/shared-ui/components';
import { comRecusaNaTela } from '../classificacao/recusa-e-falha-da-consulta';
import { encerraAcessoAoJulgamento } from './acesso-ao-julgamento';
import { ConteudoDoRecursoComponent } from './conteudo/conteudo-do-recurso.component';
import type { NotaAtual } from './conteudo/notas-atuais';
import { PropostaComponent } from './proposta/proposta.component';
import { VotoComponent } from './voto/voto.component';
import { ConducaoComponent } from './conducao/conducao.component';
import { DecisaoComponent } from './decisao/decisao.component';
import { EscritosPorCopiarComponent } from '../comum-das-bancas/escritos-por-copiar.component';
import { AtribuicaoDoRecursoComponent } from './atribuicao/atribuicao.component';
import { CapacidadesNaBancaDoProcesso } from '../../acesso/capacidades-na-banca.service';
import { bancaDeRecurso } from '../../acesso/capacidades-na-banca';
import {
  ESCOLHAS_PERDIDAS,
  avisoDeSaida,
  confirmacaoDeSaidaCom,
} from '../comum-das-bancas/confirmacao-de-saida';

@Component({
  selector: 'sel-julgamento',
  standalone: true,
  imports: [
    DatePipe,
    FalhaDeLeituraComponent,
    ConteudoDoRecursoComponent,
    PropostaComponent,
    VotoComponent,
    ConducaoComponent,
    DecisaoComponent,
    EscritosPorCopiarComponent,
    AtribuicaoDoRecursoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './julgamento.page.html',
})
export class JulgamentoPage {
  protected readonly atualizacaoConcluida = signal('');
  private readonly atualizacaoPedida = signal(false);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private readonly conducao = viewChild(ConducaoComponent);
  private readonly conteudo = viewChild(ConteudoDoRecursoComponent);
  private readonly decisao = viewChild(DecisaoComponent);
  private readonly proposta = viewChild(PropostaComponent);
  private readonly atribuicao = viewChild(AtribuicaoDoRecursoComponent);
  private readonly avisoDeSaida = computed(() => {
    if (this.auth.sessaoEncerrada()) return '';
    const pendente = [this.proposta(), this.conducao(), this.decisao(), this.atribuicao()].some(
      (componente) => componente?.temTextoNaoEnviado(),
    );
    return avisoDeSaida([], pendente ? [ESCOLHAS_PERDIDAS] : []);
  });
  readonly confirmarSaida = confirmacaoDeSaidaCom(this.avisoDeSaida);
  readonly id = input.required<string>();
  readonly faseId = input.required<string>();
  readonly bancaId = input.required<string>();
  readonly julgamentoId = input.required<string>();
  protected readonly identidade = computed(() =>
    JSON.stringify([this.id(), this.faseId(), this.bancaId(), this.julgamentoId()]),
  );
  protected readonly notasAtuais = linkedSignal<string, NotaAtual[]>({
    source: this.identidade,
    computation: () => [],
  });
  protected readonly avisoDeAtribuicao = linkedSignal({
    source: this.identidade,
    computation: () => '',
  });
  protected atualizarAtribuicao(mensagem: string): void {
    this.avisoDeAtribuicao.set(this.atribuicao()?.dialogoAberto() ? '' : mensagem);
    this.consulta.reler();
    afterNextRender(
      () => {
        const aviso = document.getElementById('aviso-da-atribuicao-dialogo');
        (aviso ?? document.getElementById('aviso-da-atribuicao'))?.focus();
      },
      { injector: this.injector },
    );
  }
  protected readonly podePresidir = computed(() => {
    const leitura = this.capacidades.capacidadesDe(this.id());
    return (
      leitura.estado === 'lida' &&
      !!bancaDeRecurso(leitura.capacidades, this.faseId(), this.bancaId())?.podePresidir
    );
  });
  protected readonly escritos = computed(() => [
    ...(this.conducao()?.escritos() ?? []),
    ...(this.decisao()?.escritos() ?? []),
    ...(this.proposta()?.escritos() ?? []),
  ]);
  protected readonly semDesfecho = computed(
    () =>
      !!this.conducao()?.semDesfecho() ||
      !!this.decisao()?.semDesfecho() ||
      !!this.proposta()?.semDesfecho(),
  );
  protected readonly acessoEncerrado = linkedSignal({
    source: this.identidade,
    computation: () => false,
  });
  private readonly basePath = inject(SELECAO_BASE_PATH);
  protected readonly consulta = useApiResource<JulgamentoDeRecursoParaABancaDto>(() =>
    comRecusaNaTela(
      julgamentoDeRecursoRequest(
        this.basePath,
        { processoId: this.id(), faseId: this.faseId(), bancaId: this.bancaId() },
        this.julgamentoId(),
      ),
    ),
  );
  protected readonly mensagem = computed(() => {
    const problema = this.consulta.problem();
    if (problema?.status === 403) return 'Sem permissão para consultar o julgamento.';
    if (problema?.status === 404) return 'Julgamento não encontrado ou sem acesso.';
    if (problema) return motivoDaRecusa(problema) || 'Não foi possível consultar o julgamento.';
    return this.consulta.error() ? 'Não foi possível consultar o julgamento.' : null;
  });
  protected readonly recusada = computed(
    () => this.acessoEncerrado() || encerraAcessoAoJulgamento(this.consulta.problem()?.status),
  );
  protected readonly notasParaProposta = computed(() =>
    !this.conteudo() || this.recusada() ? [] : this.notasAtuais(),
  );
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => (this.recusada() ? null : this.mensagem())),
    pendente: this.consulta.isLoading,
    recarregar: () => this.consulta.reload(),
    registro: this.identidade,
    destino: () => document.getElementById('julgamento-titulo'),
    recusada: this.recusada,
  });

  constructor() {
    afterNextRender(() => document.getElementById('julgamento-titulo')?.focus());
    effect(() => {
      if (!this.atualizacaoPedida() || this.consulta.isLoading()) return;
      if (this.consulta.data()) this.atualizacaoConcluida.set('Os dados foram atualizados.');
      this.atualizacaoPedida.set(false);
    });
  }

  protected atualizar(): void {
    if (this.consulta.isLoading()) return;
    this.atualizacaoConcluida.set('');
    if (this.consulta.reload()) this.atualizacaoPedida.set(true);
  }
}
