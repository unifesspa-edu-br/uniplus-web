import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ConsequenciaDoDescumprimentoCodigo } from '@uniplus/shared-data/selecao';
import {
  NormasDoDocumentoComponent,
  type TextosDasNormas,
} from '@uniplus/shared-inscricao/formulario';
import {
  AjudaDaOpcaoComponent,
  RecusaDoCampoComponent,
  type RecusaDoCampo,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import type { OpcaoDeConsequencia } from '../../cronograma/catalogos/opcao-de-consequencia';
import type { BaseLegalConfig } from '../../../processo-seletivo.models';

@Component({
  selector: 'sel-consequencia-e-normas',
  imports: [AjudaDaOpcaoComponent, NormasDoDocumentoComponent, RecusaDoCampoComponent],
  templateUrl: './consequencia-e-normas.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsequenciaENormasComponent {
  readonly idDaConsequencia = input.required<string>();
  readonly idDasNormas = input.required<string>();
  readonly recusasDasNormas = input<readonly RecusaDoCampo[]>([]);
  readonly recusasDaConsequencia = input<readonly RecusaDoCampo[]>([]);
  readonly consequencia = input.required<string>();
  readonly bases = input.required<readonly BaseLegalConfig[]>();
  readonly opcoes = input.required<readonly OpcaoDeConsequencia[]>();
  readonly ajudaDocumento = input(false);
  protected readonly opcaoDaOrientacao = computed(() =>
    this.ajudaDocumento()
      ? this.opcoes().find(
          (opcao) => opcao.valor === ConsequenciaDoDescumprimentoCodigo.SEM_EFEITO_NO_RESULTADO,
        )
      : undefined,
  );
  protected readonly descricao = computed(
    () => this.opcoes().find((opcao) => opcao.valor === this.consequencia())?.descricao,
  );
  protected readonly descritoPor = computed(() =>
    idsDeDescricao(
      this.opcaoDaOrientacao() ? this.idDaConsequencia() + '-orientacao' : null,
      this.descricao() ? this.idDaConsequencia() + '-ajuda' : null,
      this.recusasDaConsequencia().length ? this.idDaConsequencia() + '-recusas' : null,
    ),
  );
  readonly obrigatorio = input(true);
  readonly desabilitado = input(false);
  readonly idDoMotivo = input<string | null>(null);
  protected readonly idsDaDescricaoDasNormas = computed(() =>
    idsDeDescricao(
      this.recusasDasNormas().length ? this.idDasNormas() + '-recusas' : null,
      this.desabilitado() ? this.idDoMotivo() : null,
    ),
  );
  readonly referenciaDaNorma = input('Norma que exige o documento');
  readonly consequenciaChange = output<string>();
  readonly basesChange = output<readonly BaseLegalConfig[]>();
  protected readonly textos = computed<Partial<TextosDasNormas>>(() => ({
    referencia: this.referenciaDaNorma(),
    placeholderReferencia: 'Lei 12.711/2012, art. 3º',
    abrangencia: 'Alcance da norma',
    situacao: 'Identificação da norma',
    observacao: 'Observação',
    observacaoOculta: ' sobre a norma',
    observacaoSufixo: ' (opcional)',
    placeholderObservacao: 'O que esta norma exige, em uma linha',
    acrescentar: 'Acrescentar outra norma',
    remover: 'Remover esta norma',
    removerAcessivel: '',
  }));
}
