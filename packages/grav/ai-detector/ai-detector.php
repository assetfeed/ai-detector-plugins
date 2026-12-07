<?php

namespace Grav\Plugin;

use Grav\Common\Plugin;
use Grav\Common\Utils;
use Grav\Framework\Psr7\Response;
use Grav\Plugin\AiDetector\AiDetectorClient;
use Grav\Plugin\AiDetector\Gate;
use RocketTheme\Toolbox\Event\Event;

/**
 * AI detector for Grav Admin: a "Check for AI" button under the Markdown editor of a page. The browser posts the text to the
 * admin's own task; this plugin forwards it to AssetFeed with the key from the plugin settings. Nothing is stored.
 */
class AiDetectorPlugin extends Plugin
{
    public static function getSubscribedEvents(): array
    {
        return ['onPluginsInitialized' => ['onPluginsInitialized', 0]];
    }

    public function onPluginsInitialized(): void
    {
        if (!$this->isAdmin()) {
            return;
        }

        require_once __DIR__ . '/classes/AiDetectorClient.php';
        require_once __DIR__ . '/classes/Gate.php';

        $this->enable([
            'onAdminTaskExecute' => ['onAdminTaskExecute', 0],
            'onTwigSiteVariables' => ['onTwigSiteVariables', 0],
        ]);
    }

    /** The script goes on the page editor only; it does nothing when the page has no Markdown content field. */
    public function onTwigSiteVariables(): void
    {
        if ($this->grav['admin']->location === 'pages') {
            $this->grav['assets']->addJs('plugin://ai-detector/js/aidetector.js', ['group' => 'bottom']);
        }
    }

    /**
     * Task "aidetector". Admin has already required a signed-in admin user and checked the admin nonce of the POST before it
     * fires this event; the gate checks both again, so the route stays closed if that ever changes.
     */
    public function onAdminTaskExecute(Event $event): void
    {
        if ($event['method'] !== 'task' . ucfirst(Gate::TASK)) {
            return;
        }

        $nonce = $_POST['admin-nonce'] ?? null;
        $client = new AiDetectorClient((string) $this->config->get('plugins.ai-detector.api_key', ''), [Gate::class, 'curlSend']);

        [$status, $body] = Gate::handle(
            $_SERVER['REQUEST_METHOD'] ?? '',
            $this->grav['admin']->authorize(['admin.pages', 'admin.pages.update', 'admin.super']),
            is_string($nonce) && Utils::verifyNonce($nonce, 'admin-form'),
            $_POST['text'] ?? null,
            $client,
        );

        $this->grav->close(new Response($status, ['Content-Type' => 'application/json', 'Cache-Control' => 'no-store'], json_encode($body)));
    }
}
