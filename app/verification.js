export function fingerprint(sdp) {
  const lines = sdp.split(/\r?\n/).filter(line => line.startsWith('a=fingerprint:'));
  const values = new Set(lines.map(line => {
    const match = /^a=fingerprint:sha-256 ((?:[a-f0-9]{2}:){31}[a-f0-9]{2})$/i.exec(line);
    if (!match) throw Error('Huella DTLS no admitida');
    return match[1].toUpperCase();
  }));
  if (values.size !== 1) throw Error('Huella DTLS ausente o ambigua');
  return [...values][0];
}
export async function sessionCode(offer, answer) {
  const pair = [fingerprint(offer), fingerprint(answer)];
  if (pair[0] === pair[1]) throw Error('Huellas DTLS duplicadas');
  const bytes = new TextEncoder().encode(['RemoteDesk IT SAS v1', ...pair].join('\n'));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest.slice(0, 12), n=>n.toString(16).padStart(2,'0')).join('').toUpperCase().match(/.{4}/g).join(' ');
}
