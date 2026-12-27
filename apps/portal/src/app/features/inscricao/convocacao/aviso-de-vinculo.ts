import {
  type ConsultaDeVinculoDto,
  type FormularioDaConvocacaoResumoDto,
  SituacaoDoVinculoAtivoCodigo,
  SituacaoDoPrazoDeEnvioCodigo,
} from '@uniplus/shared-data/selecao';
import type { UiAlertVariant } from '@uniplus/shared-ui/components';
import { formatarDataBr } from '@uniplus/shared-utils';

import { foiEnviado } from './situacao-do-envio';
import {
  type RecusaDaVerificacao,
  TEXTOS_DO_AVISO_DE_VINCULO as TEXTOS,
} from './textos-do-aviso-de-vinculo';
import { instanteEmBelem } from '../instante-em-belem';

/** O que a pessoa lê na página sobre o vínculo de graduação dela. */
export interface AvisoDeVinculo {
  readonly variante: UiAlertVariant;
  readonly texto: string;
  /** Sem oferta, o botão de verificar não aparece; em curso, aparece sem aceitar o clique. */
  readonly verificacao: 'sem-oferta' | 'oferecida' | 'em-curso';
}

export interface MomentoDaVerificacao {
  readonly consulta: ConsultaDeVinculoDto;
  readonly estevePendente: boolean;
  readonly verificando: boolean;
  readonly resumo: FormularioDaConvocacaoResumoDto;
}

/** Nulo quando não há o que dizer à pessoa. */
export function avisoDeVinculo(momento: MomentoDaVerificacao): AvisoDeVinculo | null {
  const { consulta, estevePendente, resumo } = momento;
  switch (consulta.situacao.codigo) {
    case SituacaoDoVinculoAtivoCodigo.NAO_SE_APLICA:
      return null;
    case SituacaoDoVinculoAtivoCodigo.COM_VINCULO:
      return semOferta('info', TEXTOS.comVinculo(dataDaConsulta(consulta)));
    case SituacaoDoVinculoAtivoCodigo.SEM_VINCULO:
      return estevePendente && !foiEnviado(resumo) ? semOferta('success', TEXTOS.semVinculo) : null;
    case SituacaoDoVinculoAtivoCodigo.PENDENTE:
      // Depois do envio, a verificação ainda importa para quem vai enviar de novo.
      return foiEnviado(resumo) && !consulta.podeVerificar ? null : avisoDaPendencia(momento);
  }
}

export function avisoDaRecusa(recusa: RecusaDaVerificacao): AvisoDeVinculo {
  return semOferta('warning', TEXTOS.recusas[recusa]);
}

function avisoDaPendencia({ consulta, verificando, resumo }: MomentoDaVerificacao): AvisoDeVinculo {
  if (verificando) return { variante: 'info', texto: TEXTOS.verificando, verificacao: 'em-curso' };
  if (consulta.podeVerificar) {
    return { variante: 'warning', texto: TEXTOS.pendente, verificacao: 'oferecida' };
  }
  switch (resumo.situacaoDoPrazo.codigo) {
    case SituacaoDoPrazoDeEnvioCodigo.NAO_ABERTO:
      return semOferta('info', TEXTOS.antesDoPrazo);
    case SituacaoDoPrazoDeEnvioCodigo.ABERTO:
      return semOferta('warning', TEXTOS.pendente);
    case SituacaoDoPrazoDeEnvioCodigo.ENCERRADO:
      return semOferta('warning', TEXTOS.depoisDoPrazo(fimPorExtenso(resumo)));
  }
}

function semOferta(variante: UiAlertVariant, texto: string): AvisoDeVinculo {
  return { variante, texto, verificacao: 'sem-oferta' };
}

function dataDaConsulta({ consultadaEm }: ConsultaDeVinculoDto): string | null {
  return consultadaEm === null ? null : formatarDataBr(consultadaEm);
}

function fimPorExtenso({ fimDoEnvio }: FormularioDaConvocacaoResumoDto): string | null {
  return fimDoEnvio === null ? null : instanteEmBelem(fimDoEnvio);
}
