import { By } from '@angular/platform-browser';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { preencherOAto, ROTA_DOS_ARQUIVOS, simularOArmazenamento } from './ato-da-chamada.testing';
import {
  CHAMADA,
  PROCESSO_ID,
  ROTA_DAS_CHAMADAS,
  ROTA_DA_VERSAO_PUBLICADA,
  conceder,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { PublicarChamadaPage } from './publicar-chamada.page';

describe('arquivos da chamada', () => {
  let tela: Tela<PublicarChamadaPage>;

  afterEach(() => tela.api.verify());

  async function abrir(): Promise<void> {
    conceder(
      'ingresso:chamadas:publicar',
      'ingresso:chamadas:consultar',
      'selecao:documentos-da-fase:publicar',
      'ingresso:convocacoes:consultar',
      'ingresso:dados-identificadores:consultar',
      'ingresso:dados-sensiveis:consultar',
    );
    simularOArmazenamento();
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    await tela.responder(`${ROTA_DAS_CHAMADAS}/proposta`, {
      numero: 2,
      atoDaClassificacaoId: 'ato',
      versaoConfiguracaoId: 'versao',
      resumoDaProposta: 'resumo-1',
      totalDeConvocados: 30,
      cursos: [],
    });
    const campos = tela.host.querySelectorAll<HTMLInputElement>('input[type=datetime-local]');
    ['2027-01-29T08:00', '2027-02-02T18:00'].forEach((valor, indice) => {
      campos[indice].value = valor;
      campos[indice].dispatchEvent(new Event('input'));
    });
    await tela.propagar();
  }

  async function clicar(texto: string): Promise<void> {
    const botao = [...tela.host.querySelectorAll('button')].find(
      (item) => item.textContent?.trim() === texto,
    );
    if (!botao) throw new Error(`Não há o botão ${texto}`);
    if (botao.type === 'submit') botao.closest('form')?.dispatchEvent(new Event('submit'));
    else botao.click();
    await tela.propagar();
  }

  async function anexar(nome: string, id: string): Promise<void> {
    const upload = tela.fixture.debugElement.queryAll(By.directive(FileUploadComponent))[1];
    (upload.componentInstance as FileUploadComponent).arquivosEscolhidos.emit([
      new File(['pdf'], nome),
    ]);
    await tela.propagar();
    await tela.responder(
      ROTA_DOS_ARQUIVOS,
      {
        documentoAPublicarId: id,
        urlUpload: 'http://armazenamento.local/anexo',
        contentTypeExigido: 'application/pdf',
        expiraEm: '2027-01-29T12:00:00Z',
      },
      201,
    );
    await tela.responder(`${ROTA_DOS_ARQUIVOS}/${id}/confirmacao`, {
      id,
      status: { codigo: 'CONFIRMADO' },
      mensagem: null,
    });
  }

  it('leva o foco ao PDF obrigatório quando ele é o único dado ausente', async () => {
    await abrir();
    for (const [seletor, valor] of [
      ['#ing-ato-data', '2027-01-29'],
      ['#ing-ato-assinante', 'Pessoa teste'],
    ]) {
      const campo = tela.host.querySelector<HTMLInputElement>(seletor);
      if (!campo) throw new Error(`Não há o campo ${seletor}`);
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    }
    await clicar('Publicar chamada');
    const botao = tela.host.querySelector<HTMLElement>('ui-file-upload .uni-uploader__drop');
    expect(document.activeElement).toBe(botao);
    expect(botao?.textContent).toContain('obrigatório');
    expect(botao?.getAttribute('aria-describedby')).toBeTruthy();
  });

  it('mostra a recusa no nome enviado e a retira quando o nome muda', async () => {
    await abrir();
    await preencherOAto(tela);
    await anexar('primeiro.pdf', 'anexo-1');
    await anexar('segundo.pdf', 'anexo-2');
    await clicar('Publicar chamada');
    await clicar('Confirmar a publicação');
    tela.api
      .expectOne((r) => r.url === ROTA_DAS_CHAMADAS && r.method === 'POST')
      .flush(
        {
          type: 'https://erros.uniplus.unifesspa.edu.br/ato_recusado',
          title: 'Recusado',
          status: 422,
          code: 'ato_recusado',
          traceId: 't',
          errors: [
            { field: 'ato.anexos[1].nome', code: 'nome_invalido', message: 'Nome recusado.' },
          ],
        },
        {
          status: 422,
          statusText: 'Recusado',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await tela.propagar();
    const nomes = tela.host.querySelectorAll<HTMLInputElement>('ui-nomes-dos-arquivos input');
    expect(nomes[0].getAttribute('aria-invalid')).toBeNull();
    expect(nomes[1].getAttribute('aria-invalid')).toBe('true');
    expect(nomes[1].closest('li')?.textContent).toContain('Nome recusado.');
    nomes[1].value = 'Nome novo';
    nomes[1].dispatchEvent(new Event('input'));
    await tela.propagar();
    expect(nomes[1].getAttribute('aria-invalid')).toBeNull();
  });

  it('mantém a recusa do nome no mesmo anexo quando a remoção é recusada', async () => {
    await abrir();
    await preencherOAto(tela);
    await anexar('primeiro.pdf', 'anexo-1');
    await anexar('segundo.pdf', 'anexo-2');
    await clicar('Publicar chamada');
    await clicar('Confirmar a publicação');
    tela.api
      .expectOne((r) => r.url === ROTA_DAS_CHAMADAS && r.method === 'POST')
      .flush(
        {
          type: 'https://erros.uniplus.unifesspa.edu.br/ato_recusado',
          title: 'Recusado',
          status: 422,
          code: 'ato_recusado',
          traceId: 't',
          errors: [
            { field: 'ato.anexos[1].nome', code: 'nome_invalido', message: 'Nome recusado.' },
          ],
        },
        {
          status: 422,
          statusText: 'Recusado',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await tela.propagar();
    const botao = tela.host.querySelector<HTMLButtonElement>(
      'button[aria-label="Remover segundo.pdf — Anexos"]',
    );
    if (!botao) throw new Error('Não há o botão de remover o segundo anexo');
    botao.click();
    await tela.propagar();
    tela.api
      .expectOne((r) => r.url === `${ROTA_DOS_ARQUIVOS}/anexo-2` && r.method === 'DELETE')
      .flush({}, { status: 403, statusText: 'Proibido' });
    await tela.propagar();
    const nomes = tela.host.querySelectorAll<HTMLInputElement>('ui-nomes-dos-arquivos input');
    expect(nomes).toHaveLength(2);
    expect(nomes[0].closest('li')?.textContent).not.toContain('Nome recusado.');
    expect(nomes[1].closest('li')?.textContent).toContain('Nome recusado.');
    expect(nomes[1].getAttribute('aria-invalid')).toBe('true');
  });

  it('permite quebrar nomes longos no resumo dos impedimentos', async () => {
    await abrir();
    await preencherOAto(tela);
    await anexar(`${'a'.repeat(220)}.pdf`, 'anexo-longo');
    await clicar('Publicar chamada');
    const lista = [...tela.host.querySelectorAll('ui-alert ul')].find((item) =>
      item.textContent?.includes('Anexo'),
    );
    expect(lista?.classList.contains('wrap-anywhere')).toBe(true);
  });
});
