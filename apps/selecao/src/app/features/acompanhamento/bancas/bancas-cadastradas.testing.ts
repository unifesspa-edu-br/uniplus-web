import { HttpResponse, type HttpInterceptorFn } from '@angular/common/http';
import type { AnaliseComBancasDto, ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';

import { processoComBancas } from './bancas.testing';
import { analiseComBancas, bancaCadastrada } from './cadastro/cadastro-das-bancas.testing';
import { portariasDaAnaliseDeTeste } from './portaria/portaria.testing';

type BancaPublicada = {
  readonly id: string;
  readonly nome: string;
  readonly candidatosAtendidos?: readonly { readonly codigo: string }[] | null;
};

function analiseDa(banca: BancaPublicada, etapaId: string | null): AnaliseComBancasDto {
  return analiseComBancas({
    bancaDeclaradaId: banca.id,
    etapaId,
    rotulo: banca.nome,
    categorias: banca.candidatosAtendidos?.map(({ codigo }) => codigo) ?? [],
    nomeDaFase: 'Homologação das inscrições',
    bancas: [bancaCadastrada({ bancaId: banca.id, nome: banca.nome })],
  });
}

function analisesDaFase(processo: ProcessoSeletivoDto, faseId: string): AnaliseComBancasDto[] {
  const fase = processo.cronogramaFases.find((candidata) => candidata.id === faseId);
  if (fase === undefined) return [];
  const dasEtapas = processo.etapas
    .filter((etapa) => etapa.identificacao.faseCodigo === fase.codigo)
    .flatMap((etapa) => etapa.bancas.map((banca) => analiseDa(banca, etapa.id)));
  return [...fase.bancasRequeridas.map((banca) => analiseDa(banca, null)), ...dasEtapas];
}

const responder = (body: unknown) => of(new HttpResponse({ status: 200, body }));

/**
 * Responde, na hora, a consulta das bancas cadastradas com as que o processo de teste declara, e a
 * dos tipos de ato e das portarias do processo com nenhum, para o teste da aba tratar só dos pedidos
 * da composição. A escolha de quem entra na banca recebe uma portaria com uma pessoa. Vai depois do
 * interceptor do resultado.
 */
export const bancasDoProcessoDeTeste: HttpInterceptorFn = (pedido, seguir) => {
  if (pedido.url.endsWith('/tipos-ato')) return of(new HttpResponse({ status: 200, body: [] }));
  if (pedido.method === 'GET' && pedido.url.includes('/portarias')) {
    return pedido.params.has('analiseId') || !pedido.url.endsWith('/portarias')
      ? portariasDaAnaliseDeTeste(pedido, seguir)
      : responder([]);
  }
  const faseId = /\/fases\/([^/]+)\/analises-com-bancas$/.exec(pedido.url)?.[1];
  if (faseId === undefined) return seguir(pedido);
  return responder({ analises: analisesDaFase(processoComBancas(), faseId) });
};
