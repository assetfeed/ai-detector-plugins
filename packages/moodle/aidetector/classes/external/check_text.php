<?php

namespace tiny_aidetector\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;
use tiny_aidetector\client;

/**
 * Forwards the text of an editor to the AI detector with the site's API key. The browser calls it through core/ajax, which
 * sends the session key; the key of the detector never leaves the server.
 */
class check_text extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'The context the editor is used in'),
            'text' => new external_value(PARAM_RAW, 'The text to check, one line per block'),
        ]);
    }

    /**
     * @return array error: 0 or the HTTP-like status of a failure; message: a fixed text; json: the detector's data object.
     */
    public static function execute(int $contextid, string $text, ?callable $send = null): array {
        ['contextid' => $contextid, 'text' => $text] = self::validate_parameters(
            self::execute_parameters(),
            ['contextid' => $contextid, 'text' => $text],
        );

        $context = \context::instance_by_id($contextid);
        self::validate_context($context);
        require_capability('tiny/aidetector:use', $context);

        global $USER;

        if (client::throttled(\cache::make('tiny_aidetector', 'throttle'), (int) $USER->id, time())) {
            return ['error' => 429, 'message' => 'Too many checks at once. Try again in a minute.', 'json' => ''];
        }

        $client = new client(
            (string) get_config('tiny_aidetector', 'apikey'),
            $send,
            (string) get_config('tiny_aidetector', 'endpoint'),
        );
        [$error, $data] = $client->check($text);

        return [
            'error' => $error,
            'message' => $data['message'] ?? '',
            'json' => $error === 0 ? json_encode($data) : '',
        ];
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'error' => new external_value(PARAM_INT, '0, or the status of a failed check'),
            'message' => new external_value(PARAM_TEXT, 'Why the check failed'),
            'json' => new external_value(PARAM_RAW, 'The answer of the detector as JSON'),
        ]);
    }
}
