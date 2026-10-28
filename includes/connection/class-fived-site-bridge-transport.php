<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Provider-neutral Streamable HTTP MCP transport.
 *
 * It can run beside AI Engine for verification, then take ownership of the
 * existing /mcp/v1/http URL without requiring a new ChatGPT connection.
 */
final class FiveD_Site_Bridge_Transport {
	const NAMESPACE_PRIMARY = 'mcp/v1';
	const PROTOCOL_VERSION  = '2025-06-18';
	const MODERN_PROTOCOL_VERSION = '2026-07-28';
	const MAX_REQUEST_BYTES = 8388608;

	/** @var FiveD_Site_Bridge_Settings */
	private $settings;

	/** @var array */
	private $tool_access_levels = array();

	/** @var string|null */
	private $auth_method = null;

	/** @var string */
	private $active_endpoint_url = '';

	/** @var string */
	private $active_surface = 'public';

	/** @var FiveD_Site_Bridge_OAuth|null */
	private $oauth = null;

	/**
	 * @param FiveD_Site_Bridge_Settings $settings Settings service.
	 */
	public function __construct( FiveD_Site_Bridge_Settings $settings ) {
		$this->settings = $settings;
		// REST validates JSON before endpoint callbacks; bound it even for unauthenticated requests.
		add_filter( 'rest_pre_dispatch', array( $this, 'limit_request_body' ), -1000, 3 );
		if ( $this->settings->enabled() ) {
			FiveD_Site_Bridge_OAuth::install_schema();
		}

		if ( $this->settings->enabled() && $this->is_primary() && ! $this->is_ai_engine_active() ) {
			$this->oauth = new FiveD_Site_Bridge_OAuth( $this );
		}

		add_action( 'rest_api_init', array( $this, 'register_routes' ), 99 );
		add_filter( 'rest_allowed_cors_headers', array( $this, 'allow_mcp_headers' ) );
		add_filter( 'fived_mcp_endpoint_url', array( $this, 'current_endpoint_url' ) );
	}

	/** @return bool */
	public function is_primary() {
		return 'standalone' === $this->settings->get( 'transport_mode', 'compatibility' );
	}

	/** @return bool */
	public function is_logging_enabled() {
		return defined( 'WP_DEBUG_LOG' ) && WP_DEBUG_LOG;
	}

	/** Register the customer connection route. */
	public function register_routes() {
		if ( $this->is_primary() ) {
			register_rest_route(
				self::NAMESPACE_PRIMARY,
				'/http',
				array(
					'methods'             => array( 'GET', 'POST', 'DELETE' ),
					'callback'            => array( $this, 'handle_request' ),
					'permission_callback' => array( $this, 'can_access' ),
					'show_in_index'       => false,
				),
				true
			);
		}
	}

	/** Add protocol headers to WordPress' REST CORS allow-list. */
	public function allow_mcp_headers( $headers ) {
		$route = isset( $_SERVER['REQUEST_URI'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) ) : '';
		if (
			false === strpos( $route, '/mcp/v1/' )
		) {
			return $headers;
		}

		foreach ( array( 'Authorization', 'Accept', 'Mcp-Protocol-Version', 'Mcp-Session-Id', 'Mcp-Method', 'Mcp-Name' ) as $header ) {
			if ( ! in_array( $header, $headers, true ) ) {
				$headers[] = $header;
			}
		}

		return $headers;
	}

	/**
	 * Report the endpoint handling the current REST request.
	 *
	 * Status tools use this value to prove whether ChatGPT reached the customer
	 * Hub, the compatibility route, or the protected local Site Manager.
	 *
	 * @param string $default Default public endpoint URL.
	 * @return string
	 */
	public function current_endpoint_url( $default ) {
		if ( '' !== $this->active_endpoint_url ) {
			return $this->active_endpoint_url;
		}

		$route = isset( $GLOBALS['wp']->query_vars['rest_route'] ) ? (string) $GLOBALS['wp']->query_vars['rest_route'] : '';
		$route = '/' . trim( $route, '/' );
		$known = array(
			'/' . self::NAMESPACE_PRIMARY . '/http',
		);

		if ( in_array( $route, $known, true ) ) {
			return rest_url( ltrim( $route, '/' ) );
		}

		return $default;
	}

