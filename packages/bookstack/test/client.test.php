<?php

// Run: php test/client.test.php (no BookStack needed; the HTTP call is a stub).

require __DIR__ . '/../src/AiDetectorClient.php';

use AssetFeed\BookStackAiDetector\AiDetectorClient;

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

$client = new AiDetectorClient('k123', $stub(200, $ok));
[$status, $body] = $client->check("  Hello\nworld  ");
$check('success status', $status, 200);
$check('success data passes through', $body['data']['verdict'], 'UNSURE');
$check('url', $calls[0][0], 'https://api.assetfeed.com/api/v1/ai-detector/checks');
$check('key header', $calls[0][1]['X-Api-Token'], 'k123');
$check('body is the trimmed text', json_decode($calls[0][2], true), ['text' => "Hello\nworld"]);

$calls = [];
[$status, $body] = (new AiDetectorClient('k', $stub(200, $ok)))->check("   ");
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

exit($failed ? 1 : 0);
