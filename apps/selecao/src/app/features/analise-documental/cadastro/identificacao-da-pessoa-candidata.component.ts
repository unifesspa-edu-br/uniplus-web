import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import { NOME_NAO_DISPONIVEL } from '../linha-do-cadastro';

export type IdentificacaoDaPessoaCandidata = Pick<
  CadastroAbertoDto,
  'numeroInscricao' | 'nome' | 'nomeCivil' | 'nomeSocial'
>;

/** De quem é o que está em tela. */
@Component({
  selector: 'sel-identificacao-da-pessoa-candidata',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'form-grid form-grid--1col' },
  template: `
    <ui-valor-em-consulta rotulo="Número da inscrição" [valor]="pessoa().numeroInscricao" />
    <ui-valor-em-consulta rotulo="Nome" [seVazio]="nomeNaoDisponivel" [valor]="pessoa().nome" />
    <ui-valor-em-consulta rotulo="Nome civil" [valor]="pessoa().nomeCivil" />
    @if (pessoa().nomeSocial; as nomeSocial) {
      <ui-valor-em-consulta rotulo="Nome social" [valor]="nomeSocial" />
    }
  `,
})
export class IdentificacaoDaPessoaCandidataComponent {
  readonly pessoa = input.required<IdentificacaoDaPessoaCandidata>();
  protected readonly nomeNaoDisponivel = NOME_NAO_DISPONIVEL;
}
