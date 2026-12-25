import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { PessoaDaPortariaDto } from '@uniplus/shared-data/selecao';
import { formatarTelefone } from '@uniplus/shared-utils';

/** O que se pode fazer com uma pessoa da portaria. */
export interface AcaoNaPessoa {
  readonly tipo: 'contato';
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
                  @if (pessoa.retiradaEm === null) {
                    <button
                      type="button"
                      class="btn btn--tertiary btn--sm"
                      (click)="acao.emit({ tipo: 'contato', pessoa })"
                    >
                      Alterar contato<span class="sr-only"> de {{ pessoa.nome }}</span>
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

  protected bancas({ bancas, retiradaEm }: PessoaDaPortariaDto): string {
    if (retiradaEm !== null) return 'Retirada da portaria';
    return bancas.map(({ nome }) => nome ?? 'Banca sem nome').join('; ') || 'Nenhuma';
  }
}
