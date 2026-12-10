# Canonical Domain: chalkpicks.live

## Current source-of-truth

**Active public domain:** `https://chalkpicks.live`  
**Retired domain:** `chalkpicks.pro`  
**Canonical host:** apex `chalkpicks.live`; `www.chalkpicks.live` redirects to the apex.

The application source, `.env.example`, SEO metadata, sitemap, mobile configuration, and canonical-domain tests use `.live`. The retired `.pro` apex and `www` host are now configured in application middleware to permanently redirect (HTTP 308) to the equivalent `.live` URL, preserving path and query string.

## Deployment and external-service checklist

These items require verification in the relevant provider dashboards; repository code alone cannot confirm external DNS, hosting, or account settings.

- [ ] Confirm `chalkpicks.live` and `www.chalkpicks.live` resolve to the active production deployment and have valid TLS certificates.
- [ ] Confirm `chalkpicks.pro` and `www.chalkpicks.pro` remain connected long enough to serve the 308 redirects. Do not remove the retired domain until redirects and backlinks are verified.
- [ ] Confirm production `APP_URL=https://chalkpicks.live`.
- [ ] Confirm Stripe webhook endpoint is `https://chalkpicks.live/api/stripe/webhook`; keep the signing secret synchronized with the active endpoint.
- [ ] Update any external OAuth callback URLs, payment links, email sender/domain authentication, analytics properties, Search Console properties, social profiles, app-store listings, and automation webhooks to `.live` where applicable.
- [ ] Submit `https://chalkpicks.live/sitemap-index.xml` in Google Search Console and verify the sitemap is readable.
- [ ] Verify canonical tags, Open Graph URLs, robots directives, and structured data on representative routes.
- [ ] Verify mobile universal/app links use `chalkpicks.live`.

## Production smoke checks

Run after deployment from a terminal:

```bash
curl -sSI https://chalkpicks.live/
curl -sSI https://www.chalkpicks.live/
curl -sSI https://chalkpicks.pro/picks?league=nfl
curl -sSI https://www.chalkpicks.pro/picks?league=nfl
curl -sS https://chalkpicks.live/health
curl -sSI https://chalkpicks.live/robots.txt
curl -sSI https://chalkpicks.live/sitemap-index.xml
```

Expected behavior:
- `.live` apex serves the application.
- `www.chalkpicks.live` redirects to `https://chalkpicks.live`.
- Both `.pro` hosts return HTTP 308 to the matching `.live` path and query.
- Health returns HTTP 200 with a healthy status.
- Robots and sitemap return HTTP 200 and reference only the canonical `.live` host.

**Important:** Do not change DNS records, Stripe secrets, or production environment variables based solely on this document. Verify the active deployment and provider configuration first.
