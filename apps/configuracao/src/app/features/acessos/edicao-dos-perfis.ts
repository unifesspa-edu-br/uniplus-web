import type { FaseDoEnvio } from '@uniplus/shared-core/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  type CausaDeCampo,
  type ProblemDetails,
  ProblemI18nService,
  distribuirCausas,
  textoDasCausas,
  ehTextoDeFaltaDeResposta,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import type { CategoriaDaRemocao, PerfilDto } from '@uniplus/shared-data/autorizacao';
import {
  descartarRecusasDoServidor,
  marcarCausasNoControle,
  marcarRecusaDoServidor,
} from '../../shared/formulario';
import { mensagemDaRecusa } from './falha-de-servidor';
import { telaAberta } from '../../shared/escrita';
import {
  CODIGO_NOME_DUPLICADO,
  type CampoDoPerfil,
  controleDoCampoDoServidor,
  criarFormularioDePerfil,
  exigirCamposDaProposta,
  valoresDoPerfil,
} from './perfil-form';
import { CatalogoDePermissoesStore } from './versoes/catalogo-de-permissoes.store';
import {
  destinoDaProposta,
  diferencaDaVersao,
  type DestinoDaProposta,
} from './versoes/diferenca-da-versao';
import { DocumentoDaVersaoService } from './versoes/documento-da-versao.service';
import { EnvioDaVersao, type DesfechoDoEnvio, type PlanoDeEnvio } from './versoes/envio-da-versao';
import { EscritaDoPerfil } from './versoes/escrita-do-perfil';

const SEM_PERMISSAO = 'Marque ao menos uma permissão.';
const SEM_DOCUMENTO = 'Anexe o PDF do documento instituidor.';
const SEM_MUDANCA =
  'Nada mudou. Altere o nome, a descrição, as permissões ou o documento para enviar.';
const DOCUMENTO_NAO_ENVIADO =
  'A versão foi registrada, mas o documento não foi enviado. Abra o perfil e envie o documento.';
const DOCUMENTO_SEM_RESPOSTA =
  'A versão foi registrada, mas não houve resposta sobre o documento. Abra o perfil e confira o documento.';

/** Sem resposta, não se sabe se o documento chegou: a pessoa confere antes de reenviar. */
const avisoDoDocumento = (mensagem: string): string => {
  const semResposta = ehTextoDeFaltaDeResposta(mensagem);
  return `${semResposta ? DOCUMENTO_SEM_RESPOSTA : DOCUMENTO_NAO_ENVIADO} ${mensagem}`;
};

const SUCESSO: Readonly<Record<PlanoDeEnvio['tipo'], string>> = {
  criacao: 'Perfil criado',
  proposta: 'Versão proposta',
  remocao: 'Permissões removidas',
};

/**
 * Estado e envio do formulário de perfil: o perfil novo e a proposta de versão de um perfil que
 * existe. As permissões acrescentadas e removidas aparecem em relação ao que está em vigor.
 */
