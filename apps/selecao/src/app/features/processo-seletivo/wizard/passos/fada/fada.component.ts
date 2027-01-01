import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ProblemI18nService, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  IndicadorDaLeituraDirective,
  FalhaDeLeituraComponent,
  FalhaDeLeituraDoCampoComponent,
  RecusaDoCampoComponent,
  RolagemFocavelDirective,
  ValorEmConsultaComponent,
  ValorLegivelDirective,
  type RecusaDoCampo,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { PASSO_FORMULARIO } from '../../processo-seletivo.data';
import { ValidacaoDoPasso } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import type { ConfirmacaoDeGravacao } from '../../passo-do-wizard';
import { provePassoDoWizard } from '../../passo-do-wizard';
import { bloqueioComMotivo } from '../../shared/bloqueio-com-motivo';
import { paradaDaEdicaoDoPasso } from '../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS } from '../../shared/motivo-da-indisponibilidade/texto-do-carregamento-dos-catalogos-de-regras';
import {
  bloqueiosDosCatalogosDoFada,
  IDS_DO_MOTIVO_DO_FADA,
  TEXTO_DAS_BASES_LEGAIS_CARREGANDO,
} from './motivo-do-bloqueio-do-fada';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { gravarNoPasso, RESPOSTA_DESCARTADA } from '../../shared/gravacao/gravacao-no-passo';
import { recusaDoServidor } from '../../shared/gravacao/recusa-do-servidor';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { CatalogoDeFases } from '../cronograma/catalogos/catalogo-de-fases.service';
import { CatalogoDeDados } from '../cronograma/catalogos/catalogo-de-dados.service';
import { conteudoDaInscricao } from '../formulario/formularios-do-rascunho';
import { fasesQueColetamInscricao } from '../../shared/descricao-da-fase';
import { leituraDoCampoDecimal } from '../../shared/numero-do-campo';
import {
  lerChaveDaRegra,
  nomeDaRegraEscolhida,
  regrasEscolhiveis,
} from '../classificacao/regra-escolhivel';
import { BasesLegaisDoFada } from './bases-legais-do-fada.service';
import { confirmacaoDoFada } from './confirmacao-do-fada';
import { comoComandoDoFada } from './fada-para-comando';
import { type CampoDoFada, recusaDoFada } from './recusa-do-fada';
import { MENSAGEM_SEM_REGRA, validarFada } from './validacao-do-fada';
import {
  type NomeDoDado,
  citaDadoDeElegibilidade,
  dadosDeElegibilidade,
  rotuloDoDado,
} from './dado-de-elegibilidade';

const MENSAGEM_SEM_CADASTRO =
  'O cadastro do processo precisa estar concluído antes de configurar o Fator de Atenuação.';

/**
 * FADA (`PUT …/fada`) — o processo declara se aplica o Fator de Atenuação ou não, e a
 * ausência da configuração só significa "sem Fator de Atenuação" quando a declaração é falsa. Não existe
 * "BONUS-NENHUM". Reconstrução conforme o contrato: nenhum campo da tela anterior (`tipo`,
 * `valor`, `criterio`, `modalidades`) tem correspondente aqui.
 */
@Component({
  selector: 'sel-step-fada',
  standalone: true,
  imports: [
    IndicadorDaLeituraDirective,
    FalhaDeLeituraComponent,
    FalhaDeLeituraDoCampoComponent,
    RecusaDoCampoComponent,
    ValorLegivelDirective,
    ReactiveFormsModule,
    RolagemFocavelDirective,
    ValorEmConsultaComponent,
  ],
  templateUrl: './fada.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [BasesLegaisDoFada, provePassoDoWizard(FadaPassoComponent)],
})
export class FadaPassoComponent {
  readonly store = inject(ProcessoSeletivoStore);
  readonly catalogos = inject(CatalogosDeClassificacao);
  private readonly catalogoDeFases = inject(CatalogoDeFases);
  private readonly catalogoDeDados = inject(CatalogoDeDados);
  protected readonly basesLegais = inject(BasesLegaisDoFada);
  protected readonly parada = paradaDaEdicaoDoPasso();
  protected readonly bloqueios = bloqueiosDosCatalogosDoFada(
    this.parada,
    this.catalogos,
    this.basesLegais,
  );
  protected readonly navegacao = bloqueioComMotivo([
    { ativa: this.store.operacaoEmAndamento, valor: this.parada.idDoMotivo },
  ]);
  protected readonly ids = IDS_DO_MOTIVO_DO_FADA;
  protected readonly textoDasRegras = TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS;
  protected readonly textoDasBasesLegais = TEXTO_DAS_BASES_LEGAIS_CARREGANDO;
  private readonly destroyRef = inject(DestroyRef);
  private readonly cadastro = inject(CadastroInicial);
  private readonly problemI18n = inject(ProblemI18nService);

  /**
   * A resposta de aplicar ou não o FADA. O rascunho do store é a fonte da verdade: o controle
   * grava nele ao mudar e o acompanha quando o rascunho é hidratado ou a edição é bloqueada.
   */
  readonly aplica = new FormControl<boolean | null>(null);

