import type { ReactNode } from 'react';
import { Koala } from './Koala';

/** The pine bar on top, the page, and the footer with the koala. */
export function Frame(props: { bar?: ReactNode; narrow?: boolean; children: ReactNode }) {
	return (
		<>
			<header className="bar">
				<a href="/" className="brand">
					Planner
				</a>
				{props.bar}
			</header>
			<main className={props.narrow ? 'page page-narrow' : 'page'}>{props.children}</main>
			<footer className="footer">
				<Koala />
				Planner
			</footer>
		</>
	);
}
