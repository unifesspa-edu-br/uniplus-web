import { Injectable, inject } from '@angular/core';
import {
  ParecerDaBancaApi,
  type ComandoSobreOCadastro,
  type ParecerRegistradoDto,
  type ParecerVigenteDto,
  type PedidoDeParecerDto,
} from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import { EnvioConferido } from '../../comum-das-bancas/envio-conferido';
import type { MensagensDoEnvio } from '../../comum-das-bancas/situacao-do-envio.component';
import { recusaEncerraOAcesso } from '../cadastro/providencia-da-recusa';

export type ParecerAEnviar = ComandoSobreOCadastro<PedidoDeParecerDto>;

export const MENSAGENS_DO_PARECER: MensagensDoEnvio = {
  consultando: 'Ainda não sabemos se o parecer foi registrado. Consultando a situação do cadastro.',
  'sem-consulta':
    'Ainda não sabemos se o parecer foi registrado, porque a consulta também falhou. Consulte de novo para continuar.',
  'nao-registrado':
    'O parecer ainda não aparece como registrado. Consulte de novo antes de tentar outra vez.',
  diferente: 'Já há um parecer registrado neste cadastro. Confira abaixo o que vale.',
};
/** Do parecer diferente já registrado, o aviso diz de quem é e quando foi. */
export function mensagensDoParecer(vigente: ParecerVigenteDto | null): MensagensDoEnvio {
  if (!vigente) return MENSAGENS_DO_PARECER;
  const nome = vigente.registradoPor?.nome;
  const autor = nome ? ` por ${nome}` : '';
  const quando = formatarDataBr(vigente.registradoEm, 'datetime');
  return {
    ...MENSAGENS_DO_PARECER,
    diferente: `Já há um parecer registrado neste cadastro${autor} em ${quando}. Confira abaixo o que vale.`,
  };
}

export const PARECER_REGISTRADO = 'O parecer foi registrado.';
export const PARECER_REGISTRADO_SEM_AS_MUDANCAS = `${PARECER_REGISTRADO} O que você mudou depois do envio não foi incluído.`;
export const PARECER_SEM_ACESSO =
  'Não foi possível confirmar se o parecer foi registrado, porque você não tem mais acesso a este cadastro. Volte aos cadastros da banca para continuar.';
export const PARECER_TALVEZ_REGISTRADO = 'O parecer pode já ter sido registrado.';

/** O envio do parecer do cadastro em tela, que continua com o formulário fora dela. */
@Injectable()
export class EnvioDoParecer {
  private readonly api = inject(ParecerDaBancaApi);
  readonly envio = new EnvioConferido<ParecerAEnviar, ParecerRegistradoDto>({
    chamar: (parecer, contexto) => this.api.registrar(parecer, contexto),
    identificar: () => 'parecer',
    recusaEncerraOAcesso,
  });
}
