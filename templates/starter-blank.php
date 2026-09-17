<?php
/**
 * Minimal blank canvas used when the active theme does not expose Divi's own
 * Blank Page template.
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
	<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<div id="page-container" class="divi-powers-starter-blank-template">
	<main id="main-content" role="main">
		<?php
		while ( have_posts() ) :
			the_post();
			?>
			<article id="post-<?php the_ID(); ?>" <?php post_class( 'divi-powers-starter-page' ); ?>>
				<?php the_content(); ?>
			</article>
			<?php
		endwhile;
		?>
	</main>
</div>
<?php wp_footer(); ?>
</body>
</html>
