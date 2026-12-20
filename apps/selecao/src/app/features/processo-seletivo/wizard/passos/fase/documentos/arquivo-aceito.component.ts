import {
  BYTES_POR_MEGABYTE,
  idsDeDescricao,
  mensagemDoLimiteDeDocumento,
} from '@uniplus/shared-utils';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  acompanharLeitura,
  FalhaDeLeituraDoCampoComponent,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';
import type { RecusaDaExigencia } from '../../../shared/exigencias/gravacao-das-exigencias-documentais.service';
import { FormatoPermitidoCodigo } from '@uniplus/shared-data/selecao';
import type { FormatosAceitos } from '../../../processo-seletivo.models';
import {
  acimaDoLimiteDeDocumento,
  aceitarQualquerFormato,
  definirTamanhoDoFormato,
  retirarFormato,
  selecionarFormato,
  tamanhoDoFormatoInvalido,
  tamanhoMaiorQueExigencia,
} from '../../../shared/exigencias/edicao-do-arquivo-da-exigencia';
import { CatalogoDosFormatosPermitidos } from '../../cronograma/catalogos/catalogo-dos-formatos-permitidos.service';
import { ExigenciasDaFaseStore } from './exigencias-da-fase.store';
import { RecusasDasExigencias } from './recusas-das-exigencias.service';

