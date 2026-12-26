import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ParecerDaBancaApi,
  type ComandoSobreOCadastro,
  type DevolucaoRegistradaDto,
  type PedidoDeDevolucaoDto,
} from '@uniplus/shared-data/selecao';

import { recusaVista, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

import { comTextoDaPermissao } from '../../../acesso/textos-da-recusa';
import { EnvioConferido } from '../../comum-das-bancas/envio-conferido';
import type { MensagensDoEnvio } from '../../comum-das-bancas/situacao-do-envio.component';
import { recusaEncerraOAcesso } from '../cadastro/providencia-da-recusa';
import { TEXTOS_DA_VERSAO_DO_CADASTRO } from '../cadastro/textos-da-versao-do-cadastro';
import { textoGravado } from '../parecer/conclusao-do-parecer';

export type DevolucaoAEnviar = ComandoSobreOCadastro<PedidoDeDevolucaoDto>;

export const MENSAGENS_DA_DEVOLUCAO: MensagensDoEnvio = {
  consultando: 'Ainda não sabemos se o cadastro foi devolvido. Consultando a situação do cadastro.',
  'sem-consulta':
    'Ainda não sabemos se o cadastro foi devolvido, porque a consulta também falhou. Consulte de novo para continuar.',
  'nao-registrado':
    'O cadastro ainda não aparece como devolvido. Consulte de novo antes de tentar outra vez.',
  diferente: 'Não foi possível confirmar a devolução. Confira na tela o que vale agora.',
};
export const CADASTRO_DEVOLVIDO = 'O cadastro foi devolvido.';
export const DEVOLUCAO_SEM_ACESSO =
  'Não foi possível confirmar a devolução, porque você não tem mais acesso a este cadastro. Volte aos cadastros da banca para continuar.';
export const DEVOLUCAO_TALVEZ_REGISTRADA = 'A devolução pode já ter sido registrada.';

const TABELA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: TEXTOS_DA_VERSAO_DO_CADASTRO,
};

/** O ato de devolver, o que dizer das recusas dele e a justificativa ainda não enviada. */
@Injectable()
export class DevolucaoDoCadastro {
  private readonly api = inject(ParecerDaBancaApi);
  readonly envio = new EnvioConferido<DevolucaoAEnviar, DevolucaoRegistradaDto>({
    chamar: (comando, contexto) => this.api.devolver(comando, contexto),
    identificar: () => 'devolução',
    recusaEncerraOAcesso,
  });
  /** A justificativa do diálogo aberto; sobrevive a ele sair da tela durante uma releitura. */
  readonly rascunho = signal('');
  /** A justificativa que o diálogo fechado pela tela já não mostra, guardada para copiar. */
  readonly textoGuardado = signal('');
  readonly temJustificativaDigitada = computed(
    () => this.rascunho().trim() !== '' || this.textoGuardado() !== '',
  );
  /** A justificativa do último envio, para saber se a pessoa a mudou depois dele. */
  justificativaEnviada = '';
  readonly recusa = computed(() =>
    recusaVista(
      comTextoDaPermissao(this.envio.recusa()),
      { 'avaliacao.justificativa_invalida': 'justificativa' },
      TABELA,
    ),
  );

  /** O texto enviado passa a ser o da pessoa: o guardado de antes do envio deixa de valer. */
  registrarEnvio(justificativa: string): void {
    this.justificativaEnviada = justificativa;
    this.textoGuardado.set('');
  }

  /**
   * O diálogo vai se fechar sem a pessoa pedir: o que ela escreveu não se perde. O texto enviado,
   * que o campo repete enquanto não se sabe o resultado, não toma o lugar do que já está guardado.
   */
  guardarOEscrito(): void {
    const texto = this.rascunho().trim();
    if (texto && (!this.textoGuardado() || !this.foiOEnviado(texto))) this.textoGuardado.set(texto);
  }

  /** Registrada a devolução, só fica para copiar o que difere do que foi enviado. */
  guardarOQueNaoFoiEnviado(): void {
    this.guardarOEscrito();
    if (this.foiOEnviado(this.textoGuardado())) this.textoGuardado.set('');
  }

  esquecerOEscrito(): void {
    this.textoGuardado.set('');
    this.rascunho.set('');
    this.justificativaEnviada = '';
  }

  private foiOEnviado(texto: string): boolean {
    return textoGravado(texto) === textoGravado(this.justificativaEnviada);
  }

  descartar(): void {
    this.esquecerOEscrito();
    this.envio.descartar();
  }
}
