import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  FalhaDeLeituraComponent,
  ValorEmConsultaComponent,
  ValorLegivelDirective,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import type { ConfirmacaoDeGravacao } from '../../passo-do-wizard';
import { provePassoDoWizard } from '../../passo-do-wizard';
import { ValidacaoDoPasso } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { paradaDaEdicaoDoPasso } from '../../shared/motivo-da-indisponibilidade/parada-da-edicao-do-passo';
import { razaoDaEdicaoParada } from '../../shared/motivo-da-indisponibilidade/razao-da-edicao-parada';
import { TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS } from '../../shared/motivo-da-indisponibilidade/texto-do-carregamento-dos-catalogos-de-regras';
import { bloqueiosDaFormula, IDS_DOS_MOTIVOS_DA_FORMULA } from './razoes-da-formula';
import { leituraDoCampoDecimal } from '../../shared/numero-do-campo';
import { LeituraDoCadastroDePesos } from '../classificacao/leitura-do-cadastro-de-pesos.service';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { GravacaoDaClassificacao } from '../classificacao/gravacao-da-classificacao.service';
import type { ControleDoCatalogo } from '../classificacao/recusas-do-catalogo';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';
import {
  REGRA_CALCULO_IMPORTADA,
  classificacaoUsaFormulaLocal,
  divisorDaMediaValido,
  exigeResolucaoPesoAreaEnem,
  mensagensDeClassificacaoBase,
  pendenciasDaClassificacaoBase,
} from '../classificacao/classificacao-para-comando';
import { declaraEdicoesDoEnem, rotuloDaEdicao } from '../classificacao/edicoes-do-enem';
import {
  FORMATO_DA_ESCALA_DA_NOTA_FINAL,
  escalaDaNotaFinalIlegivel,
  leituraDaEscalaDaNotaFinal,
} from '../../shared/escala-da-nota-final';
import {
  lerChaveDaRegra,
  regrasEscolhiveis,
  rotuloDaRegraEscolhida,
} from '../classificacao/regra-escolhivel';
import { EdicoesDoEnemComponent } from './edicoes-do-enem.component';
import { PesoPorAreaComponent } from './peso-por-area.component';
import { RecusasDoControleComponent } from './recusas-do-controle.component';

const ID_DO_CAMPO_ESCALA = 'f-escala-nota-final';
const REGRA_DE_ARREDONDAMENTO_SEM_ESCOLHA = {
  regraArredondamentoCodigo: '',
  regraArredondamentoVersao: '',
};

type ControleDaFormula = Extract<
  ControleDoCatalogo,
  'regraCalculo' | 'regraArredondamento' | 'regraOrdemAlocacao'
>;

const ID_DO_SELETOR: Readonly<Record<ControleDaFormula, string>> = {
  regraCalculo: 'f-regra-calculo',
  regraArredondamento: 'f-regra-arredondamento',
  regraOrdemAlocacao: 'f-ordem-alocacao',
};

/**
 * Fórmula, precisão e ordem de alocação da classificação (UNI-REQ-0482).
 *
 * Os passos Fórmula e Eliminação gravam o mesmo comando, `PUT …/classificacao`, com o que o
 * rascunho tem nos dois: este passo envia as regras de eliminação que a Eliminação já coletou,
 * vazias enquanto ela não foi preenchida.
 *
 * A classificação é bimodal: sob `CLASSIFICACAO_IMPORTADA`, precisão e eliminação não se
 * aplicam e a seção some em vez de ficar desabilitada, porque o que o operador vê tem de bater
 * com o que será enviado (`null` nos dois campos).
 *
 * A resolução de Peso por Área segue a mesma regra: a seção aparece só quando a classificação a
 * exige.
 */
