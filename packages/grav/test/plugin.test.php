<?php

// Run: php test/plugin.test.php (no Grav needed; the HTTP call is a stub, the plugin file and YAML are checked as files).
// With GRAV_DIR=/path/to/grav the YAML files are also parsed by Grav's own Symfony YAML.

$plugin = __DIR__ . '/../ai-detector';
require $plugin . '/classes/AiDetectorClient.php';
require $plugin . '/classes/Gate.php';

use Grav\Plugin\AiDetector\AiDetectorClient;
use Grav\Plugin\AiDetector\Gate;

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
$check('own user agent, no site url', $calls[0][1]['User-Agent'], 'AI-Detector-by-AssetFeed-Grav/0.1.0');
$check('only the four known headers are sent', array_keys($calls[0][1]), ['X-Api-Token', 'Content-Type', 'Accept', 'User-Agent']);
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

// The route's gate: nothing reaches the API unless every check passes.
$calls = [];
$c = new AiDetectorClient('k', $stub(200, $ok));
$check('gate: GET', Gate::handle('GET', true, true, 'some words', $c)[0], 405);
$check('gate: user cannot edit pages', Gate::handle('POST', false, true, 'some words', $c)[0], 403);
$check('gate: bad admin nonce', Gate::handle('POST', true, false, 'some words', $c)[0], 403);
$check('gate: no text', Gate::handle('POST', true, true, null, $c)[0], 400);
$check('gate: text is not a string', Gate::handle('POST', true, true, ['a'], $c)[0], 400);
$check('gate: nothing was sent upstream', count($calls), 0);
[$status, $body] = Gate::handle('post', true, true, 'some words', $c);
$check('gate: all good', [$status, $body['data']['status'], count($calls)], [200, 'ok', 1]);

// The plugin file: class, events, the task name the script posts, the page-edit permission, the admin nonce action.
$php = file_get_contents($plugin . '/ai-detector.php');
$check('plugin: class name matches the folder', str_contains($php, 'class AiDetectorPlugin extends Plugin') && is_file($plugin . '/ai-detector.php'), true);
$check('plugin: task name is aidetector in the gate and in the script', [Gate::TASK, str_contains(file_get_contents($plugin . '/js/aidetector.js'), 'aidetector')], ['aidetector', true]);
$check('plugin: admin nonce action', str_contains($php, "verifyNonce(\$nonce, 'admin-form')"), true);
$check('plugin: page edit permission', str_contains($php, "authorize(['admin.pages', 'admin.pages.update', 'admin.super'])"), true);
$check('plugin: key read from the plugin config', str_contains($php, "plugins.ai-detector.api_key"), true);
$check('plugin: only in the admin', str_contains($php, 'if (!$this->isAdmin())'), true);
$check('plugin: script is the build of this package', is_file($plugin . '/js/aidetector.js') && str_contains(file_get_contents($plugin . '/js/aidetector.js'), 'grav-ai-detector'), true);

// YAML: parsed with Grav's Symfony YAML when GRAV_DIR is set; otherwise checked as text.
$yamlFiles = ['blueprints.yaml' => null, 'ai-detector.yaml' => null];
$grav = getenv('GRAV_DIR');
$parse = null;

if ($grav && is_file($grav . '/vendor/autoload.php')) {
    require $grav . '/vendor/autoload.php';
    $parse = static fn (string $file) => \Symfony\Component\Yaml\Yaml::parse(file_get_contents($file));
} elseif (function_exists('yaml_parse')) {
    $parse = static fn (string $file) => yaml_parse(file_get_contents($file));
}

foreach ($yamlFiles as $name => $_) {
    $text = file_get_contents("$plugin/$name");
    $check("$name: no tabs", str_contains($text, "\t"), false);
    $yamlFiles[$name] = $parse ? $parse("$plugin/$name") : null;
}

if ($parse) {
    $bp = $yamlFiles['blueprints.yaml'];
    $check('blueprints: slug, type, version', [$bp['slug'], $bp['type'], $bp['version']], ['ai-detector', 'plugin', '0.1.0']);
    $check('blueprints: api_key is a password field', $bp['form']['fields']['api_key']['type'], 'password');
    $check('blueprints: enabled toggle', $bp['form']['fields']['enabled']['type'], 'toggle');
    $check('config: defaults', $yamlFiles['ai-detector.yaml'], ['enabled' => true, 'api_key' => '']);
} else {
    echo "note YAML not parsed (set GRAV_DIR to a Grav folder or install ext-yaml); checked as text only\n";
    $bp = file_get_contents($plugin . '/blueprints.yaml');
    $check('blueprints (text): slug and password field', [str_contains($bp, "slug: ai-detector\n"), (bool) preg_match('/api_key:\n\s+type: password/', $bp)], [true, true]);
    $check('config (text): defaults', file_get_contents($plugin . '/ai-detector.yaml'), "enabled: true\napi_key: ''\n");
}

// Every PHP file of the plugin is syntactically valid.
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($plugin)) as $file) {
    if ($file->getExtension() === 'php') {
        exec('php -l ' . escapeshellarg($file->getPathname()) . ' 2>&1', $out, $code);
        $check('lint ' . substr($file->getPathname(), strlen($plugin) + 1), $code, 0);
    }
}

exit($failed ? 1 : 0);
