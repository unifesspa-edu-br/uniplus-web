import {
  InjectionToken,
  computed,
  inject,
  untracked,
  type Provider,
  type Signal,
} from '@angular/core';
import type { TipoDeCampoCodigo } from './schema';
import { TiposBancaApi, type PapelDaBanca } from './tipos-banca.api';
import { TiposDeDecisaoApi, type TipoDeDecisao } from './tipos-de-decisao.api';
import {
  VocabulariosDeConfiguracaoApi,
  type TipoDeRestricaoDeValor,
  type TipoDoDado,
} from './vocabularios-de-configuracao.api';
import { criarVocabulario, type Vocabulario } from './vocabulario';

/**
 * Os tipos de decisão da Seleção, como a API os publica. Sem instância de reserva na aplicação:
 * a tela que o usa o fornece no `providers` do próprio componente, e a leitura termina com ela.
 */
export const VOCABULARIO_DE_TIPOS_DE_DECISAO = new InjectionToken<Vocabulario<TipoDeDecisao>>(
  'VOCABULARIO_DE_TIPOS_DE_DECISAO',
);

/** Os papéis de banca, como a API os publica; fornecido como `VOCABULARIO_DE_TIPOS_DE_DECISAO`. */
export const VOCABULARIO_DE_PAPEIS_DE_BANCA = new InjectionToken<Vocabulario<PapelDaBanca>>(
  'VOCABULARIO_DE_PAPEIS_DE_BANCA',
);

/** Para o `providers` do componente da tela: nunca de rota, que não é destruída ao sair. */
export function fornecerVocabularioDeTiposDeDecisao(): Provider {
  return {
    provide: VOCABULARIO_DE_TIPOS_DE_DECISAO,
    useFactory: () => {
      const api = inject(TiposDeDecisaoApi);
      return criarVocabulario(() => api.listar(), 'Não foi possível carregar os tipos de decisão.');
    },
  };
}

/** Para o `providers` do componente da tela: nunca de rota, que não é destruída ao sair. */
export function fornecerVocabularioDePapeisDeBanca(): Provider {
  return {
    provide: VOCABULARIO_DE_PAPEIS_DE_BANCA,
    useFactory: () => {
      const api = inject(TiposBancaApi);
      return criarVocabulario(
        () => api.listarPapeis(),
        'Não foi possível carregar os papéis de banca.',
      );
    },
  };
}

export const VOCABULARIO_DE_TIPOS_DO_DADO = new InjectionToken<Vocabulario<TipoDoDado>>(
  'VOCABULARIO_DE_TIPOS_DO_DADO',
);

export function fornecerVocabularioDeTiposDoDado(): Provider {
  return {
    provide: VOCABULARIO_DE_TIPOS_DO_DADO,
    useFactory: () => {
      const api = inject(VocabulariosDeConfiguracaoApi);
      return criarVocabulario(
        () => api.listar('tipos-do-dado'),
        'Não foi possível carregar os tipos de dado.',
      );
    },
  };
}

type PorTipoDeCampo<V> = Readonly<Record<`${TipoDeCampoCodigo}`, V>>;

/**
 * Os tipos de restrição que a API oferece, uma lista por tipo de campo: a API é quem diz quais
 * cabem em cada um, e a lista vazia — o campo de endereço, por exemplo — é resposta válida.
 */
export interface VocabulariosDeTiposDeRestricao {
  readonly porTipoDeCampo: PorTipoDeCampo<Vocabulario<TipoDeRestricaoDeValor>>;
  /** As listas lidas, na ordem da API; vazia a que ainda não chegou ou falhou. */
  readonly listas: Signal<PorTipoDeCampo<readonly TipoDeRestricaoDeValor[]>>;
  /** Verdadeiro enquanto alguma das leituras está em andamento. */
  readonly carregando: Signal<boolean>;
  /** O aviso quando alguma leitura falhou ou foi recusada; nulo caso contrário. */
  readonly erro: Signal<string | null>;
  /** Busca as listas que ainda não foram buscadas e repete as que falharam. */
  carregar(): void;
}

export const VOCABULARIO_DE_TIPOS_DE_RESTRICAO = new InjectionToken<VocabulariosDeTiposDeRestricao>(
  'VOCABULARIO_DE_TIPOS_DE_RESTRICAO',
);

const MENSAGEM_DE_TIPOS_DE_RESTRICAO = 'Não foi possível carregar os tipos de restrição.';

/**
 * Um valor para cada tipo de campo do contrato. A lista é exaustiva pelo tipo: um tipo de campo
 * novo na API não compila até ganhar a sua.
 */
function porTipoDeCampo<V>(valorDe: (tipo: `${TipoDeCampoCodigo}`) => V): PorTipoDeCampo<V> {
  return {
    NUMERO: valorDe('NUMERO'),
    SIM_OU_NAO: valorDe('SIM_OU_NAO'),
    ESCOLHA_UNICA: valorDe('ESCOLHA_UNICA'),
    ESCOLHA_MULTIPLA: valorDe('ESCOLHA_MULTIPLA'),
    TEXTO: valorDe('TEXTO'),
    DATA: valorDe('DATA'),
    ENDERECO: valorDe('ENDERECO'),
    MUNICIPIO: valorDe('MUNICIPIO'),
  };
}

function lerPorTipoDeCampo(
  api: VocabulariosDeConfiguracaoApi,
): PorTipoDeCampo<Vocabulario<TipoDeRestricaoDeValor>> {
  return porTipoDeCampo((tipo) =>
    criarVocabulario(() => api.listarTiposDeRestricaoValor(tipo), MENSAGEM_DE_TIPOS_DE_RESTRICAO),
  );
}

/**
 * Lista vazia é resposta válida aqui, então o `carregar` de cada vocabulário, que a trata como
 * erro, só serve na primeira vez; depois disso só se repete a leitura que falhou ou foi recusada.
 */
function carregarSoOQueFalta(todos: readonly Vocabulario<TipoDeRestricaoDeValor>[]): () => void {
  const iniciados = new Set<Vocabulario<TipoDeRestricaoDeValor>>();
  return () =>
    todos.forEach((vocabulario) => {
      if (!iniciados.has(vocabulario)) {
        iniciados.add(vocabulario);
        vocabulario.carregar();
      } else if (untracked(vocabulario.recusada)) {
        vocabulario.recarregar();
      }
    });
}

function reunir(
  vocabularios: PorTipoDeCampo<Vocabulario<TipoDeRestricaoDeValor>>,
): VocabulariosDeTiposDeRestricao {
  const todos = Object.values(vocabularios);
  return {
    porTipoDeCampo: vocabularios,
    listas: computed(() => porTipoDeCampo((tipo) => vocabularios[tipo].itens())),
    carregando: computed(() => todos.some((vocabulario) => vocabulario.carregando())),
    erro: computed(() =>
      todos.some((vocabulario) => vocabulario.recusada()) ? MENSAGEM_DE_TIPOS_DE_RESTRICAO : null,
    ),
    carregar: carregarSoOQueFalta(todos),
  };
}

/** Para o `providers` do componente da tela: nunca de rota, que não é destruída ao sair. */
export function fornecerVocabularioDeTiposDeRestricao(): Provider {
  return {
    provide: VOCABULARIO_DE_TIPOS_DE_RESTRICAO,
    useFactory: () => reunir(lerPorTipoDeCampo(inject(VocabulariosDeConfiguracaoApi))),
  };
}
