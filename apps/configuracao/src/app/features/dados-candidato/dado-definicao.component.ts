import { ID_DO_TIPO_DE_DADO_DA_DEFINICAO } from './ids-do-dado';
import { acompanharTiposDoDado } from './leituras-do-dado';
import { VOCABULARIO_DE_TIPOS_DO_DADO } from '@uniplus/shared-data/configuracao';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  FalhaDeLeituraDoCampoComponent,
  IndicadorDaLeituraDirective,
  RecolhivelComponent,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { mensagemDeErroDoControle } from '../../shared/formulario';
import { bloquearEnvio } from './bloquear-envio';
import { comOpcaoAtual, lerVocabularioDoDado } from './vocabulario-do-dado';
import { EdicaoDoDado } from './edicao-do-dado';
import { eixosSomenteLeitura } from './eixos-somente-leitura';
import { DadoProtecaoDaDefinicaoComponent } from './dado-protecao-da-definicao.component';
import { ROTULO_DO_COMPONENTE_PADRAO } from './dado-candidato.regras';
import { ID_DO_SALVAR_DA_DEFINICAO } from './ids-do-dado';

type CampoDaDefinicao = keyof EdicaoDoDado['definicao']['controls'];

/**
 * A definição do dado: o que o tipo dele deixa editar, a proteção de dados e as recusas da API.
 * O dado de sistema só altera a proteção; os demais dados só leem.
 */
@Component({
  selector: 'cfg-dado-definicao',
  imports: [
    TituloDoAvisoPipe,
    NgTemplateOutlet,
    ReactiveFormsModule,
    AlertComponent,
    FalhaDeLeituraComponent,
    FalhaDeLeituraDoCampoComponent,
    IndicadorDaLeituraDirective,
    DadoProtecaoDaDefinicaoComponent,
    RecolhivelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dado-definicao.component.html',
  styleUrl: './dado-edicao.css',
})
export class DadoDefinicaoComponent {
  protected readonly tiposDoDado = inject(VOCABULARIO_DE_TIPOS_DO_DADO);
  protected readonly leituraDosTipos = acompanharTiposDoDado(ID_DO_TIPO_DE_DADO_DA_DEFINICAO);

  constructor() {
    this.tiposDoDado.carregar();
  }

  private readonly edicao = inject(EdicaoDoDado);

  protected readonly leitura = this.edicao.leitura;
  protected readonly dado = this.leitura.dado;
  protected readonly comOpcaoAtual = comOpcaoAtual;
  protected readonly form = this.edicao.definicao;
  protected readonly dep = this.edicao.dependencias;
  protected readonly bloqueado = this.edicao.bloqueado;
  protected readonly citacoes = this.edicao.recusaDaDefinicao.citacoes;
  protected readonly recusa = this.edicao.recusaDaDefinicao.semControle;
  protected readonly fases = this.leitura.fases;
  protected readonly eixosSomenteLeitura = computed(() =>
    eixosSomenteLeitura(this.dado(), this.leitura.tipo()),
  );

  protected readonly opcoesDasHipoteses = computed(() => {
    const opcoes = this.dep.hipoteses();
    const codigo = this.dep.valores().hipoteseLegal;
    if (this.dep.vocabularioDasHipoteses() !== null || !codigo) return opcoes;
    const atual = this.dado()?.definicao.protecao.hipoteseLegal;
    return [{ valor: codigo, rotulo: atual?.codigo === codigo ? atual.rotulo : codigo }];
  });

  protected readonly idDoSalvar = ID_DO_SALVAR_DA_DEFINICAO;
  protected readonly hipoteses = lerVocabularioDoDado(
    'hipoteses-legais-tratamento',
    'as hipóteses legais',
    'cfg-dado-def-hipoteses',
  );
  private readonly acompanharHipoteses = effect(() => {
    const leitura = this.hipoteses.vocabulario;
    const itens = leitura.carregando() || leitura.erro() !== null ? null : leitura.itens();
    this.dep.vocabularioDasHipoteses.set(itens);
  });
  protected readonly cardinalidades = lerVocabularioDoDado(
    'quantidades-de-valores',
    'as quantidades de valores',
    'cfg-dado-def-cardinalidades',
  );
  protected readonly fontes = lerVocabularioDoDado(
    'fontes-valores-dado',
    'as fontes de valores',
    'cfg-dado-def-fontes',
  );
  protected readonly formatos = lerVocabularioDoDado(
    'formatos-texto',
    'os formatos de texto',
    'cfg-dado-def-formatos',
  );
  protected readonly escopos = lerVocabularioDoDado(
    'escopos-dado',
    'os escopos',
    'cfg-dado-def-escopos',
  );
  protected readonly rotuloDoPadrao = ROTULO_DO_COMPONENTE_PADRAO;

  protected erroDoCampo(campo: CampoDaDefinicao): string | null {
    return mensagemDeErroDoControle(this.form.controls[campo]);
  }

  protected descritor(campo: CampoDaDefinicao): string | null {
    return this.erroDoCampo(campo) ? `cfg-dado-def-${campo}-erro` : null;
  }

  protected salvar(): void {
    this.edicao.salvarDefinicao();
  }

  protected aoClicarEmSalvar(evento: Event): void {
    bloquearEnvio(evento, this.bloqueado());
  }
}
