<?php

// Run: php test/plugin.test.php (no Joomla needed; the HTTP call is a stub, the manifest is checked as a file).

$plugin = __DIR__ . '/../plg_system_assetfeedaidetector';
require $plugin . '/src/AiDetectorClient.php';
require $plugin . '/src/Bridge.php';

use AssetFeed\Plugin\System\AssetFeedAiDetector\AiDetectorClient;
use AssetFeed\Plugin\System\AssetFeedAiDetector\Bridge;

$failed = 0;
$check = function (string $name, $actual, $expected) use (&$failed) {
    if ($actual !== $expected) {
        $failed++;
        echo "FAIL $name\n  expected: " . json_encode($expected) . "\n  actual:   " . json_encode($actual) . "\n";
    } else {
        echo "ok   $name\n";
    }
};

$ok = '{"success":true,"data":{"status":"ok","words":60,"ai_fraction":0.5,"verdict":"UNSURE","windows":[]}}';
$calls = [];
$stub = function (int $status, string $body) use (&$calls) {
    return function (string $url, array $headers, string $json) use ($status, $body, &$calls) {
        $calls[] = [$url, $headers, $json];

        return [$status, $body];
    };
};

// The client
$client = new AiDetectorClient('k123', $stub(200, $ok));
[$status, $body] = $client->check("  Hello\nworld  ");
$check('success status', $status, 200);
$check('success data passes through', $body['data']['verdict'], 'UNSURE');
$check('url', $calls[0][0], 'https://api.assetfeed.com/api/v1/ai-detector/checks');
$check('key header', $calls[0][1]['X-Api-Token'], 'k123');
$check('own user agent, no site url', $calls[0][1]['User-Agent'], 'AI-Detector-by-AssetFeed-Joomla/0.1.1');
$check('body is the trimmed text', json_decode($calls[0][2], true), ['text' => "Hello\nworld"]);

$calls = [];
[$status, $body] = (new AiDetectorClient('k', $stub(200, $ok)))->check('   ');
$check('empty text: too_short without a request', [$status, $body['data']['status'], count($calls)], [200, 'too_short', 0]);

[$status, $body] = (new AiDetectorClient('', $stub(200, $ok)))->check('some text');
$check('no key', [$status, $body['success']], [400, false]);

[$status] = (new AiDetectorClient('k', $stub(200, $ok)))->check(str_repeat('a', AiDetectorClient::MAX_CHARS + 1));
$check('too long', $status, 413);

foreach ([[401, 502], [402, 402], [429, 429], [503, 503], [500, 502], [0, 502]] as [$upstream, $expected]) {
    [$status, $body] = (new AiDetectorClient('k', $stub($upstream, '{"message":"x"}')))->check('some text');
    $check("upstream $upstream -> $expected", [$status, $body['success']], [$expected, false]);
}

[$status] = (new AiDetectorClient('k', $stub(200, '{"success":true,"data":{}}')))->check('some text');
$check('answer without a status is a bad gateway', $status, 502);

// A custom endpoint: https anywhere, plain http only for localhost; anything else is refused before a request is made.
foreach (['https://example.com/x' => true, 'http://127.0.0.1:8817/x' => true, 'http://localhost/x' => true, 'http://[::1]:8/x' => true, 'http://example.com/x' => false, 'http://127.0.0.1.evil.com/x' => false, 'https://u:p@example.com/x' => false, 'ftp://localhost/x' => false, 'not a url' => false] as $url => $allowed) {
    $check("endpoint $url", AiDetectorClient::isAllowedEndpoint($url), $allowed);
}
$calls = [];
[$status] = (new AiDetectorClient('k', $stub(200, $ok), 'http://example.com/x'))->check('some text');
$check('refused endpoint: no request, no key sent', [$status, count($calls)], [400, 0]);
[$status] = (new AiDetectorClient('k', $stub(200, $ok), 'http://127.0.0.1:8817/x'))->check('some text');
$check('local endpoint is used', [$status, $calls[0][0]], [200, 'http://127.0.0.1:8817/x']);

