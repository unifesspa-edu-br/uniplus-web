import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  isApiOk,
  ProblemI18nService,
  type ProblemDetails,
  type RecusaDoProblema,
} from '@uniplus/shared-core/http';
import { FinalidadeDoDocumentoCodigo, PublicacaoDoProcessoApi } from '@uniplus/shared-data/selecao';

import { EnviosDeArquivos, type ArquivoDoAto } from '../publicacoes/envios-de-arquivos';
import {
  excessoDeAnexos,
  nomeInicialDoAnexo,
  recusaDoNomeDoAnexo,
  tipoDeMidiaDoAnexo,
  tipoDeMidiaDoPdf,
} from '../wizard/shared/anexos-do-edital/anexos-do-edital';
import { separarRecusasDosAnexos } from '../wizard/shared/anexos-do-edital/recusas-dos-anexos';
import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import {
  comoAnexoPublicado,
  type AnexoEmConsulta,
} from '../wizard/shared/anexos-do-edital/leitura-dos-anexos-publicados';

export const FALTA_DO_PDF = 'Envie o PDF do edital de retificação.';
type FormatoDoArquivo = { tipoDeMidiaDe: (nome: string) => string | null; recusaDoFormato: string };

@Injectable()
export class ArquivosDaRetificacao {
  private readonly publicacao = inject(PublicacaoDoProcessoApi);
  private readonly servico = new AnexosDoEdital();
  private readonly mensagens = inject(ProblemI18nService);
  private readonly processoId = signal<string | null>(null);
  private geracao = 0;
  private ultimasRecusas: readonly RecusaDoProblema[] | null = null;
  private readonly recebidas = signal<readonly RecusaDoProblema[]>([]);
  private readonly enviados = signal<readonly { documentoAPublicarId: string; nome: string }[]>([]);
  private readonly separadas = computed(() =>
    separarRecusasDosAnexos(this.recebidas(), this.enviados()),
  );
  readonly anexosLidos = signal<readonly AnexoEmConsulta[]>([]);
  readonly somenteConsulta = signal(false);
  readonly problemaDaLeitura = signal<ProblemDetails | null>(null);
  readonly mensagemDaLeitura = signal<string | null>(null);

  readonly leitura = signal<'inicial' | 'lendo' | 'falha' | 'lida'>('inicial');
  readonly herdados = signal<readonly AnexoEmConsulta[]>([]);
  readonly alterando = signal(false);
  readonly edital = this.criarEnvios(FinalidadeDoDocumentoCodigo.DOCUMENTO_DO_EDITAL, {
    tipoDeMidiaDe: tipoDeMidiaDoPdf,
    recusaDoFormato: 'O edital precisa ser um PDF.',
  });
  readonly novos = this.criarEnvios(FinalidadeDoDocumentoCodigo.ANEXO_DO_EDITAL, {
    tipoDeMidiaDe: tipoDeMidiaDoAnexo,
    recusaDoFormato: 'O formato do anexo não é aceito.',
  });
  readonly documentoEditalId = computed(() =>
    this.somenteConsulta() ? null : (this.edital.confirmados()[0]?.documentoAPublicarId ?? null),
  );
  readonly anexos = computed(() =>
    this.alterando() && !this.somenteConsulta()
      ? this.anexosAtuais().map((item) => ({
          documentoId: item.documentoAPublicarId,
          nome: item.nome,
        }))
      : undefined,
  );
  readonly faltas = computed<readonly Pick<RecusaDoProblema, 'campo' | 'mensagem'>[]>(() =>
    this.somenteConsulta() ? [] : [...this.faltasDoEdital(), ...this.faltasDosAnexos()],
  );
  readonly preenchido = computed(() => this.edital.arquivos().length > 0 || this.alterando());

  guardarRecusas(recusas: readonly RecusaDoProblema[]): void {
    if (this.ultimasRecusas === recusas) return;
    this.ultimasRecusas = recusas;
    this.enviados.set(this.anexosAtuais());
    this.recebidas.set(recusas.filter((item) => item.campo.startsWith('anexos[')));
  }

