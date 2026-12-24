import { Injectable, effect, inject, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormControl, FormGroup } from '@angular/forms';
import { ProblemDetails, ProblemValidationError } from '@uniplus/shared-core/http';
import { filter, merge } from 'rxjs';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import {
  DadoCandidatoDto,
  DadosCandidatoApi,
  OrigemDadoCodigo,
  VOCABULARIO_DE_TIPOS_DO_DADO,
  type CorrecaoDeValorDominioInput,
  type DefinicaoDoDadoInput,
} from '@uniplus/shared-data/configuracao';
import {
  comandoDaCorrecao,
  comandoDoDescritivo,
  comandoDoNovoValor,
  criarFormularioDaCorrecao,
  criarFormularioDaDefinicao,
  criarFormularioDoDescritivo,
  criarFormularioDoNovoValor,
  exigirTextoNaFinalidade,
  ligarDependenciasDaDefinicao,
  valoresDaDefinicao,
  valoresDoDescritivo,
} from './dado-candidato-edicao-form';
import { corpoDaDefinicao } from './dado-candidato.regras';
import { obrigatorioNaoEmBranco } from '../../shared/formulario';
import type { AcaoComChave } from './chaves-do-dado';
import { EscritorDeDado, type Escrita } from './escritor-do-dado';
import {
  ID_DO_FORMULARIO_DA_DEFINICAO,
  ID_DO_NOVO_VALOR,
  ID_DO_SALVAR_DA_DEFINICAO,
  idDaAcaoDoValor,
  idDoValor,
} from './ids-do-dado';
import { trocarDeLugar, type TrocaDeLugar } from '../../shared/ordem/trocar-de-lugar';
import {
  RecusaDaDefinicaoEmEdicao,
  camposDaDefinicaoNaTela,
} from './recusa-da-definicao-em-edicao';
import { aplicarErrosNoFormulario } from './recusas-do-dado';
import { RegrasEmEdicao } from './regras-em-edicao';

/** As seções que se copiam do servidor só quando o dado carregado é outro ou a própria seção salvou. */
interface SecoesARecopiar {
  descritivo: boolean;
  definicao: boolean;
  regras: boolean;
}

const NADA_A_RECOPIAR: SecoesARecopiar = { descritivo: false, definicao: false, regras: false };

/**
 * Todas as escritas da edição de um dado do catálogo: nome e descrição, definição, valores de
 * domínio (acrescentar, corrigir, mover, desativar, reativar) e regras padrão. É a única dona do
 * indicador de gravação: uma escrita impede a outra, e, depois de uma que deu certo, o dado
 * recarregado ainda não chegou — a lista na tela é a antiga, e reordenar ou corrigir a partir dela
 * reenviaria a ordem velha.
 */
@Injectable()
export class EdicaoDoDado extends EscritorDeDado {
  private readonly api = inject(DadosCandidatoApi);

  readonly descritivo = criarFormularioDoDescritivo();
  readonly definicao = criarFormularioDaDefinicao();
  readonly correcao = criarFormularioDaCorrecao();
  readonly novoValor = criarFormularioDoNovoValor();
  readonly regras = new RegrasEmEdicao();
  readonly dependencias = ligarDependenciasDaDefinicao(
    this.definicao,
    this.leitura.dado,
    this.leitura.tipo,
    inject(VOCABULARIO_DE_TIPOS_DO_DADO).itens,
  );

  /** As citações e o alerta da definição recusada, junto do botão que salva. */
  readonly recusaDaDefinicao = new RecusaDaDefinicaoEmEdicao(
    this.definicao,
    camposDaDefinicaoNaTela(this.leitura.definicaoEditavel, this.dependencias.eixos),
    this.injector,
  );

  private dadoCopiado: string | null = null;
  private aRecopiar: SecoesARecopiar = { ...NADA_A_RECOPIAR };

  constructor() {
    super();
    this.copiarQuandoODadoChega();
    this.descartarRecusasAoEditar();
  }

  private copiarQuandoODadoChega(): void {
    effect(() => {
      const dado = this.leitura.dado();
      const falhou = this.leitura.falhouAoCarregar();
      untracked(() => {
        if (falhou) this.aguardandoRecarga.set(false);
        if (dado !== null) this.copiarDoServidor(dado);
      });
    });
  }