	/** Authenticate a logged-in administrator or an administrator-approved OAuth grant. */
	public function can_access( WP_REST_Request $request ) {
		if ( ! $this->settings->enabled() ) {
			return new WP_Error( 'divi_powers_connection_disabled', 'The customer ChatGPT connection is disabled.', array( 'status' => 403 ) );
		}

		$header = (string) $request->get_header( 'authorization' );
		if ( preg_match( '/^Bearer\s+(.+)$/i', $header, $matches ) ) {
			$grant = $this->validate_compatible_oauth_token( trim( $matches[1] ) );
			$grant_allowed = $grant && (bool) apply_filters(
				'fived_mcp_oauth_grant_can_access',
				user_can( $grant['user_id'], 'manage_options' ),
				$grant,
				$request
			);
			if ( $grant_allowed ) {
				wp_set_current_user( $grant['user_id'] );
				$this->auth_method = 'oauth';
				return true;
			}
			return new WP_Error( 'fived_mcp_unauthorized', 'The MCP credential is invalid or expired.', array( 'status' => 401 ) );
		}

		if ( current_user_can( 'manage_options' ) ) {
			$nonce = sanitize_text_field( (string) $request->get_header( 'x-wp-nonce' ) );
			if ( '' === $nonce || ! wp_verify_nonce( $nonce, 'wp_rest' ) ) {
				return new WP_Error( 'fived_mcp_rest_nonce_required', 'A valid WordPress REST nonce is required for cookie-authenticated access.', array( 'status' => 403 ) );
			}
			$this->auth_method = 'wordpress';
			return true;
		}

		return new WP_Error( 'fived_mcp_unauthorized', 'A valid OAuth credential is required.', array( 'status' => 401 ) );
	}

	/** Reject oversized owned-route bodies before WordPress parses JSON. */
	public function limit_request_body( $response, $server, $request ) {
		unset( $server );
		if ( null !== $response || 0 !== strcasecmp( '/mcp/v1/http', '/' . trim( (string) $request->get_route(), '/' ) ) ) {
			return $response;
		}
		// Core parses JSON for GET/DELETE as well as POST. Cover every method.
		if ( strlen( $request->get_body() ) > self::MAX_REQUEST_BYTES ) {
			return new WP_Error( 'divi_powers_mcp_request_too_large', 'MCP request exceeds the 8 MiB limit.', array( 'status' => 413 ) );
		}
		return $response;
	}

	/** Dispatch a Streamable HTTP request. */
	public function handle_request( WP_REST_Request $request ) {
		$previous_endpoint = $this->active_endpoint_url;
		try {
			$route = '/' . trim( (string) $request->get_route(), '/' );
			$this->active_endpoint_url = rest_url( ltrim( $route, '/' ) );
			$this->active_surface      = 'public';
			$this->tool_access_levels  = array();
	
			$method = strtoupper( $request->get_method() );
			if ( 'GET' === $method ) {
				$response = new WP_REST_Response( array( 'error' => 'Server-initiated SSE is not enabled. Use Streamable HTTP POST.' ), 405 );
				$response->header( 'Allow', 'POST, DELETE' );
				return $response;
			}
			if ( 'DELETE' === $method ) {
				return new WP_REST_Response( null, 204 );
			}
			if ( 'POST' !== $method ) {
				return new WP_REST_Response( array( 'error' => 'Method not allowed.' ), 405 );
			}
	
			$raw_body = $request->get_body();
			if ( strlen( $raw_body ) > self::MAX_REQUEST_BYTES ) {
				return $this->json_response( $this->rpc_error( null, -32600, 'MCP request exceeds the 8 MiB limit.' ), '', 413 );
			}
			$body = json_decode( $raw_body, true );
			unset( $raw_body );
			if ( JSON_ERROR_NONE !== json_last_error() ) {
				return $this->json_response( $this->rpc_error( null, -32700, 'Parse error: invalid JSON.' ), '', 400 );
			}
	
			return $this->handle_jsonrpc( $request, $body );
		} finally {
			$this->active_endpoint_url = $previous_endpoint;
		}
	}

