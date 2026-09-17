<?php
/**
 * Private, no-store Divi draft shell used only for the Builder AI visual review.
 *
 * @package DiviPowers
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<meta name="divi-powers-private-preview" content="1" />
	<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<div id="page-container" class="divi-powers-ai-private-preview-shell">
	<div id="et-main-area">
		<div id="main-content" role="main">
			<main id="divi-powers-ai-preview-root">
				<?php
				global $post;
				if ( $post instanceof WP_Post ) :
					?>
					<article id="post-<?php the_ID(); ?>" <?php post_class( 'divi-powers-ai-private-preview-page' ); ?>>
						<?php the_content(); ?>
					</article>
					<?php
				endif;
				?>
			</main>
		</div>
	</div>
</div>
<?php wp_footer(); ?>
</body>
</html>