@Component({
  selector: 'sel-step-formula',
  standalone: true,
  imports: [
    FalhaDeLeituraComponent,
    ValorLegivelDirective,
    ValorEmConsultaComponent,
    EdicoesDoEnemComponent,
    PesoPorAreaComponent,
    RecusasDoControleComponent,
  ],
  templateUrl: './formula.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provePassoDoWizard(FormulaPassoComponent)],
})
export class FormulaPassoComponent {
  readonly gravaAClassificacao = true as const;
  readonly store = inject(ProcessoSeletivoStore);
  readonly catalogos = inject(CatalogosDeClassificacao);
  private readonly parada = paradaDaEdicaoDoPasso();
  readonly idsDosMotivos = IDS_DOS_MOTIVOS_DA_FORMULA;
  readonly bloqueios = bloqueiosDaFormula({
    edicaoParada: razaoDaEdicaoParada(this.parada.parada, this.parada.idDoMotivo),
    catalogosCarregando: this.catalogos.formula.carregando,
  });
  readonly textoDoCarregamentoDosCatalogos = TEXTO_DO_CARREGAMENTO_DOS_CATALOGOS_DE_REGRAS;
  readonly invalidFields = signal<ReadonlySet<string>>(new Set());

  readonly idDoCampoEscala = ID_DO_CAMPO_ESCALA;
  readonly formatoDaEscala = FORMATO_DA_ESCALA_DA_NOTA_FINAL;

  /** O candidato escolhe a edição na inscrição, entre as que o processo aceita. */
  readonly declaraEdicoes = computed(() => declaraEdicoesDoEnem(this.store.draft()));
  readonly edicoes = computed(() => this.store.draft().classificacao.edicoesEnem);
  readonly rotuloDaEdicao = rotuloDaEdicao;

  readonly exigeResolucao = computed(() =>
    exigeResolucaoPesoAreaEnem(this.store.draft().classificacao),
  );

  /** Sem a resolução na tela, a recusa pelo desempate aparece junto da caixa do ENEM. */
  readonly recusaDoDesempateForaDaResolucao = computed(() =>
    this.exigeResolucao() ? null : this.store.classificacao.recusaPeloDesempatePorArea(),
  );

  private readonly cadastroDePesos = inject(LeituraDoCadastroDePesos);
  private readonly gravacao = inject(GravacaoDaClassificacao);

  constructor() {
    this.cadastroDePesos.iniciarLeitura();
    this.catalogos.formula.carregar();
  }

  /**
   * Marcada como baseada em ENEM, mas com a nota importada pronta: não há pesos a aplicar, e
   * a tela diz por que o seletor não aparece em vez de sumir com ele em silêncio.
   */
  readonly enemComNotaImportada = computed(() => {
    const classificacao = this.store.draft().classificacao;
    return (
      classificacao.baseadoEmEnem && classificacao.regraCalculoCodigo === REGRA_CALCULO_IMPORTADA
    );
  });

  /**
   * O que aparece sob a escala: o texto que não é número, depois de "Próximo"; senão a recusa da
   * gravação (escala que não é maior que zero) ou a pendência de publicação, que só vale enquanto
   * o campo está vazio.
   */
  readonly erroDaEscala = computed<string | null>(() => {
    const texto = this.store.draft().classificacao.escalaNotaFinal;
    if (this.invalidFields().has('escalaNotaFinal') && escalaDaNotaFinalIlegivel(texto)) {
      return FORMATO_DA_ESCALA_DA_NOTA_FINAL;
    }
    if (this.store.classificacao.recusaDaEscalaDaNotaFinal() !== null) {
      return this.store.classificacao.recusaDaEscalaDaNotaFinal();
    }
    return this.store.classificacao.escalaDaNotaFinalPendente() && texto.trim() === ''
      ? 'Declare a escala da nota final para publicar o processo.'
      : null;
  });

  readonly recusaDasCasas = this.store.classificacao.recusaDasCasasArredondamento.asReadonly();

  readonly descricaoDaEscala = computed(() => {
    return idsDeDescricao(
      this.erroDaEscala() !== null ? `${ID_DO_CAMPO_ESCALA}-erro` : null,
      `${ID_DO_CAMPO_ESCALA}-dica`,
    );
  });

  readonly usaFormulaLocal = computed(() =>
    classificacaoUsaFormulaLocal(this.store.draft().classificacao.regraCalculoCodigo),
  );

