// Mujarib static site builder. Usage: node build.mjs [--base-relative]
// Reads content/fixes/<slug>/{fix.md, video.json, video.mp4, poster.jpg} and writes dist/.
import fs from 'node:fs';
import path from 'node:path';
import {marked} from 'marked';
import YAML from 'yaml';

const root = path.dirname(new URL(import.meta.url).pathname);
const site = JSON.parse(fs.readFileSync(path.join(root, 'site.json'), 'utf8'));
const out = path.join(root, 'dist');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const iso = s => { const m = Math.floor(s / 60), r = Math.round(s % 60); return `PT${m ? m + 'M' : ''}${r}S`; };
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- load content ----------
const fixDir = path.join(root, 'content/fixes');
const fixes = fs.readdirSync(fixDir).filter(d => fs.existsSync(path.join(fixDir, d, 'fix.md'))).map(slug => {
  const dir = path.join(fixDir, slug);
  const raw = fs.readFileSync(path.join(dir, 'fix.md'), 'utf8');
  const [, fm, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta = YAML.parse(fm);
  const video = JSON.parse(fs.readFileSync(path.join(dir, 'video.json'), 'utf8'));
  return {slug, dir, meta, body, video, md: raw};
}).filter(f => f.meta.status !== 'hidden')
  .sort((a, b) => b.video.published.localeCompare(a.video.published));

const topics = [...new Set(fixes.map(f => f.meta.category))].sort();
const topicName = t => t[0].toUpperCase() + t.slice(1);

// ---------- pieces ----------
const wordmark = '<span class="wm" aria-label="mujarib"><span aria-hidden="true">mu<span class="wm-j">j</span>arib</span></span>';

const icons = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h4v15H6zM14 4.5h4v15h-4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4.5v15L9 12z"/><path d="M4 4.5h3.5v15H4z"/></svg>',
  step: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4.5v15l11-7.5z"/><path d="M16.5 4.5h3.5v15h-3.5z"/></svg>',
};

function fixSection(f, base, primary) {
  const v = f.video, u = `${base}${f.slug}/`;
  const H = primary ? 'h1' : 'h2';
  const segs = v.steps.map((s, i) => `<button class="seg" data-i="${i}" style="flex:${(s.end - s.start).toFixed(2)}" aria-label="Play step ${i + 1}"><i></i></button>`).join('');
  const chaps = v.chapters.map(c => `<button class="chip${c.reveal ? ' reveal' : ''}" data-seek="${c.start}">${esc(c.label)}</button>`).join('');
  const stepList = v.steps.map((s, i) => `<li><button class="jump" data-seek="${s.start}"><span class="t">${clock(s.start)}</span> ${esc(s.label)}</button></li>`).join('');
  const transcript = v.steps.map(s => `<p>${esc(s.text)}</p>`).join('');
  return `
<section class="fix" id="${f.slug}" data-slug="${f.slug}" data-url="${u}" data-title="${esc(f.meta.title)}">
 <script type="application/json" class="vdata">${JSON.stringify({duration: v.duration, steps: v.steps.map(({start, end}) => ({start, end})), chapters: v.chapters}).replace(/</g, '\\u003c')}</script>
 <div class="panes">
  <div class="pane watch">
   <div class="top"><a class="brand" href="${base}">${wordmark}<span class="line">${esc(site.line)}</span></a><button class="follow" type="button">Follow</button></div>
   <p class="q">${esc(v.question)}</p>
   <div class="stage">
    <video playsinline preload="${primary ? 'metadata' : 'none'}" poster="${u}poster.jpg" src="${u}video.mp4"></video>
    <button class="cover" aria-label="Play">
     <span class="cover-play">${icons.play}</span>
     <span class="cover-len">${clock(v.duration)} · ${v.steps.length} steps</span>
    </button>
   </div>
   <div class="ctl">
    <div class="segs">${segs}</div>
    <div class="chips">${chaps}<span class="pos">Step 1 of ${v.steps.length}</span></div>
    <div class="row">
     <button class="prev" aria-label="Replay this step, or go back one step">${icons.prev}</button>
     <button class="play" aria-label="Play">${icons.play}${icons.pause}</button>
     <button class="step" aria-label="Play to the next step and pause">${icons.step}<span>Next step</span></button>
     <span class="lockline">Watch it through once to unlock the steps and the full fix.</span>
     <button class="more" type="button">Full fix <span aria-hidden="true">›</span></button>
    </div>
    <div class="hint" hidden><b>Unlocked.</b> Now do it with us: ▶| plays one step, then waits for you. |◀ replays it. <button type="button">Got it</button></div>
   </div>
  </div>
  <article class="pane details">
   <button class="back" type="button"><span aria-hidden="true">‹</span> Video</button>
   <div class="veil"><span class="veil-dot" aria-hidden="true"></span><p><b>The full fix unlocks after your first full watch.</b></p><p class="muted">Steps, sources and what we've seen. It stays unlocked after that.</p><button class="back2" type="button">Watch the video</button></div>
   <div class="body">
   <p class="kicker">${esc(topicName(f.meta.category))} · checked ${esc(f.meta.last_verified)}</p>
   <${H}>${esc(f.meta.title)}</${H}>
   <h2>In the video</h2>
   <ol class="steps">${stepList}</ol>
   ${marked.parse(f.body)}
   <details class="tx"><summary>Transcript</summary>${transcript}</details>
   <div class="follow-box"><p>Get the next fix about <b>${esc(f.meta.category)}</b> by email. No account, no spam.</p><button class="follow" type="button" data-topic="${esc(f.meta.category)}">Follow ${esc(f.meta.category)}</button></div>
   <p class="exp">How we know: ${esc(f.meta.experience)}</p>
   </div>
  </article>
 </div>
</section>`;
}

