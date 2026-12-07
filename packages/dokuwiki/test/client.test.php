<?php

// Run: php test/client.test.php (no DokuWiki needed; the HTTP call is a stub, the plugin files are checked as files).

$plugin = __DIR__ . '/../aidetector';
require $plugin . '/Client.php';
require $plugin . '/Gate.php';

use dokuwiki\plugin\aidetector\Client;
use dokuwiki\plugin\aidetector\Gate;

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
$client = new Client('k123', $stub(200, $ok));
[$status, $body] = $client->check("  Hello\nworld  ");
$check('success status', $status, 200);
$check('success data passes through', $body['data']['verdict'], 'UNSURE');
$check('url', $calls[0][0], 'https://api.assetfeed.com/api/v1/ai-detector/checks');
$check('key header', $calls[0][1]['X-Api-Token'], 'k123');
$check('own user agent, no site url', $calls[0][1]['User-Agent'], 'AI-Detector-by-AssetFeed-DokuWiki/0.1.0');
$check('only the four known headers are sent', array_keys($calls[0][1]), ['X-Api-Token', 'Content-Type', 'Accept', 'User-Agent']);
$check('body is the trimmed text', json_decode($calls[0][2], true), ['text' => "Hello\nworld"]);

$calls = [];
[$status, $body] = (new Client('k', $stub(200, $ok)))->check('   ');
$check('empty text: too_short without a request', [$status, $body['data']['status'], count($calls)], [200, 'too_short', 0]);

[$status, $body] = (new Client('', $stub(200, $ok)))->check('some text');
$check('no key', [$status, $body['success']], [400, false]);

[$status] = (new Client('k', $stub(200, $ok)))->check(str_repeat('a', Client::MAX_CHARS + 1));
$check('too long', $status, 413);

foreach ([[401, 502], [402, 402], [429, 429], [503, 503], [500, 502], [302, 502], [0, 502]] as [$upstream, $expected]) {
    [$status, $body] = (new Client('k', $stub($upstream, '{"message":"x"}')))->check('some text');
    $check("upstream $upstream -> $expected", [$status, $body['success']], [$expected, false]);
}

[$status] = (new Client('k', $stub(200, '{"success":true,"data":{}}')))->check('some text');
$check('answer without a status is a bad gateway', $status, 502);

// Endpoint: https anywhere, http only on this machine.
$calls = [];
$allowed = ['https://example.com/x', 'http://localhost:8815/c', 'http://127.0.0.1:8815/c', 'http://[::1]:8815/c'];
$denied = ['http://example.com/x', 'ftp://localhost/x', 'https://', 'http://localhost.evil.com/x', 'http://127.0.0.1.evil.com/x', 'javascript:1', ''];
$check('endpoints allowed', array_map([Client::class, 'endpointAllowed'], $allowed), [true, true, true, true]);
$check('endpoints refused', array_map([Client::class, 'endpointAllowed'], $denied), array_fill(0, count($denied), false));
[$status] = (new Client('k', $stub(200, $ok), 'http://example.com/x'))->check('some text');
$check('refused endpoint: nothing sent', [$status, count($calls)], [400, 0]);
(new Client('k', $stub(200, $ok), 'http://127.0.0.1:8815/c'))->check('some text');
$check('local endpoint is used', $calls[0][0], 'http://127.0.0.1:8815/c');

// The real transport: refuses to follow a redirect (a local server answers 302 and the target must never be asked).
$router = sys_get_temp_dir() . '/aid-redirect-' . getmypid() . '.php';
file_put_contents($router, '<?php if ($_SERVER["REQUEST_URI"] === "/hop") { file_put_contents(__DIR__ . "/aid-hop-" . getmypid(), "1"); echo "hop"; return; } header("Location: /hop", true, 302);');
$port = 8899;
$server = proc_open([PHP_BINARY, '-d', 'auto_prepend_file=', '-S', "127.0.0.1:$port", $router], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes);
usleep(600000);
[$status] = Client::curlSend("http://127.0.0.1:$port/start", ['X-Api-Token' => 'k', 'User-Agent' => 'x'], '{}');
$check('curl does not follow a redirect', $status, 302);
proc_terminate($server);
unlink($router);
foreach (glob(sys_get_temp_dir() . '/aid-hop-*') as $f) {
    unlink($f);
    $check('redirect target was never asked', true, false);
}

