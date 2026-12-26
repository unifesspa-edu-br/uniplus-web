import type {
  PedidoDeParecerDaVotacaoDto,
  PedidoDeVotoDto,
  VotacaoDto,
} from '@uniplus/shared-data/selecao';
import {
  BANCA_COM_VOTACAO,
  ID_EM_VOTACAO,
  PARECER_DA_VOTACAO,
  cadastroEmVotacao,
  linhasDaVotacao,
  votacaoAberta,
  votacaoApurada,
} from '../fixtures/votacao-da-banca';
import type { PedidoRecebido, Resposta } from './api-da-lista-da-banca';
import { ServidorDoCadastro } from './api-do-cadastro-da-banca';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type { CadastroAbertoSimulado } from '../fixtures/cadastro-da-banca';

export const CPF_REVELADO = { dadoCodigo: 'CPF', valor: '999.999.999-99' };

export interface OpcoesDaVotacao {
  /** A pessoa preside a banca, e não é só integrante. */
  readonly presidencia?: boolean;
  readonly votacao?: JsonDaApi<VotacaoDto>;
  readonly cadastro?: CadastroAbertoSimulado;
  /** O encerramento não decide a avaliação e abre a votação seguinte. */
  readonly semDecisao?: boolean;
}

function meuVoto({ sentido, marcacoes, observacao }: PedidoDeVotoDto) {
  const rotulo = sentido === 'FAVORAVEL' ? 'Favorável' : 'Desfavorável';
  const comTexto = marcacoes.map((marcacao) => ({ ...marcacao, texto: 'Item conferido' }));
  return { sentido: { codigo: sentido, rotulo }, marcacoes: comTexto, observacao };
}

/** Alcançados os votos necessários, quem conduz passa a poder encerrar. */
function participacaoComOVoto(
  minha: JsonDaApi<VotacaoDto>['minhaParticipacao'],
  pedido: PedidoDeVotoDto,
  faltam: number,
): JsonDaApi<VotacaoDto>['minhaParticipacao'] {
  const podeEncerrar = minha.conduz && faltam === 0;
  const impedimentosDoEncerramento = podeEncerrar ? [] : minha.impedimentosDoEncerramento;
  return { ...minha, meuVoto: meuVoto(pedido), podeEncerrar, impedimentosDoEncerramento };
}

function comOVoto(votacao: JsonDaApi<VotacaoDto>, pedido: PedidoDeVotoDto): JsonDaApi<VotacaoDto> {
  const { minhaParticipacao: minha, votosNecessarios } = votacao;
  const registrados = votacao.votosRegistrados + (minha.meuVoto ? 0 : 1);
  const faltam = Math.max(0, votosNecessarios - registrados);
  return {
    ...votacao,
    votosRegistrados: registrados,
    faltam,
    minhaParticipacao: participacaoComOVoto(minha, pedido, faltam),
  };
}

/** A API da banca que decide por votação, com o estado que os atos da tela vão mudando. */
export class ServidorDaVotacao extends ServidorDoCadastro {
  votacao: JsonDaApi<VotacaoDto>;
  private cadastroEmTela: CadastroAbertoSimulado;
  private versao = 1;
  private readonly presidencia: boolean;
  private readonly semDecisao: boolean;

  constructor(opcoes: OpcoesDaVotacao = {}) {
    const { presidencia = false, votacao, cadastro, semDecisao = false } = opcoes;
    super({ banca: BANCA_COM_VOTACAO, cadastros: linhasDaVotacao(presidencia) });
    this.presidencia = presidencia;
    this.semDecisao = semDecisao;
    this.votacao = votacao ?? votacaoAberta(presidencia);
    this.cadastroEmTela = cadastro ?? cadastroEmVotacao();
  }

  protected override daBanca(pedido: PedidoRecebido): Resposta {
    const [recurso, id, acao] = pedido.caminho.split(/\/bancas\/[^/]+\//)[1].split('/');
    if (recurso !== 'avaliacoes' || !id || acao === 'arquivos') return super.daBanca(pedido);
    if (!acao) return this.leituraDoCadastro();
    if (acao === 'votacao') return { corpo: this.votacao };
    if (acao === 'cpf') return { corpo: CPF_REVELADO };
    return this.envio(() => this.ato(acao, pedido.corpo));
  }

  private leituraDoCadastro(): Resposta {
    return { corpo: this.cadastroEmTela, cabecalhos: { ETag: `"${this.versao}"` } };
  }

  private ato(acao: string, corpo: unknown): Resposta {
    if (acao === 'votos') return this.votar(corpo as PedidoDeVotoDto);
    if (acao === 'encerramentos') return this.encerrar();
    return this.registrarParecer(corpo as PedidoDeParecerDaVotacaoDto);
  }

  private votar(pedido: PedidoDeVotoDto): Resposta {
    this.votacao = comOVoto(this.votacao, pedido);
    const { numeroDaVotacao, situacao, faltam } = this.votacao;
    this.alterar(ID_EM_VOTACAO, { votacao: { situacao, faltam, euVotei: true } });
    const corpo = { votoId: 'v1', numeroDaVotacao, votacaoEncerrada: false };
    return { status: 201, corpo };
  }

  private encerrar(): Resposta {
    const { numeroDaVotacao } = this.votacao;
    const encerrada = { votacaoId: 'v1', numeroDaVotacao };
    if (this.semDecisao) return this.abrirVotacaoSeguinte(encerrada);
    this.votacao = votacaoApurada(this.presidencia);
    return { status: 201, corpo: encerrada };
  }

  private abrirVotacaoSeguinte(encerrada: { readonly numeroDaVotacao: number }): Resposta {
    const novaVotacao = encerrada.numeroDaVotacao + 1;
    const aberta = votacaoAberta(this.presidencia);
    this.votacao = {
      ...aberta,
      numeroDaVotacao: novaVotacao,
      votacaoAnteriorSemDecisao: encerrada.numeroDaVotacao,
      votosRegistrados: 0,
      faltam: aberta.votosNecessarios,
    };
    return { status: 201, corpo: { ...encerrada, novaVotacao } };
  }

  private registrarParecer(pedido: PedidoDeParecerDaVotacaoDto): Resposta {
    const { numeroDaVotacao, motivoId, fundamentacao, itensDoEdital } = pedido;
    const parecerVigente = { ...PARECER_DA_VOTACAO, motivoId, fundamentacao, itensDoEdital };
    this.cadastroEmTela = { ...this.cadastroEmTela, situacao: 'CONCLUIDA', parecerVigente };
    this.versao += 1;
    this.votacao = { ...this.votacao, situacao: { codigo: 'CONCLUIDA', rotulo: 'Concluída' } };
    const registradoEm = PARECER_DA_VOTACAO.registradoEm;
    return { status: 201, corpo: { parecerId: 'p1', numeroDaVotacao, registradoEm } };
  }
}
