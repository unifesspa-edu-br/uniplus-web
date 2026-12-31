import { TestBed } from '@angular/core/testing';
import { MENSAGEM_SEM_RESPOSTA, TITULO_SEM_RESPOSTA } from '@uniplus/shared-core/http';

import { PedirAcessoStore } from './pedir-acesso.store';
import { TermoNaCriacao } from './termo/termo-na-criacao';
import { EdicaoDoPedidoDeAcesso } from './edicao-do-pedido-de-acesso';
import { ExclusaoDialogComponent } from './janela/exclusao-dialog.component';
import { MotivoDialogComponent } from './motivo-dialog.component';
import { PedirAcessoFormularioComponent } from './pedir-acesso-formulario.component';
import { RevogarConcessaoDialogComponent } from './revogar-concessao-dialog.component';
import { type Aviso, controle, titulosDoAviso } from '../../titulo-do-aviso-do-envio.testing';

const RECUSA = 'O pedido já foi decidido.';

const AVISOS: readonly Aviso[] = [
  {
    componente: MotivoDialogComponent,
    titulo: 'Não foi possível concluir',
    entradas: () => ({ motivo: controle() }),
  },
  {
    componente: RevogarConcessaoDialogComponent,
    titulo: 'Não foi possível concluir',
    entradas: () => ({ email: controle(), motivo: controle() }),
  },
  {
    componente: ExclusaoDialogComponent,
    titulo: 'Não foi possível concluir',
    entradas: () => ({ confirmacao: 'Excluir os registros?' }),
  },
  {
    componente: PedirAcessoFormularioComponent,
    titulo: 'Não foi possível enviar o pedido',
    servicos: [PedirAcessoStore, TermoNaCriacao, EdicaoDoPedidoDeAcesso],
    entradas: () => ({
      form: TestBed.inject(EdicaoDoPedidoDeAcesso).form,
      aguardandoConfirmacao: false,
      faseDoEnvio: null,
    }),
  },
];

describe('título do aviso de um envio nos diálogos de acessos', () => {
  it.each(AVISOS)('$componente.name: sem resposta, não afirma a falha', (caso) => {
    expect(titulosDoAviso(caso, MENSAGEM_SEM_RESPOSTA)).toEqual([TITULO_SEM_RESPOSTA]);
  });

  it.each(AVISOS)('$componente.name: com recusa, mantém "$titulo"', (caso) => {
    expect(titulosDoAviso(caso, RECUSA)).toEqual([caso.titulo]);
  });
});