  private assinarConfirmacoes(): void {
    inject(GravacaoDoProcesso, { optional: true })
      ?.gravacaoConfirmadaNaRepeticao.pipe(takeUntilDestroyed())
      .subscribe((aviso) => {
        if (aviso.recurso === 'fada') this.limparRecusas();
      });
  }

  private sincronizarAplicacao(): void {
    effect(() => {
      const aplica = this.store.draft().fada.aplica;
      if (this.aplica.value !== aplica) this.aplica.setValue(aplica, { emitEvent: false });
      const editavel = !this.parada.parada();
      if (editavel && this.aplica.disabled) this.aplica.enable({ emitEvent: false });
      if (!editavel && this.aplica.enabled) this.aplica.disable({ emitEvent: false });
    });
  }

  private limparRecusas(): void {
    this.recusasPorCampo.set(new Map());
  }

  constructor() {
    this.assinarConfirmacoes();

    this.aplica.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((aplica) => {
      this.store.patchObjectSection('fada', { aplica });
    });
    this.sincronizarAplicacao();

    this.catalogos.fada.carregar();
    this.catalogoDeDados.carregar();
  }

  readonly regrasFada = computed(() => {
    const fada = this.store.draft().fada;
    return regrasEscolhiveis(this.catalogos.regrasFada(), fada.regraCodigo, fada.regraVersao);
  });

  protected readonly mensagemDaRegraSemEscolha = MENSAGEM_SEM_REGRA;
  protected readonly regraSemEscolha = computed(() => {
    const { aplica, regraCodigo, regraVersao } = this.store.draft().fada;
    return aplica === true && (regraCodigo === '' || regraVersao === '');
  });

  /** As recusas da última gravação que ficam junto de cada campo do passo. */
  private readonly recusasPorCampo = signal<ReadonlyMap<CampoDoFada, readonly RecusaDoCampo[]>>(
    new Map(),
  );

  protected recusasDoCampo(campo: CampoDoFada): readonly RecusaDoCampo[] {
    return this.recusasPorCampo().get(campo) ?? [];
  }

  /** O `aria-describedby` do campo: a recusa do servidor, quando há, e os outros textos dele. */
  protected descritoPor(campo: CampoDoFada, ...outros: readonly (string | null)[]): string | null {
    const recusa = this.recusasDoCampo(campo).length > 0 ? `f-fada-${campo}-recusa` : null;
    return idsDeDescricao(...outros, recusa);
  }

  /** Os campos à vista, que podem mostrar a recusa junto de si; os outros a deixam na mensagem do passo. */
  private camposNaTela(): ReadonlySet<CampoDoFada> {
    if (this.store.draft().fada.aplica !== true) return new Set();
    const campos: CampoDoFada[] = ['regra', 'fator', 'teto', 'baseLegal'];
    return new Set(this.citaElegibilidade() ? [...campos, 'dadoElegibilidade'] : campos);
  }

  /** Leva ao passo em que o formulário de inscrição é montado, de onde saem as opções da escolha. */
  irParaFormularios(): void {
    this.store.goTo(PASSO_FORMULARIO);
  }

  /** Se o formulário de inscrição já tem algum item: a lista vazia, então, não é de formulário por montar. */
  readonly formularioMontado = computed(
    () => (this.formularioDaInscricao().itens ?? []).length > 0,
  );

  private readonly formularioDaInscricao = computed(() => {
    const draft = this.store.draft();
    const fases = fasesQueColetamInscricao(
      draft.cronograma.fases,
      this.catalogoDeFases.fasePorId(),
    );
    return conteudoDaInscricao(draft.formulario, fases);
  });

  /** Se o passo pede o dado que decide quem recebe o acréscimo. */
  readonly citaElegibilidade = computed(() => citaDadoDeElegibilidade(this.store.draft()));

  /** Os dados que podem decidir quem recebe o acréscimo, lidos do formulário de inscrição. */
  readonly dadosDeElegibilidade = computed(() =>
    dadosDeElegibilidade(
      this.formularioDaInscricao(),
      this.store.draft().formulario.derivacao,
      this.nomeDoDado(),
    ),
  );

  /** O nome de cada dado do candidato; sem leitura do cadastro, o código aparece sozinho. */
  private readonly nomeDoDado = computed<NomeDoDado>(() => {
    const nomes = new Map(this.catalogoDeDados.dados().map((dado) => [dado.codigo, dado.nome]));
    return (codigo) => nomes.get(codigo);
  });

  /** O dado fora do formulário, escrito como "Nome (CÓDIGO)" na opção mantida e no erro. */
  readonly rotuloDoDadoForaDoFormulario = computed(() => {
    const codigo = this.dadoEscolhidoForaDoFormulario();
    return codigo === null ? null : rotuloDoDado(codigo, this.nomeDoDado()(codigo));
  });

  /**
   * O dado escolhido que deixou de estar no formulário de inscrição como campo de sim ou não,
   * nem é mais derivado assim pelo processo. Fica visível para quem configura, em vez de sumir
   * do seletor.
   */
  readonly dadoEscolhidoForaDoFormulario = computed<string | null>(() => {
    const codigo = this.store.draft().fada.dadoElegibilidadeCodigo;
    if (codigo === '') return null;
    return this.dadosDeElegibilidade().some((dado) => dado.codigo === codigo) ? null : codigo;
  });