@Component({
  selector: 'sel-arquivo-aceito',
  imports: [FalhaDeLeituraDoCampoComponent, RecusaDoCampoComponent],
  templateUrl: './arquivo-aceito.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArquivoAceitoComponent {
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly catalogo = inject(CatalogoDosFormatosPermitidos);
  private readonly exigencias = inject(ExigenciasDaFaseStore);
  private readonly recusas = inject(RecusasDasExigencias, { optional: true });
  private readonly anfitriao = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly desabilitado = input(false);
  readonly idDoMotivo = input<string | null>(null);
  protected readonly leitura = acompanharLeitura({
    falha: this.catalogo.erro,
    indisponivel: this.desabilitado,
    idDoMotivoDaIndisponibilidade: this.idDoMotivo,
    pendente: computed(() => this.catalogo.situacao() === 'carregando'),
    recarregar: () => this.catalogo.repetir(),
    destino: () => this.anfitriao.nativeElement.querySelector<HTMLElement>('input[type=radio]'),
    assunto: 'os formatos permitidos',
  });
  readonly documentoId = input.required<string>();
  readonly faseCodigo = input<string>();
  readonly idBase = input.required<string>();
  protected readonly faltaFormatoMarcado = signal(false);
  private readonly caminho = 'documento.requisitos.formatosPermitidos';
  private readonly caminhoDoTamanho = 'documento.requisitos.tamanhoMaximoBytes';

  protected formatos(): FormatosAceitos {
    return this.exigencias.exigenciaDoDocumento(this.documentoId()).formatosPermitidos;
  }

  protected tamanho(): number | null {
    return this.exigencias.exigenciaDoDocumento(this.documentoId()).tamanhoMaximoBytes;
  }

  protected recusasDosFormatos(): readonly RecusaDaExigencia[] {
    return this.recusas?.doCampo(this.documentoId(), this.caminho, this.faseCodigo()) ?? [];
  }

  protected recusasDoTamanho(): readonly RecusaDaExigencia[] {
    return (
      this.recusas?.doCampo(this.documentoId(), this.caminhoDoTamanho, this.faseCodigo()) ?? []
    );
  }
  protected recusasParaExibir(recusas: readonly RecusaDaExigencia[]) {
    return recusas.map((recusa) => ({ ...recusa, pagina: null }));
  }

  constructor() {
    this.catalogo.carregar();
  }

  escolherLista(): void {
    const formatos = this.formatos();
    this.gravarFormatos(
      formatos.tipo === 'qualquer' ? { tipo: 'lista', itens: [] } : formatos,
      this.caminho,
    );
  }

  escolherQualquer(): void {
    this.gravarFormatos(aceitarQualquerFormato(), this.caminho);
  }

  selecionado(formato: string): boolean {
    const formatos = this.formatos();
    return formatos.tipo === 'lista' && formatos.itens.some((item) => item.formato === formato);
  }

  alternar(formato: string, evento: Event): void {
    const marcado = (evento.target as HTMLInputElement).checked;
    const formatos = this.formatos();
    this.faltaFormatoMarcado.set(false);
    this.gravarFormatos(
      marcado ? selecionarFormato(formatos, formato) : retirarFormato(formatos, formato),
      this.caminho,
    );
    (evento.target as HTMLInputElement).checked = this.selecionado(formato);
  }

  caminhoDoFormato(formato: string): string {
    const formatos = this.formatos();
    const indice =
      formatos.tipo === 'lista' ? formatos.itens.findIndex((item) => item.formato === formato) : -1;
    return `documento.requisitos.formatosPermitidos[${indice}].tamanhoMaximoBytesMax`;
  }

  recusasDoFormato(formato: string): readonly RecusaDaExigencia[] {
    const caminho = this.caminhoDoFormato(formato);
    return this.recusasDosFormatos().filter((recusa) => recusa.campo === caminho);
  }

  recusasDaLista(): readonly RecusaDaExigencia[] {
    return this.recusasDosFormatos().filter(
      (recusa) => !/\[\d+\]\.tamanhoMaximoBytesMax$/.test(recusa.campo),
    );
  }

  tamanhoDoFormato(formato: string): number | null {
    const formatos = this.formatos();
    return formatos.tipo === 'lista'
      ? (formatos.itens.find((item) => item.formato === formato)?.tamanhoMaximoBytes ?? null)
      : null;
  }

  definirTamanho(formato: string, evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.gravarFormatos(
      definirTamanhoDoFormato(this.formatos(), formato, this.emBytes(valor)),
      this.caminhoDoFormato(formato),
    );
  }

  protected readonly formatosQueExigemEscolha = computed(() =>
    this.formatosHerdados() ? this.exigencias.formatosForaDoContrato(this.documentoId()) : [],
  );

  protected confirmarFormatosProprios(): void {
    if (this.desabilitado()) return;
    this.gravarFormatos(this.formatos(), this.caminho);
  }

  private formatosCompativeis(formatos: FormatosAceitos): FormatosAceitos {
    if (formatos.tipo !== 'lista') return formatos;
    const permitidos: readonly string[] = Object.values(FormatoPermitidoCodigo);
    const visiveis = this.catalogo.formatos().map((opcao) => opcao.codigo);
    return {
      tipo: 'lista',
      itens: formatos.itens.filter(
        (item) =>
          permitidos.includes(item.formato) &&
          visiveis.includes(item.formato as FormatoPermitidoCodigo),
      ),
    };
  }

  formatosHerdados(): boolean {
    return this.exigencias.exigenciaDoDocumento(this.documentoId()).formatosHerdados === true;
  }

  tamanhoHerdado(): boolean {
    return this.exigencias.exigenciaDoDocumento(this.documentoId()).tamanhoHerdado === true;
  }

  definirTamanhoDaExigencia(evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.exigencias.escreverExigencia(this.documentoId(), {
      tamanhoMaximoBytes: this.emBytes(valor),
      tamanhoHerdado: valor === '',
    });
    this.recusas?.limparCampo(this.documentoId(), this.caminhoDoTamanho, this.faseCodigo());
  }

  emMegabytes(valor: number | null): number | null {
    return valor === null ? null : valor / BYTES_POR_MEGABYTE;
  }

  listaVazia(): boolean {
    const formatos = this.formatos();
    return formatos.tipo === 'lista' && formatos.itens.length === 0;
  }

  tamanhoDaExigenciaInvalido(): boolean {
    return !this.tamanhoHerdado() && tamanhoDoFormatoInvalido(this.tamanho(), null);
  }

  tamanhoInvalido(formato: string): boolean {
    return tamanhoDoFormatoInvalido(this.tamanhoDoFormato(formato), this.tamanho());
  }

  readonly acimaDoLimite = acimaDoLimiteDeDocumento;

  mensagemDoLimite(tamanho: number | null): string {
    return mensagemDoLimiteDeDocumento((tamanho ?? 0) / BYTES_POR_MEGABYTE);
  }

  formatoAcimaDaExigencia(formato: string): boolean {
    return tamanhoMaiorQueExigencia(this.tamanhoDoFormato(formato), this.tamanho());
  }

  private gravarFormatos(formatosPermitidos: FormatosAceitos, campo: string): void {
    const compativeis = this.formatosCompativeis(formatosPermitidos);
    if (this.listaHerdadaSemFormatos(compativeis)) {
      this.faltaFormatoMarcado.set(true);
      return;
    }
    this.faltaFormatoMarcado.set(false);
    this.exigencias.escreverExigencia(this.documentoId(), {
      formatosPermitidos: compativeis,
      formatosHerdados: false,
    });
    this.recusas?.limparCampo(this.documentoId(), campo, this.faseCodigo());
  }

  private listaHerdadaSemFormatos(formatos: FormatosAceitos): boolean {
    return (
      this.formatosHerdados() &&
      this.formatos().tipo === 'lista' &&
      formatos.tipo === 'lista' &&
      formatos.itens.length === 0
    );
  }

  private emBytes(valor: string): number | null {
    return valor === '' ? null : Math.round(Number(valor) * BYTES_POR_MEGABYTE);
  }
}
