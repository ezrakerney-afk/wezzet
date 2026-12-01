const seg = (name, items, label) => `<div class="segmented" role="radiogroup" aria-label="${label}">${items.map(([v, l], i) => `<label><input type="radio" name="${name}" value="${v}"${i ? '' : ' checked'}><span>${l}</span></label>`).join('')}</div>`;
const num = (id, label, val, extra = '') => `<div class="field"><label for="${id}">${label}</label><input type="number" id="${id}" value="${val}" ${extra}></div>`;
const sel = (id, label, opts, pick) => `<div class="field"><label for="${id}">${label}</label><select id="${id}">${opts.map(([v, l]) => `<option value="${v}"${v === pick ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`;

export default [
  {
    slug: 'nanoid', cat: 'secure', name: 'Nano ID, UUID v7 and ULID generator', blurb: 'Short IDs, sortable UUIDs and ULIDs.',
    kw: 'nanoid generator nano id uuid v7 generator ulid generator sortable id short unique id custom alphabet random id time ordered uuid',
    title: 'Nano ID, UUID v7 and ULID Generator', desc: 'Generate Nano IDs with any length and alphabet, time-ordered UUID v7, UUID v4 and ULIDs in bulk. Uses your browser\'s secure random numbers.',
    h1: 'Nano ID, UUID v7 and ULID generator', lede: 'Make short URL-safe IDs, database-friendly sortable IDs or classic random UUIDs, up to 1,000 at a time.',
    aliases: ['/nanoid-generator', '/uuid-v7', '/ulid', '/ulid-generator', '/uuid7'], js: 'id-tools', tool: 'ids', v: 1,
    ui: `<div class="dv-bar">${seg('mode', [['nanoid', 'Nano ID'], ['uuid7', 'UUID v7'], ['ulid', 'ULID'], ['uuid4', 'UUID v4']], 'ID type')}</div>
<div class="dv-grid" style="margin-top:12px">${num('count', 'How many', 10, 'min="1" max="1000"')}<div class="field"><label for="prefix">Prefix (optional)</label><input type="text" id="prefix" placeholder="usr_" spellcheck="false"></div></div>
<div id="nanoopts" class="dv-grid">${num('len', 'Length', 21, 'min="2" max="256"')}${sel('alpha', 'Alphabet', [['nanoid', 'URL-safe (A-Z a-z 0-9 _ -)'], ['alnum', 'Letters and digits'], ['lower', 'Lowercase and digits'], ['hex', 'Hex'], ['numbers', 'Digits only'], ['nolook', 'No look-alikes'], ['custom', 'Custom']], 'nanoid')}<div class="field" id="customwrap" hidden><label for="custom">Your alphabet</label><input type="text" id="custom" value="0123456789abcdef" spellcheck="false"></div></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="field"><label for="out">IDs</label><textarea id="out" class="big mono" readonly spellcheck="false"></textarea></div>
<div class="btn-row"><button class="btn" type="button" id="again">New batch</button><button class="btn btn-quiet" type="button" id="copy">Copy</button><button class="btn btn-quiet" type="button" id="dl">Download</button></div>`,
    guide: ['Which ID should I use?', `<p><b>UUID v7</b> starts with a millisecond timestamp, so new rows land at the end of a database index instead of all over it. It is a good default for primary keys and fits any UUID column. <b>ULID</b> carries the same idea in 26 Crockford Base32 characters that sort as text.</p>
<p><b>Nano ID</b> is for short public IDs in URLs: 21 URL-safe characters hold about as much randomness as a UUID v4. Shorter lengths are fine when you check for duplicates. <b>UUID v4</b> is fully random and works everywhere.</p>
<h3>How safe is it?</h3>
<p>Every character comes from <code>crypto.getRandomValues</code> with no modulo bias. Time-based IDs reveal when they were made, so use Nano ID or v4 when that matters.</p>`],
    faq: [['How short can a Nano ID be?', 'It depends on how many you make. Around 10 to 12 URL-safe characters is plenty for most apps, as long as you reject duplicates on insert.'], ['Can I read the time back from a UUID v7 or ULID?', 'Yes. The first 48 bits are the Unix time in milliseconds. The <a href="/uuid">UUID tool</a> decodes v7.'], ['Are IDs sent anywhere?', 'No. They are made in your browser.']],
    related: [['/uuid-generator','UUID generator'],['/password','Password generator'],['/sha256-generator','SHA-256 hash generator']],
  },
  {
    slug: 'random-string', cat: 'secure', name: 'Random string generator', blurb: 'Random tokens, hex and Base64 keys.',
    kw: 'random string generator random token generator api key generator random hex string random base64 secret key generator random characters',
    title: 'Random String Generator: Tokens, Hex and Base64 Keys', desc: 'Generate random strings from the characters you choose, or random hex and Base64 tokens for API keys and secrets. Secure randomness, made in your browser.',
    h1: 'Random string generator', lede: 'Pick the characters and length, or switch to hex or Base64 for keys and secrets. Everything uses secure randomness.',
    aliases: ['/random-token', '/api-key-generator', '/random-hex', '/secret-key-generator'], js: 'id-tools', tool: 'random', v: 1,
    ui: `<div class="dv-bar">${seg('mode', [['chars', 'Characters'], ['hex', 'Hex'], ['base64', 'Base64'], ['base64url', 'Base64 URL']], 'Format')}</div>
<div id="charopts" class="dv-bar" style="margin-top:12px"><label class="check"><input type="checkbox" id="lower" checked> a-z</label><label class="check"><input type="checkbox" id="upper" checked> A-Z</label><label class="check"><input type="checkbox" id="digits" checked> 0-9</label><label class="check"><input type="checkbox" id="symbols"> Symbols</label><label class="check"><input type="checkbox" id="similar"> Skip look-alikes</label><input type="text" id="extra" placeholder="Extra characters" style="max-width:180px" spellcheck="false"></div>
<div class="dv-grid" style="margin-top:12px"><div class="field"><label for="len" id="lenlabel">Length</label><input type="number" id="len" value="32" min="1" max="4096"></div>${num('count', 'How many', 5, 'min="1" max="500"')}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="field"><label for="out">Strings</label><textarea id="out" class="big short mono" readonly spellcheck="false"></textarea></div>
<div class="btn-row"><button class="btn" type="button" id="again">New batch</button><button class="btn btn-quiet" type="button" id="copy">Copy</button></div>`,
    guide: ['How long should a token be?', `<p>Strength comes from the number of random bits. 128 bits (32 hex characters, or 22 Base64 characters) is beyond guessing for API keys, session tokens and webhook secrets. For signing keys such as HS256 JWT secrets, use at least 256 bits.</p>
<p>The page shows the bits for your settings. Removing look-alikes like 0/O and 1/l/I makes strings easier to read aloud but slightly weaker per character, so make them a little longer.</p>`],
    faq: [['Is Math.random used?', 'No. It uses crypto.getRandomValues and avoids modulo bias.'], ['What is Base64 URL?', 'Base64 with - and _ instead of + and /, and no padding, so it is safe in URLs and file names.'], ['Is anything saved?', 'No. Strings exist only in this page.']],
    related: [['/password','Password generator'],['/sha256-generator','SHA-256 hash generator']],
  },
  {
    slug: 'totp', cat: 'secure', name: 'TOTP and 2FA code generator', blurb: 'Test authenticator codes and QR setup.',
    kw: 'totp generator 2fa code generator authenticator code test otp generator google authenticator qr code otpauth uri base32 secret one time password',
    title: 'TOTP Generator: Test 2FA Authenticator Codes', desc: 'Generate live 6 or 8 digit TOTP codes from a Base32 secret or otpauth:// link, make new secrets and setup QR codes for authenticator apps. For testing.',
    h1: 'TOTP and 2FA code generator', lede: 'Check that your two-factor login works: paste a secret to see the live code, or make a new secret with a QR code to scan.',
    aliases: ['/2fa', '/otp-generator', '/2fa-code-generator', '/authenticator'], vendor: ['/vendor/qrcode-generator-2.0.4.js'], v: 1,
    ui: `<div class="field"><label for="secret">Secret (Base32) or otpauth:// link</label><input type="text" id="secret" class="mono" spellcheck="false" autocomplete="off"></div>
<div class="dv-grid">${sel('digits', 'Digits', [['6', '6'], ['8', '8']], '6')}${sel('period', 'Period', [['30', '30 seconds'], ['60', '60 seconds']], '30')}${sel('algo', 'Algorithm', [['SHA-1', 'SHA-1 (most apps)'], ['SHA-256', 'SHA-256'], ['SHA-512', 'SHA-512']], 'SHA-1')}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-card" style="text-align:center;padding:18px"><span>Current code</span><b class="dv-big" id="code" style="letter-spacing:.12em;font-size:clamp(2.2rem,8vw,3.4rem);display:block;margin-top:6px">------</b><div style="height:6px;background:var(--line);border-radius:3px;margin:12px 0 8px;overflow:hidden"><div id="bar" style="height:100%;width:0;background:var(--accent)"></div></div><small id="next" class="muted"></small></div>
<div class="btn-row"><button class="btn" type="button" id="copycode">Copy code</button><button class="btn btn-quiet" type="button" id="new">New secret</button></div>
<h2 style="font-size:1.1rem;margin-top:22px">Setup QR code</h2>
<div class="dv-grid"><div class="field"><label for="issuer">Issuer (app name)</label><input type="text" id="issuer" value="My App"></div><div class="field"><label for="label">Account</label><input type="text" id="label" value="test@example.com"></div></div>
<div class="dv-split"><div id="qr" class="dv-canvas" style="display:grid;place-items:center;min-height:200px;background:#fff;border-radius:10px"></div><div class="field"><label for="uri">otpauth:// link</label><textarea id="uri" class="short mono wrap" readonly></textarea><div class="btn-row"><button class="btn btn-quiet" type="button" id="copyuri">Copy link</button></div></div></div>`,
    guide: ['How TOTP works', `<p>The app and the server share a secret. Every 30 seconds both run HMAC over the current time step and cut the result down to 6 digits, so they agree without talking to each other. That is RFC 6238.</p>
<h3>Testing tips</h3>
<p>If codes don't match, first check the clock: a phone or server a minute off gives wrong codes. Most servers accept one step either side. Google Authenticator and many apps ignore SHA-256, SHA-512 and 8 digits, so stick with the defaults for real users.</p>
<p>Use this page for development and testing. Don't paste the secret of an account you care about into any website, including this one.</p>`],
    faq: [['Is the secret sent anywhere?', 'No. Codes and QR codes are made in your browser with Web Crypto.'], ['Why does my code differ from my phone?', 'Usually the clock or the settings. Check the digits, period and algorithm match the link.'], ['Can it do HOTP (counter-based)?', 'No, only time-based codes, which is what nearly every service uses.']],
    related: [['/qr','QR code generator'],['/sha256-generator','SHA-256 hash generator']],
  },
  {
    slug: 'jwt-generator', cat: 'secure', name: 'JWT generator', blurb: 'Sign test JWTs with HS, RS, PS, ES or EdDSA.',
    kw: 'jwt generator create jwt sign jwt online jwt encoder hs256 rs256 es256 eddsa generate json web token test token',
    title: 'JWT Generator: Sign Tokens With HS256, RS256, ES256', desc: 'Create and sign JSON Web Tokens with HMAC, RSA, RSA-PSS, ECDSA or EdDSA. Add common claims in one click, generate test keys. Runs in your browser.',
    h1: 'JWT generator', lede: 'Write the payload, pick an algorithm and get a signed token for testing your API. Need to read one instead? Use the <a href="/jwt-decoder">JWT decoder</a>.',
    aliases: ['/jwt-encoder', '/create-jwt', '/jwt-sign'], js: 'keys', tool: 'jwt', v: 1,
    ui: `<div class="dv-grid">${sel('alg', 'Algorithm', ['HS256', 'HS384', 'HS512', 'RS256', 'RS384', 'RS512', 'PS256', 'PS384', 'ES256', 'ES384', 'EdDSA'].map((a) => [a, a]), 'HS256')}</div>
<div class="field"><label for="payload">Payload (JSON)</label><textarea id="payload" class="big short mono" spellcheck="false"></textarea></div>
<div class="dv-row" style="margin:-4px 0 12px"><button class="btn btn-quiet" type="button" data-claim="iat">+ iat now</button><button class="btn btn-quiet" type="button" data-claim="exp1h">+ exp 1 hour</button><button class="btn btn-quiet" type="button" data-claim="exp1d">+ exp 1 day</button><button class="btn btn-quiet" type="button" data-claim="nbf">+ nbf now</button><button class="btn btn-quiet" type="button" data-claim="jti">+ jti</button></div>
<div id="hmacwrap"><div class="field"><label for="secret">Secret</label><input type="text" id="secret" class="mono" spellcheck="false" autocomplete="off"></div><div class="dv-row" style="margin:-4px 0 12px"><label class="check"><input type="checkbox" id="b64sec"> Secret is Base64</label><button class="btn btn-quiet" type="button" id="gensec">Random secret</button></div></div>
<div id="pkwrap" hidden><div class="field"><label for="pk">Private key (PEM, PKCS#8)</label><textarea id="pk" class="short mono" spellcheck="false"></textarea></div><div class="btn-row" style="margin-top:-4px"><button class="btn btn-quiet" type="button" id="gen">Generate a test key pair</button></div><div class="field" id="pubwrap" hidden><label for="pub">Public key for verifying</label><textarea id="pub" class="short mono" readonly></textarea></div></div>
<details style="margin:6px 0 12px"><summary>Extra header fields</summary><div class="field" style="margin-top:8px"><label for="hdr">Header JSON (alg and typ are added for you)</label><textarea id="hdr" class="short mono" spellcheck="false">{"kid": "test-key-1"}</textarea></div></details>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="field"><label for="out">Token</label><textarea id="out" class="short mono wrap" readonly></textarea></div>
<pre class="dv-out" id="parts" style="white-space:pre-wrap;word-break:break-all"></pre>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy token</button></div>`,
    guide: ['Picking an algorithm', `<p><b>HS256</b> uses one shared secret to sign and verify, so it suits a single service. <b>RS256</b>, <b>ES256</b> and <b>EdDSA</b> sign with a private key and verify with a public one, so other services can check tokens without being able to make them. ES256 and EdDSA tokens are much shorter than RSA ones.</p>
<h3>Claims</h3>
<p><code>exp</code>, <code>iat</code> and <code>nbf</code> are Unix times in seconds. Keep payloads small and never put passwords or private data in them: anyone holding the token can read it.</p>`],
    faq: [['Should I use these tokens in production?', 'Use them for testing. Production keys should live on your server, not in a web page.'], ['Is my key uploaded?', 'No. Signing happens with Web Crypto in your browser.'], ['Why is EdDSA unavailable?', 'Some older browsers lack Ed25519 in Web Crypto. Recent Chrome, Edge, Firefox and Safari have it.']],
    related: [['/jwt-decoder','JWT decoder']],
  },
  {
    slug: 'ssh-key-generator', cat: 'secure', name: 'SSH key generator', blurb: 'Ed25519, RSA and ECDSA key pairs.',
    kw: 'ssh key generator ssh-keygen online ed25519 key generator rsa key pair generator ecdsa public private key pem jwk openssh key fingerprint',
    title: 'SSH Key Generator: Ed25519, RSA and ECDSA Key Pairs', desc: 'Generate SSH key pairs in OpenSSH format, plus PEM and JWK, with the SHA-256 fingerprint. Ed25519, RSA 2048 to 4096 and ECDSA. Made in your browser.',
    h1: 'SSH key generator', lede: 'Make a key pair for a server, a deploy key or testing, in OpenSSH format with PEM and JWK copies. Keys never leave this page.',
    aliases: ['/key-pair-generator', '/ssh-keygen', '/ed25519-key-generator'], js: 'keys', tool: 'ssh', v: 1,
    ui: `<div class="dv-grid">${sel('type', 'Key type', [['ed25519', 'Ed25519 (recommended)'], ['rsa2048', 'RSA 2048'], ['rsa3072', 'RSA 3072'], ['rsa4096', 'RSA 4096'], ['ecdsa256', 'ECDSA P-256'], ['ecdsa384', 'ECDSA P-384']], 'ed25519')}<div class="field"><label for="comment">Comment</label><input type="text" id="comment" value="me@laptop" spellcheck="false"></div></div>
<div class="btn-row"><button class="btn" type="button" id="gen">Generate key pair</button></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div id="res" hidden>
<div class="field"><label for="pub">Public key (paste into authorized_keys or GitHub)</label><textarea id="pub" class="short mono wrap" readonly></textarea></div>
<div class="dv-row" style="margin:-4px 0 12px"><button class="btn btn-quiet" type="button" data-copyfrom="pub">Copy</button><button class="btn btn-quiet" type="button" id="dlpub">Download <span id="fnamepub"></span></button></div>
<p class="muted" style="overflow-wrap:anywhere">Fingerprint: <code id="fp" style="word-break:break-all"></code></p>
<div class="field"><label for="priv">Private key (OpenSSH)</label><textarea id="priv" class="short mono" readonly></textarea></div>
<div class="dv-row" style="margin:-4px 0 12px"><button class="btn btn-quiet" type="button" data-copyfrom="priv">Copy</button><button class="btn btn-quiet" type="button" id="dlpriv">Download <span id="fname"></span></button></div>
<details><summary>PEM and JWK formats</summary>
<div class="field" style="margin-top:8px"><label for="pkcs8">Private key (PKCS#8 PEM)</label><textarea id="pkcs8" class="short mono" readonly></textarea></div><button class="btn btn-quiet" type="button" data-copyfrom="pkcs8">Copy</button>
<div class="field" style="margin-top:12px"><label for="spki">Public key (SPKI PEM)</label><textarea id="spki" class="short mono" readonly></textarea></div><button class="btn btn-quiet" type="button" data-copyfrom="spki">Copy</button>
<div class="field" style="margin-top:12px"><label for="jwk">Public key (JWK)</label><textarea id="jwk" class="short mono" readonly></textarea></div><button class="btn btn-quiet" type="button" data-copyfrom="jwk">Copy</button>
</details></div>`,
    guide: ['Using the keys', `<p>Save the private key as <code>~/.ssh/id_ed25519</code> (or the name shown), then run <code>chmod 600</code> on it. Put the public key in the server's <code>~/.ssh/authorized_keys</code>, or paste it into GitHub under SSH keys.</p>
<h3>Which type?</h3>
<p><b>Ed25519</b> is short, fast and supported by every current SSH server. Choose <b>RSA 3072 or 4096</b> only for old systems that lack it. These keys have no passphrase; add one with <code>ssh-keygen -p -f keyfile</code>.</p>
<p>For keys that guard production servers, generating them locally with <code>ssh-keygen</code> is still the safest habit.</p>`],
    faq: [['Is the private key sent to Wezzet?', 'No. It is generated with Web Crypto in your browser and is gone when you close the page.'], ['Why does RSA 4096 take a moment?', 'Finding large primes takes a second or two.'], ['Can I use these keys for JWTs?', 'Yes. Paste the PKCS#8 PEM into the <a href="/jwt-generator">JWT generator</a>.']],
    related: [['/sha256-generator','SHA-256 hash generator']],
  },
  {
    slug: 'subnet-calculator', cat: 'net', name: 'Subnet calculator', blurb: 'CIDR ranges, masks and subnet splits.',
    kw: 'subnet calculator cidr calculator ip subnet mask network address broadcast usable hosts ipv4 subnetting wildcard mask split subnet',
    title: 'Subnet Calculator: CIDR, Mask, Hosts and Splits', desc: 'Enter an IPv4 address with a CIDR prefix or mask to get the network, broadcast, usable host range, wildcard mask and host count, and split it into smaller subnets.',
    h1: 'Subnet calculator', lede: 'Type an address like <code>192.168.1.40/26</code> or <code>10.0.0.1 255.255.0.0</code>. Everything updates as you type.',
    aliases: ['/cidr-calculator', '/ip-subnet-calculator', '/subnet-mask-calculator'], js: 'net', tool: 'subnet', v: 2,
    ui: `<div class="field"><label for="in">IP address and prefix or mask</label><input type="text" id="in" class="mono" value="192.168.1.40/26" spellcheck="false"></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="cards"></div>
<div class="dv-grid" style="margin-top:16px"><div class="field"><label for="newbits">Split into subnets of</label><select id="newbits"></select></div></div>
<p class="muted" id="splitinfo"></p>
<ul class="dv-list" id="split"></ul>`,
    guide: ['Reading the results', `<p>The prefix says how many leading bits name the network. A /24 leaves 8 bits for hosts: 256 addresses, minus the network and broadcast addresses, gives 254 usable. /31 links and /32 single hosts are special cases and shown as such.</p>
<h3>Wildcard masks</h3>
<p>Cisco ACLs and OSPF use the inverse of the mask, so 255.255.255.192 becomes 0.0.0.63. It is listed with the rest.</p>`],
    faq: [['Does it support IPv6?', 'Use the <a href="/ipv6-calculator">IPv6 calculator</a>.'], ['How do I find a range\'s CIDR blocks?', 'Use <a href="/ip-range-to-cidr">IP range to CIDR</a>.'], ['Is anything sent online?', 'No.']],
    related: [['/dns','DNS lookup']],
  },
  {
    slug: 'ip-range-to-cidr', cat: 'net', name: 'IP range to CIDR', blurb: 'Turn start-end ranges into CIDR blocks.',
    kw: 'ip range to cidr converter start end ip to cidr cidr to ip range list expand cidr firewall allowlist ip range calculator',
    title: 'IP Range to CIDR Converter (and CIDR to Range)', desc: 'Convert IPv4 ranges like 10.0.0.5 - 10.0.1.20 into the smallest list of CIDR blocks, or expand CIDR blocks back into first and last address.',
    h1: 'IP range to CIDR', lede: 'Paste one range or CIDR block per line. Ranges become CIDR blocks for firewalls; blocks become ranges.',
    aliases: ['/cidr-to-ip-range', '/range-to-cidr'], js: 'net', tool: 'range', v: 2,
    io: { modes: [['tocidr', 'Range to CIDR'], ['torange', 'CIDR to range']], opts: '<label class="check"><input type="checkbox" data-opt="merge" checked> Merge overlaps</label>', inLabel: 'Ranges', outLabel: 'Result', ph: '10.0.0.5 - 10.0.1.20' },
    guide: ['Why ranges split into several blocks', `<p>A CIDR block always starts on a boundary that matches its size, so most ranges need a few blocks. 10.0.0.5 to 10.0.1.20 becomes eight blocks of different sizes. Merging combines overlapping and touching lines first, so the list stays as short as possible.</p>`],
    faq: [['What formats can I paste?', 'Ranges with a dash ("a - b" or "a-b"), CIDR blocks, or single addresses.'], ['IPv6?', 'This page handles IPv4. The <a href="/ipv6-calculator">IPv6 calculator</a> shows IPv6 prefixes.'], ['Is my list uploaded?', 'No.']],
    related: [],
  },
  {
    slug: 'ipv6-calculator', cat: 'net', name: 'IPv6 calculator', blurb: 'Expand, compress and inspect IPv6.',
    kw: 'ipv6 calculator ipv6 subnet calculator expand ipv6 address compress ipv6 shorten ipv6 prefix range ipv6 address type reverse dns ip6.arpa',
    title: 'IPv6 Calculator: Expand, Compress and Subnet', desc: 'Expand or compress an IPv6 address, see its prefix range and number of addresses, its type and its ip6.arpa reverse DNS name. Free, in your browser.',
    h1: 'IPv6 calculator', lede: 'Paste an IPv6 address, with or without a prefix like <code>/64</code>, to see its full and short forms, network range and type.',
    aliases: ['/ipv6-subnet-calculator', '/expand-ipv6', '/ipv6-compress'], js: 'net', tool: 'ipv6', v: 1,
    ui: `<div class="field"><label for="in">IPv6 address</label><input type="text" id="in" class="mono" value="2001:db8:85a3::8a2e:370:7334/64" spellcheck="false"></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="cards"></div>`,
    guide: ['Short and long forms', `<p>An IPv6 address is eight groups of four hex digits. The short form drops leading zeros and replaces the longest run of zero groups with <code>::</code>, once. Both forms are the same address. RFC 5952 says to write the short form in lowercase, which is what you get here.</p>
<h3>Common prefixes</h3>
<p>Home and office networks are usually a /64, and an ISP often hands out a /56 or /48. <code>fe80::/10</code> is link-local, <code>fc00::/7</code> is private, and <code>2000::/3</code> is the public internet.</p>`],
    faq: [['Does it check if an address is reachable?', 'No, it only does the math. Try the <a href="/dns">DNS lookup</a> for AAAA records.'], ['Can I paste an address with a zone like %eth0?', 'Yes, the zone is ignored.'], ['Is anything sent online?', 'No.']],
    related: [['/dns','DNS lookup']],
  },
  {
    slug: 'ip-converter', cat: 'net', name: 'IP address converter', blurb: 'IPv4 to decimal, hex, binary and IPv6.',
    kw: 'ip address converter ip to decimal ip to binary ip to hex decimal to ip ipv4 to ipv6 mapped ip to integer long ip address',
    title: 'IP Address Converter: Decimal, Hex, Binary, IPv6', desc: 'Convert an IPv4 address to decimal, hex, binary, octal and IPv4-mapped IPv6, or turn a number or hex value back into an IP address.',
    h1: 'IP address converter', lede: 'Enter an IPv4 address, a whole number like <code>3232235777</code>, or hex like <code>0xC0A80101</code>.',
    aliases: ['/ip-to-decimal', '/ip-to-binary', '/decimal-to-ip'], js: 'net', tool: 'ipconv', v: 2,
    ui: `<div class="field"><label for="in">IP address or number</label><input type="text" id="in" class="mono" value="192.168.1.1" spellcheck="false"></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="cards"></div>`,
    guide: ['Why IPs are stored as numbers', `<p>An IPv4 address is just a 32-bit number written as four bytes. Storing it as an integer makes range checks fast in databases: an address is inside a block if the number is between the first and last address.</p>`],
    faq: [['Is 0xC0A80101 the same as 192.168.1.1?', 'Yes. Each pair of hex digits is one byte.'], ['What is an IPv4-mapped IPv6 address?', 'The form ::ffff:192.168.1.1 lets IPv6 software handle IPv4 connections.'], ['Is anything sent online?', 'No.']],
    related: [['/number','Number base converter']],
  },
  {
    slug: 'chmod-calculator', cat: 'net', name: 'Chmod calculator', blurb: 'Unix permissions in octal and symbolic.',
    kw: 'chmod calculator unix permissions calculator chmod 755 644 777 octal permissions symbolic rwxr-xr-x linux file permissions umask setuid',
    title: 'Chmod Calculator: 755, 644 and rwx Permissions', desc: 'Tick boxes or type 755 or rwxr-xr-x to get Linux file permissions in octal and symbolic form, with the chmod command, special bits and umask.',
    h1: 'Chmod calculator', lede: 'Tick who can read, write and run a file, or type a number or rwx string. The chmod command updates as you go.',
    aliases: ['/chmod', '/unix-permissions', '/file-permissions-calculator'], js: 'net', tool: 'chmod', v: 2,
    ui: `<div class="dv-tablewrap"><table class="dv-table dv-perm"><thead><tr><th></th><th>Read</th><th>Write</th><th>Run</th></tr></thead><tbody>${[['owner', 'Owner'], ['group', 'Group'], ['others', 'Everyone else']].map(([w, l]) => `<tr><th>${l}</th>${['r', 'w', 'x'].map((p) => `<td><input type="checkbox" id="c-${w}-${p}" aria-label="${l} ${p}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
<div class="dv-bar" style="margin-top:10px"><label class="check"><input type="checkbox" id="c-suid"> setuid</label><label class="check"><input type="checkbox" id="c-sgid"> setgid</label><label class="check"><input type="checkbox" id="c-sticky"> sticky</label></div>
<div class="dv-grid" style="margin-top:12px"><div class="field"><label for="oct">Octal</label><input type="text" id="oct" class="mono" value="755" inputmode="numeric"></div><div class="field"><label for="symin">Symbolic</label><input type="text" id="symin" class="mono" spellcheck="false" placeholder="rwxr-xr-x"></div></div>
<div class="dv-row" style="margin:4px 0 14px">${['644', '755', '600', '700', '664', '775', '777', '400'].map((o) => `<button class="btn btn-quiet" type="button" data-oct="${o}">${o}</button>`).join('')}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<p class="dv-out mono" id="sym" style="font-size:1.4rem;margin:0 0 12px"></p>
<div class="field"><label for="cmd">Command</label><pre class="dv-out" id="cmd"></pre></div>
<h2 style="font-size:1.1rem;margin-top:20px">Umask</h2>
<div class="dv-grid"><div class="field"><label for="umask">Umask</label><input type="text" id="umask" class="mono" value="022"></div></div>
<p class="muted" id="umres"></p>`,
    guide: ['The numbers', `<p>Read is 4, write is 2 and run (execute) is 1. Add them for each of owner, group and everyone else: 7 is rwx, 6 is rw-, 5 is r-x and 4 is r--. So 755 means the owner can do anything and others can read and run, the usual setting for folders and scripts. 644 suits normal files.</p>
<h3>Special bits</h3>
<p>An optional first digit sets setuid (4), setgid (2) and sticky (1). Sticky on a shared folder like /tmp stops people deleting each other's files.</p>`],
    faq: [['Is 777 safe?', 'Almost never. It lets anyone on the system change the file. Prefer 755 or 775.'], ['What does umask do?', 'It removes permissions from new files and folders. With 022, new files get 644 and folders 755.'], ['What does x mean on a folder?', 'Permission to enter it and reach the files inside.']],
    related: [['/cron','Cron expression helper'],['/git-commands','Git commands cheat sheet']],
  },
];