@Injectable()
export class EdicaoDosPerfis {
  private readonly escrita = inject(EscritaDoPerfil);
  private readonly envio = inject(EnvioDaVersao);
  private readonly documentos = inject(DocumentoDaVersaoService);
  private readonly catalogo = inject(CatalogoDePermissoesStore);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);
  /** Plano sem resposta definitiva (rede ou 5xx): a retentativa o repete igual, sob a mesma chave. */
  private planoPendente: PlanoDeEnvio | null = null;
  /** Cresce a cada troca de perfil: a resposta do envio feito no anterior deixa de valer. */
  private geracao = 0;
  private readonly aberta = telaAberta();

  readonly form = criarFormularioDePerfil();
  readonly formAberto = signal(false);
  /** O perfil de que se propõe versão; `null` no perfil novo. */
  readonly base = signal<PerfilDto | null>(null);
  readonly marcadas = signal<ReadonlySet<string>>(new Set());
  readonly documento = signal<File | null>(null);
  readonly erroDoDocumento = signal<string | null>(null);
  readonly erroDasPermissoes = signal<string | null>(null);
  readonly erroDoForm = signal<string | null>(null);
  readonly fase = signal<FaseDoEnvio | null>(null);
  /** O envio ficou sem desfecho conhecido: os campos não mudam até repetir o mesmo envio. */
  readonly envioEmAberto = signal(false);

  private readonly valores = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  readonly emVigor = computed(
    () => this.base()?.composicaoEmVigor?.permissoes.map((p) => p.codigo) ?? [],
  );
  readonly diferenca = computed(() => diferencaDaVersao(this.emVigor(), this.marcadas()));
  private readonly conteudoMudou = computed(() => {
    const base = this.base();
    const { nome, descricao, protocolo } = this.valores();
    const documentoNovo = this.documento() !== null || !!protocolo?.trim();
    return (
      base === null ||
      documentoNovo ||
      nome?.trim() !== base.nome ||
      descricao?.trim() !== base.descricao
    );
  });
  readonly destino = computed(() =>
    this.base() === null ? 'versao' : destinoDaProposta(this.diferenca(), this.conteudoMudou()),
  );
  readonly exigeDocumento = computed(() => this.destino() === 'versao');
  readonly exigeRemocao = computed(
    () => this.base() !== null && this.diferenca().remocao.length > 0,
  );

  constructor() {
    effect(() =>
      exigirCamposDaProposta(this.form, {
        documento: this.exigeDocumento(),
        remocao: this.exigeRemocao(),
      }),
    );
  }

  abrirCriacao(): void {
    this.abrir(null);
  }

  abrirProposta(perfil: PerfilDto): void {
    this.abrir(perfil);
  }

  /** Fecha o formulário e esquece o envio sem desfecho; a próxima abertura recomeça os campos. */
  abandonar(): void {
    this.geracao++;
    this.envio.abandonar();
    this.planoPendente = null;
    this.envioEmAberto.set(false);
    this.formAberto.set(false);
  }

  alternar(codigo: string): void {
    const proximas = new Set(this.marcadas());
    if (!proximas.delete(codigo)) proximas.add(codigo);
    this.marcadas.set(proximas);
    this.erroDasPermissoes.set(null);
  }

  aoEnviar(): void {
    if (!this.escrita.salvando()) void this.salvar();
  }

  async salvar(): Promise<void> {
    if (this.escrita.gravando()) return;
    this.erroDoForm.set(null);
    descartarRecusasDoServidor(this.form);
    const plano = this.planoPendente ?? this.planoValido();
    if (plano === null) return;
    await this.escrita.executar(
      'salvando',
      () => this.enviar(plano),
      (m) => this.erroDoForm.set(m),
    );
  }

  private abrir(base: PerfilDto | null): void {
    if (this.escrita.gravando()) return;
    this.escrita.erroDaAcao.set(null);
    this.planoPendente = null;
    this.envioEmAberto.set(false);
    this.base.set(base);
    this.form.reset(valoresDoPerfil(base));
    this.marcadas.set(new Set(base?.composicaoEmVigor?.permissoes.map((p) => p.codigo) ?? []));
    this.documento.set(null);
    this.limparErros();
    this.catalogo.carregar();
    this.formAberto.set(true);
  }

  private limparErros(): void {
    this.erroDoForm.set(null);
    this.erroDoDocumento.set(null);
    this.erroDasPermissoes.set(null);
  }

  private planoValido(): PlanoDeEnvio | null {
    const destino = this.destino();
    const arquivo = this.documento();
    const falhas = this.conferirCampos(destino, arquivo);
    if (this.form.invalid) this.form.markAllAsTouched();
    return falhas || this.form.invalid ? null : this.planoDe(destino, arquivo);
  }

  /** Aponta o que falta fora dos campos de texto; devolve se algo impede o envio. */
  private conferirCampos(destino: DestinoDaProposta, arquivo: File | null): boolean {
    const semMudanca = destino === 'nada';
    const semPermissao = destino === 'versao' && this.marcadas().size === 0;
    const semDocumento = this.exigeDocumento() && arquivo === null;
    this.erroDoForm.set(semMudanca ? SEM_MUDANCA : null);
    this.erroDasPermissoes.set(semPermissao ? SEM_PERMISSAO : null);
    this.erroDoDocumento.set(semDocumento ? SEM_DOCUMENTO : null);
    return semMudanca || semPermissao || semDocumento;
  }

  private planoDe(destino: DestinoDaProposta, arquivo: File | null): PlanoDeEnvio | null {
    const base = this.base();
    if (destino === 'remocao' && base !== null) return this.planoDeRemocao(base);
    if (arquivo === null) return null;
    const dados = this.dadosDaVersao(arquivo);
    if (base === null) return { tipo: 'criacao', corpo: dados, arquivo };
    const corpo = { ...dados, ...this.remocaoDaProposta() };
    return { tipo: 'proposta', perfilId: base.id, corpo, arquivo };
  }

  private planoDeRemocao(base: PerfilDto): PlanoDeEnvio {
    const permissoes = [...this.diferenca().remocao];
    return {
      tipo: 'remocao',
      perfilId: base.id,
      corpo: { permissoes, ...this.motivoDaRemocao() },
    };
  }

  private dadosDaVersao(arquivo: File) {
    const campos = this.form.getRawValue();
    return {
      nome: campos.nome.trim(),
      descricao: campos.descricao.trim(),
      permissoes: [...this.marcadas()].sort(),
      protocolo: campos.protocolo.trim(),
      tamanhoDoDocumento: arquivo.size,
    };
  }

  private motivoDaRemocao(): { motivo: string; categoria: CategoriaDaRemocao } {
    const { motivoDaRemocao, categoriaDaRemocao } = this.form.getRawValue();
    return { motivo: motivoDaRemocao.trim(), categoria: categoriaDaRemocao as CategoriaDaRemocao };
  }

  /** A proposta que retira permissão leva o motivo e a categoria; nas demais os campos não vão. */
  private remocaoDaProposta(): {
    motivoDaRemocao?: string;
    categoriaDaRemocao?: CategoriaDaRemocao;
  } {
    if (!this.exigeRemocao()) return {};
    const { motivo, categoria } = this.motivoDaRemocao();
    return { motivoDaRemocao: motivo, categoriaDaRemocao: categoria };
  }

  private async enviar(plano: PlanoDeEnvio): Promise<void> {
    const geracao = this.geracao;
    try {
      const desfecho = await this.envio.executar(plano, (fase) => this.fase.set(fase));
      if (this.aberta() && geracao === this.geracao) this.aplicar(desfecho, plano);
    } finally {
      this.fase.set(null);
    }
  }

  private aplicar(desfecho: DesfechoDoEnvio, plano: PlanoDeEnvio): void {
    if (desfecho.tipo === 'recusado') {
      this.recusar(desfecho.problema, desfecho.inconclusivo, plano);
      return;
    }
    this.planoPendente = null;
    this.envioEmAberto.set(false);
    this.formAberto.set(false);
    if (desfecho.tipo === 'sem_documento') {
      this.escrita.erroDaAcao.set(avisoDoDocumento(this.documentos.textoDaFalha(desfecho)));
    } else {
      this.notificacoes.success(SUCESSO[plano.tipo]);
    }
    this.escrita.recarregar();
  }

  private recusar(problema: ProblemDetails, inconclusivo: boolean, plano: PlanoDeEnvio): void {
    this.planoPendente = inconclusivo ? plano : null;
    this.envioEmAberto.set(inconclusivo);
    const motivo = this.texto(problema);
    if (!inconclusivo && this.aplicarErrosDeCampo(problema)) return;
    this.erroDoForm.set(inconclusivo ? `${motivo} ${INCONCLUSIVO[plano.tipo]}` : motivo);
  }

  private texto(problema: ProblemDetails): string {
    return mensagemDaRecusa(this.problemas, this.notificacoes, problema);
  }

  /**
   * Marca o campo recusado: cada causa que o servidor aponta em `errors`, todas as de um campo
   * juntas, ou, sem `errors`, o nome já existente (409) pelo código. A causa sem campo, ou de campo
   * que o formulário não tem, vai ao resumo, sem perder as que foram aos campos.
   */
  private aplicarErrosDeCampo(problema: ProblemDetails): boolean {
    const semCausas = (problema.errors?.length ?? 0) === 0;
    const nomeDuplicado = semCausas && problema.code === CODIGO_NOME_DUPLICADO;
    if (nomeDuplicado) {
      marcarRecusaDoServidor(this.form.controls.nome, problema.code, this.texto(problema));
    }
    const { porCampo, gerais } = distribuirCausas(problema.errors, (campo) =>
      this.campoNaTela(campo),
    );
    porCampo.forEach((causas, campo) => this.aplicarCausas(campo, causas, problema));
    if (gerais.length > 0) this.erroDoForm.set(textoDasCausas(gerais));
    return nomeDuplicado || porCampo.size > 0 || gerais.length > 0;
  }

  /** O campo da recusa, só se a tela o mostra agora; senão a causa vai ao resumo. */
  private campoNaTela(campo: string): CampoDaRecusaDoPerfil | null {
    const destino = campoDaRecusaDoPerfil(campo);
    return destino !== null && this.mostraOCampo[destino]() ? destino : null;
  }

  /** A remoção só aparece quando a proposta retira permissão; o protocolo, fora do perfil novo sem documento. */
  private readonly mostraOCampo: Readonly<Record<CampoDaRecusaDoPerfil, () => boolean>> = {
    nome: () => true,
    descricao: () => true,
    permissoes: () => true,
    protocolo: () => this.base() !== null || this.exigeDocumento(),
    motivoDaRemocao: () => this.exigeRemocao(),
    categoriaDaRemocao: () => this.exigeRemocao(),
  };

  /** A lista de permissões não é controle do formulário: mostra as recusas dela num só texto. */
  private aplicarCausas(
    campo: CampoDaRecusaDoPerfil,
    causas: readonly CausaDeCampo[],
    problema: ProblemDetails,
  ): void {
    if (campo === 'permissoes') this.erroDasPermissoes.set(textoDasCausas(causas));
    else marcarCausasNoControle(this.form.controls[campo], causas, problema);
  }
}

type CampoDaRecusaDoPerfil = CampoDoPerfil | 'permissoes';

function campoDaRecusaDoPerfil(campo: string): CampoDaRecusaDoPerfil | null {
  return campo.toLowerCase() === 'permissoes' ? 'permissoes' : controleDoCampoDoServidor(campo);
}

const INCONCLUSIVO: Readonly<Record<PlanoDeEnvio['tipo'], string>> = {
  criacao:
    'Não foi possível saber se o perfil foi criado. Confira a lista de perfis; se ele não aparecer, salve de novo: o envio é o mesmo e não se repete.',
  proposta:
    'Não foi possível saber se a versão foi registrada. Confira o perfil; se ela não aparecer, envie de novo: o envio é o mesmo e não se repete.',
  remocao:
    'Não foi possível saber se as permissões foram removidas. Confira o perfil; se elas continuarem, envie de novo: o envio é o mesmo e não se repete.',
};
