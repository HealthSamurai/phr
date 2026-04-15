import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { fetchAuthUser } from "../lib/auth";

export const Route = createFileRoute("/")({
	component: RootRedirect,
});

function RootRedirect() {
	const navigate = useNavigate();

	useEffect(() => {
		fetchAuthUser().then((user) => {
			if (!user) {
				navigate({ to: "/login" });
				return;
			}
			// Redirect based on primary role
			if (
				user.roles?.includes("practitioner") &&
				!user.roles?.includes("patient")
			) {
				navigate({ to: "/practitioner/patients" });
			} else if (user.roles?.includes("patient")) {
				navigate({ to: "/patients" });
			} else if (user.roles?.includes("admin")) {
				navigate({ to: "/admin/users" });
			} else {
				navigate({ to: "/profile" });
			}
		});
	}, [navigate]);

	return null;
}
