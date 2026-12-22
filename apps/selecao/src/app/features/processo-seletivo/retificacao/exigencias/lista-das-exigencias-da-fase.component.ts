import {
  nomeDaExigencia,
  nomeDaFase,
  nomeDoDocumento,
  nomeCompletoDaExigencia,
  nomeDaExigenciaParaAcao,
} from './nome-da-exigencia';
import { nomeDoCampoDaExigencia } from '../campos-da-retificacao';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import type { TipoDocumentoDto } from '@uniplus/shared-data/configuracao';
import type {
  DocumentoDaConfiguracaoCronogramaFase,
  DocumentoDaConfiguracaoExigencia,
} from '@uniplus/shared-data/selecao';
import { exigenciasDoDocumento } from '../../wizard/documento/exigencias/leitura-das-exigencias-do-documento';
import { exigenciasLocalizadas } from '../../wizard/shared/exigencias/consulta-das-exigencias';
import { exigenciaNoEditor } from '../../wizard/documento/exigencias/exigencia-no-editor';
import {
  composicaoResumida,
  repeticaoResumida,
  descreverPublico,
  publicoDaExigencia,
} from '../../wizard/passos/fase/resumo-da-exigencia';
import { descreverArquivo } from '../../wizard/shared/documentos-exigidos';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { faseEmConsulta, mensagemDaFaseEmConsulta } from '../consulta-da-fase';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import {
  desfazerRestauracao,
  desfazerRetirada,
  mesmaRestauracao,
  restaurarExigencias,
  retirarExigencia,
} from './alteracoes-das-exigencias';
import type { ExigenciaRestauravel } from './exigencias-retiradas-antes';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import { ConfirmacaoDaRemocaoDoDocumentoComponent } from '../../wizard/passos/fase/documentos/confirmacao-da-remocao-do-documento.component';
import { avisoDaRetirada, resumoDoEnvio, usamOArquivo } from './envio-na-lista';
import { identificadorDaExigencia, type RecusaPorExigencia } from './recusas-por-exigencia';

