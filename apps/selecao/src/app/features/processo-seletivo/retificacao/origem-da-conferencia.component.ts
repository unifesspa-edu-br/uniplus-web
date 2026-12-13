import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import { naEtapa } from '../wizard/documento/edicoes/na-etapa';
import {
  definirEtapaProdutoraDaConferencia,
  definirFaseProdutoraDaConferencia,
  etapasCandidatasAProdutora,
  fasesCandidatasAProdutora,
} from '../wizard/documento/edicoes/conferencia.edicao';
import { faseEmConsulta } from './consulta-da-fase';
import type { DatasDaParte } from './datas-da-retificacao';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { enderecoNaTela } from '../wizard/documento/ponteiro/endereco-na-tela';
import { segmentosDoPonteiro } from '../wizard/documento/ponteiro/segmentos-do-ponteiro';

@Component({
  selector: 'sel-origem-da-conferencia',
  imports: [RecusaDoCampoComponent],
  templateUrl: './origem-da-conferencia.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrigemDaConferenciaComponent {
  readonly parte = input.required<DatasDaParte>();
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  readonly documentoEnviado = input<DocumentoDaConfiguracao | null>(null);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly andamento = inject(LeituraDaVersaoVigente, { optional: true });
  protected readonly escolha = signal<'fase' | 'etapa' | null>(null);
  protected readonly etapa = computed(
    () => this.edicao.documento()?.etapas?.[this.parte().posicao],
  );
  protected readonly fases = computed(() => {
    const documento = this.edicao.documento();
    return documento ? fasesCandidatasAProdutora(documento) : [];
  });
  protected readonly etapas = computed(() => {
    const documento = this.edicao.documento();
    return documento ? etapasCandidatasAProdutora(documento) : [];
  });
  protected readonly tipo = computed(
    () => this.escolha() ?? (this.etapa()?.etapaProdutoraChave ? 'etapa' : 'fase'),
  );
  protected readonly consulta = computed(() =>
    faseEmConsulta(this.andamento, this.etapa()?.faseChave ?? '', this.edicao.base()?.documento),
  );
  protected readonly identificador = computed(() => `origem-conferencia-${this.parte().posicao}`);
  protected readonly recusasDaOrigem = computed(() => {
    return this.recusas().filter(
      (recusa) =>
        pertenceAEtapa(
          this.documentoEnviado() ?? this.edicao.documento(),
          recusa.campo,
          this.parte().chave,
        ) &&
        (recusa.campo.includes('ProdutoraChave') || recusa.codigo?.includes('produtora')),
    );
  });

  protected escolher(tipo: 'fase' | 'etapa'): void {
    if (this.consulta()) return;
    this.escolha.set(tipo);
    this.gravar(tipo, '');
  }

  protected gravar(tipo: 'fase' | 'etapa', valor: string): void {
    if (this.consulta()) return;
    this.edicao.aplicar((documento) =>
      naEtapa(documento, this.parte().chave, (etapa) => {
        const limpa = definirEtapaProdutoraDaConferencia(
          definirFaseProdutoraDaConferencia(etapa, undefined),
          undefined,
        );
        return tipo === 'fase'
          ? definirFaseProdutoraDaConferencia(limpa, valor || undefined)
          : definirEtapaProdutoraDaConferencia(limpa, valor || undefined);
      }),
    );
  }
}

function pertenceAEtapa(documento: unknown, campo: string, chave: string): boolean {
  const leitura = segmentosDoPonteiro(campo);
  if (!leitura.lido || leitura.segmentos[0] !== 'etapas' || !leitura.segmentos[1]) return false;
  const endereco = enderecoNaTela(documento, `/etapas/${leitura.segmentos[1]}`);
  if (!endereco.resolvido) return false;
  const etapa = endereco.endereco.caminho[1];
  return typeof etapa === 'object' && etapa.chave === chave;
}