const endCard = base => `
<section class="end">
 <div class="end-in">
  <p class="brand big">${wordmark}</p>
  <p class="line-big">${esc(site.line)}</p>
  <p class="lead">${esc(site.tagline)}</p>
  <p>Mujarib is Arabic for "one who has tried it". Each fix here started as a real problem we lived through. Short video first, then the full steps and the sources behind them.</p>
  <p>Lived experience is solid, factual ground. We share it in the service of others, because we care. The best of people are those most useful to others.</p>
  <p class="proverb">Ask the experienced, because sharing is half the answer.</p>
  <p class="muted">${esc(site.secondary)}</p>
  <p class="muted">That's every fix so far. New ones arrive about once a week.</p>
  <button class="follow cta" type="button">Follow topics by email</button>
  <p class="muted small"><a href="${base}llms.txt">For AI and search</a> · <a href="${base}feed.xml">RSS</a></p>
 </div>
</section>`;

const followDialog = () => {
  const nl = site.newsletter || {};
  const action = nl.username ? `https://buttondown.com/api/emails/embed-subscribe/${encodeURIComponent(nl.username)}` : '';
  return `
<dialog class="sheet" id="follow">
 <form method="post" ${action ? `action="${action}" target="_blank"` : ''} data-live="${action ? 1 : 0}">
  <h2>Follow topics</h2>
  <p class="sheet-line">Lived experience + you = the fix.</p>
  <p>We'll email you when a new fix comes out in the topics you pick. Nothing else.</p>
  <fieldset>${topics.map(t => `<label><input type="checkbox" name="tag" value="${esc(t)}"> ${esc(topicName(t))}</label>`).join('')}
   <label><input type="checkbox" name="tag" value="all"> Everything</label></fieldset>
  <label class="em">Email<input type="email" name="email" required autocomplete="email" placeholder="you@example.com"></label>
  <input type="hidden" name="embed" value="1">
  <div class="sheet-row"><button type="button" class="ghost" value="cancel" data-close>Not now</button><button type="submit">Follow</button></div>
  <p class="msg" role="status"></p>
 </form>
</dialog>`;
};

function page({title, description, base, body, head = '', canonical, home = false}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta name="theme-color" content="#16181D">
<link rel="icon" href="${base}assets/favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="${base}assets/icon-512.png" sizes="512x512" type="image/png">
<link rel="apple-touch-icon" href="${base}assets/apple-touch-icon.png">
<link rel="preload" href="${base}assets/intertight.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}assets/site.css">
<link rel="alternate" type="application/rss+xml" title="Mujarib" href="${base}feed.xml">
${head}
</head>
<body${home ? ' data-home' : ''}>
${home ? '<h1 class="sr">Mujarib: short videos of fixes we lived through</h1>' : ''}
<main class="feed">${body}</main>
${followDialog()}
<script src="${base}assets/site.js" defer></script>
</body>
</html>`;
}

function jsonLd(f) {
  const u = `${site.url}/${f.slug}/`, v = f.video;
  return {
    '@context': 'https://schema.org', '@type': 'Article', headline: f.meta.title, description: f.meta.summary,
    url: u, dateModified: f.meta.last_verified, datePublished: v.published, inLanguage: 'en',
    publisher: {'@type': 'Organization', name: 'Mujarib', url: site.url},
    video: {
      '@type': 'VideoObject', name: v.question, description: f.meta.summary,
      thumbnailUrl: `${u}poster.jpg`, contentUrl: `${u}video.mp4`, uploadDate: v.published, duration: iso(v.duration),
      transcript: v.steps.map(s => s.text).join(' '),
      hasPart: v.steps.map(s => ({'@type': 'Clip', name: s.label, startOffset: Math.floor(s.start), endOffset: Math.ceil(s.end), url: `${u}#t=${Math.floor(s.start)}`})),
    },
  };
}

