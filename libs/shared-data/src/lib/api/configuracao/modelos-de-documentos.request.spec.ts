import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { modelosDeDocumentosRequest } from './modelos-de-documentos.request';

it('solicita a lista pública com o tipo de mídia da API', () => {
  const pedido = modelosDeDocumentosRequest('https://api.exemplo');
  expect(pedido.url).toBe('https://api.exemplo/api/configuracao/modelos-documento');
  expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
    resource: 'modelo-documento',
    version: 1,
  });
});
