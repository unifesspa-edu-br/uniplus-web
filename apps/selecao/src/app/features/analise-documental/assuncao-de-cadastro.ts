import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import { computed, inject } from '@angular/core';
import {
  CadastrosDaBancaApi,
  type CadastroAssumidoDto,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';

import { recusaVista, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

import { CADASTRO_NAO_DISPONIVEL, comTextoDaPermissao } from '../../acesso/textos-da-recusa';
import { textoDeQuemNaoEscolhe } from './regras-para-assumir';

export interface CadastroEmAssuncao {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
}

const AGUARDE_O_ENVIO = 'Aguarde o envio anterior terminar.';
const HA_ENVIO_SEM_CONFIRMACAO =
  'Há um envio sem confirmação. Repita-o antes de assumir outro cadastro.';
const CADASTRO_ASSUMIDO = 'Cadastro assumido. Ele está com você.';

export const TEXTO_DA_ATRIBUICAO_MUDOU = 'A atribuição deste cadastro mudou durante a operação.';

/** O que a assunção lê da tela que a oferece. */
export interface TelaDaAssuncao {
  /** Como a tela cita o cadastro; nulo quando ele já saiu dela. O envio não guarda o nome. */
  readonly descricao: (avaliacaoId: string) => string | null;
  readonly conduz: () => boolean;
}

/** O ato de «Assumir» e o que dizer dele. Criada na inicialização de quem o oferece. */
export class AssuncaoDeCadastro {
  private readonly api = inject(CadastrosDaBancaApi);
  readonly envio = new EnvioComDesfecho<CadastroEmAssuncao, CadastroAssumidoDto>({
    chamar: ({ local, avaliacaoId }, contexto) => this.api.assumir(local, avaliacaoId, contexto),
    identificar: ({ avaliacaoId }) => this.tela.descricao(avaliacaoId) ?? 'o cadastro',
    conteudoDaChave: ({ local, avaliacaoId }) => ({ ...local, avaliacaoId }),
  });
  readonly tabelaDeRecusas = computed(() => tabelaDaAssuncao(this.tela.conduz()));
  readonly recusa = computed(() =>
    recusaVista(comTextoDaPermissao(this.envio.recusa()), {}, this.tabelaDeRecusas()),
  );
  /** Enquanto um envio corre ou não tem resposta, não se assume outro cadastro. */
  readonly impedimentoGeral = computed(() => {
    if (this.envio.enviando()) return AGUARDE_O_ENVIO;
    return this.envio.semConfirmacao() ? HA_ENVIO_SEM_CONFIRMACAO : null;
  });
  readonly textoIncerto = computed(
    () => `${this.envio.aviso()} O sistema não assume o mesmo cadastro duas vezes.`,
  );

  constructor(private readonly tela: TelaDaAssuncao) {}

  confirmacao(avaliacaoId: string): string {
    const descricao = this.tela.descricao(avaliacaoId);
    return descricao ? `Cadastro assumido: ${descricao}. Ele está com você.` : CADASTRO_ASSUMIDO;
  }
}

function tabelaDaAssuncao(conduz: boolean): TabelaDeRecusas {
  return {
    prefixos: ['uniplus.selecao.avaliacao.', 'uniplus.selecao.banca.'],
    textos: {
      // O texto da API manda atualizar a lista, o que a tela já faz sozinha.
      ja_atribuida: 'Este cadastro já está com uma pessoa avaliadora.',
      atribuicao_mudou: TEXTO_DA_ATRIBUICAO_MUDOU,
      nao_encontrada: CADASTRO_NAO_DISPONIVEL,
      nao_permite_assumir: textoDeQuemNaoEscolhe(conduz),
    },
  };
}
