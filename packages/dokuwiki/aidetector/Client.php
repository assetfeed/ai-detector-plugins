<?php

namespace dokuwiki\plugin\aidetector;

/**
 * One request to the AssetFeed AI detector per check. The text is sent and forgotten: nothing is stored here.
 *
 * The HTTP call is passed in as a callable, so the plugin uses curl and the tests use a stub.
 */
final class Client
{
    public const ENDPOINT = 'https://api.assetfeed.com/api/v1/ai-detector/checks';

    /** The longest text one check may carry, in characters (the same cap as the other AssetFeed editor plugins). */
    public const MAX_CHARS = 200000;

    /** curl's default User-Agent names the PHP library; ours names only the plugin, never the site. */
    public const USER_AGENT = 'AI-Detector-by-AssetFeed-DokuWiki/0.1.0';

    /**
     * @param callable(string, array<string,string>, string): array{0:int,1:string} $send  (url, headers, JSON body) => [HTTP status, body]; status 0 when the API was not reached
     * @param string $endpoint  empty for the AssetFeed API; https only, or http for localhost (tests)
     */
    public function __construct(
        private string $key,
        private $send,
        private string $endpoint = '',
    ) {
        $this->endpoint = trim($this->endpoint) ?: self::ENDPOINT;
    }

    /** https anywhere; plain http only to this machine, so the key never travels in clear text over a network. */
    public static function endpointAllowed(string $url): bool
    {
        $parts = parse_url($url);
        $host = strtolower(trim($parts['host'] ?? '', '[]'));

        if (($parts['scheme'] ?? '') === 'https') {
            return $host !== '';
        }

        return ($parts['scheme'] ?? '') === 'http' && in_array($host, ['localhost', '127.0.0.1', '::1'], true);
    }

    /**
     * @return array{0:int,1:array} The HTTP status to answer the browser with, and a body in the API's shape:
     *                              {success, data} on success, {success: false, error: {message}} otherwise.
     */
    public function check(string $text): array
    {
        $text = trim($text);

        if ($text === '') {
            return [200, ['success' => true, 'data' => ['status' => 'too_short']]];
        }

        if (mb_strlen($text) > self::MAX_CHARS) {
            return $this->failure(413, 'The text is too long to check.');
        }

        if ($this->key === '') {
            return $this->failure(400, 'Enter the AssetFeed API key in the AI Detector settings (Admin, Configuration Settings).');
        }

        if (!self::endpointAllowed($this->endpoint)) {
            return $this->failure(400, 'The endpoint setting must be an https address.');
        }

        [$status, $raw] = ($this->send)(
            $this->endpoint,
            [
                'X-Api-Token'  => $this->key,
                'Content-Type' => 'application/json',
                'Accept'       => 'application/json',
                'User-Agent'   => self::USER_AGENT,
            ],
            json_encode(['text' => $text], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        );

        $body = json_decode($raw, true);
        $data = is_array($body) ? ($body['data'] ?? null) : null;

        if ($status >= 200 && $status < 300 && is_array($body) && ($body['success'] ?? false) === true && is_array($data) && isset($data['status'])) {
            return [200, ['success' => true, 'data' => $data]];
        }

        return match (true) {
            $status === 401 => $this->failure(502, 'AssetFeed rejected the API key.'),
            $status === 402 => $this->failure(402, 'Not enough credits for this check.'),
            $status === 422 => [200, ['success' => true, 'data' => ['status' => 'too_short']]],
            $status === 429 => $this->failure(429, 'Too many checks at once. Try again in a minute.'),
            $status === 503 => $this->failure(503, 'The detector is busy, try again in a minute.'),
            default => $this->failure(502, 'Could not reach the AI detector.'),
        };
    }

    /** The HTTP call with curl: no redirects (a redirect would carry the key), 10 s to connect, 60 s in all. */
    public static function curlSend(string $url, array $headers, string $body): array
    {
        $lines = [];

        foreach ($headers as $name => $value) {
            $lines[] = "$name: $value";
        }

        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => $body,
            CURLOPT_HTTPHEADER     => $lines,
            CURLOPT_USERAGENT      => $headers['User-Agent'] ?? '',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_PROTOCOLS      => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT        => 60,
        ]);
        $raw = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        curl_close($curl);

        return [$status, is_string($raw) ? $raw : ''];
    }

    private function failure(int $status, string $message): array
    {
        return [$status, ['success' => false, 'error' => ['message' => $message]]];
    }
}
