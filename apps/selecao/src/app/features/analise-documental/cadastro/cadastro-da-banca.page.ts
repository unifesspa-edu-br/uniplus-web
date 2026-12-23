import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@uniplus/shared-ui/components';

import { localDaRota } from '../local-da-rota';
import { DevolucaoDoCadastro } from '../parecer/devolucao-do-cadastro';
import { EnvioDoParecer } from '../parecer/envio-do-parecer';
import { EstadoDoParecer } from '../parecer/estado-do-parecer';
import { PreenchimentoDoParecerComponent } from '../parecer/preenchimento-do-parecer.component';
import { RegistroDoParecerComponent } from '../parecer/registro-do-parecer.component';
import { TextoNaoRegistradoComponent } from '../parecer/texto-nao-registrado.component';
import { rotaDaAnaliseDocumental } from '../rota-da-analise-documental';
import { CadastroAbertoComponent } from './cadastro-aberto.component';

@Component({
  selector: 'sel-cadastro-da-banca-page',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    CadastroAbertoComponent,
    PreenchimentoDoParecerComponent,
    RegistroDoParecerComponent,
    TextoNaoRegistradoComponent,
  ],
  providers: [DevolucaoDoCadastro, EnvioDoParecer, EstadoDoParecer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-page-header heading="Cadastro para análise">
      <div uiPageActions>
        <a class="btn btn--tertiary" [routerLink]="rotaDaLista()">Voltar aos cadastros da banca</a>
      </div>
    </ui-page-header>
    <sel-cadastro-aberto
      [local]="local()"
      [avaliacaoId]="avaliacaoId()"
      [documentosNaAcao]="preenchimento.preenche()"
    >
      <sel-registro-do-parecer avisosDoCadastro />
      <sel-preenchimento-do-parecer #preenchimento />
      <sel-texto-nao-registrado
        aposARetirada
        [textos]="estado.textos()"
        [textoDoAceite]="estado.textoDoAceite()"
      />
    </sel-cadastro-aberto>
  `,
})
export class CadastroDaBancaPage {
  private readonly parametros = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly preenchimento = viewChild.required(PreenchimentoDoParecerComponent);
  protected readonly estado = inject(EstadoDoParecer);
  protected readonly local = computed(() => localDaRota(this.parametros()));
  protected readonly avaliacaoId = computed(() => this.parametros().get('avaliacaoId') ?? '');
  protected readonly rotaDaLista = computed(() => rotaDaAnaliseDocumental(this.local()));

  confirmarSaida(): boolean {
    return this.preenchimento().confirmarSaida();
  }
}
