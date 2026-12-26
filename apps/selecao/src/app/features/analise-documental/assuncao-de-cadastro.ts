import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import { Injectable, computed, inject } from '@angular/core';
import {
  CadastrosDaBancaApi,
  type CadastroAssumidoDto,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';

import { recusaVista, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

import { CADASTRO_NAO_DISPONIVEL, comTextoDaPermissao } from '../../acesso/textos-da-recusa';
import { EstadoDaAnalise } from './estado-da-analise';

export interface CadastroEmAssuncao {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
}

export const TEXTO_DA_ATRIBUICAO_MUDOU = 'A atribuição deste cadastro mudou durante a operação.';

const TABELA_DE_RECUSAS_DA_ASSUNCAO: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.avaliacao.'],
  textos: {
    // O texto da API manda atualizar a lista, o que a tela já faz sozinha.
    ja_atribuida: 'Este cadastro já está com uma pessoa avaliadora.',
    atribuicao_mudou: TEXTO_DA_ATRIBUICAO_MUDOU,
    nao_encontrada: CADASTRO_NAO_DISPONIVEL,
  },
};

/** O ato de «Assumir» e o que dizer das recusas dele. */
@Injectable()
export class AssuncaoDeCadastro {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly estado = inject(EstadoDaAnalise);
  readonly envio = new EnvioComDesfecho<CadastroEmAssuncao, CadastroAssumidoDto>({
    chamar: ({ local, avaliacaoId }, contexto) => this.api.assumir(local, avaliacaoId, contexto),
    identificar: ({ avaliacaoId }) => this.nomeNaTela(avaliacaoId) ?? 'o cadastro',
    conteudoDaChave: ({ local, avaliacaoId }) => ({ ...local, avaliacaoId }),
  });
  readonly recusa = computed(() =>
    recusaVista(comTextoDaPermissao(this.envio.recusa()), {}, TABELA_DE_RECUSAS_DA_ASSUNCAO),
  );

  /** O nome é lido da linha em tela: o que fica do envio não o guarda. */
  nomeNaTela(avaliacaoId: string): string | null {
    const linha = this.estado.linhas().find((outra) => outra.avaliacaoId === avaliacaoId);
    return linha?.descricao ?? null;
  }
}
