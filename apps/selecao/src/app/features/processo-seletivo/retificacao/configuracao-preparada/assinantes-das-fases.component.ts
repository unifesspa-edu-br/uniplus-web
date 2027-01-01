import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { AnaliseDaRetificacaoResponse } from '@uniplus/shared-data/selecao';
import { FASE_SEM_NOME } from '../nome-da-fase';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { nomeDaFase as nomeDaFaseDoDocumento } from './fases-e-etapas-no-resumo';

export type AssinantesDasFases = AnaliseDaRetificacaoResponse['assinantesDasFases'];
type FaseDeAssinantes = NonNullable<AssinantesDasFases>[number];
type Assinante = FaseDeAssinantes['antes'][number];

/** Mostra quem assina cada fase cuja lista muda ou que o arquivo inclui, na ordem. */
@Component({
  selector: 'sel-assinantes-das-fases',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './assinantes-das-fases.component.html',
  styles: `
    .assinantes-das-fases {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }
    .assinantes-da-fase {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }
  `,
})
export class AssinantesDasFasesComponent {
  readonly fases = input<AssinantesDasFases>();
  protected readonly edicao = inject(RetificacaoEmEdicao);
  protected readonly visiveis = computed<readonly FaseDeAssinantes[]>(() => this.fases() ?? []);

  /** Fase incluída é a que não está na versão publicada; `antes` vazio não basta. */
  protected ehFaseIncluida(fase: FaseDeAssinantes): boolean {
    const publicadas = this.edicao.base()?.documento.cronograma?.fases ?? [];
    return !publicadas.some((publicada) => publicada.chave === fase.faseChave);
  }

  protected nomeDaFase(fase: FaseDeAssinantes): string {
    if (fase.faseNome) return fase.faseNome;
    const encontrada = this.edicao
      .documentoParaMostrar()
      ?.cronograma?.fases?.find((parte) => parte.chave === fase.faseChave);
    return encontrada ? nomeDaFaseDoDocumento(encontrada) : FASE_SEM_NOME;
  }

  protected textoDoAssinante(assinante: Assinante): string {
    const semNome = `Assinante da posição ${assinante.posicao}: nome não disponível`;
    const unidade = assinante.unidade;
    if (!assinante.nome) {
      return unidade ? `${semNome} — ${unidade.nome} (${unidade.sigla})` : semNome;
    }
    return unidade
      ? `${assinante.nome} — ${unidade.nome} (${unidade.sigla})`
      : `${assinante.nome} — unidade não disponível`;
  }
}
