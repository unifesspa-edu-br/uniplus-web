import type { Provider } from '@angular/core';
import type { CanDeactivateFn, Routes } from '@angular/router';
import {
  buscaDeCepNoGeo,
  buscaDeMunicipiosNoGeo,
  leituraDeMunicipioNoGeo,
} from '@uniplus/shared-data/geo';
import {
  BUSCA_DE_CEP,
  BUSCA_DE_MUNICIPIOS,
  LEITURA_DE_MUNICIPIO_POR_CODIGO,
} from '@uniplus/shared-ui/components';

import { EnvioDeDocumentosDaInscricao } from './formulario/envio-de-documentos-da-inscricao';
import { InscricaoDoCandidatoHttp } from './formulario/inscricao-do-candidato.http';
import { InscricaoDoCandidatoService } from './formulario/inscricao-do-candidato.service';
import { ComprovanteDaInscricaoPage } from './comprovante/comprovante-da-inscricao.page';
import { InscricaoListaPage } from './inscricao-lista.page';

/** O campo de endereço resolve o CEP e lista os municípios no Geo. */
const ENDERECO_PELO_GEO: Provider[] = [
  { provide: BUSCA_DE_CEP, useFactory: buscaDeCepNoGeo },
  { provide: BUSCA_DE_MUNICIPIOS, useFactory: buscaDeMunicipiosNoGeo },
  { provide: LEITURA_DE_MUNICIPIO_POR_CODIGO, useFactory: leituraDeMunicipioNoGeo },
];

const confirmarSaidaDaPagina: CanDeactivateFn<{
  confirmarSaida(): boolean | Promise<boolean>;
}> = (pagina) => pagina.confirmarSaida();

export const INSCRICAO_ROUTES: Routes = [
  { path: '', title: 'Minhas inscrições', component: InscricaoListaPage },
  // O comprovante fica no chunk da feature, como a lista: separado, ele dividiria os tokens que o
  // carregamento inicial já traz em mais um chunk.
  // O comprovante vai pelo id da inscrição, não pelo do processo, e sempre pelo número do envio: a
  // lista e o recibo da submissão informam o número.
  {
    path: 'comprovante/:inscricaoId/:numero',
    title: 'Comprovante de inscrição',
    component: ComprovanteDaInscricaoPage,
  },
  {
    path: ':processoId/manifestacao-de-interesse',
    title: 'Manifestação de interesse',
    loadComponent: () =>
      import('./manifestacao-de-interesse/manifestacao-de-interesse.page').then(
        (m) => m.ManifestacaoDeInteressePage,
      ),
  },
  {
    path: ':processoId/recursos',
    title: 'Recursos da inscrição',
    loadComponent: () =>
      import('./recursos/recursos-da-inscricao.page').then((m) => m.RecursosDaInscricaoPage),
  },
  {
    path: ':processoId/recursos/:prazoId/versoes/:numero',
    title: 'Comprovante do recurso',
    loadComponent: () =>
      import('./recursos/comprovante-do-recurso.page').then((m) => m.ComprovanteDoRecursoPage),
  },
  {
    path: ':processoId/recursos/:prazoId',
    title: 'Recurso',
    loadComponent: () => import('./recursos/recurso.page').then((m) => m.RecursoPage),
    canDeactivate: [confirmarSaidaDaPagina],
    providers: ENDERECO_PELO_GEO,
  },
  {
    path: ':processoId',
    title: 'Inscrição',
    loadComponent: () =>
      import('./formulario/inscricao-do-candidato.page').then((m) => m.InscricaoDoCandidatoPage),
    canDeactivate: [confirmarSaidaDaPagina],
    providers: [
      { provide: InscricaoDoCandidatoService, useClass: InscricaoDoCandidatoHttp },
      EnvioDeDocumentosDaInscricao,
      ...ENDERECO_PELO_GEO,
    ],
  },
  {
    path: ':processoId/convocacoes/:convocacaoId/formularios/:codigo',
    title: 'Formulário da convocação',
    loadComponent: () =>
      import('./convocacao/formulario-da-convocacao.page').then(
        (m) => m.FormularioDaConvocacaoPage,
      ),
    canDeactivate: [confirmarSaidaDaPagina],
    providers: ENDERECO_PELO_GEO,
  },
  {
    path: ':processoId/convocacoes/:convocacaoId/pedidos-de-reenvio',
    title: 'Conferência do que você enviou',
    loadComponent: () =>
      import('./convocacao/pedidos-de-reenvio/pedidos-de-reenvio.page').then(
        (m) => m.PedidosDeReenvioPage,
      ),
  },
  {
    path: ':processoId/convocacoes/:convocacaoId/formularios/:codigo/comprovantes/:numero',
    title: 'Comprovante do formulário da convocação',
    loadComponent: () =>
      import('./convocacao/comprovante-da-convocacao.page').then(
        (m) => m.ComprovanteDaConvocacaoPage,
      ),
  },
];
