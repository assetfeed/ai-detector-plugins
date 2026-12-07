<?php

namespace dokuwiki\plugin\aidetector;

/** The route's checks, without DokuWiki in them so plain php can test them. */
final class Gate
{
    public const CALL = 'plugin_aidetector';

    /**
     * The checks, in order: POST only, a logged-in user, a valid security token, edit rights on the page, a string "text".
     *
     * @param mixed $text the "text" form field
     *
     * @return array{0:int,1:array} status and body, in the API's shape
     */
    public static function handle(string $method, bool $loggedIn, bool $tokenOk, bool $canEdit, $text, Client $client): array
    {
        $error = static fn (int $status, string $message): array => [$status, ['success' => false, 'error' => ['message' => $message]]];

        if (strtoupper($method) !== 'POST') {
            return $error(405, 'Use POST.');
        }

        if (!$loggedIn) {
            return $error(401, 'Log in to check texts.');
        }

        if (!$tokenOk) {
            return $error(403, 'The security token is invalid. Reload the page and try again.');
        }

        if (!$canEdit) {
            return $error(403, 'You are not allowed to edit this page.');
        }

        if (!is_string($text)) {
            return $error(400, 'Send the text as the "text" form field.');
        }

        return $client->check($text);
    }
}
