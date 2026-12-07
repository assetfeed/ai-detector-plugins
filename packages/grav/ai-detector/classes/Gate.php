<?php

namespace Grav\Plugin\AiDetector;

/** The route's checks, without Grav in them so plain php can test them. */
final class Gate
{
    public const TASK = 'aidetector';

    /**
     * The checks, in order: POST only, a user who may edit pages, a valid admin nonce, a string "text".
     *
     * @param mixed $text the "text" form field
     *
     * @return array{0:int,1:array} status and body, in the API's shape
     */
    public static function handle(string $method, bool $canEdit, bool $nonceOk, $text, AiDetectorClient $client): array
    {
        $error = static fn (int $status, string $message): array => [$status, ['success' => false, 'error' => ['message' => $message]]];

        if (strtoupper($method) !== 'POST') {
            return $error(405, 'Use POST.');
        }

        if (!$canEdit) {
            return $error(403, 'You are not allowed to check texts.');
        }

        if (!$nonceOk) {
            return $error(403, 'The admin token is invalid. Reload the page and try again.');
        }

        if (!is_string($text)) {
            return $error(400, 'Send the text as the "text" form field.');
        }

        return $client->check($text);
    }

    /** The HTTP call: (url, headers, JSON body) => [status, body]; status 0 when the API was not reached. */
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
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT        => 60,
        ]);
        $raw = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        curl_close($curl);

        return [$status, is_string($raw) ? $raw : ''];
    }
}
