<?php

namespace MediaWiki\Extension\AIDetector;

/**
 * One request to the AssetFeed AI detector per check. The text is sent and forgotten: nothing is stored here.
 * The HTTP call is passed in as a callable, so the extension uses MediaWiki's HTTP factory and the tests use a stub.
 */
final class Client {
	public const ENDPOINT = 'https://api.assetfeed.com/api/v1/ai-detector/checks';

	/** The longest text one check may carry, in characters (the same cap as the other AssetFeed editor plugins). */
	public const MAX_CHARS = 200000;

	public const USER_AGENT = 'AI-Detector-by-AssetFeed-MediaWiki/0.1.0';

	/** @var string */
	private $key;
	/** @var callable (string $url, array $headers, string $jsonBody): array{0:int,1:string}; status 0 when not reached */
	private $send;
	/** @var string */
	private $endpoint;

	public function __construct( string $key, callable $send, string $endpoint = self::ENDPOINT ) {
		$this->key = $key;
		$this->send = $send;
		$this->endpoint = $endpoint;
	}

	/** https always; plain http only for localhost, 127.0.0.1 and ::1 (tests). */
	public static function isAllowedEndpoint( string $url ): bool {
		$parts = parse_url( $url );
		if ( !is_array( $parts ) || !isset( $parts['scheme'], $parts['host'] ) || isset( $parts['user'] ) ) {
			return false;
		}
		$scheme = strtolower( $parts['scheme'] );
		if ( $scheme === 'https' ) {
			return true;
		}
		return $scheme === 'http' && in_array( strtolower( $parts['host'] ), [ 'localhost', '127.0.0.1', '[::1]' ], true );
	}

	/**
	 * @return array{0:int,1:array} HTTP status for the browser answer and a body in the API's shape:
	 *   {success, data} on success, {success: false, error: {message}} otherwise. Messages are fixed strings.
	 */
	public function check( string $text ): array {
		$text = trim( $text );
		if ( $text === '' ) {
			return [ 200, [ 'success' => true, 'data' => [ 'status' => 'too_short' ] ] ];
		}
		if ( mb_strlen( $text ) > self::MAX_CHARS ) {
			return $this->failure( 413, 'The text is too long to check.' );
		}
		if ( $this->key === '' ) {
			return $this->failure( 400, 'The AssetFeed API key is not set. Set $wgAIDetectorApiKey in LocalSettings.php.' );
		}
		if ( !self::isAllowedEndpoint( $this->endpoint ) ) {
			return $this->failure( 500, 'The detector address in LocalSettings.php is not allowed.' );
		}

		[ $status, $raw ] = ( $this->send )(
			$this->endpoint,
			[
				'X-Api-Token' => $this->key,
				'Content-Type' => 'application/json',
				'Accept' => 'application/json',
				'User-Agent' => self::USER_AGENT,
			],
			json_encode( [ 'text' => $text ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES )
		);

		$body = json_decode( $raw, true );
		$data = is_array( $body ) ? ( $body['data'] ?? null ) : null;

		if ( $status >= 200 && $status < 300 && is_array( $body ) && ( $body['success'] ?? false ) === true
			&& is_array( $data ) && isset( $data['status'] )
		) {
			return [ 200, [ 'success' => true, 'data' => $data ] ];
		}

		switch ( $status ) {
			case 401:
				return $this->failure( 502, 'AssetFeed rejected the API key.' );
			case 402:
				return $this->failure( 402, 'Not enough credits for this check.' );
			case 422:
				return [ 200, [ 'success' => true, 'data' => [ 'status' => 'too_short' ] ] ];
			case 429:
				return $this->failure( 429, 'Too many checks at once. Try again in a minute.' );
			case 503:
				return $this->failure( 503, 'The detector is busy, try again in a minute.' );
			default:
				return $this->failure( 502, 'Could not reach the AI detector.' );
		}
	}

	private function failure( int $status, string $message ): array {
		return [ $status, [ 'success' => false, 'error' => [ 'message' => $message ] ] ];
	}
}
