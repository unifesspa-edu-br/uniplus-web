import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  SentidoDoMotivoCodigo,
  type CadastroAbertoDto,
  type ItemDeConferenciaDto,
  type MotivoOferecidoABancaDto,
  type PedidoDeParecerDto,
} from '@uniplus/shared-data/selecao';

import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import {
  aceiteCabe,
  respostaDoAceite,
  respostaDoVigente,
  type RespostaDoAceite,
} from './aceite-do-cadastro';
import { seDecide, type DocumentoDoParecer } from './documento-do-parecer';
import { retratoDosCampos, temEscolhaDiferente } from './escolhas-por-enviar';
import {
  acrescentarCampos,
  novoFormularioDoParecer,
  type FormularioDoParecer,
  type ValoresDoDocumento,
  type ValoresDoParecer,
} from './formulario-do-parecer';
import {
  comMarcacao,
  type MarcacaoFeita,
  type RespostasDaConferencia,
} from '../cadastro/conferencia';
import { SEM_PARECER, seguirOVigente, valoresDoVigente } from './parecer-vigente';
import { pedidoDoParecer } from './pedido-do-parecer';
import { todosAceitos } from './situacao-dos-documentos';
import { errosDePreenchimento, type PreenchimentoDoParecer } from './validacao-do-parecer';

/** O que foi digitado em um documento e ainda não está registrado. */
export interface TextoDigitado {
  readonly titulo: string;
  readonly texto: string;
  readonly itensDoEdital: readonly string[];
}

/** O que mudou nos documentos entre a leitura anterior e a atual. */
export interface MudancaNosDocumentos {
  readonly retirados: readonly TextoDigitado[];
  readonly novos: readonly string[];
  readonly conferenciaMudou: boolean;
}

function textoDe(titulo: string, valores: ValoresDoDocumento | undefined): TextoDigitado | null {
  const texto = valores?.texto.trim() ?? '';
  const emDigitacao = valores?.itemEmDigitacao.trim() ?? '';
  const incluidos = valores?.itensDoEdital ?? [];
  const itensDoEdital = emDigitacao === '' ? incluidos : [...incluidos, emDigitacao];
  return texto === '' && itensDoEdital.length === 0 ? null : { titulo, texto, itensDoEdital };
}

/** Tira do digitado o que é igual ao registrado: isso a pessoa não escreveu. */
function semORegistrado(
  digitado: TextoDigitado | null,
  registrado: TextoDigitado | null,
): TextoDigitado | null {
  if (!digitado) return null;
  const { titulo } = digitado;
  const texto = digitado.texto === registrado?.texto ? '' : digitado.texto;
  const mesmos = mesmasChaves(digitado.itensDoEdital, registrado?.itensDoEdital ?? []);
  const itensDoEdital = mesmos ? [] : digitado.itensDoEdital;
  return texto === '' && itensDoEdital.length === 0 ? null : { titulo, texto, itensDoEdital };
}

/** Soma a mudança nova ao aviso ainda em tela: o que já tinha saído não some dele. */
function somada(
  anterior: MudancaNosDocumentos | null,
  atual: MudancaNosDocumentos,
  documentos: readonly DocumentoDoParecer[],
): MudancaNosDocumentos {
  if (!anterior) return atual;
  const presentes = new Set(documentos.map((documento) => documento.titulo));
  return {
    retirados: [...anterior.retirados, ...atual.retirados].filter((r) => !presentes.has(r.titulo)),
    novos: [...anterior.novos, ...atual.novos].filter((titulo) => presentes.has(titulo)),
    conferenciaMudou: anterior.conferenciaMudou || atual.conferenciaMudou,
  };
}

/** Depois do registro, o aviso fica só com o que foi digitado e não foi no pedido. */
function soOQueNaoFoiEnviado(mudanca: MudancaNosDocumentos | null): MudancaNosDocumentos | null {
  const retirados = (mudanca?.retirados ?? []).filter(
    (retirado) => retirado.texto !== '' || retirado.itensDoEdital.length > 0,
  );
  return retirados.length === 0 ? null : { retirados, novos: [], conferenciaMudou: false };
}