  private anexosAtuais(): { documentoAPublicarId: string; nome: string }[] {
    return [...this.herdados(), ...this.novos.confirmados()].flatMap((item) =>
      item.documentoAPublicarId
        ? [{ documentoAPublicarId: item.documentoAPublicarId, nome: item.nome }]
        : [],
    );
  }

  recusasDoItem(chave: string, campo: string): readonly RecusaDoProblema[] {
    return (this.separadas().porDocumento.get(chave) ?? []).filter((item) =>
      item.campo.endsWith(campo),
    );
  }

  recusasDaLista() {
    const chaves = new Set(
      this.alterando() && !this.somenteConsulta()
        ? this.anexosAtuais().map((item) => item.documentoAPublicarId)
        : [],
    );
    const retiradas = this.enviados().flatMap((item) =>
      chaves.has(item.documentoAPublicarId) ? [] : this.recusasDoRetirado(item),
    );
    return [...this.separadas().daLista, ...retiradas];
  }

  private recusasDoRetirado(item: { documentoAPublicarId: string; nome: string }) {
    return (this.separadas().porDocumento.get(item.documentoAPublicarId) ?? []).map((recusa) => ({
      ...recusa,
      mensagem: `${item.nome}: ${recusa.mensagem}`,
    }));
  }

  async lerAnexosDaVersaoVigente(processoSeletivoId: string): Promise<void> {
    if (this.processoId() === processoSeletivoId && this.leitura() === 'lida') return;
    await this.relerAnexosDaVersaoVigente(processoSeletivoId);
  }

  async relerAnexosDaVersaoVigente(processoSeletivoId: string): Promise<boolean> {
    if (this.processoId() !== null && this.processoId() !== processoSeletivoId)
      this.trocarProcesso();
    const geracao = ++this.geracao;
    this.processoId.set(processoSeletivoId);
    this.leitura.set('lendo');
    this.problemaDaLeitura.set(null);
    this.mensagemDaLeitura.set(null);
    try {
      return await this.consultarAnexos(processoSeletivoId, geracao);
    } catch (erro: unknown) {
      if (geracao === this.geracao) this.falhar(this.mensagens.mensagemDaFalha(erro));
      return false;
    }
  }

  private async consultarAnexos(processoId: string, geracao: number): Promise<boolean> {
    const snapshot = await firstValueFrom(this.publicacao.obterSnapshotVigente(processoId));
    if (geracao !== this.geracao) return false;
    if (!isApiOk(snapshot)) {
      this.falharComProblema(snapshot.problem);
      return false;
    }
    return this.consultarAtos(processoId, geracao, snapshot.data.atoId);
  }

  private async consultarAtos(
    processoId: string,
    geracao: number,
    atoId: string,
  ): Promise<boolean> {
    const atos = await this.servico.listarAtos(processoId);
    if (geracao !== this.geracao) return false;
    if (!isApiOk(atos)) {
      this.falharComProblema(atos.problem);
      return false;
    }
    const ato = atos.data.find((item) => item.id === atoId);
    if (!ato) return this.falharAtoAusente();
    return this.substituirAnexos(ato.anexos.map(comoAnexoPublicado));
  }

  private falharAtoAusente(): false {
    this.falhar('O ato da versão vigente não está na lista de atos.');
    return false;
  }

  private substituirAnexos(anexos: readonly AnexoEmConsulta[]): boolean {
    const substituiuEdicao = this.herdadosForamEditados();
    this.anexosLidos.set(anexos);
    this.herdados.set(anexos);
    this.leitura.set('lida');
    return substituiuEdicao;
  }

  private herdadosForamEditados(): boolean {
    const lidos = this.anexosLidos();
    const herdados = this.herdados();
    return (
      this.alterando() &&
      (lidos.length !== herdados.length ||
        lidos.some(
          (item, indice) =>
            item.chave !== herdados[indice]?.chave || item.nome !== herdados[indice]?.nome,
        ))
    );
  }

  private falharComProblema(problema: ProblemDetails): void {
    this.problemaDaLeitura.set(problema);
    this.falhar(this.mensagens.resolve(problema).title);
  }

