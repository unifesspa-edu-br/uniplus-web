import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { PessoaDaPortariaDto } from '@uniplus/shared-data/selecao';
import { formatarTelefone } from '@uniplus/shared-utils';

import { descricaoDasBancas } from './bancas-da-pessoa';

/** O que se pode fazer com uma pessoa da portaria. */
export interface AcaoNaPessoa {
  readonly tipo: 'contato' | 'abrir-termo' | 'termo' | 'retirar';
  readonly pessoa: PessoaDaPortariaDto;
}

/** Quem consta na portaria: contato, situação do termo e as bancas em que está. */
@Component({
  selector: 'sel-tabela-de-pessoas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pessoas().length === 0) {
      <p>Nenhuma pessoa nesta portaria.</p>
    } @else {
      <div
        class="table-responsive"
        role="region"
        tabindex="0"
        [attr.aria-label]="'Pessoas da portaria ' + numeroDaPortaria()"
      >
        <table>
          <caption class="sr-only">
            Pessoas da portaria
            {{
              numeroDaPortaria()
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">Nome</th>
              <th scope="col">Contato</th>
              <th scope="col">Termo</th>
              <th scope="col">Bancas</th>
              <th scope="col">Ações</th>
            </tr>
          </thead>
          <tbody>
            @for (pessoa of pessoas(); track pessoa.id) {
              <tr>
                <th scope="row">{{ pessoa.nome }}</th>
                <td>{{ contato(pessoa) }}</td>
                <td>{{ termo(pessoa) }}</td>
                <td>{{ bancas(pessoa) }}</td>
                <td>
                  @if (podeAbrirTermo() && temTermoVerificado(pessoa)) {
                    <button
                      type="button"
                      class="btn btn--tertiary btn--sm"
                      [attr.aria-disabled]="abrindo() === pessoa.id ? 'true' : null"
                      [attr.aria-busy]="abrindo() === pessoa.id ? 'true' : null"
                      (click)="acao.emit({ tipo: 'abrir-termo', pessoa })"
                    >
                      Abrir termo<span class="sr-only"> de {{ pessoa.nome }} em nova aba</span>
                    </button>
                  }
                  @if (podeEnviarTermo(pessoa)) {
                    <button
                      type="button"
                      class="btn btn--tertiary btn--sm"
                      (click)="acao.emit({ tipo: 'termo', pessoa })"
                    >
                      Enviar termo<span class="sr-only"> de {{ pessoa.nome }}</span>
                    </button>
                  }
                  @if (pessoa.retiradaEm === null) {
                    <button
                      type="button"
                      class="btn btn--tertiary btn--sm"
                      (click)="acao.emit({ tipo: 'contato', pessoa })"
                    >
                      Alterar contato<span class="sr-only"> de {{ pessoa.nome }}</span>
                    </button>
                    <button
                      type="button"
                      class="btn btn--tertiary btn--sm"
                      (click)="acao.emit({ tipo: 'retirar', pessoa })"
                    >
                      Retirar<span class="sr-only"> {{ pessoa.nome }} da portaria</span>
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class TabelaDePessoasComponent {
  readonly pessoas = input.required<readonly PessoaDaPortariaDto[]>();
  readonly numeroDaPortaria = input.required<string>();
  readonly podeAbrirTermo = input(false);
  /** A pessoa cujo termo está sendo pedido. */
  readonly abrindo = input<string | null>(null);
  readonly acao = output<AcaoNaPessoa>();

  protected contato({ telefone, email }: PessoaDaPortariaDto): string {
    const partes = [formatarTelefone(telefone), email ?? ''].filter((parte) => parte !== '');
    return partes.join(' · ') || 'Não informado';
  }

  protected termo(pessoa: PessoaDaPortariaDto): string {
    const situacao = pessoa.situacaoDoTermo?.rotulo ?? 'Sem termo';
    const motivo = pessoa.motivoDaRecusaDoTermo?.rotulo;
    return motivo === undefined ? situacao : `${situacao}: ${motivo}`;
  }

  protected temTermoVerificado({ situacaoDoTermo }: PessoaDaPortariaDto): boolean {
    return situacaoDoTermo?.codigo === 'VERIFICADO';
  }

  protected podeEnviarTermo({ situacaoDoTermo, retiradaEm }: PessoaDaPortariaDto): boolean {
    const falta = situacaoDoTermo === null || situacaoDoTermo.codigo === 'RECUSADO';
    return retiradaEm === null && falta;
  }

  protected bancas({ bancas, retiradaEm }: PessoaDaPortariaDto): string {
    if (retiradaEm !== null) return 'Retirada da portaria';
    return descricaoDasBancas(bancas) || 'Nenhuma';
  }
}