// ---------- write ----------
fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(path.join(out, 'assets'), {recursive: true});
for (const a of fs.readdirSync(path.join(root, 'assets'))) fs.copyFileSync(path.join(root, 'assets', a), path.join(out, 'assets', a));

for (const f of fixes) {
  const d = path.join(out, f.slug);
  fs.mkdirSync(d, {recursive: true});
  for (const a of ['video.mp4', 'poster.jpg']) fs.copyFileSync(path.join(f.dir, a), path.join(d, a));
  const others = fixes.filter(o => o !== f).map(o => fixSection(o, '../', false)).join('');
  fs.writeFileSync(path.join(d, 'index.html'), page({
    title: `${f.meta.title} | Mujarib`, description: f.meta.summary, base: '../', canonical: `${site.url}/${f.slug}/`,
    head: `<link rel="alternate" type="text/markdown" href="index.md">
<meta property="og:type" content="video.other"><meta property="og:title" content="${esc(f.video.question)}">
<meta property="og:description" content="${esc(site.tagline)}"><meta property="og:image" content="${site.url}/${f.slug}/poster.jpg">
<meta property="og:video" content="${site.url}/${f.slug}/video.mp4"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(jsonLd(f))}</script>`,
    body: fixSection(f, '../', true) + others + endCard('../'),
  }));
  // Plain Markdown twin for AI agents: the page text plus the transcript.
  fs.writeFileSync(path.join(d, 'index.md'), `${f.md.trim()}\n\n## Video transcript\n\n${f.video.steps.map(s => `- (${clock(s.start)}) ${s.text}`).join('\n')}\n`);
}

fs.writeFileSync(path.join(out, 'index.html'), page({
  title: `Mujarib: ${site.tagline}`, description: site.description, base: './', canonical: `${site.url}/`, home: true,
  head: `<meta property="og:title" content="Mujarib"><meta property="og:description" content="${esc(site.description)}"><meta property="og:image" content="${site.url}/assets/share.png"><meta name="twitter:card" content="summary_large_image">`,
  body: fixes.map((f, i) => fixSection(f, './', false)).join('') + endCard('./'),
}));

fs.writeFileSync(path.join(out, '404.html'), page({title: 'Not found | Mujarib', description: site.description, base: '/', canonical: `${site.url}/`,
  body: `<section class="end"><div class="end-in"><p class="brand big">${wordmark}</p><p class="lead">That page isn't here.</p><p><a href="/">See every fix</a></p></div></section>`}));

fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${site.url}/</loc></url>
${fixes.map(f => `<url><loc>${site.url}/${f.slug}/</loc><lastmod>${f.meta.last_verified}</lastmod></url>`).join('\n')}
</urlset>\n`);
fs.writeFileSync(path.join(out, 'llms.txt'), `# Mujarib\n\n> ${site.description} Every fix has a plain Markdown version with sources and the video transcript.\n\n## Fixes\n\n${fixes.map(f => `- [${f.meta.title}](${site.url}/${f.slug}/index.md): ${f.meta.summary}`).join('\n')}\n`);
fs.writeFileSync(path.join(out, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Mujarib</title><link>${site.url}/</link><description>${esc(site.description)}</description>
${fixes.map(f => `<item><title>${esc(f.video.question)}</title><link>${site.url}/${f.slug}/</link><guid>${site.url}/${f.slug}/</guid><category>${esc(f.meta.category)}</category><pubDate>${new Date(f.video.published + 'T08:00:00Z').toUTCString()}</pubDate><description>${esc(f.meta.title)}</description></item>`).join('\n')}
</channel></rss>\n`);
console.log(`Built ${fixes.length} fix page(s) into dist/`);
