<?php

namespace tiny_aidetector;

/**
 * One request to the AssetFeed AI detector per check. The text is sent and forgotten: nothing is stored here.
 * The HTTP call is a callable, so the tests use a stub and the plugin uses curl.
 */
final class client {
    public const ENDPOINT = 'https://api.assetfeed.com/api/v1/ai-detector/checks';

    /** The longest text one check may carry, in characters (the cap of the other AssetFeed editor plugins). */
    public const MAX_CHARS = 200000;

    public const USER_AGENT = 'AI-Detector-by-AssetFeed-Moodle/0.1.0';

    /** @var callable (url, headers, JSON body) => [HTTP status, body]; status 0 when the API was not reached */
    private $send;

    public function __construct(private string $key, ?callable $send = null, private string $endpoint = '') {
        $this->send = $send ?? [self::class, 'curl_send'];
        $this->endpoint = $endpoint === '' ? self::ENDPOINT : $endpoint;
    }

    /** https anywhere, plain http only for the machine itself (tests). */
    public static function endpoint_allowed(string $url): bool {
        $parts = parse_url($url);
        $scheme = $parts['scheme'] ?? '';
        $host = trim($parts['host'] ?? '', '[]');

        return $scheme === 'https' || ($scheme === 'http' && in_array($host, ['localhost', '127.0.0.1', '::1'], true));
    }

    /**
     * @return array{0:int,1:array} 0 and the API's data object on success; otherwise the status to report and a fixed message.
     */
    public function check(string $text): array {
        $text = trim($text);

        if ($text === '') {
            return [0, ['status' => 'too_short']];
        }
        if (\core_text::strlen($text) > self::MAX_CHARS) {
            return [413, ['message' => 'The text is too long to check.']];
        }
        if ($this->key === '') {
            return [400, ['message' => 'The AI detector has no API key yet. Ask a site administrator to set it.']];
        }
        if (!self::endpoint_allowed($this->endpoint)) {
            return [400, ['message' => 'The API endpoint in the plugin settings is not allowed.']];
        }

        [$status, $raw] = ($this->send)(
            $this->endpoint,
            [
                'X-Api-Token' => $this->key,
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
                'User-Agent' => self::USER_AGENT,
            ],
            json_encode(['text' => $text], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        );

        $body = json_decode((string) $raw, true);
        $data = is_array($body) ? ($body['data'] ?? null) : null;

        if ($status >= 200 && $status < 300 && is_array($body) && ($body['success'] ?? false) === true
                && is_array($data) && isset($data['status'])) {
            return [0, $data];
        }

        return match (true) {
            $status === 401 => [502, ['message' => 'AssetFeed rejected the API key.']],
            $status === 402 => [402, ['message' => 'Not enough credits for this check.']],
            $status === 422 => [0, ['status' => 'too_short']],
            $status === 429 => [429, ['message' => 'Too many checks at once. Try again in a minute.']],
            $status === 503 => [503, ['message' => 'The detector is busy, try again in a minute.']],
            default => [502, ['message' => 'Could not reach the AI detector.']],
        };
    }

    /** No redirects: a redirect would carry the key to another host. */
    public static function curl_send(string $url, array $headers, string $body): array {
        $lines = [];
        foreach ($headers as $name => $value) {
            $lines[] = "$name: $value";
        }

        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_HTTPHEADER => $lines,
            CURLOPT_USERAGENT => $headers['User-Agent'] ?? '',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => 60,
        ]);
        $raw = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        curl_close($curl);

        return [$status, is_string($raw) ? $raw : ''];
    }

    /**
     * Counts one check for a user in a cache (get/set, ttl 60 s); true when there were already $limit in the last minute.
     * shortcut: get then set is not atomic, so a burst of parallel requests can slip a few extra checks through.
     *
     * @param object $cache a \cache of the "throttle" definition (or any object with get($key) and set($key, $value))
     */
    public static function throttled(object $cache, int $userid, int $now, int $limit = 10): bool {
        $times = $cache->get($userid);
        $times = array_values(array_filter(is_array($times) ? $times : [], static fn($t) => $now - $t < 60));

        if (count($times) >= $limit) {
            return true;
        }

        $times[] = $now;
        $cache->set($userid, $times);

        return false;
    }
}
