import { type HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { AUTORIZACAO_BASE_PATH } from '@uniplus/shared-auth/bootstrap';
import { AlteracoesDeAcesso } from './alteracoes-de-acesso.service';

const METODOS_DE_LEITURA: readonly string[] = ['GET', 'HEAD', 'OPTIONS'];

/** Registra cada escrita que o módulo de acesso aceita, porque ela pode mudar o que há pendente. */
export const alteracoesDeAcessoInterceptor: HttpInterceptorFn = (requisicao, proximo) => {
  // A leitura sai antes de pedir o endereço da API, que só existe depois de carregada a configuração.
  if (METODOS_DE_LEITURA.includes(requisicao.method) || !ehDoAcesso(requisicao.url)) {
    return proximo(requisicao);
  }
  const alteracoes = inject(AlteracoesDeAcesso);
  return proximo(requisicao).pipe(
    tap((evento) => {
      if (evento instanceof HttpResponse && evento.ok) alteracoes.registrar();
    }),
  );
};

function ehDoAcesso(url: string): boolean {
  return url.startsWith(`${inject(AUTORIZACAO_BASE_PATH)}/api/autorizacao/`);
}
