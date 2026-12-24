import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import { Injectable, computed, inject } from '@angular/core';
import {
  CadastrosDaBancaApi,
  type CadastroAssumidoDto,
  type LocalDaBancaDeAvaliacao,
} from '@uniplus/shared-data/selecao';

import { recusaVista, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

export interface CadastroEmAssuncao {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
  readonly descricao: string;
  readonly modalidadeEChamada: string;
}

export const TEXTO_DA_ATRIBUICAO_MUDOU = 'A atribuição deste cadastro mudou durante a operação.';

const TABELA_DE_RECUSAS_DA_ASSUNCAO: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.avaliacao.'],
  textos: {
    // O texto da API manda atualizar a lista, o que a tela já faz sozinha.
    ja_atribuida: 'Este cadastro já está com uma pessoa avaliadora.',
    atribuicao_mudou: TEXTO_DA_ATRIBUICAO_MUDOU,
  },
};

/** O ato de «Assumir» e o que dizer das recusas dele. */
@Injectable()
export class AssuncaoDeCadastro {
  private readonly api = inject(CadastrosDaBancaApi);
  readonly envio = new EnvioComDesfecho<CadastroEmAssuncao, CadastroAssumidoDto>({
    chamar: ({ local, avaliacaoId }, contexto) => this.api.assumir(local, avaliacaoId, contexto),
    identificar: (cadastro) => cadastro.descricao,
    conteudoDaChave: ({ local, avaliacaoId }) => ({ ...local, avaliacaoId }),
  });
  readonly recusa = computed(() =>
    recusaVista(this.envio.recusa(), {}, TABELA_DE_RECUSAS_DA_ASSUNCAO),
  );
}
