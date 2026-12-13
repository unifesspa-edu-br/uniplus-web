import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PapelDaPublicacaoPrevistaCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { ReleituraDaRetificacao } from './releitura-da-retificacao.service';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import {
  PROCESSO_ID,
  documentoDaVersao,
  iniciarPagina,
  montarPagina,
  responderLeitura,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

let fixture: ComponentFixture<RetificacaoDoProcessoPage>;
let http: HttpTestingController;
const publicacao = () => fixture.debugElement.injector.get(PublicacaoDaRetificacao);
const tela = () => fixture.nativeElement as HTMLElement;
const rota = () => `${rotaDoProcesso(PROCESSO_ID)}/retificacoes`;
const botao = () =>
  [...tela().querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === 'Enviar retificação',
  );
async function atualizar(): Promise<void> {
  await tick();
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
}
function preencher(): void {
  preencherAto();
  publicacao().arquivos.edital.arquivos.set([arquivo]);
  fixture.detectChanges();
}
function preencherAto(): void {
  publicacao().ato.formulario.patchValue({
    motivo: 'Correção',
    periodoInscricaoInicio: { texto: '2027-01-15T10:00', incompleta: false },
    periodoInscricaoFim: { texto: '2027-01-20T10:00', incompleta: false },
    ato: {
      tipoAtoCodigo: 'PORTARIA',
      orgao: 'Reitoria',
      serie: '1',
      ano: '2027',
      dataDoAto: { texto: '2027-01-15', incompleta: false },
      assinante: 'Reitoria',
    },
  });
}
const arquivo = {
  id: 'edital',
  nome: 'Edital',
  nomeArquivo: 'edital.pdf',
  progress: 100,
  fase: 'confirmado' as const,
  documentoAPublicarId: 'documento',
};
function responder(): void {
  http.expectOne(`${rota()}/analise`).flush({
    partesAlteradas: [{ codigo: 'datas', nome: 'Datas', ponteiro: '/datas' }],
    errors: [],
  });
}
async function iniciarAnalise(): Promise<void> {
  botao()?.click();
  fixture.detectChanges();
  responder();
  await atualizar();
}
function confirmar(): void {
  tela().querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  fixture.detectChanges();
}
async function mudarBase(): Promise<void> {
  const releitura = fixture.debugElement.injector.get(ReleituraDaRetificacao);
  const pendente = releitura.carregar();
  responderLeitura(http, PROCESSO_ID, documentoDaVersao('Processo', 4));
  await pendente;
  await atualizar();
}
const ciclo = {
  faseChave: 'fase',
  atoCodigo: 'RESULTADO',
  papel: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR,
  rotulo: 'Resultado',
};
const mudancas = [
  [
    'documento',
    async () =>
      publicacao().edicao.aplicar((documento) => ({
        ...documento,
        identificacao: { ...documento.identificacao, nome: 'Alterado' },
      })),
  ],
  [
    'ciclos novos',
    async () => {
      publicacao().ciclos.receber([ciclo]);
      publicacao().ciclos.marcar(ciclo, true);
    },
  ],
  [
    'tipo do ato',
    async () => publicacao().ato.formulario.controls.ato.controls.tipoAtoCodigo.setValue('EDITAL'),
  ],
  [
    'período de inscrição',
    async () =>
      publicacao().ato.formulario.controls.periodoInscricaoInicio.setValue({
        texto: '2027-01-16T10:00',
        incompleta: false,
      }),
  ],
  ['versão base', mudarBase],
] as const;
beforeEach(async () => {
  montarPagina();
  http = TestBed.inject(HttpTestingController);
  fixture = iniciarPagina();
  responderLeitura(http, PROCESSO_ID);
  await atualizar();
  preencher();
});
afterEach(() => http.verify());
async function concluirEnvio(): Promise<void> {
  await atualizar();
  http.expectNone(rota());
  confirmar();
  http.expectOne(rota()).flush(null, { status: 204, statusText: 'No Content' });
  await atualizar();
  responderLeitura(http, PROCESSO_ID);
  await atualizar();
}
describe('validade da análise na página', () => {
  it.each(mudancas)('confere novamente após mudar %s', async (nome, mudar) => {
    await iniciarAnalise();
    await mudar();
    fixture.detectChanges();
    confirmar();
    http.expectNone(rota());
    const nova = http.expectOne(`${rota()}/analise`);
    if (nome === 'versão base') expect(nova.request.headers.get('If-Match')).toBe('"v4"');
    nova.flush({
      partesAlteradas: [{ codigo: 'datas', nome: 'Datas', ponteiro: '/datas' }],
      errors: [],
    });
    await concluirEnvio();
  });
});

describe('tipo do ato na análise', () => {
  it.each(['PORTARIA', ''])('envia apenas tipo conhecido: %s', async (tipo) => {
    publicacao().ato.formulario.controls.ato.controls.tipoAtoCodigo.setValue(tipo);
    const corpo = publicacao().corpoDaAnalise();
    if (!corpo) throw new Error('Corpo ausente');
    const pendente = publicacao().analise.conferir(PROCESSO_ID, corpo, '"v3"');
    const requisicao = http.expectOne(`${rota()}/analise`);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body.ato).toEqual(tipo ? { tipoAtoCodigo: tipo } : undefined);
    requisicao.flush({ partesAlteradas: [], errors: [] });
    await pendente;
  });
});

