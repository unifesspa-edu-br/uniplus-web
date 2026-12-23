import { avaliarConfirmacoes } from './confirmacao-do-campo';
import {
  type FormularioDoCandidato,
  type RespostaFixa,
  campoEm,
} from './formulario-do-candidato.model';
import { interpretarFormulario } from './interpretador/interpretador';
import { lerEnvio } from './interpretador/leitura-da-simulacao';
import type { SimulacaoDoFormulario, ValorJson } from './interpretador/regras-do-formulario';
import { type LugarDaResposta, chaveDoLugar, respostaNoLugar } from './lugar-da-resposta';
import { camposVisiveisDaOcorrencia } from './ocorrencias-na-tela';
import { type CampoNoPasso, type PassoDoFormulario, passosDo } from './passos-do-formulario';
import { type ProblemaDaConfirmacao, pendenciasDo } from './pendencias-do-passo';
import { dadoDaUf } from './regras-do-campo';
import { type Fixas, comAsFixas, fixasSemResposta, gruposDe } from './respostas-do-formulario';
import { type MunicipiosGravados, rotuloGravadoDa } from './valor-de-municipio-gravado';

/** O preenchimento em que se procura cada resposta pedida. */
export interface PreenchimentoParaCorrigir {
  readonly formulario: FormularioDoCandidato;
  /** As respostas gravadas com as de agora por cima, os pressupostos e o envio. */
  readonly simulacao: SimulacaoDoFormulario;
  readonly respostasFixas: Fixas;
  readonly municipiosGravados: MunicipiosGravados;
  /** O que se digitou na confirmação de cada campo, pela chave do lugar. */
  readonly confirmacoes: Readonly<Partial<Record<string, string>>>;
}

/** Um campo do formulário fora dele: tudo o que `insc-campo-do-candidato` precisa para mostrá-lo. */
export interface RespostaPedida {
  readonly noPasso: CampoNoPasso;
  readonly resposta: ValorJson | undefined;
  readonly respostaDaUf: ValorJson | undefined;
  readonly rotuloGravado: string | null;
  readonly fixa: RespostaFixa | null;
  readonly diaDoEnvio: string | null;
  readonly confirmacao: string;
  readonly problemaDaConfirmacao: ProblemaDaConfirmacao | null;
  /** O formulário não deixaria seguir: falta a resposta ou a confirmação, ou uma regra a recusa. */
  readonly comPendencia: boolean;
}

/**
 * Campos avulsos de um formulário já enviado, com as mesmas regras, opções e mensagens que ele dá a cada
 * um. As regras se avaliam sobre o preenchimento inteiro, como num formulário com todas as seções
 * concluídas.
 */
export class RespostasPedidas {
  /** O preenchimento avaliado, já com as respostas fixas. */
  readonly simulacao: SimulacaoDoFormulario;
  private readonly passos: readonly PassoDoFormulario[];
  private readonly confirmacoes: ReadonlyMap<string, ProblemaDaConfirmacao>;
  private readonly pendentes: readonly string[];

  constructor(private readonly preenchimento: PreenchimentoParaCorrigir) {
    this.simulacao = simulacaoConcluida(preenchimento);
    this.passos = this.avaliarPassos();
    this.confirmacoes = avaliarConfirmacoes(this.passos, {
      ...this.respostasEGrupos(),
      confirmacoes: preenchimento.confirmacoes,
      fixas: preenchimento.respostasFixas,
    });
    this.pendentes = this.camposPendentes();
  }

  /** O campo pedido; nulo quando o formulário, com estas respostas, não o mostra. */
  campo(lugar: LugarDaResposta): RespostaPedida | null {
    const noPasso = this.noPasso(lugar);
    if (noPasso === null) return null;
    const chave = chaveDoLugar(lugar);
    const resposta = respostaNoLugar(this.simulacao, lugar);
    return {
      noPasso,
      resposta,
      respostaDaUf: this.respostaDaUf(noPasso, lugar),
      ...this.daTela(lugar, resposta),
      confirmacao: this.preenchimento.confirmacoes[chave] ?? '',
      problemaDaConfirmacao: this.confirmacoes.get(chave) ?? null,
      comPendencia: this.pendentes.some((campo) => campoEm(campo, chave)),
    };
  }

  private avaliarPassos(): readonly PassoDoFormulario[] {
    const { formulario, respostasFixas } = this.preenchimento;
    const fixas = new Set(Object.keys(respostasFixas));
    const interpretacao = interpretarFormulario(formulario.regras, this.simulacao, fixas);
    return interpretacao.valida ? passosDo(formulario, interpretacao.avaliacao) : [];
  }

  private camposPendentes(): readonly string[] {
    const preenchimento = {
      ...this.respostasEGrupos(),
      aceitos: new Set<string>(),
      confirmacoes: this.confirmacoes,
      semCobranca: fixasSemResposta(this.preenchimento.respostasFixas),
    };
    return this.passos.flatMap((passo) => pendenciasDo(passo, preenchimento)).map((p) => p.campo);
  }

  private respostasEGrupos() {
    return { respostas: this.simulacao.respostas ?? {}, grupos: gruposDe(this.simulacao) };
  }

  private noPasso({ dado, ocorrencia }: LugarDaResposta): CampoNoPasso | null {
    const campos = ocorrencia
      ? this.camposDaOcorrencia(ocorrencia)
      : this.passos.flatMap((passo) => passo.campos);
    return campos.find(({ campo }) => campo.dadoCodigo === dado) ?? null;
  }

  private camposDaOcorrencia({
    grupo,
    id,
  }: NonNullable<LugarDaResposta['ocorrencia']>): readonly CampoNoPasso[] {
    const posicao = (this.simulacao.grupos?.[grupo] ?? []).findIndex((o) => o.id === id);
    return camposVisiveisDaOcorrencia(this.passos, this.simulacao, grupo, posicao);
  }

  /** A UF da mesma ocorrência ou, sem ela, a de quem se inscreve. */
  private respostaDaUf(
    { regra }: CampoNoPasso,
    { ocorrencia }: LugarDaResposta,
  ): ValorJson | undefined {
    const dado = dadoDaUf(regra);
    if (dado === null) return undefined;
    const daOcorrencia = respostaNoLugar(this.simulacao, { dado, ocorrencia });
    return daOcorrencia ?? this.simulacao.respostas?.[dado];
  }

  private daTela(lugar: LugarDaResposta, resposta: ValorJson | undefined) {
    const { municipiosGravados, respostasFixas } = this.preenchimento;
    const dia = lerEnvio(this.simulacao.envio);
    return {
      rotuloGravado: rotuloGravadoDa(municipiosGravados, chaveDoLugar(lugar), resposta),
      fixa: lugar.ocorrencia ? null : (respostasFixas[lugar.dado] ?? null),
      diaDoEnvio: typeof dia === 'string' ? dia : null,
    };
  }
}

function simulacaoConcluida({
  formulario,
  simulacao,
  respostasFixas,
}: PreenchimentoParaCorrigir): SimulacaoDoFormulario {
  return {
    ...simulacao,
    respostas: comAsFixas(simulacao.respostas ?? {}, respostasFixas),
    paginasConcluidas: (formulario.regras.paginas ?? []).map((pagina) => pagina.codigo),
    datasDeReferenciaDosDados: formulario.pressupostos.datasDeReferenciaDosDados,
  };
}
