<?php

namespace AssetFeed\Plugin\System\AssetFeedAiDetector;

/** The parts of the plugin that do not need Joomla: the endpoint's gate and the editor options. Tested with plain php. */
final class Bridge
{
    public const PLUGIN = 'aidetector';

    /**
     * The endpoint's checks, in order: POST only, a user who can edit content, a valid CSRF token, a JSON body with a string "text", the rate limit.
     *
     * @return array{0:int,1:array} status and body, in the API's shape
     */
    public static function handle(string $method, bool $canEdit, bool $tokenOk, string $rawBody, AiDetectorClient $client, ?callable $limited = null): array
    {
        $error = static fn (int $status, string $message): array => [$status, ['success' => false, 'error' => ['message' => $message]]];

        if (strtoupper($method) !== 'POST') {
            return $error(405, 'Use POST.');
        }

        if (!$canEdit) {
            return $error(403, 'You are not allowed to check texts.');
        }

        if (!$tokenOk) {
            return $error(403, 'The form token is invalid. Reload the page and try again.');
        }

        $input = json_decode($rawBody, true);

        if (!is_array($input) || !is_string($input['text'] ?? null)) {
            return $error(400, 'Send the text as JSON: {"text": "..."}.');
        }

        if ($limited !== null && $limited()) {
            return $error(429, 'Too many checks at once. Try again in a minute.');
        }

        return $client->check($input['text']);
    }

    /**
     * Counts one check in a user's list of timestamps.
     *
     * @param mixed $times the stored list (anything else counts as empty)
     *
     * @return array{0:bool,1:array} limited (10 in the last minute already), and the list to store
     */
    public static function throttle($times, int $now, int $limit = 10): array
    {
        $times = array_values(array_filter(\is_array($times) ? $times : [], static fn ($t) => \is_int($t) && $now - $t < 60));

        if (\count($times) >= $limit) {
            return [true, $times];
        }

        return [false, [...$times, $now]];
    }

    /**
     * Adds the plugin to the TinyMCE options Joomla's editor plugin has prepared (the "default" set every field merges in):
     * the script is loaded by TinyMCE as an external plugin, the buttons go at the end of the toolbar.
     *
     * @param array $options Joomla.getOptions('plg_editor_tinymce')
     */
    public static function withDetector(array $options, string $scriptUrl, string $endpoint): array
    {
        $default = $options['tinyMCE']['default'] ?? [];
        $toolbar = $default['toolbar'] ?? null;

        $options['tinyMCE']['default'] = array_merge($default, [
            'external_plugins' => [...($default['external_plugins'] ?? []), self::PLUGIN => $scriptUrl],
            'aidetector_endpoint' => $endpoint,
        ]);

        if (is_string($toolbar) && $toolbar !== '') {
            $options['tinyMCE']['default']['toolbar'] = $toolbar . ' | aidetector aidetectormarks';
        }

        return $options;
    }
}
