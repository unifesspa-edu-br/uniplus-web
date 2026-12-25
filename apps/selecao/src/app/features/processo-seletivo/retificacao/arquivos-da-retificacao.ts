import { Injectable, computed, inject, signal } from '@angular/core';
import { recusaDoProblema } from '@uniplus/shared-ui/components';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { formularioDosAnexos, grupoDoAnexo } from './formulario-dos-anexos';
import {
  ProblemI18nService,
  SignedUploadClient,
  type RecusaDoProblema,
} from '@uniplus/shared-core/http';
import { FinalidadeDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import {
  EnviosDeArquivos,
  type ArquivoDoAto,
  nomeInicialDoAnexo,
  recusaDoNomeDoAnexo,
  tipoDeMidiaDoAnexo,
  tipoDeMidiaDoPdf,
} from '@uniplus/shared-data/envio-de-documentos';

import { excessoDeAnexos } from '../wizard/shared/anexos-do-edital/anexos-do-edital';
import { separarRecusasDosAnexos } from '../wizard/shared/anexos-do-edital/recusas-dos-anexos';
import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import type { AnexoEmConsulta } from '../wizard/shared/anexos-do-edital/leitura-dos-anexos-publicados';
import type { FaltaDoCampo } from './falta-do-campo';
import { LeituraDosAnexosDaVersaoVigente } from './leitura-dos-anexos-da-versao-vigente';

export const FALTA_DO_PDF = 'Envie o PDF do edital de retificação.';
type FormatoDoArquivo = { tipoDeMidiaDe: (nome: string) => string | null; recusaDoFormato: string };

@Injectable()
export class ArquivosDaRetificacao {
  private readonly servico = inject(AnexosDoEdital);
  private readonly upload = inject(SignedUploadClient);
  private readonly leituraDosAnexos = inject(LeituraDosAnexosDaVersaoVigente);
  private readonly mensagens = inject(ProblemI18nService);
  private readonly processoId = this.leituraDosAnexos.processoId;
  private ultimasRecusas: readonly RecusaDoProblema[] | null = null;
  private preservandoHerdados = false;
  private edicaoPendente = false;
  private readonly recebidas = signal<readonly RecusaDoProblema[]>([]);
  private readonly enviados = signal<readonly { documentoAPublicarId: string; nome: string }[]>([]);
  private readonly separadas = computed(() =>
    separarRecusasDosAnexos(this.recebidas(), this.enviados()),
  );
  readonly recusasPorDocumento = computed(() => this.separadas().porDocumento);
  readonly anexosLidos = this.leituraDosAnexos.anexosLidos;
  readonly somenteConsulta = signal(false);
  readonly problemaDaLeitura = this.leituraDosAnexos.problemaDaLeitura;
  readonly mensagemDaLeitura = this.leituraDosAnexos.mensagemDaLeitura;

  readonly leitura = this.leituraDosAnexos.leitura;
  readonly formulario = formularioDosAnexos();
  private readonly valorDoFormulario = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );
  readonly herdados = computed(() =>
    this.valorDoFormulario().herdados.map(({ anexo, nome }) => ({ ...anexo, nome })),
  );
  readonly alterando = computed(() => this.valorDoFormulario().escolha === 'alterar');

  constructor() {
    this.formulario.controls.escolha.valueChanges.subscribe((escolha) => {
      if (escolha === 'manter' && !this.preservandoHerdados) {
        this.edicaoPendente = false;
        this.restaurarHerdados(this.anexosLidos());
      }
    });
  }

  private restaurarHerdados(anexos: readonly AnexoEmConsulta[]): void {
    const herdados = this.formulario.controls.herdados;
    herdados.clear({ emitEvent: false });
    for (const anexo of anexos) herdados.push(grupoDoAnexo(anexo), { emitEvent: false });
    herdados.updateValueAndValidity();
  }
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
  readonly faltas = computed<readonly FaltaDoCampo[]>(() =>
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
    const lidosAntes = this.anexosLidos();
    const lida = await this.leituraDosAnexos.relerAnexosDaVersaoVigente(processoSeletivoId);
    if (!lida) return this.tratarFalhaDaLeitura();
    if (anexosIguais(lidosAntes, this.anexosLidos()) && this.alterando()) return false;
    const editados = this.edicaoPendente || this.herdadosForamEditados(lidosAntes);
    if (editados) this.reconciliarHerdados(lidosAntes);
    else this.restaurarHerdados(this.anexosLidos());
    this.edicaoPendente = editados && !this.alterando();
    return editados;
  }

  private tratarFalhaDaLeitura(): false {
    if (this.leitura() === 'falha') this.voltarAManterPreservandoEdicao();
    return false;
  }

  private reconciliarHerdados(anteriores: readonly AnexoEmConsulta[]): void {
    this.restaurarHerdados(reconciliarAnexos(anteriores, this.anexosLidos(), this.herdados()));
  }

  private voltarAManterPreservandoEdicao(): void {
    this.edicaoPendente ||= this.herdadosForamEditados(this.anexosLidos());
    this.preservandoHerdados = true;
    this.formulario.controls.escolha.setValue('manter');
    this.preservandoHerdados = false;
  }

  private herdadosForamEditados(lidos: readonly AnexoEmConsulta[]): boolean {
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

  retirarHerdado(chave: string): void {
    if (this.somenteConsulta()) return;
    const herdados = this.formulario.controls.herdados;
    const indice = herdados.controls.findIndex(
      (grupo) => grupo.controls.anexo.value.chave === chave,
    );
    if (indice >= 0) herdados.removeAt(indice);
  }

  limpar(): void {
    this.edital.descartar();
    this.novos.descartar();
    this.formulario.controls.escolha.setValue('manter');
  }

  private trocarProcesso(): void {
    this.limpar();
    this.leituraDosAnexos.reiniciar();
    this.restaurarHerdados([]);
    this.ultimasRecusas = null;
    this.enviados.set([]);
    this.recebidas.set([]);
  }

  private criarEnvios(
    finalidade: FinalidadeDoDocumentoCodigo,
    formato: FormatoDoArquivo,
  ): EnviosDeArquivos {
    return new EnviosDeArquivos({
      rotas: this.rotasDe(finalidade),
      upload: this.upload,
      ...formato,
      explicar: (problema) => this.mensagens.resolve(problema).title,
      recusaDaRemocao: recusaDoProblema,
      nomeInicial: nomeInicialDoAnexo,
      aoEditar: () => undefined,
    });
  }

  private rotasDe(finalidade: FinalidadeDoDocumentoCodigo) {
    return computed(() => {
      const processoId = this.processoId();
      return processoId === null ? null : this.servico.rotasDoEnvio(processoId, finalidade);
    });
  }

  private faltasDoEdital(): FaltaDoCampo[] {
    if (this.edital.arquivos().length === 0)
      return [{ campo: 'documentoEditalId', mensagem: FALTA_DO_PDF, mostraAntesDoEnvio: false }];
    return this.documentoEditalId() === null
      ? [
          {
            campo: 'documentoEditalId',
            mensagem: 'Aguarde a confirmação do envio do edital.',
            mostraAntesDoEnvio: true,
          },
        ]
      : [];
  }

  private faltasDosAnexos(): FaltaDoCampo[] {
    if (!this.alterando()) return [];
    const faltas: FaltaDoCampo[] = [];
    const excesso = excessoDeAnexos(this.herdados().length + this.novos.arquivos().length);
    if (excesso)
      faltas.push({
        campo: 'anexos',
        mensagem: excesso,
        mostraAntesDoEnvio: true,
      });
    return [...faltas, ...this.faltasDosHerdados(), ...this.faltasDosNovos()];
  }

  private faltasDosHerdados(): FaltaDoCampo[] {
    return this.herdados().flatMap((item, indice) => faltaDoNome(item.nome, item.arquivo, indice));
  }

  private faltasDosNovos(): FaltaDoCampo[] {
    return this.novos
      .arquivos()
      .flatMap((item, indice) => faltasDoNovo(item, this.herdados().length + indice));
  }
}

function anexosIguais(anteriores: readonly AnexoEmConsulta[], atuais: readonly AnexoEmConsulta[]) {
  return (
    anteriores.length === atuais.length &&
    anteriores.every((anexo, indice) => {
      const atual = atuais[indice];
      return (
        anexo.chave === atual.chave &&
        anexo.documentoAPublicarId === atual.documentoAPublicarId &&
        anexo.nome === atual.nome &&
        anexo.arquivo === atual.arquivo &&
        anexo.formato === atual.formato
      );
    })
  );
}

function faltaDoNome(nome: string, arquivo: string, indice: number): FaltaDoCampo[] {
  const erro = recusaDoNomeDoAnexo(nome, arquivo);
  return erro
    ? [{ campo: `anexos[${indice}].nome`, mensagem: erro, mostraAntesDoEnvio: true }]
    : [];
}

function faltasDoNovo(item: ArquivoDoAto, indice: number): FaltaDoCampo[] {
  const faltas = faltaDoNome(item.nome, item.nomeArquivo, indice);
  if (item.fase !== 'confirmado' || !item.documentoAPublicarId)
    faltas.push({
      campo: `anexos[${indice}].documentoId`,
      mensagem: 'Aguarde a confirmação do envio do anexo.',
      mostraAntesDoEnvio: true,
    });
  return faltas;
}

function reconciliarAnexos(
  anteriores: readonly AnexoEmConsulta[],
  atuais: readonly AnexoEmConsulta[],
  editados: readonly AnexoEmConsulta[],
): AnexoEmConsulta[] {
  const removidos = editados.filter((item) => anexoEditadoAusente(item, anteriores, atuais));
  return [
    ...removidos,
    ...atuais.flatMap((atual) => reconciliarAnexo(atual, anteriores, editados)),
  ];
}

function reconciliarAnexo(
  atual: AnexoEmConsulta,
  anteriores: readonly AnexoEmConsulta[],
  editados: readonly AnexoEmConsulta[],
): AnexoEmConsulta[] {
  const anterior = anteriores.find((item) => item.chave === atual.chave);
  const editado = editados.find((item) => item.chave === atual.chave);
  if (anterior && !editado) return [];
  const nome = editado && anterior && editado.nome !== anterior.nome ? editado.nome : atual.nome;
  return [{ ...atual, nome }];
}

function anexoEditadoAusente(
  item: AnexoEmConsulta,
  anteriores: readonly AnexoEmConsulta[],
  atuais: readonly AnexoEmConsulta[],
): boolean {
  const anterior = anteriores.find((anexo) => anexo.chave === item.chave);
  return (
    (!anterior || item.nome !== anterior.nome) &&
    !atuais.some((anexo) => anexo.chave === item.chave)
  );
}
