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
import { seDecide, type DocumentoDoParecer } from './documento-do-parecer';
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

function mesmasChaves(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((chave) => b.includes(chave));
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
  readonly respostas = this.marcas.asReadonly();
  readonly valores = computed<ValoresDoParecer>(() => ({
    ...this.preenchido(),
    conferencia: this.marcas(),
  }));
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
  readonly errosDaTela = computed(() => errosDePreenchimento(this.preenchimento()));
  readonly textos = computed(() => this.textosDigitados());
  readonly textoDoAceite = computed(() => this.aceiteDigitado());
  readonly temTextoDigitado = computed(
    () => this.textos().length > 0 || this.textoDoAceite() !== '',
  );

  constructor() {
    this.formulario.valueChanges
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.preenchido.set(this.formulario.getRawValue()));
  }

  /** A pessoa marcou ou limpou um item: ele já não acompanha o parecer registrado. */
  marcar(marcacao: MarcacaoFeita): void {
    this.marcasAlteradas.add(marcacao.chave);
    this.marcas.update((atuais) => comMarcacao(atuais, marcacao));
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
  }

  /** O parecer foi registrado: o que está nos campos deixa de ser alteração por enviar. */
  confirmarRegistro(): void {
    this.registrado.set(this.valores());
    this.formulario.markAsPristine();
    this.marcasAlteradas.clear();
    this.mudanca.set(null);
  }

  /** Começa do zero: o cadastro em tela é outro. */
  limpar(): void {
    this.registrado.set(SEM_PARECER);
    this.formulario.reset();
    this.marcas.set({});
    this.marcasAlteradas.clear();
    this.titulos.clear();
    this.mudanca.set(null);
    this.cadastroLido.set(null);
  }

  pedido(): PedidoDeParecerDto {
    const { versaoDasMarcacoes } = this.cadastroLido()?.rascunhoDaConferencia ?? {};
    return pedidoDoParecer({ ...this.documentosEChaves(), versaoDasMarcacoes }, this.valores());
  }

  private seguirORegistrado(vigente: ValoresDoParecer): void {
    this.registrado.set(vigente);
    seguirOVigente(this.formulario, vigente);
    this.seguirNaConferencia(vigente.conferencia);
  }

  private seguirNaConferencia(registradas: RespostasDaConferencia): void {
    const alteradas = [...this.marcasAlteradas].map((chave) => [chave, this.marcas()[chave]]);
    this.marcas.set({ ...registradas, ...Object.fromEntries(alteradas) });
  }

  private documentosEChaves() {
    return { documentos: this.documentos(), chaves: this.conferencia().map((item) => item.chave) };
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
    const digitado = textoDe(titulo, campo.getRawValue());
    return JSON.stringify(digitado) === JSON.stringify(registrado) ? null : digitado;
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
    const houve = retirados.length > 0 || novos.length > 0 || conferenciaMudou;
    // Uma releitura sem diferença não apaga o aviso da anterior.
    if (houve) this.mudanca.set({ retirados, novos, conferenciaMudou });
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