  /** O FADA como se lê em consulta, com o rótulo de cada escolha. */
  readonly leitura = computed(() => {
    const fada = this.store.draft().fada;
    const base = this.basesLegais.escolhiveis().find((item) => item.id === fada.baseLegalDoFadaId);
    return {
      aplicacao: aplicacaoEmConsulta(fada.aplica),
      regra: nomeDaRegraEscolhida(this.regrasFada()),
      fator: leituraDoCampoDecimal(fada.fator),
      teto: leituraDoCampoDecimal(fada.teto),
      baseLegal: base === undefined ? null : this.basesLegais.rotuloDaBaseLegal(base),
      dadoElegibilidade: this.leituraDoDadoDeElegibilidade(fada.dadoElegibilidadeCodigo),
    };
  });

  escolherRegra(valor: string): void {
    const { codigo, versao } = lerChaveDaRegra(valor);
    this.store.patchObjectSection('fada', { regraCodigo: codigo, regraVersao: versao });
    this.tirarRecusa('regra');
  }

  private leituraDoDadoDeElegibilidade(codigo: string): string | null {
    if (codigo === '') return null;
    const dado = this.dadosDeElegibilidade().find((item) => item.codigo === codigo);
    return dado?.rotulo ?? rotuloDoDado(codigo, this.nomeDoDado()(codigo));
  }

  escolherDadoDeElegibilidade(codigo: string): void {
    this.store.patchObjectSection('fada', { dadoElegibilidadeCodigo: codigo });
    this.tirarRecusa('dadoElegibilidade');
  }

  escolherBaseLegal(id: string): void {
    this.store.patchObjectSection('fada', { baseLegalDoFadaId: id });
    this.tirarRecusa('baseLegal');
  }

  escolherAplicacao(aplica: boolean): void {
    this.aplica.setValue(aplica);
  }

  alterarFator(fator: string): void {
    this.store.patchObjectSection('fada', { fator });
    this.tirarRecusa('fator');
  }

  alterarTeto(teto: string): void {
    this.store.patchObjectSection('fada', { teto });
    this.tirarRecusa('teto');
  }

  /** Editar um campo tira as recusas do servidor só dele; as dos outros campos ficam. */
  private tirarRecusa(campo: CampoDoFada): void {
    if (!this.recusasPorCampo().has(campo)) return;
    const restantes = new Map(this.recusasPorCampo());
    restantes.delete(campo);
    this.recusasPorCampo.set(restantes);
  }

  rotuloDeAvanco(): string {
    return 'Gravar e avançar';
  }

  confirmacaoDeGravacao(): ConfirmacaoDeGravacao | null {
    if (!this.validar().valid) return null;

    const fada = this.store.draft().fada;
    return confirmacaoDoFada({
      fada,
      nomeDaRegra: nomeDaRegraEscolhida(this.regrasFada()),
      identificacaoDaBaseLegal: this.basesLegais
        .escolhiveis()
        .find((base) => base.id === fada.baseLegalDoFadaId)?.identificacao,
      citaElegibilidade: this.citaElegibilidade(),
      dadoDeElegibilidade: this.leitura().dadoElegibilidade,
    });
  }

  /** Validação declarativa — acionada pela page ao clicar em "Próximo". */
  validar(): ValidacaoDoPasso {
    const messages = validarFada(this.store.draft().fada);
    return messages.length ? { valid: false, messages: [...messages] } : { valid: true };
  }

  /** Grava a declaração do Fator de Atenuação — aplica ou não, o passo sempre grava. */
  async persistir(): Promise<ValidacaoDoPasso> {
    const processoId = this.store.processoSeletivoId();
    if (processoId === null) return { valid: false, messages: [MENSAGEM_SEM_CADASTRO] };

    this.limparRecusas();
    const conferencia = this.validar();
    if (!conferencia.valid) return conferencia;

    return gravarNoPasso(this.store, () => this.gravarDeclaracao(processoId));
  }

  private async gravarDeclaracao(processoId: string) {
    const geracao = this.store.geracao();
    const resultado = await this.cadastro.definirFada(
      processoId,
      comoComandoDoFada(this.store.draft().fada),
    );

    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (resultado.ok) {
      this.limparRecusas();
      return { valid: true };
    }
    return this.recusar(resultado.problem);
  }

  private recusar(problema: ProblemDetails): ValidacaoDoPasso {
    const titulo = this.problemI18n.resolve(problema).title;
    const recusa = recusaDoFada(problema, titulo, this.camposNaTela());
    this.recusasPorCampo.set(recusa.porCampo);
    return recusaDoServidor(problema, recusa.mensagens);
  }
}

/** A declaração como se lê em consulta; sem resposta, o servidor ainda não a tem. */
function aplicacaoEmConsulta(aplica: boolean | null): string | null {
  if (aplica === null) return null;
  return aplica ? 'Aplicado neste processo' : 'Não aplicado neste processo';
}
