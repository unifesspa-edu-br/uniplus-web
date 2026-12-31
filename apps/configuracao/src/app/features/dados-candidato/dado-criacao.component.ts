import { idsDeDescricao, textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { ID_DO_TIPO_DE_DADO_DA_CRIACAO } from './ids-do-dado';
import { acompanharTiposDoDado } from './leituras-do-dado';
import { VOCABULARIO_DE_TIPOS_DO_DADO } from '@uniplus/shared-data/configuracao';
import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  FalhaDeLeituraDoCampoComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import { bloquearEnvio } from './bloquear-envio';
import { DadoProtecaoDaDefinicaoComponent } from './dado-protecao-da-definicao.component';
import { lerVocabularioDoDado } from './vocabulario-do-dado';
import { EdicaoDosDados } from './edicao-dos-dados';
import { LIMITE_DO_CODIGO_DO_DADO, CampoDaCriacao, mensagemDoCampo } from './dado-candidato-form';
import {
  ROTULO_DO_COMPONENTE_PADRAO,
  dadosDeMembroAgregaveis,
  resumoDoAgregado,
} from './dado-candidato.regras';
import { ID_DO_DADO_DE_MEMBRO, ID_DO_PONTO_DE_RESOLUCAO_DA_CRIACAO } from './ids-do-dado';
import { lerCatalogoDeDados, lerTiposDeFase } from './leituras-do-dado';

/**
 * O formulário de criação do dado, com o rodapé do drawer. Existe só com o drawer aberto em
 * criação, então as fases e o catálogo de dados de membro são lidos de novo a cada abertura: o dado
 * de membro pode ter sido criado há pouco.
 */
@Component({
  selector: 'cfg-dado-criacao',
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    FalhaDeLeituraComponent,
    FalhaDeLeituraDoCampoComponent,
    IndicadorDaLeituraDirective,
    SpinnerComponent,
    DadoProtecaoDaDefinicaoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dado-criacao.component.html',
  styleUrl: './dado-drawer.css',
})
export class DadoCriacaoComponent {
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly ajudaDoCodigo = textoDoFormatoDoCodigo(LIMITE_DO_CODIGO_DO_DADO);
  protected readonly tiposDoDado = inject(VOCABULARIO_DE_TIPOS_DO_DADO);
  protected readonly leituraDosTipos = acompanharTiposDoDado(ID_DO_TIPO_DE_DADO_DA_CRIACAO);

  constructor() {
    this.tiposDoDado.carregar();
  }

  private readonly edicao = inject(EdicaoDosDados);

  protected readonly avisoDoNome = this.edicao.ligacaoDoCodigo.avisoDoNome;
  protected readonly form = this.edicao.form;
  protected readonly dep = this.edicao.dependencias;
  protected readonly salvando = this.edicao.criando;
  protected readonly fases = lerTiposDeFase(
    () => true,
    () => document.getElementById(ID_DO_PONTO_DE_RESOLUCAO_DA_CRIACAO),
  );
  protected readonly catalogo = lerCatalogoDeDados(() => this.dep.agregado(), {
    assunto: 'dados de membro',
    consequencia:
      'Sem o catálogo de dados não é possível escolher o dado de membro que o agregado resume.',
    destino: () => document.getElementById(ID_DO_DADO_DE_MEMBRO),
  });

  protected readonly hipoteses = lerVocabularioDoDado(
    'hipoteses-legais-tratamento',
    'as hipóteses legais',
    'cfg-dado-hipoteses',
  );
  private readonly acompanharHipoteses = effect(() => {
    const leitura = this.hipoteses.vocabulario;
    const itens = leitura.carregando() || leitura.erro() !== null ? null : leitura.itens();
    this.dep.vocabularioDasHipoteses.set(itens);
  });
  /** Enquanto a lista não chega, a hipótese já escolhida continua entre as opções. */
  protected readonly opcoesDasHipoteses = computed(() => {
    const codigo = this.dep.valores().hipoteseLegal;
    if (this.dep.vocabularioDasHipoteses() !== null || !codigo) return this.dep.hipoteses();
    return [{ valor: codigo, rotulo: codigo }];
  });
  protected readonly cardinalidades = lerVocabularioDoDado(
    'quantidades-de-valores',
    'as quantidades de valores',
    'cfg-dado-cardinalidades',
  );
  protected readonly fontes = lerVocabularioDoDado(
    'fontes-valores-dado',
    'as fontes de valores',
    'cfg-dado-fontes',
  );
  protected readonly formatos = lerVocabularioDoDado(
    'formatos-texto',
    'os formatos de texto',
    'cfg-dado-formatos',
  );
  protected readonly escopos = lerVocabularioDoDado(
    'escopos-dado',
    'os escopos',
    'cfg-dado-escopos',
  );
  protected readonly componentes = lerVocabularioDoDado(
    'componentes-de-exibicao',
    'os componentes de exibição',
    'cfg-dado-componente',
  );
  protected readonly rotuloDoPadrao = ROTULO_DO_COMPONENTE_PADRAO;
  protected readonly resumo = resumoDoAgregado;

  protected readonly erro = this.edicao.erro;
  protected readonly anuncio = this.edicao.anuncioDaCriacao;
  protected readonly dadosDeMembro = computed(() => dadosDeMembroAgregaveis(this.catalogo.itens()));
  protected readonly membroEscolhido = computed(
    () =>
      this.dadosDeMembro().find((dado) => dado.codigo === this.dep.valores().dadoDeMembro) ?? null,
  );
  protected readonly rotuloDoBotao = computed(() =>
    this.salvando() ? 'Criando...' : 'Criar dado',
  );

  private readonly foco = acompanharFocoDoEnvio({
    salvando: this.salvando,
    aberto: this.edicao.aberto,
  });

  protected erroDoCampo(campo: CampoDaCriacao): string | null {
    return mensagemDoCampo(this.form.controls[campo]);
  }

  protected nomeDaFase(codigo: string): string {
    return this.fases.itens().find((fase) => fase.codigo === codigo)?.nome ?? codigo;
  }

  protected cancelar(): void {
    this.edicao.fechar();
  }

  protected aoClicarEmCriar(evento: Event): void {
    bloquearEnvio(evento, this.salvando());
  }

  protected aoEnviar(): void {
    this.edicao.criar();
    if (this.form.invalid) this.foco.focarPrimeiroInvalido();
  }
}
