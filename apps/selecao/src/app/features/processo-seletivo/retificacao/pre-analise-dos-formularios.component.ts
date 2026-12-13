import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import { definirEtapaProdutoraDoFormulario } from '../wizard/documento/edicoes/conferencia.edicao';
import { comLista } from '../wizard/documento/edicoes/secao-do-documento';
import { faseEmConsulta } from './consulta-da-fase';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { FASE_SEM_NOME } from './nome-da-fase';
import { etapasCandidatasAPreAnalise } from './etapas-candidatas-a-pre-analise';
import { nomeDoFormulario } from './nome-do-formulario';
import {
  perguntasDoFormulario,
  retirarPergunta,
  recusasDaPergunta,
} from './perguntas-do-formulario';

@Component({
  selector: 'sel-pre-analise-dos-formularios',
  imports: [RecusaDoCampoComponent],
  templateUrl: './pre-analise-dos-formularios.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreAnaliseDosFormulariosComponent {
  protected readonly nomeDoFormulario = nomeDoFormulario;
  protected readonly perguntasDoFormulario = perguntasDoFormulario;
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  readonly documentoEnviado = input<DocumentoDaConfiguracao | null>(null);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly andamento = inject(LeituraDaVersaoVigente, { optional: true });
  protected readonly formularios = computed(() => this.edicao.documento()?.formularios ?? []);
  protected readonly etapas = computed(() => etapasCandidatasAPreAnalise(this.edicao.documento()));

  protected consulta(fase: string | undefined): boolean {
    return faseEmConsulta(this.andamento, fase ?? '', this.edicao.base()?.documento);
  }

  protected nomeDaFase(chave: string | undefined): string {
    const fase = this.edicao.documento()?.cronograma?.fases?.find((item) => item.chave === chave);
    return fase?.tipoFaseNome ?? FASE_SEM_NOME;
  }

  protected retirar(posicao: number): void {
    if (this.consulta(this.formularios()[posicao]?.faseChave)) return;
    this.edicao.aplicar((documento) =>
      comLista(
        documento,
        'formularios',
        (documento.formularios ?? []).filter((_, indice) => indice !== posicao),
      ),
    );
  }

  protected recusasDoFormulario(posicao: number): readonly RecusaDoProblema[] {
    const codigo = this.formularios()[posicao]?.codigo;
    const enviados = this.documentoEnviado()?.formularios ?? this.formularios();
    const posicaoEnviada = enviados.findIndex((formulario) => formulario.codigo === codigo);
    if (posicaoEnviada < 0) return [];
    const prefixo = `/formularios/${posicaoEnviada}/etapaProdutoraChave`;
    return this.recusas().filter(
      (recusa) => recusa.campo === prefixo || recusa.campo.startsWith(prefixo + '/'),
    );
  }

  protected retirarPergunta(posicao: number, caminho: string): void {
    if (this.consulta(this.formularios()[posicao]?.faseChave)) return;
    this.edicao.aplicar((documento) =>
      comLista(
        documento,
        'formularios',
        (documento.formularios ?? []).map((formulario, indice) =>
          indice === posicao ? retirarPergunta(formulario, caminho) : formulario,
        ),
      ),
    );
  }

  protected recusasDaPergunta(posicao: number, caminho: string): readonly RecusaDoProblema[] {
    return recusasDaPergunta(
      this.formularios()[posicao],
      caminho,
      this.documentoEnviado(),
      this.recusas(),
    );
  }

  protected alterar(posicao: number, valor: string): void {
    if (this.consulta(this.formularios()[posicao]?.faseChave)) return;
    this.edicao.aplicar((documento) =>
      comLista(
        documento,
        'formularios',
        (documento.formularios ?? []).map((formulario, indice) =>
          indice === posicao
            ? definirEtapaProdutoraDoFormulario(formulario, valor || undefined)
            : formulario,
        ),
      ),
    );
  }
}