	/** Handle one JSON-RPC message. */
	private function handle_jsonrpc( WP_REST_Request $request, $message ) {
		if ( ! is_array( $message ) || empty( $message['method'] ) ) {
			return $this->json_response( $this->rpc_error( isset( $message['id'] ) ? $message['id'] : null, -32600, 'Invalid Request.' ), '', 400 );
		}

		$id         = array_key_exists( 'id', $message ) ? $message['id'] : null;
		$method     = (string) $message['method'];
		$params     = isset( $message['params'] ) && is_array( $message['params'] ) ? $message['params'] : array();
		$header_version = (string) $request->get_header( 'mcp-protocol-version' );
		$meta_version = isset( $params['_meta']['io.modelcontextprotocol/protocolVersion'] ) ? (string) $params['_meta']['io.modelcontextprotocol/protocolVersion'] : '';
		$modern = self::MODERN_PROTOCOL_VERSION === $header_version || self::MODERN_PROTOCOL_VERSION === $meta_version;
		if ( $modern && ( self::MODERN_PROTOCOL_VERSION !== $header_version || self::MODERN_PROTOCOL_VERSION !== $meta_version || $method !== (string) $request->get_header( 'mcp-method' ) || ( 'tools/call' === $method && (string) ( $params['name'] ?? '' ) !== (string) $request->get_header( 'mcp-name' ) ) ) ) {
			return $this->json_response( $this->rpc_error( $id, -32020, 'MCP request headers do not match the body.' ), '', 400 );
		}
		$session_id = $modern ? '' : sanitize_text_field( (string) $request->get_header( 'mcp-session-id' ) );
		if ( ! $modern && '' === $session_id ) {
			$session_id = wp_generate_uuid4();
		}

		switch ( $method ) {
			case 'server/discover':
				$reply = $modern ? array( 'jsonrpc' => '2.0', 'id' => $id, 'result' => array( 'supportedVersions' => array( self::MODERN_PROTOCOL_VERSION, self::PROTOCOL_VERSION ), 'capabilities' => array( 'tools' => new stdClass() ), 'ttlMs' => 0, 'cacheScope' => 'private' ) ) : $this->rpc_error( $id, -32601, 'Method not found: ' . $method );
				break;
			case 'initialize':
				if ( $modern ) {
					$reply = $this->rpc_error( $id, -32601, 'Method not found: ' . $method );
					break;
				}
				$requested = isset( $params['protocolVersion'] ) ? (string) $params['protocolVersion'] : '';
				$versions  = array( '2024-11-05', self::PROTOCOL_VERSION );
				$protocol  = in_array( $requested, $versions, true ) ? $requested : self::PROTOCOL_VERSION;
				$reply     = array(
					'jsonrpc' => '2.0',
					'id'      => $id,
					'result'  => array(
						'protocolVersion' => $protocol,
						'serverInfo'      => array(
							'name'    => ( defined( 'DIVI_POWERS_CONNECTION_NATIVE' ) ? 'Divi Powers' : '5D Site Bridge' ) . ' — ' . get_bloginfo( 'name' ),
							'version' => FIVED_SITE_BRIDGE_VERSION,
						),
						'capabilities'    => array( 'tools' => new stdClass() ),
					),
				);
				break;

			case 'tools/list':
				$reply = array(
					'jsonrpc' => '2.0',
					'id'      => $id,
					'result'  => array( 'tools' => $this->tools_list() ),
				);
				break;

			case 'tools/call':
				$name      = isset( $params['name'] ) ? (string) $params['name'] : '';
				$arguments = isset( $params['arguments'] ) && is_array( $params['arguments'] ) ? $params['arguments'] : array();
				$reply     = $this->execute_tool( $name, $arguments, $id );
				break;

			case 'notifications/initialized':
				return $this->json_response( null, $session_id, 204 );

			default:
				if ( null === $id && 0 === strpos( $method, 'notifications/' ) ) {
					return $this->json_response( null, $session_id, 204 );
				}
				$reply = $this->rpc_error( $id, -32601, 'Method not found: ' . $method );
		}

		if ( $modern && isset( $reply['result'] ) && is_array( $reply['result'] ) ) {
			$reply['result']['resultType'] = 'complete';
			$reply['result']['_meta']['io.modelcontextprotocol/serverInfo'] = array(
				'name' => 'Divi Powers — ' . get_bloginfo( 'name' ),
				'version' => FIVED_SITE_BRIDGE_VERSION,
			);
			if ( 'tools/list' === $method ) {
				$reply['result']['ttlMs'] = 0;
				$reply['result']['cacheScope'] = 'private';
			}
		}
		return $this->json_response( $reply, $session_id );
	}

