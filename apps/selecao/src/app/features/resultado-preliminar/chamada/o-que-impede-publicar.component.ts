import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ImpedimentoDoResultado } from '@uniplus/shared-data/selecao';

const AVISAR_A_EQUIPE = 'Avise a equipe do sistema.';
const RESULTADO = 'uniplus.selecao.resultado_da_chamada.';
const DOCUMENTO = 'uniplus.selecao.documento_do_resultado.';

/** O que fazer em cada impedimento que a tela conhece; dos demais, vale a mensagem da API. */
const O_QUE_FAZER: ReadonlyMap<string, string> = new Map([
  [`${RESULTADO}envio_em_aberto`, 'Aguarde o fim do envio e use Conferir de novo.'],
  [
    `${RESULTADO}encaminhamento_pendente`,
    'Confira as bancas desta chamada e, depois do encaminhamento, use Conferir de novo.',
  ],
  [`${RESULTADO}avaliacao_pendente`, 'A tabela Bancas, abaixo, mostra onde falta.'],
  [`${DOCUMENTO}sem_arquivo_assinado`, 'Envie e confirme os arquivos assinados antes de publicar.'],
  [`${DOCUMENTO}documento_desatualizado`, 'Feche a lista de novo e colha novas assinaturas.'],
  [`${DOCUMENTO}documento_nao_gerado`, 'Feche a lista da chamada e aguarde ela ficar pronta.'],
  [`${DOCUMENTO}arquivo_apagado`, AVISAR_A_EQUIPE],
  [`${DOCUMENTO}documento_com_anexos_demais`, AVISAR_A_EQUIPE],
  ['uniplus.selecao.recurso.calendario_sem_cobertura', AVISAR_A_EQUIPE],
]);

/** O que a conferência aponta contra a publicação, tudo de uma vez, na ordem da API. */
@Component({
  selector: 'sel-o-que-impede-publicar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './secao-da-conferencia.css',
  template: `
    <h2 class="u-h4">O que impede publicar</h2>
    @if (itens().length === 0) {
      <p>A conferência não encontrou impedimento.</p>
    } @else {
      <ul class="u-list wrap-anywhere">
        @for (item of itens(); track $index) {
          <li>
            {{ item.mensagem }}
            @if (item.oQueFazer) {
              <span class="secao__explicacao">{{ item.oQueFazer }}</span>
            }
          </li>
        }
      </ul>
    }
  `,
})
export class OQueImpedePublicarComponent {
  readonly impedimentos = input.required<readonly ImpedimentoDoResultado[]>();
  protected readonly itens = computed(() =>
    this.impedimentos().map(({ codigo, mensagem }) => ({
      mensagem,
      oQueFazer: O_QUE_FAZER.get(codigo),
    })),
  );
}
