import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { PessoaDaPortariaDto } from '@uniplus/shared-data/selecao';
import { formatarTelefone } from '@uniplus/shared-utils';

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
            </tr>
          </thead>
          <tbody>
            @for (pessoa of pessoas(); track pessoa.id) {
              <tr>
                <th scope="row">{{ pessoa.nome }}</th>
                <td>{{ contato(pessoa) }}</td>
                <td>{{ termo(pessoa) }}</td>
                <td>{{ bancas(pessoa) }}</td>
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