  readonly regrasCalculo = computed(() => {
    const classificacao = this.store.draft().classificacao;
    return regrasEscolhiveis(
      this.catalogos.regrasCalculo(),
      classificacao.regraCalculoCodigo,
      classificacao.regraCalculoVersao,
    );
  });

  readonly regrasArredondamento = computed(() => {
    const classificacao = this.store.draft().classificacao;
    return regrasEscolhiveis(
      this.catalogos.regrasArredondamento(),
      classificacao.regraArredondamentoCodigo,
      classificacao.regraArredondamentoVersao,
    );
  });

  readonly regrasOrdemAlocacao = computed(() => {
    const classificacao = this.store.draft().classificacao;
    return regrasEscolhiveis(
      this.catalogos.regrasOrdemAlocacao(),
      classificacao.regraOrdemAlocacaoCodigo,
      classificacao.regraOrdemAlocacaoVersao,
    );
  });

  readonly leitura = computed(() => {
    const classificacao = this.store.draft().classificacao;
    return {
      regraCalculo: rotuloDaRegraEscolhida(this.regrasCalculo()),
      regraArredondamento: rotuloDaRegraEscolhida(this.regrasArredondamento()),
      casasDecimais: leituraDoCampoDecimal(classificacao.casasArredondamento),
      ordemAlocacao: rotuloDaRegraEscolhida(this.regrasOrdemAlocacao()),
      escalaNotaFinal: leituraDaEscalaDaNotaFinal(classificacao.escalaNotaFinal),
    };
  });

  /**
   * Aviso antecipado do que a Eliminação vai recusar ao gravar: sob fórmula
   * local, sem etapa que componha a nota o divisor da média fica zero. Não
   * bloqueia este passo — só a Eliminação o confere —, mas avisa aqui porque
   * é onde o operador acabou de escolher a fórmula.
   */
  readonly avisoDeDivisorInvalido = computed(
    () => this.usaFormulaLocal() && !divisorDaMediaValido(this.store.draft().cronograma.etapas),
  );

  /** As recusas que a API fez à regra escolhida no seletor, para mostrar junto dele. */
  recusasDe(controle: ControleDaFormula): readonly RecusaDoCampo[] {
    return this.gravacao.recusasDoControle(controle);
  }

  temRecusa(controle: ControleDaFormula): boolean {
    return this.recusasDe(controle).length > 0;
  }

  /** O seletor só aponta a região da recusa quando há recusa a ler. */
  descricaoDaRecusa(controle: ControleDaFormula): string | null {
    return this.temRecusa(controle) ? `${ID_DO_SELETOR[controle]}-erro` : null;
  }

  escolherRegraCalculo(valor: string): void {
    const { codigo, versao } = lerChaveDaRegra(valor);
    this.gravacao.esquecerRecusasDoControle('regraCalculo');
    this.store.classificacao.esquecerRecusaPeloDesempate();
    if (codigo === '') this.limparRegraCalculo();
    else this.trocarRegraCalculo(codigo, versao);
    this.descartarRecusaQueNaoSeAplica();
  }

  private limparRegraCalculo(): void {
    this.store.patchObjectSection('classificacao', {
      regraCalculoCodigo: '',
      regraCalculoVersao: '',
    });
  }

  /**
   * A troca de ramo (local ↔ importada) não some com o que o operador já digitou do outro lado — o
   * mapeador para o comando é quem decide o que enviar. Só a saída explícita do formulário local
   * zera o arredondamento aqui, para o `<select>` não continuar mostrando uma escolha que o ramo
   * atual não usa.
   */
  private trocarRegraCalculo(codigo: string, versao: string): void {
    const local = classificacaoUsaFormulaLocal(codigo);
    this.store.patchObjectSection('classificacao', {
      regraCalculoCodigo: codigo,
      regraCalculoVersao: versao,
      ...(local ? {} : REGRA_DE_ARREDONDAMENTO_SEM_ESCOLHA),
    });
    if (!local) {
      this.store.classificacao.recusaDaEscalaDaNotaFinal.set(null);
      this.gravacao.esquecerRecusasDoControle('regraArredondamento');
    }
  }

