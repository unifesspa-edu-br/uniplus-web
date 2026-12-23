import {
  CICLO_NOVO_NAO_DECLARADO,
  indiceDoCiclo,
  problemaComCampoDeCiclo,
} from './recusa-de-ciclo-novo';
import {
  Injectable,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import type {
  AnaliseDaRetificacaoRequest,
  PedidoDeRetificacao,
} from '@uniplus/shared-data/selecao';
import type { FalhaDaPublicacao } from './falha-local-da-retificacao';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { CatalogoDeDocumentos } from '../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { nenhumaFaseColetaInscricao } from './fases-da-inscricao';
import { dadosDoCampo } from './campos-da-retificacao';
import type { FaltaDoCampo } from './falta-do-campo';
import { EnvioDaRetificacao } from './envio-da-retificacao.service';
import {
  AnaliseDaRetificacao,
  problemaDaAnalise,
  problemaDasRecusas,
} from './analise-da-retificacao.service';
import {
  CiclosNovosDaRetificacao,
  identidadeDoCiclo,
  identificadorDoCiclo,
} from './ciclos-novos-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { ConversaoDasExigenciasNovas } from './exigencias/conversao-das-exigencias-novas.service';
import {
  recusasDasBancasNoDocumento,
  recusasDasBancasRetiradas,
} from './bancas/recusas-das-bancas-no-documento';
import { recusasPorExigencia } from './exigencias/recusas-por-exigencia';
import { recusasDaEtapaRetirada } from './recusas-da-etapa-de-conferencia';
import { recusaSegura } from './recusa-segura';
import { prepararRecusaDaPublicacao } from './bancas/preparar-recusa-da-publicacao';
import { configuracaoDoEnvio } from './configuracao-do-envio';
import { NomesDoArquivo } from './configuracao-preparada/nomes-do-arquivo.service';
import { grupoDaRecusaDoPreenchimento } from './vagas/recusas-do-preenchimento-na-retificacao';
import { PreenchimentoDasVagasDaRetificacao } from './vagas/preenchimento-das-vagas-da-retificacao.service';
import {
  CODIGO_FORMULARIO_OBRIGATORIO,
  recusasDeFormularioObrigatorio,
} from './recusas-de-formulario-obrigatorio';
import {
  recusasDosItensDeConferencia,
  recusasDosItensRetirados,
} from './bancas/recusas-dos-itens-de-conferencia';

@Injectable()
export class PublicacaoDaRetificacao {
  private readonly preenchimento = inject(PreenchimentoDasVagasDaRetificacao, { optional: true });
  private readonly nomesDoArquivo = inject(NomesDoArquivo, { optional: true });
  readonly edicao = inject(RetificacaoEmEdicao);
  private readonly catalogo = inject(CatalogoDeDocumentos);
  private readonly catalogoDeFases = inject(CatalogoDeFases);
  private readonly leitura = inject(LeituraDaVersaoVigente);
  readonly situacaoDoPeriodo = computed(() => {
    const documento = this.edicao.documento();
    const estado = this.leitura.estado();
    return documento
      ? nenhumaFaseColetaInscricao(
          documento,
          estado.estado === 'aberta' ? estado.processo : null,
          this.catalogoDeFases.fases(),
        )
      : { mostrar: false, obrigatorio: false };
  });
  readonly mostrarPeriodo = computed(() => this.situacaoDoPeriodo().mostrar);
  readonly exigirPeriodo = computed(
    () =>
      this.mostrarPeriodo() &&
      (this.situacaoDoPeriodo().obrigatorio || this.ato.periodoPreenchido()),
  );
  constructor() {
    effect(() => {
      const atuais = this.edicao.documento()?.cronograma?.fases ?? [];
      const estado = this.leitura.estado();
      if (estado.estado !== 'aberta') return;
      const codigos = new Set(estado.processo.cronogramaFases?.map((fase) => fase.codigo) ?? []);
      if (atuais.some((fase) => !codigos.has(fase.tipoFaseCodigo)))
        untracked(() => this.catalogoDeFases.carregar());
    });
  }
  readonly conversao = inject(ConversaoDasExigenciasNovas);
  readonly ato = inject(AtoDaRetificacaoEmEdicao);
  readonly arquivos = inject(ArquivosDaRetificacao);
  readonly envio = inject(EnvioDaRetificacao);
  readonly analise = inject(AnaliseDaRetificacao);
  readonly ciclos = inject(CiclosNovosDaRetificacao);
  readonly analiseAtual = computed(() => {
    const base = this.edicao.base();
    const corpo = this.corpoDaAnalise();
    return !!base && !!corpo && this.analise.corresponde(base.id, corpo, base.etag);
  });
  private readonly faltaDoPreenchimento = computed<readonly FaltaDoCampo[]>(() =>
    this.preenchimento?.bloco() && this.preenchimento.temEscolhaEmAndamento()
      ? [
          {
            campo: 'preenchimentoDasVagas',
            mensagem: 'Conclua a escolha das regras de preenchimento das vagas.',
            mostraAntesDoEnvio: true,
          },
        ]
      : [],
  );
  readonly faltas = computed<readonly FaltaDoCampo[]>(() => [
    ...this.edicao.faltasDasDatas(),
    ...this.conversao.faltas(),
    ...this.ato.faltas(),
    ...(this.exigirPeriodo() ? this.ato.faltasDoPeriodo() : []),
    ...this.arquivos.faltas(),
    ...this.faltaDoPreenchimento(),
  ]);
  private readonly recusaDaAnalise = signal<{
    estado: ReturnType<EnvioDaRetificacao['estado']>;
    resultado: ReturnType<AnaliseDaRetificacao['resultado']>;
    problema: ReturnType<AnaliseDaRetificacao['problema']>;
  } | null>(null);
  readonly problemaDoEnvio = computed(() => {
    const estado = this.envio.estado();
    const anterior = this.recusaDaAnalise();
    if (
      estado === anterior?.estado &&
      (!this.analiseAtual() ||
        anterior.resultado !== this.analise.resultado() ||
        anterior.problema !== this.analise.problema())
    )
      return null;
    return temProblema(estado) ? estado.problema : null;
  });
  readonly recusas = linkedSignal(() => {
    const estado = this.envio.estado();
    const especiais = this.recusasDeFormulario();
    if (!temProblema(estado) || !this.problemaDoEnvio()) return [];
    return recusasDoProblema(problemaComCampoDeCiclo(estado.problema))
      .deCampo.filter((recusa) => !especiais.some((item) => item.recusa.ordem === recusa.ordem))
      .map((recusa) => detalheDaRecusa(recusaNaLista(recusa), estado.problema));
  });
  readonly alteracoes = this.edicao.alteracoes;
  readonly recusasDoPreenchimento = computed(() =>
    this.recusas().map((recusa) => prepararRecusaDaPublicacao(recusa, this.tituloDaFalha())),
  );
  /** Com um arquivo em uso, não há seção de edição para receber as recusas: valem as do resumo. */
  readonly recusasDeFormulario = computed(() => {
    const estado = this.envio.estado();
    return temProblema(estado) && this.problemaDoEnvio() && !this.edicao.arquivoCompleto()
      ? recusasDeFormularioObrigatorio(estado.problema, this.documentoDasRecusas()).filter((item) =>
          this.edicao.documento()?.cronograma?.fases?.some((fase) => fase.chave === item.chave),
        )
      : [];
  });
  private readonly recusasNasSecoes = computed(() =>
    this.edicao.arquivoCompleto() ? [] : this.recusas(),
  );
  readonly recusasDasExigencias = computed(() =>
    recusasPorExigencia(
      this.recusasNasSecoes(),
      this.envio.documentoEnviado(),
      this.tituloDaFalha(),
    ),
  );
  readonly recusasDasBancas = computed(() =>
    recusasDasBancasNoDocumento(
      this.recusasNasSecoes(),
      this.envio.documentoEnviado(),
      this.tituloDaFalha(),
    ),
  );
  readonly recusasDosItens = computed(() =>
    recusasDosItensDeConferencia(
      this.recusasNasSecoes(),
      this.envio.documentoEnviado(),
      this.tituloDaFalha(),
    ),
  );
  readonly recusasDasEtapasRetiradas = computed(() =>
    recusasDaEtapaRetirada(
      this.recusasNasSecoes(),
      this.envio.documentoEnviado(),
      this.edicao.documento(),
    ).map((recusa) => recusaSegura(recusa, this.tituloDaFalha())),
  );
  readonly recusasDasBancasRetiradas = computed(() =>
    [
      ...recusasDasBancasRetiradas(this.recusasDasBancas(), this.edicao.documento()),
      ...recusasDosItensRetirados(this.recusasDosItens(), this.edicao.documento()),
    ]
      .filter(
        (recusa, indice, todas) =>
          todas.findIndex((outra) => outra.ordem === recusa.ordem) === indice,
      )
      .sort((primeira, segunda) => primeira.ordem - segunda.ordem),
  );
  private readonly tituloDaFalha = computed(() => {
    const estado = this.envio.estado();
    return temProblema(estado) ? estado.problema.title : '';
  });
  readonly documentoDasRecusas = computed(() => {
    const documento = this.envio.documentoEnviado() ?? this.edicao.documento();
    return documento && this.edicao.comNomes(documento);
  });
  readonly dadosDoCampo = (campo: string) =>
    dadosDoCampo(campo, this.documentoDasRecusas(), this.arquivos, {
      tipos: this.catalogo.tiposDocumento(),
      contexto: this.edicao.contextoDoNomeDasExigencias(),
    });
  readonly nomeDoCampo = (campo: string): string | null => {
    const nome = this.dadosDoCampo(campo)?.nome;
    const arquivo = this.edicao.arquivoCompleto() ? this.documentoDasRecusas() : null;
    if (!arquivo || !this.nomesDoArquivo) return nome ?? null;
    const semFase = this.nomesDoArquivo.nomeDoDocumentoSemFase(campo, arquivo);
    return semFase ?? nome ?? this.nomesDoArquivo.nomeDaParte(campo, arquivo);
  };
  retirarRecusasDoPreenchimento(grupo: 'ocupacao' | 'quadro' | 'momento'): void {
    this.recusas.update((recusas) =>
      recusas.filter((recusa) => grupoDaRecusaDoPreenchimento(recusa.campo) !== grupo),
    );
  }
  /** `null` enquanto faltar o edital ou o ano do ato, que o contrato exige como número. */
  pedido(): PedidoDeRetificacao | null {
    const configuracao = this.edicao.documento();
    const documentoEditalId = this.arquivos.documentoEditalId();
    if (!configuracao || !documentoEditalId || this.ato.faltaOAno()) return null;
    const anexos = this.arquivos.anexos();
    const ciclosNovos = this.ciclosNovos();
    return {
      configuracao: configuracaoDoEnvio(configuracao),
      ...this.ato.declaracao(),
      ...this.periodo(),
      documentoEditalId,
      ...(anexos === undefined ? {} : { anexos }),
      ...(ciclosNovos.length ? { ciclosNovos } : {}),
    };
  }
  private ciclosNovos() {
    return this.ciclos.marcados().map(({ rotulo: _rotulo, ...ciclo }) => ciclo);
  }
  private periodo() {
    return this.mostrarPeriodo() ? this.ato.periodo() : {};
  }
  corpoDaAnalise() {
    const pedido = this.pedido();
    if (!pedido) return null;
    const tipo = pedido.ato?.tipoAtoCodigo;
    return {
      configuracao: pedido.configuracao,
      ciclosNovos: pedido.ciclosNovos ?? [],
      ...periodoDaAnalise(pedido),
      ...(tipo ? { ato: { tipoAtoCodigo: tipo } } : {}),
    };
  }
  /** Não depende do ato nem do edital: a API confere só o que não depende deles. */
  corpoDaConferenciaDoArquivo(): AnaliseDaRetificacaoRequest | null {
    const arquivo = this.edicao.arquivoCompleto() ? this.edicao.documento() : null;
    if (!arquivo) return null;
    return {
      configuracao: configuracaoDoEnvio(arquivo),
      ciclosNovos: this.ciclosNovos(),
      ...this.periodo(),
    };
  }
  concluirAnalise(
    id: string,
    corpo: NonNullable<ReturnType<PublicacaoDaRetificacao['corpoDaAnalise']>>,
    etag: string,
  ): boolean {
    const pedido = this.pedido();
    if (!pedido || !this.analise.corresponde(id, corpo, etag)) return false;
    const problema = this.analise.problema();
    const resultado = this.analise.resultado();
    if (problema) this.envio.recusarConferencia(problemaDaAnalise(problema), pedido);
    else if (resultado?.errors.length)
      this.envio.recusarConferencia(problemaDasRecusas(resultado), pedido);
    if (problema || resultado?.errors.length) this.guardarRecusaDaAnalise(resultado, problema);
    return this.analise.valida(id, corpo, etag);
  }
  private guardarRecusaDaAnalise(
    resultado: ReturnType<AnaliseDaRetificacao['resultado']>,
    problema: ReturnType<AnaliseDaRetificacao['problema']>,
  ): void {
    this.recusaDaAnalise.set({ estado: this.envio.estado(), resultado, problema });
  }
  cicloDaRecusa(campo: string): string | null {
    const indice = indiceDoCiclo(campo);
    const estado = this.envio.estado();
    if (indice === null || !temProblemaDaPublicacao(estado)) return null;
    const ciclo = estado.pedido.ciclosNovos?.[indice];
    return ciclo ? identidadeDoCiclo(ciclo) : null;
  }
  destinoDoCiclo(campo: string): string | null {
    const identidade = this.cicloDaRecusa(campo);
    const item = this.ciclos.disponiveis().find((ciclo) => identidadeDoCiclo(ciclo) === identidade);
    return item ? identificadorDoCiclo(item) : null;
  }
  limpar(): void {
    this.recusas.set([]);
    this.ciclos.limpar();
    this.ato.limpar();
    this.arquivos.limpar();
  }
  reiniciar(): void {
    this.limpar();
    this.envio.reiniciar();
  }
}

function recusaNaLista(recusa: import('@uniplus/shared-core/http').RecusaDoProblema) {
  return recusa.codigo === CODIGO_FORMULARIO_OBRIGATORIO
    ? { ...recusa, campo: '/cronograma/fases' }
    : recusa;
}

const CODIGOS_COM_DETALHE = [
  CICLO_NOVO_NAO_DECLARADO,
  'uniplus.selecao.retificacao.ciclo_novo_de_item_sem_preliminar_aberto',
  'uniplus.selecao.retificacao.fase_nova_ja_iniciada',
  'uniplus.publicacoes.ato_normativo.ato_ja_retificado',
];
function detalheDaRecusa(
  recusa: import('@uniplus/shared-core/http').RecusaDoProblema,
  problema: FalhaDaPublicacao,
) {
  const banca = /^\/(?:cronograma\/fases\/\d+\/bancasRequeridas|etapas\/\d+\/bancas)\/\d+$/.test(
    recusa.campo,
  );
  const mesmoCodigo = 'code' in problema && recusa.codigo === problema.code;
  if ((!CODIGOS_COM_DETALHE.includes(recusa.codigo) && !(banca && mesmoCodigo)) || !problema.detail)
    return recusa;
  const textos = [recusa.mensagem, problema.title, problema.detail].filter(Boolean);
  return { ...recusa, mensagem: [...new Set(textos)].join(' — ') };
}

function periodoDaAnalise(pedido: PedidoDeRetificacao) {
  return {
    ...(pedido.periodoInscricaoInicio == null
      ? {}
      : { periodoInscricaoInicio: pedido.periodoInscricaoInicio }),
    ...(pedido.periodoInscricaoFim == null
      ? {}
      : { periodoInscricaoFim: pedido.periodoInscricaoFim }),
  };
}

function temProblemaDaPublicacao(
  estado: ReturnType<EnvioDaRetificacao['estado']>,
): estado is Extract<
  ReturnType<EnvioDaRetificacao['estado']>,
  { estado: 'recusado' | 'versaoMudou' }
> {
  return estado.estado === 'recusado' || estado.estado === 'versaoMudou';
}

function temProblema(
  estado: ReturnType<EnvioDaRetificacao['estado']>,
): estado is Extract<ReturnType<EnvioDaRetificacao['estado']>, { problema: FalhaDaPublicacao }> {
  return temProblemaDaPublicacao(estado) || estado.estado === 'naoConfirmado';
}
