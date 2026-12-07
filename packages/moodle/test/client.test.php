<?php

// Run: php test/client.test.php (no Moodle needed; the HTTP call is a stub, core_text is stood in for).

namespace {
    if (!class_exists('core_text')) {
        class core_text {
            public static function strlen(string $s): int { return mb_strlen($s); }
        }
    }
}

namespace {
    $plugin = __DIR__ . '/../aidetector';
    require $plugin . '/classes/client.php';

    use tiny_aidetector\client;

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

    [$error, $data] = (new client('k123', $stub(200, $ok)))->check("  Hello\nworld  ");
    $check('success', [$error, $data['verdict']], [0, 'UNSURE']);
    $check('url', $calls[0][0], 'https://api.assetfeed.com/api/v1/ai-detector/checks');
    $check('key header', $calls[0][1]['X-Api-Token'], 'k123');
    $check('own user agent', $calls[0][1]['User-Agent'], 'AI-Detector-by-AssetFeed-Moodle/0.1.0');
    $check('body is the trimmed text', json_decode($calls[0][2], true), ['text' => "Hello\nworld"]);

    $calls = [];
    [$error, $data] = (new client('k', $stub(200, $ok)))->check('   ');
    $check('empty text: too_short, no request', [$error, $data['status'], count($calls)], [0, 'too_short', 0]);
    $check('no key', (new client('', $stub(200, $ok)))->check('some text')[0], 400);
    $check('too long', (new client('k', $stub(200, $ok)))->check(str_repeat('a', client::MAX_CHARS + 1))[0], 413);
    $check('bad endpoint is refused before any request', [(new client('k', $stub(200, $ok), 'http://example.com/x'))->check('some text')[0], count($calls)], [400, 0]);

    foreach ([[401, 502], [402, 402], [429, 429], [503, 503], [500, 502], [0, 502]] as [$upstream, $expected]) {
        [$error, $data] = (new client('k', $stub($upstream, '{"message":"secret-header-text"}')))->check('some text');
        $check("upstream $upstream -> $expected, fixed message", [$error, str_contains($data['message'], 'secret')], [$expected, false]);
    }
    $check('422 is too_short', (new client('k', $stub(422, '{}')))->check('some text')[1]['status'], 'too_short');
    $check('answer without a status is a bad gateway', (new client('k', $stub(200, '{"success":true,"data":{}}')))->check('some text')[0], 502);

    foreach (['https://x.example/a' => true, 'http://127.0.0.1:8814/a' => true, 'http://localhost/a' => true, 'http://[::1]:1/a' => true, 'http://x.example/a' => false, 'ftp://localhost/a' => false, 'nonsense' => false] as $url => $allowed) {
        $check("endpoint $url", client::endpoint_allowed($url), $allowed);
    }

    // Rate limit: 10 checks a minute per user, through the cache.
    $cache = new class {
        public array $d = [];
        public function get($k) { return $this->d[$k] ?? false; }
        public function set($k, $v) { $this->d[$k] = $v; }
    };
    $res = [];
    for ($i = 0; $i < 11; $i++) {
        $res[] = client::throttled($cache, 5, 1000);
    }
    $check('throttle: 10 pass, the 11th is limited', [count(array_filter($res)), $res[10]], [1, true]);
    $check('throttle: other user and a later minute are free', [client::throttled($cache, 6, 1000), client::throttled($cache, 5, 1061)], [false, false]);
    $check('external: throttle runs before the client call', strpos(file_get_contents($plugin . '/classes/external/check_text.php'), 'throttled(') < strpos(file_get_contents($plugin . '/classes/external/check_text.php'), 'new client('), true);
    $caches = file_get_contents($plugin . '/db/caches.php');
    $check('cache definition: application mode, simplekeys, ttl 60, lang string', [str_contains($caches, 'MODE_APPLICATION'), str_contains($caches, "'simplekeys' => true"), str_contains($caches, "'ttl' => 60"), str_contains(file_get_contents($plugin . '/lang/en/tiny_aidetector.php'), 'cachedef_throttle')], [true, true, true, true]);

    // The files Moodle reads.
    $services = file_get_contents($plugin . '/db/services.php');
    $check('service is ajax and needs login', [str_contains($services, "'ajax' => true"), str_contains($services, "'loginrequired' => true")], [true, true]);
    $access = file_get_contents($plugin . '/db/access.php');
    $check('capability for teachers and managers only', [str_contains($access, 'editingteacher'), str_contains($access, 'manager'), str_contains($access, "'user'")], [true, true, false]);
    $check('key is a password setting', str_contains(file_get_contents($plugin . '/settings.php'), 'admin_setting_configpasswordunmask'), true);
    $external = file_get_contents($plugin . '/classes/external/check_text.php');
    $check('external checks context and capability', [str_contains($external, 'validate_context'), str_contains($external, "require_capability('tiny/aidetector:use'")], [true, true]);
    $check('curl does not follow redirects', str_contains(file_get_contents($plugin . '/classes/client.php'), 'CURLOPT_FOLLOWLOCATION => false'), true);
    $js = file_get_contents($plugin . '/amd/build/plugin.min.js');
    $check('the browser module does not read the key setting', [str_contains($js, 'apikey'), str_contains($js, 'tiny_aidetector", "apikey')], [false, false]);

    exit($failed ? 1 : 0);
}
