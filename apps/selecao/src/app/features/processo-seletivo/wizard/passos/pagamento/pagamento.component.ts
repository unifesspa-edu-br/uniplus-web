import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { type ProblemDetails, distribuirCausas, isApiOk } from '@uniplus/shared-core/http';
import {
  FundamentoIsencao,
  FundamentoIsencaoCodigo,
  FundamentoIsencaoDto,
  ProcessosSeletivosApi,
} from '@uniplus/shared-data/selecao';

import { ProblemI18nService } from '@uniplus/shared-core/http';
import {
  acompanharLeitura,
  FalhaDeLeituraDoCampoComponent,
  IndicadorDaLeituraDirective,
  ValorEmConsultaComponent,
  ValorLegivelDirective,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { ValidacaoDoPasso, WizardDraft } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { provePassoDoWizard } from '../../passo-do-wizard';
import { paradaDaEdicaoDoPasso } from '../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { gravarNoPasso, respostaFoiDescartada } from '../../shared/gravacao/gravacao-no-passo';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { recusaDoServidor } from '../../shared/gravacao/recusa-do-servidor';
import {
  analisarValorEmReais,
  FORMATO_VALOR_EM_REAIS,
  formatarValorEmReais,
} from '../../shared/valor-em-reais';
import {
  alternarFundamentoEscolhido,
  comandoDaTaxa,
  fundamentoSemSelecao,
  validarDeclaracaoDaTaxa,
} from './declaracao-da-taxa';

/**
 * Declaração de taxa de inscrição e dos fundamentos de isenção que o processo
 * reconhece — o que o comando de configuração recebe, nada além.
 *
 * A janela de solicitação e o prazo de recurso não estão aqui: são período do
 * cronograma e interposição, respectivamente, e o contrato não os recebe neste
 * recurso (UNI-REQ-0106).
 */
@Component({
  selector: 'sel-step-pagamento',
  standalone: true,
  imports: [
    FalhaDeLeituraDoCampoComponent,
    IndicadorDaLeituraDirective,
    ValorLegivelDirective,
    ReactiveFormsModule,
    ValorEmConsultaComponent,
  ],
  templateUrl: './pagamento.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provePassoDoWizard(PagamentoPassoComponent)],
})
export class PagamentoPassoComponent {
  readonly store = inject(ProcessoSeletivoStore);
  private readonly api = inject(ProcessosSeletivosApi);
  private readonly cadastro = inject(CadastroInicial);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly destroyRef = inject(DestroyRef);

  /** Recusa da gravação, exibida no passo sem apagar o que foi preenchido. */
  readonly erroDeGravacao = signal<string | null>(null);
  readonly recusas = signal(new Map<string, readonly string[]>());

  limparRecusa(campo: string): void {
    this.recusas.update((atuais) => {
      const proximas = new Map(atuais);
      proximas.delete(campo);
      return proximas;
    });
  }

  protected readonly parada = paradaDaEdicaoDoPasso();
  protected readonly idsDeDescricao = idsDeDescricao;
  readonly fundamentos = signal<readonly FundamentoOferecivel[]>([]);
  readonly fundamentosErro = signal<string | null>(null);
  readonly fundamentosCarregando = signal(true);
  protected readonly leituraDosFundamentos = acompanharLeitura({
    falha: this.fundamentosErro,
    pendente: this.fundamentosCarregando,
    recarregar: () => this.carregarFundamentos(),
    destino: () => document.getElementById('f-fundamentos-titulo'),
  });

  /**
   * Fundamento que o catálogo devolveu e este cliente não sabe enviar. Sem o
   * aviso, ele simplesmente não apareceria na tela.
   */
  readonly fundamentosNaoSuportados = signal<readonly string[]>([]);

  readonly form = new FormGroup({
    cobra: new FormControl<boolean | null>(null, { validators: [Validators.required] }),
    valor: new FormControl('', { nonNullable: true }),
  });

  readonly cobra = signal<boolean | null>(null);

  /** O hint do campo e a mensagem de recusa dizem o mesmo formato. */
  protected readonly formatoEsperado = FORMATO_VALOR_EM_REAIS;

  /** A escolha tem o mesmo texto no rádio da edição e na leitura da consulta. */
  protected readonly rotulosDeCobranca = {
    cobra: 'Este processo cobra taxa',
    gratuito: 'Este processo é gratuito',
  } as const;

  readonly declaracaoDeCobranca = computed(() => {
    const cobra = this.cobra();
    if (cobra === null) return null;
    return cobra ? this.rotulosDeCobranca.cobra : this.rotulosDeCobranca.gratuito;
  });

  /** O valor gravado em reais; texto que não é valor aparece como foi escrito. */
  readonly valorDaTaxa = computed(() => {
    const texto = this.store.draft().pagamento.valor;
    const valor = analisarValorEmReais(texto);
    return valor === null ? texto : `R$ ${formatarValorEmReais(valor)}`;
  });

  /**
   * O nome de cada fundamento reconhecido. Sem o catálogo carregado, o código gravado
   * aparece no lugar, para a consulta não esconder o que o processo declara.
   */
  readonly nomesDosFundamentosSelecionados = computed(() => {
    const nomePorCodigo = new Map(this.fundamentos().map((item) => [item.codigo, item.nome]));
    return this.selecionados().map((codigo) => nomePorCodigo.get(codigo) ?? codigo);
  });

  /** Fundamentos escolhidos, na ordem do catálogo. */
  readonly selecionados = computed(() => this.store.draft().pagamento.fundamentos);

  /**
   * Pendência do grupo de fundamentos, acesa por `validar()` e apagada assim
   * que o operador marca o primeiro. Vive aqui, e não em `selecionados()`,
   * porque o passo não pode nascer vermelho: quem abre o passo 3 ainda não
   * teve chance de escolher.
   */
  readonly fundamentosInvalidos = signal(false);

  constructor() {
    inject(GravacaoDoProcesso, { optional: true })
      ?.gravacaoConfirmadaNaRepeticao.pipe(takeUntilDestroyed())
      .subscribe((aviso) => {
        if (aviso.recurso === 'taxa') this.limparErroDeGravacao();
      });
    this.carregarFundamentos();
    this.acompanharRecusas();
    this.acompanharFormulario();
    effect(() => this.limparRecusasAoTrocarProcesso());
    effect(() => this.aplicarPermissaoDeEdicao());
    effect(() => this.reconciliarComORascunho());
  }

  private acompanharRecusas(): void {
    this.form.controls.cobra.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((cobra) => {
        this.limparRecusa('cobra');
        if (cobra !== true) {
          this.limparRecusa('valor');
          this.limparRecusa('fundamentos');
        }
      });
    this.form.controls.valor.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.limparRecusa('valor'));
  }

  private limparRecusasAoTrocarProcesso(): void {
    this.store.geracao();
    untracked(() => this.recusas.set(new Map()));
  }

  private acompanharFormulario(): void {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((valor) => {
      this.cobra.set(valor.cobra ?? null);
      if (valor.cobra !== true) this.fundamentosInvalidos.set(false);
      this.store.patchObjectSection(
        'pagamento',
        coerenteComADeclaracao(valor.cobra ?? null, valor.valor ?? ''),
      );
    });
  }

  private aplicarPermissaoDeEdicao(): void {
    if (this.parada.parada()) this.form.disable({ emitEvent: false });
    else this.form.enable({ emitEvent: false });
  }

  /**
   * A pendência é do que o operador deixou de preencher, não do editor. O
   * rascunho trocar — outro processo, ou o mesmo reidratado — significa que
   * ela passou a acusar dados que ninguém validou; hidratar com
   * `emitEvent: false` não alcança a limpeza do `valueChanges`, então ela
   * fica aqui. Reconciliar com o rascunho corrente, em vez de apagar sempre,
   * preserva o vermelho legítimo enquanto o operador não corrige.
   */
  private reconciliarComORascunho(): void {
    const pagamento = this.store.draft().pagamento;
    this.cobra.set(pagamento.cobra);
    this.fundamentosInvalidos.update((invalido) => invalido && fundamentoSemSelecao(pagamento));
    this.form.patchValue({ cobra: pagamento.cobra, valor: pagamento.valor }, { emitEvent: false });
  }

  carregarFundamentos(): void {
    this.fundamentosCarregando.set(true);
    this.fundamentosErro.set(null);
    this.api
      .listarFundamentosIsencao()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        if (isApiOk(resultado)) this.guardarFundamentos(resultado.data);
        else this.fundamentosErro.set(this.problemI18n.resolve(resultado.problem).title);
        this.fundamentosCarregando.set(false);
      });
  }

  private guardarFundamentos(oferecidos: readonly FundamentoIsencaoDto[]): void {
    const conhecidos: FundamentoOferecivel[] = [];
    const desconhecidos: string[] = [];
    for (const fundamento of oferecidos) {
      const codigo = decodificarFundamento(fundamento.codigo);
      if (codigo === null) {
        desconhecidos.push(fundamento.nome);
        continue;
      }
      conhecidos.push({ ...fundamento, codigo });
    }
    this.fundamentos.set(conhecidos);
    this.fundamentosNaoSuportados.set(desconhecidos);
  }

  estaSelecionado(codigo: FundamentoIsencaoCodigo): boolean {
    return this.selecionados().includes(codigo);
  }

  /**
   * A lista de fundamentos não é controle do formulário, então o `disable` do
   * formulário não a alcança. A pendência acende na validação e apaga assim que
   * ela deixa de existir: deixar o vermelho aceso depois de o operador escolher
   * faria a tela acusar um erro que ele já corrigiu.
   */
  alternarFundamento(codigo: FundamentoIsencaoCodigo): void {
    if (this.parada.parada()) return;
    this.limparRecusa('fundamentos');
    const proximos = alternarFundamentoEscolhido(this.selecionados(), codigo);
    this.store.patchObjectSection('pagamento', { fundamentos: proximos });
    if (proximos.length > 0) this.fundamentosInvalidos.set(false);
  }

  /**
   * Sem diálogo de confirmação, ao contrário da identificação: lá o clique cria
   * campos que o contrato não deixa alterar, e aqui a declaração pode ser
   * refeita enquanto o processo for rascunho.
   */
  rotuloDeAvanco(): string {
    return 'Gravar e avançar';
  }

  /**
   * Grava a declaração ao concluir o passo. O processo já existe aqui — ele é
   * criado na identificação, que é o passo anterior. O comando não sai de um
   * passo que a validação recusaria: sem isso, um texto que não é valor viraria
   * `null` no envio e o servidor recusaria "cobra sem valor" sem apontar o campo.
   */
  async persistir(): Promise<ValidacaoDoPasso> {
    const processoId = this.store.processoSeletivoId();
    if (processoId === null) {
      return {
        valid: false,
        messages: ['O cadastro do processo precisa estar concluído antes de declarar a taxa.'],
      };
    }
    this.recusas.set(new Map());
    const conferencia = this.validar();
    if (!conferencia.valid) return conferencia;
    return this.gravarDeclaracao(processoId);
  }

  private async gravarDeclaracao(processoId: string): Promise<ValidacaoDoPasso> {
    const pagamento = this.store.draft().pagamento;
    this.limparErroDeGravacao();
    const resultado = await gravarNoPasso(this.store, () =>
      this.cadastro.definirTaxaInscricao(processoId, comandoDaTaxa(pagamento)),
    );
    if (respostaFoiDescartada(resultado)) return resultado;
    if (resultado.ok) return { valid: true };
    return this.apresentarRecusa(resultado.problem);
  }

  private limparErroDeGravacao(): void {
    this.erroDeGravacao.set(null);
  }

  private apresentarRecusa(problema: ProblemDetails): ValidacaoDoPasso {
    // Na falha do servidor (5xx) as causas não descrevem o que a pessoa preencheu.
    const causas = problema.status >= 500 ? [] : (problema.errors ?? []);
    const { porCampo, gerais } = distribuirCausas(causas, (c) => this.campoDaRecusa(c));
    this.recusas.set(
      new Map(
        [...porCampo].map(([campo, causas]) => [campo, [...new Set(causas.map((c) => c.message))]]),
      ),
    );
    const mensagens = [...new Set(gerais.map((c) => c.message))];
    if (!causas.length) mensagens.push(this.problemI18n.resolve(problema).title);
    this.erroDeGravacao.set(mensagens.join(' ') || null);
    if (!mensagens.length) mensagens.push('Confira os campos indicados.');
    return recusaDoServidor(problema, mensagens);
  }

  private campoDaRecusa(campo: string): string | null {
    const nome = campo.toLowerCase().startsWith('fundamentos[')
      ? 'fundamentos'
      : campo.toLowerCase();
    return nome === 'cobra' ||
      (this.store.draft().pagamento.cobra && ['valor', 'fundamentos'].includes(nome))
      ? nome
      : null;
  }

  validar(): ValidacaoDoPasso {
    const pagamento = this.store.draft().pagamento;
    this.fundamentosInvalidos.set(fundamentoSemSelecao(pagamento));
    return validarDeclaracaoDaTaxa(pagamento);
  }
}

/** Fundamento do catálogo cujo código este cliente sabe enviar. */
interface FundamentoOferecivel extends Omit<FundamentoIsencaoDto, 'codigo'> {
  readonly codigo: FundamentoIsencaoCodigo;
}

/**
 * O catálogo devolve `codigo` como texto livre, enquanto a gravação aceita
 * apenas o vocabulário fechado. Sem traduzir, um código novo no servidor
 * chegaria ao comando e seria recusado no envio, não na escolha.
 */
function decodificarFundamento(codigo: string): FundamentoIsencaoCodigo | null {
  const conhecidos: readonly string[] = Object.values(FundamentoIsencao);
  return conhecidos.includes(codigo) ? (codigo as FundamentoIsencaoCodigo) : null;
}

/**
 * Declarar gratuidade apaga valor, fundamentos e confirmação: o agregado recusa
 * a combinação, e mantê-los no rascunho faria a revisão anunciar uma cobrança
 * que não seria gravada.
 */
function coerenteComADeclaracao(
  cobra: boolean | null,
  valor: string,
): Partial<WizardDraft['pagamento']> {
  return cobra === true ? { cobra, valor } : { cobra, valor: '', fundamentos: [] };
}