	/** Return normalized tools after access-level filtering. */
	private function tools_list() {
		$tools = array(
			array(
				'name'        => 'mcp_ping',
				'description' => 'Connectivity check. If any site tool errors or times out, call mcp_ping immediately before making another site call.',
				'inputSchema' => array( 'type' => 'object', 'properties' => new stdClass() ),
				'accessLevel' => 'read',
				'annotations' => array(
					'readOnlyHint'    => true,
					'destructiveHint' => false,
					'idempotentHint'  => true,
					'openWorldHint'   => false,
				),
			),
		);
		$tools = apply_filters( 'fived_mcp_tools', $tools );
		$tools = is_array( $tools ) ? $tools : array();

		$this->tool_access_levels = array();
		$unique                   = array();
		foreach ( $tools as $tool ) {
			if ( ! is_array( $tool ) || empty( $tool['name'] ) ) {
				continue;
			}
			$name = sanitize_key( $tool['name'] );
			if ( ! $this->tool_is_visible( $name ) ) {
				continue;
			}
			$tool['name']                     = $name;
			$this->tool_access_levels[ $name ] = isset( $tool['accessLevel'] ) ? sanitize_key( $tool['accessLevel'] ) : 'admin';
			$unique[ $name ]                   = $tool;
		}

		$normalized = array();
		foreach ( $unique as $tool ) {
			$level = isset( $tool['accessLevel'] ) ? sanitize_key( $tool['accessLevel'] ) : 'admin';
			if ( ! $this->role_has_access( $level ) ) {
				continue;
			}
			$item = $this->normalize_tool( $tool );
			if ( $item ) {
				$normalized[] = $item;
			}
		}

		return $normalized;
	}

	/** Execute a built-in or provider-neutral registered tool. */
	private function execute_tool( $tool, array $args, $id ) {
		$tool = $this->normalize_requested_tool_name( $tool );
		$available = false;
		foreach ( $this->tools_list() as $registered ) {
			if ( is_array( $registered ) && isset( $registered['name'] ) && $tool === (string) $registered['name'] ) {
				$available = true;
				break;
			}
		}
		if ( ! $available && class_exists( 'Divi_Powers_Free_Remote_Connector' ) && in_array( $tool, Divi_Powers_Free_Remote_Connector::legacy_tool_names(), true ) ) {
			$available = true;
			$this->tool_access_levels[ $tool ] = 'divi_powers_get_job' === $tool ? 'read' : 'write';
		}
		if ( ! $available ) {
			return $this->tool_error( $id, 'Unknown or unavailable tool: ' . $tool );
		}

		if ( 'mcp_ping' === $tool ) {
			$data = array(
				'connected'    => true,
				'time_utc'     => gmdate( 'Y-m-d H:i:s' ),
				'site_name'    => get_bloginfo( 'name' ),
				'transport'    => defined( 'DIVI_POWERS_CONNECTION_NATIVE' ) ? 'Divi Powers' : '5D Site Bridge',
				'version'      => FIVED_SITE_BRIDGE_VERSION,
				'auth_method'  => $this->auth_method,
				'tool_surface' => $this->active_surface,
			);
			return array(
				'jsonrpc' => '2.0',
				'id'      => $id,
				'result'  => $this->format_result( $data ),
			);
		}

		if ( empty( $this->tool_access_levels ) ) {
			$this->tools_list();
		}
		$level = isset( $this->tool_access_levels[ $tool ] ) ? $this->tool_access_levels[ $tool ] : 'admin';
		if ( ! $this->role_has_access( $level ) ) {
			return $this->tool_error( $id, 'Access denied for this connection level.' );
		}

		try {
			$result = apply_filters( 'fived_mcp_callback', null, $tool, $args, $id, $this );
			if ( null === $result ) {
				return $this->tool_error( $id, 'Unknown tool: ' . $tool );
			}
			if ( is_array( $result ) && isset( $result['jsonrpc'] ) ) {
				return $result;
			}
			return array(
				'jsonrpc' => '2.0',
				'id'      => $id,
				'result'  => $this->format_result( $result ),
			);
		} catch ( Throwable $error ) {
			return $this->tool_error( $id, $error->getMessage() );
		}
	}