@Component({
  selector: 'sel-lista-das-exigencias-da-fase',
  imports: [RecusaDoCampoComponent, ConfirmacaoDaRemocaoDoDocumentoComponent],
  templateUrl: './lista-das-exigencias-da-fase.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListaDasExigenciasDaFaseComponent {
  readonly fase = input.required<DocumentoDaConfiguracaoCronogramaFase>();
  readonly retiradasAntes = input.required<readonly ExigenciaRestauravel[]>();
  readonly tipos = input.required<readonly TipoDocumentoDto[]>();
  protected readonly edicao = inject(RetificacaoEmEdicao);
  readonly recusasRecebidas = input<readonly RecusaPorExigencia[]>([]);
  protected readonly identificador = identificadorDaExigencia;
  protected readonly nomeDaFase = nomeDaFase;
  protected recusas(chave: string) {
    return this.recusasRecebidas()
      .filter((item) => item.chaves.includes(chave))
      .map((item) => ({
        ...item.recusa,
        mensagem: [nomeDoCampoDaExigencia(item.recusa.campo), item.recusa.mensagem]
          .filter(Boolean)
          .join(': '),
      }));
  }
  protected rotuloDoDestino(exigencia: DocumentoDaConfiguracaoExigencia): string {
    const campos = this.recusasRecebidas()
      .filter((item) => item.chaves.includes(exigencia.chave))
      .map((item) => nomeDoCampoDaExigencia(item.recusa.campo))
      .filter(Boolean);
    return [this.nomeCompleto(exigencia), ...new Set(campos)].join(' — ');
  }
  protected readonly permissao = inject(PermissaoDeEnviarARetificacao);
  private readonly andamento = inject(LeituraDaVersaoVigente, { optional: true });
  protected readonly somenteConsulta = computed(() =>
    faseEmConsulta(this.andamento, this.fase().chave, this.edicao.base()?.documento),
  );
  protected readonly mensagemDaConsulta = computed(() =>
    mensagemDaFaseEmConsulta(this.andamento, this.fase().chave),
  );
  protected readonly anuncio = signal('');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly localizadas = computed(() => {
    const documento = this.edicao.base()?.documento;
    if (!documento) return [];
    const leitura = exigenciasDoDocumento(documento);
    return leitura.ok ? exigenciasLocalizadas(leitura.exigencias) : [];
  });
  protected composicao(chave: string): string {
    const localizada = this.localizadas().find((item) => item.documento.chave === chave);
    return composicaoResumida(localizada?.grupo ?? null);
  }
  protected repeticao(chave: string): string {
    const localizada = this.localizadas().find((item) => item.documento.chave === chave);
    return repeticaoResumida(localizada?.repeticao?.grupo ?? null);
  }
  protected readonly publicadas = computed(() =>
    (this.edicao.base()?.documento.documentosExigidos?.exigencias ?? []).filter(
      (exigencia) => exigencia.faseChave === this.fase().chave,
    ),
  );
  protected readonly novas = computed(() =>
    this.edicao
      .alteracoesDasExigencias()
      .novas.exigencias.filter((exigencia) => exigencia.faseChave === this.fase().chave),
  );
  protected readonly anteriores = computed(() =>
    this.retiradasAntes().filter((item) =>
      item.restauracao.exigencias.some((exigencia) => exigencia.faseChave === this.fase().chave),
    ),
  );

  private partesDoNome(exigencia: DocumentoDaConfiguracaoExigencia) {
    return nomeDaExigencia(exigencia, this.tipos(), this.edicao.contextoDoNomeDasExigencias());
  }
  protected nome(exigencia: DocumentoDaConfiguracaoExigencia): string {
    return nomeDoDocumento(this.partesDoNome(exigencia));
  }
  protected nomeCompleto(exigencia: DocumentoDaConfiguracaoExigencia): string {
    return nomeCompletoDaExigencia(this.partesDoNome(exigencia));
  }
  protected nomeParaAcao(exigencia: DocumentoDaConfiguracaoExigencia): string {
    return nomeDaExigenciaParaAcao(this.partesDoNome(exigencia));
  }
  protected nomesParaAcao(item: ExigenciaRestauravel): string {
    return item.restauracao.exigencias.map((exigencia) => this.nomeParaAcao(exigencia)).join(', ');
  }
  protected publico(exigencia: DocumentoDaConfiguracaoExigencia): string {
    const fases = this.edicao.base()?.documento.cronograma?.fases ?? [];
    const convertida = exigenciaNoEditor(exigencia, fases);
    return descreverPublico(publicoDaExigencia(convertida, new Map()));
  }
  protected arquivo(exigencia: DocumentoDaConfiguracaoExigencia): string {
    const fases = this.edicao.base()?.documento.cronograma?.fases ?? [];
    const convertida = exigenciaNoEditor(exigencia, fases);
    return descreverArquivo(convertida.formatosPermitidos, convertida.tamanhoMaximoBytes);
  }
  protected coleta(exigencia: DocumentoDaConfiguracaoExigencia): string {
    if (!exigencia.etapaChave) return 'Na fase inteira';
    const etapa = this.edicao
      .base()
      ?.documento.etapas?.find((item) => item.chave === exigencia.etapaChave);
    return etapa?.nome ? `Na etapa ${etapa.nome}` : `Na etapa ${exigencia.etapaChave}`;
  }
  protected retirada(chave: string): boolean {
    return this.edicao.alteracoesDasExigencias().retiradas.includes(chave);
  }
  protected restaurada(item: ExigenciaRestauravel): boolean {
    return this.edicao
      .alteracoesDasExigencias()
      .restauracoes.some((atual) => mesmaRestauracao(atual, item.restauracao));
  }
  private readonly naRetificacao = computed(
    () => this.edicao.documento()?.documentosExigidos?.exigencias ?? [],
  );
  private readonly conhecidas = computed(() => [
    ...(this.edicao.base()?.documento.documentosExigidos?.exigencias ?? []),
    ...this.edicao.alteracoesDasExigencias().novas.exigencias,
  ]);
  protected envio(exigencia: DocumentoDaConfiguracaoExigencia): string {
    const todas = exigencia.exigenciaDeEnvioChave ? this.conhecidas() : this.naRetificacao();
    return resumoDoEnvio(exigencia, todas, (outra) => this.nomeVistoDe(exigencia, outra));
  }

  /** A exigência de outra fase leva o nome da fase, para se saber qual é. */
  private nomeVistoDe(
    exigencia: DocumentoDaConfiguracaoExigencia,
    outra: DocumentoDaConfiguracaoExigencia,
  ): string {
    return outra.faseChave === exigencia.faseChave ? this.nome(outra) : this.nomeCompleto(outra);
  }

  protected readonly confirmacaoVisivel = signal(false);
  protected readonly avisoDaConfirmacao = signal('');
  private aRetirar: DocumentoDaConfiguracaoExigencia | null = null;

  /** A retirada da que recebe o arquivo de outras pede confirmação; as demais são imediatas. */
  protected pedirRetirada(exigencia: DocumentoDaConfiguracaoExigencia): void {
    const dependentes = usamOArquivo(exigencia.chave, this.naRetificacao());
    if (this.retirada(exigencia.chave) || dependentes.length === 0) {
      this.alternarRetirada(exigencia);
      return;
    }
    this.aRetirar = exigencia;
    this.avisoDaConfirmacao.set(
      avisoDaRetirada(
        this.nome(exigencia),
        dependentes.map((outra) => this.nomeVistoDe(exigencia, outra)),
      ),
    );
    this.confirmacaoVisivel.set(true);
  }

  protected confirmarRetirada(): void {
    if (this.aRetirar) this.alternarRetirada(this.aRetirar);
  }

  protected alternarRetirada(exigencia: DocumentoDaConfiguracaoExigencia): void {
    if (!this.permissao.podeEnviar() || this.somenteConsultaDaExigencia(exigencia)) return;
    const retirada = this.retirada(exigencia.chave);
    this.edicao.alterarExigencias((atuais) =>
      retirada
        ? desfazerRetirada(atuais, exigencia.chave)
        : retirarExigencia(atuais, exigencia.chave),
    );
    this.anuncio.set(
      `Documento ${this.nomeCompleto(exigencia)} ${retirada ? 'restaurado' : 'retirado'}.`,
    );
    this.focarAcao(exigencia.chave);
  }
  private focarAcao(chave: string): void {
    queueMicrotask(() =>
      this.host.nativeElement.querySelectorAll<HTMLButtonElement>('button').forEach((botao) => {
        if (botao.dataset['exigencia'] === chave) botao.focus();
      }),
    );
  }

  protected somenteConsultaDaExigencia(exigencia: DocumentoDaConfiguracaoExigencia): boolean {
    const etapa = this.edicao
      .base()
      ?.documento.etapas?.find((item) => item.chave === exigencia.etapaChave);
    const chave = etapa?.faseChave ?? exigencia.faseChave ?? this.fase().chave;
    return (
      this.somenteConsulta() || faseEmConsulta(this.andamento, chave, this.edicao.base()?.documento)
    );
  }

  protected restauracaoEmConsulta(item: ExigenciaRestauravel): boolean {
    return item.restauracao.exigencias.some((exigencia) =>
      this.somenteConsultaDaExigencia(exigencia),
    );
  }

  protected alternarRestauracao(item: ExigenciaRestauravel, botao: HTMLButtonElement): void {
    if (!this.permissao.podeEnviar() || this.somenteConsulta()) return;
    if (this.restauracaoEmConsulta(item)) return;
    const restaurada = this.restaurada(item);
    this.edicao.alterarExigencias((atuais) =>
      restaurada
        ? desfazerRestauracao(atuais, item.restauracao)
        : restaurarExigencias(atuais, item.restauracao),
    );
    this.anuncio.set(`Documento ${this.nomes(item)} ${restaurada ? 'retirado' : 'restaurado'}.`);
    queueMicrotask(() => botao.focus());
  }
  protected nomes(item: ExigenciaRestauravel): string {
    return item.restauracao.exigencias.map((exigencia) => this.nomeCompleto(exigencia)).join(', ');
  }
}