const periodo = {
  periodoInscricaoInicio: '2027-01-15T13:00:00Z',
  periodoInscricaoFim: '2027-01-20T13:00:00Z',
};
async function analisarPeriodo(): Promise<void> {
  botao()?.click();
  fixture.detectChanges();
  const analise = http.expectOne(`${rota()}/analise`);
  expect(analise.request.body).toMatchObject(periodo);
  analise.flush({
    partesAlteradas: [{ codigo: 'datas', nome: 'Datas', ponteiro: '/datas' }],
    errors: [],
  });
  await atualizar();
}
it('usa o mesmo período na análise e no envio e preserva após 412', async () => {
  expect(tela().querySelector('#retificacao-periodoInscricaoInicio')).not.toBeNull();
  await analisarPeriodo();
  confirmar();
  const envio = http.expectOne(rota());
  expect(envio.request.body).toMatchObject(periodo);
  envio.flush(
    { title: 'Versão alterada', status: 412 },
    { status: 412, statusText: 'Precondition Failed' },
  );
  await atualizar();
  expect(publicacao().ato.formulario.controls.periodoInscricaoInicio.value.texto).toBe(
    '2027-01-15T10:00',
  );
});

function abrirFaseDeInscricao(): void {
  const estado = fixture.debugElement.injector.get(LeituraDaVersaoVigente).estado();
  if (estado.estado !== 'aberta') throw new Error('Processo ausente');
  Object.assign(estado.processo, {
    cronogramaFases: [{ codigo: 'INSCRICAO', tipoFase: { coletaInscricao: true } }],
  });
  publicacao().edicao.aplicar((documento) => ({
    ...documento,
    cronograma: {
      fases: [{ chave: 'fase', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false }],
    },
  }));
  fixture.detectChanges();
}
it('omite o período nos dois envios quando há fase de inscrição', async () => {
  abrirFaseDeInscricao();
  expect(tela().querySelector('#retificacao-periodoInscricaoInicio')).toBeNull();
  await analisarSemPeriodo();
  confirmar();
  const envio = http.expectOne(rota());
  conferirSemPeriodo(envio.request.body);
  envio.flush({ title: 'Versão alterada', status: 412 }, respostaDeVersaoAlterada);
  await atualizar();
});
async function analisarSemPeriodo(): Promise<void> {
  botao()?.click();
  fixture.detectChanges();
  const analise = http.expectOne(`${rota()}/analise`);
  conferirSemPeriodo(analise.request.body);
  analise.flush({
    partesAlteradas: [{ codigo: 'datas', nome: 'Datas', ponteiro: '/datas' }],
    errors: [],
  });
  await atualizar();
}
const respostaDeVersaoAlterada = { status: 412, statusText: 'Precondition Failed' };
function conferirSemPeriodo(corpo: object): void {
  expect(corpo).not.toHaveProperty('periodoInscricaoInicio');
  expect(corpo).not.toHaveProperty('periodoInscricaoFim');
}

const recusaDoPeriodo = {
  field: '/periodoInscricaoInicio',
  code: 'periodo',
  message: 'Período recusado',
};
function conferirRecusaDoPeriodo(): void {
  const campo = tela().querySelector('#retificacao-periodoInscricaoInicio');
  expect(
    tela().querySelector('#retificacao-periodoInscricaoInicio-recusas')?.textContent,
  ).toContain('Período recusado');
  expect(campo?.getAttribute('aria-describedby')).toContain(
    'retificacao-periodoInscricaoInicio-recusas',
  );
  expect(document.activeElement).toBe(campo);
}
const problemaDoPeriodo = {
  type: 'about:blank',
  traceId: '',
  code: 'recusa',
  title: 'Confira',
  status: 422,
  errors: [recusaDoPeriodo],
};
const respostaDeRecusa = {
  status: 422,
  statusText: 'Unprocessable Entity',
  headers: { 'Content-Type': 'application/problem+json' },
};
function recusar(requisicao: import('@angular/common/http/testing').TestRequest): void {
  requisicao.flush(problemaDoPeriodo, respostaDeRecusa);
}
it('mostra e foca a recusa do período na análise', async () => {
  document.body.appendChild(tela());
  botao()?.click();
  fixture.detectChanges();
  recusar(http.expectOne(`${rota()}/analise`));
  await atualizar();
  conferirRecusaDoPeriodo();
  tela().remove();
});
it('mostra e foca a recusa do período no envio', async () => {
  document.body.appendChild(tela());
  await analisarPeriodo();
  confirmar();
  recusar(http.expectOne(rota()));
  await atualizar();
  conferirRecusaDoPeriodo();
  tela().remove();
});