  /** Só a edição da pessoa tira a recusa: a cópia do servidor manteria o aviso de concorrência. */
  private descartarRecusasAoEditar(): void {
    const daPessoa = (form: FormGroup) => form.valueChanges.pipe(filter(() => form.dirty));
    const definicao = daPessoa(this.definicao).pipe(takeUntilDestroyed());
    definicao.subscribe(() => this.recusaDaDefinicao.descartar());
    const formularios = [this.descritivo, this.novoValor, this.correcao].map(daPessoa);
    merge(definicao, ...formularios, this.regras.editada)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.erro.set(null));
  }

  abrir(id: string): void {
    this.dadoCopiado = null;
    this.aRecopiar = { ...NADA_A_RECOPIAR };
    this.focoAposRecarga = null;
    this.aguardandoRecarga.set(false);
    this.editando.set(null);
    this.erro.set(null);
    this.anuncio.set('');
    this.chaves.rotacionarTodas();
    this.leitura.abrir(id);
  }

  fechar(): void {
    this.leitura.fechar();
  }

  salvarDescritivo(): void {
    // Só para consultar, nada se grava — nem pelo Enter que envia o formulário.
    if (!this.conferido(this.descritivo, 'cfg-dado-descritivo')) return;
    this.executar(this.escritaDoDescritivo(this.idDoDado()));
  }

  private escritaDoDescritivo(id: string): Escrita {
    return {
      operacao: this.api.atualizarDescritivo(
        id,
        comandoDoDescritivo(this.descritivo),
        withIdempotencyKey(this.chaves.de('descritivo', id)),
      ),
      sucesso: 'Nome, descrição e componente salvos',
      aoSalvar: () => {
        this.chaves.rotacionar('descritivo');
        this.aRecopiar.descritivo = true;
      },
      aoRecusar: (problem) => this.recusarEmCampo(this.descritivo, problem, 'cfg-dado-descritivo'),
    };
  }

  salvarDefinicao(): void {
    if (!this.leitura.protecaoEditavel()) return;
    const exigirFinalidade = (): void => exigirTextoNaFinalidade(this.definicao);
    if (!this.conferido(this.definicao, ID_DO_FORMULARIO_DA_DEFINICAO, exigirFinalidade)) return;
    this.recusaDaDefinicao.descartar();
    const corpo = corpoDaDefinicao(this.leitura.tipo(), this.definicao.getRawValue());
    this.executar(this.escritaDaDefinicao(corpo));
  }

  private escritaDaDefinicao(corpo: DefinicaoDoDadoInput): Escrita {
    const id = this.idDoDado();
    return {
      operacao: this.api.alterarDefinicao(
        id,
        corpo,
        withIdempotencyKey(this.chaves.de('definicao', id, JSON.stringify(corpo))),
      ),
      sucesso: 'Definição salva',
      aoSalvar: () => this.aoSalvarDefinicao(corpo),
      aoRecusar: (problem) => this.recusaDaDefinicao.aplicar(problem),
      aoPerderParaOutra: () => this.recopiarDefinicao(),
    };
  }

  private aoSalvarDefinicao(corpo: DefinicaoDoDadoInput): void {
    this.chaves.rotacionar('definicao');
    // O formato de `contribui` depende do tipo de dado (nulo no booleano, um valor no categórico).
    if ('dominio' in corpo && corpo.dominio !== this.leitura.dado()?.definicao.dominio.codigo) {
      this.aRecopiar.regras = true;
    }
    this.recopiarDefinicao();
  }

  private recopiarDefinicao(): void {
    this.aRecopiar.definicao = true;
    this.focoAposRecarga = ID_DO_SALVAR_DA_DEFINICAO;
  }

  acrescentarValor(): void {
    const exigirDescricao = (): void =>
      this.exigirDescricaoDoDeclarado(this.novoValor.controls.descricao);
    if (!this.conferido(this.novoValor, ID_DO_NOVO_VALOR, exigirDescricao)) return;
    this.executar(this.escritaDoNovoValor());
  }

  private escritaDoNovoValor(): Escrita {
    const id = this.idDoDado();
    // A ordem sai do total de valores: com o dado recarregado a caminho, o total está velho.
    const ordem = this.leitura.dado()?.definicao.valores.declarados.length ?? 0;
    return {
      operacao: this.api.acrescentarValor(
        id,
        comandoDoNovoValor(this.novoValor, ordem),
        withIdempotencyKey(this.chaves.de('valor', id)),
      ),
      sucesso: 'Valor acrescentado',
      aoSalvar: () => this.aoAcrescentarValor(),
      aoRecusar: (problem) => this.recusarEmCampo(this.novoValor, problem, ID_DO_NOVO_VALOR),
    };
  }

  private aoAcrescentarValor(): void {
    this.chaves.rotacionar('valor');
    this.novoValor.reset();
  }

  desativarValor(codigo: string): void {
    if (this.editando() !== null) return;
    this.executar({
      operacao: this.api.desativarValor(this.idDoDado(), codigo),
      sucesso: `Valor ${codigo} desativado`,
      aoSalvar: () => {
        this.focoAposRecarga = idDaAcaoDoValor(codigo);
      },
    });
  }

  /** Reativa um valor desativado: condições novas voltam a poder citá-lo. */
  reativarValor(codigo: string): void {
    if (this.editando() !== null) return;
    const id = this.idDoDado();
    this.executar({
      operacao: this.api.reativarValor(
        id,
        codigo,
        withIdempotencyKey(this.chaves.de('reativacao', id, codigo)),
      ),
      sucesso: `Valor ${codigo} reativado`,
      aoSalvar: () => this.rotacionarEFocar('reativacao', idDaAcaoDoValor(codigo)),
    });
  }

  editarValor(codigo: string): void {
    const valor = this.leitura
      .dado()
      ?.definicao.valores.declarados.find((item) => item.codigo === codigo);
    if (valor === undefined || this.bloqueado() || this.editando() !== null) return;
    this.correcao.reset({ descricao: valor.descricao ?? '', orientacao: valor.orientacao ?? '' });
    this.erro.set(null);
    this.editando.set(codigo);
    // O botão Editar sai do DOM: o foco vai para o campo, senão cairia no corpo da página.
    this.focarQuandoRenderizar(idDoValor(codigo, 'descricao'));
  }

  cancelarEdicaoDoValor(codigo: string): void {
    this.editando.set(null);
    this.erro.set(null);
    this.focarQuandoRenderizar(idDoValor(codigo, 'editar'));
  }

  salvarEdicaoDoValor(codigo: string): void {
    const exigirDescricao = (): void =>
      this.exigirDescricaoDoDeclarado(this.correcao.controls.descricao);
    if (!this.conferido(this.correcao, idDoValor(codigo, 'form'), exigirDescricao)) return;
    this.executar(this.escritaDaCorrecao(codigo, comandoDaCorrecao(this.correcao)));
  }

  private escritaDaCorrecao(codigo: string, corpo: CorrecaoDeValorDominioInput): Escrita {
    const id = this.idDoDado();
    const chave = withIdempotencyKey(
      this.chaves.de('correcao', id, JSON.stringify([codigo, corpo])),
    );
    return {
      operacao: this.api.corrigirValor(id, codigo, corpo, chave),
      sucesso: `Valor ${codigo} corrigido`,
      aoSalvar: () => this.aoCorrigirValor(codigo),
      aoRecusar: (problem) =>
        this.recusarEmCampo(this.correcao, problem, idDoValor(codigo, 'form')),
    };
  }

  private aoCorrigirValor(codigo: string): void {
    this.editando.set(null);
    this.rotacionarEFocar('correcao', idDoValor(codigo, 'editar'));
  }

  moverValor(codigo: string, sentido: -1 | 1): void {
    if (this.editando() !== null) return;
    // A API exige todos os códigos, desativados inclusive: a ordem é do dado, não do que aparece.
    const codigos = (this.leitura.dado()?.definicao.valores.declarados ?? []).map((v) => v.codigo);
    const troca = trocarDeLugar(codigos, codigo, sentido);
    if (troca !== null) this.executar(this.escritaDaOrdem(codigo, troca));
  }

  private escritaDaOrdem(codigo: string, troca: TrocaDeLugar): Escrita {
    const id = this.idDoDado();
    const ordem = troca.codigos.join(',');
    return {
      operacao: this.api.reordenarValores(
        id,
        { codigos: [...troca.codigos] },
        withIdempotencyKey(this.chaves.de('ordem', id, ordem)),
      ),
      sucesso: `Valor ${codigo} movido`,
      aoSalvar: () => this.rotacionarEFocar('ordem', idDoValor(codigo, troca.focoEm)),
    };
  }

  private rotacionarEFocar(acao: AcaoComChave, idDoFoco: string): void {
    this.chaves.rotacionar(acao);
    this.focoAposRecarga = idDoFoco;
  }

  acrescentarRegra(): void {
    this.regras.acrescentar(this.leitura.dado()?.definicao.dominio.codigo ?? '');
  }

  salvarRegras(): void {
    if (this.bloqueado()) return;
    const porCodigo = new Map(this.leitura.dadosDaRegra().map((dado) => [dado.codigo, dado]));
    if (!this.regras.conferir(porCodigo, this.leitura.dadosJaCitados())) return;
    this.executar(this.escritaDasRegras());
  }

  private escritaDasRegras(): Escrita {
    const id = this.idDoDado();
    const chave = withIdempotencyKey(this.chaves.de('regras', id));
    return {
      operacao: this.api.definirRegrasPadrao(id, this.regras.corpo(), chave),
      sucesso: 'Regras padrão salvas',
      aoSalvar: () => {
        this.chaves.rotacionar('regras');
        this.aRecopiar.regras = true;
      },
      aoRecusar: (problem) => this.regras.aplicarRecusa(problem),
    };
  }

  private recusarEmCampo(
    formulario: FormGroup,
    problem: ProblemDetails,
    idDoFormulario: string,
  ): readonly ProblemValidationError[] {
    const causas = problem.errors ?? [];
    const sobra = aplicarErrosNoFormulario(formulario, causas, problem);
    if (sobra.length < causas.length) this.focarPrimeiroInvalidoEm(idDoFormulario);
    return sobra;
  }

  /** Descrição só com espaços não é descrição: no dado declarado vale como vazia. */
  private exigirDescricaoDoDeclarado(controle: FormControl<string>): void {
    if (
      this.leitura.dado()?.definicao.resolucao.origem.codigo === OrigemDadoCodigo.DECLARADO &&
      obrigatorioNaoEmBranco(controle) !== null
    ) {
      controle.setErrors({ required: true });
      controle.markAsTouched();
    }
  }

  /**
   * As seções que o formulário edita só se copiam do servidor quando o dado carregado é outro, ou
   * depois que a própria seção salvou: as demais escritas recarregam o dado, e copiar a cada
   * recarga apagaria o que ainda está em edição — as regras montadas enquanto se acrescenta o
   * valor que elas vão contribuir.
   */
  private copiarDoServidor(dado: DadoCandidatoDto): void {
    this.aguardandoRecarga.set(false);
    const outroDado = this.dadoCopiado !== dado.id;
    if (outroDado) this.descartarEdicaoDoDadoAnterior();
    if (outroDado || this.aRecopiar.descritivo) this.descritivo.reset(valoresDoDescritivo(dado));
    if (outroDado || this.aRecopiar.definicao) this.copiarDefinicao(dado);
    if (outroDado || this.aRecopiar.regras) this.regras.copiarDe(dado);
    this.dadoCopiado = dado.id;
    this.aRecopiar = { ...NADA_A_RECOPIAR };
    this.devolverFoco();
  }

  private descartarEdicaoDoDadoAnterior(): void {
    this.editando.set(null);
    this.correcao.reset();
  }

  private copiarDefinicao(dado: DadoCandidatoDto): void {
    this.definicao.reset(valoresDaDefinicao(dado));
    this.recusaDaDefinicao.descartar();
  }

  private idDoDado(): string {
    return this.leitura.id() ?? '';
  }
}
