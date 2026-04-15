/**
 * Simple HTTP router with :param pattern matching.
 */

export class Params {
	private data: Map<string, string>;

	constructor(entries?: [string, string][]) {
		this.data = new Map(entries);
	}

	get(key: string): string {
		return this.data.get(key) ?? "";
	}
}

export type RouteHandler = (
	req: Request,
	params: Params,
) => Response | Promise<Response>;

interface Route {
	method: string;
	parts: string[];
	paramNames: string[];
	handler: RouteHandler;
}

export class Router {
	private routes: Route[] = [];

	get(pattern: string, handler: RouteHandler) {
		this.addRoute("GET", pattern, handler);
	}

	post(pattern: string, handler: RouteHandler) {
		this.addRoute("POST", pattern, handler);
	}

	put(pattern: string, handler: RouteHandler) {
		this.addRoute("PUT", pattern, handler);
	}

	delete(pattern: string, handler: RouteHandler) {
		this.addRoute("DELETE", pattern, handler);
	}

	private addRoute(method: string, pattern: string, handler: RouteHandler) {
		const parts = pattern.split("/").filter(Boolean);
		const paramNames: string[] = [];
		for (const part of parts) {
			if (part.startsWith(":")) {
				paramNames.push(part.slice(1));
			}
		}
		this.routes.push({ method, parts, paramNames, handler });
	}

	match(
		method: string,
		path: string,
	): { handler: RouteHandler; params: Params } | null {
		const pathParts = path.split("/").filter(Boolean);

		for (const route of this.routes) {
			if (route.method !== method) continue;
			if (route.parts.length !== pathParts.length) continue;

			const entries: [string, string][] = [];
			let matched = true;
			let paramIdx = 0;

			for (let i = 0; i < route.parts.length; i++) {
				const routePart = route.parts[i] as string;
				const pathPart = pathParts[i] as string;

				if (routePart.startsWith(":")) {
					entries.push([route.paramNames[paramIdx++] as string, pathPart]);
				} else if (routePart !== pathPart) {
					matched = false;
					break;
				}
			}

			if (matched) {
				return { handler: route.handler, params: new Params(entries) };
			}
		}

		return null;
	}
}
