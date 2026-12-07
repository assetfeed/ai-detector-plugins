<?php

namespace MediaWiki\Extension\AIDetector;

use MediaWiki\Http\HttpRequestFactory;

/** The real HTTP call: no redirects (a redirect would carry the key), 10 s to connect, 60 s in total. */
final class HttpSender {
	/** @var HttpRequestFactory */
	private $factory;

	public function __construct( HttpRequestFactory $factory ) {
		$this->factory = $factory;
	}

	/** @return array{0:int,1:string} */
	public function __invoke( string $url, array $headers, string $body ): array {
		$request = $this->factory->create( $url, [
			'method' => 'POST',
			'postData' => $body,
			'followRedirects' => false,
			'connectTimeout' => 10,
			'timeout' => 60,
			'userAgent' => $headers['User-Agent'] ?? Client::USER_AGENT,
		], __METHOD__ );
		foreach ( $headers as $name => $value ) {
			$request->setHeader( $name, $value );
		}
		$request->execute();

		return [ (int)$request->getStatus(), (string)$request->getContent() ];
	}
}
