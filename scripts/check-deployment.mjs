// Checks configuration without printing credentials or making paid API calls.
const errors = [];
const need = (key) => {
  const value = process.env[key]?.trim();
  if (!value || /your-key|your-token|replace-with|your-db|your-project/.test(value)) errors.push(`${key}: missing or placeholder`);
  return value;
};
need('COINGECKO_API_KEY');
if (!['demo', 'pro'].includes(process.env.COINGECKO_PLAN)) errors.push('COINGECKO_PLAN: expected demo or pro');
const redis = need('KV_REST_API_URL');
need('KV_REST_API_TOKEN');
const cron = need('CRON_SECRET');
if (cron && cron.length < 32) errors.push('CRON_SECRET: use at least 32 random characters');
if (!process.env.NEXT_PUBLIC_SITE_URL && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  process.env.NEXT_PUBLIC_SITE_URL = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
}
const origin = need('NEXT_PUBLIC_SITE_URL');
for (const [name, value] of [['KV_REST_API_URL', redis], ['NEXT_PUBLIC_SITE_URL', origin]]) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.hostname === 'localhost' || url.pathname !== '/' || url.search || url.hash) throw new Error();
  } catch { errors.push(`${name}: expected an HTTPS origin without credentials or a path`); }
}
if (errors.length) {
  console.error('Deployment configuration is incomplete:\n' + errors.map(error => `- ${error}`).join('\n'));
  process.exitCode = 1;
} else if (process.argv.includes('--verify-storage')) {
  const key = `control:preflight:${crypto.randomUUID()}`;
  async function command(args) {
    const response = await fetch(redis, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (data.error) throw new Error();
    return data.result;
  }
  try {
    if (await command(['SET', key, 'ready', 'EX', 30]) !== 'OK') throw new Error();
    if (await command(['GET', key]) !== 'ready') throw new Error();
    await command(['DEL', key]);
    console.log('Deployment configuration and Redis read/write connectivity passed.');
  } catch {
    console.error('Redis read/write verification failed. Check the REST URL, token, and database availability.');
    process.exitCode = 1;
  }
} else console.log('Required deployment variables are present and well formed. Use --verify-storage to verify Redis connectivity.');
