import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';

/**
 * Onde a sessão acontece: o local, na presencial, ou a forma, na videoconferência, com os links já
 * informados. O endereço deles não chega à agenda.
 */
@Component({
  selector: 'sel-local-da-sessao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sessao().local; as local) {
      <span>{{ local }}</span>
    } @else if (links().length > 0) {
      <ul class="table-responsive__pilha m-0 list-none p-0">
        @for (link of links(); track $index) {
          <li>{{ link }}</li>
        }
      </ul>
    } @else {
      <span>{{ sessao().forma.rotulo }}</span>
    }
  `,
})
export class LocalDaSessaoComponent {
  readonly sessao = input.required<SessaoAgendadaDto>();
  protected readonly links = computed(() =>
    this.salas().length > 0
      ? this.salas()
      : [
          this.sessao().linkDaEntrevistaInformado ? 'Link da entrevista: informado' : null,
          this.sessao().linkDaDiscussaoInformado ? 'Link da discussão: informado' : null,
        ].filter((informado) => informado !== null),
  );
  protected readonly salas = computed(() => {
    const sessao = this.sessao();
    return [
      linhaDaSala('entrevista', sessao.salaDaEntrevista, sessao.convitesDaEntrevista),
      linhaDaSala('discussão', sessao.salaDaDiscussao, sessao.convitesDaDiscussao),
    ].filter((linha) => linha !== null);
  });
}

const SITUACOES: Record<string, string> = {
  PRONTA: 'pronta',
  NAO_CRIADA: 'não criada',
  POR_CANCELAR: 'cancelamento pendente',
  CANCELADA: 'cancelada',
  LINK_INFORMADO: 'link informado à mão',
};
export function salaEstaSendoCriada(sala: SessaoAgendadaDto['salaDaEntrevista']): boolean {
  return !!sala && ['POR_CRIAR', 'AGUARDANDO_CONFERENCIA', 'CONFIGURANDO'].includes(sala.codigo);
}
const CONVITES: Record<string, string> = {
  POR_ENVIAR: 'convites por enviar',
  ENVIADOS: 'convites enviados',
  ENVIADOS_SEM_TODA_A_BANCA:
    'convites enviados, mas falta o e-mail da Unifesspa de alguém da banca',
  NAO_ENVIADOS: 'convites não enviados',
};

function linhaDaSala(
  nome: string,
  sala: SessaoAgendadaDto['salaDaEntrevista'],
  convites: SessaoAgendadaDto['convitesDaEntrevista'],
): string | null {
  if (!sala) return null;
  const situacao = salaEstaSendoCriada(sala) ? 'criando' : (SITUACOES[sala.codigo] ?? sala.rotulo);
  const envio =
    sala.codigo === 'PRONTA' && convites ? `, ${CONVITES[convites.codigo] ?? convites.rotulo}` : '';
  return `Sala da ${nome}: ${situacao}${envio}`;
}
