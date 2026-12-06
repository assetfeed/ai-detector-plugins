@if (isset($page) && !isset($diff) && userCan('page-update', $page))
    <script src="{{ url('/theme/' . \BookStack\Facades\Theme::getTheme() . '/ai-detector.js') }}"
            data-endpoint="{{ url('/assetfeed-ai-detector/' . $page->id) }}"
            nonce="{{ $cspNonce ?? '' }}"></script>
@endif
