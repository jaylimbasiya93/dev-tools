export type CurlTarget =
  | 'fetch'
  | 'axios'
  | 'node-undici'
  | 'python-requests'
  | 'python-httpx'
  | 'go'
  | 'kotlin-okhttp'
  | 'swift-urlsession'
  | 'java-httpclient'
  | 'dart-http'
  | 'rust-reqwest'
  | 'csharp'
  | 'php-curl'
  | 'powershell'
  | 'httpie';

export interface ParsedCurl {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: string;
  authBasic?: string;
  warnings: string[];
  error?: string;
}

function tokenizeShell(cmd: string): string[] {
  const normalized = cmd.replace(/\\\r?\n/g, ' ').trim();
  const tokens: string[] = [];
  let cur = '';
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < normalized.length) {
        cur += normalized[++i];
      } else if (ch === quote) {
        quote = null;
      } else {
        cur += ch;
      }
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur) {
        tokens.push(cur);
        cur = '';
      }
    } else if (ch === '\\' && i + 1 < normalized.length) {
      cur += normalized[++i];
    } else {
      cur += ch;
    }
  }
  if (cur) tokens.push(cur);
  return tokens;
}

export function parseCurlCommand(raw: string): ParsedCurl {
  const tokens = tokenizeShell(raw);
  if (tokens.length === 0) return { method: 'GET', url: '', headers: {}, warnings: [] };
  if (tokens[0].toLowerCase() !== 'curl') {
    return { method: 'GET', url: '', headers: {}, warnings: [], error: 'Command must start with "curl".' };
  }

  let method = '';
  let url = '';
  const headers: Record<string, string> = {};
  const dataParts: string[] = [];
  let authBasic: string | undefined;
  const warnings: string[] = [];

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === '-X' || t === '--request') {
      method = (tokens[++i] || 'GET').toUpperCase();
    } else if (t === '-H' || t === '--header') {
      const h = tokens[++i] || '';
      const idx = h.indexOf(':');
      if (idx !== -1) headers[h.slice(0, idx).trim()] = h.slice(idx + 1).trim();
    } else if (t === '-d' || t === '--data' || t === '--data-raw' || t === '--data-binary') {
      dataParts.push(tokens[++i] || '');
    } else if (t === '--data-urlencode') {
      dataParts.push(encodeURI(tokens[++i] || ''));
    } else if (t === '-u' || t === '--user') {
      authBasic = tokens[++i] || '';
    } else if (t === '-b' || t === '--cookie') {
      headers['Cookie'] = tokens[++i] || '';
    } else if (t === '-A' || t === '--user-agent') {
      headers['User-Agent'] = tokens[++i] || '';
    } else if (t === '-F' || t === '--form') {
      warnings.push(`Multipart form flag "${t}" emitted as raw body hint; verify multipart boundaries.`);
      dataParts.push(tokens[++i] || '');
    } else if (t === '--compressed' || t === '-L' || t === '--location' || t === '-s' || t === '--silent') {
      // handled cleanly / implicit
    } else if (t === '-k' || t === '--insecure') {
      warnings.push('Insecure TLS flag (-k) ignored in browser/standard client snippets for safety.');
    } else if (t.startsWith('http://') || t.startsWith('https://')) {
      url = t;
    } else if (!t.startsWith('-') && !url) {
      url = t;
    } else if (t.startsWith('-')) {
      warnings.push(`Unsupported cURL flag "${t}" was skipped.`);
    }
  }

  if (authBasic && !headers['Authorization']) {
    headers['Authorization'] = `Basic ${btoa(authBasic)}`;
  }

  const body = dataParts.length ? dataParts.join('&') : undefined;
  if (!method) method = body ? 'POST' : 'GET';

  if (!url) {
    return { method, url: '', headers, body, authBasic, warnings, error: 'No URL found in cURL command.' };
  }

  return { method, url, headers, body, authBasic, warnings };
}