	/**
	 * Accept a connector-qualified call only when its suffix is an exact tool name.
	 *
	 * Some MCP hosts expose a tool as `connector_slug.tool_name` and send that
	 * qualified name back to the server. The catalog remains provider-neutral;
	 * this compatibility path strips one leading connector namespace only after
	 * confirming the suffix is present in the current, role-filtered catalog.
	 *
	 * @param string $tool Requested tool name.
	 * @return string
	 */
	private function normalize_requested_tool_name( $tool ) {
		$tool = trim( (string) $tool );
		$dot  = strrpos( $tool, '.' );
		if ( false === $dot ) {
			return $tool;
		}

		$candidate = substr( $tool, $dot + 1 );
		if ( '' === $candidate ) {
			return $tool;
		}

		foreach ( $this->tools_list() as $registered ) {
			if ( is_array( $registered ) && isset( $registered['name'] ) && $candidate === (string) $registered['name'] ) {
				return $candidate;
			}
		}
		if ( class_exists( 'Divi_Powers_Free_Remote_Connector' ) && in_array( $candidate, Divi_Powers_Free_Remote_Connector::legacy_tool_names(), true ) ) {
			return $candidate;
		}

		return $tool;
	}

	/** Normalize the JSON Schema shape expected by current MCP clients. */
	private function normalize_tool( array $tool ) {
		$name   = isset( $tool['name'] ) ? trim( (string) $tool['name'] ) : '';
		$schema = isset( $tool['inputSchema'] ) && is_array( $tool['inputSchema'] ) ? $tool['inputSchema'] : null;
		if ( '' === $name || null === $schema ) {
			return null;
		}

		$properties = isset( $schema['properties'] ) && ( is_array( $schema['properties'] ) || is_object( $schema['properties'] ) )
			? (array) $schema['properties']
			: array();
		$item       = array(
			'name'        => $name,
			'description' => isset( $tool['description'] ) ? wp_strip_all_tags( (string) $tool['description'] ) : '',
			'inputSchema' => array(
				'type'       => 'object',
				'properties' => empty( $properties ) ? new stdClass() : $properties,
			),
		);
		if ( ! empty( $schema['required'] ) && is_array( $schema['required'] ) ) {
			$item['inputSchema']['required'] = array_values( array_unique( array_map( 'strval', $schema['required'] ) ) );
		}
		if ( array_key_exists( 'additionalProperties', $schema ) ) {
			$item['inputSchema']['additionalProperties'] = (bool) $schema['additionalProperties'];
		}
		if ( ! empty( $tool['annotations'] ) && is_array( $tool['annotations'] ) ) {
			$item['annotations'] = array_intersect_key(
				$tool['annotations'],
				array_flip( array( 'title', 'readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint' ) )
			);
		}

		return $item;
	}

