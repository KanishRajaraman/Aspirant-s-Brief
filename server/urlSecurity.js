import dns from 'node:dns/promises';
import net from 'node:net';

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'yclid',
  'mc_cid',
  'mc_eid',
  'ref',
  'ref_src',
  'igshid',
  'si',
  'spm',
]);

export function normalizeUrl(rawUrl) {
  const parsed = new URL(rawUrl.trim());
  parsed.hash = '';
  parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
  for (const key of Array.from(parsed.searchParams.keys())) {
    const lower = key.toLowerCase();
    if (TRACKING_PARAMS.has(lower) || lower.startsWith('utm_')) {
      parsed.searchParams.delete(key);
    }
  }
  parsed.searchParams.sort();
  parsed.pathname = parsed.pathname.replace(/\/+$/, '') || '/';
  return parsed.toString();
}

export function extractDomain(rawUrl) {
  return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
}

function isPrivateIPv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 127) return true; // Loopback 127.0.0.0/8
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 0) return true;
  if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a === 198 && b === 51 && parts[2] === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && parts[2] === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // Multicast & Reserved
  return false;
}

function isPrivateIPv6(ip) {
  const lower = ip.toLowerCase();
  if (lower === '::' || lower === '::1') return true;
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // Unique local
  if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
    return true; // Link-local fe80::/10
  }
  if (lower.startsWith('ff')) return true; // Multicast
  // IPv4-mapped IPv6 ::ffff:a.b.c.d
  const v4Match = lower.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4Match) return isPrivateIPv4(v4Match[1]);
  return false;
}

export function isPrivateIp(ip) {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIPv4(ip);
  if (version === 6) return isPrivateIPv6(ip);
  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
]);

/**
 * Validates that a URL is safe to fetch server-side (SSRF protection).
 * Rejects non-http(s) protocols, embedded credentials, non-standard ports,
 * loopback/private hostnames, and hosts that resolve to private/reserved IPs.
 */
export async function validateSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw Object.assign(new Error('Please enter a valid news article URL.'), { code: 'INVALID_URL' });
  }
  if (rawUrl.length > 2048) {
    throw Object.assign(new Error('URL exceeds maximum allowed length.'), { code: 'INVALID_URL' });
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw Object.assign(new Error('Invalid URL format. Include https:// or http://.'), { code: 'INVALID_URL' });
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw Object.assign(new Error('Only HTTP and HTTPS article URLs are allowed.'), { code: 'INVALID_PROTOCOL' });
  }
  if (parsed.username || parsed.password) {
    throw Object.assign(new Error('URLs containing embedded credentials are not allowed.'), { code: 'INVALID_URL' });
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    throw Object.assign(new Error('Non-standard ports are blocked for security reasons.'), { code: 'BLOCKED_PORT' });
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw Object.assign(new Error('Local or internal hostnames are not permitted.'), { code: 'BLOCKED_HOST' });
  }

  // Direct IP literal check
  const bareHost = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(bareHost)) {
    if (isPrivateIp(bareHost)) {
      throw Object.assign(new Error('Private or reserved IP addresses are blocked.'), { code: 'BLOCKED_IP' });
    }
    return parsed;
  }

  // DNS resolution check against SSRF / DNS rebinding to private networks
  let records;
  try {
    records = await dns.lookup(bareHost, { all: true, verbatim: true });
  } catch {
    throw Object.assign(new Error(`Unable to resolve hostname "${bareHost}". Verify the URL and try again.`), {
      code: 'DNS_LOOKUP_FAILED',
    });
  }

  if (!records || records.length === 0) {
    throw Object.assign(new Error(`No DNS records found for "${bareHost}".`), { code: 'DNS_LOOKUP_FAILED' });
  }

  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw Object.assign(new Error('Target host resolves to a restricted network address.'), {
        code: 'BLOCKED_IP',
      });
    }
  }

  return parsed;
}
