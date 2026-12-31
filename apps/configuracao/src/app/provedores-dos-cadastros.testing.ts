import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { type EnvironmentProviders, type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { AUTORIZACAO_BASE_PATH } from '@uniplus/shared-data/autorizacao';
import {
  CONFIGURACAO_BASE_PATH,
  VOCABULARIO_DE_PAPEIS_DE_BANCA,
  VOCABULARIO_DE_TIPOS_DE_DECISAO,
  VOCABULARIO_DE_TIPOS_DO_DADO,
} from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { SELECAO_BASE_PATH, SUBCLASSIFICACOES_DOS_MOTIVOS } from '@uniplus/shared-data/selecao';

const BASES = [
  AUTORIZACAO_BASE_PATH,
  CONFIGURACAO_BASE_PATH,
  ORGANIZACAO_BASE_PATH,
  PUBLICACOES_BASE_PATH,
  SELECAO_BASE_PATH,
];

const vocabulario = () => ({
  itens: signal([]),
  carregando: signal(false),
  erro: signal(null),
  carregar: () => undefined,
  recarregar: () => undefined,
  rotulo: (codigo: string) => codigo,
});

/** O que os serviços de edição dos cadastros pedem, sem servidor por trás. */
export function provedoresDosCadastros(): (Provider | EnvironmentProviders)[] {
  return [
    provideHttpClient(),
    provideHttpClientTesting(),
    provideRouter([]),
    ...BASES.map((token) => ({ provide: token, useValue: '/api' })),
    { provide: VOCABULARIO_DE_TIPOS_DE_DECISAO, useValue: vocabulario() },
    { provide: VOCABULARIO_DE_PAPEIS_DE_BANCA, useValue: vocabulario() },
    { provide: VOCABULARIO_DE_TIPOS_DO_DADO, useValue: vocabulario() },
    { provide: SUBCLASSIFICACOES_DOS_MOTIVOS, useValue: {} },
  ];
}