	/**
	 * Enforce the customer tool allow-list independently of catalog filters.
	 *
	 * @param string $name Normalized tool name.
	 * @return bool
	 */
	private function tool_is_visible( $name ) {
		if ( 'mcp_ping' === $name ) {
			return true;
		}
		// Explicit extension for the separately installed, administrator-scoped Operator.
		if ( $this->settings->get( 'operator_tools_enabled', false ) && class_exists( 'Divi_Powers_Operator_MCP' ) && in_array( $name, Divi_Powers_Operator_MCP::public_tool_names(), true ) ) {
			return true;
		}

		return class_exists( 'Divi_Powers_Free_Remote_Connector' )
			&& in_array( $name, Divi_Powers_Free_Remote_Connector::public_tool_names(), true );
	}

	/** @return bool */
	private function role_has_access( $tool_level ) {
		$role = (string) $this->settings->get( 'customer_mcp_role', 'readonly' );
		if ( 'admin' === $role ) {
			return true;
		}
		if ( 'readwrite' === $role ) {
			return in_array( $tool_level, array( 'read', 'write' ), true );
		}

		return 'read' === $tool_level;
	}

	/** Validate existing AI Engine OAuth grants without learning the plaintext token. */
	private function validate_compatible_oauth_token( $token ) {
		global $wpdb;

		$hash = hash( 'sha256', (string) $token );
		$row  = null;
		$table_tokens = '';
		foreach ( array( 'fived_mcp_oauth_tokens', 'mwai_mcp_oauth_tokens' ) as $suffix ) {
			$candidate = $wpdb->prefix . $suffix;
			$exists    = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $candidate ) );
			if ( $exists !== $candidate ) {
				continue;
			}
			$row = $wpdb->get_row(
				$wpdb->prepare(
					'SELECT id, user_id, client_id, access_expires, revoked FROM %i WHERE access_token_hash = %s AND revoked <> 1 LIMIT 1',
					$candidate,
					$hash
				),
				ARRAY_A
			);
			if ( $row ) {
				$table_tokens = $candidate;
				break;
			}
		}
		if ( ! $row || strtotime( $row['access_expires'] . ' UTC' ) < time() ) {
			return null;
		}

		$wpdb->update(
			$table_tokens,
			array( 'last_used' => current_time( 'mysql', true ) ),
			array( 'id' => (int) $row['id'] )
		);

		return array(
			'user_id'   => (int) $row['user_id'],
			'client_id' => (string) $row['client_id'],
		);
	}

	/** @return bool */
	private function is_ai_engine_active() {
		global $mwai;
		return isset( $mwai ) || defined( 'MWAI_VERSION' ) || class_exists( 'Meow_MWAI_Core' );
	}

	/** Format one application result as MCP content. */
	private function format_result( $result ) {
		if ( is_array( $result ) && isset( $result['content'] ) ) {
			return $result;
		}
		$text = is_string( $result ) ? $result : wp_json_encode( $result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES );
		return array(
			'content' => array( array( 'type' => 'text', 'text' => (string) $text ) ),
			'data'    => $result,
		);
	}

	/** Return a tool-level error so the MCP session remains usable. */
	private function tool_error( $id, $message ) {
		return array(
			'jsonrpc' => '2.0',
			'id'      => $id,
			'result'  => array(
				'content' => array( array( 'type' => 'text', 'text' => (string) $message ) ),
				'isError' => true,
			),
		);
	}

	/** Return a JSON-RPC protocol error. */
	private function rpc_error( $id, $code, $message ) {
		return array(
			'jsonrpc' => '2.0',
			'id'      => $id,
			'error'   => array( 'code' => (int) $code, 'message' => (string) $message ),
		);
	}

	/** Create a REST response and attach the MCP session header. */
	private function json_response( $payload, $session_id = '', $status = 200 ) {
		$response = new WP_REST_Response( $payload, $status );
		if ( '' !== $session_id ) {
			$response->header( 'Mcp-Session-Id', $session_id );
		}
		$response->header( 'Content-Type', 'application/json; charset=UTF-8' );
		$response->header( 'Cache-Control', 'no-store' );
		return $response;
	}
}
