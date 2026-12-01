import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DrawerComponent } from '@uniplus/shared-ui/components';
import { EdicaoDosDados } from './edicao-dos-dados';
import { DadoCriacaoComponent } from './dado-criacao.component';
import { DadoEdicaoComponent } from './dado-edicao.component';

/**
 * O drawer único do dado: a criação e, logo depois dela, a edição do dado criado. Um só drawer
 * mantém o foco devolvido ao botão que o abriu, e o derivado categórico recebe os valores e depois
 * as regras sem fechar nem reabrir.
 */
@Component({
  selector: 'cfg-dado-drawer',
  imports: [DrawerComponent, DadoCriacaoComponent, DadoEdicaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dado-drawer.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
})
export class DadoDrawerComponent {
  protected readonly edicao = inject(EdicaoDosDados);
  /** Fechar pelo X, por Esc ou fora do drawer fica recusado enquanto uma escrita está em curso. */
  protected readonly fechavel = computed(
    () => !this.edicao.criando() && !this.edicao.editor.bloqueado(),
  );
}
