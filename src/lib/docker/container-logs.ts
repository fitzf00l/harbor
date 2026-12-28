export function decodeDockerLogs(raw: Buffer): string {
  if (raw.length === 0) return '';
  if (!isMultiplexedDockerStream(raw)) {
    return raw.toString('utf8');
  }

  const chunks: Buffer[] = [];
  let offset = 0;
  while (offset + 8 <= raw.length) {
    const size = raw.readUInt32BE(offset + 4);
    offset += 8;
    if (offset + size > raw.length) {
      chunks.push(raw.subarray(offset));
      break;
    }
    chunks.push(raw.subarray(offset, offset + size));
    offset += size;
  }
  return Buffer.concat(chunks).toString('utf8');
}

function isMultiplexedDockerStream(raw: Buffer): boolean {
  if (raw.length < 8) return false;
  const streamType = raw[0];
  if (streamType !== 0 && streamType !== 1 && streamType !== 2) return false;
  if (raw[1] !== 0 || raw[2] !== 0 || raw[3] !== 0) return false;
  const size = raw.readUInt32BE(4);
  return size <= raw.length - 8;
}