async function analisarSemAlteracoes(): Promise<void> {
  botao()?.click();
  fixture.detectChanges();
  http.expectOne(`${rota()}/analise`).flush({ partesAlteradas: [], errors: [] });
  await atualizar();
}
function alterarDocumento(): void {
  publicacao().edicao.aplicar((documento) => ({
    ...documento,
    identificacao: { ...documento.identificacao, nome: 'Alterado' },
  }));
  fixture.detectChanges();
}
it('esconde o aviso de análise sem alterações ao editar o documento', async () => {
  await analisarSemAlteracoes();
  expect(tela().textContent).toContain('Não há alteração para enviar');
  alterarDocumento();
  expect(tela().textContent).not.toContain('Não há alteração para enviar');
});
function responderVersaoAlterada(): void {
  http
    .expectOne(`${rota()}/analise`)
    .flush(
      { title: 'Versão alterada', status: 412 },
      { status: 412, statusText: 'Precondition Failed' },
    );
}

it('esconde o aviso de versão antiga após carregar a versão atual', async () => {
  botao()?.click();
  fixture.detectChanges();
  responderVersaoAlterada();
  await atualizar();
  expect(tela().textContent).toContain('A versão mudou. Carregue a versão atual para continuar.');
  await mudarBase();
  expect(tela().textContent).not.toContain(
    'A versão mudou. Carregue a versão atual para continuar.',
  );
});

it('esconde as partes da análise anterior ao editar o documento', async () => {
  await iniciarAnalise();
  const dialogo = tela().querySelector('sel-confirmacao-da-retificacao');
  expect(dialogo?.textContent).toContain('Datas');
  alterarDocumento();
  expect(dialogo?.textContent).not.toContain('Datas');
});

it('retira recusas da análise anterior dos campos e do resumo após editar e analisar de novo', async () => {
  botao()?.click();
  fixture.detectChanges();
  http.expectOne(`${rota()}/analise`).flush({ partesAlteradas: [], errors: [recusaDoPeriodo] });
  await atualizar();
  expect(tela().textContent).toContain('Período recusado');
  alterarDocumento();
  expect(tela().textContent).not.toContain('Período recusado');
  await iniciarAnalise();
  expect(tela().textContent).not.toContain('Período recusado');
});

const codigoDoFormulario =
  'uniplus.selecao.formulario_processo.chamadas_sem_formulario_obrigatorio';
const cabecalhoDoProblema = {
  type: 'https://exemplo.org/erros/uniplus.selecao.validacao',
  code: 'uniplus.selecao.validacao',
  title: 'Confira os dados',
  status: 422,
  traceId: '',
};
function problemaDoFormulario(identificador: string) {
  const recusa = {
    field: '/cronograma/fases/0',
    code: codigoDoFormulario,
    message: 'Formulário recusado',
    identificadores: [{ lista: 'fases', identificador }],
  };
  return { ...cabecalhoDoProblema, errors: [recusa] };
}
function mostrarRecusaDeFormulario(identificador: string): void {
  abrirFaseDeInscricao();
  const pedido = publicacao().pedido();
  if (!pedido) throw new Error('Pedido ausente');
  publicacao().envio.recusarConferencia(problemaDoFormulario(identificador), pedido);
  fixture.detectChanges();
}
it('preserva código e endereço na fase e no resumo', () => {
  mostrarRecusaDeFormulario('INSCRICAO');
  const fase = tela().querySelector('#retificacao-parte-fase');
  const resumo = tela().querySelector('#resumo-da-falha');
  for (const regiao of [fase, resumo]) {
    expect(regiao?.textContent).toContain(codigoDoFormulario);
    expect(
      regiao?.querySelector('a[href="https://exemplo.org/erros/' + codigoDoFormulario + '"]'),
    ).not.toBeNull();
  }
});
it('mantém a recusa na lista de fases e no resumo se a fase não existe', () => {
  mostrarRecusaDeFormulario('OUTRA');
  const datas = tela().querySelector('#retificacao-datas-titulo')?.parentElement;
  expect(datas?.textContent).toContain('Formulário recusado');
  expect(tela().querySelector('#resumo-da-falha')?.textContent).toContain('Formulário recusado');
});
