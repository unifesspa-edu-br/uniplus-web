import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { ParticipanteDaSessaoDto } from '@uniplus/shared-data/selecao';

import { identificacaoDaPessoa } from './identificacao-da-pessoa';
import type { LinhaDaSessao } from './linha-da-sessao';
import { MarcacaoDePessoas, type PessoaMarcada } from './marcacao-de-pessoas';

/**
 * Quem está na sessão. Na presencial, quem agenda pode marcar cada pessoa para passar a outra
 * sessão, se a API o permitir. Na videoconferência a própria sessão é que se altera.
 */
@Component({
  selector: 'sel-participantes-da-sessao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './participantes-da-sessao.component.html',
})
export class ParticipantesDaSessaoComponent {
  readonly linha = input.required<LinhaDaSessao>();
  readonly podeAgendar = input(false);

  protected readonly marcacao = inject(MarcacaoDePessoas);
  protected readonly identificacao = identificacaoDaPessoa;
  private readonly passagem = computed(() => {
    const { forma, acoes } = this.linha().sessao;
    const oferece = this.podeAgendar() && forma.codigo === 'PRESENCIAL';
    return oferece ? acoes?.passarParticipantes : undefined;
  });
  protected readonly marcavel = computed(() => this.passagem() !== undefined);
  protected readonly motivo = computed(() => {
    const passagem = this.passagem();
    if (!passagem || passagem.permitida) return null;
    return passagem.motivo ?? 'Ninguém pode sair desta sessão.';
  });
  protected readonly idDoMotivo = computed(() => `sel-passar-${this.linha().sessao.id}`);

  protected impedida(convocacaoId: string): boolean {
    if (this.motivo() !== null) return true;
    return this.marcacao.cheia() && !this.marcacao.marcada(convocacaoId);
  }

  protected alternar(pessoa: ParticipanteDaSessaoDto): void {
    this.marcacao.alternar(this.marcada(pessoa));
  }

  private marcada(pessoa: ParticipanteDaSessaoDto): PessoaMarcada {
    const { convocacaoId, numeroInscricao, nome, participacaoId } = pessoa;
    const { id: sessaoDeOrigemId, chamadaId } = this.linha().sessao;
    return {
      convocacaoId,
      chamadaId,
      numeroInscricao,
      nome,
      participacaoAnteriorId: participacaoId,
      sessaoDeOrigemId,
    };
  }
}
