<?php

namespace dokuwiki\plugin\aidetector;

/** The route's checks, without DokuWiki in them so plain php can test them. */
final class Gate
{
    public const CALL = 'plugin_aidetector';

    /** Is the user in one of the comma-separated groups? Empty list: yes. Every entry is made a group (@name): auth_isMember reads a bare name as a user. */
    public static function groupOk(string $groups, string $user, array $userGroups): bool
    {
        $list = implode(',', array_map(static fn ($g) => '@' . ltrim(trim($g), '@'), array_filter(explode(',', $groups), 'strlen')));

        return $list === '' || \auth_isMember($list, $user, $userGroups);
    }

    /** Counts one check for the user in a small JSON file of timestamps; true when there were already $limit in the last minute. */
    public static function throttled(string $file, int $now, int $limit = 10): bool
    {
        $handle = fopen($file, 'c+');

        if ($handle === false) {
            return false; // shortcut: an unwritable cache dir lets the check through; the API's own limit still applies
        }

        flock($handle, LOCK_EX);
        $times = json_decode((string) stream_get_contents($handle), true);
        $times = array_values(array_filter(is_array($times) ? $times : [], static fn ($t) => is_int($t) && $now - $t < 60));
        $limited = count($times) >= $limit;

        if (!$limited) {
            $times[] = $now;
        }

        ftruncate($handle, 0);
        rewind($handle);
        fwrite($handle, json_encode($times));
        fclose($handle);

        return $limited;
    }

    /**
     * The checks, in order: POST only, a logged-in user, a valid security token, edit rights on the page, an allowed group, a string "text", the rate limit.
     *
     * @param mixed $text the "text" form field
     * @param bool $groupOk the user is in the allowed groups (always true when the setting is empty)
     * @param ?callable(): bool $limited true when the user used up the checks of this minute; called only for a valid request
     *
     * @return array{0:int,1:array} status and body, in the API's shape
     */
    public static function handle(string $method, bool $loggedIn, bool $tokenOk, bool $canEdit, $text, Client $client, bool $groupOk = true, ?callable $limited = null): array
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

        if (!$groupOk) {
            return $error(403, 'Your group is not allowed to check texts.');
        }

        if (!is_string($text)) {
            return $error(400, 'Send the text as the "text" form field.');
        }

        if ($limited !== null && $limited()) {
            return $error(429, 'Too many checks at once. Try again in a minute.');
        }

        return $client->check($text);
    }
}