export function generateCodeFromCurl(parsed: ParsedCurl, target: CurlTarget): string {
  if (parsed.error || !parsed.url) return '';
  const { method, url, headers, body } = parsed;
  const hasHeaders = Object.keys(headers).length > 0;
  const headersJson = JSON.stringify(headers, null, 2);

  switch (target) {
    case 'fetch': {
      const opts: string[] = [`  method: ${JSON.stringify(method)}`];
      if (hasHeaders) opts.push(`  headers: ${headersJson.replace(/\n/g, '\n  ')}`);
      if (body) opts.push(`  body: ${JSON.stringify(body)}`);
      return `const response = await fetch(${JSON.stringify(url)}, {\n${opts.join(',\n')}\n});\nconst data = await response.json();`;
    }
    case 'axios':
      return `import axios from "axios";\n\nconst { data } = await axios({\n  method: ${JSON.stringify(method)},\n  url: ${JSON.stringify(url)},${hasHeaders ? `\n  headers: ${headersJson.replace(/\n/g, '\n  ')},` : ''}${body ? `\n  data: ${JSON.stringify(body)},` : ''}\n});`;
    case 'node-undici':
      return `import { request } from "undici";\n\nconst { statusCode, body: resBody } = await request(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(method)},${hasHeaders ? `\n  headers: ${headersJson.replace(/\n/g, '\n  ')},` : ''}${body ? `\n  body: ${JSON.stringify(body)},` : ''}\n});\nconsole.log(statusCode, await resBody.text());`;
    case 'python-requests':
      return `import requests\n\nresponse = requests.request(\n    ${JSON.stringify(method)},\n    ${JSON.stringify(url)},${hasHeaders ? `\n    headers=${headersJson},` : ''}${body ? `\n    data=${JSON.stringify(body)},` : ''}\n)\nprint(response.status_code, response.text)`;
    case 'python-httpx':
      return `import httpx\n\nwith httpx.Client() as client:\n    response = client.request(\n        ${JSON.stringify(method)},\n        ${JSON.stringify(url)},${hasHeaders ? `\n        headers=${headersJson},` : ''}${body ? `\n        content=${JSON.stringify(body)},` : ''}\n    )\n    print(response.status_code, response.text)`;
    case 'go': {
      const headerLines = Object.entries(headers).map(([k, v]) => `\treq.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`).join('\n');
      return `package main\n\nimport (\n\t"net/http"\n${body ? '\t"strings"\n' : ''})\n\nfunc main() {\n\treq, _ := http.NewRequest(${JSON.stringify(method)}, ${JSON.stringify(url)}, ${body ? `strings.NewReader(${JSON.stringify(body)})` : 'nil'})\n${headerLines}\n\tresp, _ := http.DefaultClient.Do(req)\n\tdefer resp.Body.Close()\n}`;
    }
    case 'kotlin-okhttp': {
      const hLines = Object.entries(headers).map(([k, v]) => `    .addHeader(${JSON.stringify(k)}, ${JSON.stringify(v)})`).join('\n');
      return `val client = OkHttpClient()\nval request = Request.Builder()\n    .url(${JSON.stringify(url)})\n    .method(${JSON.stringify(method)}, ${body ? `${JSON.stringify(body)}.toRequestBody()` : 'null'})\n${hLines}\n    .build()\nval response = client.newCall(request).execute()`;
    }
    case 'swift-urlsession': {
      const hLines = Object.entries(headers).map(([k, v]) => `request.setValue(${JSON.stringify(v)}, forHTTPHeaderField: ${JSON.stringify(k)})`).join('\n');
      return `var request = URLRequest(url: URL(string: ${JSON.stringify(url)})!)\nrequest.httpMethod = ${JSON.stringify(method)}\n${hLines}${body ? `\nrequest.httpBody = ${JSON.stringify(body)}.data(using: .utf8)` : ''}\nlet (data, _) = try await URLSession.shared.data(for: request)`;
    }
    case 'java-httpclient': {
      const hLines = Object.entries(headers).map(([k, v]) => `    .header(${JSON.stringify(k)}, ${JSON.stringify(v)})`).join('\n');
      return `var client = HttpClient.newHttpClient();\nvar request = HttpRequest.newBuilder()\n    .uri(URI.create(${JSON.stringify(url)}))\n    .method(${JSON.stringify(method)}, ${body ? `HttpRequest.BodyPublishers.ofString(${JSON.stringify(body)})` : 'HttpRequest.BodyPublishers.noBody()'})\n${hLines}\n    .build();\nvar response = client.send(request, HttpResponse.BodyHandlers.ofString());`;
    }
    case 'dart-http':
      return `import 'package:http/http.dart' as http;\n\nfinal req = http.Request(${JSON.stringify(method)}, Uri.parse(${JSON.stringify(url)}));\n${Object.entries(headers).map(([k, v]) => `req.headers[${JSON.stringify(k)}] = ${JSON.stringify(v)};`).join('\n')}${body ? `\nreq.body = ${JSON.stringify(body)};` : ''}\nfinal res = await req.send();`;
    case 'rust-reqwest':
      return `let client = reqwest::Client::new();\nlet res = client\n    .request(reqwest::Method::from_bytes(b${JSON.stringify(method)})?, ${JSON.stringify(url)})\n${Object.entries(headers).map(([k, v]) => `    .header(${JSON.stringify(k)}, ${JSON.stringify(v)})`).join('\n')}${body ? `\n    .body(${JSON.stringify(body)})` : ''}\n    .send()\n    .await?;`;
    case 'csharp':
      return `using var client = new HttpClient();\nusing var req = new HttpRequestMessage(new HttpMethod(${JSON.stringify(method)}), ${JSON.stringify(url)});\n${Object.entries(headers).map(([k, v]) => `req.Headers.TryAddWithoutValidation(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('\n')}${body ? `\nreq.Content = new StringContent(${JSON.stringify(body)});` : ''}\nvar res = await client.SendAsync(req);`;
    case 'php-curl':
      return `<?php\n$ch = curl_init(${JSON.stringify(url)});\ncurl_setopt($ch, CURLOPT_CUSTOMREQUEST, ${JSON.stringify(method)});\ncurl_setopt($ch, CURLOPT_RETURNTRANSFER, true);\n${hasHeaders ? `curl_setopt($ch, CURLOPT_HTTPHEADER, [${Object.entries(headers).map(([k, v]) => JSON.stringify(`${k}: ${v}`)).join(', ')}]);\n` : ''}${body ? `curl_setopt($ch, CURLOPT_POSTFIELDS, ${JSON.stringify(body)});\n` : ''}$response = curl_exec($ch);`;
    case 'powershell':
      return `Invoke-RestMethod -Uri ${JSON.stringify(url)} -Method ${method}${hasHeaders ? ` -Headers @{ ${Object.entries(headers).map(([k, v]) => `${JSON.stringify(k)}=${JSON.stringify(v)}`).join('; ')} }` : ''}${body ? ` -Body ${JSON.stringify(body)}` : ''}`;
    case 'httpie':
      return `http ${method} ${JSON.stringify(url)} ${Object.entries(headers).map(([k, v]) => `${JSON.stringify(`${k}:${v}`)}`).join(' ')}${body ? ` --raw ${JSON.stringify(body)}` : ''}`;
  }
}
