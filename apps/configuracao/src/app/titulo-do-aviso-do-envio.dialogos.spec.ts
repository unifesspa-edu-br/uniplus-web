import { TestBed } from '@angular/core/testing';
import { FormArray } from '@angular/forms';
import {
  AVISO_DO_ENVIO_PENDENTE,
  MENSAGEM_SEM_RESPOSTA,
  TITULO_ENVIO_SEM_CONFIRMACAO,
  TITULO_SEM_RESPOSTA,
} from '@uniplus/shared-core/http';

import { AssinanteFormularioComponent } from './features/assinantes/assinante-formulario.component';
import { CalendarioFormularioComponent } from './features/calendario-dias-uteis/calendario-formulario.component';
import { CalendarioStore } from './features/calendario-dias-uteis/calendario.store';
import { RecorteDaExibicao } from './features/calendario-dias-uteis/recorte-da-exibicao';
import { SelecaoDoDia } from './features/calendario-dias-uteis/selecao-do-dia';
import { DecisaoDaProtecaoDialogoComponent } from './features/protecao-do-catalogo/decisao-da-protecao-dialogo.component';
import { DiaNaoUtilDialogoComponent } from './features/calendario-dias-uteis/dia-nao-util-dialogo.component';
import { EdicaoDosDiasNaoUteis } from './features/calendario-dias-uteis/edicao-dos-dias-nao-uteis';
import { FormularioDaLista } from './features/listas-de-conferencia/lista-de-conferencia-form';
import { FormularioDaListaComponent } from './features/listas-de-conferencia/formulario-da-lista.component';
import { PesosEnemEdicaoComponent } from './features/pesos-enem/pesos-enem-edicao.component';
import { criarFormularioDeAssinante } from './features/assinantes/assinante-form';
import { criarFormularioDeCalendario } from './features/calendario-dias-uteis/calendario-form';
import { type Aviso, controle, titulosDoAviso } from './titulo-do-aviso-do-envio.testing';

const RECUSA = 'Já existe um cadastro com este código.';

const AVISOS: readonly Aviso[] = [
  {
    componente: AssinanteFormularioComponent,
    titulo: 'Não foi possível cadastrar',
    entradas: () => ({ form: criarFormularioDeAssinante() }),
  },
  {
    componente: CalendarioFormularioComponent,
    titulo: 'Não foi possível criar o calendário',
    entradas: () => ({ form: criarFormularioDeCalendario() }),
  },
  {
    componente: DiaNaoUtilDialogoComponent,
    titulo: 'Não foi possível adicionar a data',
    servicos: [CalendarioStore, SelecaoDoDia, RecorteDaExibicao, EdicaoDosDiasNaoUteis],
    entradas: () => ({ form: TestBed.inject(EdicaoDosDiasNaoUteis).form }),
  },
  {
    componente: PesosEnemEdicaoComponent,
    titulo: 'Não foi possível salvar todos os grupos',
    entradas: () => ({
      resolucao: 'R1',
      areas: [],
      form: new FormArray([]),
      estadoLinhas: new Map(),
    }),
  },
  {
    componente: FormularioDaListaComponent,
    titulo: 'A lista não foi gravada',
    servicos: [FormularioDaLista],
    entradas: () => ({ lista: null, dados: null, entrada: 'erroGeral' }),
  },
  {
    componente: DecisaoDaProtecaoDialogoComponent,
    titulo: 'A decisão não foi registrada',
    entradas: () => ({
      detalhe: {
        tipo: 'DADO_DO_CANDIDATO',
        nome: 'Renda',
        classificacaoProtecao: { rotulo: 'Sensível' },
      },
      decisao: 'DEVOLUCAO',
      decidindo: false,
      tentouDecidir: false,
      recomendada: controle(),
      justificativa: controle(),
      opcoes: [],
      erroDaJustificativa: null,
      tamanhoDaJustificativa: 0,
    }),
  },
];

describe('título do aviso de um envio nos diálogos e formulários avulsos', () => {
  it.each(AVISOS)('$componente.name: sem resposta, não afirma a falha', (caso) => {
    expect(titulosDoAviso(caso, MENSAGEM_SEM_RESPOSTA)).toEqual([TITULO_SEM_RESPOSTA]);
  });

  it.each(AVISOS)('$componente.name: com recusa, mantém "$titulo"', (caso) => {
    expect(titulosDoAviso(caso, RECUSA)).toEqual([caso.titulo]);
  });

  it.each(AVISOS)('$componente.name: só o aviso, não afirma a recusa', (caso) => {
    expect(titulosDoAviso(caso, AVISO_DO_ENVIO_PENDENTE)).toEqual([TITULO_ENVIO_SEM_CONFIRMACAO]);
  });
});
