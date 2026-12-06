<?php

/**
 * AI detector by AssetFeed: a BookStack theme. It adds a "Check for AI writing" bar under the content of a page for
 * users who can edit that page. The check runs on this server with the key from ASSETFEED_API_KEY in .env.
 */

use AssetFeed\BookStackAiDetector\AiDetectorClient;
use BookStack\Entities\Queries\PageQueries;
use BookStack\Facades\Theme;
use BookStack\Theming\ThemeEvents;
use BookStack\Theming\ThemeViews;
use Illuminate\Http\Request;
use Illuminate\Routing\Router;
use Illuminate\Support\Facades\Http;

require_once __DIR__ . '/src/AiDetectorClient.php';

Theme::listen(ThemeEvents::THEME_REGISTER_VIEWS, function (ThemeViews $views) {
    $views->renderBefore('pages.parts.page-display', 'ai-detector-panel');
});

Theme::listen(ThemeEvents::ROUTES_REGISTER_WEB_AUTH, function (Router $router) {
    // POST /assetfeed-ai-detector/{page}: runs inside BookStack's session, CSRF and sign-in checks.
    $router->post('/assetfeed-ai-detector/{pageId}', function (Request $request, int $pageId) {
        $page = app(PageQueries::class)->findVisibleByIdOrFail($pageId);

        // Same permission as editing the page: a check spends the server's credits.
        abort_unless(userCan('page-update', $page), 403);

        $client = new AiDetectorClient((string) env('ASSETFEED_API_KEY', ''), function (string $url, array $headers, string $body): array {
            try {
                $response = Http::withHeaders($headers)->withBody($body, 'application/json')->timeout(60)->post($url);
            } catch (\Throwable $e) {
                return [0, ''];
            }

            return [$response->status(), $response->body()];
        });

        [$status, $body] = $client->check((string) $request->input('text', ''));

        return response()->json($body, $status);
    });
});
