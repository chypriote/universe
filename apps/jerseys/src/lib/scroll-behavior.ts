// Smooth scrolling only when the visitor has not asked for less motion.
export function scrollBehavior(prefersReducedMotion: boolean): ScrollBehavior {
	return prefersReducedMotion ? 'auto' : 'smooth';
}
