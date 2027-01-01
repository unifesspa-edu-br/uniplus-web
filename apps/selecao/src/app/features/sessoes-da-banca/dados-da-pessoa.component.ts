import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ConvocacaoSemSessaoDto, ParticipanteDaSessaoDto } from '@uniplus/shared-data/selecao';

@Component({
  selector: 'sel-dados-da-pessoa',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pessoa().curso; as curso) {
      <div>Curso: {{ curso }}</div>
    }
    @if (pessoa().cidadeDoLocalDeOferta; as cidade) {
      <div>Local de oferta: {{ cidade }}</div>
    }
    @if (pessoa().gmail; as gmail) {
      <div>
        Gmail: {{ gmail }}
        @if (pessoa().gmailConfirmado === true) {
          <span>— confirmado pela pessoa</span>
        } @else if (pessoa().gmailConfirmado === false) {
          <span>— ainda não confirmado pela pessoa</span>
        }
      </div>
    }
    @if (pessoa().modalidade; as modalidade) {
      <div>Modalidade: {{ modalidade.nome }}</div>
    }
    @if (pessoa().deficiencias; as deficiencias) {
      <div>
        Deficiência declarada:
        @for (deficiencia of deficiencias; track deficiencia.codigo; let ultima = $last) {
          {{ deficiencia.nome }}{{ ultima ? '' : ', ' }}
        } @empty {
          Não declarou deficiência
        }
      </div>
    }
  `,
})
export class DadosDaPessoaComponent {
  readonly pessoa = input.required<ConvocacaoSemSessaoDto | ParticipanteDaSessaoDto>();
}
