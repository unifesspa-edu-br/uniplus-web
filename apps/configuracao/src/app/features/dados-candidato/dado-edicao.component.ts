import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  effect,
  inject,
  Injector,
  untracked,
} from '@angular/core';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { focoEstaLivre } from '../../shared/foco';
import { SituacaoDaAprovacaoComponent } from '../../shared/protecao-do-catalogo';
import { EdicaoDosDados } from './edicao-dos-dados';
import { EdicaoDoDado } from './edicao-do-dado';
import { DadoDefinicaoComponent } from './dado-definicao.component';
import { DadoDescritivoComponent } from './dado-descritivo.component';
import { DadoRegrasComponent } from './dado-regras.component';
import { DadoValoresComponent } from './dado-valores.component';
import { ID_DO_INICIO_DA_EDICAO } from './ids-do-dado';

/**
 * A edição de um dado do catálogo, com o rodapé do drawer: nome e descrição sempre; a definição,
 * os valores e as regras padrão quando o dado os tem (o derivado categórico precisa dos valores
 * antes das regras, porque a regra contribui um deles). O dado de sistema só altera nome,
 * descrição, componente e proteção de dados.
 */
@Component({
  selector: 'cfg-dado-edicao',
  imports: [
    TituloDoAvisoPipe,
    AlertComponent,
    FalhaDeLeituraComponent,
    DadoDefinicaoComponent,
    DadoDescritivoComponent,
    DadoRegrasComponent,
    DadoValoresComponent,
    IndicadorDaLeituraDirective,
    SituacaoDaAprovacaoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dado-edicao.component.html',
  styleUrl: './dado-drawer.css',
})
export class DadoEdicaoComponent {
  protected readonly edicao = inject(EdicaoDoDado);
  protected readonly leitura = this.edicao.leitura;
  private readonly dados = inject(EdicaoDosDados);
  private readonly injector = inject(Injector);

  /**
   * A falha de leitura troca o formulário pelo aviso: o foco vai a ele, para não cair no corpo da
   * página. Se o foco já está dentro do aviso (o "Tentar novamente" de uma nova falha), fica onde está.
   */
  private readonly focoNoAviso = effect(() => {
    if (this.leitura.erroDeCarga() === null) return;
    untracked(() =>
      afterNextRender(
        () => {
          const aviso = document.getElementById('cfg-dado-erro-de-carga');
          if (!aviso?.contains(document.activeElement)) aviso?.focus();
        },
        { injector: this.injector },
      ),
    );
  });

  protected readonly idDoInicio = ID_DO_INICIO_DA_EDICAO;

  /** Criado o dado, o botão de criar sai da tela; o foco recomeça no início da edição quando o dado chega. */
  private readonly focoNoDadoCriado = effect(() => {
    if (!this.dados.focoNoDadoCriado() || this.leitura.dado() === null) return;
    untracked(() => {
      this.dados.focoNoDadoCriado.set(false);
      afterNextRender(
        () => {
          if (focoEstaLivre()) document.getElementById(ID_DO_INICIO_DA_EDICAO)?.focus();
        },
        { injector: this.injector },
      );
    });
  });

  protected fechar(): void {
    this.dados.fechar();
  }
}