function mesmasChaves(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((chave) => b.includes(chave));
}

interface DigitadoNoParecer {
  readonly textos: readonly TextoDigitado[];
  readonly textoDoAceite: string;
}

/** O que a pessoa está preenchendo no parecer de um cadastro. Nada disso vai ao navegador. */
@Injectable()
export class EstadoDoParecer {
  readonly formulario: FormularioDoParecer = novoFormularioDoParecer();
  private readonly preenchido = signal(this.formulario.getRawValue());
  private readonly marcas = signal<RespostasDaConferencia>({});
  private readonly marcasAlteradas = new Set<string>();
  private readonly cadastroLido = signal<CadastroAbertoDto | null>(null);
  /** O parecer registrado na forma dos campos: o que é igual a ele não está por enviar. */
  private readonly registrado = signal(SEM_PARECER);
  /** Os documentos já vistos: o texto do que sair da lista continua identificado. */
  private readonly titulos = new Map<string, string>();
  private readonly resposta = signal<RespostaDoAceite | null>(null);
  /** Os campos como estavam no último envio, para saber se a pessoa mudou algo depois dele. */
  private enviado: string | null = null;
  /** Depois de uma consulta sobre o envio, os campos são só da pessoa: nada os reescreve. */
  private camposDaPessoa = false;
  /** O que ficou para copiar depois de o cadastro sair da tela. */
  private readonly paraCopiar = signal<DigitadoNoParecer | null>(null);
  private readonly copiaSemDesfecho = signal(false);
  /** O que ficou para copiar pode ter sido gravado por um envio sem resposta. */
  readonly semDesfecho = this.copiaSemDesfecho.asReadonly();
  readonly respostas = this.marcas.asReadonly();
  readonly documentos = signal<readonly DocumentoDoParecer[]>([]);
  readonly conferencia = computed<readonly ItemDeConferenciaDto[]>(
    () => this.cadastroLido()?.itensDeConferencia ?? [],
  );
  private readonly motivos = computed(() => this.cadastroLido()?.motivosDeDecisao ?? []);
  readonly mudanca = signal<MudancaNosDocumentos | null>(null);
  readonly motivosFavoraveis = computed(() => this.motivosDe(SentidoDoMotivoCodigo.FAVORAVEL));
  readonly motivosDesfavoraveis = computed(() =>
    this.motivosDe(SentidoDoMotivoCodigo.DESFAVORAVEL),
  );
  readonly tudoAceito = computed(() => todosAceitos(this.documentos(), this.valores()));
  readonly cabeAceite = computed(() =>
    aceiteCabe(this.resposta(), this.documentos(), this.valores()),
  );
  readonly errosDaTela = computed(() => errosDePreenchimento(this.preenchimento()));
  readonly textos = computed(() => this.paraCopiar()?.textos ?? this.textosDigitados());
  readonly textoDoAceite = computed(
    () => this.paraCopiar()?.textoDoAceite ?? this.aceiteDigitado(),
  );
  /** Escolha ou texto que o parecer registrado ainda não tem. */
  readonly temEscolhaPorEnviar = computed(
    () => this.textos().length > 0 || this.textoDoAceite() !== '' || this.temEscolhaNova(),
  );

