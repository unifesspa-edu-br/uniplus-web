import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { TestRequest } from '@angular/common/http/testing';
import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';
import { passarOTempo } from '@uniplus/shared-testing';

import { CadastroAbertoComponent } from './cadastro-aberto.component';
import { LOCAL, TelaDoCadastro, URL_DO_CADASTRO, cadastroAberto } from './cadastro.testing';
import { ConferenciaComGravacaoComponent } from './conferencia-com-gravacao.component';
import { ESPERA_PARA_JUNTAR_MUDANCAS_EM_MS, GravacaoDoRascunho } from './gravacao-do-rascunho';
import { GravarOQueFaltaComponent } from './gravar-o-que-falta.component';
import { LeituraDoCadastro } from './leitura-do-cadastro';
import { ligarORascunhoALeitura } from './ligacao-do-rascunho';

const URL_DO_RASCUNHO = `${URL_DO_CADASTRO}/rascunho-da-conferencia`;

@Component({
  selector: 'sel-trabalho-de-teste',
  standalone: true,
  imports: [ConferenciaComGravacaoComponent, GravarOQueFaltaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (leitura.cadastro(); as cadastro) {
      @for (id of [cadastro.avaliacaoId]; track id) {
        <sel-conferencia-com-gravacao [itens]="cadastro.itensDeConferencia" />
        <sel-gravar-o-que-falta />
      }
    }
  `,
})
class TrabalhoDeTesteComponent {
  protected readonly leitura = inject(LeituraDoCadastro);

  constructor() {
    ligarORascunhoALeitura(inject(GravacaoDoRascunho), this.leitura);
  }
}

@Component({
  selector: 'sel-pagina-de-teste',
  standalone: true,
  imports: [CadastroAbertoComponent, TrabalhoDeTesteComponent],
  providers: [GravacaoDoRascunho],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sel-cadastro-aberto [local]="local" [avaliacaoId]="avaliacaoId()">
      <sel-trabalho-de-teste />
    </sel-cadastro-aberto>
  `,
})
class PaginaDeTesteComponent {
  readonly avaliacaoId = input('a1');
  protected readonly local = LOCAL;
}

export const ITENS = [
  { chave: 'c1', texto: 'Item um' },
  { chave: 'c2', texto: 'Item dois' },
  { chave: 'c3', texto: 'Item três' },
];

export function comItens(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  return cadastroAberto({ itensDeConferencia: ITENS, ...parcial });
}

/** Um cadastro com a lista de conferência que grava o que se marca. */
export class TelaDaGravacao extends TelaDoCadastro<PaginaDeTesteComponent> {
  constructor() {
    super(PaginaDeTesteComponent, comItens);
  }

  gravacao(): GravacaoDoRascunho {
    return this.fixture.debugElement.injector.get(GravacaoDoRascunho);
  }

  leitura(): LeituraDoCadastro {
    const cadastro = this.fixture.debugElement.query(
      (elemento) => elemento.name === 'sel-cadastro-aberto',
    );
    return cadastro.injector.get(LeituraDoCadastro);
  }

  grupo(indice: number): HTMLFieldSetElement {
    return this.todos<HTMLFieldSetElement>('fieldset')[indice];
  }

  opcao(indice: number, qual: number): HTMLInputElement {
    return this.grupo(indice).querySelectorAll('input')[qual];
  }

  async marcar(indice: number, qual = 0): Promise<void> {
    this.opcao(indice, qual).click();
    await this.assentar();
  }

  async aguardarOEnvio(): Promise<void> {
    await passarOTempo(ESPERA_PARA_JUNTAR_MUDANCAS_EM_MS);
    await this.assentar();
  }

  envio(): TestRequest {
    return this.http.expectOne(URL_DO_RASCUNHO);
  }

  semEnvio(): void {
    this.http.expectNone(URL_DO_RASCUNHO);
  }

  async gravado(pedido: TestRequest, versao = 'v1'): Promise<void> {
    pedido.flush({
      versaoDasMarcacoes: versao,
      gravadoEm: '2027-02-01T12:00:00Z',
      itensSemMarcacao: [],
    });
    await this.assentar();
  }

  async semResposta(pedido: TestRequest): Promise<void> {
    pedido.error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await this.assentar();
  }
}
