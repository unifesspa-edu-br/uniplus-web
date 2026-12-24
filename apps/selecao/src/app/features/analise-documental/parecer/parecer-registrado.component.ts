import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  ResultadoDaAnaliseCodigo,
  ResultadoDoDocumentoCodigo,
  type ItemDeConferenciaDto,
  type ItemDoParecerRegistradoDto,
  type MotivoOferecidoABancaDto,
  type ParecerVigenteDto,
} from '@uniplus/shared-data/selecao';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import type { DocumentoDoCadastro } from '../cadastro/documento-do-cadastro';
import { ROTULO_DA_RESPOSTA } from '../cadastro/conferencia';

const DOCUMENTO_FORA_DA_LISTA = 'Documento que não está mais no cadastro';

/** O parecer como está registrado, em leitura; o resultado é o que a API informa. */
@Component({
  selector: 'sel-parecer-registrado',
  standalone: true,
  imports: [ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './parecer-registrado.component.html',
})
export class ParecerRegistradoComponent {
  readonly parecer = input.required<ParecerVigenteDto>();
  /** Com o formulário aberto, os documentos já estão nele: fica só o que o registro informa. */
  readonly soResumo = input(false);
  readonly motivos = input.required<readonly MotivoOferecidoABancaDto[]>();
  /** Vazias onde o parecer não decide documento a documento nem tem lista de conferência. */
  readonly conferencia = input<readonly ItemDeConferenciaDto[]>([]);
  readonly documentos = input<readonly DocumentoDoCadastro[]>([]);
  protected readonly codigo = ResultadoDoDocumentoCodigo;

  protected readonly resultado = computed(() =>
    this.parecer().resultado === ResultadoDaAnaliseCodigo.DEFERIDA ? 'Deferida' : 'Indeferida',
  );
  protected readonly registradoEm = computed(() =>
    formatarDataBr(this.parecer().registradoEm, 'datetime'),
  );
  protected readonly registradoPor = computed(() => {
    const autor = this.parecer().registradoPor;
    return autor ? (autor.nome ?? 'Pessoa sem nome informado') : null;
  });
  /** O parecer de votação não decide documento a documento: não há grupos a mostrar. */
  protected readonly grupos = computed(() =>
    this.parecer().itens.length === 0
      ? []
      : [
          { titulo: 'Aceitos', itens: this.itensCom(ResultadoDoDocumentoCodigo.ACEITO) },
          { titulo: 'Não aceitos', itens: this.itensCom(ResultadoDoDocumentoCodigo.NAO_ACEITO) },
        ],
  );
  protected readonly marcacoes = computed(() =>
    this.parecer().marcacoes.map(({ chave, resposta }) => ({
      chave,
      item: this.conferencia().find((item) => item.chave === chave)?.texto ?? 'Item de conferência',
      resposta: ROTULO_DA_RESPOSTA[resposta],
    })),
  );

  protected motivo(motivoId: string | null | undefined): string | null {
    const motivo = this.motivos().find((item) => item.motivoDeDecisaoId === motivoId);
    return motivo?.descricao ?? null;
  }

  protected data(data: string): string {
    return formatarDataBr(data);
  }

  protected titulo(itemId: string): string {
    const documento = this.documentos().find((candidato) => candidato.itemId === itemId);
    return documento?.titulo ?? DOCUMENTO_FORA_DA_LISTA;
  }

  private itensCom(
    resultado: ItemDoParecerRegistradoDto['resultado'],
  ): readonly ItemDoParecerRegistradoDto[] {
    return this.parecer().itens.filter((item) => item.resultado === resultado);
  }
}
