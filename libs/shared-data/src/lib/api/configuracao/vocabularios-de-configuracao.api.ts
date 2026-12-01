import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { type ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { components, TipoDeCampoCodigo, TipoRestricaoValorCodigo } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

/** Ponto único a trocar por `components['schemas']['TipoDeCampo']` quando o cliente gerado trouxer o vocabulário (api#3166). */
export interface TipoDeCampo {
  readonly codigo: components['schemas']['TipoDeCampoCodigo'];
  readonly rotulo: string;
}
export type TipoDoDado = components['schemas']['TipoDoDado'];
export type QuantidadeDeValores = components['schemas']['QuantidadeDeValores'];
export type OrigemDado = components['schemas']['OrigemDado'];
export type FonteValoresDado = components['schemas']['FonteValoresDado'];
export type FormatoTexto = components['schemas']['FormatoTexto'];
export type EscopoDado = components['schemas']['EscopoDado'];
export type ComponenteDeExibicao = components['schemas']['ComponenteDeExibicao'];
export type HipoteseLegalTratamento = components['schemas']['HipoteseLegalTratamento'];

/** Um tipo de restrição de valor que a API oferece a um tipo de campo, com o nome que a tela mostra. */
export interface TipoDeRestricaoDeValor {
  readonly codigo: TipoRestricaoValorCodigo;
  readonly rotulo: string;
}

export interface VocabulariosDeConfiguracao {
  readonly 'tipos-do-dado': TipoDoDado;
  readonly 'tipos-campo': TipoDeCampo;
  readonly 'quantidades-de-valores': QuantidadeDeValores;
  readonly 'origens-dado': OrigemDado;
  readonly 'fontes-valores-dado': FonteValoresDado;
  readonly 'formatos-texto': FormatoTexto;
  readonly 'escopos-dado': EscopoDado;
  readonly 'componentes-de-exibicao': ComponenteDeExibicao;
  readonly 'hipoteses-legais-tratamento': HipoteseLegalTratamento;
  readonly 'abrangencias-dia-nao-util': components['schemas']['Abrangencia'];
  readonly 'acoes-quando-indeferido': components['schemas']['AcaoQuandoIndeferido'];
  readonly 'composicoes-vagas': components['schemas']['ComposicaoVagas'];
  readonly 'formas-aceite': components['schemas']['FormaAceite'];
  readonly 'formatos-pedagogicos': components['schemas']['FormatoPedagogico'];
  readonly 'naturezas-legais': components['schemas']['NaturezaLegal'];
  readonly 'origens-data-fase': components['schemas']['OrigemDataFase'];
  readonly 'regras-remanejamento': components['schemas']['RegraRemanejamento'];
  readonly 'tipos-local-oferta': components['schemas']['TipoLocalOferta'];
  readonly 'programas-oferta': components['schemas']['ProgramaDeOferta'];
  readonly 'regimes-funcionamento': components['schemas']['RegimeDeFuncionamento'];
  readonly 'regimes-turno': components['schemas']['RegimeDeTurno'];
  readonly 'turnos-oferta': components['schemas']['TurnoOferta'];
}

const MIME: Readonly<Record<keyof VocabulariosDeConfiguracao, string>> = {
  'tipos-do-dado': 'tipo-do-dado',
  'tipos-campo': 'tipo-campo',
  'quantidades-de-valores': 'quantidade-de-valores',
  'origens-dado': 'origem-dado',
  'fontes-valores-dado': 'fonte-valores-dado',
  'formatos-texto': 'formato-texto',
  'escopos-dado': 'escopo-dado',
  'componentes-de-exibicao': 'componente-de-exibicao',
  'hipoteses-legais-tratamento': 'hipotese-legal-tratamento',
  'abrangencias-dia-nao-util': 'codigo-abrangencia-dia-nao-util',
  'acoes-quando-indeferido': 'codigo-acao-quando-indeferido',
  'composicoes-vagas': 'codigo-composicao-vagas',
  'formas-aceite': 'codigo-forma-aceite',
  'formatos-pedagogicos': 'codigo-formato-pedagogico',
  'naturezas-legais': 'codigo-natureza-legal',
  'origens-data-fase': 'codigo-origem-data-fase',
  'regras-remanejamento': 'codigo-regra-remanejamento',
  'tipos-local-oferta': 'codigo-tipo-local-oferta',
  'programas-oferta': 'codigo-programa-de-oferta',
  'regimes-funcionamento': 'codigo-regime-de-funcionamento',
  'regimes-turno': 'codigo-regime-de-turno',
  'turnos-oferta': 'codigo-turno-oferta',
};

@Injectable({ providedIn: 'root' })
export class VocabulariosDeConfiguracaoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);

  listar<K extends keyof VocabulariosDeConfiguracao>(
    vocabulario: K,
  ): Observable<ApiResult<readonly VocabulariosDeConfiguracao[K][]>> {
    return this.http.get<ApiResult<readonly VocabulariosDeConfiguracao[K][]>>(
      `${this.basePath}/api/configuracao/vocabularios/${vocabulario}`,
      { context: withVendorMime(MIME[vocabulario], 1) },
    );
  }

  /** Os tipos de restrição que a API aceita no tipo de campo, já filtrados por ela e na ordem dela. */
  listarTiposDeRestricaoValor(
    tipoDeCampo: `${TipoDeCampoCodigo}`,
  ): Observable<ApiResult<readonly TipoDeRestricaoDeValor[]>> {
    return this.http.get<ApiResult<readonly TipoDeRestricaoDeValor[]>>(
      `${this.basePath}/api/configuracao/vocabularios/tipos-restricao-valor`,
      {
        params: new HttpParams().set('tipoDeCampo', tipoDeCampo),
        context: withVendorMime('tipo-restricao-valor', 1),
      },
    );
  }
}