// The route's gate: nothing reaches the API unless every check passes.
$calls = [];
$c = new Client('k', $stub(200, $ok));
$check('gate: GET', Gate::handle('GET', true, true, true, 'some words', $c)[0], 405);
$check('gate: not logged in', Gate::handle('POST', false, true, true, 'some words', $c)[0], 401);
$check('gate: bad token', Gate::handle('POST', true, false, true, 'some words', $c)[0], 403);
$check('gate: no edit rights', Gate::handle('POST', true, true, false, 'some words', $c)[0], 403);
$check('gate: no text', Gate::handle('POST', true, true, true, null, $c)[0], 400);
$check('gate: text is not a string', Gate::handle('POST', true, true, true, ['a'], $c)[0], 400);
$check('gate: nothing was sent upstream', count($calls), 0);
[$status, $body] = Gate::handle('post', true, true, true, 'some words', $c);
$check('gate: all good', [$status, $body['data']['status'], count($calls)], [200, 'ok', 1]);

$check('gate: group not allowed', Gate::handle('POST', true, true, true, 'some words', $c, false)[0], 403);
$check('gate: limited answers 429', Gate::handle('POST', true, true, true, 'some words', $c, true, fn () => true)[0], 429);
$check('gate: group refusal and limit sent nothing upstream', count($calls), 1);
$file = sys_get_temp_dir() . '/aidetector-test-' . getmypid() . '.json';
$res = [];
for ($i = 0; $i < 11; $i++) {
    $res[] = Gate::throttled($file, 1000);
}
$check('throttle: 10 pass, the 11th is limited', [count(array_filter($res)), $res[10]], [1, true]);
$check('throttle: free again after a minute', Gate::throttled($file, 1061), false);
@unlink($file);
$stub422 = new Client('k', $stub(422, '{"message":"short"}'));
$check('client: upstream 422 is too_short', $stub422->check('some words')[1]['data']['status'] ?? null, 'too_short');

// auth_isMember stub with DokuWiki's meaning: an entry with @ is a group, a bare entry is a user name.
function auth_isMember($memberlist, $user, array $groups)
{
    foreach (explode(',', $memberlist) as $m) {
        $m = trim($m);
        if ($m[0] === '@' ? in_array(substr($m, 1), $groups, true) : $m === $user) {
            return true;
        }
    }

    return false;
}
$check('groups: empty means everyone', Gate::groupOk('', 'bob', []), true);
$check('groups: member passes, with or without @', [Gate::groupOk('editors, @staff', 'bob', ['editors']), Gate::groupOk('@editors', 'bob', ['editors'])], [true, true]);
$check('groups: a user named like a listed group is refused', Gate::groupOk('editors', 'editors', ['user']), false);

// The plugin files: the call name the script posts, the checks in action.php, the password setting, no key in the browser files.
$php = file_get_contents($plugin . '/action.php');
$js = file_get_contents($plugin . '/script.js');
$check('call name is the same in the gate and in the script', [Gate::CALL, str_contains($js, 'plugin_aidetector')], ['plugin_aidetector', true]);
$check('action: security token', str_contains($php, 'checkSecurityToken('), true);
$check('action: edit permission', str_contains($php, 'auth_quickaclcheck($id) >= AUTH_EDIT'), true);
$check('action: groups and throttle', str_contains($php, 'Gate::groupOk(') && str_contains($php, 'Gate::throttled('), true);
$check('action: key from the plugin config', str_contains($php, "getConf('apikey')"), true);
$check('action: only the unknown-call event of this plugin', str_contains($php, 'if ($event->data !== Gate::CALL)'), true);
$check('metadata: apikey is a password setting', (bool) preg_match("/meta\['apikey'\]\s*=\s*\['password'\]/", file_get_contents($plugin . '/conf/metadata.php')), true);
$check('default: no key', (bool) preg_match("/conf\['apikey'\]\s*=\s*''/", file_get_contents($plugin . '/conf/default.php')), true);
$check('info: base is aidetector', (bool) preg_match('/^base\s+aidetector$/m', file_get_contents($plugin . '/plugin.info.txt')), true);
$check('script is the build of this package', str_contains($js, 'dokuwiki-ai-detector'), true);
foreach (['conf/default.php', 'conf/metadata.php', 'lang/en/lang.php', 'lang/en/settings.php', 'style.css', 'icon.svg'] as $file) {
    $check("file $file exists", is_file("$plugin/$file"), true);
}

// Every PHP file of the plugin is syntactically valid.
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($plugin)) as $file) {
    if ($file->getExtension() === 'php') {
        exec('php -d auto_prepend_file= -l ' . escapeshellarg($file->getPathname()) . ' 2>&1', $out, $code);
        $check('lint ' . substr($file->getPathname(), strlen($plugin) + 1), $code, 0);
    }
}

exit($failed ? 1 : 0);
