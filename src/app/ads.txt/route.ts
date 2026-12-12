// ads.txt for Google AdSense — prerendered to out/ads.txt by the static export.
// The pub ID comes from NEXT_PUBLIC_ADSENSE_CLIENT; empty while unapproved.
export const dynamic = 'force-static';

export function GET() {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? '';
  const pubId = client.replace(/^ca-/, '');
  const body = pubId
    ? `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`
    : '# ads.txt will be generated once NEXT_PUBLIC_ADSENSE_CLIENT is set\n';
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