  constructor() {
    this.formulario.valueChanges
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.preenchido.set(this.formulario.getRawValue()));
  }

  /** Os campos e a lista de conferência; calculados a cada leitura, sem cópia guardada. */
  valores(): ValoresDoParecer {
    return { ...this.preenchido(), conferencia: this.marcas() };
  }

  /** A pessoa marcou ou limpou um item: ele já não acompanha o parecer registrado. */
  marcar(marcacao: MarcacaoFeita): void {
    this.marcasAlteradas.add(marcacao.chave);
    this.marcas.update((atuais) => comMarcacao(atuais, marcacao));
  }

  /** A API respondeu se o aceite cabe nas decisões enviadas; nulo é não ter tratado disso. */
  responderOAceite(enviado: PedidoDeParecerDto, cabe: boolean | null): void {
    const resposta = respostaDoAceite(enviado.itens, cabe);
    if (resposta) this.resposta.set(resposta);
  }

  /** Aplica o parecer registrado e conserva o que a pessoa alterou, item a item. */
  sincronizar(cadastro: CadastroAbertoDto): void {
    const documentos = documentosDoCadastro(cadastro).filter(seDecide);
    const chaves = cadastro.itensDeConferencia.map((item) => item.chave);
    if (this.cadastroLido()) this.registrarMudanca(documentos, chaves);
    acrescentarCampos(
      this.formulario,
      documentos.map((documento) => documento.itemId),
    );
    for (const { itemId, titulo } of documentos) this.titulos.set(itemId, titulo);
    this.seguirORegistrado(valoresDoVigente(cadastro, documentos));
    this.documentos.set(documentos);
    this.cadastroLido.set(cadastro);
    this.resposta.set(respostaDoVigente(cadastro.parecerVigente));
  }

  marcarEnvio(): void {
    this.enviado = retratoDosCampos(this.valores());
  }

  /** O formulário só trava durante o envio: depois dele, a pessoa pode ter mudado os campos. */
  alteradoDesdeOEnvio(): boolean {
    return this.enviado !== null && retratoDosCampos(this.valores()) !== this.enviado;
  }

  /** O que a API tem registrado continua a ser lido; só deixa de ser escrito nos campos. */
  conservarOsCampos(): void {
    this.camposDaPessoa = true;
  }

  /** O parecer foi registrado: o que está nos campos deixa de ser alteração por enviar. */
  confirmarRegistro(): void {
    this.camposDaPessoa = false;
    const presentes = new Set(this.documentos().map((documento) => documento.itemId));
    const { documentos, ...resto } = this.valores();
    const enviados = Object.entries(documentos).filter(([id]) => presentes.has(id));
    this.registrado.set({ ...resto, documentos: Object.fromEntries(enviados) });
    this.marcarComoEnviado(presentes);
    this.marcasAlteradas.clear();
    this.mudanca.update(soOQueNaoFoiEnviado);
  }

  /** Começa do zero: o cadastro em tela é outro. */
  limpar(): void {
    this.registrado.set(SEM_PARECER);
    this.enviado = null;
    this.camposDaPessoa = false;
    this.formulario.reset();
    this.marcas.set({});
    this.marcasAlteradas.clear();
    this.titulos.clear();
    this.resposta.set(null);
    this.mudanca.set(null);
    this.cadastroLido.set(null);
    this.documentos.set([]);
    this.paraCopiar.set(null);
    this.copiaSemDesfecho.set(false);
  }

  /** O acesso ao cadastro terminou: fica só o que a pessoa digitou, para copiar. */
  descartarOsDados(semDesfecho: boolean): void {
    const digitado = { textos: this.textos(), textoDoAceite: this.textoDoAceite() };
    this.limpar();
    this.paraCopiar.set(digitado);
    this.copiaSemDesfecho.set(semDesfecho);
  }

  pedido(): PedidoDeParecerDto {
    return pedidoDoParecer(this.documentosEChaves(), this.valores());
  }

  /** O que foi digitado em documento fora da lista não foi no pedido: continua por enviar. */
  private marcarComoEnviado(presentes: ReadonlySet<string>): void {
    const fora = Object.entries(this.formulario.controls.documentos.controls).filter(
      ([id, campo]) => campo.dirty && !presentes.has(id),
    );
    this.formulario.markAsPristine();
    for (const [, campo] of fora) campo.markAsDirty();
  }

  private seguirORegistrado(vigente: ValoresDoParecer): void {
    this.registrado.set(vigente);
    if (this.camposDaPessoa) return;
    seguirOVigente(this.formulario, vigente);
    this.seguirNaConferencia(vigente.conferencia);
  }

  private seguirNaConferencia(registradas: RespostasDaConferencia): void {
    const alteradas = [...this.marcasAlteradas].map((chave) => [chave, this.marcas()[chave]]);
    this.marcas.set({ ...registradas, ...Object.fromEntries(alteradas) });
  }

  private documentosEChaves() {
    return {
      documentos: this.documentos(),
      chaves: this.conferencia().map((item) => item.chave),
      comAceite: this.cabeAceite(),
    };
  }

  private preenchimento(): PreenchimentoDoParecer {
    const ids = (motivos: readonly MotivoOferecidoABancaDto[]) =>
      new Set(motivos.map((motivo) => motivo.motivoDeDecisaoId));
    return {
      ...this.documentosEChaves(),
      valores: this.valores(),
      motivosFavoraveis: ids(this.motivosFavoraveis()),
      motivosDesfavoraveis: ids(this.motivosDesfavoraveis()),
      comItemRecusado: this.documentosComItemRecusado(),
    };
  }

  private documentosComItemRecusado(): ReadonlySet<string> {
    const campos = this.formulario.controls.documentos.controls;
    const recusado = ([, campo]: [string, (typeof campos)[string]]) =>
      campo.controls.itensDoEdital.hasError('itensRecusados');
    return new Set(
      Object.entries(campos)
        .filter(recusado)
        .map(([id]) => id),
    );
  }

  private motivosDe(sentido: SentidoDoMotivoCodigo): readonly MotivoOferecidoABancaDto[] {
    return this.motivos().filter((motivo) => motivo.sentido.codigo === sentido);
  }

  /** Inclui o texto de documento que saiu da lista: ele não se perde sem a pessoa saber. */
  private textosDigitados(): readonly TextoDigitado[] {
    this.preenchido();
    this.documentos();
    return [...this.titulos].flatMap(([id, titulo]) => this.digitadoEm(id, titulo) ?? []);
  }

  /** O texto alterado em um documento, que o parecer registrado ainda não tem. */
  private digitadoEm(id: string, titulo: string): TextoDigitado | null {
    const registrado = textoDe(titulo, this.registrado().documentos[id]);
    const campo = this.formulario.controls.documentos.controls[id];
    if (!campo || campo.pristine) return null;
    return semORegistrado(textoDe(titulo, campo.getRawValue()), registrado);
  }

  private temEscolhaNova(): boolean {
    const { documentos, chaves } = this.documentosEChaves();
    const emTela = { itemIds: documentos.map((documento) => documento.itemId), chaves };
    return temEscolhaDiferente(this.valores(), this.registrado(), emTela);
  }

  private aceiteDigitado(): string {
    const digitado = this.preenchido().textoDoAceite.trim();
    return digitado === this.registrado().textoDoAceite.trim() ? '' : digitado;
  }

  private registrarMudanca(
    documentos: readonly DocumentoDoParecer[],
    chaves: readonly string[],
  ): void {
    const antes = new Set(this.documentos().map((d) => d.itemId));
    const depois = new Set(documentos.map((d) => d.itemId));
    const retirados = this.retiradosDe(depois);
    const novos = documentos.filter((d) => !antes.has(d.itemId)).map((d) => d.titulo);
    const conferenciaMudou = !mesmasChaves(this.documentosEChaves().chaves, chaves);
    // Uma releitura sem diferença não apaga o aviso da anterior.
    if (retirados.length === 0 && novos.length === 0 && !conferenciaMudou) return;
    const atual = { retirados, novos, conferenciaMudou };
    this.mudanca.update((antes) => somada(antes, atual, documentos));
  }

  /** O documento que saiu aparece no aviso mesmo sem texto, para a pessoa saber qual foi. */
  private retiradosDe(presentes: ReadonlySet<string>): readonly TextoDigitado[] {
    return this.documentos()
      .filter((documento) => !presentes.has(documento.itemId))
      .map(({ itemId, titulo }) => {
        const semTexto = { titulo, texto: '', itensDoEdital: [] };
        return this.digitadoEm(itemId, titulo) ?? semTexto;
      });
  }
}
