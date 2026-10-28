<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class FiveD_Site_Bridge {
	/**
	 * Singleton instance.
	 *
	 * @var FiveD_Site_Bridge|null
	 */
	private static $instance = null;

	/**
	 * @var FiveD_Site_Bridge_DB
	 */
	private $db;

	/**
	 * @var FiveD_Site_Bridge_Settings
	 */
	private $settings;

	/**
	 * @var FiveD_Site_Bridge_Transport
	 */
	private $transport;

	/**
	 * Get the singleton.
	 *
	 * @return FiveD_Site_Bridge
	 */
	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

	/**
	 * Activation callback.
	 *
	 * @return void
	 */
	public static function activate() {
		FiveD_Site_Bridge_DB::install();
		FiveD_Site_Bridge_Settings::install_defaults();
		FiveD_Site_Bridge_OAuth::install_schema();
	}

	/**
	 * Bootstrap services.
	 */
	private function __construct() {
		if ( FiveD_Site_Bridge_DB::DB_VERSION !== get_option( 'divi_powers_connection_db_version' ) ) {
			FiveD_Site_Bridge_DB::install();
		}

		$this->db         = new FiveD_Site_Bridge_DB();
		$this->settings   = new FiveD_Site_Bridge_Settings( $this->db );
		$this->transport  = new FiveD_Site_Bridge_Transport( $this->settings );

		add_action( 'admin_notices', array( $this, 'maybe_show_transport_notice' ) );
	}

	/**
	 * Explain the active transport during the compatibility handoff.
	 *
	 * @return void
	 */
	public function maybe_show_transport_notice() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		if ( ! $this->transport->is_primary() && ! $this->is_ai_engine_active() ) {
			echo '<div class="notice notice-warning"><p>';
			echo esc_html__(
				'Your AI client cannot reach this site yet. Open Divi Powers → AI Connection to check the connection.',
				'5d-powers-for-divi'
			);
			echo '</p></div>';
		}

		if ( $this->transport->is_primary() && $this->is_ai_engine_active() ) {
			echo '<div class="notice notice-success is-dismissible"><p>';
			echo esc_html__(
				'5D Powers for Divi is ready to work with ChatGPT. AI Engine may remain active while you test, but it is no longer required.',
				'5d-powers-for-divi'
			);
			echo '</p></div>';
		}

		if ( $this->is_legacy_bridge_active() ) {
			echo '<div class="notice notice-info"><p>';
			echo esc_html__(
				'The original Oraya Site Bridge is still active. After confirming the 5D Powers for Divi connection tools, deactivate the old bridge to avoid duplicate site-management toolsets.',
				'5d-powers-for-divi'
			);
			echo '</p></div>';
		}
	}

	/**
	 * Check whether the original single-site bridge is still active.
	 *
	 * @return bool
	 */
	private function is_legacy_bridge_active() {
		if ( ! function_exists( 'is_plugin_active' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		return is_plugin_active( 'oraya-site-bridge/oraya-site-bridge.php' )
			|| is_plugin_active_for_network( 'oraya-site-bridge/oraya-site-bridge.php' );
	}

	/**
	 * Check the known AI Engine bootstrap signals.
	 *
	 * @return bool
	 */
	public function is_ai_engine_active() {
		global $mwai;

		if ( ! function_exists( 'is_plugin_active' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		return isset( $mwai )
			|| defined( 'MWAI_VERSION' )
			|| class_exists( 'Meow_MWAI_Core' )
			|| is_plugin_active( 'ai-engine/ai-engine.php' )
			|| is_plugin_active_for_network( 'ai-engine/ai-engine.php' );
	}
}

