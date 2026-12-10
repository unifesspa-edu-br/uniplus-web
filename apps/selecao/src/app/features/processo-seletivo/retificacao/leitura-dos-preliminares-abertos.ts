import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { isApiOk, type ApiResult, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { LeiturasEmOrdem } from '../leitura';
import { CiclosNovosDaRetificacao } from './ciclos-novos-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { preliminaresComRecursoAberto } from './preliminares-com-recurso-aberto';
import { problemaDeRespostaInesperada } from './problema-de-resposta-inesperada';
import type { VersaoBaseDaRetificacao } from './versao-base-da-retificacao';

@Injectable()
export class LeituraDosPreliminaresAbertos {
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly ciclos = inject(CiclosNovosDaRetificacao);
  private readonly ordem = new LeiturasEmOrdem();
  readonly falha = signal<ProblemDetails | null>(null);
  readonly conferida = signal(false);
  readonly marcasRetiradas = signal(false);
  readonly lendo = signal(false);

  constructor() {
    effect(() => {
      const base = this.edicao.base();
      untracked(() => {
        if (base) void this.ler(base);
        else this.limpar();
      });
    });
  }
  tentarDeNovo(): void {
    const base = this.edicao.base();
    if (base) void this.ler(base);
  }
  limpar(): void {
    this.ordem.descartar();
    this.falha.set(null);
    this.conferida.set(false);
    this.marcasRetiradas.set(false);
    this.lendo.set(false);
    this.ciclos.receber([]);
  }
  private async ler(base: VersaoBaseDaRetificacao): Promise<void> {
    const atual = this.ordem.iniciar();
    this.lendo.set(true);
    this.conferida.set(false);
    try {
      const resposta = await firstValueFrom(this.api.obterProdutosPrevistos(base.id));
      if (!atual()) return;
      this.receber(resposta, base);
    } catch {
      if (atual()) this.falha.set(problemaDeLeitura());
    } finally {
      if (atual()) this.lendo.set(false);
    }
  }
  private receber(
    resposta: ApiResult<ProdutosPrevistosDoProcessoDto>,
    base: VersaoBaseDaRetificacao,
  ): void {
    if (!isApiOk(resposta)) {
      this.falha.set(resposta.problem);
      return;
    }
    if (resposta.data.numeroDaVersao !== base.versao) {
      this.falha.set(problemaDeOutraVersao());
      return;
    }
    this.guardar(resposta.data, base);
  }
  private guardar(consulta: ProdutosPrevistosDoProcessoDto, base: VersaoBaseDaRetificacao): void {
    this.marcasRetiradas.set(
      this.ciclos.receber(preliminaresComRecursoAberto(consulta, base.documento)),
    );
    this.falha.set(null);
    this.conferida.set(true);
  }
}

function problemaDeLeitura(): ProblemDetails {
  return problemaDeRespostaInesperada(
    'Tente novamente para conferir a lista; a publicação continua disponível.',
    0,
  );
}
function problemaDeOutraVersao(): ProblemDetails {
  return problemaDeRespostaInesperada(
    'A lista de resultados pertence a outra versão. Tente de novo.',
    409,
  );
}
