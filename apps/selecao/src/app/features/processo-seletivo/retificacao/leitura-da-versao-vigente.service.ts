import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ProblemI18nService,
  isApiOk,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  ProcessosSeletivosApi,
  RetificacaoDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
  type DocumentoDaConfiguracao,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';

import { motivoDaFalhaDeLeitura } from '../editor/motivo-da-falha-de-leitura';
import { ehIdentificadorDoProcesso } from '../identificador-do-processo';
import { LeiturasEmOrdem } from '../leitura';
import type { MotivoFalhaDeLeitura } from '../wizard/processo-seletivo.models';
import { RetificacaoEmEdicao, type DataQueMudouNaBase } from './retificacao-em-edicao';
import { versaoBaseDaResposta, type VersaoBaseDaRetificacao } from './versao-base-da-retificacao';
import { DatasDaRetificacaoEmEdicao } from './datas-da-retificacao-em-edicao';
import { problemaDeRespostaInesperada } from './problema-de-resposta-inesperada';

/** Onde a leitura da versão vigente está, e o que a página deve fazer em cada caso. */
export type EstadoDaLeituraDaVersaoVigente =
  | { readonly estado: 'lendo' }
  | { readonly estado: 'falha'; readonly motivo: MotivoFalhaDeLeitura; readonly mensagem: string }
  | { readonly estado: 'voltarAConsulta' }
  | { readonly estado: 'aberta'; readonly processo: ProcessoSeletivoDto };

export type ResultadoDaReleitura =
  | { readonly resultado: 'versaoTrocada'; readonly datas: readonly DataQueMudouNaBase[] }
  | { readonly resultado: 'naoSeRetificaMais' }
  | { readonly resultado: 'falha'; readonly problema: ProblemDetails }
  | { readonly resultado: 'descartada' };

/** Só o processo nestas situações se retifica; qualquer outra volta à consulta. */
const SITUACOES_QUE_ADMITEM_RETIFICACAO: readonly SituacaoDoProcessoSeletivoCodigo[] = [
  SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
];

const SEM_VERSAO_IDENTIFICADA =
  'A configuração vigente chegou sem a identificação da versão. Tente novamente.';

type ResultadoDaBusca =
  | { resultado: 'base'; processo: ProcessoSeletivoDto; base: VersaoBaseDaRetificacao }
  | { resultado: 'naoSeRetifica' }
  | { resultado: 'falha'; problema: ProblemDetails };

/**
 * Lê o que a retificação precisa para abrir: a situação do processo e a configuração da versão
 * vigente, juntas. Só leitura; nada é gravado. Cada leitura carimba a sua vez, e a resposta de uma
 * leitura superada, por troca de processo ou nova tentativa, é descartada.
 */
@Injectable()
export class LeituraDaVersaoVigente {
  private readonly processosApi = inject(ProcessosSeletivosApi);
  private readonly retificacaoApi = inject(RetificacaoDoProcessoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly datas = inject(DatasDaRetificacaoEmEdicao);
  private readonly ordem = new LeiturasEmOrdem();
  private idAtual: string | null = null;

  private readonly _estado = signal<EstadoDaLeituraDaVersaoVigente>({ estado: 'lendo' });
  readonly estado = this._estado.asReadonly();

  async ler(id: string): Promise<void> {
    const vigente = this.ordem.iniciar();
    this.idAtual = id;
    this.edicao.fechar();
    if (!ehIdentificadorDoProcesso(id)) {
      this._estado.set(this.falhaDeEndereco());
      return;
    }
    this._estado.set({ estado: 'lendo' });
    const resultado = await this.buscar(id);
    if (vigente()) this._estado.set(this.desfechoDe(resultado));
  }

  async relerVersaoAtual(): Promise<ResultadoDaReleitura> {
    const id = this.idAtual;
    if (id === null || this.estado().estado !== 'aberta') return { resultado: 'descartada' };
    const vigente = this.ordem.iniciar();
    const resultado = await this.buscar(id);
    if (!vigente()) return { resultado: 'descartada' };
    return this.desfechoDaReleitura(resultado);
  }

  private desfechoDaReleitura(resultado: ResultadoDaBusca): ResultadoDaReleitura {
    if (resultado.resultado === 'falha') return resultado;
    if (resultado.resultado === 'naoSeRetifica') return { resultado: 'naoSeRetificaMais' };
    const incompletas = this.datas.incompletasEExcluirDasPartesRetiradas(resultado.base.documento);
    const datas = this.edicao.trocarBase(resultado.base, incompletas);
    this._estado.set({ estado: 'aberta', processo: resultado.processo });
    return { resultado: 'versaoTrocada', datas };
  }

  /** Repete a leitura do processo em tela. */
  async recarregar(): Promise<void> {
    if (this.idAtual !== null) await this.ler(this.idAtual);
  }

  private async buscar(id: string): Promise<ResultadoDaBusca> {
    const [situacao, configuracao] = await Promise.all([
      firstValueFrom(this.processosApi.obter(id)),
      firstValueFrom(this.retificacaoApi.lerConfiguracaoDaVersao(id)),
    ]);
    return conferir(id, situacao, configuracao);
  }

  private desfechoDe(resultado: ResultadoDaBusca): EstadoDaLeituraDaVersaoVigente {
    if (resultado.resultado === 'falha') return this.falhaDe(resultado.problema);
    if (resultado.resultado === 'naoSeRetifica') return { estado: 'voltarAConsulta' };
    this.edicao.abrir(resultado.base);
    return { estado: 'aberta', processo: resultado.processo };
  }

  private falhaDeEndereco(): EstadoDaLeituraDaVersaoVigente {
    return {
      estado: 'falha',
      motivo: 'idInvalido',
      mensagem: 'O endereço não aponta para um identificador de processo válido.',
    };
  }

  private falhaDe(problema: ProblemDetails): EstadoDaLeituraDaVersaoVigente {
    return {
      estado: 'falha',
      motivo: motivoDaFalhaDeLeitura(problema.status),
      mensagem: this.problemI18n.resolve(problema).title,
    };
  }
}

function conferir(
  id: string,
  situacao: ApiResult<ProcessoSeletivoDto>,
  configuracao: ApiResult<DocumentoDaConfiguracao>,
): ResultadoDaBusca {
  if (!isApiOk(situacao)) return { resultado: 'falha', problema: situacao.problem };
  if (!SITUACOES_QUE_ADMITEM_RETIFICACAO.includes(situacao.data.situacao.codigo))
    return { resultado: 'naoSeRetifica' };
  if (!isApiOk(configuracao)) return { resultado: 'falha', problema: configuracao.problem };
  const base = versaoBaseDaResposta(id, configuracao);
  return base
    ? { resultado: 'base', processo: situacao.data, base }
    : { resultado: 'falha', problema: problemaSemVersao() };
}

function problemaSemVersao(): ProblemDetails {
  return problemaDeRespostaInesperada(SEM_VERSAO_IDENTIFICADA, 0);
}
