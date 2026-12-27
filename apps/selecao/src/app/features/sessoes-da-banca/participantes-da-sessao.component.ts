import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormaDaSessaoCodigo, type ParticipanteDaSessaoDto } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import { identificacaoDaPessoa } from './identificacao-da-pessoa';
import { DadosDaPessoaComponent } from './dados-da-pessoa.component';
import type { LinhaDaSessao } from './linha-da-sessao';
import { MarcacaoDePessoas, type PessoaMarcada } from './marcacao-de-pessoas';

/**
 * Quem está na sessão. Na presencial, quem agenda pode marcar cada pessoa para passar a outra
 * sessão, se a API o permitir. Na videoconferência a própria sessão é que se altera.
 */
@Component({
  selector: 'sel-participantes-da-sessao',
  standalone: true,
  imports: [DadosDaPessoaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './participantes-da-sessao.component.html',
})
export class ParticipantesDaSessaoComponent {
  readonly linha = input.required<LinhaDaSessao>();
  readonly podeAgendar = input(false);

  protected readonly marcacao = inject(MarcacaoDePessoas);
  protected readonly identificacao = identificacaoDaPessoa;
  protected readonly formatarData = formatarDataBr;
  private readonly passagem = computed(() => {
    const { forma, acoes } = this.linha().sessao;
    const oferece = this.podeAgendar() && forma.codigo === FormaDaSessaoCodigo.PRESENCIAL;
    return oferece ? acoes?.passarParticipantes : undefined;
  });
  protected readonly marcavel = computed(() => this.passagem() !== undefined);
  protected readonly motivo = computed(() => {
    const passagem = this.passagem();
    if (!passagem || passagem.permitida) return null;
    return passagem.motivo ?? 'Ninguém pode sair desta sessão.';
  });
  protected readonly idDoMotivo = computed(() => `sel-passar-${this.linha().sessao.id}`);

  protected motivoDaPessoa(pessoa: ParticipanteDaSessaoDto): string | null {
    if (pessoa.remarcar?.permitida !== false) return null;
    return pessoa.remarcar.motivo ?? 'Não é possível remarcar esta pessoa.';
  }

  protected impedida(pessoa: ParticipanteDaSessaoDto): boolean {
    if (this.motivo() !== null) return true;
    if (this.motivoDaPessoa(pessoa) !== null) return true;
    return this.marcacao.cheia() && !this.marcacao.marcada(pessoa.convocacaoId);
  }

  protected descricao(pessoa: ParticipanteDaSessaoDto): string | null {
    if (this.motivo() !== null) return this.idDoMotivo();
    if (this.motivoDaPessoa(pessoa) !== null) return `sel-remarcar-${pessoa.participacaoId}`;
    return this.impedida(pessoa) ? 'sessoes-limite' : null;
  }

  /** `aria-disabled` não segura o clique: a marca de quem está impedido é recusada aqui. */
  protected conferir(evento: Event, pessoa: ParticipanteDaSessaoDto): void {
    if (this.impedida(pessoa)) evento.preventDefault();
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
      exigeMotivoDaRemarcacao: pessoa.remarcar?.exigeMotivoDaRemarcacao === true,
    };
  }
}
