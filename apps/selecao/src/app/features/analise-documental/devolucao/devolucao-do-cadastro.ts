import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ParecerDaBancaApi,
  type ComandoSobreOCadastro,
  type DevolucaoRegistradaDto,
  type PedidoDeDevolucaoDto,
} from '@uniplus/shared-data/selecao';

import { recusaVista, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

import { comTextoDaPermissao } from '../../../acesso/textos-da-recusa';
import { TEXTOS_DA_VERSAO_DO_CADASTRO } from '../cadastro/textos-da-versao-do-cadastro';

const TABELA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: TEXTOS_DA_VERSAO_DO_CADASTRO,
};

/** O ato de devolver, o que dizer das recusas dele e a justificativa ainda não enviada. */
@Injectable()
export class DevolucaoDoCadastro {
  private readonly api = inject(ParecerDaBancaApi);
  readonly envio = new EnvioComDesfecho<
    ComandoSobreOCadastro<PedidoDeDevolucaoDto>,
    DevolucaoRegistradaDto
  >({
    chamar: (comando, contexto) => this.api.devolver(comando, contexto),
    identificar: () => 'devolução',
  });
  /** A justificativa do diálogo aberto; sobrevive a ele sair da tela durante uma releitura. */
  readonly rascunho = signal('');
  readonly temJustificativaDigitada = computed(() => this.rascunho().trim() !== '');
  readonly recusa = computed(() =>
    recusaVista(
      comTextoDaPermissao(this.envio.recusa()),
      { 'avaliacao.justificativa_invalida': 'justificativa' },
      TABELA,
    ),
  );

  descartar(): void {
    this.rascunho.set('');
    this.envio.descartar();
  }
}
