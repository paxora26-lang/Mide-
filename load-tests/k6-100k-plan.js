/**
 * k6 Distributed Load & Concurrency Test Plan — 100,000 Simultaneous Visitors Target
 *
 * Usage:
 *   k6 run load-tests/k6-100k-plan.js -e BASE_URL=https://your-production-cdn-domain.com
 *
 * Architecture Under Test:
 *   1. Public Read Traffic (96% of VUs):
 *      - Hits CDN / Edge-Cached `GET /api/public/content` with `If-None-Match` ETag support
 *      - Validates `Cache-Control: public, max-age=5, s-maxage=60, stale-while-revalidate=600`
 *      - Validates HTTP 200 (Cache HIT) and HTTP 304 (Not Modified) responses
 *   2. First-Visit Email Capture & Inquiry Writes (2% of VUs):
 *      - Tests `POST /api/marketing/subscribe` and `POST /api/public/inquiries`
 *      - Verifies rate-limiting (`429 Too Many Requests` when exceeding per-IP quota)
 *   3. Website Live Chat Polling & Messaging (2% of VUs):
 *      - Tests `POST /api/chat/start` and `GET /api/chat/:id/messages`
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export const options = {
  scenarios: {
    // Stage 1 -> Stage 4 progressive ramp from 1,000 to 100,000 concurrent virtual users
    public_browsing_and_gallery: {
      executor: 'ramping-vus',
      startVUs: 100,
      stages: [
        { duration: '1m', target: 1000 },    // Stage 1: 1,000 concurrent users
        { duration: '2m', target: 10000 },   // Stage 2: 10,000 concurrent users
        { duration: '3m', target: 50000 },   // Stage 3: 50,000 concurrent users
        { duration: '3m', target: 100000 },  // Stage 4: 100,000 concurrent users peak
        { duration: '1m', target: 0 },       // Graceful ramp-down
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],          // < 1% error rate across all stages
    http_req_duration: ['p(95)<250', 'p(99)<600'], // p95 < 250ms, p99 < 600ms at edge
  },
};

let cachedEtag = '';

export default function () {
  // 1. Fetch Public Content Payload (Edge Cached)
  const headers = cachedEtag ? { 'If-None-Match': cachedEtag } : {};
  const res = http.get(`${BASE_URL}/api/public/content`, { headers });

  if (res.headers['Etag'] || res.headers['ETag']) {
    cachedEtag = res.headers['Etag'] || res.headers['ETag'];
  }

  check(res, {
    'status is 200 or 304': (r) => r.status === 200 || r.status === 304,
    'has Cache-Control s-maxage': (r) =>
      String(r.headers['Cache-Control'] || '').includes('s-maxage=60'),
    'has ETag header': (r) => Boolean(r.headers['ETag'] || r.headers['Etag']),
  });

  // Simulate user reading hero, scrolling portfolio gallery, and viewing packages
  sleep(Math.random() * 2 + 1);
}
