/**
 * Aidbox FHIR Server Client
 */

import { AsyncLocalStorage } from "node:async_hooks";
import {
	type AuthProvider,
	type ResourceResponse,
	type Result,
	AidboxClient as SdkClient,
} from "@health-samurai/aidbox-client";
import { generateAidboxToken } from "./jwt";

const AIDBOX_URL = process.env.AIDBOX_URL || "http://localhost:8080";

// Generic resource type (simplified — will use generated FHIR types later)
interface Resource {
	resourceType: string;
	id?: string;
	[key: string]: unknown;
}

interface OperationOutcome {
	resourceType: "OperationOutcome";
	issue?: Array<{
		severity: string;
		code: string;
		diagnostics?: string;
	}>;
}

interface Bundle {
	resourceType: "Bundle";
	type: string;
	entry?: Array<{
		resource?: Resource;
		request?: { method: string; url: string };
		response?: { status: string };
	}>;
	total?: number;
}

const aidboxUserStore = new AsyncLocalStorage<{ username: string }>();

export function withAidboxUser<T>(
	username: string | undefined,
	fn: () => T | Promise<T>,
): T | Promise<T> {
	return aidboxUserStore.run({ username: username || "system" }, fn);
}

export class AidboxError extends Error {
	constructor(
		message: string,
		public status: number,
		public outcome?: OperationOutcome,
	) {
		super(message);
		this.name = "AidboxError";
	}
}

class JwtAuthProvider implements AuthProvider {
	baseUrl: string;

	constructor(baseUrl: string) {
		this.baseUrl = baseUrl.replace(/\/$/, "");
	}

	fetch = ((input: Request | string | URL, init?: RequestInit) => {
		const username = aidboxUserStore.getStore()?.username || "system";
		return generateAidboxToken(username).then((token) => {
			const headers = new Headers(init?.headers);
			headers.set("Authorization", `Bearer ${token}`);
			headers.set("Content-Type", "application/fhir+json");
			return fetch(input, { ...init, headers });
		});
	}) as typeof fetch;

	establishSession(): void {}
	revokeSession(): void {}
}

const authProvider = new JwtAuthProvider(AIDBOX_URL);
const sdkClient = new SdkClient(AIDBOX_URL, authProvider);

function unwrap<T>(
	result: Result<ResourceResponse<T>, ResourceResponse<OperationOutcome>>,
): T {
	if (result.isErr()) {
		const err = result.value;
		const outcome = err.resource;
		const message = outcome?.issue?.[0]?.diagnostics || "Aidbox request failed";
		const status = err.response?.status || 500;
		throw new AidboxError(message, status, outcome);
	}
	return result.value.resource;
}

interface SearchParams {
	[key: string]: string | number | boolean | undefined;
	_count?: number;
	_page?: number;
	_sort?: string;
	_include?: string;
	_revinclude?: string;
}

export class AidboxClient {
	async get<T extends Resource>(resourceType: string, id: string): Promise<T> {
		const result = await sdkClient.read<T>({ type: resourceType, id });
		return unwrap(result);
	}

	async create<T extends Resource>(resource: T): Promise<T> {
		const result = await sdkClient.create<T>({
			type: resource.resourceType,
			resource,
		});
		return unwrap(result);
	}

	async update<T extends Resource>(resource: T & { id: string }): Promise<T> {
		const result = await sdkClient.update<T>({
			type: resource.resourceType,
			id: resource.id,
			resource,
		});
		return unwrap(result);
	}

	async patch<T extends Resource>(
		resourceType: string,
		id: string,
		patch: Partial<T>,
	): Promise<T> {
		const patchOps = Object.entries(patch).map(([key, value]) => ({
			op: "replace" as const,
			path: `/${key}`,
			value,
		}));

		const result = await sdkClient.patch<T>({
			type: resourceType,
			id,
			patch: patchOps,
		});
		return unwrap(result);
	}

	async delete(resourceType: string, id: string): Promise<void> {
		const result = await sdkClient.delete({ type: resourceType, id });
		if (result.isErr()) {
			unwrap(result);
		}
	}

	async search(resourceType: string, params?: SearchParams): Promise<Bundle> {
		const query: [string, string][] = [];
		if (params) {
			for (const [key, value] of Object.entries(params)) {
				if (value !== undefined) {
					query.push([key, String(value)]);
				}
			}
		}

		const result = await sdkClient.searchType({
			type: resourceType,
			query,
		});
		return unwrap(result) as unknown as Bundle;
	}

	async transaction(bundle: Bundle): Promise<Bundle> {
		const result = await sdkClient.transaction({
			format: "application/fhir+json",
			bundle: bundle as unknown as Parameters<
				typeof sdkClient.transaction
			>[0]["bundle"],
		});
		return unwrap(result) as unknown as Bundle;
	}

	async health(): Promise<{ status: string }> {
		const response = await authProvider.fetch(`${AIDBOX_URL}/health`);
		if (!response.ok) {
			throw new AidboxError("Aidbox health check failed", response.status);
		}
		return response.json() as Promise<{ status: string }>;
	}
}

export const aidbox = new AidboxClient();
