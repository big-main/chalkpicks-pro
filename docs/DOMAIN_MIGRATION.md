# Canonical Domain: chalkpicks.live

## Status

| Step                                    | Status            |
| --------------------------------------- | ----------------- |
| Code references use the `.pro` origin   | ✅ Complete       |
| Canonical SEO and sitemap use `.pro`    | ✅ Complete       |
| `www` redirects to the `.pro` apex      | ✅ Code complete  |
| `.pro` domain connected in Manus        | ⏳ Dashboard      |
| DNS and SSL for `.pro`                  | ⏳ Verify pending |
| Stripe webhook uses the `.pro` endpoint | ⏳ Verify pending |

---

## Step 1: Verify the Published Domain

The application uses `chalkpicks.live` as its canonical public origin. The `www` alias redirects to the apex while preserving paths and queries.

---

## Step 2: DNS and SSL

DNS and HTTPS for the `.pro` hosts must be verified in Manus Dashboard. Do not change working records unless the domain provider explicitly requests a DNS validation update.

---

## Step 3: Update Stripe Webhook

1. Go to https://dashboard.stripe.com/webhooks
2. Confirm the webhook endpoint is `https://chalkpicks.live/api/stripe/webhook`.
3. If another endpoint is active, update it or create the `.pro` endpoint.

---

## Step 4: Verify Everything Works

After DNS propagates (5-60 min):

```bash
# Check DNS resolution
dig chalkpicks.live CNAME
dig www.chalkpicks.live CNAME

# Check HTTPS works
curl -sI https://chalkpicks.live | head -5
curl -sI https://www.chalkpicks.live | head -5

# Check health endpoint
curl -s https://chalkpicks.live/health

# Check sitemap accessible
curl -s https://chalkpicks.live/sitemap-index.xml | head -3
```

---

## Canonical-Domain Checklist

- [ ] Submit new sitemap to Google Search Console: `https://chalkpicks.live/sitemap-index.xml`
- [ ] Add chalkpicks.live as a new property in Google Search Console
- [ ] Update Google Analytics property URL
- [ ] Update social media profile links (Twitter, Reddit, Discord)
- [ ] Update Product Hunt listing URL
- [ ] Update directory submissions to new domain
- [ ] Ping IndexNow with new URLs: `scripts/ping-indexnow.sh --sitemap https://chalkpicks.live/sitemap-index.xml`
- [ ] Update Stripe webhook endpoint URL
- [ ] Update n8n webhook URLs if any reference the old domain
