export const docsPage = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>API reference</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;background:#f6f7f9;color:#1c2330}
header{background:#1c2330;color:#fff;padding:20px 28px}
main{max-width:980px;margin:0 auto;padding:20px 28px}
.op{background:#fff;border:1px solid #dde1e7;border-radius:8px;margin:12px 0;padding:14px 16px}
.method{display:inline-block;min-width:64px;text-align:center;font-weight:700;border-radius:4px;padding:3px 6px;color:#fff;margin-right:10px;text-transform:uppercase;font-size:12px}
.get{background:#2f7d4f}.post{background:#2a62c9}.put,.patch{background:#b0741b}.delete{background:#b53a3a}
code{font-family:ui-monospace,monospace}
pre{background:#f0f2f5;padding:10px;border-radius:6px;overflow:auto;font-size:12px}
.tag{margin-top:28px;border-bottom:2px solid #dde1e7;padding-bottom:4px}
small{color:#5c6675}
</style>
</head>
<body>
<header><h1 id="title">API reference</h1><small id="meta" style="color:#c5cbd6"></small></header>
<main id="root">Loading the OpenAPI document</main>
<script>
(async function () {
  const root = document.getElementById('root')
  const text = (value) => String(value ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
  try {
    const doc = await (await fetch('./openapi.json')).json()
    document.getElementById('title').textContent = doc.info.title
    document.getElementById('meta').textContent = 'Version ' + doc.info.version + ' · OpenAPI ' + doc.openapi
    const groups = {}
    for (const [path, item] of Object.entries(doc.paths || {})) {
      for (const [method, op] of Object.entries(item)) {
        const tag = (op.tags && op.tags[0]) || 'default'
        ;(groups[tag] = groups[tag] || []).push({ path, method, op })
      }
    }
    root.innerHTML = Object.keys(groups).sort().map((tag) => '<h2 class="tag">' + text(tag) + '</h2>' + groups[tag].map(({ path, method, op }) => {
      const params = (op.parameters || []).map((p) => '<li><code>' + text(p.name) + '</code> in ' + text(p.in) + (p.required ? ' (required)' : '') + '</li>').join('')
      const responses = Object.entries(op.responses || {}).map(([code, r]) => '<li><code>' + text(code) + '</code> ' + text(r.description) + '</li>').join('')
      const body = op.requestBody ? '<pre>' + text(JSON.stringify(op.requestBody.content, null, 2)) + '</pre>' : ''
      return '<div class="op"><span class="method ' + text(method) + '">' + text(method) + '</span><code>' + text(path) + '</code><p>' + text(op.summary) + '</p>' + (op.security ? '<small>Requires an authenticated session</small>' : '<small>Public</small>') + (params ? '<h4>Parameters</h4><ul>' + params + '</ul>' : '') + (body ? '<h4>Request body</h4>' + body : '') + '<h4>Responses</h4><ul>' + responses + '</ul></div>'
    }).join('')).join('')
  } catch (error) {
    root.textContent = 'The OpenAPI document could not be loaded.'
  }
})()
</script>
</body>
</html>`