// The endpoint's gate: nothing reaches the API unless every check passes.
$calls = [];
$c = new AiDetectorClient('k', $stub(200, $ok));
$json = '{"text":"some words here"}';
$check('gate: limited answers 429 and sends nothing', [Bridge::handle('POST', true, true, $json, $c, fn () => true)[0], count($calls)], [429, 0]);
$t = [];
$res = [];
for ($i = 0; $i < 11; $i++) {
    [$l, $t] = Bridge::throttle($t, 1000);
    $res[] = $l;
}
$check('throttle: 10 pass, the 11th is limited', [count(array_filter($res)), $res[10]], [1, true]);
$check('throttle: free again after a minute, bad store is empty', [Bridge::throttle($t, 1061)[0], Bridge::throttle('x', 5)[0]], [false, false]);
$check('gate: GET', Bridge::handle('GET', true, true, $json, $c)[0], 405);
$check('gate: user cannot edit', Bridge::handle('POST', false, true, $json, $c)[0], 403);
$check('gate: bad token', Bridge::handle('POST', true, false, $json, $c)[0], 403);
$check('gate: not JSON', Bridge::handle('POST', true, true, 'text=abc', $c)[0], 400);
$check('gate: text is not a string', Bridge::handle('POST', true, true, '{"text":["a"]}', $c)[0], 400);
$check('gate: nothing was sent upstream', count($calls), 0);
[$status, $body] = Bridge::handle('post', true, true, $json, $c);
$check('gate: all good', [$status, $body['data']['status'], count($calls)], [200, 'ok', 1]);

// The editor options
$joomla = ['tinyMCE' => ['default' => ['toolbar' => 'jxtdbuttons bold italic', 'plugins' => 'lists', 'external_plugins' => ['x' => '/x.js']], 'text' => ['joomlaMergeDefaults' => true]]];
$out = Bridge::withDetector($joomla, '/media/a.js', '/index.php?x=1');
$check('options: external plugin added, others kept', $out['tinyMCE']['default']['external_plugins'], ['x' => '/x.js', 'aidetector' => '/media/a.js']);
$check('options: endpoint', $out['tinyMCE']['default']['aidetector_endpoint'], '/index.php?x=1');
$check('options: buttons at the end of the toolbar', $out['tinyMCE']['default']['toolbar'], 'jxtdbuttons bold italic | aidetector aidetectormarks');
$check('options: other keys untouched', [$out['tinyMCE']['default']['plugins'], $out['tinyMCE']['text']], ['lists', ['joomlaMergeDefaults' => true]]);
$check('options: no toolbar stays none', array_key_exists('toolbar', Bridge::withDetector(['tinyMCE' => ['default' => []]], 'a', 'b')['tinyMCE']['default']), false);

// The manifest: well-formed, every listed file exists, the key is a password field, the script is the TinyMCE bundle.
$xml = simplexml_load_file($plugin . '/assetfeedaidetector.xml');
$check('manifest parses', $xml !== false, true);
$check('manifest: plugin in group system', [(string) $xml['type'], (string) $xml['group'], (string) $xml['method']], ['plugin', 'system', 'upgrade']);
$check('manifest: namespace', (string) $xml->namespace, 'AssetFeed\Plugin\System\AssetFeedAiDetector');
$check('manifest: api_key is a password field', (string) $xml->xpath('//field[@name="api_key"]')[0]['type'], 'password');
$missing = [];
foreach ($xml->xpath('//files/folder|//media/folder|//languages/language') as $entry) {
    $path = (string) $entry;
    $base = $entry->getName() === 'folder' && $entry->xpath('parent::media') ? $plugin . '/media/' : $plugin . '/';

    if (!file_exists($base . $path)) {
        $missing[] = $path;
    }
}
$check('manifest: every listed file exists', $missing, []);
$check('manifest: provider file is named by the plugin attribute', file_exists($plugin . '/services/provider.php') && (string) $xml->files->folder[0]['plugin'] === 'assetfeedaidetector', true);
$check('media: script is the TinyMCE bundle', file_get_contents($plugin . '/media/js/aidetector.min.js') === file_get_contents(__DIR__ . '/../../tinymce/dist/aidetector.min.js'), true);

foreach (['', '.sys'] as $suffix) {
    $ini = parse_ini_file($plugin . "/language/en-GB/plg_system_assetfeedaidetector$suffix.ini");
    $check("language$suffix.ini parses and has the description", isset($ini['PLG_SYSTEM_ASSETFEEDAIDETECTOR_XML_DESCRIPTION']), true);
}

// Every PHP file of the plugin is syntactically valid.
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($plugin)) as $file) {
    if ($file->getExtension() === 'php') {
        exec('php -l ' . escapeshellarg($file->getPathname()) . ' 2>&1', $out, $code);
        $check('lint ' . substr($file->getPathname(), strlen($plugin) + 1), $code, 0);
    }
}

exit($failed ? 1 : 0);
