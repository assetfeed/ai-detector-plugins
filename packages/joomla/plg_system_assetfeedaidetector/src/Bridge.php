<?php

namespace AssetFeed\Plugin\System\AssetFeedAiDetector;

/** The parts of the plugin that do not need Joomla: the endpoint's gate and the editor options. Tested with plain php. */
final class Bridge
{
    public const PLUGIN = 'aidetector';

    /**
     * The endpoint's checks, in order: POST only, a user who can edit content, a valid CSRF token, a JSON body with a string "text".
     *
     * @return array{0:int,1:array} status and body, in the API's shape
     */
    public static function handle(string $method, bool $canEdit, bool $tokenOk, string $rawBody, AiDetectorClient $client): array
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

        return $client->check($input['text']);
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