  escolherRegraArredondamento(valor: string): void {
    const { codigo, versao } = lerChaveDaRegra(valor);
    this.gravacao.esquecerRecusasDoControle('regraArredondamento');
    this.store.patchObjectSection('classificacao', {
      regraArredondamentoCodigo: codigo,
      regraArredondamentoVersao: versao,
    });
  }

  alterarCasasArredondamento(valor: string): void {
    this.store.patchObjectSection('classificacao', { casasArredondamento: valor });
    // A recusa julgou o valor de antes; o novo ainda não foi ao servidor.
    this.store.classificacao.recusaDasCasasArredondamento.set(null);
  }

  alterarEscalaNotaFinal(valor: string): void {
    this.store.patchObjectSection('classificacao', { escalaNotaFinal: valor });
    // A recusa julgou o valor de antes; o novo ainda não foi ao servidor.
    this.store.classificacao.recusaDaEscalaDaNotaFinal.set(null);
  }

  escolherRegraOrdemAlocacao(valor: string): void {
    const { codigo, versao } = lerChaveDaRegra(valor);
    this.gravacao.esquecerRecusasDoControle('regraOrdemAlocacao');
    this.store.patchObjectSection('classificacao', {
      regraOrdemAlocacaoCodigo: codigo,
      regraOrdemAlocacaoVersao: versao,
    });
  }

  aoAlternarBaseadoEmEnem(evento: Event): void {
    if (evento.target instanceof HTMLInputElement)
      this.alternarBaseadoEmEnem(evento.target.checked);
  }

  /**
   * Desmarcar o ENEM é desistir da resolução: a escolha sai do rascunho, e remarcar pede uma nova.
   * A troca de regra de cálculo, ao contrário, guarda a escolha como guarda o outro ramo.
   */
  alternarBaseadoEmEnem(checked: boolean): void {
    this.store.patchObjectSection('classificacao', {
      baseadoEmEnem: checked,
      ...(checked ? {} : { resolucaoPesoAreaEnem: '' }),
    });
    this.store.classificacao.esquecerRecusaPeloDesempate();
    this.descartarRecusaQueNaoSeAplica();
  }

  /**
   * Fora da classificação que exige a resolução o comando envia `null`, e a recusa guardada julgou
   * uma escolha que deixou de ser enviada: voltar a exigi-la leva a escolha ao servidor de novo.
   */
  private descartarRecusaQueNaoSeAplica(): void {
    if (exigeResolucaoPesoAreaEnem(this.store.draft().classificacao)) return;
    this.store.classificacao.descartarRecusas();
  }

  rotuloDeAvanco(): string {
    return 'Gravar e avançar';
  }

  /** Sem confirmação quando o passo não valida: `persistir()` mostra a recusa sem chamar a API. */
  confirmacaoDeGravacao(): ConfirmacaoDeGravacao | null {
    return this.validar().valid ? this.gravacao.confirmacao() : null;
  }

  /** Grava a classificação inteira, depois de conferir o passo. */
  persistir(): Promise<ValidacaoDoPasso> {
    const conferencia = this.validar();
    return conferencia.valid ? this.gravacao.gravar('formula') : Promise.resolve(conferencia);
  }

  /**
   * Validação declarativa — acionada pela page ao clicar em "Gravar e avançar". Os campos
   * destacados e as mensagens vêm de `pendenciasDaClassificacaoBase`, a mesma fonte que a
   * Eliminação usa — as duas gravam o comando inteiro e não podem divergir sobre o que conta como
   * válido aqui.
   */
  validar(): ValidacaoDoPasso {
    this.invalidFields.set(this.camposInvalidos());

    const messages = [
      ...mensagensDeClassificacaoBase(
        this.store.draft().classificacao,
        this.cadastroDePesos.resolucaoForaDoCadastro,
      ),
    ];
    return messages.length ? { valid: false, messages } : { valid: true };
  }

  private camposInvalidos(): ReadonlySet<string> {
    return new Set(
      pendenciasDaClassificacaoBase(
        this.store.draft().classificacao,
        this.cadastroDePesos.resolucaoForaDoCadastro,
      ).map((pendencia) => pendencia.campo),
    );
  }
}
