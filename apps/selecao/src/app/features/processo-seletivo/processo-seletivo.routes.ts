import { Routes } from '@angular/router';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { permissaoGuard } from '@uniplus/shared-auth/guards';
import { ROTA_REUSE_KEY } from '../../editor-route-reuse.strategy';
import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { ProcessosSeletivosListaPage } from './processos-seletivos-lista.page';
import { saidaDaRetificacaoGuard } from './retificacao/saida-da-retificacao.guard';
import { saidaComAtoDigitadoGuard } from './wizard/shared/saida-com-ato-digitado.guard';
import { saidaDoRascunhoGuard } from './rascunho-importado/saida-do-rascunho.guard';

/**
 * A lista de processos é aberta também a quem só consulta inscrições (a guarda da rota-mãe admite as
 * duas permissões); toda outra rota configura o processo e exige a permissão de configurar.
 */
const CONFIGURAR_PROCESSO = [permissaoGuard(PERMISSAO.selecao.processosConfigurar)];

/**
 * As duas rotas do editor são a mesma tela: a criação acontece no meio do
 * cadastro, e a passagem de `novo` para `:id` não pode recriar a página.
 */
const EDITOR_PROCESSO_SELETIVO = 'editor-processo-seletivo';

/**
 * A rota base é a listagem administrativa; `novo` inicia um cadastro vazio,
 * `:id` retoma um processo existente, `:id/simulacao/:codigo` simula um
 * formulário dele, `:id/retificacao` retifica o processo publicado, `:id/publicacoes` mostra o que o processo já publicou e `:id/notas-do-enem`
 * trata do envio ao INEP e da importação das notas do ENEM.
 *
 * `novo` é declarada antes de `:id` porque o roteador casa na ordem — sem
 * isso, `/processo-seletivo/novo` seria lido como um id chamado "novo".
 */
export const PROCESSO_SELETIVO_ROUTES: Routes = [
  {
    path: '',
    component: ProcessosSeletivosListaPage,
    data: {
      breadcrumb: 'Processo Seletivo',
    },
  },
  {
    path: 'novo',
    canActivate: CONFIGURAR_PROCESSO,
    component: ProcessoSeletivoPage,
    canDeactivate: [saidaComAtoDigitadoGuard],
    data: {
      breadcrumb: 'Novo Processo Seletivo',
      [ROTA_REUSE_KEY]: EDITOR_PROCESSO_SELETIVO,
    },
  },
  {
    // A simulação abre fora do editor, em nova aba: não reaproveita a tela do editor nem tem
    // ato digitado a perder.
    path: ':id/simulacao/:codigo',
    canActivate: CONFIGURAR_PROCESSO,
    loadComponent: () =>
      import('./simulacao/simulacao-do-processo.page').then((m) => m.SimulacaoDoProcessoPage),
    data: { breadcrumb: 'Simulação do formulário' },
  },
  {
    // Publicações do processo: o que ele já publicou e a publicação de documento avulso. Fora do
    // editor, porque não há ato digitado a perder.
    path: ':id/publicacoes',
    canActivate: CONFIGURAR_PROCESSO,
    loadComponent: () =>
      import('./publicacoes/publicacoes-do-processo.page').then((m) => m.PublicacoesDoProcessoPage),
    data: { breadcrumb: 'Publicações' },
  },
  {
    // Notas do ENEM: o envio ao INEP e a importação do retorno. Fora do editor, porque não há
    // ato digitado a perder.
    path: ':id/notas-do-enem',
    canActivate: CONFIGURAR_PROCESSO,
    loadComponent: () =>
      import('./notas-do-enem/notas-do-enem.page').then((m) => m.NotasDoEnemPage),
    data: { breadcrumb: 'Notas do ENEM' },
  },
  {
    // A retificação do processo publicado edita em memória e não guarda nada: não reaproveita a
    // tela do editor. Só configurar, como a retificação não pede aprovação de outra pessoa.
    path: ':id/retificacao',
    canDeactivate: [saidaDaRetificacaoGuard],
    canActivate: CONFIGURAR_PROCESSO,
    loadComponent: () =>
      import('./retificacao/retificacao-do-processo.page').then((m) => m.RetificacaoDoProcessoPage),
    data: { breadcrumb: 'Retificação' },
  },
  {
    path: 'rascunhos/:id',
    canActivate: CONFIGURAR_PROCESSO,
    canDeactivate: [saidaDoRascunhoGuard],
    loadComponent: () =>
      import('./rascunho-importado/rascunho-importado.page').then((m) => m.RascunhoImportadoPage),
    data: { breadcrumb: 'Processo importado' },
  },
  {
    path: ':id',
    canActivate: CONFIGURAR_PROCESSO,
    component: ProcessoSeletivoPage,
    canDeactivate: [saidaComAtoDigitadoGuard],
    data: {
      breadcrumb: 'Processo Seletivo',
      [ROTA_REUSE_KEY]: EDITOR_PROCESSO_SELETIVO,
    },
  },
];
