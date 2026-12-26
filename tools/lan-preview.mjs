import { isIP } from 'node:net';
import { networkInterfaces } from 'node:os';

export function isPrivateIPv4(address) {
  if (typeof address !== 'string') {
    return false;
  }

  if (isIP(address) !== 4) {
    return false;
  }

  const [a, b] = address.split('.').map(Number);

  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

export function getLanPreviewOptions(
  args = [],
  interfaces = networkInterfaces()
) {
  const lan = args.includes('--lan-preview');

  if (!lan) {
    return {
      lan: false,
      host: '127.0.0.1'
    };
  }

  const hostArgs = args.filter(
    arg => arg.startsWith('--host=')
  );

  if (hostArgs.length !== 1) {
    throw new Error(
      'LAN preview requires one --host=<private IPv4>'
    );
  }

  const host = hostArgs[0].slice(7);

  if (!isPrivateIPv4(host)) {
    throw new Error(
      'LAN preview only accepts private IPv4 addresses'
    );
  }

  const assigned = Object.values(interfaces)
    .flat()
    .some(entry =>
      entry &&
      entry.address === host &&
      !entry.internal
    );

  if (!assigned) {
    throw new Error(
      'LAN host is not assigned to this computer'
    );
  }

  return {
    lan: true,
    host
  };
}