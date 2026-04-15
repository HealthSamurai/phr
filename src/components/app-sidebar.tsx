import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarSeparator,
} from "@health-samurai/react-components";
import { Link, useLocation, useMatchRoute } from "@tanstack/react-router";
import {
	Heart,
	LogOut,
	MessageSquare,
	Stethoscope,
	User,
	Users,
} from "lucide-react";
import type { AuthUser } from "../lib/auth";
import { logout } from "../lib/auth";

interface AppSidebarProps {
	user: AuthUser;
}

const commonNav = [{ title: "Profile", to: "/profile", icon: User }];

const patientNav = [{ title: "Patients", to: "/patients", icon: Users }];

const practitionerNav = [
	{ title: "My Patients", to: "/practitioner/patients", icon: Stethoscope },
	{
		title: "Consultations",
		to: "/practitioner/consultations",
		icon: MessageSquare,
	},
];

const adminNav = [{ title: "Users", to: "/admin/users", icon: Users }];

export function AppSidebar({ user }: AppSidebarProps) {
	const matchRoute = useMatchRoute();
	const location = useLocation();
	const isPatient = user.roles?.includes("patient");
	const isPractitioner = user.roles?.includes("practitioner");
	const isAdmin = user.roles?.includes("admin");
	const isFromPractitioner =
		(location.search as Record<string, unknown>)?.from === "practitioner" ||
		location.pathname.startsWith("/practitioner");

	return (
		<Sidebar>
			<SidebarHeader>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton size="lg" asChild>
							<Link to="/">
								<div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-bg-link text-text-primary_on-brand">
									<Heart className="size-4" />
								</div>
								<div className="flex flex-col gap-0.5 leading-none">
									<span className="font-medium">PHR</span>
									<span className="text-xs text-text-secondary">
										{user.email}
									</span>
								</div>
							</Link>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>
			<SidebarSeparator />
			<SidebarContent>
				<SidebarGroup>
					<SidebarGroupContent>
						<SidebarMenu>
							{isPatient &&
								patientNav.map((item) => (
									<SidebarMenuItem key={item.title}>
										<SidebarMenuButton
											asChild
											isActive={
												!!matchRoute({ to: item.to, fuzzy: true }) &&
												!isFromPractitioner
											}
										>
											<Link to={item.to}>
												<item.icon />
												<span>{item.title}</span>
											</Link>
										</SidebarMenuButton>
									</SidebarMenuItem>
								))}
							{commonNav.map((item) => (
								<SidebarMenuItem key={item.title}>
									<SidebarMenuButton
										asChild
										isActive={!!matchRoute({ to: item.to, fuzzy: true })}
									>
										<Link to={item.to}>
											<item.icon />
											<span>{item.title}</span>
										</Link>
									</SidebarMenuButton>
								</SidebarMenuItem>
							))}
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>

				{isPractitioner && (
					<>
						<SidebarSeparator />
						<SidebarGroup>
							<SidebarGroupLabel>Practitioner</SidebarGroupLabel>
							<SidebarGroupContent>
								<SidebarMenu>
									{practitionerNav.map((item) => (
										<SidebarMenuItem key={item.title}>
											<SidebarMenuButton
												asChild
												isActive={
													!!matchRoute({
														to: item.to,
														fuzzy: true,
													}) || isFromPractitioner
												}
											>
												<Link to={item.to}>
													<item.icon />
													<span>{item.title}</span>
												</Link>
											</SidebarMenuButton>
										</SidebarMenuItem>
									))}
								</SidebarMenu>
							</SidebarGroupContent>
						</SidebarGroup>
					</>
				)}

				{isAdmin && (
					<>
						<SidebarSeparator />
						<SidebarGroup>
							<SidebarGroupLabel>Admin</SidebarGroupLabel>
							<SidebarGroupContent>
								<SidebarMenu>
									{adminNav.map((item) => (
										<SidebarMenuItem key={item.title}>
											<SidebarMenuButton
												asChild
												isActive={
													!!matchRoute({
														to: item.to,
														fuzzy: true,
													})
												}
											>
												<Link to={item.to}>
													<item.icon />
													<span>{item.title}</span>
												</Link>
											</SidebarMenuButton>
										</SidebarMenuItem>
									))}
								</SidebarMenu>
							</SidebarGroupContent>
						</SidebarGroup>
					</>
				)}
			</SidebarContent>
			<SidebarFooter>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton onClick={() => logout()}>
							<LogOut />
							<span>Sign out</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarFooter>
		</Sidebar>
	);
}
