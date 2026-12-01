import type { FormularioDto, ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import {
  conteudoInicial,
  type ConteudoDoFormulario,
  type DadoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import { comCamposQueAsExigenciasPressupoem } from '../passos/formulario/campos-pressupostos-da-inscricao';
import {
  conteudoDoFormulario,
  dadosColetadosPor,
  dadosDosOutrosFormularios,
  formularioDaInscricaoDoServidor,
  paraGravarDoServidor,
  type FormularioParaGravar,
  type FormularioLido,
} from '../passos/formulario/formulario-do-processo';
import { CamposPostosPelasExigencias } from './campos-postos-pelas-exigencias';
import type { CamposPressupostos } from './campos-pressupostos.service';

/** O que o plano sabe do passo Formulário, fora do que o servidor tem. */
export interface EntradasDoPlano {
  readonly citados: ReadonlySet<string>;
  readonly catalogo: readonly DadoDoFormulario[];
  readonly valoresDoDocumento: readonly string[] | null;
  /** Os dados que os outros formulários do rascunho coletam. */
  readonly dadosDosOutrosFormularios: readonly string[];
  /** O código do formulário de inscrição declarado no rascunho e ainda não gravado; nulo sem ele. */
  readonly codigoParaCriar: string | null;
}

export class PlanoDosCamposPressupostos {
  readonly gravado: FormularioDto | null;
  readonly conteudoGravado: ConteudoDoFormulario;
  readonly desejado: ConteudoDoFormulario;
  readonly faseDaInscricao: string | null;
  readonly codigoParaCriar: string | null;
  private readonly dadosDosOutros: readonly string[];
  private readonly citados: ReadonlySet<string>;
  private readonly catalogo: readonly DadoDoFormulario[];
  private readonly valoresDoDocumento: readonly string[] | null;

  constructor(servidor: ProcessoSeletivoDto, entradas: EntradasDoPlano) {
    this.citados = entradas.citados;
    this.catalogo = entradas.catalogo;
    this.valoresDoDocumento = entradas.valoresDoDocumento;
    this.codigoParaCriar = entradas.codigoParaCriar;
    this.gravado = formularioDaInscricaoDoServidor(servidor);
    this.dadosDosOutros = dadosDosOutrosDoProcesso(servidor, this.gravado, entradas);
    this.conteudoGravado =
      this.gravado === null ? conteudoInicial() : conteudoDoFormulario(this.gravado);
    this.desejado = this.comOsCamposQueFaltam(this.conteudoGravado);
    this.faseDaInscricao = this.gravado?.faseId ?? idDaFaseDeInscricao(servidor.cronogramaFases);
  }

  /** Os postos por exigência vão vazios de propósito: só o passo Formulário decide remover. */
  comOsCamposQueFaltam(conteudo: ConteudoDoFormulario): ConteudoDoFormulario {
    return comCamposQueAsExigenciasPressupoem(conteudo, {
      citados: this.citados,
      catalogo: this.catalogo,
      postosPelasExigencias: CamposPostosPelasExigencias.vazia(),
      dadosDeOutrosFormularios: this.dadosDosOutros,
    });
  }

  coletaTudo(): boolean {
    return this.desejado === this.conteudoGravado;
  }

  dadosNaoColetados(): readonly string[] {
    const coletados = new Set([...dadosColetadosPor(this.conteudoGravado), ...this.dadosDosOutros]);
    return [...this.citados].filter((codigo) => !coletados.has(codigo));
  }

  desconhecidosDoCatalogo(): readonly string[] {
    const conhecidos = new Set(this.catalogo.map((dado) => dado.codigo));
    return this.dadosNaoColetados().filter((codigo) => !conhecidos.has(codigo));
  }

  desfechoSemGravar(): CamposPressupostos | null {
    if (this.coletaTudo()) return { tipo: 'garantidos' };
    if (this.faseDaInscricao === null) return { tipo: 'semFaseDeInscricao' };
    if (this.gravado === null && this.codigoParaCriar === null) {
      return { tipo: 'semFormularioDeInscricao' };
    }
    return null;
  }

  cabecalhoParaCriar(): FormularioParaGravar & { readonly faseId: string } {
    if (this.faseDaInscricao === null) throw new Error('Fase de inscrição ausente');
    return {
      faseId: this.faseDaInscricao,
      valoresDoDocumento: this.valoresDoDocumento,
      obrigatorio: true,
      consequenciaDaFaltaDeEnvio: null,
      conteudo: { ...this.desejado, itens: [], grupos: [], termos: [] },
    };
  }

  gravacaoSobre(formulario: FormularioDto): {
    servidor: FormularioLido;
    desejado: FormularioParaGravar & { readonly faseId: string };
  } {
    if (this.faseDaInscricao === null) throw new Error('Fase de inscrição ausente');
    const servidor = paraGravarDoServidor(formulario);
    return { servidor, desejado: this.formularioDesejado(servidor, this.faseDaInscricao) };
  }

  private formularioDesejado(
    servidor: FormularioLido,
    faseId: string,
  ): FormularioParaGravar & { readonly faseId: string } {
    return {
      ...servidor,
      valoresDoDocumento: this.valoresDoDocumento,
      faseId,
      conteudo: this.comOsCamposQueFaltam(servidor.conteudo),
    };
  }
}

function idDaFaseDeInscricao(fases: ProcessoSeletivoDto['cronogramaFases']): string | null {
  return fases.find((fase) => fase.tipoFase.coletaInscricao)?.id ?? null;
}

function dadosDosOutrosDoProcesso(
  servidor: ProcessoSeletivoDto,
  inscricao: FormularioDto | null,
  entradas: EntradasDoPlano,
): readonly string[] {
  return [
    ...new Set([
      ...dadosDosOutrosFormularios(servidor.formularios ?? [], inscricao?.codigo ?? ''),
      ...entradas.dadosDosOutrosFormularios,
    ]),
  ];
}
