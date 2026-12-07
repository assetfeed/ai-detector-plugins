<?php

namespace AssetFeed\Plugin\System\AssetFeedAiDetector;

/**
 * One request to the AssetFeed AI detector per check. The text is sent and forgotten: nothing is stored here.
 *
 * The HTTP call is passed in as a callable, so the plugin uses Joomla's HTTP client and the tests use a stub.
 */
final class AiDetectorClient
{
    public const ENDPOINT = 'https://api.assetfeed.com/api/v1/ai-detector/checks';

    /** The longest text one check may carry, in characters (the same cap as the other AssetFeed editor plugins). */
    public const MAX_CHARS = 200000;

    /** Joomla's default User-Agent names the Joomla version; ours names only the plugin, never the site. */
    public const USER_AGENT = 'AI-Detector-by-AssetFeed-Joomla/0.1.1';

    /**
     * @param callable(string, array<string,string>, string): array{0:int,1:string} $send  (url, headers, JSON body) => [HTTP status, body]; status 0 when the API was not reached
     */
    public function __construct(
        private string $key,
        private $send,
        private string $endpoint = self::ENDPOINT,
    ) {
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

        if (!self::isAllowedEndpoint($this->endpoint)) {
            return $this->failure(400, 'The endpoint in the plugin settings must use https (plain http only for localhost).');
        }

        if ($this->key === '') {
            return $this->failure(400, 'Enter the AssetFeed API key in the settings of the AI detector plugin.');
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
            $status === 429 => $this->failure(429, 'Too many checks at once. Try again in a minute.'),
            $status === 503 => $this->failure(503, 'The detector is busy, try again in a minute.'),
            default => $this->failure(502, 'Could not reach the AI detector.'),
        };
    }

    /** https anywhere; plain http only for a local test server, so the key never travels in clear text over a network. */
    public static function isAllowedEndpoint(string $url): bool
    {
        $parts = parse_url($url);

        if (!is_array($parts) || !isset($parts['scheme'], $parts['host']) || isset($parts['user']) || isset($parts['pass'])) {
            return false;
        }

        $scheme = strtolower($parts['scheme']);
        $host   = strtolower(trim($parts['host'], '[]'));

        return $scheme === 'https' || ($scheme === 'http' && \in_array($host, ['localhost', '127.0.0.1', '::1'], true));
    }

    private function failure(int $status, string $message): array
    {
        return [$status, ['success' => false, 'error' => ['message' => $message]]];
    }
}
