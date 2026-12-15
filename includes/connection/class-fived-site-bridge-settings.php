<?php
/**
 * Direct site connection settings.
 *
 * @package DiviPowers
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FiveD_Site_Bridge_Settings {
	const OPTION = 'fived_site_bridge_settings';

	/** @var FiveD_Site_Bridge_DB */
	private $db;

	public function __construct( FiveD_Site_Bridge_DB $db ) {
		$this->db = $db;
		self::install_defaults();

		add_action( 'admin_menu', array( $this, 'register_admin_page' ) );
		add_action( 'admin_post_divi_powers_ai_connector_save', array( $this, 'save' ) );
		add_action( 'admin_post_divi_powers_ai_connector_revoke', array( $this, 'revoke' ) );
	}

	public static function defaults() {
		return array(
			'enabled'                     => false,
			'customer_connection_enabled' => false,
			'transport_mode'              => 'standalone',
			'mcp_bearer_token'            => '',
			'mcp_role'                    => 'readonly',
			'customer_mcp_role'           => 'readonly',
			'operator_tools_enabled'       => false,
		);
	}

	public static function install_defaults() {
		$saved = get_option( self::OPTION, false );
		if ( false === $saved ) {
			add_option( self::OPTION, self::defaults(), '', false );
			return;
		}

		$saved = is_array( $saved ) ? $saved : array();
		$next  = wp_parse_args( $saved, self::defaults() );
		$next['transport_mode'] = 'standalone';
		if ( $next !== $saved ) {
			update_option( self::OPTION, $next, false );
		}
	}

	public function all() {
		$saved = get_option( self::OPTION, array() );
		$saved = is_array( $saved ) ? $saved : array();

		$settings = wp_parse_args( $saved, self::defaults() );
		$settings['transport_mode'] = 'standalone';
		$settings['customer_mcp_role'] = 'readwrite' === $settings['customer_mcp_role'] ? 'readwrite' : 'readonly';
		$settings['operator_tools_enabled'] = ! empty( $settings['operator_tools_enabled'] );

		return $settings;
	}

	public function get( $key, $fallback = null ) {
		$settings = $this->all();
		return array_key_exists( $key, $settings ) ? $settings[ $key ] : $fallback;
	}

	public function enabled() {
		return (bool) $this->get( 'customer_connection_enabled', false );
	}

	public function register_admin_page() {
		add_submenu_page(
			'divi-powers',
			__( 'AI Connection', '5d-powers-for-divi' ),
			__( 'AI Connection', '5d-powers-for-divi' ),
			'manage_options',
			'divi-powers-ai-connector',
			array( $this, 'render' )
		);
	}

	public function save() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to configure this connector.', '5d-powers-for-divi' ) );
		}
		check_admin_referer( 'divi_powers_ai_connector_save' );

		$settings = get_option( self::OPTION, array() );
		$settings = is_array( $settings ) ? $settings : array();
		$role     = isset( $_POST['connection_role'] ) ? sanitize_key( wp_unslash( $_POST['connection_role'] ) ) : 'readonly';

		$settings['customer_connection_enabled'] = ! empty( $_POST['connection_enabled'] );
		$settings['enabled']                     = $settings['customer_connection_enabled'];
		$settings['customer_mcp_role']           = 'readwrite' === $role ? 'readwrite' : 'readonly';
		$settings['transport_mode']              = 'standalone';
		$settings['mcp_bearer_token']            = '';
		$settings['operator_tools_enabled']    = class_exists( 'Divi_Powers_Operator_MCP' ) && ! empty( $_POST['operator_tools_enabled'] );
		update_option( self::OPTION, $settings, false );

		$this->db->audit( 'divi_powers_ai_connector', 'settings', home_url( '/' ), 'success' );
		$this->redirect( 'saved' );
	}

	public function revoke() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to revoke connections.', '5d-powers-for-divi' ) );
		}
		check_admin_referer( 'divi_powers_ai_connector_revoke' );

		global $wpdb;
		foreach ( array( 'fived_mcp_oauth_tokens', 'mwai_mcp_oauth_tokens' ) as $suffix ) {
			$table = $wpdb->prefix . $suffix;
			if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) ) === $table ) {
				$wpdb->query( $wpdb->prepare( 'UPDATE %i SET revoked = %d WHERE revoked <> %d', $table, 1, 1 ) );
			}
		}

		$this->db->audit( 'divi_powers_ai_connector', 'revoke', home_url( '/' ), 'success' );
		$this->redirect( 'revoked' );
	}

	private function redirect( $notice ) {
		wp_safe_redirect(
			add_query_arg(
				array(
					'page'   => 'divi-powers-ai-connector',
					'notice' => sanitize_key( $notice ),
				),
				admin_url( 'admin.php' )
			)
		);
		exit;
	}

	public function render() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$endpoint = rest_url( 'mcp/v1/http' );
		$role     = (string) $this->get( 'customer_mcp_role', 'readonly' );
		$status   = $this->connection_status();
		$notice   = isset( $_GET['notice'] ) ? sanitize_key( wp_unslash( $_GET['notice'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only display state.
		?>
		<div class="wrap divi-powers-admin dp-settings-page">
			<header class="divi-powers-hero">
				<div>
					<span class="divi-powers-eyebrow">Divi Powers</span>
					<h1><?php esc_html_e( 'AI Connection', '5d-powers-for-divi' ); ?></h1>
					<p><?php esc_html_e( 'Connect an AI assistant that supports remote MCP to this Divi 5 site. Each site has its own endpoint and WordPress permissions.', '5d-powers-for-divi' ); ?></p>
				</div>
				<span class="divi-powers-version"><?php echo esc_html( Divi_Powers_Plugin::version_label() ); ?></span>
			</header>
			<?php if ( $this->enabled() ) : ?>
				<p><strong><?php esc_html_e( 'Already connected?', '5d-powers-for-divi' ); ?></strong> <?php esc_html_e( 'Your app and OAuth approval stay in place after a plugin update. In ChatGPT Plugins, open this app, choose Refresh, then start a new chat to use the latest tools. Other MCP clients may call this Reload or Rescan.', '5d-powers-for-divi' ); ?> <a href="https://chatgpt.com/plugins" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Open ChatGPT Plugins', '5d-powers-for-divi' ); ?> ↗</a></p>
			<?php endif; ?>

			<?php if ( 'saved' === $notice ) : ?>
				<div class="notice notice-success is-dismissible"><p><?php esc_html_e( 'Connection permissions saved.', '5d-powers-for-divi' ); ?></p></div>
			<?php elseif ( 'revoked' === $notice ) : ?>
				<div class="notice notice-success is-dismissible"><p><?php esc_html_e( 'All approved AI connections for this site were revoked.', '5d-powers-for-divi' ); ?></p></div>
			<?php endif; ?>

			<div class="card">
				<h2><?php echo esc_html( get_bloginfo( 'name' ) ); ?></h2>
				<p><strong><?php esc_html_e( 'Website:', '5d-powers-for-divi' ); ?></strong> <code><?php echo esc_html( home_url( '/' ) ); ?></code></p>
				<p><strong><?php esc_html_e( 'MCP endpoint:', '5d-powers-for-divi' ); ?></strong></p>
				<p>
					<input id="divi-powers-mcp-endpoint" class="regular-text code" type="text" readonly value="<?php echo esc_attr( $endpoint ); ?>">
					<button type="button" class="button" id="divi-powers-copy-endpoint"><?php esc_html_e( 'Copy endpoint', '5d-powers-for-divi' ); ?></button>
				</p>
				<p class="description">
					<?php
					echo esc_html(
						sprintf(
							/* translators: %d: number of active OAuth grants */
							_n( '%d approved AI connection', '%d approved AI connections', $status['oauth_grants'], '5d-powers-for-divi' ),
							$status['oauth_grants']
						)
					);
					?>
				</p>
			</div>

			<form action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" method="post">
				<input type="hidden" name="action" value="divi_powers_ai_connector_save">
				<?php wp_nonce_field( 'divi_powers_ai_connector_save' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><?php esc_html_e( 'Connection', '5d-powers-for-divi' ); ?></th>
						<td>
							<label>
								<input type="checkbox" name="connection_enabled" value="1" <?php checked( $this->enabled() ); ?>>
								<?php esc_html_e( 'Allow approved AI apps to connect to this site', '5d-powers-for-divi' ); ?>
							</label>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="divi-powers-connection-role"><?php esc_html_e( 'Permission', '5d-powers-for-divi' ); ?></label></th>
						<td>
							<select id="divi-powers-connection-role" name="connection_role">
								<option value="readonly" <?php selected( 'readonly', $role ); ?>><?php esc_html_e( 'Inspect Divi pages and enabled Operator data', '5d-powers-for-divi' ); ?></option>
								<option value="readwrite" <?php selected( 'readwrite', $role ); ?>><?php esc_html_e( 'Edit approved Divi layouts and use enabled Operator tools', '5d-powers-for-divi' ); ?></option>
							</select>
							<p class="description"><?php esc_html_e( 'Drafts and working copies can be reviewed in WordPress. Live updates create a revision and require the editor’s WordPress permission. Legacy Builder AI jobs still use their existing approval flow.', '5d-powers-for-divi' ); ?></p>
						</td>
					</tr>
					<?php if ( class_exists( 'Divi_Powers_Operator_MCP' ) ) : ?>
					<tr>
						<th scope="row"><?php esc_html_e( 'Operator tools', '5d-powers-for-divi' ); ?></th>
						<td>
							<label><input type="checkbox" name="operator_tools_enabled" value="1" <?php checked( $this->get( 'operator_tools_enabled', false ) ); ?>> <?php esc_html_e( 'Allow approved AI clients for this site to use Operator tools', '5d-powers-for-divi' ); ?></label>
							<p class="description"><?php esc_html_e( 'Off by default. Operator business tools have a separate workflow and may still require dashboard approval.', '5d-powers-for-divi' ); ?></p>
						</td>
					</tr>
					<?php endif; ?>
				</table>
				<?php submit_button( __( 'Save connection permissions', '5d-powers-for-divi' ) ); ?>
			</form>

			<div class="card">
				<h2><?php esc_html_e( 'Connect Claude, ChatGPT or another MCP client', '5d-powers-for-divi' ); ?></h2>
				<ol>
					<li><?php esc_html_e( 'Enable the connection above and save.', '5d-powers-for-divi' ); ?></li>
					<li><?php esc_html_e( 'In your AI client, add a remote MCP connection and paste the endpoint shown above. In Claude, use Settings → Connectors. In ChatGPT, use a custom MCP connection if available.', '5d-powers-for-divi' ); ?></li>
					<li>
						<?php
						echo esc_html(
							sprintf(
								/* translators: %s: suggested custom app name */
								__( 'Name it something recognizable, such as “%s”.', '5d-powers-for-divi' ),
								'Divi Powers — ' . get_bloginfo( 'name' )
							)
						);
						?>
					</li>
					<li><?php esc_html_e( 'Sign in to WordPress and approve the connection. Your AI client can then read the site and, when enabled, save Divi 5 page drafts or updates.', '5d-powers-for-divi' ); ?></li>
				</ol>
				<p><a class="button button-secondary" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Open Claude', '5d-powers-for-divi' ); ?> ↗</a> <a class="button button-secondary" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Open ChatGPT', '5d-powers-for-divi' ); ?> ↗</a></p>
				<p class="description"><?php esc_html_e( 'Your client must support remote MCP and this site’s OAuth sign-in. Available setup menus vary by client.', '5d-powers-for-divi' ); ?></p>
			</div>

			<div class="card">
				<h2><?php esc_html_e( 'Page editing workflow', '5d-powers-for-divi' ); ?></h2>
				<p><?php esc_html_e( 'Start a new page as Draft or Pending Review. For a published page, save a linked working copy while the live page stays unchanged, or update the live page when you ask for that. WordPress revisions let you restore an earlier version.', '5d-powers-for-divi' ); ?></p>
				<p><?php esc_html_e( 'Builder AI remains available for sites that already use an on-site API key, but it is off by default for new installations.', '5d-powers-for-divi' ); ?> <a href="<?php echo esc_url( admin_url( 'admin.php?page=divi-powers-connection' ) ); ?>"><?php esc_html_e( 'Builder AI settings', '5d-powers-for-divi' ); ?></a></p>
			</div>

			<div class="card">
				<h2><?php esc_html_e( 'Security', '5d-powers-for-divi' ); ?></h2>
				<p><?php esc_html_e( 'The connection uses OAuth, so your AI client does not receive your WordPress password. WordPress permissions still govern every edit. Read/write connections can save Divi 5 pages and upload supported images. Operator business tools are a separate opt-in.', '5d-powers-for-divi' ); ?></p>
				<form action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" method="post">
					<input type="hidden" name="action" value="divi_powers_ai_connector_revoke">
					<?php wp_nonce_field( 'divi_powers_ai_connector_revoke' ); ?>
					<?php submit_button( __( 'Revoke all AI connections for this site', '5d-powers-for-divi' ), 'delete', 'submit', false ); ?>
				</form>
			</div>
		</div>
		<script>
		(function () {
			var button = document.getElementById('divi-powers-copy-endpoint');
			var input = document.getElementById('divi-powers-mcp-endpoint');
			if (!button || !input) {
				return;
			}
			button.addEventListener('click', function () {
				navigator.clipboard.writeText(input.value).then(function () {
					button.textContent = <?php echo wp_json_encode( __( 'Copied', '5d-powers-for-divi' ) ); ?>;
				});
			});
		}());
		</script>
		<?php
	}

	public function connection_status() {
		global $wpdb;

		$count = 0;
		foreach ( array( 'fived_mcp_oauth_tokens', 'mwai_mcp_oauth_tokens' ) as $suffix ) {
			$table = $wpdb->prefix . $suffix;
			if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) ) === $table ) {
				$count = max( $count, (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM %i WHERE revoked <> 1', $table ) ) );
			}
		}

		return array( 'oauth_grants' => $count );
	}
}

