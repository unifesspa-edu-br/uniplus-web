import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FonteValoresDadoCodigo, OrigemDadoCodigo } from '@uniplus/shared-data/configuracao';
import { RecolhivelComponent, TagComponent } from '@uniplus/shared-ui/components';
import { mensagemDeErroDoControle } from '../../shared/formulario';
import { mensagemDeErroDoCampoComFormato } from '../../shared/formulario';
import { idsDeDescricao, textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { bloquearEnvio } from './bloquear-envio';
import { EdicaoDoDado } from './edicao-do-dado';
import { idDaAcaoDoValor, idDoValor } from './ids-do-dado';

type CampoDoValor = 'descricao' | 'orientacao';

/** Os valores de domínio do dado: corrigir, mover, desativar, reativar e acrescentar. */
@Component({
  selector: 'cfg-dado-valores',
  imports: [ReactiveFormsModule, RecolhivelComponent, TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dado-valores.component.html',
  styleUrl: './dado-edicao.css',
})
export class DadoValoresComponent {
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly edicao = inject(EdicaoDoDado);

  protected readonly dado = this.edicao.leitura.dado;
  protected readonly declarado = computed(
    () => this.dado()?.definicao.resolucao.origem.codigo === OrigemDadoCodigo.DECLARADO,
  );
  /** Os municípios da prova presencial: cada processo declara os seus, e esta tela não os cadastra. */
  protected readonly valoresDeCadaProcesso = computed(
    () =>
      this.dado()?.definicao.valores.fonte?.codigo ===
      FonteValoresDadoCodigo.MUNICIPIOS_PROVA_PRESENCIAL,
  );
  protected readonly temValores = this.edicao.leitura.temValores;
  protected readonly bloqueado = this.edicao.bloqueado;
  protected readonly editando = this.edicao.editando;
  protected readonly correcao = this.edicao.correcao;
  protected readonly novoValor = this.edicao.novoValor;
  protected readonly idDoValor = idDoValor;
  protected readonly idDaAcao = idDaAcaoDoValor;

  protected erroDaCorrecao(campo: CampoDoValor): string | null {
    return mensagemDeErroDoControle(this.correcao.controls[campo]);
  }

  protected erroDoNovoValor(campo: 'codigo' | CampoDoValor): string | null {
    if (campo === 'codigo') {
      return mensagemDeErroDoCampoComFormato(
        this.novoValor.controls.codigo,
        textoDoFormatoDoCodigo(50),
      );
    }
    return mensagemDeErroDoControle(this.novoValor.controls[campo]);
  }

  protected aoClicarEmEnviar(evento: Event): void {
    bloquearEnvio(evento, this.bloqueado());
  }
}
