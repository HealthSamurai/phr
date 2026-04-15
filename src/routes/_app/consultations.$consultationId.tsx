import {
	Button,
	Card,
	CardContent,
	Input,
} from "@health-samurai/react-components";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { type AuthUser, apiFetch, fetchAuthUser } from "../../lib/auth";

export const Route = createFileRoute("/_app/consultations/$consultationId")({
	validateSearch: (search: Record<string, unknown>) => ({
		patientId: (search.patientId as string) ?? "",
	}),
	component: ChatPage,
});

interface Message {
	id: string;
	content: string;
	senderType: string;
	sent: string;
}

function ChatPage() {
	const { consultationId } = Route.useParams();
	const { patientId } = useSearch({
		from: "/_app/consultations/$consultationId",
	});
	const [messages, setMessages] = useState<Message[]>([]);
	const [loading, setLoading] = useState(true);
	const [text, setText] = useState("");
	const [sending, setSending] = useState(false);
	const bottomRef = useRef<HTMLDivElement>(null);
	const [user, setUser] = useState<AuthUser | null>(null);

	useEffect(() => {
		fetchAuthUser().then(setUser);
	}, []);

	// Determine which sender type is "me" based on role
	const mySenderType = user?.roles?.includes("practitioner")
		? "practitioner"
		: "patient";

	const loadMessages = useCallback(() => {
		apiFetch(
			`/api/patients/${patientId}/consultations/${consultationId}/messages`,
		)
			.then((r) => r.json())
			.then((data: Message[]) => {
				setMessages(data);
				setLoading(false);
			});
	}, [patientId, consultationId]);

	useEffect(() => {
		loadMessages();
	}, [loadMessages]);

	// Poll for new messages
	useEffect(() => {
		const interval = setInterval(loadMessages, 5000);
		return () => clearInterval(interval);
	}, [loadMessages]);

	// Scroll to bottom on new messages
	const messageCount = messages.length;
	// biome-ignore lint/correctness/useExhaustiveDependencies: trigger scroll on message count change
	useEffect(() => {
		bottomRef.current?.scrollIntoView({ behavior: "smooth" });
	}, [messageCount]);

	async function handleSend() {
		if (!text.trim()) return;
		setSending(true);
		await apiFetch(
			`/api/patients/${patientId}/consultations/${consultationId}/messages`,
			{
				method: "POST",
				body: JSON.stringify({ content: text }),
			},
		);
		setText("");
		setSending(false);
		loadMessages();
	}

	return (
		<div
			className="mx-auto flex max-w-3xl flex-col"
			style={{ height: "calc(100vh - 8rem)" }}
		>
			{/* Header */}
			<div className="mb-4 flex items-center gap-3">
				<Link
					to="/patients/$patientId"
					params={{ patientId }}
					className="text-text-secondary hover:text-text-primary"
				>
					<ArrowLeft className="size-5" />
				</Link>
				<h1 className="text-xl font-semibold">Consultation</h1>
			</div>

			{/* Messages */}
			<Card className="flex-1 overflow-hidden !py-0">
				<CardContent className="flex h-full flex-col overflow-y-auto p-4">
					{loading ? (
						<div className="flex flex-1 items-center justify-center">
							<Loader2 className="size-5 animate-spin text-text-secondary" />
						</div>
					) : messages.length === 0 ? (
						<div className="flex flex-1 items-center justify-center text-text-tertiary">
							No messages yet. Start the conversation below.
						</div>
					) : (
						<div className="space-y-3">
							{messages.map((msg) => (
								<div
									key={msg.id}
									className={`flex ${msg.senderType === mySenderType ? "justify-end" : "justify-start"}`}
								>
									<div
										className={`max-w-[75%] rounded-lg px-3 py-2 ${
											msg.senderType === mySenderType
												? "bg-bg-link text-text-primary_on-brand"
												: "bg-bg-secondary text-text-primary"
										}`}
									>
										{msg.senderType !== mySenderType && (
											<p className="text-xs font-medium text-text-tertiary mb-1 capitalize">
												{msg.senderType}
											</p>
										)}
										<p className="text-sm whitespace-pre-wrap">{msg.content}</p>
										<p
											className={`mt-1 text-xs ${
												msg.senderType === mySenderType
													? "text-white/70"
													: "text-text-tertiary"
											}`}
										>
											{new Date(msg.sent).toLocaleTimeString([], {
												hour: "2-digit",
												minute: "2-digit",
											})}
										</p>
									</div>
								</div>
							))}
							<div ref={bottomRef} />
						</div>
					)}
				</CardContent>
			</Card>

			{/* Input */}
			<div className="mt-3 flex gap-2">
				<Input
					value={text}
					onChange={(e) => setText(e.target.value)}
					placeholder="Type a message..."
					onKeyDown={(e) => {
						if (e.key === "Enter" && !e.shiftKey) {
							e.preventDefault();
							handleSend();
						}
					}}
				/>
				<Button onClick={handleSend} disabled={sending || !text.trim()}>
					{sending ? (
						<Loader2 className="size-4 animate-spin" />
					) : (
						<Send className="size-4" />
					)}
				</Button>
			</div>
		</div>
	);
}
