<?php

// Plain PHPUnit: no MediaWiki needed, the HTTP call is a stub. Run: composer install && vendor/bin/phpunit

use MediaWiki\Extension\AIDetector\Client;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ClientTest extends TestCase {
	private const OK = '{"success":true,"data":{"status":"ok","words":60,"ai_fraction":0.5,"verdict":"UNSURE","windows":[]}}';

	private array $calls = [];

	private function stub( int $status, string $body ): callable {
		return function ( string $url, array $headers, string $json ) use ( $status, $body ) {
			$this->calls[] = [ $url, $headers, $json ];
			return [ $status, $body ];
		};
	}

	public function testSuccessSendsKeyAndTrimmedText(): void {
		[ $status, $body ] = ( new Client( 'k123', $this->stub( 200, self::OK ) ) )->check( "  Hello\nworld  " );
		$this->assertSame( 200, $status );
		$this->assertSame( 'UNSURE', $body['data']['verdict'] );
		$this->assertSame( 'https://api.assetfeed.com/api/v1/ai-detector/checks', $this->calls[0][0] );
		$this->assertSame( 'k123', $this->calls[0][1]['X-Api-Token'] );
		$this->assertSame( 'AI-Detector-by-AssetFeed-MediaWiki/0.1.0', $this->calls[0][1]['User-Agent'] );
		$this->assertSame( [ 'X-Api-Token', 'Content-Type', 'Accept', 'User-Agent' ], array_keys( $this->calls[0][1] ) );
		$this->assertSame( [ 'text' => "Hello\nworld" ], json_decode( $this->calls[0][2], true ) );
	}

	public function testEmptyTextIsTooShortWithoutRequest(): void {
		[ $status, $body ] = ( new Client( 'k', $this->stub( 200, self::OK ) ) )->check( '   ' );
		$this->assertSame( [ 200, 'too_short', 0 ], [ $status, $body['data']['status'], count( $this->calls ) ] );
	}

	public function testNoKeyAndTooLongMakeNoRequest(): void {
		$this->assertSame( 400, ( new Client( '', $this->stub( 200, self::OK ) ) )->check( 'some text' )[0] );
		$this->assertSame( 413, ( new Client( 'k', $this->stub( 200, self::OK ) ) )->check( str_repeat( 'a', Client::MAX_CHARS + 1 ) )[0] );
		$this->assertCount( 0, $this->calls );
	}

	public static function errorProvider(): array {
		return [
			'bad key' => [ 401, 502, 'AssetFeed rejected the API key.' ],
			'no credits' => [ 402, 402, 'Not enough credits for this check.' ],
			'rate limit' => [ 429, 429, 'Too many checks at once. Try again in a minute.' ],
			'busy' => [ 503, 503, 'The detector is busy, try again in a minute.' ],
			'redirect' => [ 302, 502, 'Could not reach the AI detector.' ],
			'not reached' => [ 0, 502, 'Could not reach the AI detector.' ],
		];
	}

	#[DataProvider( "errorProvider" )]
	public function testUpstreamErrorsMapToFixedStrings( int $upstream, int $status, string $message ): void {
		// The upstream body (here with a secret-looking text) must never reach the answer.
		[ $got, $body ] = ( new Client( 'k', $this->stub( $upstream, '{"message":"X-Api-Token: k"}' ) ) )->check( 'some text' );
		$this->assertSame( $status, $got );
		$this->assertSame( [ 'success' => false, 'error' => [ 'message' => $message ] ], $body );
	}

	public function testTooShortFromApi(): void {
		[ $status, $body ] = ( new Client( 'k', $this->stub( 422, '{}' ) ) )->check( 'few words' );
		$this->assertSame( [ 200, 'too_short' ], [ $status, $body['data']['status'] ] );
	}

	public static function endpointProvider(): array {
		return [
			[ 'https://api.assetfeed.com/x', true ],
			[ 'http://127.0.0.1:8816/', true ],
			[ 'http://localhost/x', true ],
			[ 'http://[::1]:80/x', true ],
			[ 'http://api.assetfeed.com/x', false ],
			[ 'http://127.0.0.1.evil.test/', false ],
			[ 'https://user:pw@example.com/', false ],
			[ 'ftp://example.com/', false ],
			[ 'not a url', false ],
		];
	}

	#[DataProvider( "endpointProvider" )]
	public function testEndpointRules( string $url, bool $allowed ): void {
		$this->assertSame( $allowed, Client::isAllowedEndpoint( $url ) );
	}

	public function testDisallowedEndpointMakesNoRequest(): void {
		$this->assertSame( 500, ( new Client( 'k', $this->stub( 200, self::OK ), 'http://example.com/' ) )->check( 'some text' )[0] );
		$this->assertCount( 0, $this->calls );
	}
}
