import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  EditorDeDocumentosExigidosComponent,
  pontosConhecidosDaInscricao,
  dadosCitaveisPelosTermos,
  dadosOferecidos,
  type ConteudoDoFormulario,
  type ModalidadesOferecidas,
  type DocumentoExigidoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { FormatoPermitidoCodigo } from '@uniplus/shared-data/selecao';
import type { EdicaoDoConteudoDoModelo } from './edicao-do-conteudo-do-modelo';
import type { ModeloFormularioEdicaoStore } from './modelo-formulario-edicao.store';

type Edicao = EdicaoDoConteudoDoModelo;
type Store = ModeloFormularioEdicaoStore;

/** Os documentos que o modelo exige: o editor, com os dados que as condições podem citar. */
@Component({
  selector: 'cfg-modelo-formulario-documentos',
  imports: [EditorDeDocumentosExigidosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modelo-formulario-documentos.component.html',
})
export class ModeloFormularioDocumentosComponent {
  readonly conteudo = input.required<ConteudoDoFormulario>();
  readonly dados = input.required<ReturnType<Store['dadosDoEditor']>>();
  readonly modalidades = input.required<ModalidadesOferecidas>();
  readonly fases = input.required<ReturnType<Store['fases']>>();
  readonly tiposDeFase = input.required<ReturnType<Store['fasesDoEditor']>>();
  readonly finalidade = input.required<string>();
  readonly tiposDeDocumento = input.required<ReturnType<Store['tiposDeDocumento']>>();
  readonly consequencias = input.required<ReturnType<Store['consequencias']>>();
  readonly recusas = input.required<ReturnType<Edicao['recusasDosDocumentos']>>();
  /** A gravação em curso e a espera pela recarga que a segue. */
  readonly somenteLeitura = input.required<boolean>();
  readonly comMunicipios = input.required<boolean>();
  readonly documentosChange = output<readonly DocumentoExigidoDoFormulario[]>();

  protected readonly formatos = Object.values(FormatoPermitidoCodigo).map((codigo) => ({
    codigo,
    nome: codigo,
  }));
  readonly documentosExigidos = computed(() => this.conteudo().documentosExigidos ?? []);
  readonly dadosCitaveis = computed(() => dadosCitaveisPelosTermos(this.conteudo()));
  readonly dadosDosDocumentos = computed(() =>
    dadosOferecidos(
      this.dados(),
      this.dadosCitaveis(),
      this.documentosExigidos().map((d) => d.quando),
      {
        comMunicipios: this.comMunicipios(),
        modalidades: this.modalidades(),
        lugar: { pontosConhecidos: this.pontosDaCitacao() },
      },
    ),
  );
  private pontosDaCitacao(): ReadonlySet<string> | null {
    return pontosConhecidosDaInscricao(this.finalidade(), this.tiposDeFase());
  }
}
