<?php

use dokuwiki\Extension\ActionPlugin;
use dokuwiki\Extension\Event;
use dokuwiki\Extension\EventHandler;
use dokuwiki\plugin\aidetector\Client;
use dokuwiki\plugin\aidetector\Gate;

/**
 * AI detector: a "Check for AI writing" button in the edit toolbar and the AJAX call it posts to.
 * The API key is read here, on the server, and never sent to the browser.
 */
class action_plugin_aidetector extends ActionPlugin
{
    /** @inheritdoc */
    public function register(EventHandler $controller)
    {
        $controller->register_hook('TOOLBAR_DEFINE', 'AFTER', $this, 'addButton');
        $controller->register_hook('AJAX_CALL_UNKNOWN', 'BEFORE', $this, 'handleAjax');
    }

    /** The toolbar button. Its click handler, tb_aidetector, is in script.js. */
    public function addButton(Event $event, $param)
    {
        $event->data[] = [
            'type'  => 'aidetector',
            'title' => $this->getLang('button'),
            'icon'  => DOKU_BASE . 'lib/plugins/aidetector/icon.svg',
            'id'    => 'aidetector__btn',
        ];
    }

    /** The check: POST ?call=plugin_aidetector with id, sectok and text. Answers JSON in the API's shape. */
    public function handleAjax(Event $event, $param)
    {
        if ($event->data !== Gate::CALL) {
            return;
        }

        $event->preventDefault();
        $event->stopPropagation();

        global $INPUT;

        $id = cleanID($INPUT->post->str('id'));
        $loggedIn = $INPUT->server->str('REMOTE_USER') !== '';

        // The token is only compared for a POST from a logged-in user, so a refused request leaves no message behind.
        $post = $INPUT->server->str('REQUEST_METHOD') === 'POST';
        $tokenOk = $post && $loggedIn && checkSecurityToken($INPUT->post->str('sectok'));
        $canEdit = $id !== '' && auth_quickaclcheck($id) >= AUTH_EDIT;

        global $USERINFO, $conf;

        $user = $INPUT->server->str('REMOTE_USER');
        $groups = trim((string) $this->getConf('groups'));
        $groupOk = $groups === '' || auth_isMember($groups, $user, (array) ($USERINFO['grps'] ?? []));
        $limited = static fn (): bool => Gate::throttled($conf['cachedir'] . '/aidetector-' . md5($user) . '.json', time());

        $client = new Client(
            (string) $this->getConf('apikey'),
            [Client::class, 'curlSend'],
            (string) $this->getConf('endpoint'),
        );
        [$status, $body] = Gate::handle(
            $INPUT->server->str('REQUEST_METHOD'),
            $loggedIn,
            $tokenOk,
            $canEdit,
            $INPUT->post->has('text') ? $INPUT->post->str('text') : null,
            $client,
            $groupOk,
            $limited,
        );

        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
