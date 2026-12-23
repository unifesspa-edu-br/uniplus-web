import { HttpContext } from '@angular/common/http';
import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { processosSeletivosRequest } from './processos-seletivos.request';

describe('processosSeletivosRequest', () => {
  it('pede a listagem pelo limite e, com cursor, só pelo cursor', () => {
    const primeira = processosSeletivosRequest('http://api', { limit: 50 });
    const seguinte = processosSeletivosRequest('http://api', { cursor: 'abc' });

    expect(primeira.url).toBe('http://api/api/selecao/processos-seletivos');
    expect((primeira.context as HttpContext).get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'processo-seletivo',
      version: 1,
    });
    expect(String(primeira.params)).toBe('limit=50');
    expect(String(seguinte.params)).toBe('cursor=abc&direction=next');
  });
});
