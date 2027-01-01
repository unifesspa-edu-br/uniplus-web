import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { inspect } from 'node:util';
import { afterEach, expect, it, vi } from 'vitest';
import {
  escolher,
  enviar as enviarPresenca,
  pedido as pedidoPresenca,
} from './registro-de-presenca.testing';
import { RESUMO_COM_MOTIVO } from './registro-de-presenca.testing';
import {
  ACOES,
  DADOS_PARA_QUEM_MARCA,
  SEM_SESSAO,
  URL_DA_BANCA,
  assentar,
  clicar,
  marcar,
  montar,
  preencher,
  preencherPresencial,
  responder,
  responderReleitura,
  sessaoPresencial,
  type Montagem,
} from './sessoes-da-banca.testing';

const DIALOGO = 'dialog[open]';
const NOME = 'Pessoa de Exemplo';
const NUMERO = SEM_SESSAO[0].numeroInscricao;
const DADOS = [
  NOME,
  DADOS_PARA_QUEM_MARCA.gmail,
  NUMERO,
  DADOS_PARA_QUEM_MARCA.deficiencias[0].nome,
];
const PESSOA = { ...SEM_SESSAO[0], ...DADOS_PARA_QUEM_MARCA, nome: NOME };
const PARTICIPANTE = {
  ...PESSOA,
  participacaoId: 'x1',
  remarcar: { permitida: true, exigeMotivoDaRemarcacao: false },
};

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function preparar(operacao: string): Promise<Montagem> {
  const montagem = await montar();
  const origem = sessaoPresencial({
    acoes: ACOES,
    registrarPresenca: { permitida: true },
    registrarFalta: { permitida: true },
    participantes: [PARTICIPANTE],
  });
  const destino = sessaoPresencial({ id: 's9', acoes: ACOES, participantes: [] });
  await responder(montagem, {
    semSessao: operacao === 'agendar' ? [PESSOA] : [],
    sessoes: operacao === 'incluir' ? [origem, destino] : [origem],
    resumo: RESUMO_COM_MOTIVO,
  });
  for (const dado of DADOS) expect(montagem.tela.fixture.nativeElement.textContent).toContain(dado);
  if (operacao === 'agendar') {
    await marcar(montagem.tela, NUMERO);
    await clicar(montagem.tela, 'Agendar sessão');
    preencherPresencial(montagem);
  } else if (operacao === 'alterar') {
    await clicar(montagem.tela, 'Alterar');
    preencher(montagem.tela, 'Local', 'Sala 3');
  } else if (operacao === 'incluir') {
    await marcar(montagem.tela, NUMERO);
    const botoes = [...document.querySelectorAll<HTMLButtonElement>('button')].filter(
      (botao) => botao.textContent?.trim().split(',')[0] === 'Incluir pessoas',
    );
    botoes[1].click();
    await assentar(montagem.tela);
  } else if (operacao === 'faltas') {
    await marcar(montagem.tela, NUMERO);
    await clicar(montagem.tela, 'Registrar falta das pessoas marcadas');
    const motivo = document.querySelector<HTMLSelectElement>(`${DIALOGO} select`);
    if (!motivo) throw new Error('Motivo ausente.');
    motivo.value = 'm1';
    motivo.dispatchEvent(new Event('change'));
    await assentar(montagem.tela);
  } else {
    await clicar(montagem.tela, 'Registrar presença');
    await escolher(montagem, 0, 'PRESENTE');
  }
  return montagem;
}

async function executar(montagem: Montagem, operacao: string): Promise<void> {
  if (operacao === 'presença') return enviarPresenca(montagem);
  const botoes: Record<string, string> = {
    agendar: 'Agendar sessão',
    alterar: 'Salvar alteração',
    incluir: 'Incluir',
    faltas: 'Registrar 1 falta',
  };
  await clicar(montagem.tela, botoes[operacao], DIALOGO);
}

function pedido(montagem: Montagem, operacao: string) {
  if (operacao === 'presença') return pedidoPresenca(montagem);
  const caminhos: Record<string, string> = {
    agendar: 'sessoes',
    alterar: 'sessoes/s1/alteracoes',
    incluir: 'sessoes/s9/participantes',
    faltas: 'chamadas/c1/presencas',
  };
  return montagem.http.expectOne(
    (req) => req.method === 'POST' && req.url === `${URL_DA_BANCA}/${caminhos[operacao]}`,
  );
}

async function conferir(operacao: string, sucesso: boolean): Promise<void> {
  const registros = (['log', 'info', 'warn', 'error', 'debug'] as const).map((metodo) =>
    vi.spyOn(console, metodo),
  );
  const armazenamento = vi.spyOn(Storage.prototype, 'setItem');
  const montagem = await preparar(operacao);
  const aviso = vi.spyOn(TestBed.inject(NotificationService), 'success');
  await executar(montagem, operacao);
  const requisicao = pedido(montagem, operacao);
  if (sucesso) requisicao.flush({ id: 's1', versaoDaSessao: 2 });
  else requisicao.flush(null, { status: 500, statusText: 'Erro' });
  await assentar(montagem.tela);
  if (sucesso) await responderReleitura(montagem);
  const mensagem = sucesso
    ? aviso.mock.calls[0]?.[0]
    : document.querySelector(`${DIALOGO} ui-recusa-no-dialogo`)?.textContent;
  expect(mensagem?.trim()).toBeTruthy();
  if (!sucesso) expect(mensagem).toContain('Este é o envio anterior, sem confirmação');
  conferirDados(mensagem, registros);
  for (const dado of DADOS) {
    expect(inspect(armazenamento.mock.calls, { depth: Infinity })).not.toContain(dado);
    expect(JSON.stringify(localStorage)).not.toContain(dado);
    expect(JSON.stringify(sessionStorage)).not.toContain(dado);
  }
}

function conferirDados(
  mensagem: string | null | undefined,
  registros: ReturnType<typeof vi.spyOn>[],
): void {
  for (const dado of DADOS) {
    expect.soft(mensagem).not.toContain(dado);
    for (const registro of registros) {
      for (const argumentos of registro.mock.calls) {
        expect.soft(inspect(argumentos, { depth: Infinity })).not.toContain(dado);
      }
    }
  }
}

it.each([true, false])(
  'agendar mantém os dados fora dos avisos e registros (sucesso: %s)',
  async (sucesso) => {
    await conferir('agendar', sucesso);
  },
);

it.each([true, false])(
  'alterar mantém os dados fora dos avisos e registros (sucesso: %s)',
  async (sucesso) => {
    await conferir('alterar', sucesso);
  },
);

it.each([true, false])(
  'incluir em outra sessão mantém os dados fora dos avisos e registros (sucesso: %s)',
  async (sucesso) => {
    await conferir('incluir', sucesso);
  },
);

it.each([true, false])(
  'registrar presença mantém os dados fora dos avisos e registros (sucesso: %s)',
  async (sucesso) => {
    await conferir('presença', sucesso);
  },
);

it.each([true, false])(
  'registrar faltas mantém os dados fora dos avisos e registros (sucesso: %s)',
  async (sucesso) => {
    await conferir('faltas', sucesso);
  },
);
