import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ValorEmConsultaComponent, ValorLegivelDirective } from '@uniplus/shared-ui/components';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { AJUDA_DAS_OPCOES, AJUDA_DA_LISTA_DE_ESPERA, OPCOES_DE_CURSO } from '../opcoes-de-curso';
import { EstadoDoPassoDeVagas } from '../servicos/estado-do-passo-de-vagas';

/** O número de opções de curso que o candidato escolhe na inscrição. */
@Component({
  selector: 'sel-opcoes-de-curso',
  imports: [ValorLegivelDirective, ValorEmConsultaComponent],
  templateUrl: './opcoes-de-curso.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class OpcoesDeCursoComponent {
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly estado = inject(EstadoDoPassoDeVagas);
  protected readonly opcoesDeCurso = OPCOES_DE_CURSO;
  protected readonly ajudaDasOpcoes = AJUDA_DAS_OPCOES;
  protected readonly ajudaDaListaDeEspera = AJUDA_DA_LISTA_DE_ESPERA;

  protected alterarListaDeEspera(indicaCursoDaListaDeEspera: boolean): void {
    this.store.patchObjectSection('opcoesDeCurso', { indicaCursoDaListaDeEspera });
  }

  protected alterar(numero: string): void {
    this.store.patchObjectSection('opcoesDeCurso', { numero });
  }
}