  private falhar(mensagem: string): void {
    this.mensagemDaLeitura.set(mensagem);
    this.alterando.set(false);
    this.leitura.set('falha');
  }

  alterarAnexos(): void {
    if (!this.somenteConsulta() && this.leitura() === 'lida') this.alterando.set(true);
  }

  manterAnexos(): void {
    if (this.somenteConsulta()) return;
    this.alterando.set(false);
    this.herdados.set(this.anexosLidos());
  }

  retirarHerdado(chave: string): void {
    if (this.somenteConsulta()) return;
    this.herdados.update((atuais) => atuais.filter((item) => item.chave !== chave));
  }

  renomearHerdado(chave: string, nome: string): void {
    if (this.somenteConsulta()) return;
    this.herdados.update((atuais) =>
      atuais.map((item) => (item.chave === chave ? { ...item, nome } : item)),
    );
  }

  limpar(): void {
    this.edital.descartar();
    this.novos.descartar();
    this.herdados.set(this.anexosLidos());
    this.alterando.set(false);
  }

  private trocarProcesso(): void {
    this.geracao++;
    this.limpar();
    this.anexosLidos.set([]);
    this.herdados.set([]);
    this.leitura.set('inicial');
    this.processoId.set(null);
    this.ultimasRecusas = null;
    this.enviados.set([]);
    this.recebidas.set([]);
  }

  private criarEnvios(
    finalidade: FinalidadeDoDocumentoCodigo,
    formato: FormatoDoArquivo,
  ): EnviosDeArquivos {
    return new EnviosDeArquivos({
      finalidade,
      processoId: this.processoId,
      servicoDeAnexos: this.servico,
      ...formato,
      explicar: (problema) => this.mensagens.resolve(problema).title,
      nomeInicial: nomeInicialDoAnexo,
      aoEditar: () => undefined,
    });
  }

  private faltasDoEdital(): Pick<RecusaDoProblema, 'campo' | 'mensagem'>[] {
    if (this.edital.arquivos().length === 0)
      return [{ campo: 'documentoEditalId', mensagem: FALTA_DO_PDF }];
    return this.documentoEditalId() === null
      ? [{ campo: 'documentoEditalId', mensagem: 'Aguarde a confirmação do envio do edital.' }]
      : [];
  }

  private faltasDosAnexos(): Pick<RecusaDoProblema, 'campo' | 'mensagem'>[] {
    if (!this.alterando()) return [];
    const faltas: Pick<RecusaDoProblema, 'campo' | 'mensagem'>[] = [];
    const excesso = excessoDeAnexos(this.herdados().length + this.novos.arquivos().length);
    if (excesso)
      faltas.push({
        campo: 'anexos',
        mensagem: excesso,
      });
    return [...faltas, ...this.faltasDosHerdados(), ...this.faltasDosNovos()];
  }

  private faltasDosHerdados(): Pick<RecusaDoProblema, 'campo' | 'mensagem'>[] {
    return this.herdados().flatMap((item, indice) => faltaDoNome(item.nome, item.arquivo, indice));
  }

  private faltasDosNovos(): Pick<RecusaDoProblema, 'campo' | 'mensagem'>[] {
    return this.novos
      .arquivos()
      .flatMap((item, indice) => faltasDoNovo(item, this.herdados().length + indice));
  }
}

function faltaDoNome(
  nome: string,
  arquivo: string,
  indice: number,
): Pick<RecusaDoProblema, 'campo' | 'mensagem'>[] {
  const erro = recusaDoNomeDoAnexo(nome, arquivo);
  return erro ? [{ campo: `anexos[${indice}].nome`, mensagem: erro }] : [];
}

function faltasDoNovo(
  item: ArquivoDoAto,
  indice: number,
): Pick<RecusaDoProblema, 'campo' | 'mensagem'>[] {
  const faltas = faltaDoNome(item.nome, item.nomeArquivo, indice);
  if (item.fase !== 'confirmado' || !item.documentoAPublicarId)
    faltas.push({
      campo: `anexos[${indice}].documentoId`,
      mensagem: 'Aguarde a confirmação do envio do anexo.',
    });
  return faltas;
}
