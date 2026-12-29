import { getChannelDisplayName } from '../channel-name';

import type { ChannelInterface } from '@asyncapi/parser';

function createBinding(protocol: string, value: Record<string, string>) {
  return {
    protocol: () => protocol,
    value: () => value,
  };
}

function createPulsarChannel(tenants: string[]): ChannelInterface {
  return {
    address: () => 'orders',
    bindings: () => ({
      all: () => [
        createBinding('pulsar', { persistence: 'persistent', namespace: 'default' }),
      ],
    }),
    servers: () => ({
      all: () => tenants.map(tenant => ({
        bindings: () => ({
          all: () => [createBinding('pulsar', { tenant })],
        }),
      })),
    }),
  } as unknown as ChannelInterface;
}

describe('getChannelDisplayName', () => {
  test('formats a Pulsar channel served by a single server', () => {
    expect(getChannelDisplayName(createPulsarChannel(['acme'])))
      .toEqual('persistent://acme/default/orders');
  });

  test('formats a Pulsar channel when multiple servers share the same tenant', () => {
    expect(getChannelDisplayName(createPulsarChannel(['acme', 'acme'])))
      .toEqual('persistent://acme/default/orders');
  });

  test('falls back to the address when servers declare different tenants', () => {
    expect(getChannelDisplayName(createPulsarChannel(['acme', 'other'])))
      .toEqual('orders');
  });

  test('falls back to the address when no server declares a tenant', () => {
    expect(getChannelDisplayName(createPulsarChannel([])))
      .toEqual('orders');
  });
});
