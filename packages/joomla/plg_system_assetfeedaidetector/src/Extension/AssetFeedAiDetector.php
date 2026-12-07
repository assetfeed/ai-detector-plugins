<?php

namespace AssetFeed\Plugin\System\AssetFeedAiDetector\Extension;

use AssetFeed\Plugin\System\AssetFeedAiDetector\AiDetectorClient;
use AssetFeed\Plugin\System\AssetFeedAiDetector\Bridge;
use Joomla\CMS\Cache\CacheControllerFactoryInterface;
use Joomla\CMS\Event\Application\BeforeCompileHeadEvent;
use Joomla\CMS\Event\Plugin\AjaxEvent;
use Joomla\CMS\Factory;
use Joomla\CMS\Http\HttpFactory;
use Joomla\CMS\Plugin\CMSPlugin;
use Joomla\CMS\Session\Session;
use Joomla\CMS\Uri\Uri;
use Joomla\Event\SubscriberInterface;

// phpcs:disable PSR1.Files.SideEffects
\defined('_JEXEC') or die;
// phpcs:enable PSR1.Files.SideEffects

/**
 * AI detector by AssetFeed. Adds the TinyMCE plugin to the article form and answers its checks on
 * index.php?option=com_ajax&group=system&plugin=assetfeedaidetector, with the API key from this plugin's settings.
 */
final class AssetFeedAiDetector extends CMSPlugin implements SubscriberInterface
{
    public static function getSubscribedEvents(): array
    {
        return [
            'onBeforeCompileHead'         => 'addToEditor',
            'onAjaxAssetfeedaidetector'   => 'check',
        ];
    }

    /** Only the article edit form (administrator and site) for a user who can edit articles. */
    public function addToEditor(BeforeCompileHeadEvent $event): void
    {
        $app   = $event->getApplication();
        $input = $app->getInput();

        if ($input->get('option') !== 'com_content' || $input->get('layout') !== 'edit' || !\in_array($input->get('view'), ['article', 'form'], true) || !$this->canEdit()) {
            return;
        }

        $document = $app->getDocument();
        $options  = $document->getScriptOptions('plg_editor_tinymce');

        if (empty($options['tinyMCE'])) {
            return;
        }

        $document->addScriptOptions('plg_editor_tinymce', Bridge::withDetector(
            $options,
            Uri::root(true) . '/media/plg_system_assetfeedaidetector/js/aidetector.min.js?v=0.1.1',
            // Uri::base(): the administrator has its own session, so the request has to go to its own index.php.
            Uri::base(true) . '/index.php?option=com_ajax&group=system&plugin=assetfeedaidetector&format=raw&' . Session::getFormToken() . '=1'
        ));
    }

    public function check(AjaxEvent $event): void
    {
        $app = $event->getApplication();

        [$status, $body] = Bridge::handle(
            $app->getInput()->getMethod(),
            $this->canEdit(),
            Session::checkToken('get'),
            (string) file_get_contents('php://input'),
            new AiDetectorClient(
                trim((string) $this->params->get('api_key', '')),
                static function (string $url, array $headers, string $json): array {
                    try {
                        // curl only, never following redirects (a redirect would carry the key); 10 s to connect, 60 s in total.
                        $http = HttpFactory::getHttp([
                            'userAgent'       => AiDetectorClient::USER_AGENT,
                            'follow_location' => false,
                            'transport.curl'  => [CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_TIMEOUT => 60],
                        ], ['curl']);
                        $response = $http->post($url, $json, $headers, 60);
                    } catch (\Throwable $e) {
                        // The exception text can name the request, so it never leaves this function.
                        return [0, ''];
                    }

                    return [$response->getStatusCode(), (string) $response->getBody()];
                },
                trim((string) $this->params->get('endpoint', '')) ?: AiDetectorClient::ENDPOINT
            ),
            fn (): bool => $this->throttled()
        );

        $app->setHeader('status', (string) $status, true);
        $app->setHeader('Cache-Control', 'no-store', true);
        $app->getDocument()->setMimeEncoding('application/json');
        $event->addResult(json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }

    /** 10 checks per user per minute, counted in the Joomla cache (forced on for this group, whatever the global cache setting). */
    private function throttled(): bool
    {
        $cache = Factory::getContainer()->get(CacheControllerFactoryInterface::class)
            ->createCacheController('output', ['defaultgroup' => 'plg_system_assetfeedaidetector', 'caching' => true, 'lifetime' => 1]);
        $id = 'user' . (int) $this->getApplication()->getIdentity()->id;

        [$limited, $times] = Bridge::throttle($cache->get($id), time());
        $cache->store($times, $id);

        return $limited;
    }

    /** Checks spend the site's credits, so the same right as editing an article. */
    private function canEdit(): bool
    {
        $user = $this->getApplication()->getIdentity();

        return !$user->guest && ($user->authorise('core.edit', 'com_content') || $user->authorise('core.edit.own', 'com_content'));
    }
}
