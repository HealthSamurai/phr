import {
	SidebarInset,
	SidebarProvider,
	SidebarTrigger,
} from "@health-samurai/react-components";
import { Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { AuthUser } from "../lib/auth";
import { fetchAuthUser } from "../lib/auth";
import { AppSidebar } from "./app-sidebar";

export function AppLayout() {
	const navigate = useNavigate();
	const [user, setUser] = useState<AuthUser | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		fetchAuthUser().then((u) => {
			if (!u) {
				navigate({ to: "/login" });
			} else {
				setUser(u);
			}
			setLoading(false);
		});
	}, [navigate]);

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center">
				<p className="text-text-secondary">Loading...</p>
			</div>
		);
	}

	if (!user) return null;

	return (
		<SidebarProvider>
			<AppSidebar user={user} />
			<SidebarInset>
				<header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
					<SidebarTrigger />
				</header>
				<div className="flex-1 p-6">
					<Outlet />
				</div>
			</SidebarInset>
		</SidebarProvider>
	);
}
