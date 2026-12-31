import assert from 'node:assert/strict'
import { after, before, test, mock } from 'node:test'
import { queryDomainRDAP, isRDAPSupported } from '../src/lib/rdap-client'
import { parseRDAPResponse } from '../src/lib/rdap-parser'

const calls: string[] = []
let responseFor: (url: string) => Response = () => new Response('{}', { status: 500 })
before(() => {
  mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input)
    calls.push(url)
    if (url.includes('data.iana.org')) return Response.json({ services: [[['com'], ['https://registry.example/rdap/']]] })
    return responseFor(url)
  })
})
after(() => mock.restoreAll())

test('unpublished CNNIC/JPRS endpoints are never invented', async () => {
  await assert.rejects(queryDomainRDAP('example.cn'), /No RDAP server/)
  await assert.rejects(queryDomainRDAP('example.jp'), /No RDAP server/)
  assert.equal(isRDAPSupported('cn'), false)
  assert.equal(calls.some(url => url.includes('rdap.cnnic.cn') || url.includes('rdap.nic.ad.jp')), false)
})

test('authoritative RDAP 404 is distinct from an HTML 404', async () => {
  responseFor = () => Response.json({ errorCode: 404, title: 'Not found' }, { status: 404 })
  await assert.rejects(queryDomainRDAP('missing.com'), /RDAP_NOT_FOUND/)
  responseFor = () => new Response('<h1>Not found</h1>', { status: 404 })
  await assert.rejects(queryDomainRDAP('broken-endpoint.com'), /RDAP query failed/)
})

test('invalid, empty, error, and mismatched RDAP payloads are rejected', async () => {
  for (const data of [{}, null, { errorCode: 429 }, { objectClassName: 'domain', ldhName: 'another.com' }]) {
    responseFor = () => Response.json(data)
    await assert.rejects(queryDomainRDAP('invalid.com'), /RDAP query failed/)
  }
})

test('registrar failure retains registry data; source preference has an independent cache', async () => {
  responseFor = url => url.includes('registrar.example')
    ? Response.json({ errorCode: 404 }, { status: 404 })
    : Response.json({ objectClassName: 'domain', ldhName: 'fallback.com', links: [{ rel: 'related', type: 'application/rdap+json', href: 'https://registrar.example/domain/fallback.com' }] })
  assert.equal((await queryDomainRDAP('fallback.com'))?.rdapSource, 'registry')

  responseFor = url => Response.json({ objectClassName: 'domain', ldhName: 'preference.com',
    ...(url.includes('registrar.example') ? {} : { links: [{ rel: 'related', type: 'application/rdap+json', href: 'https://registrar.example/domain/preference.com' }] }) })
  assert.equal((await queryDomainRDAP('preference.com'))?.rdapSource, 'registrar')
  assert.equal((await queryDomainRDAP('preference.com', { preferSource: 'registry' }))?.rdapSource, 'registry')
})

test('registry fallback fills just the missing registrar name and honors fn and org', () => {
  const domain = { objectClassName: 'domain', ldhName: 'example.com' }
  const entity = { objectClassName: 'entity', roles: ['registrar'] }
  const registry = {
    ...domain, ldhName: 'EXAMPLE.COM', status: ['inactive'],
    entities: [{ ...entity, vcardArray: ['vcard', [
      ['fn', {}, 'text', ''], ['org', {}, 'text', 'Registry name'], ['email', {}, 'text', 'registry@example.com'],
    ]] }],
  }
  assert.deepEqual(parseRDAPResponse(domain, registry), { domain_name: 'EXAMPLE.COM', registrar: 'Registry name' })
  for (const [fn, org, expected] of [
    ['Registrar name', 'Registrar org', 'Registrar name'],
    ['', 'Registrar org', 'Registrar org'],
    ['  ', '', 'Registry name'],
  ]) {
    const vcardArray = ['vcard', [['fn', {}, 'text', fn], ['org', {}, 'text', org]]]
    assert.equal(parseRDAPResponse({ ...domain, entities: [{ ...entity, vcardArray }] }, registry).registrar, expected)
  }
})

test('registry fallback rejects conflicting identities and never infers names from links or untrusted metadata', () => {
  const entity = { objectClassName: 'entity', roles: ['registrar'] }
  const domain = { objectClassName: 'domain', ldhName: 'example.com' }
  const registry = {
    ...domain, entities: [{ ...entity, publicIds: [{ type: 'IANA Registrar ID', identifier: '1697' }],
      vcardArray: ['vcard', [['fn', {}, 'text', 'DNSPod, Inc.']]] }],
  }
  const registrar = {
    ...domain, registryRaw: registry, rdapSource: 'registrar',
    entities: [{ ...entity, publicIds: [{ type: 'IANA Registrar ID', id: 1234 }],
      links: [{ rel: 'about', href: 'https://rdap.dnspod.com' }] }],
  }
  const parsed = parseRDAPResponse(registrar, registry)
  assert.equal(parsed.registrar, undefined)
  assert.equal(parsed.registrar_iana_id, '1234')
  assert.equal(parseRDAPResponse({ ...registrar, entities: [] }).registrar, undefined)
  assert.equal(parseRDAPResponse(registrar, domain).registrar, undefined)
  assert.equal(parseRDAPResponse(domain, { ...registry, ldhName: 'other.com' }).registrar, undefined)
})

test('IDN fallback accepts matching Unicode and ASCII domains and ignores malformed vCard data', () => {
  const domain = { objectClassName: 'domain', ldhName: 'xn--fiq228c.com' }
  const registry = (properties: unknown) => ({
    objectClassName: 'domain', unicodeName: '中文.com',
    entities: [{ objectClassName: 'entity', roles: ['registrar'], vcardArray: ['vcard', properties] }],
  })
  assert.equal(parseRDAPResponse(domain, registry(null)).registrar, undefined)
  const properties = [[null, {}, 'text', 'ignored'], ['fn', {}, 'text', 'Example Registrar']]
  assert.equal(parseRDAPResponse(domain, registry(properties)).registrar, 'Example Registrar')
  const malformed = registry(properties)
  Object.assign(malformed.entities[0], { roles: 'registrar' })
  assert.equal(parseRDAPResponse(domain, malformed).registrar, undefined)
})
